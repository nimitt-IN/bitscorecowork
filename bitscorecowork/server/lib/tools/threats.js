"use strict";
/** Threats (CVEs), attestations, exposed credentials and breach events. */

const { READ_ONLY, guid, companyGuid, limit, offset, date, bool, out, rowId, ownEstate, ownEstateFields, portfolioSize } = require("./common");

/** How a list that mixes the own estate with third parties is to be counted (lib/tools/common.js). */
const denominatorNote = (what, known) =>
  `${what} For "N of M vendors", N is the third-party figure given here and M is \`portfolio_third_parties\`${known ? "" : ", which is not known from this call: pull the portfolio for the total"}. Never subtract own-estate rows from a group size to get M.`;

/** Names looked up by one bitsight_list_threats call when `q` is a comma list. */
const THREAT_BATCH_MAX = 30;
const { pathSegment, checkedId, ValidationError } = require("../validate");
const { THREAT_EXPOSURE, threatNameMatches, ATTESTATION_SLUGS } = require("../vectors");
const { fitPage, pageEnd, boundSummaries, ownKey, rowsOf, stripHtml, trimDeep } = require("../compact");
const { fetchAllPages } = require("../http");

// ---- Exposed credentials ------------------------------------------------
//
// /v1/exposed-credentials/affected-companies has one row per company and leak,
// and IGNORES a company filter: company_guid=<x> returned all 952 rows on
// 8 October 2026. So the per-company view is built here from a full pass.
// Page size is capped at 100 by the API (422 above it). No credential values
// are ever returned by these endpoints, only leak metadata and counts.
// (20 December 2026: 1,238 affected-company rows and 797 leaks on one portfolio:
// 13 and 8 pages. The 60-second cache in lib/http.js is what makes paging the
// per-company view affordable.)

const EXPOSED_CREDS_ROW_CAP = 10_000;
const ATTESTATION_ROW_CAP = 2_000;

/**
 * Say why a server-side pull is partial. Nothing is carried over between calls: a pull that
 * stopped is started again from the first page by the next call.
 */
function notePull(call, what, pull) {
  if (pull.duplicates > 0) call.gap(`Bitsight sent ${pull.duplicates} of the ${what} more than once; the repeats were dropped`);
  if (pull.complete) return;
  const of = typeof pull.count === "number" ? ` of ${pull.count}` : "";
  const why = {
    time: `stopped at this call's time budget after ${pull.rows.length}${of} ${what}; the result is partial. Narrow the request (a later date, one company) and call again`,
    cap: `stopped at the read cap after ${pull.rows.length}${of} ${what}`,
    repeat: `Bitsight sent the same page of ${what} twice; stopped after ${pull.rows.length}${of}`,
    short: `Bitsight's pages of ${what} ended after ${pull.rows.length}${of}`,
    changed: `the list of ${what} changed while it was being read, twice running; what was read may miss a row or hold one twice. Call again`,
    overrun: `Bitsight sent more ${what} than its own count${of}`,
    duplicates: null,
  }[pull.stopped];
  if (why) call.gap(why);
  else if (pull.stopped !== "duplicates") call.gap(`the pull of ${what} is incomplete`);
}

/** A threat row without the kilobyte of CTI attribute objects (100 rows were ~90 KB). */
function compactThreat(t) {
  if (!t || typeof t !== "object") return t;
  return {
    guid: t.guid,
    name: t.name,
    category: t.category?.slug ?? null,
    severity: t.severity?.level ?? null,
    severity_details: t.severity?.details ?? null,
    first_seen_date: t.first_seen_date,
    last_seen_date: t.last_seen_date,
    exposed_count: t.exposed_count,
    mitigated_count: t.mitigated_count,
    exposure_trend: t.exposure_trend,
    evidence_certainty: t.evidence_certainty,
    epss_score: t.epss?.score ?? null,
    epss_percentile: t.epss?.percentile ?? null,
    dve_score: t.dve?.score ?? null,
    cti_attributes: Array.isArray(t.dve?.cti_attributes) ? t.dve.cti_attributes.map((a) => a?.name ?? a) : [],
  };
}

