"use strict";
/**
 * Keeping results inside the client's limit: compact projections, page fitting and the
 * last-resort size guard. Pure functions only.
 */

// ---- Keeping results inside the client's limit ---------------------------
//
// A client shows the model only so much of one tool result (see MAX_PAGE_CHARS below), and
// Bitsight's objects are heavy. Measured against the live API on 8 October 2026: a page of
// 100 findings is 435 KB, two thirds of it in `details` (full CVE help text, HTTP headers,
// MX records, DH primes), and a page of 100 assets is 256 KB, a third of it in
// `threats.rolledup_observation_ids`. So list tools return a compact projection that keeps
// what the skills read, and pages are sized to stay under the limit.
//
// Measured on 20 December 2026: a company object carries about a year of daily ratings
// (382 entries, 41 KB), an industry's history is the same length (31.5 KB), 100 threats
// are about 90 KB because of `dve.cti_attributes`, and 100 tier providers are 58 KB. Each
// has a compact projection too.

const round = (n, dp = 0) => (typeof n === "number" && Number.isFinite(n) ? Number(n.toFixed(dp)) : n);

/**
 * A key taken from upstream text, safe to assign with `out[key] = value`. `__proto__` is
 * the one name for which that assignment sets a prototype instead of a property; lib/auth.js
 * drops it where bodies are parsed, and this is the same guard for keys built later.
 */
const ownKey = (k) => (k === "__proto__" ? "(__proto__)" : k);

/** At most this many keys of one object survive trimming; a count of the rest is left. */
const TRIM_MAX_KEYS = 60;

/**
 * Long strings, long arrays and very wide objects are cut, not dropped, so the reader knows
 * there was more.
 */
function trimDeep(value, depth = 0) {
  if (typeof value === "string") return value.length > 200 ? `${value.slice(0, 200)}…` : value;
  if (Array.isArray(value)) {
    // Lists inside lists inside lists: past a few levels there is nothing a reader uses.
    if (depth >= 8) return "(nested detail omitted)";
    const kept = value.slice(0, 4).map((v) => trimDeep(v, depth + 1));
    if (value.length > 4) kept.push(`(+${value.length - 4} more)`);
    return kept;
  }
  if (value && typeof value === "object") {
    if (depth >= 4) return "(nested detail omitted)";
    const out = {};
    const entries = Object.entries(value);
    for (const [k, v] of entries.slice(0, TRIM_MAX_KEYS)) out[ownKey(k.length > 120 ? `${k.slice(0, 120)}…` : k)] = trimDeep(v, depth + 1);
    if (entries.length > TRIM_MAX_KEYS) out["(more keys omitted)"] = entries.length - TRIM_MAX_KEYS;
    return out;
  }
  return value;
}

/**
 * A small object Bitsight sends beside a page (`summaries`), bounded: scalar values only,
 * a few dozen keys, short strings. On the live API it is three or four counters, or the
 * own-company GUID; passed through whole, an unexpectedly large one pushed the page over
 * the size limit and left the paging fields describing rows that were no longer there.
 */
function boundSummaries(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value ?? null;
  const out = {};
  const entries = Object.entries(value).filter(([, v]) => v === null || ["string", "number", "boolean"].includes(typeof v));
  for (const [k, v] of entries.slice(0, 24)) out[ownKey(k.slice(0, 80))] = typeof v === "string" && v.length > 200 ? `${v.slice(0, 200)}…` : v;
  const dropped = Object.keys(value).length - Object.keys(out).length;
  if (dropped > 0) out["(entries omitted)"] = dropped;
  return out;
}

/**
 * Leak descriptions arrive as HTML. The result is read as plain text, never rendered, but one
 * tag-stripping pass can leave a fragment such as "<script" behind. So strip until nothing
 * changes, then drop any angle bracket that is left.
 */
function stripHtml(s) {
  if (typeof s !== "string") return s;
  let out = s;
  let previous;
  do {
    previous = out;
    out = out.replace(/<[^<>]*>/g, "");
  } while (out !== previous);
  return out.replace(/[<>]/g, "").replace(/\s+/g, " ").trim();
}

// Raw evidence that runs to kilobytes and that no skill reads; the rest of `details` is kept,
// trimmed. Asking for full_detail returns Bitsight's object untouched.
const FINDING_DETAIL_NOISE = new Set([
  "finalResponseHeaders", "certchain", "dhPrime", "mxRecords", "sample_records",
  "sample_user_agent_strings", "annotation_tokens", "annotationToken", "searchable_details", "references",
  "previouslyObserved",
]);

