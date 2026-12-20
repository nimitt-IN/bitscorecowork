"use strict";
/** The portfolio as a whole: companies, alerts, statistics, fourth parties, products. */

const { READ_ONLY, guid, companyGuid, limit, offset, date, bool, out, today, addDays, rowId, isOwnSubscription, OWN_ESTATE_NOTE, notePortfolio } = require("./common");

/**
 * What Bitsight's portfolio statistics are figures OF. Verified against the live API on
 * 20 December 2026, against one portfolio's own rows (30 entries, all rated that day):
 *   - they cover every entry in scope, the own organisation and its subsidiaries included
 *     (the bands summed to 30, and min, max and median matched all 30 rows, not the 17
 *     third parties, whose median was 690 against Bitsight's 700);
 *   - mean and median are rounded DOWN to a multiple of 10: the rows averaged 647.33 and
 *     Bitsight said 640; three tiers gave 405 -> 400 (mean and median alike), 588.33 -> 580
 *     and 566.67 -> 560.
 * So `mean: 640` beside thirty rows that average 647 is not an error, and is not the mean
 * of any rows a caller happens to be showing.
 */
const STATISTICS_NOTE =
  "Bitsight's own figures for every company in scope, the user's own organisation and its subsidiaries included (not third parties only). `mean` and `median` are rounded down to a multiple of 10, so they can sit a few points under an average worked from the rows: quote them as Bitsight's portfolio figures, not as the mean of rows shown.";
const { pathSegment, ValidationError } = require("../validate");
const { CVM, CVM_LEGACY, WEB_HEADERS } = require("../vectors");
const { fitPage, pageState, pageEnd, boundSummaries, round } = require("../compact");
const { fetchAllPages } = require("../http");

/**
 * Companies per fetch_all response. A compact row is about 175 characters, so 200 rows are
 * about 35,000: inside the 40,000-character limit every result has (lib/compact.js). A
 * larger portfolio comes back in chunks, each fetched server-side in full.
 */
const PORTFOLIO_CHUNK = 200;

/** Alerts per fetch_all response: a compact alert is about 290 characters. */
const ALERTS_CHUNK = 120;

function compactAlert(a) {
  return {
    guid: a.guid,
    alert_type: a.alert_type,
    alert_date: a.alert_date,
    start_date: a.start_date,
    company_name: a.company_name,
    company_guid: a.company_guid,
    severity: a.severity,
    trigger: a.trigger,
    alert_set_name: a.alert_set_name,
    folder_name: a.folder_name,
  };
}

// ---- Fourth parties: service providers and products ------------------------
//
// Verified against the live API on 20 December 2026:
//   GET /v1/tiers                                   a bare array of tiers; each lists its company GUIDs
//   GET /v1/tiers/{tier}/providers                  { count, results } — no `links`
//   GET /v1/portfolio/providers                     the same shape across the whole portfolio (768 rows)
//   GET …/providers/{provider_guid}/companies       who depends on one provider (limit/offset work)
//   GET /v1/portfolio/products, /v1/tiers/{tier}/products     { count, results }; `q` searches names
//   GET /v1/portfolio/products/{product_guid}/companies
// Traps:
//   - `relative_criticality` filters on ONE value. A comma list ("critical,high") and an
//     unknown value both answer 200 with count 0, so it is a single-value enum here.
//   - an unknown `sort` column answers 400 naming the valid columns (the lists below);
//   - an unknown tier answers 404; `limit=1000` is honoured, so the server sets its own cap;
//   - `provider_is_csp` was false for every provider checked, AWS included, and
//     `provider_is_csp=true` matched nothing. The field is passed through as Bitsight gives
//     it; it is not offered as a filter.
// `percent_dependent_company` is the share of the scoped companies that use the provider;
// `percent_dependent` is the share of their domains.

