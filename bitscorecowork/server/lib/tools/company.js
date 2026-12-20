"use strict";
/** One company: search, details, findings, assets, certificates, attribution. */

const { READ_ONLY, companyGuid, limit, offset, bool, out, today, addDays, isOwnSubscription, OWN_ESTATE_NOTE } = require("./common");
const net = require("node:net");
const { pathSegment, isIsoDate, ValidationError } = require("../validate");
const {
  SEVERITY_ORDER, severityCategoryFilter, wireRiskVector, normalizeRiskVectorSlugs, ASSET_IMPORTANCE, PRODUCT_SUPPORT,
  INFORMATIONAL_FINDINGS_NOTE,
} = require("../vectors");
const {
  compactFinding, attributionSets, compactAssetFor, fitPage, pageEnd, monthlySample, newestFirst, seriesGaps, ratingChange, ratingBand, trimDeep, DAY_MS,
} = require("../compact");

/** The fields of the company object a reader uses; the rest is UI plumbing. */
const COMPANY_KEEP = [
  "guid", "name", "shortname", "description", "primary_domain", "homepage", "industry", "industry_slug",
  "sub_industry", "sub_industry_slug", "people_count", "ipv4_count", "type", "subscription_type",
  "subscription_type_key", "in_spm_portfolio", "rating_industry_median", "has_company_tree", "is_csp",
  "service_provider", "customer_monitoring_count", "display_url", "industry_average", "industry_percentile",
  "industry_percentile_note",
];

const FINDINGS_COUNT_NOTE =
  "`count` is every finding Bitsight holds for these filters: passes (GOOD), informational vectors and findings that no longer affect the rating included. With affects_rating: true it is the findings in force now (what an asset's `findings.total_count` counts), which still include passes and informational rows: for problems, leave out rows with is_problem: false or informational_vector: true.";
const ASSET_FINDINGS_NOTE =
  "An asset's `findings.total_count` and `counts_by_severity` count the findings in force on it (affects_rating: true). They are NOT a count of weaknesses: they include checks that passed (graded GOOD, filed under `minor`) and informational vectors such as DNSSEC. Do not report them as \"N findings (x severe, y minor)\" problems: call bitsight_get_findings with `asset` and affects_rating: true, and leave out rows with is_problem: false or informational_vector: true. Without affects_rating that tool also returns findings that no longer count.";
const SUMMARY_COUNT_NOTE =
  "These counts are of every finding Bitsight holds for the company, the same as bitsight_get_findings with no filter: passes (GOOD), informational vectors and findings that no longer affect the rating are in them (most of `minor` is passes). They are not counts of open problems: for those, pull findings with affects_rating: true and leave out is_problem: false and informational_vector: true rows.";

/** A rating_details entry without colours, ordering and deep links. */
function compactVectorGrade(d) {
  if (!d || typeof d !== "object") return d;
  const o = { name: d.name, grade: d.grade, rating: d.rating, percentile: d.percentile, category: d.category };
  for (const k of ["beta", "informational", "note", "legacy_slug"]) if (d[k]) o[k] = d[k];
  return o;
}

/** "C=US,O=Example\, Inc.,CN=*.example.com" -> "*.example.com" */
function dnPart(dn, key) {
  const m = new RegExp(`(?:^|,)${key}=((?:\\\\.|[^,])+)`).exec(String(dn ?? ""));
  return m ? m[1].replace(/\\(.)/g, "$1") : null;
}

