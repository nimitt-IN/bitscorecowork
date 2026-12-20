"use strict";
/** Schema fragments and annotations shared by the tool definitions. */

/**
 * MCP tool annotations (spec 2025-03-26 onward). Every data tool is a GET against an external
 * API: it changes nothing, repeating it is harmless, and its world is open (Bitsight's data
 * moves under it). Clients use these to decide what needs confirmation and what can safely run
 * side by side. They are hints, not guarantees — the GET-only code in lib/http.js is the
 * guarantee. The display name is the tool's top-level `title`.
 */
//
// Only the hints that differ from the spec's defaults are sent: `openWorldHint` defaults to
// true, and `idempotentHint` / `destructiveHint` mean something only when readOnlyHint is
// false. Thirty-four tools each repeating three defaults was a kilobyte and a half of the
// tools/list budget.
const READ_ONLY = { readOnlyHint: true };
/** Reads only this server's own memory. */
const LOCAL_READ = { readOnlyHint: true, openWorldHint: false };

const guid = () => ({ type: "string", _id: true });
const companyGuid = guid();
// `_min` and `_max` are enforced by the validator but not sent: tools/list has a size
// budget. A limit over the maximum is refused with a message naming the maximum. The second argument documents the default
// page size at the call site; handlers apply it.
const limit = (max, _default) => ({ type: "integer", _max: max, _min: 1 });
// No collection here is anywhere near a million rows; the bound is there so an absurd offset
// is refused with a clear message, not sent.
const offset = { type: "integer", _min: 0, _max: 1_000_000 };
const date = () => ({ type: "string", _date: true });
const bool = () => ({ type: "boolean" });

/**
 * A minimal outputSchema. Tools that declare one also return `structuredContent`; the JSON
 * text block is always sent as well, for clients that predate structured output. It
 * promises only what is true of every result: an object. The
 * result shapes are not restated here, because tools/list has
 * a size budget and a strict client must never reject a result over a legitimately null field.
 */
function out() {
  return { type: "object" };
}

/**
 * The identity of a row for de-duplication: a non-empty string or a finite number, else
 * null ("no identity: never a repeat of another row"). Checked live on 20 December 2026:
 * portfolio and leak GUIDs are strings (30 of 30 and 797 of 797 distinct); an alert's
 * `guid` is a NUMBER (14 of 14 distinct); attestation rows carry no id of their own, and
 * (threat, company, created_time) was distinct on all 15; affected-company rows are one
 * per (company, leak): 1,238 of 1,238 distinct.
 */
const rowId = (v) => ((typeof v === "string" && v !== "") || (typeof v === "number" && Number.isFinite(v)) ? v : null);

/**
 * The user's own estate inside the portfolio.
 *
 * A Bitsight portfolio usually holds the token owner's own organisation and its
 * subsidiaries beside the third parties, and they are easily counted as vendors (a
 * subsidiary's guest network in a vendor chase list). Verified against the live API on
 * 20 December 2026:
 *   - a portfolio row's `subscription_type.slug` is `my_company` for the own organisation
 *     and `my_subsidiary` for its subsidiaries (the other rows were continuous_monitoring
 *     or alerts-only);
 *   - GET /v1/users/current gives `customer.my_company_guid` and
 *     `customer.my_company_subsidiaries`, and every subsidiary row of the portfolio was
 *     among them.
 * So portfolio rows are marked from their own field, and lists that carry only a company
 * GUID (threat companies, credential exposure) from the second, asked once per token.
 */
const OWN_SUBSCRIPTIONS = new Set(["my_company", "my_subsidiary"]);
const isOwnSubscription = (row) => OWN_SUBSCRIPTIONS.has(row?.subscription_type?.slug);