const CRITICALITY = ["critical", "high", "medium", "low"];
// Lists are always sorted by -relative_importance (most important first). Bitsight accepts
// more sort columns; its full lists,
// from the 400 it returns for an unknown column (20 December 2026):
//   providers: provider_industry, percent_dependent_company, product_types, product_count,
//     percent_dependent, last_seen_date, relative_importance, provider_hq_country_code,
//     provider_is_csp, provider_rating_date, relationship_source, company_count,
//     relative_criticality, provider_rating, domain_count, provider_name, is_high_confidence
//   products: provider_industry, percent_dependent_company, product_types, percent_dependent,
//     last_seen_date, relative_importance, product_name, relationship_source,
//     business_functions, company_count, relative_criticality, domain_count, provider_name,
//     is_high_confidence
function compactProvider(p) {
  const types = Array.isArray(p.product_types) ? p.product_types : [];
  const row = {
    provider_guid: p.provider_guid,
    provider_name: p.provider_name,
    provider_industry: p.provider_industry,
    provider_rating: p.provider_rating ?? null,
    provider_rating_date: p.provider_rating_date ?? null,
    provider_hq_country_code: p.provider_hq_country_code ?? null,
    provider_is_csp: p.provider_is_csp ?? null,
    relative_criticality: p.relative_criticality,
    relative_importance: round(p.relative_importance, 3),
    percent_dependent_company: p.percent_dependent_company,
    percent_dependent: p.percent_dependent,
    company_count: p.company_count,
    dependent_companies: p.company_count,
    product_count: p.product_count,
    domain_count: p.domain_count,
    product_types: types.slice(0, 8),
    is_high_confidence: p.is_high_confidence,
    last_seen_date: p.last_seen_date,
  };
  if (types.length > 8) row.product_types_total = types.length;
  return row;
}

/**
 * What Bitsight's two percentages are percentages OF. Verified against the live API on
 * 20 December 2026 (portfolio of 30: the own organisation, 12 of its subsidiaries and 17
 * third parties; tiers of 2, 6 and 3):
 *
 *   percent_dependent_company = company_count ÷ a base, × 100. Portfolio-wide the base was
 *     17 on all 768 providers (15 companies = 88.2%), not 30: the own organisation and its
 *     subsidiaries are left out, and none of them appears in a provider's drill-down. For
 *     a tier the base was the tier's own size (6 of 6; and 2 of 2 for a tier that holds the
 *     own organisation, which IS listed in that tier's drill-down).
 *   percent_dependent = domain_count ÷ a domain base, × 100, and is NOT a share of
 *     anything a reader would guess: it reached 352.4 on a provider and 1,050 on a company
 *     in a drill-down (21 domains against a base of 2), because one of the company's
 *     domains is counted once for each product it uses.
 *
 * The base is not sent, so it is worked back from the rows (company_count × 100 ÷
 * percent_dependent_company, which agreed on every row sampled) and returned beside them.
 */
function shareBase(rows, tier) {
  const bases = new Set();
  for (const r of Array.isArray(rows) ? rows : []) {
    if (typeof r?.company_count === "number" && typeof r?.percent_dependent_company === "number" && r.percent_dependent_company > 0) {
      bases.add(Math.round((r.company_count * 100) / r.percent_dependent_company));
    }
  }
  const base = bases.size === 1 ? [...bases][0] : null;
  return {
    base_companies: base,
    base_note:
      (base === null
        ? "The number of companies `percent_dependent_company` is a share of could not be worked out from these rows. "
        : `\`percent_dependent_company\` is \`company_count\` as a share of ${base} companies (\`base_companies\`, worked back from Bitsight's own figures). `) +
      (tier
        ? "For a tier that is normally every company in the tier."
        : "Portfolio-wide, Bitsight leaves the own organisation and its subsidiaries out of this base and out of the drill-down, so it is smaller than the portfolio: say \"N of base_companies third parties\", never \"of the portfolio\".") +
      " `percent_dependent` is a ratio of dependent domains to a domain base and can pass 100 (a domain counts once per product): do not present it as a percentage of companies or of the portfolio; use `domain_count`.",
  };
}