function compactThreatCompany(c) {
  if (!c || typeof c !== "object") return c;
  return {
    company_guid: c.company_guid,
    company_name: c.company_name,
    exposure_detection: c.exposure_detection,
    evidence_certainty: c.evidence_certainty,
    first_seen_date: c.first_seen_date,
    last_seen_date: c.last_seen_date,
    detection_types: c.detection_types,
    evidence_tags: Array.isArray(c.evidence_tags) ? c.evidence_tags.map((t) => t?.slug ?? t) : [],
    rating: c.rating ?? null,
    industry: c.industry?.name ?? null,
    tier: c.tier ?? null,
    tier_name: c.tier_name ?? null,
  };
}

function compactEvidence(e) {
  if (!e || typeof e !== "object") return e;
  const { evidence_tag, ...rest } = e;
  return trimDeep({ ...rest, evidence_tag: evidence_tag?.slug ?? evidence_tag ?? null });
}

// ---- Breach intelligence --------------------------------------------------
//
// GET /v1/breach-intel/events and /v1/breach-intel/events/{guid}, verified against the
// live API on 20 December 2026 (10 events):
//   - paged with limit/offset, `count` and `links`; newest first by `date`;
//   - list fields: guid, source, date, headline, content, type, category, source_url,
//     companies[{guid,name,domain}], countries[], industries[], severity, rating_impact,
//     source_verified. The detail adds recommended_steps[{order,header,text}], actor,
//     ransomwares, malwares, vulnerabilities, threat_groups, targeted_products, leaked_data,
//     activity_category;
//   - `source` is displayed as "Public Disclosure" or "Ransomware Leak Site" but FILTERED by
//     slug: public_disclosure (9) and ransomware_leak (1). The display name, a comma list
//     and every other guess (ransomware, ransomware_leak_site, leak_site, dark_web, cti)
//     answered 200 with count 0;
//   - `severity` is Low / Medium / High / Critical, case-insensitive, comma list allowed;
//     an unknown value answers 200 with count 0;
//   - `scope` is spm (own organisation: 3) or tprm (portfolio: 7); anything else answers 400;
//   - `companies` is a comma list of company GUIDs; an unknown GUID answers 200 with count 0;
//   - `date_gte` / `date_lte`, `type` and `rating_impact` filter as named; `category`, `q`,
//     `company_guid`, `sort` and unknown parameters are silently ignored (all 10 returned).
//   - `source_verified` was true on every Public Disclosure event and false on the
//     Ransomware Leak Site one. That field, not the source name, is what `verified` reports:
//     a leak-site entry is the attacker's claim, not a confirmed breach.

const BREACH_SOURCES = ["public_disclosure", "ransomware_leak"];
const BREACH_SEVERITIES = ["low", "medium", "high", "critical"];
const THREAT_SORT = [
  "-first_seen_date", "first_seen_date", "-exposed_count", "-last_seen_date", "-exposure_trend", "exposure_trend", "-severity",
];
const NO_EVIDENCE_NOTE = "Bitsight holds no itemised evidence for this threat and company. That is not proof the company is unaffected.";
const UNVERIFIED_NOTE = "Unverified: a claim on a ransomware leak site, not confirmed by the company or a public disclosure.";