function stripNoise(value, depth = 0) {
  // `details` is a few levels deep; a body nested without end is cut off, not walked.
  if (depth > 32) return "(nested detail omitted)";
  if (Array.isArray(value)) return value.map((v) => stripNoise(v, depth + 1));
  if (value && typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) if (!FINDING_DETAIL_NOISE.has(k)) out[ownKey(k)] = stripNoise(v, depth + 1);
    return out;
  }
  return value;
}

/**
 * Bitsight repeats the same help text and remediation tip on every finding of a kind, and on a
 * page of TLS or CVE findings that repetition was half the payload. Each finding keeps only its
 * remediation messages; the text for each message is written once into `guide`.
 */
function hoistRemediations(details, guide) {
  if (!details || !Array.isArray(details.remediations)) return details;
  const messages = [];
  for (const r of details.remediations) {
    const message = typeof r?.message === "string" ? r.message : null;
    if (!message) continue;
    messages.push(message);
    // The guide is keyed by Bitsight's message text.
    const key = ownKey(message);
    if (!Object.hasOwn(guide, key)) {
      guide[key] = trimDeep({ help_text: r.help_text, remediation_tip: r.remediation_tip });
    }
  }
  const { remediations, ...rest } = details;
  return { ...rest, remediation_messages: messages };
}

/**
 * The entries of an upstream array that are objects. Bitsight's lists hold objects; a null
 * or a bare string among them is skipped (and counted in `stats.skipped`, which the handler
 * turns into a gap) instead of breaking the whole page.
 */
function rowsOf(list, stats) {
  if (!Array.isArray(list)) return [];
  const rows = list.filter((v) => v !== null && typeof v === "object" && !Array.isArray(v));
  if (stats && rows.length !== list.length) stats.skipped = (stats.skipped ?? 0) + (list.length - rows.length);
  return rows;
}

/** At most this many companies are listed in one attribution set; its `total` says how many there were. */
const ATTRIBUTION_SET_MAX = 30;

/**
 * The companies a finding is attributed to, written once per page.
 *
 * Bitsight repeats the whole list (GUID and name) on every finding, and on one host of a
 * company with many subsidiaries every finding carries the same dozen: measured against
 * the live API on 20 December 2026, 30 findings on one asset held 32,884 characters of it
 * in two distinct lists, 47% of the compact page. So each distinct list is written once, in
 * `sets`, under a short key (A1, A2…), and a finding carries only that key as
 * `attributed_set`.
 */
function attributionSets() {
  const sets = {};
  const keys = new Map();
  return {
    sets,
    keyFor(list, stats) {
      const rows = rowsOf(list, stats).map((c) => ({ guid: c.guid, name: c.name }));
      const id = JSON.stringify(rows);
      if (!keys.has(id)) {
        const key = `A${keys.size + 1}`;
        keys.set(id, key);
        sets[key] = { total: rows.length, companies: rows.slice(0, ATTRIBUTION_SET_MAX) };
      }
      return keys.get(id);
    },
  };
}

function compactFinding(f, guide = {}, stats = null, attribution = null) {
  if (!f || typeof f !== "object") return f;
  const out = {
    risk_vector: f.risk_vector,
    risk_vector_label: f.risk_vector_label,
    severity: f.severity,
    severity_category: f.severity_category,
    affects_rating: f.affects_rating,
    evidence_key: f.evidence_key,
    first_seen: f.first_seen,
    last_seen: f.last_seen,
    duration: f.duration,
    remaining_decay: f.remaining_decay,
    remediated: f.remediated,
    assets: Array.isArray(f.assets)
      ? rowsOf(f.assets, stats).slice(0, 5).map((a) => ({ asset: a.asset, importance: a.category, is_ip: a.is_ip, country_code: a.country_code }))
      : f.assets,
    details: trimDeep(stripNoise(hoistRemediations(f.details ?? {}, guide))),
  };
  // Bitsight records a finding for every check, passed or failed: a row graded GOOD is
  // the record of a pass (a valid certificate, a correct SPF record), with severity
  // "minor" like any other. The grade is lifted to the top of the row, and a GOOD row is
  // marked as not a problem, so a count of "findings" is not read as a count of faults.
  const grade = f.details && typeof f.details === "object" && typeof f.details.grade === "string" ? f.details.grade.slice(0, 20) : null;
  if (grade !== null) {
    out.finding_grade = grade;
    if (grade === "GOOD") out.is_problem = false;
  }
  if (Array.isArray(f.assets) && f.assets.length > 5) out.assets_total = f.assets.length;
  if (Array.isArray(f.attributed_companies)) {
    if (attribution) out.attributed_set = attribution.keyFor(f.attributed_companies, stats);
    else out.attributed_companies = rowsOf(f.attributed_companies, stats).slice(0, 12);
  }
  if (Array.isArray(f.threat_groups) && f.threat_groups.length) out.threat_groups = trimDeep(f.threat_groups);
  if (Array.isArray(f.related_findings) && f.related_findings.length) out.related_findings_count = f.related_findings.length;
  for (const k of ["legacy_risk_vector", "informational_vector"]) if (f[k] !== undefined && f[k] !== null) out[k] = f[k];
  // Bitsight lists a tag once per subsidiary that carries it ("Corporate Network" twice on
  // one finding, seen 20 December 2026): each is kept once.
  if (Array.isArray(f.tags) && f.tags.length) out.tags = [...new Set(f.tags.filter((t) => typeof t === "string"))].slice(0, 20);
  return out;
}