/** The same warnings for a drill-down (the companies that depend on one provider or product). */
const dependentNotes = (tier) => ({
  percent_dependent_note: "`percent_dependent` here is the company's dependent domains (`domain_count`) against Bitsight's count of its domains, × 100. It is not capped at 100 (1,050 was seen: a domain counts once per product) and is not a share of the portfolio. Rank by it if useful; quote `domain_count`.",
  scope_note: tier
    ? "Every company of the tier that depends on it, the own organisation included if it is in the tier."
    : "Third parties only: portfolio-wide, Bitsight does not list the own organisation or its subsidiaries here, so their absence does not show they are independent of it.",
});

function compactProduct(p) {
  return {
    product_guid: p.product_guid,
    product_name: p.product_name,
    product_types: Array.isArray(p.product_types) ? p.product_types.slice(0, 6) : p.product_types,
    business_functions: p.business_functions,
    provider_guid: p.provider_guid,
    provider_name: p.provider_name,
    relative_criticality: p.relative_criticality,
    relative_importance: round(p.relative_importance, 3),
    percent_dependent_company: p.percent_dependent_company,
    percent_dependent: p.percent_dependent,
    company_count: p.company_count,
    dependent_companies: p.company_count,
    domain_count: p.domain_count,
    is_high_confidence: p.is_high_confidence,
    last_seen_date: p.last_seen_date,
  };
}

function compactDependent(c) {
  return {
    company_guid: c.company_guid,
    company_name: c.company_name,
    company_rating: c.company_rating ?? null,
    company_rating_date: c.company_rating_date ?? null,
    company_hq_country_code: c.company_hq_country_code ?? null,
    percent_dependent: c.percent_dependent,
    domain_count: c.domain_count,
    is_high_confidence: c.is_high_confidence,
  };
}

/** One page of a { count, results } list, compacted and fitted. */
async function listPage(call, path, params, key, project, { limit: lim, offset: off }) {
  const data = await call.get(path, { ...params, limit: lim, offset: off }, "list");
  const rows = data.results;
  const { body, kept } = fitPage(rows, (page) => ({ [key]: page.map(project) }), call.budget);
  const { next_offset, complete } = pageEnd(call, off, kept, data.count);
  return { count: data.count, returned: kept, next_offset, complete, ...body };
}

/**
 * Where a server-side chunk (fetch_all) leaves the caller. `pull` is fetchAllPages' answer
 * and `kept` the rows that fitted. The rule is pageState's, with one addition: when
 * Bitsight's pages ran out, or repeated, before its own count was reached, that is a gap
 * and there is nothing further to ask for.
 */
function chunkEnd(call, start, kept, pull) {
  const state = pageState(start, kept, pull.count);
  if (pull.duplicates > 0) {
    // Once a repeat has been dropped, the rows returned no longer line up with Bitsight's
    // offsets: `start + kept` would point back inside rows already returned (a chunk of
    // 300 with one repeat returned 299 rows, offered 299, and the next chunk began with
    // the 300th again). The next offset is where the pull got to in BITSIGHT's numbering,
    // and a chunk that saw a repeat is never called complete: a repeated row usually
    // means another one was pushed out of view.
    call.gap(`Bitsight sent ${pull.duplicates} row${pull.duplicates === 1 ? "" : "s"} more than once; the repeats were dropped, and other rows may be missing`);
    if (pull.stopped === "changed" || pull.stopped === "overrun" || kept === 0) return { next_offset: null, complete: false };
    const reached = kept === pull.rows.length ? pull.read : pull.positions[kept - 1] + 1;
    const next = start + reached;
    return { next_offset: Number.isFinite(pull.count) && next < pull.count ? next : null, complete: false };
  }
  if (pull.stopped === "changed" || pull.stopped === "duplicates" || pull.stopped === "overrun") {
    // The offsets cannot be trusted: a row may be missing or doubled. Nothing to resume from.
    call.gap(
      pull.stopped === "changed"
        ? "the list changed while it was being read, twice running; rows may be missing or repeated. Call again"
        : pull.stopped === "overrun"
          ? `Bitsight sent more rows than its own count of ${pull.count}`
          : "rows were repeated, so others may be missing. Call again"
    );
    return { next_offset: null, complete: false };
  }
  if (!state.complete && kept === pull.rows.length && (pull.stopped === "short" || pull.stopped === "repeat")) {
    call.gap(`Bitsight reported ${pull.count} rows but its pages ${pull.stopped === "repeat" ? "repeated" : "ended"} at ${start + kept}`);
    return { next_offset: null, complete: false };
  }
  if (state.gap) call.gap(state.gap);
  return { next_offset: state.next_offset, complete: state.complete };
}