function compactBreachEvent(e, summaryChars = 400, stats = null) {
  if (!e || typeof e !== "object") return e;
  const text = typeof e.content === "string" ? e.content.replace(/\s+/g, " ").trim() : null;
  const companies = Array.isArray(e.companies) ? e.companies : [];
  const countries = Array.isArray(e.countries) ? e.countries : [];
  const verified = e.source_verified === true;
  const row = {
    guid: e.guid,
    date: typeof e.date === "string" ? e.date.slice(0, 10) : e.date,
    source: e.source,
    verified,
    severity: e.severity,
    type: e.type,
    category: e.category,
    rating_impact: e.rating_impact,
    headline: e.headline ?? null,
    summary: text && text.length > summaryChars ? `${text.slice(0, summaryChars)}…` : text,
    companies: rowsOf(companies, stats).slice(0, 5).map((c) => ({ guid: c.guid, name: c.name })),
    countries: countries.slice(0, 8).map((c) => c?.code ?? c),
    industries: Array.isArray(e.industries) ? e.industries.slice(0, 4).map((i) => i?.slug ?? i) : [],
    source_url: e.source_url ?? null,
  };
  if (companies.length > 5) row.companies_total = companies.length;
  if (countries.length > 8) row.countries_total = countries.length;
  if (!verified) row.note = UNVERIFIED_NOTE;
  return row;
}