function compactAsset(a, stats = null) {
  if (!a || typeof a !== "object") return a;
  const out = {
    asset: a.asset,
    asset_type: a.asset_type,
    is_ip: a.is_ip,
    importance: a.importance,
    importance_category: a.importance_category,
    importance_override: a.combined_overrides?.importance ?? null,
    country_code: a.country_code,
    hosted_by: a.hosted_by ? { guid: a.hosted_by.guid, name: a.hosted_by.name } : null,
    origin_subsidiary: a.origin_subsidiary ? { guid: a.origin_subsidiary.guid, name: a.origin_subsidiary.name } : null,
    findings: a.findings,
    threats_count: Array.isArray(a.threats?.rolledup_observation_ids) ? a.threats.rolledup_observation_ids.length : 0,
    services: trimDeep(a.services ?? []),
    products: Array.isArray(a.products)
      ? rowsOf(a.products, stats).slice(0, 8).map((p) => ({ product: p.product, vendor: p.vendor, version: p.version, support: p.support }))
      : a.products,
    tags: a.tags,
  };
  if (Array.isArray(a.ip_addresses) && a.ip_addresses.length && !a.is_ip) out.ip_addresses = trimDeep(a.ip_addresses);
  if (Array.isArray(a.products) && a.products.length > 8) out.products_total = a.products.length;
  return out;
}

/**
 * When a `product_support` filter is in force, the matching products come first, so the eight
 * that are kept are the ones the caller asked about. Bitsight returns the asset's whole
 * product list whatever the filter (seen 20 December 2026: an asset matched on
 * `obsolete-package` listed it third, after two `unknown` products).
 */
function compactAssetFor(supportWanted, stats = null) {
  if (!supportWanted || !supportWanted.length) return (a) => compactAsset(a, stats);
  const wanted = new Set(supportWanted);
  return (a) => {
    if (!a || !Array.isArray(a.products)) return compactAsset(a, stats);
    const matching = a.products.filter((p) => wanted.has(p?.support));
    const rest = a.products.filter((p) => !wanted.has(p?.support));
    const out = compactAsset({ ...a, products: [...matching, ...rest] }, stats);
    out.products_matching_filter = matching.length;
    return out;
  };
}

/**
 * No tool result is longer than this, whatever its row count.
 *
 * Measured with Claude Code 2.1.353 on 20 December 2026: a result of up to 47,649
 * characters reaches the model inline, and one of 49.9 KB or more is replaced by
 * "<persisted-output> Output too large … Preview (first 2KB)", so the model sees two
 * kilobytes of it. The client's line is at about 50,000 characters; 40,000 leaves a fifth
 * in hand.
 *
 * A tool with an outputSchema sends the same object twice (`structuredContent` and the text
 * block). The client counts it once: a page of 32,472 characters, sent both ways (64,944
 * in all), arrives inline. So each copy is held to this limit, and the two are not added
 * together.
 */
const MAX_PAGE_CHARS = 40_000;

/**
 * Leaves room for the `_evidence` stamp and the paging fields a handler adds after fitting,
 * so a page that fitPage accepted is not then cut again by the last-resort guard.
 */
const PAGE_BUDGET_CHARS = MAX_PAGE_CHARS - 2_000;