/**
 * One row per certificate finding.
 *
 * Field locations, verified against the live API on 20 December 2026:
 *   - `earliest_cert_expiration_date` (top level, YYYY-MM-DD) is the expiry Bitsight filters
 *     and sorts on; on every row sampled it equalled the leaf's `endDate`.
 *   - `details.diligence_annotations.certchain[0]` is the leaf: dnsName[], subjectName,
 *     issuerName, startDate / endDate ("YYYY-MM-DD HH:MM:SS"), serialNumber, keyAlgorithm,
 *     keyLength, signatureAlgorithm. `evidence_key` equals the leaf's serialNumber.
 *   - `details.diligence_annotations.sampleName` is the endpoint sampled ("ip:port");
 *     `details.observed_ips` lists every endpoint the certificate was seen on.
 *   - `details.grade` is the FINDING grade (GOOD / FAIR / WARN / BAD / NEUTRAL), not the
 *     vector's letter grade; `diligence_annotations.message` names the issue when there is
 *     one (e.g. "Large number of DNS Names: 42").
 *   - `assets` was empty on certificate findings.
 *
 * The day boundary. Bitsight's expiry is a calendar date, and "today" here is the UTC date.
 * `days_to_expiry` is whole days between the two; `expired` is true only when the expiry
 * date is BEFORE today. A certificate whose expiry date is today has `days_to_expiry: 0`
 * and `expired: false`, though it may already have lapsed earlier in the day: read 0 as
 * "expires today, check now", not as "still valid".
 *
 * An expiry that carries a time and an offset ("2026-12-21T00:00:00+14:00") is converted to
 * the UTC date it falls on; one with a time but no offset ("2026-12-01 00:00:00") is read by
 * its date. One that is not a date at all is passed through as Bitsight sent it with
 * `days_to_expiry: null` and `expired: null`: unknown, never "not expired".
 */
function certificateRow(f, todayIso) {
  const det = f?.details ?? {};
  const da = det.diligence_annotations ?? {};
  const leaf = Array.isArray(da.certchain) ? da.certchain[0] ?? {} : {};
  const raw = f?.earliest_cert_expiration_date ?? leaf.endDate ?? null;
  const text = typeof raw === "string" ? raw.trim() : null;
  // A timestamp that states its own offset is converted to the UTC date it falls on;
  // a bare date, or a time without an offset, is read by its date part as UTC.
  const instant = text !== null && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(text) ? Date.parse(text) : NaN;
  const datePart = Number.isNaN(instant) ? (text !== null ? text.slice(0, 10) : null) : new Date(instant).toISOString().slice(0, 10);
  const known = datePart !== null && isIsoDate(datePart);
  const expires = known ? datePart : typeof raw === "string" || typeof raw === "number" ? String(raw).slice(0, 40) : null;
  const names = Array.isArray(leaf.dnsName) ? leaf.dnsName : [];
  const days = known ? Math.round((Date.parse(`${expires}T00:00:00Z`) - Date.parse(`${todayIso}T00:00:00Z`)) / DAY_MS) : null;
  const row = {
    subject: dnPart(leaf.subjectName, "CN"),
    organisation: dnPart(leaf.subjectName, "O"),
    hostnames: names.slice(0, 6),
    issuer: dnPart(leaf.issuerName, "CN") ?? dnPart(leaf.issuerName, "O"),
    expires,
    days_to_expiry: days,
    expired: days === null ? null : days < 0,
    // Whether Bitsight saw the certificate served AFTER its expiry date. An expired
    // certificate last seen on or before that date was replaced or withdrawn in time, as
    // far as Bitsight observed: of 112 expired rows read on 20 December 2026, 93 were
    // such. Only `true` supports "expired and still being served". null when either date
    // is unknown.
    observed_after_expiry: known && isIsoDate(String(f?.last_seen ?? "").slice(0, 10)) ? String(f.last_seen).slice(0, 10) > expires : null,
    finding_grade: det.grade ?? null,
    // A row graded GOOD is the record of a certificate that passed Bitsight's checks when
    // it was seen, not a fault: `is_problem` is false for it (and null without a grade).
    is_problem: typeof det.grade === "string" ? det.grade !== "GOOD" : null,
    issue: typeof da.message === "string" ? da.message.replace(/[{}]/g, "") : null,
    endpoint: da.sampleName ?? null,
    endpoints_observed: Array.isArray(det.observed_ips) ? det.observed_ips.length : null,
    first_seen: f?.first_seen,
    last_seen: f?.last_seen,
    affects_rating: f?.affects_rating,
    severity_category: f?.severity_category,
    serial: leaf.serialNumber ?? f?.evidence_key ?? null,
    key: leaf.keyAlgorithm ? `${leaf.keyAlgorithm}${leaf.keyLength ? ` ${leaf.keyLength}` : ""}` : null,
    valid_from: typeof leaf.startDate === "string" ? leaf.startDate.slice(0, 10) : null,
  };
  if (names.length > 6) row.hostnames_total = names.length;
  return row;
}

