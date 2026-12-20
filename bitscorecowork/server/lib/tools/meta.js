"use strict";
/** Who the token belongs to, what it can reach, and what this session has fetched. */

const { READ_ONLY, LOCAL_READ, bool, out } = require("./common");
const { pathSegment, SAFE_SEGMENT, ValidationError } = require("../validate");

/**
 * The token owner's own organisation.
 *
 * Verified on 20 December 2026:
 *   GET /v1/users/current?fields=customer -> customer.my_company_guid is the organisation's
 *     COMPANY guid. customer.guid is the customer ACCOUNT, which no company endpoint accepts —
 *     the two are different GUIDs, and using the wrong one answers 404.
 *   GET /v1/company-recommendations/my-company -> { company_guid, is_my_company: true }, the
 *     same company GUID, used here as the cross-check.
 * The customer object also names Bitsight staff (sales_manager); nothing but the fields
 * below is returned.
 */
async function resolveOwnCompany(call, { fresh = false } = {}) {
  // `fresh` skips the 60-second cache (bitsight_capabilities with refresh: true).
  const opts = { fresh };
  const result = {
    company_guid: null,
    company_name: null,
    primary_domain: null,
    customer_name: null,
    customer_type: null,
    subsidiaries_count: null,
    cross_check: "unavailable",
  };
  const softFail = (label) => (err) => {
    if (err?.code === "CANCELLED" || err?.code === "NO_TOKEN" || err?.status === 401) throw err;
    call.gap(`${label}: ${err?.gap || "request failed"}`);
    return null;
  };

  // These GUIDs come from Bitsight's answers and one of them becomes part of a request
  // path below, so each is held to the identifier pattern; anything else is not used.
  const asGuid = (value, label) => {
    if (typeof value !== "string") return null;
    if (SAFE_SEGMENT.test(value)) return value;
    call.gap(`${label}: Bitsight returned an identifier that is not a valid GUID`);
    return null;
  };

  const user = await call.get("/v1/users/current", { fields: "customer" }, ["customer"], opts).catch(softFail("users/current"));
  const customer = user?.customer;
  if (customer && typeof customer === "object") {
    result.company_guid = asGuid(customer.my_company_guid, "users/current");
    result.customer_name = customer.name ?? null;
    result.customer_type = customer.type ?? null;
    result.subsidiaries_count = Array.isArray(customer.my_company_subsidiaries) ? customer.my_company_subsidiaries.length : null;
  }

  const rec = await call.get("/v1/company-recommendations/my-company", undefined, undefined, opts).catch(softFail("company-recommendations/my-company"));
  const recGuid = asGuid(rec?.company_guid, "company-recommendations/my-company");
  if (recGuid) {
    if (!result.company_guid) {
      result.company_guid = recGuid;
      result.cross_check = "only source";
    } else {
      result.cross_check = recGuid === result.company_guid ? "agrees" : "differs";
      if (result.cross_check === "differs") {
        call.gap("users/current and company-recommendations/my-company name different company GUIDs");
        result.cross_check_company_guid = recGuid;
      }
    }
  }

  if (result.company_guid) {
    const company = await call
      .get(`/v1/companies/${pathSegment(result.company_guid, "company_guid")}`, { fields: "guid,name,primary_domain" }, ["name"], opts)
      .catch(softFail("company name"));
    result.company_name = company?.name ?? null;
    result.primary_domain = company?.primary_domain ?? null;
  }
  return result;
}

/**
 * One cheap request per capability family. `needs` marks the probes that are about a
 * company and so need the own-company GUID (and, for attribution, its primary domain).
 * Every probe was run against the live API on 20 December 2026 and answered 200 in under
 * 3 KB (insights 2.8 KB; the rest under 1.3 KB).
 *
 * Not probed, deliberately: peer analytics (the cheapest call found was 17.8 KB) and
 * national / sovereign data (no stable cheap endpoint: /v1/sovereign/* answered 404 here).
 */
