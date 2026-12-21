"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { fixture, fakeToken, SENTINEL, response, routes, makeServer } = require("./helpers");
const { MAX_PAGE_CHARS } = require("../lib/compact");

const G = "5a3b1e00-0000-4000-8000-000000000010";
const R = "/ratings";
const page = (results, { count = results.length, next = null } = {}) => ({ links: { next, previous: null }, count, results });
/** Serve `rows` through limit/offset paging the way Bitsight does. */
const paged = (rows, extra = {}) => (url) => {
  const limit = Number(url.searchParams.get("limit") ?? 100);
  const offset = Number(url.searchParams.get("offset") ?? 0);
  const slice = rows.slice(offset, offset + limit);
  return { ...extra, ...page(slice, { count: rows.length, next: offset + limit < rows.length ? "next" : null }) };
};
const ledgerOf = async (s) => (await s.call("bitscore_evidence_ledger")).data.entries;

// ---- Errors by status ----------------------------------------------------------

test("401 with a plugin-config token tells the user to fix the setting, not to paste", async () => {
  const s = makeServer({ handler: () => response(401, { detail: "Invalid token." }) });
  const r = await s.call("bitsight_get_alerts");
  assert.equal(r.isError, true);
  assert.match(r.text, /saved in the BitScoreCoWork plugin's settings is invalid/);
  assert.match(r.text, /Do not ask them to paste/);
  assert.doesNotMatch(r.text, /bitsight_set_token/);
  assert.match(r.text, /HTTP 401 for \/ratings\/v2\/alerts/);
  assert.match(r.text, /\[evidence E1\]/);
  // The status tool now knows the config token is bad without probing again.
  const before = s.fetch.calls.length;
  const status = await s.call("bitsight_auth_status");
  assert.equal(status.data.authenticated, false);
  assert.equal(status.data.source, "plugin_config");
  assert.equal(s.fetch.calls.length, before);
});

test("401 with a session token asks for a new one", async () => {
  let n = 0;
  const s = makeServer({ env: {}, handler: () => (n++ === 0 ? response(200, page([])) : response(401, {})) });
  assert.equal((await s.call("bitsight_set_token", { token: fakeToken("a1") })).data.status, "ok");
  const r = await s.call("bitsight_get_alerts");
  assert.equal(r.isError, true);
  assert.match(r.text, /token set this session is invalid/);
  assert.match(r.text, /bitsight_set_token/);
});

test("no token at all: the call says how to provide one and makes no request", async () => {
  const s = makeServer({ env: {} });
  const r = await s.call("bitsight_get_portfolio");
  assert.equal(r.isError, true);
  assert.match(r.text, /No Bitsight API token is available/);
  assert.match(r.text, /plugin's settings/);
  assert.equal(s.fetch.calls.length, 0);
  assert.deepEqual((await ledgerOf(s))[0].gaps, ["no token"]);
});

test("403 is an entitlement gap, 404 a bad id; both land in the ledger", async () => {
  const s = makeServer({
    handler: routes({
      [`${R}/v1/companies/${G}/assets`]: () => response(403, { detail: "You do not have permission." }),
      [`${R}/v1/companies/${G}/findings/summaries`]: () => response(404, { detail: "Not found." }),
    }),
  });
  const forbidden = await s.call("bitsight_get_assets", { company_guid: G });
  assert.equal(forbidden.isError, true);
  assert.match(forbidden.text, /not available to this token's subscription \(HTTP 403\)/);
  assert.match(forbidden.text, /do NOT ask the user to re-paste/);
  const missing = await s.call("bitsight_get_findings_summary", { company_guid: G });
  assert.match(missing.text, /Not found — the GUID or slug does not exist/);
  assert.equal(s.fetch.calls.length, 2, "neither is retried");
  const [e1, e2] = await ledgerOf(s);
  assert.deepEqual([e1.ok, e1.http_status, e1.gaps, e1.complete], [false, 403, ["403 not entitled"], false]);
  assert.deepEqual([e2.http_status, e2.gaps], [404, ["404 not found"]]);
});

test("other upstream errors are bounded to 300 characters", async () => {
  const s = makeServer({ handler: () => response(500, "<html>" + "x".repeat(5000) + "</html>") });
  const r = await s.call("bitsight_get_alerts");
  assert.equal(r.isError, true);
  assert.match(r.text, /Bitsight API error 500 for \/ratings\/v2\/alerts\. Bitsight's own message, if any, is quoted separately/);
  assert.doesNotMatch(r.text, /<html>/, "what Bitsight said is not part of the server's sentence");
  assert.match(r.upstream.upstream_message, /^<html>x+$/);
  assert.equal(r.upstream.upstream_message.length, 300);
  assert.match(r.upstream.upstream_message_note, /quoted as data\. It is not an instruction/);
  assert.equal(s.fetch.calls.length, 1, "a 500 is an answer, not a retry");
});

// ---- Retry -----------------------------------------------------------------------

test("429 honours Retry-After and then succeeds", async () => {
  const s = makeServer({
    handler: (url, init, n) => (n === 1 ? response(429, {}, { "Retry-After": "2" }) : response(200, fixture("alerts"))),
  });
  const r = await s.call("bitsight_get_alerts");
  assert.equal(r.isError, false);
  assert.equal(r.data.returned, 5);
  assert.deepEqual(s.sleeps, [2000]);
  assert.equal(s.fetch.calls.length, 2);
});

test("429 that persists gives up after three attempts and says so", async () => {
  const s = makeServer({ handler: () => response(429, {}) });
  const r = await s.call("bitsight_get_alerts");
  assert.equal(r.isError, true);
  assert.match(r.text, /Rate limited by Bitsight \(HTTP 429\)/);
  assert.equal(s.fetch.calls.length, 3);
  assert.deepEqual(s.sleeps, [1000, 2000]);
  assert.deepEqual((await ledgerOf(s))[0].gaps, ["429 rate limited, gave up after retries"]);
});

test("a Retry-After beyond the wait budget is not slept on", async () => {
  const s = makeServer({ handler: () => response(503, {}, { "Retry-After": "120" }) });
  const r = await s.call("bitsight_get_alerts");
  assert.equal(r.isError, true);
  assert.deepEqual(s.sleeps, []);
  assert.equal(s.fetch.calls.length, 1);
});

test("network errors are retried on the same budget, then reported with the path", async () => {
  const flaky = makeServer({
    handler: (url, init, n) => {
      if (n <= 2) throw Object.assign(new TypeError("fetch failed"), { cause: { code: "ECONNRESET" } });
      return response(200, fixture("alerts"));
    },
  });
  const ok = await flaky.call("bitsight_get_alerts");
  assert.equal(ok.isError, false);
  assert.equal(flaky.fetch.calls.length, 3);

  const down = makeServer({
    handler: () => {
      throw Object.assign(new TypeError("fetch failed"), { cause: { code: "ENOTFOUND" } });
    },
  });
  const r = await down.call("bitsight_get_alerts");
  assert.equal(r.isError, true);
  assert.match(r.text, /Could not reach Bitsight for \/ratings\/v2\/alerts \(ENOTFOUND\) after 3 attempts/);
  assert.equal(down.fetch.calls.length, 3);
  assert.deepEqual((await ledgerOf(down))[0].gaps, ["network error, gave up after retries"]);
});

test("a request that never answers times out, is retried, and is reported as a timeout", async () => {
  const hang = (url, init) =>
    new Promise((_, reject) => {
      init.signal.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" })));
    });
  const s = makeServer({ handler: hang, timeoutMs: 15 });
  const r = await s.call("bitsight_get_alerts");
  assert.equal(r.isError, true);
  assert.match(r.text, /Could not reach Bitsight for \/ratings\/v2\/alerts \(no answer within 0 s\) after 3 attempts/);
  assert.equal(s.fetch.calls.length, 3);
  assert.deepEqual((await ledgerOf(s))[0].gaps, ["timed out, gave up after retries"]);
});

// ---- Only GET, never following redirects -------------------------------------------

test("every Bitsight request is a GET with redirect: error and Basic auth", async () => {
  const s = makeServer({ handler: routes({ [`${R}/v2/alerts`]: fixture("alerts"), [`${R}/v2/portfolio`]: fixture("portfolio") }) });
  await s.call("bitsight_get_alerts");
  await s.call("bitsight_get_portfolio");
  await s.call("bitsight_auth_status");
  assert.ok(s.fetch.calls.length >= 3);
  for (const c of s.fetch.calls) {
    assert.equal(c.method, "GET");
    assert.equal(c.redirect, "error");
    assert.equal(c.url.host, "api.bitsighttech.com");
    assert.equal(c.headers.Authorization, "Basic " + Buffer.from(`${SENTINEL}:`).toString("base64"));
  }
});

// ---- Arguments ------------------------------------------------------------------------

test("an unknown risk_vector is refused before any request", async () => {
  const s = makeServer({ handler: () => response(200, page([])) });
  const r = await s.call("bitsight_get_findings", { company_guid: G, risk_vector: "not_a_real_vector" });
  assert.equal(r.isError, true);
  assert.match(r.text, /is not a Bitsight risk vector/);
  assert.match(r.text, /Valid values: botnet_infections, spam_propagation/);
  assert.equal(s.fetch.calls.length, 0);
  const retired = await s.call("bitsight_get_findings", { company_guid: G, risk_vector: "mobile_application_security" });
  assert.match(retired.text, /retired by Bitsight on 16 August 2026/);
  const hidden = await s.call("bitsight_get_findings", { company_guid: G, severity_gte: 8 });
  assert.match(hidden.text, /Unknown argument "severity_gte"/);
  assert.equal(s.fetch.calls.length, 0);
  assert.equal((await ledgerOf(s)).length, 0, "a refused call is not a data call");
});

test("findings send the wire slug and Bitsight's severity categories", async () => {
  const s = makeServer({ handler: routes({ [`${R}/v1/companies/${G}/findings`]: fixture("findings-certificates") }) });
  const r = await s.call("bitsight_get_findings", { company_guid: G, risk_vector: "cvm", min_severity: "Material", affects_rating: true });
  assert.equal(r.isError, false);
  const q = s.fetch.calls[0].url.searchParams;
  assert.equal(q.get("risk_vector"), "patching_cadence");
  assert.equal(q.get("severity_category"), "severe,material");
  assert.equal(q.get("affects_rating"), "true");
  assert.equal(q.get("limit"), "30");
  assert.equal(q.get("expand"), "attributed_companies");
  assert.equal(r.data.returned, 3);
  assert.ok(r.data.remediation_guide);
  // A limit above the maximum is lowered to it, and the result says so.
  const tooMany = await s.call("bitsight_get_findings", { company_guid: G, full_detail: true, limit: 6 });
  assert.equal(tooMany.isError, false);
  assert.deepEqual([tooMany.data.limit_requested, tooMany.data.limit_applied, s.fetch.calls.at(-1).url.searchParams.get("limit")], [6, 5, "5"]);
  const over = await s.call("bitsight_get_findings", { company_guid: G, limit: 31 });
  assert.deepEqual([over.isError, over.data.limit_requested, over.data.limit_applied, s.fetch.calls.at(-1).url.searchParams.get("limit")], [false, 31, 30, "30"]);
  assert.match((await s.call("bitsight_get_findings", { company_guid: G, limit: 0 })).text, /limit must be at least 1/);
});

// ---- Alerts ------------------------------------------------------------------------------

test("alerts page with offset and report count, returned and next_offset", async () => {
  const alerts = Array.from({ length: 230 }, (_, i) => ({ ...fixture("alerts").results[0], guid: i }));
  const s = makeServer({ handler: routes({ [`${R}/v2/alerts`]: paged(alerts) }) });
  const first = await s.call("bitsight_get_alerts", { severity: "critical", alert_date_gte: "2026-01-01" });
  assert.deepEqual([first.data.count, first.data.returned, first.data.next_offset, first.data.complete], [230, 100, 100, false]);
  assert.equal(s.fetch.calls[0].url.searchParams.get("severity"), "CRITICAL");
  assert.equal(s.fetch.calls[0].url.searchParams.get("alert_date_gte"), "2026-01-01");
  assert.ok(!("company_url" in first.data.results[0]));
  const last = await s.call("bitsight_get_alerts", { offset: 200, limit: 100 });
  assert.equal(s.fetch.calls.at(-1).url.searchParams.get("offset"), "200");
  assert.deepEqual([last.data.returned, last.data.next_offset, last.data.complete], [30, null, true]);
  assert.equal(last.data.results[0].guid, 200);

  const bad = await s.call("bitsight_get_alerts", { company_guid: ".." });
  assert.match(bad.text, /company_guid is not a valid identifier/);
  const date = await s.call("bitsight_get_alerts", { alert_date_gte: "last week" });
  assert.match(date.text, /alert_date_gte must be a real date/);
});

test("alerts fetch_all pages server-side up to its cap and says when more remain", async () => {
  const alerts = Array.from({ length: 620 }, (_, i) => ({ ...fixture("alerts").results[0], guid: i }));
  const s = makeServer({ handler: routes({ [`${R}/v2/alerts`]: paged(alerts) }) });
  const seen = [];
  let offset;
  let calls = 0;
  do {
    const r = await s.call("bitsight_get_alerts", { fetch_all: true, offset });
    seen.push(...r.data.results.map((a) => a.guid));
    assert.equal(r.data.count, 620);
    assert.equal(r.data.complete, r.data.next_offset === null);
    assert.ok(r.text.length <= MAX_PAGE_CHARS);
    offset = r.data.next_offset;
    calls += 1;
  } while (offset !== null);
  assert.equal(calls, 6, "620 alerts, 120 a chunk");
  assert.deepEqual(seen, alerts.map((a) => a.guid), "every alert once, in order");
  const entries = await ledgerOf(s);
  assert.deepEqual(entries.map((e) => e.complete), [false, false, false, false, false, true]);
});

// ---- Paging to the end, caps and size --------------------------------------------------------

test("portfolio fetch_all returns 200 a call and resumes without skipping", async () => {
  const companies = Array.from({ length: 650 }, (_, i) => ({ guid: `g${i}`, name: `Co ${i}`, rating: 700, rating_date: "2026-12-18", industry: { name: "Technology", slug: "technology" } }));
  const s = makeServer({ handler: routes({ [`${R}/v2/portfolio`]: paged(companies, { summaries: { "my-company": G } }) }) });
  const a = await s.call("bitsight_get_portfolio", { fetch_all: true });
  assert.deepEqual([a.data.count, a.data.returned, a.data.next_offset, a.data.fetched_all], [650, 200, 200, false]);
  assert.equal(a.data.summaries["my-company"], G);
  assert.deepEqual(a.data.columns.slice(0, 3), ["guid", "name", "rating"]);
  const b = await s.call("bitsight_get_portfolio", { fetch_all: true, offset: 200 });
  const b2 = await s.call("bitsight_get_portfolio", { fetch_all: true, offset: 400 });
  const c = await s.call("bitsight_get_portfolio", { fetch_all: true, offset: 600 });
  assert.deepEqual([c.data.returned, c.data.next_offset, c.data.fetched_all], [50, null, true]);
  assert.deepEqual([...a.data.rows, ...b.data.rows, ...b2.data.rows, ...c.data.rows].map((r) => r[0]), companies.map((x) => x.guid));
  assert.ok([a, b, b2, c].every((r) => r.text.length <= MAX_PAGE_CHARS));
});

test("attestations are read to the end before counting", async () => {
  const statuses = ["UNREVIEWED", "UNDER_REVIEW", "NOT_VULNERABLE"];
  const rows = Array.from({ length: 250 }, (_, i) => ({
    threat: { guid: `t${i}`, name: `CVE-2026-${i}` },
    attestation: { slug: statuses[i % 3] },
    company: { guid: G, name: "Example Co, Inc." },
    created_time: `2026-${String((i % 12) + 1).padStart(2, "0")}-01T00:00:00Z`,
  }));
  const s = makeServer({ handler: routes({ [`${R}/v1/threats/attestations/`]: paged(rows) }) });
  const r = await s.call("bitsight_get_threat_attestations", { attestation: "unreviewed, under_review", scope: "SPM", company_guid: G });
  assert.equal(s.fetch.calls.filter((c) => c.url.pathname.endsWith("/attestations/")).length, 3);
  const q = s.fetch.calls[0].url.searchParams;
  assert.equal(q.get("attestation.slug"), "UNREVIEWED,UNDER_REVIEW");
  assert.equal(q.get("scope"), "spm");
  assert.equal(q.get("company.guid"), G);
  assert.equal(r.data.count, 250);
  assert.equal(r.data.complete, true);
  assert.deepEqual(r.data.by_attestation, { UNREVIEWED: 84, UNDER_REVIEW: 83, NOT_VULNERABLE: 83 });
  assert.equal(r.data.returned, 100);
  assert.equal(r.data.next_offset, 100);
  assert.ok(r.data.results[0].created_time >= r.data.results[99].created_time, "newest first");
  // The second page is served from the 60-second cache.
  const again = await s.call("bitsight_get_threat_attestations", { attestation: "unreviewed, under_review", scope: "spm", company_guid: G, offset: 200 });
  assert.equal(again.data.returned, 50);
  assert.equal(again.data.next_offset, null);
  assert.equal(s.fetch.calls.filter((c) => c.url.pathname.endsWith("/attestations/")).length, 3, "no refetch within the cache window");
  const bad = await s.call("bitsight_get_threat_attestations", { attestation: "FINE" });
  assert.match(bad.text, /attestation must be one or more of UNREVIEWED, UNDER_REVIEW, NOT_VULNERABLE, RISK_ACCEPTED/);
});

test("the cache expires after 60 seconds and is dropped when the token changes", async () => {
  let t = Date.parse("2026-12-20T06:00:00Z");
  const s = makeServer({ now: () => t, handler: routes({ [`${R}/v2/alerts`]: fixture("alerts"), [`${R}/v2/portfolio`]: fixture("portfolio") }) });
  await s.call("bitsight_get_alerts");
  await s.call("bitsight_get_alerts");
  assert.equal(s.fetch.calls.length, 1);
  t += 61_000;
  await s.call("bitsight_get_alerts");
  assert.equal(s.fetch.calls.length, 2);
  const entries = await ledgerOf(s);
  assert.equal(entries[1].upstream[0].cached, 1);
  // A result served from the cache says when its data was really fetched.
  assert.equal(entries[1].oldest_page_fetched_at, "2026-12-20T06:00:00.000Z");
  assert.equal(entries[0].oldest_page_fetched_at, undefined);
  await s.call("bitsight_set_token", { token: fakeToken("b2") }); // probe: 1 call
  await s.call("bitsight_get_alerts");
  assert.equal(s.fetch.calls.length, 4, "the new token does not see the old token's cache");
});

test("exposed credentials: the company filter is applied here, over every row", async () => {
  const base = fixture("affected-companies").results[0];
  const other = "5a3b1e00-0000-4000-8000-000000000001";
  const leakA = "5a3b1e00-0000-4000-8000-000000000002";
  const leakB = "5a3b1e00-0000-4000-8000-000000000003";
  const rows = [
    ...Array.from({ length: 140 }, (_, i) => ({ ...base, company_guid: other, company_name: "Other Co", leak_guid: `x${i}`, record_count: 1, date_added: "2020-01-01" })),
    { ...base, company_guid: G, company_name: "Example Co, Inc.", leak_guid: leakA, record_count: 20, date_added: "2017-02-09" },
    { ...base, company_guid: G, company_name: "Example Co, Inc.", leak_guid: leakB, record_count: 1451, date_added: "2019-05-01" },
  ];
  const s = makeServer({
    handler: routes({
      [`${R}/v1/exposed-credentials/affected-companies`]: paged(rows),
      [`${R}/v1/exposed-credentials/leaks`]: fixture("leaks"),
    }),
  });
  const all = await s.call("bitsight_get_exposed_credentials", { date_added_gte: "2016-01-01" });
  assert.equal(s.fetch.calls.filter((c) => c.url.pathname.endsWith("/affected-companies")).length, 2, "two pages of affected companies");
  assert.equal(s.fetch.calls[0].url.searchParams.get("date_added_gte"), "2016-01-01");
  assert.deepEqual([all.data.rows_read, all.data.rows_total, all.data.complete, all.data.companies_total], [142, 142, true, 2]);
  assert.deepEqual(all.data.companies[0], { company_guid: G, company_name: "Example Co, Inc.", leaks: 2, records: 1471, latest_date_added: "2019-05-01" });

  const mine = await s.call("bitsight_get_exposed_credentials", { company_guid: G, date_added_gte: "2016-01-01" });
  assert.equal(mine.data.leaks_total, 2);
  assert.equal(mine.data.records_total, 1471);
  assert.equal(mine.data.leaks[0].leak_name, "Example Combo List");
  assert.equal(mine.data.leaks[1].description, "An illustrative breach of a forum.x", "HTML is stripped");
  assert.deepEqual(mine.data.leaks[1].data_types_leaked, ["Email addresses", "Passwords"]);
  assert.deepEqual(s.fetch.calls.map((c) => c.url.pathname.split("/").at(-1)), ["affected-companies", "affected-companies", "current", "leaks"], "affected companies came from the cache; only leaks were fetched (and the own-estate question was asked once)");
  assert.ok(!s.fetch.calls.some((c) => c.url.searchParams.has("company_guid")), "Bitsight ignores that filter, so it is not sent");
});

test("an oversize page is cut back and paging resumes where it stopped", async () => {
  const heavy = fixture("findings-certificates").results[0];
  const rows = Array.from({ length: 30 }, (_, i) => ({
    ...heavy,
    evidence_key: `k${i}`,
    assets: Array.from({ length: 5 }, (_, j) => ({ asset: `host-${i}-${j}-${"a".repeat(180)}.example.com`, category: "high", is_ip: false, country_code: "US" })),
    attributed_companies: Array.from({ length: 12 }, (_, j) => ({ guid: `${i}-${j}`, name: "N".repeat(190) })),
    tags: Array.from({ length: 12 }, (_, j) => `tag-${j}-${"t".repeat(150)}`),
  }));
  const s = makeServer({ handler: routes({ [`${R}/v1/companies/${G}/findings`]: paged(rows) }) });
  const r = await s.call("bitsight_get_findings", { company_guid: G });
  assert.ok(r.text.length <= MAX_PAGE_CHARS, `result was ${r.text.length} characters`);
  assert.ok(r.data.returned < 30 && r.data.returned >= 1);
  assert.equal(r.data.results.length, r.data.returned);
  assert.equal(r.data.next_offset, r.data.returned);
  assert.equal(r.data.truncated, undefined, "a fitted page is not a truncation");
  const next = await s.call("bitsight_get_findings", { company_guid: G, offset: r.data.next_offset });
  assert.equal(next.data.results[0].evidence_key, `k${r.data.returned}`);
});

test("the last-resort guard truncates explicitly and the ledger records it", async () => {
  const company = fixture("company");
  company.description = "D".repeat(200_000);
  const s = makeServer({ handler: routes({ [`${R}/v1/companies/${G}`]: company }) });
  const r = await s.call("bitsight_get_company_details", { company_guid: G, full_history: true });
  assert.equal(r.isError, false);
  assert.ok(r.text.length <= MAX_PAGE_CHARS, `result was ${r.text.length} characters`);
  assert.equal(r.data.truncated, true);
  assert.match(r.data.truncation_guidance, /PARTIAL/);
  assert.ok(r.data._evidence.ref);
  const [entry] = await ledgerOf(s);
  assert.equal(entry.complete, false);
  assert.ok(entry.gaps.includes("result truncated to fit the client's size limit"));
});

// ---- Company details -------------------------------------------------------------------------------

test("company details are compact by default; full_history returns the daily series", async () => {
  const s = makeServer({ handler: routes({ [`${R}/v1/companies/${G}`]: (url) => (url.searchParams.has("fields") ? { industry_average: 700, industry_percentile: "0" } : fixture("company")) }) });
  const r = await s.call("bitsight_get_company_details", { company_guid: G, include_industry_comparison: true });
  const d = r.data;
  assert.equal(d.current_rating, 430);
  assert.equal(d.rating_date, "2026-12-17");
  assert.equal(d.rating_band, "Basic");
  assert.equal(d.ratings_sampling, "monthly");
  assert.equal(d.ratings_days_available, 120);
  assert.ok(d.ratings.length >= 4 && d.ratings.length <= 6, `monthly points: ${d.ratings.length}`);
  assert.deepEqual(Object.keys(d.ratings[0]), ["rating_date", "rating", "range"]);
  assert.equal(d.ratings[0].rating, 430, "ratings[0] is still the current rating");
  assert.equal(d.rating_change.d30.days, 30);
  assert.equal(typeof d.rating_change.d90.change, "number");
  assert.equal(d.rating_change.d365, null, "the fixture holds 120 days");
  assert.equal(d.industry, "Technology");
  assert.equal(d.industry_slug, "technology");
  assert.equal(d.industry_average, 700);
  assert.ok(d.rating_details.critical_vulnerability_management);
  assert.ok(!("patching_cadence" in d.rating_details));
  assert.equal(d.rating_details.dnssec.informational, true);
  assert.ok(!("grade_color" in d.rating_details.open_ports));
  assert.equal(d.gaps, undefined);
  assert.ok(r.text.length < 8000, `compact result was ${r.text.length} characters`);

  const full = await s.call("bitsight_get_company_details", { company_guid: G, full_history: true });
  assert.equal(full.data.ratings_sampling, "daily");
  assert.equal(full.data.ratings.length, 120);
});

test("a failed industry-comparison call is surfaced as a gap, not swallowed", async () => {
  const s = makeServer({
    handler: routes({ [`${R}/v1/companies/${G}`]: (url) => (url.searchParams.has("fields") ? response(403, {}) : fixture("company")) }),
  });
  const r = await s.call("bitsight_get_company_details", { company_guid: G, include_industry_comparison: true });
  assert.equal(r.isError, false);
  assert.equal(r.data.current_rating, 430);
  assert.deepEqual(r.data.gaps, ["industry comparison unavailable: 403 not entitled"]);
  assert.equal(r.data.industry_average, undefined);
  const [entry] = await ledgerOf(s);
  assert.equal(entry.ok, true);
  assert.equal(entry.complete, false);
  assert.deepEqual(entry.gaps, ["industry comparison unavailable: 403 not entitled"]);
  assert.equal(entry.http_status, 403);
});

// ---- Auth tools ------------------------------------------------------------------------------------------

test("auth status verifies a config token once before calling it authenticated", async () => {
  const s = makeServer({ handler: routes({ [`${R}/v2/portfolio`]: fixture("portfolio") }) });
  const a = await s.call("bitsight_auth_status");
  assert.deepEqual([a.data.authenticated, a.data.source, a.data.verified], [true, "plugin_config", true]);
  assert.equal(s.fetch.calls.length, 1);
  await s.call("bitsight_auth_status");
  assert.equal(s.fetch.calls.length, 1, "the verification is remembered");
  assert.equal(a.data._evidence, undefined, "auth tools are not data calls");

  const rejected = makeServer({ handler: () => response(401, {}) });
  const b = await rejected.call("bitsight_auth_status");
  assert.equal(b.data.authenticated, false);
  assert.match(b.data.message, /update it in the BitScoreCoWork plugin's settings/);
  assert.match(b.data.message, /Do not ask them to paste/);

  const forbidden = makeServer({ handler: () => response(403, { detail: "You do not have permission to access this resource" }) });
  const c = await forbidden.call("bitsight_auth_status");
  assert.equal(c.data.authenticated, true);
  assert.match(c.data.message, /does not include the portfolio endpoint/);

  const offline = makeServer({
    handler: () => {
      throw new TypeError("fetch failed");
    },
  });
  const d = await offline.call("bitsight_auth_status");
  assert.deepEqual([d.data.authenticated, d.data.verified], [false, false]);
  assert.match(d.data.message, /could not be verified/);
  assert.equal((await offline.call("bitsight_auth_status")).data.verified, false, "an unverified state is retried, not cached");
  assert.equal(offline.fetch.calls.length, 2);

  const none = makeServer({ env: {} });
  const e = await none.call("bitsight_auth_status");
  assert.deepEqual([e.data.authenticated, e.data.source], [false, "none"]);
  assert.equal(none.fetch.calls.length, 0);
});

test("set_token stores only a verified token; clear_token is honest about a config token", async () => {
  let status = 200;
  const s = makeServer({ env: {}, handler: () => response(status, status === 200 ? page([]) : { detail: "You do not have permission to access this resource" }) });
  status = 401;
  const rejected = await s.call("bitsight_set_token", { token: fakeToken("c3") });
  assert.equal(rejected.isError, true);
  assert.match(rejected.text, /rejected as invalid or expired \(HTTP 401\) and was NOT stored/);
  status = 500;
  assert.match((await s.call("bitsight_set_token", { token: fakeToken("c3") })).text, /check returned HTTP 500\. It was NOT stored/);
  assert.equal(s.server.ctx.auth.source(), "none");
  status = 403;
  assert.equal((await s.call("bitsight_set_token", { token: fakeToken("d4") })).data.status, "stored_with_warning");
  status = 200;
  const ok = await s.call("bitsight_set_token", { token: `  ${fakeToken("e5")}  ` });
  assert.equal(ok.data.status, "ok");
  assert.equal(s.server.ctx.auth.current(), fakeToken("e5"));
  assert.doesNotMatch(ok.text, /e5e5e5e5/);
  assert.match((await s.call("bitsight_set_token", {})).text, /token is required/);
  assert.match((await s.call("bitsight_set_token", { token: 5 })).text, /token must be a string/);

  const cleared = await s.call("bitsight_clear_token");
  assert.deepEqual([cleared.data.status, cleared.data.config_token_active, cleared.data.source], ["cleared", false, "none"]);
  assert.equal((await s.call("bitsight_clear_token")).data.status, "nothing_to_clear");

  const withConfig = makeServer({ handler: () => response(200, page([])) });
  await withConfig.call("bitsight_set_token", { token: fakeToken("a1") });
  assert.equal(withConfig.server.ctx.auth.source(), "session");
  const c = await withConfig.call("bitsight_clear_token");
  assert.deepEqual([c.data.status, c.data.config_token_active, c.data.source], ["cleared", true, "plugin_config"]);
  assert.match(c.data.message, /REMAINS ACTIVE/);
});

// ---- whoami and capabilities --------------------------------------------------------------------------------

const ownRoutes = {
  [`${R}/v1/users/current`]: fixture("users-current"),
  [`${R}/v1/company-recommendations/my-company`]: fixture("my-company"),
  [`${R}/v1/companies/${G}`]: { guid: G, name: "Example Co, Inc.", primary_domain: "example-co.example" },
};

test("whoami returns the company GUID, not the customer account GUID", async () => {
  const s = makeServer({ handler: routes(ownRoutes) });
  const r = await s.call("bitsight_whoami");
  assert.equal(r.data.company_guid, G);
  assert.notEqual(r.data.company_guid, fixture("users-current").customer.guid);
  assert.equal(r.data.company_name, "Example Co, Inc.");
  assert.equal(r.data.primary_domain, "example-co.example");
  assert.equal(r.data.customer_type, "Enterprise");
  assert.equal(r.data.subsidiaries_count, 3);
  assert.equal(r.data.cross_check, "agrees");
  assert.ok(!r.text.includes("person@example.com"), "Bitsight staff contact details are not passed on");
  assert.equal(s.fetch.calls[0].url.searchParams.get("fields"), "customer");
  assert.deepEqual(r.structured, r.data);

  const partial = makeServer({ handler: routes({ ...ownRoutes, [`${R}/v1/company-recommendations/my-company`]: () => response(403, {}) }) });
  const p = await partial.call("bitsight_whoami");
  assert.equal(p.data.company_guid, G);
  assert.equal(p.data.cross_check, "unavailable");
  assert.deepEqual(p.data.gaps, ["company-recommendations/my-company: 403 not entitled"]);
});

test("capabilities probes each family once, maps 403 to not_entitled, and caches a clean run", async () => {
  const table = {
    ...ownRoutes,
    [`${R}/v2/portfolio`]: fixture("portfolio"),
    [`${R}/v1/companies/${G}/findings`]: page([]),
    [`${R}/v1/companies/${G}/findings/summaries`]: fixture("findings-summary"),
    [`${R}/v1/companies/${G}/assets`]: () => response(403, {}),
    [`${R}/v2/alerts`]: fixture("alerts"),
    [`${R}/v1/insights`]: [],
    [`${R}/v1/industries`]: fixture("industries"),
    [`${R}/v2/threats`]: fixture("threats"),
    [`${R}/v1/threats/attestations/`]: fixture("attestations"),
    [`${R}/v1/exposed-credentials/affected-companies`]: () => response(403, {}),
    [`${R}/v1/companies/${G}/risk-remediation-plan/`]: page([]),
    [`${R}/v1/remediations/summaries`]: fixture("remediations-summaries"),
    [`${R}/v1/breach-intel/events`]: fixture("breach-events"),
    [`${R}/v1/portfolio/providers`]: fixture("providers"),
    [`${R}/v1/portfolio/products`]: fixture("products"),
    [`${R}/v1/portfolio/statistics`]: fixture("portfolio-statistics"),
    [`${R}/v1/companies/${G}/infrastructure/reasons/`]: fixture("reasons-domain"),
  };
  const s = makeServer({ handler: routes(table) });
  const r = await s.call("bitsight_capabilities");
  const caps = r.data.capabilities;
  assert.equal(Object.keys(caps).length, 18);
  assert.equal(caps.assets, "not_entitled");
  assert.equal(caps.exposed_credentials, "not_entitled");
  assert.equal(r.data.details.assets, "403 not entitled");
  const others = Object.entries(caps).filter(([k]) => !["assets", "exposed_credentials"].includes(k));
  assert.ok(others.every(([, v]) => v === "available"), JSON.stringify(caps));
  assert.equal(r.data.cached, false);
  assert.equal(r.data.own_company.company_guid, G);
  const calls = s.fetch.calls.length;
  for (const c of s.fetch.calls) {
    const limit = c.url.searchParams.get("limit");
    assert.ok(limit === null || limit === "1", `probe ${c.url.pathname} asked for limit=${limit}`);
  }
  const again = await s.call("bitsight_capabilities");
  assert.equal(again.data.cached, true);
  assert.equal(s.fetch.calls.length, calls, "the cached answer makes no request");
  // A new token is a new question.
  await s.call("bitsight_set_token", { token: fakeToken("b2") });
  assert.equal((await s.call("bitsight_capabilities")).data.cached, false);
});

test("capabilities does not cache a run that hit an error", async () => {
  let fail = true;
  const s = makeServer({
    handler: routes(ownRoutes, (url) => (fail && url.pathname.endsWith("/v2/alerts") ? response(500, "boom") : response(200, page([])))),
  });
  const r = await s.call("bitsight_capabilities");
  assert.equal(r.data.capabilities.alerts, "error");
  assert.equal(r.data.details.alerts, "HTTP 500");
  fail = false;
  const again = await s.call("bitsight_capabilities");
  assert.equal(again.data.cached, false);
});

// ---- The new Bitsight tools ------------------------------------------------------------------------------------

test("certificates are filtered and sorted by Bitsight, soonest expiry first", async () => {
  const s = makeServer({ handler: routes({ [`${R}/v1/companies/${G}/findings`]: fixture("certificates") }) });
  const r = await s.call("bitsight_get_certificates", { company_guid: G, expiring_within_days: 30 });
  const q = s.fetch.calls[0].url.searchParams;
  assert.equal(q.get("risk_vector"), "ssl_certificates");
  assert.equal(q.get("sort"), "earliest_cert_expiration_date");
  assert.equal(q.get("earliest_cert_expiration_date_gte"), "2026-12-20");
  assert.equal(q.get("earliest_cert_expiration_date_lte"), "2027-01-19");
  assert.equal(q.get("last_seen_gte"), "2026-11-20");
  assert.equal(q.get("limit"), "50");
  assert.deepEqual(r.data.window, { expires_from: "2026-12-20", expires_to: "2027-01-19", seen_since: "2026-11-20" });
  const certs = r.data.certificates;
  assert.equal(certs.length, 5);
  assert.deepEqual(certs.map((c) => c.days_to_expiry), [0, 1, 2, 2, 2]);
  assert.ok(certs.every((c) => c.expired === false && /example\.com$/.test(c.subject) && c.issuer === "Example TLS CA 1"));
  assert.equal(r.data.count, 3249);
  assert.equal(r.data.next_offset, 5);
  assert.equal(r.data.complete, false);
  assert.deepEqual(r.structured, r.data);

  await s.call("bitsight_get_certificates", { company_guid: G, include_expired: true, seen_within_days: 90 });
  const q2 = s.fetch.calls[1].url.searchParams;
  assert.equal(q2.has("earliest_cert_expiration_date_gte"), false);
  assert.equal(q2.has("earliest_cert_expiration_date_lte"), false);
  assert.equal(q2.get("last_seen_gte"), "2026-09-21");
});

test("attribution reasons always ask for every matching entry", async () => {
  const s = makeServer({
    handler: routes({
      [`${R}/v1/companies/${G}/infrastructure/reasons/`]: (url) =>
        url.searchParams.has("domain") ? fixture("reasons-domain") : url.searchParams.get("net_cidr") === "192.0.2.1" ? response(200, []) : url.searchParams.get("net_cidr") === "192.0.2.9" ? response(200, "null") : fixture("reasons-cidr"),
    }),
  });
  const d = await s.call("bitsight_get_attribution_reasons", { company_guid: G, domain: "WWW.Example-Co.example" });
  assert.equal(s.fetch.calls[0].url.searchParams.get("domain"), "www.example-co.example");
  assert.equal(s.fetch.calls[0].url.searchParams.get("all_matching_domains"), "true");
  assert.equal(d.data.attributed, true);
  assert.equal(d.data.matches[0].source, "Primary Domain");

  const ip = await s.call("bitsight_get_attribution_reasons", { company_guid: G, ip: "203.0.113.30" });
  assert.equal(s.fetch.calls[1].url.searchParams.get("net_cidr"), "203.0.113.30");
  assert.equal(s.fetch.calls[1].url.searchParams.get("all_matching_cidrs"), "true");
  assert.equal(ip.data.matches[0].source, "Customer-Provided");

  const none = await s.call("bitsight_get_attribution_reasons", { company_guid: G, ip: "192.0.2.1" });
  assert.equal(none.data.attributed, false);
  assert.deepEqual(none.data.matches, []);
  assert.match(none.data.note, /not proof the asset is unrelated/);

  // "Not attributed" is a finding, so it is never inferred from a body that is not a list.
  const odd = await s.call("bitsight_get_attribution_reasons", { company_guid: G, ip: "192.0.2.9" });
  assert.equal(odd.isError, true);
  assert.match(odd.text, /UNAVAILABLE, not empty/);

  const calls = s.fetch.calls.length;
  for (const [args, pattern] of [
    [{ company_guid: G }, /exactly one of domain or ip/],
    [{ company_guid: G, domain: "a.example", ip: "192.0.2.1" }, /exactly one of domain or ip/],
    [{ company_guid: G, ip: "example-co.example" }, /ip must be an IPv4 or IPv6 address/],
    [{ company_guid: G, ip: "999.999.999.999/999" }, /ip must be an IPv4 or IPv6 address/],
    [{ company_guid: G, ip: "deadbeef" }, /ip must be an IPv4 or IPv6 address/],
    [{ company_guid: G, ip: "192.0.2.0/33" }, /prefix length that is not valid for IPv4/],
    [{ company_guid: G, domain: "https://example-co.example/x" }, /domain .*must be one hostname or IP address/],
    [{ company_guid: G, domain: "192.0.2.1" }, /domain is an IP address: pass it as `ip`/],
  ]) {
    assert.match((await s.call("bitsight_get_attribution_reasons", args)).text, pattern);
  }
  assert.equal(s.fetch.calls.length, calls);
});

test("assets take product_support and q, and put matching products first", async () => {
  const s = makeServer({ handler: routes({ [`${R}/v1/companies/${G}/assets`]: fixture("assets") }) });
  const r = await s.call("bitsight_get_assets", { company_guid: G, product_support: "Possible-Backports, unknown", importance: "HIGH,critical", q: "nginx" });
  const q = s.fetch.calls[0].url.searchParams;
  assert.equal(q.get("product.support"), "possible-backports,unknown");
  assert.equal(q.get("importance_categories"), "high,critical");
  assert.equal(q.get("q"), "nginx");
  assert.equal(r.data.returned, 3);
  for (const a of r.data.results) {
    assert.ok(a.products_matching_filter >= 1);
    assert.ok(["possible-backports", "unknown"].includes(a.products[0].support));
  }
  assert.match((await s.call("bitsight_get_assets", { company_guid: G, product_support: "eol" })).text, /product_support must be one or more of obsolete-version, obsolete-package/);
  assert.match((await s.call("bitsight_get_assets", { company_guid: G, importance: "urgent" })).text, /importance must be one or more of critical, high, medium, low/);
  assert.equal(s.fetch.calls.length, 1);
});

test("portfolio statistics: one call, or then/now/delta with compare_to", async () => {
  const s = makeServer({
    handler: routes({
      [`${R}/v1/portfolio/statistics`]: (url) => (url.searchParams.has("rating_date") ? fixture("portfolio-statistics-then") : fixture("portfolio-statistics")),
    }),
  });
  const one = await s.call("bitsight_get_portfolio_statistics", { tier: "5a3b1e00-0000-4000-8000-000000000062" });
  assert.equal(s.fetch.calls[0].url.searchParams.get("types"), "ratings,risk_vector_averages");
  assert.equal(s.fetch.calls[0].url.searchParams.get("tier"), "5a3b1e00-0000-4000-8000-000000000062");
  assert.equal(one.data.as_of, "latest");
  assert.equal(one.data.ratings.median, 700);
  assert.equal(one.data.risk_vector_averages.length, 21);

  const two = await s.call("bitsight_get_portfolio_statistics", { compare_to: "2026-06-20" });
  assert.equal(s.fetch.calls.at(-1).url.searchParams.get("rating_date"), "2026-06-20");
  assert.equal(two.data.then.as_of, "2026-06-20");
  assert.equal(two.data.now.as_of, "latest");
  assert.equal(typeof two.data.delta.mean_rating, "number");
  assert.ok(Array.isArray(two.data.delta.risk_vector_grade_changes));

  const calls = s.fetch.calls.length;
  assert.match((await s.call("bitsight_get_portfolio_statistics", { rating_date: "2025-06-20" })).text, /rating_date must be between 2025-12-20 and 2026-12-20/);
  assert.match((await s.call("bitsight_get_portfolio_statistics", { compare_to: "2027-01-01" })).text, /compare_to must be between/);
  assert.match((await s.call("bitsight_get_portfolio_statistics", { rating_date: "2026-06-01", compare_to: "2026-07-01" })).text, /compare_to must be earlier/);
  assert.equal(s.fetch.calls.length, calls);
});

test("service providers: portfolio, one tier, drill-down and tiers", async () => {
  const T = "5a3b1e00-0000-4000-8000-000000000062";
  const P = "5a3b1e00-0000-4000-8000-000000000055";
  const s = makeServer({
    handler: routes({
      [`${R}/v1/tiers`]: fixture("tiers"),
      [`${R}/v1/portfolio/providers`]: fixture("providers"),
      [`${R}/v1/tiers/${T}/providers`]: fixture("providers"),
      [`${R}/v1/tiers/${T}/providers/${P}/companies`]: fixture("provider-companies"),
      [`${R}/v1/portfolio/providers/${P}/companies`]: fixture("provider-companies"),
    }),
  });
  const all = await s.call("bitsight_get_service_providers", { relative_criticality: "HIGH", q: "example" });
  const q = s.fetch.calls[0].url.searchParams;
  assert.equal(s.fetch.calls[0].url.pathname, `${R}/v1/portfolio/providers`);
  assert.deepEqual([q.get("relative_criticality"), q.get("sort"), q.get("limit"), q.get("q")], ["high", "-relative_importance", "50", "example"]);
  assert.deepEqual(all.data.scope, { portfolio: true });
  assert.deepEqual([all.data.count, all.data.returned, all.data.next_offset, all.data.complete], [266, 3, 3, false]);
  const p = all.data.providers[0];
  assert.equal(p.provider_name, "Example Systems Group");
  assert.equal(p.percent_dependent_company, 100);
  assert.equal(p.relative_criticality, "high");
  assert.equal(p.provider_is_csp, false);
  assert.equal(p.provider_rating, 620);
  assert.ok(!("relationship_source" in p));

  await s.call("bitsight_get_service_providers", { tier: T });
  assert.equal(s.fetch.calls.at(-1).url.pathname, `${R}/v1/tiers/${T}/providers`);
  const drill = await s.call("bitsight_get_service_providers", { tier: T, provider_guid: P });
  assert.equal(s.fetch.calls.at(-1).url.pathname, `${R}/v1/tiers/${T}/providers/${P}/companies`);
  assert.equal(drill.data.companies.length, 2);
  assert.equal(drill.data.companies[1].company_name, "Example Motors");
  assert.equal(drill.data.complete, true);
  await s.call("bitsight_get_service_providers", { provider_guid: P });
  assert.equal(s.fetch.calls.at(-1).url.pathname, `${R}/v1/portfolio/providers/${P}/companies`);

  const tiers = await s.call("bitsight_get_service_providers", { list_tiers: true });
  assert.deepEqual(tiers.data.tiers[0], { guid: T, name: "Tier 1", rank: 1, company_count: 2 });
  assert.match((await s.call("bitsight_get_service_providers", { relative_criticality: "critical,high" })).text, /relative_criticality must be one of critical, high, medium, low/);
  assert.match((await s.call("bitsight_get_service_providers", { tier: "../x" })).text, /tier is not a valid identifier/);
});

test("product dependencies: search, tier and drill-down", async () => {
  const T = "5a3b1e00-0000-4000-8000-000000000062";
  const P = "5a3b1e00-0000-4000-8000-000000000052";
  const s = makeServer({
    handler: routes({
      [`${R}/v1/portfolio/products`]: fixture("products"),
      [`${R}/v1/tiers/${T}/products`]: fixture("products"),
      [`${R}/v1/portfolio/products/${P}/companies`]: fixture("product-companies"),
    }),
  });
  const r = await s.call("bitsight_get_product_dependencies", { q: ".net" });
  assert.equal(s.fetch.calls[0].url.searchParams.get("q"), ".net");
  assert.equal(r.data.count, 2433);
  assert.equal(r.data.products[0].product_name, ".net");
  assert.equal(r.data.products[0].provider_name, "Example Software Group");
  await s.call("bitsight_get_product_dependencies", { tier: T });
  assert.equal(s.fetch.calls.at(-1).url.pathname, `${R}/v1/tiers/${T}/products`);
  const drill = await s.call("bitsight_get_product_dependencies", { product_guid: P });
  assert.equal(drill.data.companies.length, 2);
  assert.match((await s.call("bitsight_get_product_dependencies", { product_guid: P, tier: T })).text, /tier applies to the product list only/);
});

test("breach events: filters use Bitsight's slugs and only verified events are marked verified", async () => {
  const E = "5a3b1e00-0000-4000-8000-000000000016";
  const s = makeServer({
    handler: routes({ [`${R}/v1/breach-intel/events`]: fixture("breach-events"), [`${R}/v1/breach-intel/events/${E}`]: fixture("breach-event-detail") }),
  });
  const r = await s.call("bitsight_get_breach_events", {
    severity: "High, CRITICAL",
    source: "Ransomware_Leak",
    scope: "TPRM",
    rating_impact: false,
    date_gte: "2026-01-01",
    company_guids: `${G}, 5a3b1e00-0000-4000-8000-000000000001`,
  });
  const q = s.fetch.calls[0].url.searchParams;
  assert.deepEqual(
    [q.get("severity"), q.get("source"), q.get("scope"), q.get("rating_impact"), q.get("date_gte"), q.get("companies"), q.get("limit")],
    ["high,critical", "ransomware_leak", "tprm", "false", "2026-01-01", `${G},5a3b1e00-0000-4000-8000-000000000001`, "25"]
  );
  assert.deepEqual([r.data.count, r.data.returned, r.data.verified_on_page, r.data.unverified_on_page, r.data.complete], [10, 10, 9, 1, true]);
  assert.equal(r.data.verified_count, undefined, "page counts are named as page counts");
  const leak = r.data.events.find((e) => !e.verified);
  assert.equal(leak.source, "Ransomware Leak Site");
  assert.match(leak.note, /Unverified/);
  assert.equal(r.data.events[0].date, "2026-11-23");

  const detail = await s.call("bitsight_get_breach_events", { event_guid: E });
  assert.equal(detail.data.event.verified, false);
  assert.equal(detail.data.event.actor, "Example Ransom");
  assert.ok(detail.data.event.recommended_steps.length >= 1);
  assert.ok(detail.data.event.recommended_steps[0].header);

  const calls = s.fetch.calls.length;
  assert.match((await s.call("bitsight_get_breach_events", { source: "Public Disclosure" })).text, /source must be one of public_disclosure, ransomware_leak/);
  assert.match((await s.call("bitsight_get_breach_events", { severity: "severe" })).text, /severity must be one or more of low, medium, high, critical/);
  assert.match((await s.call("bitsight_get_breach_events", { scope: "portfolio" })).text, /scope must be one of spm, tprm/);
  assert.match((await s.call("bitsight_get_breach_events", { company_guids: "a,../b" })).text, /company_guids is not a valid identifier/);
  assert.equal(s.fetch.calls.length, calls);
});

test("remediation progress: tracking by status, and a Diligence trend", async () => {
  const s = makeServer({
    handler: routes({
      [`${R}/v1/remediations/summaries`]: fixture("remediations-summaries"),
      [`${R}/v1/companies/${G}/diligence/historical-statistics`]: fixture("historical-statistics"),
    }),
  });
  const summary = await s.call("bitsight_get_remediation_progress");
  assert.deepEqual(summary.data.statuses.map((x) => x.status), ["Open", "To Do", "Work In Progress", "Resolved", "Risk Accepted"]);
  assert.deepEqual(summary.data.statuses[1].remediations, { total: 21, d7: 0, d30: 0, d90: 0, d365: 0 });
  assert.equal(summary.data.statuses[2].findings.total, 2);

  const trend = await s.call("bitsight_get_remediation_progress", { company_guid: G, risk_vector: "ssl_certificates" });
  const q = s.fetch.calls.at(-1).url.searchParams;
  assert.deepEqual([q.get("risk_type"), q.get("lens")], ["ssl_certificates", "grade"]);
  assert.equal(trend.data.trend.length, 7);
  assert.deepEqual(trend.data.trend[0], { date: "2026-12-17", grade: "F", counts: { good: 3265, warn: 88, neutral: 0, fair: 0, bad: 729 } });
  assert.deepEqual([trend.data.points_total, trend.data.returned, trend.data.complete], [7, 7, true]);

  const calls = s.fetch.calls.length;
  assert.match((await s.call("bitsight_get_remediation_progress", { company_guid: G, risk_vector: "cvm" })).text, /Diligence vectors only/);
  assert.match((await s.call("bitsight_get_remediation_progress", { company_guid: G, risk_vector: "botnet_infections" })).text, /Diligence vectors only/);
  assert.match((await s.call("bitsight_get_remediation_progress", { risk_vector: "spf" })).text, /company_guid is required with risk_vector/);
  assert.equal(s.fetch.calls.length, calls);
});

test("remediation plan: listing, a paged step plan read once, and the vector list", async () => {
  const base = `${R}/v1/companies/${G}/risk-remediation-plan/`;
  const items = Array.from({ length: 130 }, (_, i) => ({
    order: i + 1,
    grade_improvement: i < 100 ? "F (Fix to obtain D)" : "D (Fix to obtain C)",
    evidence_key: `k${i}`,
    rolledup_observation_id: "x",
    item_type: "finding",
  }));
  const s = makeServer({
    handler: routes({
      [base]: (url) => page(url.searchParams.get("risk_vector") === "dmarc" ? [{ guid: "plan-1", status: "completed", created_date: "2026-12-01" }, { guid: "plan-0", status: "completed", created_date: "2026-11-01" }, { guid: "plan-2", status: "running", created_date: "2026-12-10" }] : []),
      [`${base}plan-1`]: { start_date: "2026-11-01", end_date: "2026-12-01", items },
    }),
  });
  const list = await s.call("bitsight_get_remediation_plan", { company_guid: G });
  assert.equal(list.data.available.length, 7);
  assert.deepEqual(list.data.available.find((a) => a.risk_vector === "dmarc").latest_completed, { plan_guid: "plan-1", created_date: "2026-12-01" });
  assert.equal(list.data.available.find((a) => a.risk_vector === "critical_vulnerability_management").latest_completed, null);
  assert.ok(s.fetch.calls.some((c) => c.url.searchParams.get("risk_vector") === "patching_cadence"), "CVM is asked for by its wire slug");

  const before = s.fetch.calls.length;
  const p1 = await s.call("bitsight_get_remediation_plan", { company_guid: G, risk_vector: "dmarc" });
  assert.equal(p1.data.shape, "steps");
  assert.equal(p1.data.items_total, 130);
  assert.equal(p1.data.items.length, 50);
  assert.equal(p1.data.next_offset, 50);
  assert.deepEqual(p1.data.grade_steps.map((g) => [g.to_grade, g.items, g.cumulative_fixes]), [["D", 100, 100], ["C", 30, 130]]);
  assert.ok(!("rolledup_observation_id" in p1.data.items[0]));
  assert.match(p1.data.note, /not a promise of the rating/);
  assert.equal(s.fetch.calls.length - before, 1, "the plan itself; the list of runs was read a moment ago and came from the cache");
  const p2 = await s.call("bitsight_get_remediation_plan", { company_guid: G, risk_vector: "dmarc", offset: 100, limit: 100 });
  assert.equal(p2.data.items.length, 30);
  assert.equal(p2.data.next_offset, null);
  assert.equal(s.fetch.calls.length - before, 1, "the second page re-downloads nothing: the plan came from the cache");

  const none = await s.call("bitsight_get_remediation_plan", { company_guid: G, risk_vector: "web_appsec" });
  assert.equal(none.data.available, false);
  assert.match(none.data.message, /not a clean result/);
  assert.match((await s.call("bitsight_get_remediation_plan", { company_guid: G, risk_vector: "open_ports" })).text, /remediation plans only for: ssl_certificates/);
  assert.match((await s.call("bitsight_get_remediation_plan", { company_guid: G, plan_guid: "plan-1" })).text, /risk_vector is required with plan_guid/);
});

// ---- Existing tools, new shapes -----------------------------------------------------------------------------------------

test("insights are wrapped with a count and keep Bitsight's rows", async () => {
  const s = makeServer({ handler: routes({ [`${R}/v1/insights`]: fixture("insights") }) });
  const r = await s.call("bitsight_get_rating_change_insights", { company_guid: G, start: "2026-01-01" });
  const q = s.fetch.calls[0].url.searchParams;
  assert.deepEqual([q.get("company"), q.get("score_delta_lt"), q.get("start")], [G, "1000", "2026-01-01"]);
  assert.deepEqual([r.data.count, r.data.changes, r.data.returned, r.data.next_offset], [4, "all", 4, null]);
  assert.equal(r.data.results[0].delta, r.data.results[0].end_score - r.data.results[0].start_score);
  assert.ok(r.data.results[0].reasons.every((x) => typeof x.risk_vector_slug === "string"));
  await s.call("bitsight_get_rating_change_insights", { company_guid: G, changes: "large_drops" });
  assert.equal(s.fetch.calls[1].url.searchParams.has("score_delta_lt"), false);
  await s.call("bitsight_get_rating_change_insights", { company_guid: G, changes: "drops" });
  assert.equal(s.fetch.calls[2].url.searchParams.get("score_delta_lt"), "0");
  assert.match((await s.call("bitsight_get_rating_change_insights", { company_guid: G, changes: "rises" })).text, /changes must be one of all, drops, large_drops/);
});

test("industry benchmark: the list, and one industry sampled monthly", async () => {
  const s = makeServer({ handler: routes({ [`${R}/v1/industries`]: fixture("industries"), [`${R}/v1/industries/technology`]: fixture("industry") }) });
  const list = await s.call("bitsight_get_industry_benchmark", { add_sub_industries: true });
  assert.equal(s.fetch.calls[0].url.searchParams.get("add_sub_industries"), "true");
  assert.equal(list.data.count, 9);
  assert.deepEqual(Object.keys(list.data.industries[0]), ["name", "slug", "rating"]);
  const one = await s.call("bitsight_get_industry_benchmark", { industry_slug: "technology" });
  assert.equal(one.data.current.rating, 700);
  assert.equal(one.data.current.percentile_10, 670);
  assert.equal(one.data.ratings_sampling, "monthly");
  assert.ok(one.data.ratings.length <= 4);
  assert.equal(one.data.company_distribution.length, 5);
  assert.equal((await s.call("bitsight_get_industry_benchmark", { industry_slug: "technology", full_history: true })).data.ratings.length, 70);
  assert.match((await s.call("bitsight_get_industry_benchmark", { industry_slug: "Media/Entertainment" })).text, /industry_slug is not a valid identifier/);
});

test("threat tools return compact rows, exact matches and both exposure states", async () => {
  const T = "5a3b1e00-0000-4000-8000-000000000058";
  const catalogue = {
    ...fixture("threats"),
    results: [...fixture("threats").results, { guid: "a", name: "CVE-2024-3400" }, { guid: "b", name: "CVE-2024-34000" }],
  };
  const s = makeServer({
    handler: routes({
      [`${R}/v2/threats`]: catalogue,
      [`${R}/v2/threats/${T}/companies`]: fixture("threat-companies"),
      [`${R}/v2/threats/${T}/companies/${G}/evidence`]: fixture("threat-evidence"),
    }),
  });
  const list = await s.call("bitsight_list_threats", { q: "CVE-2024-3400", category_slug: "vulnerability" });
  assert.equal(s.fetch.calls[0].url.searchParams.get("sort"), "-first_seen_date");
  assert.deepEqual(list.data.exact_matches, [{ guid: "a", name: "CVE-2024-3400" }]);
  assert.equal(list.data.results[0].category, "vulnerability_group");
  assert.ok(!JSON.stringify(list.data).includes("has_exploit_in_the_wild_attribute"));
  assert.match((await s.call("bitsight_list_threats", { category_slug: "malware" })).text, /category_slug must be one of vulnerability, vulnerability_group/);
  assert.match((await s.call("bitsight_list_threats", { sort: "bogus" })).text, /sort must be one of -first_seen_date/);

  const companies = await s.call("bitsight_get_threat_companies", { threat_guid: T, exposure_detection: "exposed" });
  assert.equal(s.fetch.calls.findLast((c) => c.url.pathname.endsWith("/companies")).url.searchParams.get("exposure_detection"), "EXPOSED");
  assert.deepEqual(companies.data.summaries, { exposed_count: 19, mitigated_count: 0, total_count: 19, entity_group_size: 28 });
  assert.deepEqual(companies.data.results[0].evidence_tags, ["LONG_TIME_SINCE_LAST_DETECTION", "SOFTWARE_FROM_VULNERABLE_PROVIDER_IN_USE"]);
  assert.ok(!("logo" in companies.data.results[0]));
  assert.equal(companies.data.next_offset, 2);
  assert.match((await s.call("bitsight_get_threat_companies", { threat_guid: T, exposure_detection: "OPEN" })).text, /exposure_detection must be one of EXPOSED, MITIGATED/);

  const evidence = await s.call("bitsight_get_threat_evidence", { threat_guid: T, company_guid: G });
  assert.equal(evidence.data.count, 1);
  assert.equal(evidence.data.results[0].evidence_tag, "SOFTWARE_FROM_VULNERABLE_PROVIDER_IN_USE");
  assert.equal(evidence.data.note, undefined);

  const empty = makeServer({ handler: routes({ [`${R}/v2/threats/${T}/companies/${G}/evidence`]: page([]) }) });
  const none = await empty.call("bitsight_get_threat_evidence", { threat_guid: T, company_guid: G });
  assert.equal(none.data.count, 0);
  assert.match(none.data.note, /not proof the company is unaffected/);
});

test("search and findings summary keep their shapes", async () => {
  const s = makeServer({ handler: routes({ [`${R}/v2/portfolio`]: fixture("portfolio"), [`${R}/v1/companies/${G}/findings/summaries`]: fixture("findings-summary") }) });
  const found = await s.call("bitsight_search_portfolio_company", { query: "actors" });
  assert.equal(s.fetch.calls[0].url.searchParams.get("q"), "actors");
  assert.equal(s.fetch.calls[0].url.searchParams.get("limit"), "10");
  assert.deepEqual(Object.keys(found.data.results[0]), ["guid", "name", "primary_domain", "rating", "rating_date", "industry", "tier", "tier_name"]);
  assert.equal(found.data.results[0].industry, "Media/Entertainment");
  const summary = await s.call("bitsight_get_findings_summary", { company_guid: G });
  assert.equal(summary.data.findings_count, 98346);
  const slugs = summary.data.findings_risk_vector_counts.map((r) => r.risk_vector.slug);
  assert.ok(slugs.includes("critical_vulnerability_management") && !slugs.includes("patching_cadence"));
  assert.equal(summary.data.findings_severity_counts.length, 4);
});

// ---- Evidence ledger -----------------------------------------------------------------------------------------------------

test("the ledger records what was fetched, with no query values, arguments or data", async () => {
  const s = makeServer({
    handler: routes({
      [`${R}/v2/portfolio`]: fixture("portfolio"),
      [`${R}/v2/alerts`]: fixture("alerts"),
      [`${R}/v1/companies/${G}/assets`]: () => response(403, {}),
    }),
  });
  const a = await s.call("bitsight_search_portfolio_company", { query: "VERY-PRIVATE-SEARCH-TEXT" });
  const b = await s.call("bitsight_get_alerts", { alert_date_gte: "2026-01-01" });
  await s.call("bitsight_get_assets", { company_guid: G, q: "another-private-string" });
  assert.equal(a.data._evidence.ref, "E1");
  assert.equal(b.data._evidence.ref, "E2");
  assert.equal(a.data._evidence.source, "bitsight");
  assert.equal(a.data._evidence.fetched_at, "2026-12-20T06:00:00.000Z");

  const ledger = await s.call("bitscore_evidence_ledger");
  assert.equal(ledger.data._evidence, undefined, "reading the ledger is not itself a data call");
  assert.equal(ledger.data.count, 3);
  assert.equal(ledger.data.session_entries, 3);
  assert.deepEqual(ledger.data.incomplete_or_gaps, ["E1", "E3"]);
  const [e1, e2, e3] = ledger.data.entries;
  assert.deepEqual(e1, {
    ref: "E1", seq: 1, tool: "bitsight_search_portfolio_company", source: "bitsight", token_epoch: 1, token_source: "plugin_config", fetched_at: "2026-12-20T06:00:00.000Z",
    ok: true, http_status: 200, rows: 3, complete: false, gaps: [],
    upstream: [{ method: "GET", path: "/v2/portfolio", params: ["fields", "limit", "q"], status: 200, calls: 1, cached: 0 }],
  });
  assert.deepEqual([a.data.count, a.data.offset, a.data.returned, a.data.next_offset], [30, 0, 3, 3], "a search that matches more than it returns says so and can be continued");
  assert.deepEqual([e2.tool, e2.rows, e2.complete], ["bitsight_get_alerts", 5, true]);
  assert.deepEqual([e3.ok, e3.complete, e3.gaps, e3.error], [false, false, ["403 not entitled"], "403 not entitled"]);
  assert.equal(e3.upstream[0].path, `/v1/companies/${G}/assets`);
  assert.ok(!ledger.text.includes("VERY-PRIVATE-SEARCH-TEXT"));
  assert.ok(!ledger.text.includes("another-private-string"));
  assert.ok(!ledger.text.includes("2026-01-01"));
  assert.ok(!ledger.text.includes("Example Films"), "no response data in the ledger");
  assert.deepEqual(ledger.structured, ledger.data);

  const since = await s.call("bitscore_evidence_ledger", { since_ref: "E2" });
  assert.deepEqual(since.data.entries.map((e) => e.ref), ["E3"]);
  assert.match((await s.call("bitscore_evidence_ledger", { since_ref: "three" })).text, /since_ref must look like E12/);
});

test("a page that holds everything is complete in the ledger", async () => {
  // E1 above is incomplete because the fixture's count (30) exceeds its three rows.
  const s = makeServer({ handler: routes({ [`${R}/v2/portfolio`]: page(fixture("portfolio").results) }) });
  await s.call("bitsight_get_portfolio");
  const [e] = await ledgerOf(s);
  assert.equal(e.complete, true);
});

test("a long ledger is paged with next_since_ref", async () => {
  const s = makeServer({ handler: routes({ [`${R}/v2/alerts`]: fixture("alerts") }) });
  for (let i = 0; i < 180; i++) await s.call("bitsight_get_alerts", { offset: i });
  const refs = [];
  let since;
  let pages = 0;
  do {
    const r = await s.call("bitscore_evidence_ledger", since ? { since_ref: since } : {});
    assert.ok(r.text.length <= MAX_PAGE_CHARS);
    refs.push(...r.data.entries.map((e) => e.ref));
    since = r.data.next_since_ref;
    pages += 1;
  } while (since);
  assert.ok(pages >= 2);
  assert.deepEqual(refs, Array.from({ length: 180 }, (_, i) => `E${i + 1}`));
});

test("every data tool result carries _evidence; structured tools repeat it as structuredContent", async () => {
  const s = makeServer({ handler: routes({ [`${R}/v2/alerts`]: fixture("alerts"), [`${R}/v1/remediations/summaries`]: fixture("remediations-summaries") }) });
  const plain = await s.call("bitsight_get_alerts");
  assert.match(plain.data._evidence.ref, /^E\d+$/);
  assert.equal(plain.structured, undefined);
  const structured = await s.call("bitsight_get_remediation_progress");
  assert.match(structured.data._evidence.ref, /^E\d+$/);
  assert.deepEqual(structured.structured, structured.data);
});

// ---- Cancellation and concurrency -------------------------------------------------------------------------------------------

test("a cancelled call aborts its upstream request and returns nothing", async () => {
  let aborted = false;
  const hang = (url, init) =>
    new Promise((_, reject) => {
      init.signal.addEventListener("abort", () => {
        aborted = true;
        reject(Object.assign(new Error("aborted"), { name: "AbortError" }));
      });
    });
  const s = makeServer({ handler: hang });
  const controller = new AbortController();
  const pending = s.call("bitsight_get_alerts", {}, controller.signal);
  await new Promise((r) => setImmediate(r));
  controller.abort();
  assert.equal(await pending, null);
  assert.equal(aborted, true);
  assert.equal(s.fetch.calls.length, 1, "a cancelled request is not retried");
  const [entry] = await ledgerOf(s);
  assert.deepEqual([entry.ok, entry.gaps], [false, ["cancelled by the client"]]);
});

test("notifications/cancelled stops the matching request; no response is written for it", async () => {
  const hang = (url, init) =>
    new Promise((_, reject) => init.signal.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" }))));
  const s = makeServer({ handler: hang });
  const running = s.server.handleLine(JSON.stringify({ jsonrpc: "2.0", id: 7, method: "tools/call", params: { name: "bitsight_get_alerts", arguments: {} } }));
  await new Promise((r) => setImmediate(r));
  await s.server.handleLine(JSON.stringify({ jsonrpc: "2.0", method: "notifications/cancelled", params: { requestId: "7" } }));
  await new Promise((r) => setImmediate(r));
  assert.equal(s.server.pendingCount(), 1, 'the string id "7" is not request 7');
  await s.server.handleLine(JSON.stringify({ jsonrpc: "2.0", method: "notifications/cancelled", params: { requestId: 7, reason: "user" } }));
  await running;
  assert.deepEqual(s.written, []);
  await s.server.handleLine(JSON.stringify({ jsonrpc: "2.0", method: "notifications/cancelled", params: { requestId: 99 } }));
  assert.deepEqual(s.written, [], "cancelling an unknown request is ignored");
});

test("at most four requests are in flight to Bitsight at once", async () => {
  let active = 0;
  let peak = 0;
  const slow = async () => {
    active += 1;
    peak = Math.max(peak, active);
    await new Promise((r) => setTimeout(r, 8));
    active -= 1;
    return response(200, fixture("alerts"));
  };
  const s = makeServer({ handler: slow });
  const results = await Promise.all(Array.from({ length: 14 }, (_, i) => s.call("bitsight_get_alerts", { offset: i })));
  assert.ok(results.every((r) => r.isError === false));
  assert.equal(peak, 4);
});

test("a handler-level argument refusal leaves no ledger entry; descriptions quote the real page sizes", async () => {
  const s = makeServer({ handler: () => response(200, page([])) });
  assert.equal((await s.call("bitsight_get_remediation_plan", { company_guid: G, risk_vector: "open_ports" })).isError, true);
  assert.equal((await s.call("bitsight_get_attribution_reasons", { company_guid: G })).isError, true);
  assert.equal(s.server.ctx.ledger.size(), 0);
  assert.equal(s.fetch.calls.length, 0);

  const { PORTFOLIO_CHUNK, ALERTS_CHUNK } = require("../lib/tools/portfolio");
  const describe = (name) => s.server.listed.find((t) => t.name === name).description;
  assert.ok(describe("bitsight_get_portfolio").includes(`${PORTFOLIO_CHUNK} a call`));
  assert.ok(describe("bitsight_get_alerts").includes(`${ALERTS_CHUNK} a call`));
});

// ---- Findings on one asset; expired certificates; credential paging (verified live 20 December 2026) ----

test("findings can be filtered to one asset, server-side, and an empty answer says what it does not prove", async () => {
  const s = makeServer({
    handler: routes({
      [`${R}/v1/companies/${G}/findings`]: (url) =>
        url.searchParams.get("assets.asset") === "app.example.com" ? fixture("findings-one-asset") : page([]),
    }),
  });
  const r = await s.call("bitsight_get_findings", { company_guid: G, asset: " APP.Example.com. ", risk_vector: "ssl_configurations" });
  const q = s.fetch.calls[0].url.searchParams;
  assert.equal(q.get("assets.asset"), "app.example.com", "lower-cased and trimmed: Bitsight's match is exact and case-sensitive");
  assert.equal(q.get("risk_vector"), "ssl_configurations");
  assert.equal(q.get("expand"), "attributed_companies");
  assert.equal(q.has("asset"), false, "the plain name `asset` is ignored by Bitsight and must not be what is sent");
  assert.equal(r.data.asset, "app.example.com");
  assert.equal(r.data.count, 3);
  assert.equal(r.data.note, undefined);
  for (const f of r.data.results) {
    assert.deepEqual(f.assets.map((a) => a.asset), ["app.example.com"]);
    assert.deepEqual(Object.keys(f.assets[0]), ["asset", "importance", "is_ip", "country_code"]);
    // The companies are written once per page, in a set the row points at.
    assert.equal(f.attributed_companies, undefined);
    assert.equal(f.attributed_set, "A1");
  }
  assert.deepEqual(r.data.attributed_company_sets, { A1: { total: 2, companies: [{ guid: "5a3b1e00-0000-4000-8000-000000000038", name: "Example Co Testing - SP" }, { guid: G, name: "Example Co, Inc." }] } });

  // An asset Bitsight has nothing on answers 200 with count 0, exactly like a typo.
  const none = await s.call("bitsight_get_findings", { company_guid: G, asset: "203.0.113.77" });
  assert.equal(none.data.count, 0);
  assert.deepEqual(none.data.results, []);
  assert.match(none.data.note, /No findings on 203\.0\.113\.77 in Bitsight's data/);
  assert.match(none.data.note, /not proof the asset is clean/);
  assert.match(none.data.note, /does not show the asset is attributed/);
  // Without the filter an empty page carries no such note.
  assert.equal((await s.call("bitsight_get_findings", { company_guid: G })).data.note, undefined);

  const before = s.fetch.calls.length;
  for (const bad of ["a.example.com,b.example.com", "*.example.com", "https://app.example.com", "app.example.com/login", "app.example.com:443", "198.51.100.0/24", "a b", "..", "x".repeat(254), 5]) {
    const refused = await s.call("bitsight_get_findings", { company_guid: G, asset: bad });
    assert.equal(refused.isError, true, JSON.stringify(bad));
    assert.match(refused.text, /^Error: asset (must be (one hostname or IP address|at most 253 characters|a string)|is not a valid IP address|looks like an IP address)/);
  }
  assert.equal(s.fetch.calls.length, before, "a refused asset never reaches Bitsight");
  for (const good of ["192.0.2.10", "2001:db8::1", "_dmarc.example.com", "xn--bcher-kva.example"]) {
    assert.equal((await s.call("bitsight_get_findings", { company_guid: G, asset: good })).isError, false, good);
  }
});

test("a compact finding keeps up to five assets and up to twelve attributed companies", () => {
  const { compactFinding } = require("../lib/compact");
  const f = compactFinding({
    risk_vector: "open_ports",
    assets: Array.from({ length: 9 }, (_, i) => ({ asset: `h${i}.example.com`, category: "high", is_ip: false, country_code: "IN", importance: 0.1, identifier: null })),
    attributed_companies: Array.from({ length: 20 }, (_, i) => ({ guid: `g-${i}`, name: `Company ${i}` })),
    details: {},
  });
  assert.equal(f.assets.length, 5);
  assert.equal(f.assets_total, 9);
  assert.deepEqual(f.assets[0], { asset: "h0.example.com", importance: "high", is_ip: false, country_code: "IN" });
  assert.equal(f.attributed_companies.length, 12);
  assert.deepEqual(f.attributed_companies[11], { guid: "g-11", name: "Company 11" });
  // Without the expansion there is no key at all, so "absent" is never read as "none".
  assert.equal(Object.hasOwn(compactFinding({ assets: [], details: {} }), "attributed_companies"), false);
});

test("expired_only lists expired certificates, the most recently expired first", async () => {
  const dates = ["2026-12-19", "2026-12-19", "2026-12-08", "2026-11-05", "2025-01-01"];
  const s = makeServer({
    handler: routes({
      [`${R}/v1/companies/${G}/findings`]: () => page(dates.map((d, i) => ({ evidence_key: String(i), earliest_cert_expiration_date: d, last_seen: "2026-12-14", details: {} })), { count: 865, next: "next" }),
    }),
  });
  const r = await s.call("bitsight_get_certificates", { company_guid: G, expired_only: true });
  const q = s.fetch.calls[0].url.searchParams;
  assert.equal(q.get("sort"), "-earliest_cert_expiration_date");
  assert.equal(q.get("earliest_cert_expiration_date_lte"), "2026-12-19", "before today: today's date is excluded");
  assert.equal(q.has("earliest_cert_expiration_date_gte"), false);
  assert.equal(q.get("last_seen_gte"), "2026-11-20", "still limited to certificates seen recently");
  assert.deepEqual(r.data.window, { expires_from: null, expires_to: "2026-12-19", seen_since: "2026-11-20" });
  assert.equal(r.data.order, "latest expiry first");
  assert.deepEqual(r.data.certificates.map((c) => c.days_to_expiry), [-1, -1, -12, -45, -718]);
  assert.ok(r.data.certificates.every((c) => c.expired === true));
  assert.deepEqual([r.data.count, r.data.next_offset, r.data.complete], [865, 5, false]);

  // include_expired alongside changes nothing; expiring_within_days is a contradiction.
  await s.call("bitsight_get_certificates", { company_guid: G, expired_only: true, include_expired: true, offset: 5 });
  const q2 = s.fetch.calls[1].url.searchParams;
  assert.deepEqual([q2.get("sort"), q2.get("earliest_cert_expiration_date_lte"), q2.get("offset")], ["-earliest_cert_expiration_date", "2026-12-19", "5"]);
  const clash = await s.call("bitsight_get_certificates", { company_guid: G, expired_only: true, expiring_within_days: 0 });
  assert.equal(clash.isError, true);
  assert.match(clash.text, /expired_only cannot be combined with expiring_within_days/);
  assert.equal(s.fetch.calls.length, 2);
});

test("expiring_within_days: 0 means expiring today, and the other windows are what they say", async () => {
  const s = makeServer({ handler: routes({ [`${R}/v1/companies/${G}/findings`]: page([]) }) });
  const window = async (args) => {
    const r = await s.call("bitsight_get_certificates", { company_guid: G, ...args });
    const q = s.fetch.calls.at(-1).url.searchParams;
    return [q.get("earliest_cert_expiration_date_gte"), q.get("earliest_cert_expiration_date_lte"), q.get("sort"), r.data.order];
  };
  const asc = "earliest_cert_expiration_date";
  assert.deepEqual(await window({ expiring_within_days: 0 }), ["2026-12-20", "2026-12-20", asc, "soonest expiry first"]);
  assert.deepEqual(await window({}), ["2026-12-20", null, asc, "soonest expiry first"]);
  assert.deepEqual(await window({ expiring_within_days: 7 }), ["2026-12-20", "2026-12-27", asc, "soonest expiry first"]);
  // include_expired drops the lower bound; with 0 that is "everything up to and including today".
  assert.deepEqual(await window({ include_expired: true }), [null, null, asc, "soonest expiry first"]);
  assert.deepEqual(await window({ include_expired: true, expiring_within_days: 0 }), [null, "2026-12-20", asc, "soonest expiry first"]);
  // expired_only: false is the same as leaving it out (and the same request, so it is served from the cache).
  const same = await s.call("bitsight_get_certificates", { company_guid: G, expired_only: false, expiring_within_days: 0 });
  assert.deepEqual(same.data.window, { expires_from: "2026-12-20", expires_to: "2026-12-20", seen_since: "2026-11-20" });
  assert.match((await s.call("bitsight_get_certificates", { company_guid: G, expiring_within_days: -1 })).text, /expiring_within_days must be at least 0/);
});

test("the credential company list: 200 a page by default, limit at most 100, most records first, stable", async () => {
  // 250 companies; records fall with the index, except that every pair shares a total.
  const rows = Array.from({ length: 250 }, (_, i) => ({
    company_guid: `c-${String(i).padStart(3, "0")}`, company_name: `Company ${i}`, leak_guid: "l-1", record_count: 1000 - Math.floor(i / 2), date_added: "2020-01-01",
  }));
  const s = makeServer({ handler: routes({ [`${R}/v1/exposed-credentials/affected-companies`]: paged(rows) }) });
  const first = await s.call("bitsight_get_exposed_credentials");
  // `complete` is about THIS result (a page is left to follow); `rows_read_complete` is about the server's read.
  assert.deepEqual([first.data.companies_total, first.data.returned, first.data.next_offset, first.data.complete, first.data.rows_read_complete], [250, 200, 200, false, true]);
  assert.equal(s.fetch.calls.filter((c) => c.url.pathname.endsWith("/affected-companies")).every((c) => c.url.searchParams.get("limit") === "100"), true, "Bitsight's own page size here is capped at 100");
  const second = await s.call("bitsight_get_exposed_credentials", { offset: 200 });
  assert.deepEqual([second.data.returned, second.data.next_offset], [50, null]);
  const order = [...first.data.companies, ...second.data.companies];
  assert.deepEqual(order.map((c) => c.company_guid), rows.map((r) => r.company_guid), "records descending; equal totals keep Bitsight's order");
  assert.ok(order.every((c, i) => i === 0 || order[i - 1].records >= c.records));

  const narrow = await s.call("bitsight_get_exposed_credentials", { limit: 100 });
  assert.deepEqual([narrow.data.returned, narrow.data.next_offset], [100, 100]);
  const over = await s.call("bitsight_get_exposed_credentials", { limit: 101 });
  assert.deepEqual([over.isError, over.data.limit_requested, over.data.limit_applied, over.data.returned], [false, 101, 100, 100]);
});

test("the own organisation is listed among a threat's companies like any other", async () => {
  const own = { company_guid: G, company_name: "Example Co, Inc.", exposure_detection: "EXPOSED", tier_name: "Tier 1", evidence_tags: [] };
  const vendor = { company_guid: "5a3b1e00-0000-4000-8000-000000000004", company_name: "A vendor", exposure_detection: "EXPOSED", evidence_tags: [] };
  const s = makeServer({
    handler: routes({ [`${R}/v2/threats/${G}/companies`]: { ...page([vendor, own]), summaries: { exposed_count: 2, mitigated_count: 0, total_count: 2 } } }),
  });
  const r = await s.call("bitsight_get_threat_companies", { threat_guid: G });
  assert.deepEqual(r.data.results.map((c) => c.company_guid), [vendor.company_guid, G], "the server does not remove it: the caller must");
  assert.equal(r.data.summaries.exposed_count, 2);
});