// ---- Portfolio statistics ---------------------------------------------------

const GRADE_POINTS = { A: 4, B: 3, C: 2, D: 1, F: 0 };

/**
 * Verified against the live API on 20 December 2026:
 *   - `ratings` holds min_rating, max_rating, median_rating, mean_rating and
 *     entity_count_by_bucket, whose keys were exactly advanced, intermediate and basic;
 *   - the three bands summed to 30, the size of the portfolio, for today and for
 *     2026-09-20, 2026-03-20 and 2025-12-25 alike. That is what back-dating today's
 *     membership would look like, but the portfolio checked may simply not have changed in a
 *     year, so it does not settle whether Bitsight uses today's companies or the companies
 *     of the day. The totals of both dates are therefore returned and compared here;
 *   - percent_companies_below_average is not a share of those 30: 5 companies were 17.86%,
 *     a denominator of 28 (companies without a grade on the vector are left out).
 * The band keys are read from the response, not assumed, and a company total is their sum.
 */
function shapeStatistics(data) {
  const r = data?.ratings ?? null;
  const vectors = (Array.isArray(data?.risk_vector_averages) ? data.risk_vector_averages : [])
    .filter((v) => v !== null && typeof v === "object")
    .map((v) => {
      const slug = v.risk_vector_slug === CVM_LEGACY ? CVM : v.risk_vector_slug;
      const row = {
        risk_vector: slug,
        name: slug === CVM ? "Critical Vulnerability Management" : v.risk_vector,
        average_grade: v.average_grade,
        companies_below_average: v.companies_below_average,
        percent_companies_below_average: v.percent_companies_below_average,
      };
      if (slug === WEB_HEADERS || slug === "dnssec") row.informational = true;
      return row;
    });
  let ratings = null;
  if (r !== null && typeof r === "object" && !Array.isArray(r)) {
    // The total is taken from Bitsight's own object, before it is bounded for display:
    // summed afterwards, an "(entries omitted)" counter would have been added in as if it
    // were a band of companies.
    const raw = r.entity_count_by_bucket;
    const counts = raw !== null && typeof raw === "object" && !Array.isArray(raw) ? Object.values(raw).filter((n) => typeof n === "number" && Number.isFinite(n)) : [];
    const bands = boundSummaries(raw ?? null);
    ratings = {
      min: r.min_rating,
      max: r.max_rating,
      median: r.median_rating,
      mean: r.mean_rating,
      mean_scope: "all companies in scope, own estate included; rounded down to 10",
      companies_by_band: bands,
      companies_total: counts.length ? counts.reduce((a, b) => a + b, 0) : null,
    };
  }
  return { ratings, risk_vector_averages: vectors };
}

const TOTAL_CHANGED_NOTE =
  "The two dates cover a different number of companies, so the portfolio's membership changed between them. The rating and band deltas mix that change with real movement: do not present them as the portfolio improving or worsening without saying so.";
const TOTAL_SAME_NOTE =
  "The two dates cover the same number of companies. That does not prove they are the same companies: one could have left and another joined. Bitsight's statistics do not say which companies they cover.";