/**
 * Drop rows from the end until the page fits, so an unusually heavy page never reaches the
 * client's limit. The caller resumes from the returned offset, so no row is skipped.
 */
function fitPage(rows, build, budget = PAGE_BUDGET_CHARS) {
  let kept = rows.length;
  let body = build(rows);
  let size = JSON.stringify(body).length;
  while (kept > 1 && size > budget) {
    // In proportion to the overshoot (and always at least one row fewer), so that a page a
    // little too large loses a row or two, not a quarter of itself.
    kept = Math.max(1, Math.min(kept - 1, Math.floor((kept * budget * 0.97) / size)));
    body = build(rows.slice(0, kept));
    size = JSON.stringify(body).length;
  }
  return { body, kept };
}

/**
 * Where one page of a counted collection leaves the caller: { next_offset, complete, gap }.
 *
 * The same rule as fetchAllPages (lib/http.js), for a single page: with `count` (which the
 * "list" shape check guarantees is a whole number) the collection is complete only when
 * offset + rows returned reaches it. A page with no rows although the count says there are
 * more is NOT the end: it is reported as a `gap`, with no next_offset to follow (asking
 * again for the same empty page would loop) and complete false.
 */
function pageState(offset, returned, count) {
  const start = offset ?? 0;
  const next = start + returned;
  if (!Number.isFinite(count)) {
    return { next_offset: null, complete: false, gap: "Bitsight gave no usable count for this list, so it cannot be shown to be complete" };
  }
  // More rows than the count allows from this offset: the page and its count disagree.
  if (next > count && returned > 0) {
    return { next_offset: null, complete: false, gap: `Bitsight returned ${returned} rows at offset ${start} but counted ${count} in all` };
  }
  if (next >= count) return { next_offset: null, complete: true, gap: null };
  if (returned === 0) {
    return { next_offset: null, complete: false, gap: `Bitsight reported ${count} rows but returned none at offset ${start}` };
  }
  return { next_offset: next, complete: false, gap: null };
}

/** pageState for a handler: records the gap, returns { next_offset, complete }. */
function pageEnd(call, offset, returned, count) {
  const { next_offset, complete, gap } = pageState(offset, returned, count);
  if (gap) call?.gap?.(gap);
  return { next_offset, complete };
}

/**
 * Last resort. Every list tool sizes its own pages, so this should never fire; it exists so
 * that an endpoint which grows, or an object nobody measured, degrades to an explicit
 * `truncated: true` instead of a result the client refuses whole.
 *
 * In order:
 *   1. the largest top-level array is cut back, down to one row. When that array is the
 *      page itself, the paging fields are rewritten to match what is actually returned
 *      (`returned`, `next_offset` from the caller's `offset`, `complete` and `fetched_all`
 *      false): left as the handler wrote them, following `next_offset` would skip the rows
 *      that were cut;
 *   2. if one row is still too much (a single 100 KB finding), or the bulk is elsewhere,
 *      everything is trimmed: that one row is returned cut down and marked
 *      (`truncated_row: true`), and paging advances by exactly one, so a caller neither
 *      loops on an unreturnable row nor skips one;
 *   3. failing that, the row is skipped: the page is returned empty with
 *      `skipped_row: true` and `next_offset` one past it; then only the (shortened) key
 *      names and a note; then a fixed minimal object.
 * Whatever happens the result is never over `max`, and a paging field never describes
 * rows that are not in it.
 */
function guardResult(data, max = MAX_PAGE_CHARS, options = {}) {
  const out = guardCut(data, max, options);
  // Whatever was cut, and wherever (a page, a list beside it, a long string, a nested
  // feed): a result marked `truncated` is partial, so it cannot also say it is complete.
  if (out !== data && out && out.truncated === true) {
    if (out.complete === true) out.complete = false;
    if (out.fetched_all === true) out.fetched_all = false;
  }
  return out;
}