/** The own organisation's and its subsidiaries' GUIDs as a Set, or null when Bitsight would not say. */
async function ownEstate(call) {
  const { state, auth } = call.ctx;
  const generation = auth.generation();
  // A failure is remembered too, for five minutes: the marks are a help, and a list must
  // not wait on a retry of this side question every time it is asked for.
  const held = state.ownEstate;
  if (held && held.generation === generation && (held.guids !== null || call.ctx.now() - held.at < 300_000)) return held.guids;
  const remember = (guids) => {
    if (auth.generation() === generation) state.ownEstate = { generation, guids, at: call.ctx.now() };
    return guids;
  };
  try {
    const user = await call.get("/v1/users/current", { fields: "customer" }, ["customer"]);
    const c = user.customer;
    if (c === null || typeof c !== "object") return remember(null);
    const guids = new Set([c.my_company_guid, ...(Array.isArray(c.my_company_subsidiaries) ? c.my_company_subsidiaries : [])].filter((g) => typeof g === "string" && g));
    return remember(guids.size ? guids : null);
  } catch (err) {
    // The list is still good without the marks; the result says they could not be made.
    if (err?.code === "CANCELLED" || err?.code === "NO_TOKEN" || err?.code === "TOKEN_CHANGED" || err?.status === 401) throw err;
    return remember(null);
  }
}
const OWN_ESTATE_NOTE = "Rows with own_estate: true are the user's own organisation or its subsidiaries, not third parties: leave them out of vendor counts and vendor follow-up.";
const OWN_ESTATE_UNKNOWN_NOTE = "Bitsight would not say which companies are the user's own organisation and subsidiaries, so no row is marked own_estate: check before counting every row as a vendor.";
/** The fields a list result carries about the marks: nothing when no row is marked and the set is known. */
const ownEstateFields = (estate, marked) => (estate === null ? { own_estate_known: false, own_estate_note: OWN_ESTATE_UNKNOWN_NOTE } : marked ? { own_estate_rows: marked, own_estate_note: OWN_ESTATE_NOTE } : {});

/**
 * Numbers a reader can use as "N of M vendors" without working anything out.
 *
 * A denominator is easy to get wrong: a threat's company list gives
 * `summaries.entity_group_size` and some own-estate rows, and subtracting one from the
 * other is not the number of vendors. Verified against the live API on 20 December 2026,
 * on a portfolio of 30 entries (13 the own organisation and its subsidiaries, 17 third
 * parties: 15 on continuous monitoring, 2 alerts-only): `entity_group_size` was 28 for
 * every threat sampled, which is the 30 less the two alerts-only entries, own estate
 * INCLUDED. So it is not a count of vendors, and neither is it less the own rows that
 * happen to be exposed.
 *
 * `portfolio_third_parties` is given only when a call of this session has already read the
 * whole, unfiltered portfolio under this token (bitsight_get_portfolio, or the name pull
 * that primes the tripwire): no request is made for it here. Otherwise it is null, and the
 * note says how to get it.
 */
function notePortfolio(call, rows, { filtered, whole }) {
  if (filtered || !whole) return;
  const { state, auth, now } = call.ctx;
  const own = rows.filter(isOwnSubscription).length;
  state.portfolio = { generation: auth.generation(), total: rows.length, own_estate: own, third_parties: rows.length - own, as_of: new Date(now()).toISOString() };
}
function portfolioSize(call) {
  const { state, auth } = call.ctx;
  const p = state.portfolio && state.portfolio.generation === auth.generation() ? state.portfolio : null;
  return p
    ? { portfolio_third_parties: p.third_parties, portfolio_own_estate: p.own_estate, portfolio_counted_at: p.as_of }
    : { portfolio_third_parties: null, portfolio_third_parties_note: "not known from this call: pull the portfolio for the total (bitsight_get_portfolio with fetch_all: its rows not marked own_estate are the third parties)" };
}

const today = (now) => new Date(now).toISOString().slice(0, 10);
const addDays = (isoDate, days) => new Date(Date.parse(`${isoDate}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

module.exports = { notePortfolio, portfolioSize, isOwnSubscription, ownEstate, ownEstateFields, OWN_ESTATE_NOTE, rowId, READ_ONLY, LOCAL_READ, guid, companyGuid, limit, offset, date, bool, out, today, addDays };