function statisticsDelta(then, now) {
  const num = (a, b) => (typeof a === "number" && typeof b === "number" ? b - a : null);
  const bandsThen = then.ratings?.companies_by_band ?? {};
  const bandsNow = now.ratings?.companies_by_band ?? {};
  const bands = {};
  // Whatever bands either date names, not a fixed three.
  for (const band of new Set([...Object.keys(bandsThen), ...Object.keys(bandsNow)])) {
    bands[band] = num(Object.hasOwn(bandsThen, band) ? bandsThen[band] : null, Object.hasOwn(bandsNow, band) ? bandsNow[band] : null);
  }
  const totalThen = then.ratings?.companies_total ?? null;
  const totalNow = now.ratings?.companies_total ?? null;
  const membershipChanged = totalThen === null || totalNow === null ? null : totalThen !== totalNow;

  const before = new Map(then.risk_vector_averages.map((v) => [v.risk_vector, v]));
  const after = new Set(now.risk_vector_averages.map((v) => v.risk_vector));
  const vectors = [];
  for (const v of now.risk_vector_averages) {
    const b = before.get(v.risk_vector);
    if (!b || b.average_grade === v.average_grade) continue;
    const steps = Object.hasOwn(GRADE_POINTS, v.average_grade) && Object.hasOwn(GRADE_POINTS, b.average_grade)
      ? GRADE_POINTS[v.average_grade] - GRADE_POINTS[b.average_grade]
      : null;
    vectors.push({ risk_vector: v.risk_vector, then_grade: b.average_grade, now_grade: v.average_grade, grade_steps: steps });
  }
  return {
    companies: { then: totalThen, now: totalNow, change: num(totalThen, totalNow) },
    // Named for what it is: a comparison of two totals. Equal totals are not proof of
    // identical membership, and the note says so either way.
    company_total_changed: membershipChanged,
    ...(membershipChanged === null ? {} : { note: membershipChanged ? TOTAL_CHANGED_NOTE : TOTAL_SAME_NOTE }),
    mean_rating: num(then.ratings?.mean, now.ratings?.mean),
    median_rating: num(then.ratings?.median, now.ratings?.median),
    min_rating: num(then.ratings?.min, now.ratings?.min),
    companies_by_band: bands,
    risk_vector_grade_changes: vectors,
    // A vector graded on one date only has no change to report; it is named, not dropped.
    risk_vectors_only_then: then.risk_vector_averages.filter((v) => !after.has(v.risk_vector)).map((v) => v.risk_vector),
    risk_vectors_only_now: now.risk_vector_averages.filter((v) => !before.has(v.risk_vector)).map((v) => v.risk_vector),
  };
}