// The third element of what `build` returns is the shape a 200 must have (lib/http.js): a
// probe answered by a sign-in page or an empty object is an `error`, not `available`.
const PROBES = [
  ["portfolio", () => ["/v2/portfolio", { limit: 1, fields: "guid" }, "list"]],
  ["company_details", (g) => [`/v1/companies/${g}`, { fields: "guid,name" }, ["guid"]], "company"],
  ["findings", (g) => [`/v1/companies/${g}/findings`, { limit: 1, fields: "evidence_key" }, "list"], "company"],
  ["findings_summary", (g) => [`/v1/companies/${g}/findings/summaries`, {}, ["findings_risk_vector_counts"]], "company"],
  ["assets", (g) => [`/v1/companies/${g}/assets`, { limit: 1, fields: "asset" }, "list"], "company"],
  ["alerts", () => ["/v2/alerts", { limit: 1 }, "list"]],
  ["insights", (g) => ["/v1/insights", { company: g }, "array"], "company"],
  ["industries", () => ["/v1/industries", {}, ["industries"]]],
  ["threats", () => ["/v2/threats", { limit: 1 }, "list"]],
  ["attestations", () => ["/v1/threats/attestations/", { limit: 1 }, "list"]],
  ["exposed_credentials", () => ["/v1/exposed-credentials/affected-companies", { limit: 1 }, "list"]],
  ["remediation_plans", (g) => [`/v1/companies/${g}/risk-remediation-plan/`, { risk_vector: "dmarc", base_plans_only: "true", limit: 1 }, "list"], "company"],
  ["remediation_tracking", () => ["/v1/remediations/summaries", {}, ["statuses"]]],
  ["breach_intelligence", () => ["/v1/breach-intel/events", { limit: 1 }, "list"]],
  ["service_providers", () => ["/v1/portfolio/providers", { limit: 1 }, "list"]],
  ["product_dependencies", () => ["/v1/portfolio/products", { limit: 1 }, "list"]],
  ["portfolio_statistics", () => ["/v1/portfolio/statistics", { types: "ratings" }, ["ratings"]]],
  ["attribution_reasons", (g, d) => [`/v1/companies/${g}/infrastructure/reasons/`, { domain: d, all_matching_domains: "true" }, "array"], "domain"],
];