module.exports = [
  {
    name: "bitsight_list_threats",
    title: "Threat catalogue",
    annotations: READ_ONLY,
    description:
      "Threat catalogue (CVEs, vulnerability groups), newest first, with portfolio `exposed_count`. `q`: substring search, or up to 30 comma-separated names looked up in one call. GUIDs: `exact_matches`.",
    inputSchema: {
      type: "object",
      properties: {
        // 600 characters: room for thirty names of twenty characters. One name is at most 200.
        q: { type: "string", _free: true, _maxLen: 600 },
        category_slug: { type: "string", enum: ["vulnerability", "vulnerability_group"] },
        first_seen_date_gte: date(),
        sort: { type: "string", description: "e.g. -exposed_count.", _enum: THREAT_SORT },
        limit: limit(100, 100),
        offset,
      },
    },
    handler: async ({ q, category_slug, first_seen_date_gte, sort, limit: lim, offset: off }, call) => {
      // Several names at once. Bitsight's catalogue has no such filter: checked on
      // 20 December 2026, `q` with a comma list answered count 0, and `name`, `names` and
      // `name__in` were ignored (the whole catalogue came back). So each name is asked for
      // separately here, four at a time, which turns the 25 calls of a daily exposure
      // check into one. A name is a CVE id or a threat's name; an exact match is the
      // same whole-token match as `exact_matches`.
      if (typeof q === "string" && q.includes(",")) {
        const names = [...new Set(q.split(",").map((n) => n.trim()).filter(Boolean))];
        if (names.length > THREAT_BATCH_MAX) throw new ValidationError(`q lists ${names.length} names; at most ${THREAT_BATCH_MAX} are looked up in one call.`);
        if (off !== undefined && off > 0) throw new ValidationError("offset does not apply when q is a list of names.");
        if (names.some((n) => n.length > 200)) throw new ValidationError("each name in q must be at most 200 characters.");
        const lookups = new Array(names.length);
        let failed = 0;
        for (let i = 0; i < names.length; i += 4) {
          await Promise.all(
            names.slice(i, i + 4).map(async (name, j) => {
              try {
                const data = await call.get("/v2/threats", { q: name, category_slug, limit: 10 }, "list");
                const exact = data.results.filter((t) => threatNameMatches(t?.name, name));
                lookups[i + j] = { q: name, found: exact.length > 0, similar_count: data.count - exact.length, matches: exact.map(compactThreat) };
              } catch (err) {
                if (err?.code === "CANCELLED" || err?.code === "NO_TOKEN" || err?.code === "TOKEN_CHANGED" || err?.status === 401 || err?.status === 403) throw err;
                failed += 1;
                lookups[i + j] = { q: name, found: null, error: err?.gap || "request failed" };
              }
            })
          );
        }
        if (failed) call.gap(`${failed} of ${names.length} threat lookups failed: those names are unknown, not absent`);
        const { body, kept } = fitPage(lookups, (page) => ({ lookups: page }), call.budget);
        if (kept < lookups.length) call.gap(`${lookups.length - kept} lookups did not fit this result: ask for those names again`);
        call.meta({ rows: kept, complete: failed === 0 && kept === lookups.length });
        return {
          names_asked: names.length,
          returned: kept,
          found: lookups.slice(0, kept).filter((l) => l.found === true).length,
          not_found: lookups.slice(0, kept).filter((l) => l.found === false).map((l) => l.q),
          note: "`found: false` means the catalogue has no threat of exactly that name: Bitsight does not track it, which is not the same as nobody being exposed. `found: null` is a failed lookup.",
          ...body,
        };
      }
      if (typeof q === "string" && q.length > 200) throw new ValidationError("q must be at most 200 characters.");
      // Bitsight's own default order is exposure_trend, not newest first, which is
      // what this tool has always promised; so say it explicitly.
      // Verified 20 December 2026: the catalogue has two categories, vulnerability (29,374)
      // and vulnerability_group (21), which sum to the unfiltered count. An unknown
      // category_slug is IGNORED and returns every threat with HTTP 200, so it is an enum
      // here. An unknown sort answers 400 "Invalid sort value".
      const data = await call.get("/v2/threats", {
        q,
        category_slug,
        first_seen_date_gte,
        sort: sort || "-first_seen_date",
        limit: lim ?? 100,
        offset: off,
      }, "list");
      const rows = data.results;
      const { body, kept } = fitPage(rows, (page) => ({ results: page.map(compactThreat) }));
      const result = { count: data.count, returned: kept, next_offset: pageEnd(call, off, kept, data.count).next_offset };
      if (q) {
        result.exact_matches = rows.filter((t) => threatNameMatches(t?.name, q)).map((t) => ({ guid: t.guid, name: t.name }));
      }
      return { ...result, ...body };
    },
  },
  {
    name: "bitsight_get_threat_companies",
    title: "Companies exposed to a threat",
    annotations: READ_ONLY,
    description:
      "Portfolio companies observed for a threat, EXPOSED and MITIGATED together; `summaries` splits the counts.",
    inputSchema: {
      type: "object",
      properties: {
        threat_guid: guid(),
        exposure_detection: { type: "string", enum: THREAT_EXPOSURE, _case: "upper" },
        limit: limit(100, 100),
        offset,
      },
      required: ["threat_guid"],
    },
    handler: async ({ threat_guid, exposure_detection, limit: lim, offset: off }, call) => {
      // An unknown exposure_detection value returns 200 with no companies, which
      // would read as "nobody is exposed". Verified on 8 October 2026; the validator enforces the enum.
      const data = await call.get(`/v2/threats/${pathSegment(threat_guid, "threat_guid")}/companies`, {
        exposure_detection,
        limit: lim ?? 100,
        offset: off,
      }, "list");
      // The own organisation is listed like any other company when it is exposed. Checked on
      // 20 December 2026 for three threats (CISA KEV group, a 2026 CVE, POODLE): each list
      // held a row for the token owner's own company GUID (EXPOSED, Tier 1), counted in
      // `summaries`. There the own company is in the portfolio and in a tier; whether an
      // organisation outside its own portfolio would be listed could not be checked. So a caller reporting "vendors exposed" must take the own GUID
      // (bitsight_whoami) out of the rows and the counts itself.
      const rows = data.results;
      // Marked, not removed: the own organisation and its subsidiaries are rows like any
      // other here (and are counted in `summaries`), and are easily chased as vendors.
      const estate = await ownEstate(call);
      const mark = (c) => {
        const row = compactThreatCompany(c);
        return estate?.has(c?.company_guid) && row && typeof row === "object" ? { ...row, own_estate: true } : row;
      };
      const { body, kept } = fitPage(rows, (page) => ({ results: page.map(mark) }));
      const marked = estate ? rows.slice(0, kept).filter((c) => estate.has(c?.company_guid)).length : 0;
      const size = portfolioSize(call);
      return {
        count: data.count,
        summaries: boundSummaries(data.summaries),
        returned: kept,
        next_offset: pageEnd(call, off, kept, data.count).next_offset,
        ...ownEstateFields(estate, marked),
        ...(marked ? { summaries_note: "`summaries` and `count` include the own_estate rows." } : {}),
        // Labelled counts of the rows in THIS result, so nobody derives a denominator.
        third_party_rows: estate ? kept - marked : null,
        own_estate_rows: estate ? marked : null,
        ...size,
        denominator_note: denominatorNote(
          "`third_party_rows` and `own_estate_rows` count the rows in this result (follow next_offset for the rest). `summaries.entity_group_size` is the number of portfolio entries Bitsight assessed for the threat: it INCLUDES the own organisation and its subsidiaries and leaves out alerts-only subscriptions, so it is not a number of vendors.",
          size.portfolio_third_parties !== null
        ),
        ...body,
      };
    },
  },
  {
    name: "bitsight_get_threat_evidence",
    title: "Threat evidence",
    annotations: READ_ONLY,
    description:
      "Evidence for one threat and company: observed identifiers, certainty, dates.",
    inputSchema: {
      type: "object",
      properties: { threat_guid: guid(), company_guid: companyGuid, limit: limit(100, 100), offset },
      required: ["threat_guid", "company_guid"],
    },
    handler: async ({ threat_guid, company_guid, limit: lim, offset: off }, call) => {
      const data = await call.get(
        `/v2/threats/${pathSegment(threat_guid, "threat_guid")}/companies/${pathSegment(company_guid, "company_guid")}/evidence`,
        { limit: lim ?? 100, offset: off },
        "list"
      );
      const rows = data.results;
      const { body, kept } = fitPage(rows, (page) => ({ results: page.map(compactEvidence) }));
      return {
        count: data.count,
        returned: kept,
        next_offset: pageEnd(call, off, kept, data.count).next_offset,
        ...(data.count === 0 ? { note: NO_EVIDENCE_NOTE } : {}),
        ...body,
      };
    },
  },
  {
    name: "bitsight_get_exposed_credentials",
    title: "Exposed credentials",
    annotations: READ_ONLY,
    description:
      "Credential leaks tied to portfolio companies: metadata and counts, never values. With `company_guid`: its leaks, newest first.",
    inputSchema: {
      type: "object",
      properties: {
        company_guid: companyGuid,
        date_added_gte: date(),
        limit: limit(100, 50),
        offset,
      },
    },
    handler: async ({ company_guid, date_added_gte, limit: lim, offset: off }, call) => {
      const guid_ = company_guid;
      const pull = await fetchAllPages(call.get, "/v1/exposed-credentials/affected-companies", { date_added_gte }, EXPOSED_CREDS_ROW_CAP, {
        timeUp: call.timeUp,
        // One row per company and leak: checked live on 20 December 2026 (1,238 rows, 1,238
        // distinct pairs, none missing either field). A row that lacks one of the two has
        // no identity to compare, and is never taken for a repeat of another.
        idOf: (r) => (rowId(r.company_guid) !== null && rowId(r.leak_guid) !== null ? `${r.company_guid} ${r.leak_guid}` : null),
      });
      notePull(call, "affected-company rows", pull);
      const { rows, count, complete } = pull;
      const estate = await ownEstate(call);
      const size = lim ?? 50;
      const start = off ?? 0;

      if (!guid_) {
        const byCompany = new Map();
        for (const r of rows) {
          const c = byCompany.get(r.company_guid) ?? {
            company_guid: r.company_guid, company_name: r.company_name, leaks: 0, records: 0, latest_date_added: null,
            ...(estate?.has(r.company_guid) ? { own_estate: true } : {}),
          };
          c.leaks += 1;
          c.records += Number(r.record_count) || 0;
          if (!c.latest_date_added || String(r.date_added) > c.latest_date_added) c.latest_date_added = r.date_added;
          byCompany.set(r.company_guid, c);
        }
        // Every affected company in one result would be unbounded on a large portfolio, so
        // the list is paged like everything else (limit applies here too).
        //
        // Order: most exposed records first (`records` descending); companies with the same
        // total keep the order Bitsight's rows first named them in, which is oldest
        // `date_added` first (seen 20 December 2026: the raw rows ran from 2017 upwards).
        // The sort is stable, so paging by offset never repeats or skips a company.
        const companies = [...byCompany.values()].sort((a, b) => b.records - a.records);
        // Page size: 200 companies when `limit` is omitted (a row is about 150 characters);
        // `limit` accepts 1 to 100 like every other tool, so it can only narrow the page.
        // (Bitsight's own page size on this endpoint is capped at 100: limit=101 answered
        // 422 on 20 December 2026. That cap is about the server's reads, not this page.)
        const page = companies.slice(start, start + (lim ?? 200));
        const credSize = portfolioSize(call);
        const { body, kept } = fitPage(page, (p) => ({ companies: p }));
        const next = start + kept < companies.length ? start + kept : null;
        call.meta({ rows: kept, complete: complete && next === null });
        return {
          rows_read: rows.length,
          rows_total: count,
          // Two different questions, kept apart. `rows_read_complete`: did the server read
          // every row Bitsight holds (false when the read cap or the time budget stopped
          // it)? `complete`: is everything in THIS result, with no page left to follow? It
          // is what the ledger records too, so `complete: true` never sits beside a
          // `next_offset` that is not null.
          rows_read_complete: complete,
          complete: complete && next === null,
          date_added_gte: date_added_gte ?? null,
          companies_total: companies.length,
          returned: kept,
          next_offset: next,
          ...ownEstateFields(estate, page.slice(0, kept).filter((c) => c.own_estate).length),
          // Of ALL affected companies (not only this page).
          third_party_companies_total: estate ? companies.filter((c) => !c.own_estate).length : null,
          own_estate_companies_total: estate ? companies.filter((c) => c.own_estate).length : null,
          ...credSize,
          denominator_note: denominatorNote(
            "`companies_total` counts every affected portfolio company, the own organisation and its subsidiaries included; `third_party_companies_total` and `own_estate_companies_total` split it (over the whole list, not this page).",
            credSize.portfolio_third_parties !== null
          ),
          ...body,
        };
      }

      const mine = rows.filter((r) => r.company_guid === guid_);
      const leaks = new Map();
      let leaksComplete = true;
      if (mine.length) {
        const all = await fetchAllPages(call.get, "/v1/exposed-credentials/leaks", {}, EXPOSED_CREDS_ROW_CAP, { timeUp: call.timeUp, idOf: (l) => rowId(l.guid) });
        notePull(call, "leaks", all);
        leaksComplete = all.complete;
        for (const l of all.rows) leaks.set(l.guid, l);
      }
      const detailed = mine
        .map((r) => {
          const l = leaks.get(r.leak_guid);
          return {
            leak_name: l?.name ?? null,
            leak_date: l?.leak_date ?? null,
            date_added: r.date_added,
            records: r.record_count,
            unique_domains: r.unique_domain_count,
            data_types_leaked: Array.isArray(l?.data_types_leaked) ? l.data_types_leaked.map((d) => d?.name ?? d) : [],
            // Scrubbed AFTER the tags are stripped and BEFORE the cut: stripping can join
            // two halves of a token that a tag kept apart, and a cut could then leave most
            // of it behind for the final scrub (which looks for whole tokens) to miss.
            description: typeof l?.description === "string" ? call.ctx.auth.scrub(stripHtml(l.description)).slice(0, 280) : null,
            leak_guid: r.leak_guid,
          };
        })
        .sort((a, b) => String(b.date_added).localeCompare(String(a.date_added)));
      const page = detailed.slice(start, start + size);
      const { body, kept } = fitPage(page, (p) => ({ leaks: p }));
      const next = start + kept < detailed.length ? start + kept : null;
      call.meta({ rows: kept, complete: complete && leaksComplete && next === null });
      return {
        company_guid: guid_,
        company_name: mine[0]?.company_name ?? null,
        // A GUID that is well formed but is not in the list reads exactly like a company
        // with nothing exposed. It is said which this is.
        ...(mine.length
          ? {}
          : {
              in_affected_list: false,
              note: `This company GUID is not in Bitsight's exposed-credentials list for this portfolio${date_added_gte ? " for the dates asked for" : ""}. That is not proof of no exposure: the list covers portfolio companies Bitsight has matched to a leak, and a mistyped GUID answers the same way. Check the GUID with bitsight_search_portfolio_company.`,
            }),
        ...(estate?.has(guid_) ? { own_estate: true } : {}),
        rows_read_complete: complete && leaksComplete,
        complete: complete && leaksComplete && next === null,
        date_added_gte: date_added_gte ?? null,
        leaks_total: detailed.length,
        records_total: detailed.reduce((n, d) => n + (Number(d.records) || 0), 0),
        returned: kept,
        next_offset: next,
        ...body,
      };
    },
  },
  {
    name: "bitsight_get_threat_attestations",
    title: "Threat attestations",
    annotations: READ_ONLY,
    description:
      "Companies' own statements on a threat (UNREVIEWED, UNDER_REVIEW, NOT_VULNERABLE, RISK_ACCEPTED). `scope` tprm shows public ones only.",
    inputSchema: {
      type: "object",
      properties: {
        company_guid: companyGuid,
        threat_guid: guid(),
        attestation: { type: "string", _case: "upper", _list: ATTESTATION_SLUGS },
        scope: { type: "string", enum: ["spm", "tprm"], _case: "lower" },
        limit: limit(200, 100),
        offset,
      },
    },
    handler: async ({ company_guid, threat_guid, attestation, scope, limit: lim, offset: off }, call) => {
      const pull = await fetchAllPages(
        call.get,
        "/v1/threats/attestations/",
        { "company.guid": company_guid, "threat.guid": threat_guid, "attestation.slug": attestation, scope },
        ATTESTATION_ROW_CAP,
        // A row names its threat and company; `guid`, when Bitsight sends one, names the row itself.
        { timeUp: call.timeUp, idOf: (r) => rowId(r.guid) ?? (rowId(r.threat?.guid) !== null && rowId(r.company?.guid) !== null && rowId(r.created_time) !== null ? `${r.threat.guid} ${r.company.guid} ${r.created_time}` : null) }
      );
      notePull(call, "attestations", pull);
      const { rows, count, complete } = pull;
      const byAttestation = {};
      for (const r of rows) {
        const k = ownKey(String(r?.attestation?.slug ?? "UNKNOWN"));
        byAttestation[k] = (byAttestation[k] ?? 0) + 1;
      }
      rows.sort((a, b) => String(b?.created_time).localeCompare(String(a?.created_time)));
      const size = lim ?? 100;
      const start = off ?? 0;
      // Whose statements these are: a row about the own organisation or a subsidiary is
      // marked, and the companies are counted both ways, over every row read.
      const estate = await ownEstate(call);
      const isOwn = (r) => Boolean(estate && typeof r?.company?.guid === "string" && estate.has(r.company.guid));
      const companies = new Set(rows.map((r) => r?.company?.guid).filter((g) => typeof g === "string"));
      const ownCompanies = [...companies].filter((g) => estate?.has(g)).length;
      const known = portfolioSize(call);
      const { body, kept } = fitPage(rows.slice(start, start + size), (page) => ({ results: page.map((r) => (isOwn(r) ? { ...r, own_estate: true } : r)) }));
      const next = start + kept < rows.length ? start + kept : null;
      call.meta({ rows: kept, complete: complete && next === null });
      return {
        count: count ?? rows.length,
        complete,
        by_attestation: byAttestation,
        ...ownEstateFields(estate, rows.slice(start, start + kept).filter(isOwn).length),
        companies_total: companies.size,
        third_party_companies_total: estate ? companies.size - ownCompanies : null,
        own_estate_companies_total: estate ? ownCompanies : null,
        ...known,
        denominator_note: denominatorNote(
          "`count` and `by_attestation` count attestation ROWS (one per company and threat), the own organisation's included; `companies_total` is the distinct companies that have made one, split into `third_party_companies_total` and `own_estate_companies_total`. A company with no row has made no attestation.",
          known.portfolio_third_parties !== null
        ),
        returned: kept,
        next_offset: next,
        ...body,
      };
    },
  },
  {
    name: "bitsight_get_breach_events",
    title: "Breach events",
    annotations: READ_ONLY,
    description:
      "Breach events for the own organisation (`scope` spm) and portfolio (tprm), newest first. `event_guid`: one event in full.",
    inputSchema: {
      type: "object",
      properties: {
        event_guid: guid(),
        company_guids: { type: "string", _maxLen: 1000, description: "Comma-separated." },
        date_gte: date(),
        date_lte: date(),
        severity: { type: "string", _case: "lower", _list: BREACH_SEVERITIES, description: "e.g. high,critical" },
        source: { type: "string", enum: BREACH_SOURCES, _case: "lower" },
        scope: { type: "string", enum: ["spm", "tprm"], _case: "lower" },
        rating_impact: bool(),
        limit: limit(100, 25),
        offset,
      },
    },
    outputSchema: out(),
    handler: async ({ event_guid, company_guids, date_gte, date_lte, severity, source, scope, rating_impact, limit: lim, offset: off }, call) => {
      if (event_guid) {
        const e = await call.get(`/v1/breach-intel/events/${pathSegment(event_guid, "event_guid")}`, undefined, ["guid"]);
        call.meta({ rows: 1, complete: true });
        const steps = Array.isArray(e?.recommended_steps)
          ? e.recommended_steps
              .slice()
              .sort((a, b) => (a?.order ?? 0) - (b?.order ?? 0))
              .slice(0, 12)
              .map((s) => ({ header: s?.header ?? null, text: typeof s?.text === "string" ? s.text.slice(0, 600) : null }))
          : [];
        return {
          event: {
            ...compactBreachEvent(e, 2_000),
            actor: e?.actor ?? null,
            activity_category: e?.activity_category ?? null,
            ransomwares: trimDeep(e?.ransomwares ?? []),
            malwares: trimDeep(e?.malwares ?? []),
            vulnerabilities: trimDeep(e?.vulnerabilities ?? []),
            threat_groups: trimDeep(e?.threat_groups ?? []),
            targeted_products: trimDeep(e?.targeted_products ?? []),
            leaked_data: trimDeep(e?.leaked_data ?? null),
            recommended_steps: steps,
          },
        };
      }
      let companies;
      if (company_guids !== undefined) {
        const list = company_guids.split(",").map((s) => s.trim()).filter(Boolean);
        if (!list.length || list.length > 25) throw new ValidationError("company_guids takes 1 to 25 company GUIDs, comma-separated.");
        companies = list.map((g) => checkedId(g, "company_guids")).join(",");
      }
      const data = await call.get("/v1/breach-intel/events", {
        companies,
        date_gte,
        date_lte,
        severity,
        source,
        scope,
        rating_impact: rating_impact === undefined ? undefined : rating_impact ? "true" : "false",
        limit: lim ?? 25,
        offset: off,
      }, "list");
      const rows = data.results;
      const stats = { skipped: 0 };
      const { body, kept } = fitPage(rows, (page) => ((stats.skipped = 0), { events: page.map((e) => compactBreachEvent(e, 400, stats)) }), call.budget);
      if (stats.skipped) call.gap(`${stats.skipped} malformed company entr${stats.skipped === 1 ? "y" : "ies"} in Bitsight's events on this page ${stats.skipped === 1 ? "was" : "were"} skipped`);
      const { next_offset: next, complete } = pageEnd(call, off, kept, data.count);
      return {
        count: data.count,
        returned: kept,
        next_offset: next,
        complete,
        // Counts of THIS PAGE's events, named so: they are not totals for the filter.
        verified_on_page: body.events.filter((e) => e.verified).length,
        unverified_on_page: body.events.filter((e) => !e.verified).length,
        ...body,
      };
    },
  },
];

Object.assign(module.exports, { compactThreat, compactThreatCompany, compactBreachEvent, BREACH_SOURCES, BREACH_SEVERITIES });