module.exports = [
  {
    name: "bitsight_get_portfolio",
    title: "Portfolio",
    annotations: READ_ONLY,
    description:
      "Portfolio companies. `summaries['my-company']` is the own organisation's GUID. `fetch_all` pages server-side, 200 a call, as `columns` and `rows`.",
    inputSchema: {
      type: "object",
      properties: {
        rating_lt: { type: "integer", _min: 250, _max: 900 },
        rating_gte: { type: "integer", _min: 250, _max: 900 },
        tier: guid(),
        industry_slug: guid(),
        fetch_all: bool(),
        limit: limit(100, 100),
        offset,
      },
    },
    handler: async ({ rating_lt, rating_gte, tier, industry_slug, fetch_all, limit: lim, offset: off }, call) => {
      const params = {
        rating_lt,
        rating_gte,
        tier,
        "industry.slug": industry_slug,
        fields: "guid,name,rating,rating_date,industry,tier,tier_name,primary_domain,subscription_type",
      };
      // Own organisation and subsidiaries are marked on their rows (lib/tools/common.js).
      const note = (rows) => (rows.some(isOwnSubscription) ? { own_estate_rows: rows.filter(isOwnSubscription).length, own_estate_note: OWN_ESTATE_NOTE } : {});
      if (!fetch_all) {
        const data = await call.get("/v2/portfolio", { ...params, limit: lim ?? 100, offset: off }, "list");
        const rows = data.results;
        // `subscription_type` is given as its slug (my_company, my_subsidiary,
        // continuous_monitoring…), and the own estate is marked.
        const slim = (c) => {
          const { subscription_type: st, ...rest } = c;
          return { ...rest, ...(st && typeof st === "object" && typeof st.slug === "string" ? { subscription_type: st.slug } : {}), ...(isOwnSubscription(c) ? { own_estate: true } : {}) };
        };
        const { body, kept } = fitPage(rows, (page) => ({ results: page.map(slim) }));
        const filtered = rating_lt !== undefined || rating_gte !== undefined || tier !== undefined || industry_slug !== undefined;
        notePortfolio(call, rows, { filtered, whole: (off ?? 0) === 0 && kept === rows.length && rows.length === data.count });
        return {
          count: data.count,
          summaries: boundSummaries(data.summaries),
          returned: kept,
          next_offset: pageEnd(call, off, kept, data.count).next_offset,
          ...note(rows.slice(0, kept)),
          ...body,
        };
      }

      // Paging through every result is the server's job here: the failure it guards
      // against (a digest built from page one) is silent. Doing it here removes a
      // round-trip per hundred companies and the chance of stopping early.
      // The pages are followed by fetchAllPages, under the one completeness rule every
      // pager here shares: `fetched_all` is true only when Bitsight's own count was reached.
      const start = off ?? 0;
      const pull = await fetchAllPages(call.get, "/v2/portfolio", params, PORTFOLIO_CHUNK, { start, timeUp: call.timeUp, idOf: (c) => rowId(c.guid) });
      const chunk = pull.rows;
      const count = pull.count;
      // `own_estate` is the last column: true for the own organisation and its subsidiaries.
      const columns = ["guid", "name", "rating", "rating_date", "industry", "industry_slug", "tier", "tier_name", "primary_domain", "own_estate"];
      // Fitted like every other page: three hundred companies with long names can pass the
      // size limit, and the paging fields must describe the rows actually returned.
      const { body, kept } = fitPage(chunk, (page) => ({
        rows: page.map((c) => [
          c.guid, c.name, c.rating, c.rating_date, c.industry?.name ?? null, c.industry?.slug ?? null,
          c.tier ?? null, c.tier_name ?? null, c.primary_domain ?? null, isOwnSubscription(c),
        ]),
      }), call.budget);
      const { next_offset: following, complete } = chunkEnd(call, start, kept, pull);
      notePortfolio(call, chunk, {
        filtered: rating_lt !== undefined || rating_gte !== undefined || tier !== undefined || industry_slug !== undefined,
        whole: start === 0 && complete === true && kept === chunk.length,
      });
      return {
        count,
        summaries: boundSummaries(pull.first?.summaries),
        offset: start,
        returned: kept,
        next_offset: following,
        fetched_all: complete,
        ...note(chunk.slice(0, kept)),
        columns,
        ...body,
      };
    },
  },
  {
    name: "bitsight_get_alerts",
    title: "Alerts",
    annotations: READ_ONLY,
    description:
      "Portfolio alerts, newest first. `fetch_all` pages server-side, 120 a call. An unmatched `severity` returns nothing (CRITICAL, WARN, INCREASE seen): read it from the rows.",
    inputSchema: {
      type: "object",
      properties: {
        company_guid: companyGuid,
        severity: { type: "string", _case: "upper", _maxLen: 40 },
        alert_date_gte: date(),
        alert_date_lte: date(),
        fetch_all: bool(),
        limit: limit(100, 100),
        offset,
      },
    },
    handler: async ({ company_guid, severity, alert_date_gte, alert_date_lte, fetch_all, limit: lim, offset: off }, call) => {
      // GET /v2/alerts pages with limit/offset and carries `count` and `links.next`
      // (verified 20 December 2026: 14 alerts, offset=12 returned the last two), so a busy
      // portfolio's history is paged, never silently cut at one page.
      //
      // IMPORTANT — severity is read off the response, not assumed. Observed live on
      // alert_type 'RATING_THRESHOLD': 'CRITICAL' and 'INCREASE' (4 August 2026), and 'WARN'
      // as well (8 October 2026). Which values occur depends on the portfolio and the
      // alert_type, and the vocabulary is not fully enumerated, so the filter is
      // deliberately unconstrained; an unmatched value returns 200-empty.
      const params = { company_guid, severity, alert_date_gte, alert_date_lte };
      const start = off ?? 0;
      if (fetch_all) {
        const pull = await fetchAllPages(call.get, "/v2/alerts", params, ALERTS_CHUNK, { start, timeUp: call.timeUp, idOf: (a) => rowId(a.guid) });
        const { body, kept } = fitPage(pull.rows, (page) => ({ results: page.map(compactAlert) }));
        const { next_offset, complete } = chunkEnd(call, start, kept, pull);
        return { count: pull.count, returned: kept, next_offset, complete, ...body };
      }
      const page = await call.get("/v2/alerts", { ...params, limit: lim ?? 100, offset: start }, "list");
      const { body, kept } = fitPage(page.results, (rows) => ({ results: rows.map(compactAlert) }));
      const { next_offset, complete } = pageEnd(call, start, kept, page.count);
      return { count: page.count, returned: kept, next_offset, complete, ...body };
    },
  },
  {
    name: "bitsight_get_portfolio_statistics",
    title: "Portfolio statistics",
    annotations: READ_ONLY,
    description:
      "Rating statistics and average grade per risk vector for the portfolio, a tier or a folder, up to a year back. `compare_to` returns `then`, `now`, `delta`.",
    inputSchema: {
      type: "object",
      properties: {
        rating_date: date(),
        compare_to: date(),
        tier: guid(),
        folder: guid(),
      },
    },
    outputSchema: out(),
    handler: async ({ rating_date, compare_to, tier, folder }, call) => {
      // GET /v1/portfolio/statistics?types=ratings,risk_vector_averages, verified on
      // 20 December 2026:
      //   - `rating_date` back-dates the whole answer; more than a year before the latest
      //     rating date answers 400 ("Rating date must not be less than a year before…");
      //   - `tier` and `folder` scope it; an unknown GUID for either answers 404 with an empty body;
      //   - an unknown `types` value answers 200 with {} — so the types are fixed here;
      //   - risk_vector_averages names each vector three ways (risk_vector_id, risk_vector_slug,
      //     risk_vector); the slug for CVM is still `patching_cadence` and is rewritten.
      const todayIso = today(call.ctx.now());
      const floor = addDays(todayIso, -365);
      for (const [name, value] of [["rating_date", rating_date], ["compare_to", compare_to]]) {
        if (value !== undefined && (value < floor || value > todayIso)) {
          throw new ValidationError(`${name} must be between ${floor} and ${todayIso}: Bitsight serves portfolio statistics at most one year back.`);
        }
      }
      const asOf = rating_date ?? todayIso;
      if (compare_to !== undefined && compare_to >= asOf) {
        throw new ValidationError("compare_to must be earlier than rating_date (or than today when rating_date is omitted).");
      }
      const base = { types: "ratings,risk_vector_averages", tier, folder };
      // An unknown `types` value answers 200 with {}, so both keys are required of the answer.
      const STATS = ["ratings", "risk_vector_averages"];
      const now = shapeStatistics(await call.get("/v1/portfolio/statistics", { ...base, rating_date }, STATS));
      const scope = { tier: tier ?? null, folder: folder ?? null };
      call.meta({ rows: now.risk_vector_averages.length, complete: true });
      if (compare_to === undefined) {
        return { as_of: rating_date ?? "latest", scope, ratings_note: STATISTICS_NOTE, ...now };
      }
      const then = shapeStatistics(await call.get("/v1/portfolio/statistics", { ...base, rating_date: compare_to }, STATS));
      const delta = statisticsDelta(then, now);
      if (delta.company_total_changed) call.gap("the two dates cover different numbers of companies: the deltas mix membership change with real movement");
      return {
        scope,
        ratings_note: STATISTICS_NOTE,
        now: { as_of: rating_date ?? "latest", ...now },
        then: { as_of: compare_to, ...then },
        delta,
      };
    },
  },
  {
    name: "bitsight_get_service_providers",
    title: "Service providers",
    annotations: READ_ONLY,
    description:
      "Fourth-party concentration: providers the portfolio (or a `tier`) depends on, with rating and `percent_dependent_company`. `provider_guid`: dependent companies. `list_tiers`: tiers.",
    inputSchema: {
      type: "object",
      properties: {
        tier: guid(),
        provider_guid: guid(),
        relative_criticality: { type: "string", enum: CRITICALITY, _case: "lower" },
        q: { type: "string", _free: true, _maxLen: 200 },
        list_tiers: bool(),
        limit: limit(100, 50),
        offset,
      },
    },
    outputSchema: out(),
    handler: async ({ tier, provider_guid, relative_criticality, q, list_tiers, limit: lim, offset: off }, call) => {
      if (list_tiers) {
        const tiers = await call.get("/v1/tiers", undefined, "array");
        const all = tiers.map((t) => ({
          guid: t.guid,
          name: t.name,
          rank: t.rank,
          company_count: Array.isArray(t.companies) ? t.companies.length : null,
        }));
        // Bitsight sends every tier at once. `limit` and `offset` page that list here, so
        // the `next_offset` this mode returns is one it also honours.
        const start = off ?? 0;
        const { body, kept } = fitPage(all.slice(start, start + (lim ?? 100)), (page) => ({ tiers: page }), call.budget);
        const { next_offset, complete } = pageEnd(call, start, kept, all.length);
        return { count: all.length, returned: kept, next_offset, complete, ...body };
      }
      const base = tier ? `/v1/tiers/${pathSegment(tier, "tier")}/providers` : "/v1/portfolio/providers";
      const scope = tier ? { tier } : { portfolio: true };
      const page = { limit: lim ?? 50, offset: off };
      if (provider_guid) {
        const data = await listPage(call, `${base}/${pathSegment(provider_guid, "provider_guid")}/companies`, {}, "companies", compactDependent, page);
        return { scope, provider_guid, ...dependentNotes(tier), ...data };
      }
      const data = await listPage(
        call,
        base,
        { relative_criticality, q, sort: "-relative_importance" },
        "providers",
        compactProvider,
        page
      );
      return { scope, ...shareBase(data.providers, tier), ...data };
    },
  },
  {
    name: "bitsight_get_product_dependencies",
    title: "Product dependencies",
    annotations: READ_ONLY,
    description:
      "Products the portfolio (or a `tier`) depends on, with provider and `percent_dependent_company`. `q` searches names; `product_guid` lists the companies using one.",
    inputSchema: {
      type: "object",
      properties: {
        q: { type: "string", _free: true, _maxLen: 200 },
        product_guid: guid(),
        tier: guid(),
        relative_criticality: { type: "string", enum: CRITICALITY, _case: "lower" },
        limit: limit(100, 50),
        offset,
      },
    },
    outputSchema: out(),
    handler: async ({ q, product_guid, tier, relative_criticality, limit: lim, offset: off }, call) => {
      const page = { limit: lim ?? 50, offset: off };
      if (product_guid) {
        // The per-tier form of this drill-down was not verified, so it is not offered.
        if (tier) throw new ValidationError("tier applies to the product list only; omit it with product_guid.");
        const data = await listPage(
          call,
          `/v1/portfolio/products/${pathSegment(product_guid, "product_guid")}/companies`,
          {},
          "companies",
          compactDependent,
          page
        );
        return { scope: { portfolio: true }, product_guid, ...dependentNotes(null), ...data };
      }
      const base = tier ? `/v1/tiers/${pathSegment(tier, "tier")}/products` : "/v1/portfolio/products";
      const data = await listPage(call, base, { q, relative_criticality, sort: "-relative_importance" }, "products", compactProduct, page);
      return { scope: tier ? { tier } : { portfolio: true }, ...shareBase(data.products, tier), ...data };
    },
  },
];

Object.assign(module.exports, { PORTFOLIO_CHUNK, ALERTS_CHUNK, shapeStatistics, statisticsDelta, compactAlert });