module.exports = [
  {
    name: "bitsight_whoami",
    title: "Own organisation",
    annotations: READ_ONLY,
    description:
      "The token owner's own organisation: `company_guid` (for 'our company'), name, primary domain, subsidiary count.",
    inputSchema: { type: "object", properties: {} },
    outputSchema: out(),
    handler: async (_args, call) => {
      const me = await resolveOwnCompany(call);
      call.meta({ rows: me.company_guid ? 1 : 0, complete: me.company_guid !== null && me.company_name !== null });
      if (!me.company_guid) me.note = "Bitsight did not name an own organisation for this token. Ask the user which portfolio company is theirs.";
      return me;
    },
  },
  {
    name: "bitsight_capabilities",
    title: "What this token can reach",
    annotations: READ_ONLY,
    description:
      "What this token's subscription includes: per data family `available`, `not_entitled` (403), `error` or `not_checked`. Cached; `refresh` re-probes.",
    inputSchema: { type: "object", properties: { refresh: bool() } },
    outputSchema: out(),
    handler: async ({ refresh }, call) => {
      const { state, now, sleep, auth } = call.ctx;
      // What a token can reach is a fact about that token. The run is tied to the token
      // generation it started under: a result is served from the cache only under the same
      // generation, and is not stored at all if the token changed while the probes ran
      // (otherwise token A's capabilities, and A's own-company name, would be reported for B).
      const generation = auth.generation();
      const held = state.capabilities;
      if (held && held.generation === generation && !refresh) {
        call.meta({ rows: Object.keys(held.result.capabilities).length, complete: true });
        return { ...held.result, cached: true };
      }

      // `refresh` means "ask Bitsight again": every request of this run skips the cache.
      const fresh = refresh === true;
      const me = await resolveOwnCompany(call, { fresh });
      const guid = me.company_guid ? pathSegment(me.company_guid, "company_guid") : null;
      const capabilities = {};
      const details = {};
      // In sequence and spaced out: this is a courtesy check, and eighteen requests at once
      // would be the surest way to make it report rate limits.
      for (const [name, build, needs] of PROBES) {
        if ((needs === "company" && !guid) || (needs === "domain" && (!guid || !me.primary_domain))) {
          capabilities[name] = "not_checked";
          details[name] = needs === "domain" ? "no primary domain known for the own organisation" : "no own-organisation GUID";
          continue;
        }
        const [path, params, shape] = build(guid, me.primary_domain);
        try {
          await call.get(path, params, shape, { fresh });
          capabilities[name] = "available";
        } catch (err) {
          if (err?.code === "CANCELLED" || err?.code === "NO_TOKEN" || err?.status === 401) throw err;
          capabilities[name] = err?.status === 403 ? "not_entitled" : "error";
          details[name] = err?.gap || "request failed";
        }
        await sleep(150, call.signal);
      }
      const result = {
        own_company: { company_guid: me.company_guid, company_name: me.company_name },
        capabilities,
        details,
        not_probed: ["peer_analytics", "national_cyber"],
        checked_at: new Date(now()).toISOString(),
      };
      // Remember only a clean run: an "error" may be a passing rate limit, and caching it
      // would report a capability as broken for the rest of the session.
      // A run during which the token changed is discarded by the tool-call wrapper (every
      // Bitsight tool is); the generation is checked here as well so that such a run can
      // never be the one that is remembered.
      const clean = !Object.values(capabilities).includes("error");
      if (clean && auth.generation() === generation) state.capabilities = { generation, result };
      call.meta({ rows: Object.keys(capabilities).length, complete: clean });
      return { ...result, cached: false };
    },
  },
  {
    name: "bitscore_evidence_ledger",
    title: "Evidence ledger",
    annotations: LOCAL_READ,
    ledger: false,
    source: "local",
    description:
      "Every data call this session by `_evidence.ref`: tool, time, upstream requests, statuses, `rows`, `complete`, `gaps`. For a report's evidence appendix.",
    inputSchema: {
      type: "object",
      properties: { since_ref: { type: "string", _maxLen: 12 } },
    },
    outputSchema: out(),
    handler: async ({ since_ref }, call) => {
      const { ledger, version, now, auth } = call.ctx;
      if (since_ref !== undefined && !/^E\d{1,9}$/i.test(since_ref)) {
        throw new ValidationError("since_ref must look like E12.");
      }
      // Oldest first from `since_ref`, as many as fit; `next_since_ref` continues from there.
      //
      // Only the Bitsight entries made under the token that is active NOW are returned
      // (bitscore.in entries use no token and are always shown: lib/ledger.js). A session
      // can hold more than one token (a partner moving from one client's account to the
      // next); each token's calls are its own evidence, and there is deliberately no
      // argument that reads another token's entries. They are counted, not shown.
      const epoch = auth.epoch();
      const withheld = ledger.withheld(epoch);
      const all = ledger.list(since_ref, epoch);
      let kept = Math.min(all.length, 150);
      while (kept > 1 && JSON.stringify(all.slice(0, kept)).length > 30_000) kept = Math.floor(kept * 0.75);
      const entries = all.slice(0, kept);
      // The ledger keeps the most recent 2,000 entries. Older ones are gone, and a reader
      // building an appendix has to be told: `dropped` counts them, `first_ref` is the
      // oldest still held, and a `since_ref` from before that gets a note.
      //
      // Both figures are THIS token's: the entries it would have been shown (its own
      // Bitsight calls and the token-less bitscore.in ones) that have been pushed out. Under
      // token B the ledger says nothing about how many of token A's entries were evicted.
      const dropped = ledger.dropped(epoch);
      const oldestHeld = ledger.firstRef(epoch);
      const asked = since_ref === undefined ? null : Number(since_ref.slice(1));
      const missing = dropped > 0 && (oldestHeld === null || (asked === null ? 1 : asked + 1) < Number(oldestHeld.slice(1)));
      const notes = [];
      if (missing) {
        notes.push(
          `More calls were made under this token than the ledger keeps. Its ${dropped} oldest entries${oldestHeld === null ? "" : ` (all before ${oldestHeld})`} were dropped and are not below: say so in any evidence appendix, and do not describe this list as every call made under this token.`
        );
      }
      if (withheld > 0) {
        notes.push(
          `${withheld} Bitsight ${withheld === 1 ? "entry was" : "entries were"} recorded under a different Bitsight token (or before one was set) and ${withheld === 1 ? "is" : "are"} not shown: this list covers the Bitsight calls made under the token active now, and every bitscore.in call. Do not cite an evidence ref that is not in it.`
        );
      }
      return {
        server: `bitscorecowork ${version}`,
        // Refs restart at E1 with every server process, and a client starts a new process
        // when a conversation is resumed. The id says which ledger a ref belongs to.
        ledger_id: ledger.id,
        started_at: ledger.startedAt,
        ledger_note: "Refs (E1, E2…) belong to this server process. If a ref cited earlier in the conversation is not listed here, or its `_evidence.ledger_id` differs from this `ledger_id`, the server was restarted since: that ref is from a previous ledger which no longer exists, and must not be matched to an entry here.",
        generated_at: new Date(now()).toISOString(),
        token_epoch: epoch,
        token_source: auth.source(),
        session_entries: ledger.size(epoch),
        withheld_other_tokens: withheld,
        first_ref: ledger.firstRef(epoch),
        dropped,
        ...(notes.length ? { note: notes.join(" ") } : {}),
        count: entries.length,
        next_since_ref: kept < all.length ? entries[entries.length - 1].ref : null,
        incomplete_or_gaps: entries.filter((e) => !e.complete || e.gaps.length).map((e) => e.ref),
        entries,
      };
    },
  },
];

Object.assign(module.exports, { resolveOwnCompany, PROBES });