module.exports = [
  {
    name: "bitsight_search_portfolio_company",
    title: "Search portfolio",
    annotations: READ_ONLY,
    description:
      "Find a portfolio company by name or domain: GUID, rating, industry, tier. Not Bitsight's whole catalogue.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", _free: true, _maxLen: 200 },
        limit: limit(50, 10),
        offset,
      },
      required: ["query"],
    },
    handler: async ({ query, limit: lim, offset: off }, call) => {
      const data = await call.get("/v2/portfolio", {
        q: query,
        limit: lim ?? 10,
        offset: off,
        fields: "guid,name,rating,rating_date,industry,primary_domain,tier,tier_name,subscription_type",
      }, "list");
      const results = data.results.map((c) => ({
        guid: c.guid,
        name: c.name,
        primary_domain: c.primary_domain,
        rating: c.rating,
        rating_date: c.rating_date,
        industry: c.industry?.name,
        tier: c.tier,
        tier_name: c.tier_name,
        ...(isOwnSubscription(c) ? { own_estate: true } : {}),
      }));
      // More companies can match than one page holds: the result says how many were
      // returned and where the next page starts, like every other list.
      const start = off ?? 0;
      const { next_offset } = pageEnd(call, start, results.length, data.count);
      const own = results.filter((r) => r.own_estate).length;
      return { count: data.count, offset: start, returned: results.length, next_offset, ...(own ? { own_estate_note: OWN_ESTATE_NOTE } : {}), results };
    },
  },
  {
    name: "bitsight_get_company_details",
    title: "Company details",
    annotations: READ_ONLY,
    description:
      "A company's `current_rating`, `rating_band`, `rating_change` (30/90/365 days), monthly `ratings`, `rating_details` (grade per vector; `informational` ones carry no weight), `industry_slug`.",
    inputSchema: {
      type: "object",
      properties: {
        company_guid: companyGuid,
        include_industry_comparison: bool(),
        full_history: bool(),
      },
      required: ["company_guid"],
    },
    handler: async ({ company_guid, include_industry_comparison, full_history }, call) => {
      // Always fetch the full company object (current_rating, ratings history,
      // rating_details risk vectors, rating_industry_median, etc.). The Bitsight
      // `fields` param RESTRICTS the response to only the listed fields, so it
      // cannot be used to *add* industry_average/percentile — that requires a
      // second, targeted call which we then merge in.
      const path = `/v1/companies/${pathSegment(company_guid, "company_guid")}`;
      const data = await call.get(path, undefined, ["guid"]);
      if (include_industry_comparison) {
        try {
          const cmp = await call.get(path, { fields: "industry_average,industry_percentile" });
          if (cmp && typeof cmp === "object") {
            if ("industry_average" in cmp) data.industry_average = cmp.industry_average;
            if ("industry_percentile" in cmp) {
              // Bitsight sends the percentile as a string. Verified against the live API on
              // 20 December 2026 on four companies: ratings 380, 700, 800 and 800 gave
              // "0", "32", "99" and "99" (industry average 700 each time, and
              // rating_industry_median "below", "below", "above", "above"). So "0" is a
              // real value, the bottom percentile, not a missing one; and it is a band
              // of one hundredth of the industry, not a rank: several companies share it.
              const raw = cmp.industry_percentile;
              const n = typeof raw === "number" ? raw : typeof raw === "string" && /^\d{1,3}(\.\d+)?$/.test(raw.trim()) ? Number(raw.trim()) : null;
              data.industry_percentile = n !== null && n >= 0 && n <= 100 ? n : null;
              data.industry_percentile_note =
                data.industry_percentile === null
                  ? "Bitsight gave no usable industry percentile for this company: unknown, not zero."
                  : `Bitsight's percentile of this company's rating within its industry (0 lowest, 99 highest), sent as text and given here as a number. ${data.industry_percentile === 0 ? "0 is the bottom percentile, a real value and not a missing one; it is not the same as ranked last, because every company in the lowest hundredth shares it." : "It is a band, not a rank."}`;
            }
          }
        } catch (err) {
          if (err?.code === "CANCELLED") throw err;
          // If the comparison call fails, still return the company, but say so: swallowed,
          // a missing industry_average would read as "Bitsight has no industry figure" when
          // it is really a 403 or a timeout.
          call.gap(`industry comparison unavailable: ${err?.gap || "request failed"}`);
        }
      }
      normalizeRiskVectorSlugs(data);

      // The company object carries about a year of daily ratings: 382 entries and 41 KB
      // (20 December 2026), nearly all of it history nobody reads day by day. The default
      // is the current rating, the changes computed from the full series, and one point a
      // month. `ratings[0]` is the current rating.
      // Sorted here (newest first), not assumed sorted: `ratings[0]` and every change below
      // are read off the newest entry.
      // A point dated in the future, an impossible date, or a second rating for one date
      // is dealt with there (lib/compact.js) and reported here as a gap.
      const seriesStats = {};
      const daily = newestFirst(data.ratings, { today: today(call.ctx.now()), stats: seriesStats }).map((r) => ({
        rating_date: r.rating_date,
        rating: r.rating,
        range: r.range,
      }));
      const result = {};
      for (const k of COMPANY_KEEP) if (data[k] !== undefined) result[k] = data[k];
      const current = daily[0] ?? null;
      result.current_rating = current?.rating ?? data.current_rating ?? null;
      result.rating_date = current?.rating_date ?? null;
      result.rating_band = current?.range ?? ratingBand(result.current_rating);
      result.rating_change = {
        d30: ratingChange(daily, 30),
        d90: ratingChange(daily, 90),
        d365: ratingChange(daily, 365),
      };
      result.ratings_sampling = full_history ? "daily" : "monthly";
      result.ratings_days_available = daily.length;
      result.ratings = full_history ? daily : monthlySample(daily);
      result.rating_details =
        data.rating_details && typeof data.rating_details === "object"
          ? Object.fromEntries(Object.entries(data.rating_details).map(([slug, d]) => [slug, compactVectorGrade(d)]))
          : data.rating_details ?? null;
      if (data.primary_company) result.primary_company = trimDeep(data.primary_company);
      for (const gap of seriesGaps(seriesStats)) call.gap(gap);
      call.meta({ rows: 1, complete: true });
      return result;
    },
  },
  {
    name: "bitsight_get_findings_summary",
    title: "Findings summary",
    annotations: READ_ONLY,
    description:
      "Counts of a company's findings by risk vector and by severity category.",
    inputSchema: { type: "object", properties: { company_guid: companyGuid }, required: ["company_guid"] },
    handler: async ({ company_guid }, call) => {
      const data = await call.get(`/v1/companies/${pathSegment(company_guid, "company_guid")}/findings/summaries`, {
        expand: "findings_severity_counts",
      }, ["findings_risk_vector_counts"]);
      normalizeRiskVectorSlugs(data);
      // Built field by field from the four keys Bitsight documents, not passed through: a
      // top-level key of this result is the server's, and an upstream cannot add one
      // (`note`, `message`, `complete`, `cached`… were all tried). `ttps` was empty on every
      // company sampled (20 December 2026); it is bounded in case it is not elsewhere.
      const list = (v) => (Array.isArray(v) ? v.filter((x) => x !== null && typeof x === "object").map((x) => trimDeep(x)) : []);
      const result = {
        findings_count: typeof data.findings_count === "number" ? data.findings_count : null,
        findings_risk_vector_counts: list(data.findings_risk_vector_counts),
        findings_severity_counts: list(data.findings_severity_counts),
        ttps: list(data.ttps).slice(0, 25),
      };
      if (Array.isArray(data.ttps) && data.ttps.length > 25) result.ttps_total = data.ttps.length;
      // A named field that is there but is not a list reads, after this, as an empty list:
      // "no findings". It is said that it was unreadable, and the result is not complete.
      const unreadable = ["findings_risk_vector_counts", "findings_severity_counts", "ttps"].filter((k) => data[k] !== undefined && data[k] !== null && !Array.isArray(data[k]));
      if (typeof data.findings_count !== "number" && data.findings_count !== undefined && data.findings_count !== null) unreadable.push("findings_count");
      // What the summary counts. Checked on 20 December 2026: `findings_count` was 98,346,
      // the vector counts summed to it, and the findings endpoint returned 98,346 with no
      // filter and 26,811 with affects_rating=true.
      result.count_note = SUMMARY_COUNT_NOTE;
      if (unreadable.length) call.gap(`Bitsight's summary had ${unreadable.join(", ")} in a form that could not be read; ${unreadable.length === 1 ? "it is" : "they are"} shown empty, which is not "none"`);
      call.meta({ rows: result.findings_risk_vector_counts.length, complete: unreadable.length === 0 });
      return result;
    },
  },
  {
    name: "bitsight_get_findings",
    title: "Findings",
    annotations: READ_ONLY,
    description:
      "A company's findings, compact, with `remediation_messages` (texts in `remediation_guide`). `asset`: one host or IP. `full_detail`: untrimmed, 5 a page.",
    inputSchema: {
      type: "object",
      properties: {
        company_guid: companyGuid,
        risk_vector: {
          type: "string",
          _vector: true,
          description: "e.g. open_ports",
        },
        min_severity: {
          type: "string",
          enum: SEVERITY_ORDER,
          _case: "lower",
          description: "And above.",
        },
        affects_rating: bool(),
        asset: { type: "string", _host: true, _maxLen: 253 },
        limit: { type: "integer", _max: 30, _min: 1 },
        offset,
        full_detail: bool(),
      },
      required: ["company_guid"],
    },
    handler: async ({ company_guid, risk_vector, min_severity, affects_rating, asset, limit: lim, offset: off, full_detail }, call) => {
      const path = `/v1/companies/${pathSegment(company_guid, "company_guid")}/findings`;
      // full_detail rows are Bitsight's own objects, about 6,000 characters each: five a
      // page. A larger `limit` is lowered to five (and `limit_applied` says so), like a
      // limit above any tool's maximum.
      const pageSize = full_detail ? Math.min(lim ?? 5, 5) : lim ?? 30;
      // An unrecognised risk_vector returns 200 with an empty set rather than an error, so
      // an empty answer is not proof of a clean company. The validator has already resolved
      // the name to a known canonical slug; the wire slug is what is sent.
      const data = await call.get(path, {
        severity_category: severityCategoryFilter(min_severity),
        affects_rating: affects_rating === undefined ? undefined : affects_rating ? "true" : "false",
        limit: pageSize,
        offset: off,
        expand: "attributed_companies",
        risk_vector: risk_vector ? wireRiskVector(risk_vector) : undefined,
        // `assets.asset` filters to the findings on one host or IP, server-side. Verified
        // against the live API on 20 December 2026 (98,346 findings unfiltered):
        //   - assets.asset=<one IP> -> count 3, and every row's `assets` was that IP;
        //     assets.asset=<one hostname> -> count 58, every row that host. `assets__asset`
        //     behaved identically; the plain name `asset` is IGNORED (all 98,346 came back);
        //   - the match is EXACT and case-sensitive on Bitsight's lower-case form: the name
        //     in upper case, its parent domain, a prefix of it and a CIDR all returned count 0. The
        //     validator lower-cases the value and accepts one hostname or IP only (a comma
        //     list would be read by Bitsight as several assets);
        //   - it combines with risk_vector, severity_category and expand (the same host +
        //     ssl_configurations -> 16);
        //   - an asset Bitsight has nothing on answers 200 with count 0, exactly like a typo.
        //     So an empty answer carries a `note`: no findings recorded on that asset is not
        //     the same as the asset being clean, or being attributed to the company at all.
        "assets.asset": asset,
      }, "list");

      normalizeRiskVectorSlugs(data);
      const rows = data.results;
      const stats = { skipped: 0 };
      const { body, kept } = fitPage(rows, (page) => {
        if (full_detail) return { results: page };
        const guide = {};
        const attribution = attributionSets();
        stats.skipped = 0;
        const results = page.map((f) => compactFinding(f, guide, stats, attribution));
        return { remediation_guide: guide, attributed_company_sets: attribution.sets, results };
      }, call.budget);
      if (stats.skipped) call.gap(`${stats.skipped} malformed entr${stats.skipped === 1 ? "y" : "ies"} in Bitsight's asset or company lists on this page ${stats.skipped === 1 ? "was" : "were"} skipped`);
      const shown = rows.slice(0, kept);
      const good = shown.filter((f) => f?.details?.grade === "GOOD").length;
      const informational = shown.some((f) => f?.informational_vector === true);
      return {
        count: data?.count,
        // What `count` counts. Verified against the live API on 20 December 2026: for one host, this endpoint
        // returned 97 rows unfiltered and 2 with affects_rating=true, and the asset list's
        // `findings.total_count` for that host was 2 (4 and 4 on another host).
        ...(affects_rating === true
          ? {}
          : { count_note: FINDINGS_COUNT_NOTE }),
        ...(asset ? { asset } : {}),
        ...(lim !== undefined && lim > pageSize ? { limit_requested: lim } : {}),
        limit_applied: pageSize,
        returned: kept,
        next_offset: pageEnd(call, off, kept, data.count).next_offset,
        ...(good ? { good_rows: good, good_rows_note: "Rows with finding_grade GOOD (is_problem: false) record a check that passed. They are not faults: leave them out of any count of problems." } : {}),
        ...(informational ? { informational_note: INFORMATIONAL_FINDINGS_NOTE } : {}),
        ...(asset && data?.count === 0
          ? {
              note: `No findings on ${asset} in Bitsight's data for this company with these filters. That is not proof the asset is clean, and it does not show the asset is attributed to the company: Bitsight matches the exact hostname or IP only, and answers the same way for an asset it does not know. Check the spelling against bitsight_get_assets, and attribution with bitsight_get_attribution_reasons.`,
            }
          : {}),
        ...body,
      };
    },
  },
  {
    name: "bitsight_get_assets",
    title: "Assets",
    annotations: READ_ONLY,
    description:
      "A company's internet-facing assets: importance, hosting, attributing subsidiary, services, products with support status. An asset repeats per attributing subsidiary: rows are not hosts.",
    inputSchema: {
      type: "object",
      properties: {
        company_guid: companyGuid,
        importance: {
          type: "string",
          _case: "lower",
          _list: ASSET_IMPORTANCE,
          description: "e.g. critical,high",
        },
        product_support: {
          type: "string",
          _case: "lower",
          _list: PRODUCT_SUPPORT,
          description: "e.g. obsolete-version,obsolete-package (end-of-life)",
        },
        q: { type: "string", _free: true, _maxLen: 200 },
        limit: limit(50, 50),
        offset,
      },
      required: ["company_guid"],
    },
    handler: async ({ company_guid, importance, product_support, q, limit: lim, offset: off }, call) => {
      // Bitsight filters on `importance_categories` (comma list), verified on 8 October
      // 2026: critical + high + medium + low = the unfiltered count exactly. An unknown
      // value returns 200 with count 0, so the validator checks it rather than pass it through.
      // `product.support` and `q` were verified on 20 December 2026 (see vectors.js): they
      // combine with each other and with importance_categories, and `q` matched host, IP,
      // product name and tag text.
      const data = await call.get(`/v1/companies/${pathSegment(company_guid, "company_guid")}/assets`, {
        importance_categories: importance,
        "product.support": product_support,
        q,
        limit: lim ?? 50,
        offset: off,
      }, "list");
      const rows = data.results;
      const stats = { skipped: 0 };
      const project = compactAssetFor(product_support ? product_support.split(",") : null, stats);
      const { body, kept } = fitPage(rows, (page) => ((stats.skipped = 0), { results: page.map(project) }));
      if (stats.skipped) call.gap(`${stats.skipped} malformed product entr${stats.skipped === 1 ? "y" : "ies"} on this page ${stats.skipped === 1 ? "was" : "were"} skipped`);
      return {
        count: data?.count,
        returned: kept,
        next_offset: pageEnd(call, off, kept, data.count).next_offset,
        // Verified against the live API on 20 December 2026 on two hosts:
        // `findings.total_count` was 2 and 4, the findings endpoint with affects_rating=true
        // returned 2 and 4, and without it 97 and 101. On the second host the 4 were one
        // severe and one material fault, a certificate graded GOOD and a DNSSEC row
        // (informational), the last two both in the `minor` bucket: read out as "4 findings
        // (1 severe, 1 material, 2 minor)" they look like four weaknesses.
        findings_note: ASSET_FINDINGS_NOTE,
        ...body,
      };
    },
  },
  {
    name: "bitsight_get_certificates",
    title: "TLS certificates",
    annotations: READ_ONLY,
    description:
      "A company's TLS certificates, soonest expiry first, with `days_to_expiry`. Default: unexpired, seen in the last 30 days. `expired_only`: latest expired first.",
    inputSchema: {
      type: "object",
      properties: {
        company_guid: companyGuid,
        expiring_within_days: { type: "integer", _max: 3650, _min: 0 },
        include_expired: bool(),
        expired_only: bool(),
        seen_within_days: { type: "integer", _max: 400, _min: 1 },
        limit: limit(100, 50),
        offset,
      },
      required: ["company_guid"],
    },
    outputSchema: out(),
    handler: async ({ company_guid, expiring_within_days, include_expired, expired_only, seen_within_days, limit: lim, offset: off }, call) => {
      // Certificates are the ssl_certificates findings: 23,749 of them on one company on
      // 20 December 2026, about 7 KB each, so a client-side pass over all of them is not
      // an option. Verified that day that the findings endpoint does the work itself:
      //   sort=earliest_cert_expiration_date        ascending by expiry (and `-` descending)
      //   earliest_cert_expiration_date_gte / _lte  window on expiry, inclusive
      //   last_seen_gte                             drops certificates no longer served
      //   fields=…                                  restricts the keys returned
      // An unknown `sort` value is ignored with HTTP 200 (default order: verified on
      // 20 December 2026 with sort=bogus), so the sort column here is fixed, not a parameter.
      //
      // The three windows (all dates are UTC calendar dates; "today" is the server's UTC date):
      //   default                 expires today or later, soonest first
      //   expiring_within_days N  expires from today to today + N inclusive. N = 0 is
      //                           "expires TODAY" (3 certificates when checked), not
      //                           "no limit" and not "already expired"
      //   include_expired         no lower bound: expired and unexpired together, OLDEST
      //                           expiry first (the first rows checked expired in 2010)
      //   expired_only            expires before today, MOST RECENTLY expired first. Verified:
      //                           sort=-earliest_cert_expiration_date with _lte=yesterday
      //                           returned 865 rows from 2026-12-19 downwards, and offset
      //                           paging continued the same order (`_lt=today` gave the same
      //                           865). It cannot be combined with expiring_within_days,
      //                           which looks forward.
      if (expired_only && expiring_within_days !== undefined) {
        throw new ValidationError("expired_only cannot be combined with expiring_within_days: one looks back, the other forward. For certificates expiring today use expiring_within_days: 0.");
      }
      const todayIso = today(call.ctx.now());
      const seenDays = seen_within_days ?? 30;
      const from = expired_only || include_expired ? null : todayIso;
      const to = expired_only ? addDays(todayIso, -1) : expiring_within_days === undefined ? null : addDays(todayIso, expiring_within_days);
      const data = await call.get(`/v1/companies/${pathSegment(company_guid, "company_guid")}/findings`, {
        risk_vector: "ssl_certificates",
        sort: expired_only ? "-earliest_cert_expiration_date" : "earliest_cert_expiration_date",
        earliest_cert_expiration_date_gte: from ?? undefined,
        earliest_cert_expiration_date_lte: to ?? undefined,
        last_seen_gte: addDays(todayIso, -seenDays),
        fields: "evidence_key,earliest_cert_expiration_date,first_seen,last_seen,affects_rating,severity_category,details",
        limit: lim ?? 50,
        offset: off,
      }, "list");
      const rows = data.results;
      const { body, kept } = fitPage(rows, (page) => ({ certificates: page.map((f) => certificateRow(f, todayIso)) }), call.budget);
      const { next_offset: next, complete } = pageEnd(call, off, kept, data.count);
      return {
        company_guid,
        // Every date in this result is a UTC calendar date, and so is "today".
        as_of: todayIso,
        timezone: "UTC",
        window: { expires_from: from, expires_to: to, seen_since: addDays(todayIso, -seenDays) },
        order: expired_only ? "latest expiry first" : "soonest expiry first",
        count: data?.count ?? null,
        returned: kept,
        next_offset: next,
        complete,
        ...body,
      };
    },
  },
  {
    name: "bitsight_get_attribution_reasons",
    title: "Why an asset is attributed",
    annotations: READ_ONLY,
    description:
      "Why Bitsight attributes a `domain` or `ip` (one of them) to a company. `attributed: false` is not proof the asset is unrelated.",
    inputSchema: {
      type: "object",
      properties: {
        company_guid: companyGuid,
        // (The length bounds are enforced by the validators themselves; they are declared too.)
        domain: { type: "string", _host: true, _maxLen: 254 },
        ip: { type: "string", _cidr: true, _maxLen: 60, description: "IP or CIDR." },
      },
      required: ["company_guid"],
    },
    outputSchema: out(),
    handler: async ({ company_guid, domain, ip }, call) => {
      if ((domain === undefined) === (ip === undefined)) {
        throw new ValidationError("Give exactly one of domain or ip.");
      }
      // Both arguments were checked by the same validators as `asset` (lib/validate.js): a
      // hostname with a trailing dot or a single label is accepted like anywhere else, and
      // `ip` is a real address or CIDR network, never a bare word. One is not the other:
      if (domain !== undefined && net.isIP(domain)) {
        throw new ValidationError("domain is an IP address: pass it as `ip`.");
      }
      // GET /v1/companies/{guid}/infrastructure/reasons/, verified against the live API on 20 December 2026:
      //   - exactly one of `domain` or `net_cidr`: neither, or both, answers 400;
      //   - a hostname in `net_cidr` answers 400 "Invalid net_cidr", so the two are kept apart here;
      //   - WITHOUT all_matching_cidrs=true a single attributed IP returned [] because only an
      //     exact entry matches; WITH it the covering /24 came back. The same for a subdomain
      //     and all_matching_domains. So the "all matching" flag is always sent: without it an
      //     attributed asset reads as unattributed.
      //   - nothing attributed came back as [] (HTTP 200). Anything that is not an array (a
      //     null body, an object, a page of HTML) is refused as a wrong-shape answer, because
      //     "not attributed" is a finding in its own right and must not be inferred from noise.
      //   - `reasons` was an empty list on every entry checked; `source` carried the explanation.
      const body = await call.get(
        `/v1/companies/${pathSegment(company_guid, "company_guid")}/infrastructure/reasons/`,
        domain !== undefined ? { domain, all_matching_domains: "true" } : { net_cidr: ip, all_matching_cidrs: "true" },
        "array"
      );
      const list = body;
      // At most 50 entries are returned; when Bitsight sent more, the result says how many.
      const matches = list.slice(0, 50).map((m) => ({
        source: m?.source ?? null,
        cidr: m?.cidr ?? null,
        domain: m?.domain ?? null,
        as_number: m?.as_number ?? null,
        whois_url: m?.whois_url ?? null,
        reasons: trimDeep(m?.reasons ?? []),
      }));
      if (list.length > 50) call.gap(`Bitsight returned ${list.length} matching entries; the first 50 are shown`);
      call.meta({ rows: matches.length, complete: list.length <= 50 });
      return {
        company_guid,
        queried: domain !== undefined ? { domain } : { ip },
        attributed: matches.length > 0,
        matches_total: list.length,
        matches_returned: matches.length,
        complete: list.length <= 50,
        matches,
        ...(matches.length
          ? {}
          : { note: "No infrastructure entry of this company matches. Bitsight does not attribute this asset to it; that is not proof the asset is unrelated to the organisation." }),
      };
    },
  },
];

module.exports.certificateRow = certificateRow;
module.exports.dnPart = dnPart;