function guardCut(data, max, { offset = 0 } = {}) {
  const size = (v) => JSON.stringify(v).length;
  const original = size(data);
  if (original <= max) return data;

  const guidance =
    "This result was too large to return whole and has been cut. It is PARTIAL: do not count, total or summarise it as complete. Ask again with a smaller limit, a narrower filter or the next offset.";
  const minimal = { truncated: true, truncation_guidance: guidance, original_chars: original };
  if (data && typeof data === "object" && !Array.isArray(data)) {
    let field = null;
    let longest = 0;
    for (const [k, v] of Object.entries(data)) {
      if (Array.isArray(v) && size(v) > longest) {
        field = k;
        longest = size(v);
      }
    }
    const evidence = data._evidence && size(data._evidence) < 300 ? { _evidence: data._evidence } : {};
    if (field) {
      const rows = data[field];
      // The cut array is the page when the handler counted exactly these rows, or (for a
      // handler that reports no `returned`) when the result pages at all.
      const isPage = typeof data.returned === "number" ? data.returned === rows.length : data.next_offset !== undefined;
      const base = Number.isInteger(data.offset) ? data.offset : Number.isInteger(offset) ? offset : 0;
      const paging = (from, kept, canResume) => {
        const out = {};
        if (!isPage || kept >= rows.length) return out;
        if (typeof from.returned === "number") out.returned = kept;
        out.next_offset = canResume ? base + kept : null;
        if (from.complete !== undefined) out.complete = false;
        if (from.fetched_all !== undefined) out.fetched_all = false;
        return out;
      };
      const stamp = (from, page, kept, extra = {}) => ({
        ...from,
        [field]: page,
        truncated: true,
        truncated_field: field,
        truncated_kept: kept,
        truncated_dropped: rows.length - kept,
        truncation_guidance: guidance,
        ...extra,
        ...paging(from, kept, kept > 0),
      });

      // 1. Fewer rows, as they are.
      let kept = rows.length;
      let out = stamp(data, rows, kept);
      while (kept > 1 && size(out) > max) {
        kept = Math.max(1, Math.floor(kept * 0.6));
        out = stamp(data, rows.slice(0, kept), kept);
      }
      if (size(out) <= max) return out;

      // 2. One row, and everything else, trimmed.
      const { [field]: _page, _evidence, ...rest } = data;
      const slim = { ...trimDeep(rest), ...evidence };
      if (rows.length) {
        out = stamp(slim, [trimDeep(rows[0])], 1, { truncated_row: true });
        if (size(out) <= max) return out;
      }
      // 3. Not even one row fits, cut down. The row is skipped, and said to be: paging
      //    moves past it (`next_offset` = its offset + 1), so one unreturnable row does not
      //    dead-end a caller who still has rows to read after it.
      if (rows.length && isPage) {
        out = { ...stamp(slim, [], 0), skipped_row: true, next_offset: base + 1 };
        if (typeof slim.returned === "number") out.returned = 0;
        if (slim.complete !== undefined) out.complete = false;
        if (slim.fetched_all !== undefined) out.fetched_all = false;
        if (size(out) <= max) return out;
      }
      out = stamp(slim, [], 0);
      if (size(out) <= max) return out;
    } else {
      const { _evidence, ...rest } = data;
      const trimmed = { ...trimDeep(rest), ...evidence, truncated: true, truncation_guidance: guidance };
      if (size(trimmed) <= max) return trimmed;
    }
    const keysOnly = {
      ...minimal,
      keys: Object.keys(data).slice(0, 50).map((k) => (k.length > 80 ? `${k.slice(0, 80)}…` : k)),
      ...evidence,
    };
    if (size(keysOnly) <= max) return keysOnly;
  }
  return minimal;
}

// ---- Rating history -------------------------------------------------------

const DAY_MS = 86_400_000;
const isDate = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}/.test(s);

/**
 * The newest entry, then the newest entry of each earlier calendar month. `rows` is a
 * newest-first daily series with a `rating_date`; a year of it comes back as about 13 points.
 */
function monthlySample(rows) {
  if (!Array.isArray(rows)) return [];
  const out = [];
  let month = null;
  for (const r of rows) {
    if (!isDate(r?.rating_date)) continue;
    const m = r.rating_date.slice(0, 7);
    if (m !== month) {
      out.push(r);
      month = m;
    }
  }
  return out;
}

/** YYYY-MM-DD (the first ten characters) that is a real calendar date: 2026-99-99 is not. */
function realDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}/.test(value)) return null;
  const day = value.slice(0, 10);
  const t = Date.parse(`${day}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === day ? day : null;
}

/**
 * A daily series, newest first, whatever order it arrived in, cleaned of what cannot be
 * trusted as "the rating on a day":
 *   - an entry whose date is not a real calendar date is dropped (`stats.invalid`);
 *   - an entry dated after `today` (UTC, with a day's grace for clocks and time zones) is
 *     dropped (`stats.future`): a rating cannot be from the future, and left in it would
 *     sort first and be reported as the current rating;
 *   - of several entries for one date, the LAST in the order Bitsight sent them is kept
 *     (`stats.same_date`), so the answer does not depend on how a sort happens to tie.
 * `today` is optional; without it nothing is treated as future.
 */
function newestFirst(rows, { today = null, stats = null } = {}) {
  if (!Array.isArray(rows)) return [];
  const limit = today && realDate(today) ? new Date(Date.parse(`${today}T00:00:00Z`) + DAY_MS).toISOString().slice(0, 10) : null;
  const byDay = new Map();
  const count = (key) => {
    if (stats) stats[key] = (stats[key] ?? 0) + 1;
  };
  for (const r of rows) {
    if (r === null || typeof r !== "object") continue;
    const day = realDate(r.rating_date);
    if (day === null) {
      count("invalid");
      continue;
    }
    if (limit !== null && day > limit) {
      count("future");
      continue;
    }
    if (byDay.has(day)) count("same_date");
    byDay.set(day, r);
  }
  return [...byDay.entries()].sort((a, b) => (a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : 0)).map(([, r]) => r);
}

/** The gaps a cleaned series leaves behind, for the handler to record. */
function seriesGaps(stats) {
  const gaps = [];
  if (stats.future) gaps.push(`${stats.future} rating point${stats.future === 1 ? "" : "s"} dated in the future ${stats.future === 1 ? "was" : "were"} ignored`);
  if (stats.invalid) gaps.push(`${stats.invalid} rating point${stats.invalid === 1 ? "" : "s"} with an impossible date ${stats.invalid === 1 ? "was" : "were"} ignored`);
  if (stats.same_date) gaps.push(`${stats.same_date} date${stats.same_date === 1 ? "" : "s"} had more than one rating; the last one Bitsight sent for the date was used`);
  return gaps;
}

/** How far from the target date the comparison point may be before the change is withheld. */
const CHANGE_TOLERANCE_DAYS = { 30: 7, 90: 14, 365: 30 };

/**
 * Change in rating over the last `days`: the current rating minus the rating on the newest
 * date at or before (current date - days). The series is sorted here, not assumed sorted.
 *
 * Returns null when the history does not reach that far back, so a short history is never
 * read as "no change". When it does, the result always says what was actually measured:
 * `from_date` and `actual_days`. If the nearest point at or before the target is further
 * from it than the tolerance (7 days for 30, 14 for 90, 30 for 365), `change` is null and
 * `note` says why: on a history with a gap, "30 days" would otherwise be measured from a
 * point months earlier and still be labelled 30 days.
 */
function ratingChange(rows, days, today = null) {
  const series = newestFirst(rows, { today });
  if (!series.length) return null;
  const current = series[0];
  const at = (r) => Date.parse(`${r.rating_date.slice(0, 10)}T00:00:00Z`);
  const target = at(current) - days * DAY_MS;
  const from = series.find((r) => at(r) <= target);
  if (!from) return null;
  if (typeof from.rating !== "number" || typeof current.rating !== "number") return null;
  const actual = Math.round((at(current) - at(from)) / DAY_MS);
  const tolerance = CHANGE_TOLERANCE_DAYS[days] ?? Math.ceil(days * 0.1);
  if (actual - days > tolerance) {
    return {
      days,
      actual_days: actual,
      from_date: from.rating_date,
      from_rating: from.rating,
      change: null,
      note: `No rating within ${tolerance} days of ${days} days ago: the nearest earlier one is ${actual} days back, so no ${days}-day change is given.`,
    };
  }
  return { days, actual_days: actual, from_date: from.rating_date, from_rating: from.rating, change: current.rating - from.rating };
}

/** Bitsight's rating bands (GET /v1/defaults rating_ranges, read 20 December 2026). */
function ratingBand(rating) {
  if (typeof rating !== "number") return null;
  if (rating >= 740) return "Advanced";
  if (rating >= 640) return "Intermediate";
  return "Basic";
}

module.exports = {
  round,
  trimDeep,
  stripHtml,
  stripNoise,
  hoistRemediations,
  compactFinding,
  attributionSets,
  compactAsset,
  compactAssetFor,
  MAX_PAGE_CHARS,
  PAGE_BUDGET_CHARS,
  fitPage,
  pageState,
  pageEnd,
  ownKey,
  boundSummaries,
  guardResult,
  monthlySample,
  newestFirst,
  seriesGaps,
  realDate,
  rowsOf,
  ratingChange,
  ratingBand,
  DAY_MS,
};
