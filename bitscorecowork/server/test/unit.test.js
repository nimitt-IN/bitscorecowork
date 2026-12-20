"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");

const v = require("../lib/vectors");
const c = require("../lib/compact");
const h = require("../lib/http");
const { pathSegment, checkedId, isIsoDate } = require("../lib/validate");
const { certificateRow, dnPart } = require("../lib/tools/company");
const { compactBreachEvent, compactThreat } = require("../lib/tools/threats");
const { shapeStatistics, statisticsDelta } = require("../lib/tools/portfolio");
const { summariseCvmPlan } = require("../lib/tools/remediation");
const { cleanToken, createAuth } = require("../lib/auth");
const { createLedger } = require("../lib/ledger");
const { fixture } = require("./helpers");

test("severityCategoryFilter maps a floor to Bitsight's category list", () => {
  assert.equal(v.severityCategoryFilter("severe"), "severe");
  assert.equal(v.severityCategoryFilter("material"), "severe,material");
  assert.equal(v.severityCategoryFilter(" Moderate "), "severe,material,moderate");
  assert.equal(v.severityCategoryFilter("minor"), undefined, "minor and above is everything: no filter");
  assert.equal(v.severityCategoryFilter(undefined), undefined);
  assert.equal(v.severityCategoryFilter(""), undefined);
  assert.throws(() => v.severityCategoryFilter("critical"), /must be one of severe, material, moderate, minor/);
  assert.equal(v.severityCategoryFilter.length, 1, "the legacy numeric severity_gte argument is gone");
});

test("riskVectorWireCandidates sends the stable wire slug", () => {
  assert.deepEqual(v.riskVectorWireCandidates(undefined), [undefined]);
  assert.deepEqual(v.riskVectorWireCandidates("critical_vulnerability_management"), ["patching_cadence"]);
  assert.deepEqual(v.riskVectorWireCandidates("patching_cadence"), ["patching_cadence"]);
  assert.deepEqual(v.riskVectorWireCandidates("CVM"), ["patching_cadence"]);
  assert.deepEqual(v.riskVectorWireCandidates("web_application_security"), ["web_appsec"]);
  assert.deepEqual(v.riskVectorWireCandidates("headers"), ["application_security"]);
  assert.deepEqual(v.riskVectorWireCandidates(" Open_Ports "), ["open_ports"]);
  assert.throws(() => v.riskVectorWireCandidates("mobile_application_security"), /retired by Bitsight on 16 August 2026/);
});

test("canonicalRiskVector accepts the 21 known vectors and refuses the rest with the list", () => {
  assert.equal(v.KNOWN_RISK_VECTORS.length, 21);
  assert.equal(new Set(v.KNOWN_RISK_VECTORS).size, 21);
  for (const slug of v.KNOWN_RISK_VECTORS) assert.equal(v.canonicalRiskVector(slug), slug);
  assert.equal(v.canonicalRiskVector("patching_cadence"), "critical_vulnerability_management");
  assert.equal(v.canonicalRiskVector("security_headers"), "application_security");
  assert.equal(v.wireRiskVector("critical_vulnerability_management"), "patching_cadence");
  assert.equal(v.wireRiskVector("open_ports"), "open_ports");
  assert.throws(() => v.canonicalRiskVector("not_a_real_vector"), (err) => {
    assert.match(err.message, /is not a Bitsight risk vector/);
    assert.match(err.message, /open_ports/);
    assert.match(err.message, /critical_vulnerability_management/);
    assert.doesNotMatch(err.message, /patching_cadence/);
    return true;
  });
  assert.throws(() => v.canonicalRiskVector("mas"), /retired/);
  assert.throws(() => v.canonicalRiskVector("__proto__"), /is not a Bitsight risk vector/);
});

test("rrpVector allows the seven plan vectors only", () => {
  assert.equal(v.rrpVector("dmarc"), "dmarc");
  assert.equal(v.rrpVector("patching_cadence"), "critical_vulnerability_management");
  assert.equal(v.rrpVector("cvm"), "critical_vulnerability_management");
  assert.equal(v.RRP_VECTORS.critical_vulnerability_management, "patching_cadence");
  assert.equal(Object.keys(v.RRP_VECTORS).length, 7);
  assert.throws(() => v.rrpVector("open_ports"), /remediation plans only for/);
  assert.throws(() => v.rrpVector("constructor"), /remediation plans only for/);
  assert.throws(() => v.rrpVector(undefined), /remediation plans only for/);
});

test("normalizeRiskVectorSlugs rewrites the legacy slug and marks informational vectors", () => {
  const obj = {
    rating_details: {
      patching_cadence: { name: "Critical Vulnerability Management", grade: "F", beta: false },
      application_security: { name: "Web Application Headers", grade: "N/A", beta: true },
      dnssec: { name: "DNSSEC", grade: "A", beta: true },
      open_ports: { name: "Open Ports", grade: "C", beta: false },
    },
    findings_risk_vector_counts: [
      { risk_vector: { slug: "patching_cadence" }, count: 188 },
      { risk_vector: { slug: "application_security" }, count: 452 },
    ],
    results: [
      { risk_vector: "patching_cadence", risk_vector_label: "Patching Cadence" },
      { risk_vector: "application_security" },
      { risk_vector: "open_ports" },
    ],
  };
  v.normalizeRiskVectorSlugs(obj);
  assert.ok(!("patching_cadence" in obj.rating_details));
  assert.equal(obj.rating_details.critical_vulnerability_management.legacy_slug, "patching_cadence");
  assert.equal(obj.rating_details.application_security.informational, true);
  assert.match(obj.rating_details.application_security.note, /Web Application Headers/);
  assert.equal(obj.rating_details.dnssec.informational, true);
  assert.match(obj.rating_details.dnssec.note, /Beta vector/);
  assert.equal(obj.rating_details.open_ports.informational, undefined);
  assert.deepEqual(obj.findings_risk_vector_counts[0].risk_vector, { slug: "critical_vulnerability_management", legacy_slug: "patching_cadence" });
  assert.equal(obj.findings_risk_vector_counts[1].risk_vector.informational, true);
  assert.equal(obj.results[0].risk_vector, "critical_vulnerability_management");
  assert.equal(obj.results[0].risk_vector_label, "Critical Vulnerability Management");
  assert.equal(obj.results[0].legacy_risk_vector, "patching_cadence");
  assert.equal(obj.results[1].informational_vector, true);
  assert.equal(v.normalizeRiskVectorSlugs(null), null);
});

test("normalizeInsights maps internal ids to slugs, adds delta and sorts newest first", () => {
  const out = v.normalizeInsights([
    { date: "2026-01-01", start_score: 700, end_score: 690, reasons: [{ risk_vector: "pc" }, { risk_vector: "torrent" }, { risk_vector: "event", risk_vector_name: null }] },
    { date: "2026-03-01", start_score: 690, end_score: 720, reasons: [{ risk_vector: "http_headers" }, { risk_vector: "something_new" }] },
  ]);
  assert.equal(out[0].date, "2026-03-01");
  assert.equal(out[0].delta, 30);
  assert.equal(out[0].reasons[0].risk_vector_slug, "application_security");
  assert.equal(out[0].reasons[0].informational_vector, true);
  assert.equal(out[0].reasons[1].risk_vector_slug, "something_new", "an unknown id passes through");
  assert.equal(out[1].delta, -10);
  assert.equal(out[1].reasons[0].risk_vector_slug, "critical_vulnerability_management");
  assert.equal(out[1].reasons[0].risk_vector_name, "Critical Vulnerability Management");
  assert.equal(out[1].reasons[1].risk_vector_slug, "file_sharing");
  assert.equal(out[1].reasons[2].risk_vector_name, "Public disclosure event");
  assert.equal(v.normalizeInsights("nope"), "nope");
});

test("threatNameMatches treats q as a whole identifier", () => {
  assert.equal(v.threatNameMatches("CVE-2024-3400", "CVE-2024-3400"), true);
  assert.equal(v.threatNameMatches("CVE-2024-34000", "CVE-2024-3400"), false);
  assert.equal(v.threatNameMatches("CVE-2024-34009", "CVE-2024-3400"), false);
  assert.equal(v.threatNameMatches("POODLE (CVE-2014-3566)", "CVE-2014-3566"), true);
  assert.equal(v.threatNameMatches("POODLE (CVE-2014-3566)", "cve-2014-3566"), true);
  assert.equal(v.threatNameMatches("XCVE-2014-3566", "CVE-2014-3566"), false);
  assert.equal(v.threatNameMatches("Log4Shell", "Log4"), false);
  assert.equal(v.threatNameMatches("a.b", "a+b"), false, "regex characters in q are literal");
  assert.equal(v.threatNameMatches("C++ (x)", "C++"), true);
  assert.equal(v.threatNameMatches("CVE-1", " "), false);
  assert.equal(v.threatNameMatches(null, "x"), false);
});

test("parseGradeStep and summariseGradeSteps", () => {
  assert.deepEqual(v.parseGradeStep("D (Fix to obtain B)"), { from: "D", to: "B", maintain: false });
  assert.deepEqual(v.parseGradeStep("A (Maintain to keep A)"), { from: "A", to: "A", maintain: true });
  assert.deepEqual(v.parseGradeStep("nonsense"), { from: null, to: null, maintain: false });
  assert.deepEqual(v.parseGradeStep(undefined), { from: null, to: null, maintain: false });
  const steps = v.summariseGradeSteps([
    { order: 1, grade_improvement: "F (Fix to obtain D)" },
    { order: 2, grade_improvement: "F (Fix to obtain D)" },
    { order: 3, grade_improvement: "D (Fix to obtain C)" },
    { order: 4, grade_improvement: "A (Maintain to keep A)" },
  ]);
  assert.equal(steps.length, 3);
  assert.deepEqual(
    steps.map((s) => [s.from_grade, s.to_grade, s.kind, s.items, s.first_order, s.last_order, s.cumulative_fixes]),
    [["F", "D", "fix", 2, 1, 2, 2], ["D", "C", "fix", 1, 3, 3, 3], ["A", "A", "maintain", 1, 4, 4, null]]
  );
  assert.deepEqual(v.summariseGradeSteps([]), []);
});

test("summariseCvmPlan pages findings and rounds projections", () => {
  const plan = summariseCvmPlan(
    {
      date: "2026-12-01",
      plan: [{ findings_subset: { scenario_id: "s1" }, findings_count: 3, grade: [{ days: 30, letter: "C", score: 671.6, percentile: 44.44 }] }],
      results: [{ a: 1, bucket: "x", rolledup_observation_id: "y" }, { a: 2 }, { a: 3 }],
    },
    2,
    0
  );
  assert.equal(plan.shape, "scenarios");
  assert.deepEqual(plan.scenarios[0].projection[0], { days: 30, grade: "C", score: 672, percentile: 44.4 });
  assert.deepEqual(plan.findings, [{ a: 1 }, { a: 2 }]);
  assert.equal(plan.next_offset, 2);
});

test("stripHtml removes tags, fragments and stray brackets", () => {
  assert.equal(c.stripHtml("<p>An <b>old</b> breach.</p>"), "An old breach.");
  assert.equal(c.stripHtml("<scr<script>ipt>alert(1)</scr</script>ipt>"), "alert(1)");
  assert.equal(c.stripHtml("a <b"), "a b");
  assert.equal(c.stripHtml("  x \n\n y "), "x y");
  assert.equal(c.stripHtml(5), 5);
});

test("trimDeep cuts long strings, long arrays and deep nesting", () => {
  assert.equal(c.trimDeep("x".repeat(250)).length, 201);
  assert.ok(c.trimDeep("x".repeat(250)).endsWith("…"));
  assert.deepEqual(c.trimDeep([1, 2, 3, 4, 5, 6]), [1, 2, 3, 4, "(+2 more)"]);
  assert.deepEqual(c.trimDeep({ a: { b: { c: { d: { e: 1 } } } } }), { a: { b: { c: { d: "(nested detail omitted)" } } } });
  assert.equal(c.trimDeep(null), null);
  assert.equal(c.trimDeep(7), 7);
});

test("fitPage drops rows from the end until the page fits", () => {
  const rows = Array.from({ length: 40 }, (_, i) => ({ i, pad: "x".repeat(5000) }));
  const { body, kept } = c.fitPage(rows, (page) => ({ results: page }));
  assert.ok(kept < 40 && kept >= 1);
  assert.equal(body.results.length, kept);
  assert.ok(JSON.stringify(body).length <= c.PAGE_BUDGET_CHARS);
  assert.equal(body.results[0].i, 0, "rows are kept from the start, so paging can resume");

  const small = c.fitPage([{ a: 1 }], (page) => ({ results: page }));
  assert.equal(small.kept, 1);
  const one = c.fitPage([{ pad: "x".repeat(200_000) }], (page) => ({ results: page }));
  assert.equal(one.kept, 1, "a single oversize row is still returned; the last-resort guard handles it");
  assert.equal(c.fitPage([], (page) => ({ results: page })).kept, 0);
});

test("pageState: one rule for where a page leaves the caller", () => {
  const st = (o, r, n) => {
    const s = c.pageState(o, r, n);
    return [s.next_offset, s.complete, s.gap === null ? null : "gap"];
  };
  assert.deepEqual(st(0, 30, 100), [30, false, null]);
  assert.deepEqual(st(undefined, 30, 100), [30, false, null]);
  assert.deepEqual(st(70, 30, 100), [null, true, null]);
  assert.deepEqual(st(30, 30, 61), [60, false, null]);
  assert.deepEqual(st(0, 0, 0), [null, true, null], "a genuinely empty collection is complete");
  assert.deepEqual(st(5000, 0, 30), [null, true, null], "an offset past the end is the end");
  // No rows although the count says there are more: a gap, not the end, and nothing to follow.
  assert.deepEqual(st(0, 0, 500), [null, false, "gap"]);
  assert.deepEqual(st(100, 0, 500), [null, false, "gap"]);
  // No usable count: never complete.
  for (const n of [undefined, null, "5000", NaN, Infinity]) assert.deepEqual(st(0, 30, n), [null, false, "gap"], String(n));
  const gaps = [];
  assert.deepEqual(c.pageEnd({ gap: (g) => gaps.push(g) }, 0, 0, 500), { next_offset: null, complete: false });
  assert.match(gaps[0], /reported 500 rows but returned none at offset 0/);
});

test("guardResult truncates explicitly instead of emitting an oversize result", () => {
  const small = { a: 1 };
  assert.equal(c.guardResult(small), small);

  const big = { count: 500, results: Array.from({ length: 500 }, (_, i) => ({ i, pad: "y".repeat(400) })), _evidence: { ref: "E1" } };
  const cut = c.guardResult(big);
  assert.ok(JSON.stringify(cut).length <= c.MAX_PAGE_CHARS);
  assert.equal(cut.truncated, true);
  assert.equal(cut.truncated_field, "results");
  assert.equal(cut.truncated_kept + cut.truncated_dropped, 500);
  assert.equal(cut.results.length, cut.truncated_kept);
  assert.match(cut.truncation_guidance, /PARTIAL/);
  assert.deepEqual(cut._evidence, { ref: "E1" });

  const blob = c.guardResult({ text: "z".repeat(300_000), _evidence: { ref: "E2" } });
  assert.equal(blob.truncated, true);
  assert.ok(JSON.stringify(blob).length <= c.MAX_PAGE_CHARS);

  const wide = Object.fromEntries(Array.from({ length: 3000 }, (_, i) => [`k${i}`, "v".repeat(100)]));
  const keysOnly = c.guardResult({ ...wide, _evidence: { ref: "E3" } });
  assert.equal(keysOnly.truncated, true);
  assert.ok(JSON.stringify(keysOnly).length <= c.MAX_PAGE_CHARS);
  assert.deepEqual(keysOnly._evidence, { ref: "E3" });
});

test("monthlySample, ratingChange and ratingBand", () => {
  const day = (n) => new Date(Date.parse("2026-12-17T00:00:00Z") - n * 86_400_000).toISOString().slice(0, 10);
  const rows = Array.from({ length: 400 }, (_, i) => ({ rating_date: day(i), rating: 700 - Math.floor(i / 10) }));
  const monthly = c.monthlySample(rows);
  assert.equal(monthly[0].rating_date, "2026-12-17");
  assert.equal(monthly[1].rating_date, "2026-11-30");
  assert.ok(monthly.length >= 13 && monthly.length <= 15);
  assert.equal(new Set(monthly.map((r) => r.rating_date.slice(0, 7))).size, monthly.length);

  assert.deepEqual(c.ratingChange(rows, 30), { days: 30, actual_days: 30, from_date: day(30), from_rating: 697, change: 3 });
  // The order the series arrives in does not matter.
  assert.deepEqual(c.ratingChange(rows.slice().reverse(), 30), c.ratingChange(rows, 30));
  assert.equal(c.ratingChange(rows, 365).change, 700 - (700 - 36));
  assert.equal(c.ratingChange(rows.slice(0, 20), 30), null, "a short history is not 'no change'");
  assert.equal(c.ratingChange([], 30), null);
  // A gap in the series: the nearest earlier point is 77 days back, so there is no honest
  // "30-day change". What was found is reported, the change is not.
  const gappy = [{ rating_date: "2026-12-17", rating: 500 }, { rating_date: "2026-10-01", rating: 450 }];
  const g30 = c.ratingChange(gappy, 30);
  assert.deepEqual([g30.days, g30.actual_days, g30.from_date, g30.from_rating, g30.change], [30, 77, "2026-10-01", 450, null]);
  assert.match(g30.note, /nearest earlier one is 77 days back/);
  // Inside the tolerance (7 days for 30, 14 for 90, 30 for 365) the change is given, with the real span.
  const near = [{ rating_date: "2026-12-17", rating: 500 }, { rating_date: "2026-11-12", rating: 470 }];
  assert.deepEqual(c.ratingChange(near, 30), { days: 30, actual_days: 35, from_date: "2026-11-12", from_rating: 470, change: 30 });
  assert.equal(c.ratingChange([{ rating_date: "2026-12-17", rating: 500 }, { rating_date: "2026-09-04", rating: 470 }], 90).change, 30, "104 days is within 14 of 90");
  assert.equal(c.ratingChange([{ rating_date: "2026-12-17", rating: 500 }, { rating_date: "2026-09-01", rating: 470 }], 90).change, null);

  assert.equal(c.ratingBand(740), "Advanced");
  assert.equal(c.ratingBand(730), "Intermediate");
  assert.equal(c.ratingBand(640), "Intermediate");
  assert.equal(c.ratingBand(630), "Basic");
  assert.equal(c.ratingBand(null), null);
});

test("compactFinding hoists remediation text once and drops raw noise", () => {
  const page = fixture("findings-certificates").results;
  const guide = {};
  const rows = page.map((f) => c.compactFinding(f, guide));
  assert.equal(rows.length, 3);
  assert.ok(JSON.stringify(rows).length < JSON.stringify(page).length / 2);
  for (const r of rows) {
    assert.equal(r.risk_vector, "ssl_certificates");
    assert.ok(!JSON.stringify(r).includes("certchain"));
    assert.ok(!JSON.stringify(r).includes("searchable_details"));
    assert.ok(Array.isArray(r.details.remediation_messages));
    for (const m of r.details.remediation_messages) assert.ok(Object.hasOwn(guide, m));
  }
});

test("compactAsset and compactAssetFor", () => {
  const assets = fixture("assets").results;
  const row = c.compactAsset(assets[0]);
  assert.equal(row.asset, assets[0].asset);
  assert.ok(row.products.length <= 8);
  assert.deepEqual(Object.keys(row.products[0]), ["product", "vendor", "version", "support"]);
  assert.equal(typeof row.threats_count, "number");

  const a = { asset: "x", products: [{ product: "a", support: "unknown" }, { product: "b", support: "obsolete-version" }] };
  const filtered = c.compactAssetFor(["obsolete-version"])(a);
  assert.equal(filtered.products[0].product, "b", "the matching product comes first");
  assert.equal(filtered.products_matching_filter, 1);
  assert.deepEqual(c.compactAssetFor(null)(a), c.compactAsset(a));
  // A null among the products is skipped and counted, not fatal.
  const stats = { skipped: 0 };
  assert.equal(c.compactAssetFor(null, stats)({ asset: "y", products: [null, { product: "p" }, "x"] }).products.length, 1);
  assert.equal(stats.skipped, 2);
});

test("certificateRow reads the leaf certificate", () => {
  assert.equal(dnPart("C=US,O=Example Org\\, Inc.,CN=*.example.com", "CN"), "*.example.com");
  assert.equal(dnPart("C=US,O=Example Org\\, Inc.,CN=*.example.com", "O"), "Example Org, Inc.");
  assert.equal(dnPart("CN=only.example", "CN"), "only.example");
  assert.equal(dnPart("OU=x", "CN"), null);
  assert.equal(dnPart(undefined, "CN"), null);

  const f = fixture("certificates").results[0];
  const row = certificateRow(f, "2026-12-20");
  assert.equal(row.expires, f.earliest_cert_expiration_date);
  assert.equal(row.days_to_expiry, Math.round((Date.parse(f.earliest_cert_expiration_date) - Date.parse("2026-12-20")) / 86_400_000));
  assert.equal(row.expired, row.days_to_expiry < 0);
  assert.match(row.subject, /example\.com$/);
  assert.equal(row.issuer, "Example TLS CA 1");
  assert.equal(row.serial, f.evidence_key);
  assert.equal(row.finding_grade, f.details.grade);
  assert.ok(row.hostnames.length >= 1 && row.hostnames.length <= 6);

  const bare = certificateRow({ earliest_cert_expiration_date: "2026-12-10", details: {} }, "2026-12-20");
  assert.equal(bare.days_to_expiry, -10);
  assert.equal(bare.expired, true);
  assert.equal(bare.subject, null);
  const none = certificateRow({}, "2026-12-20");
  assert.equal(none.days_to_expiry, null);
  assert.equal(none.expired, null);
});

test("compactBreachEvent marks only source-verified events as verified", () => {
  const events = fixture("breach-events").results.map((e) => compactBreachEvent(e));
  const leak = events.find((e) => e.source === "Ransomware Leak Site");
  const disclosed = events.filter((e) => e.source === "Public Disclosure");
  assert.equal(leak.verified, false);
  assert.match(leak.note, /Unverified/);
  assert.ok(disclosed.length >= 5 && disclosed.every((e) => e.verified === true && e.note === undefined));
  assert.match(events[0].date, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(compactBreachEvent({ source: "Public Disclosure" }).verified, false, "verified needs source_verified === true");
  assert.equal(compactBreachEvent({ content: "x".repeat(900) }).summary.length, 401);
});

test("compactThreat keeps scores and attribute names only", () => {
  const t = compactThreat(fixture("threats").results[0]);
  assert.equal(t.category, "vulnerability_group");
  assert.equal(t.severity, "Severe");
  assert.equal(typeof t.epss_score, "number");
  assert.ok(t.cti_attributes.every((a) => typeof a === "string"));
});

test("shapeStatistics and statisticsDelta", () => {
  const now = shapeStatistics(fixture("portfolio-statistics"));
  const then = shapeStatistics(fixture("portfolio-statistics-then"));
  assert.equal(now.ratings.mean, 640);
  assert.deepEqual(now.ratings.companies_by_band, { advanced: 8, intermediate: 12, basic: 10 });
  const slugs = now.risk_vector_averages.map((r) => r.risk_vector);
  assert.ok(slugs.includes("critical_vulnerability_management"));
  assert.ok(!slugs.includes("patching_cadence"));
  assert.equal(now.risk_vector_averages.find((r) => r.risk_vector === "application_security").informational, true);
  const delta = statisticsDelta(then, now);
  assert.equal(delta.mean_rating, now.ratings.mean - then.ratings.mean);
  const botnet = delta.risk_vector_grade_changes.find((r) => r.risk_vector === "botnet_infections");
  assert.deepEqual(botnet, { risk_vector: "botnet_infections", then_grade: "B", now_grade: "A", grade_steps: 1 });
  assert.deepEqual(shapeStatistics({}), { ratings: null, risk_vector_averages: [] });
});

test("retryAfterMs reads seconds and HTTP dates", () => {
  assert.equal(h.retryAfterMs("2"), 2000);
  assert.equal(h.retryAfterMs("0"), 0);
  assert.equal(h.retryAfterMs(null), null);
  assert.equal(h.retryAfterMs("soon"), null);
  assert.equal(h.retryAfterMs("-5"), null);
  const now = Date.parse("2026-12-20T00:00:00Z");
  assert.equal(h.retryAfterMs("Sun, 20 Dec 2026 00:00:10 GMT", now), 10_000);
  assert.equal(h.retryAfterMs("Sat, 19 Dec 2026 00:00:00 GMT", now), 0);
});

test("pathSegment refuses anything that could change the request path", () => {
  assert.equal(pathSegment("a940bb61-33c4-42c9-9231-c8194c305db3", "company_guid"), "a940bb61-33c4-42c9-9231-c8194c305db3");
  assert.equal(pathSegment("computer_network_security", "industry_slug"), "computer_network_security");
  for (const bad of ["..", ".", "../v1", "a/b", "a%2Fb", "a?b=c", "a#b", "", " ", "a b", "-x", "_x", "x".repeat(129), 5, null, undefined, {}]) {
    assert.throws(() => pathSegment(bad, "company_guid"), /company_guid is not a valid identifier/, `should refuse ${JSON.stringify(bad)}`);
  }
  assert.equal(checkedId("abc-1", "x"), "abc-1");
  assert.throws(() => checkedId("..", "x"));
  // The measured reason for the check: encoding alone does not stop "..".
  assert.equal(new URL(`${h.BASE_URL}/v1/companies/${encodeURIComponent("..")}`).pathname, "/ratings/v1/");
});

test("isIsoDate wants a real YYYY-MM-DD date", () => {
  assert.equal(isIsoDate("2026-12-20"), true);
  assert.equal(isIsoDate("2026-02-30"), false);
  assert.equal(isIsoDate("2026-13-01"), false);
  assert.equal(isIsoDate("20-12-2026"), false);
  assert.equal(isIsoDate("2026-12-20T00:00:00Z"), false);
  assert.equal(isIsoDate(20261220), false);
});

test("classifyStatus depends on where the token came from", () => {
  assert.match(h.classifyStatus(401, "plugin_config"), /plugin's settings/);
  assert.match(h.classifyStatus(401, "plugin_config"), /Do not ask them to paste/);
  assert.match(h.classifyStatus(401, "session"), /bitsight_set_token/);
  assert.match(h.classifyStatus(403, "session"), /do NOT ask the user to re-paste/);
  assert.match(h.classifyStatus(404), /Not found/);
  assert.match(h.classifyStatus(429, "session", { attempts: 3 }), /already backed off and retried \(3 attempts\)/);
  assert.match(h.classifyStatus(429, "session", { attempts: 1, hintedMs: 3_600_000 }), /wait of about 3600 s, longer than this server waits, so the call was not retried/);
  assert.doesNotMatch(h.classifyStatus(429, "session", { attempts: 1, hintedMs: 3_600_000 }), /already backed off/);
  assert.equal(h.classifyStatus(500), null);
  assert.equal(h.boundedDetail("x".repeat(1000)).length, 301);
  assert.equal(h.boundedDetail({ a: "b\n c" }), '{"a":"b\\n c"}');
});

test("createLimiter never runs more than its maximum at once", async () => {
  const run = h.createLimiter(4);
  let active = 0;
  let peak = 0;
  const job = () =>
    run(async () => {
      active += 1;
      peak = Math.max(peak, active);
      await new Promise((r) => setTimeout(r, 5));
      active -= 1;
    });
  await Promise.all(Array.from({ length: 20 }, job));
  assert.equal(peak, 4);
  assert.equal(active, 0);

  // A queued job whose caller cancels never starts.
  const one = h.createLimiter(1);
  let release;
  const first = one(() => new Promise((r) => (release = r)));
  const controller = new AbortController();
  let started = false;
  const second = one(async () => {
    started = true;
  }, controller.signal);
  controller.abort();
  await assert.rejects(second, h.CancelledError);
  release();
  await first;
  assert.equal(started, false);
});

test("cleanToken ignores empty values and unexpanded placeholders; both env names are read", () => {
  assert.equal(cleanToken("  abcdef0123456789abcdef0123456789  "), "abcdef0123456789abcdef0123456789");
  // Not token-shaped: too short, or holding a character a token never has.
  for (const v of ["abc", "123456", 'ab"cd\\ef-0123456789', "has a space in it 0123", "x".repeat(513)]) assert.equal(cleanToken(v), null, v);
  assert.equal(cleanToken(""), null);
  assert.equal(cleanToken(undefined), null);
  assert.equal(cleanToken("${user_config.bitsight_api_token}"), null);
  assert.equal(createAuth({ env: {} }).source(), "none");
  assert.equal(createAuth({ env: { CLAUDE_PLUGIN_OPTION_BITSIGHT_API_TOKEN: "ac0ac0ac0ac0ac0ac0ac0ac0ac0ac0ac0ac0ac01" } }).source(), "plugin_config");
  assert.equal(createAuth({ env: { BITSIGHT_API_TOKEN_FROM_PLUGIN: "bc0bc0bc0bc0bc0bc0bc0bc0bc0bc0bc0bc0bc02" } }).current(), "bc0bc0bc0bc0bc0bc0bc0bc0bc0bc0bc0bc0bc02");
  assert.equal(createAuth({ env: { BITSIGHT_API_TOKEN_FROM_PLUGIN: "${user_config.bitsight_api_token}" } }).source(), "none");
  assert.equal(createAuth({ env: { BITSIGHT_API_TOKEN: "c" } }).source(), "none", "no other variable is read");
  const auth = createAuth({ env: { CLAUDE_PLUGIN_OPTION_BITSIGHT_API_TOKEN: "cf9cf9cf9cf9cf9cf9cf9cf9cf9cf9cf9cf9cf91" } });
  auth.setSession("5e55e55e55e55e55e55e55e55e55e55e55e55e52");
  assert.equal(auth.source(), "session");
  assert.equal(auth.current(), "5e55e55e55e55e55e55e55e55e55e55e55e55e52");
  assert.equal(auth.clearSession(), true);
  assert.equal(auth.clearSession(), false);
  assert.equal(auth.source(), "plugin_config");
  assert.throws(() => createAuth({ env: {} }).header(), { code: "NO_TOKEN" });
});

test("ledger records names, never values, and pages by ref", () => {
  let t = Date.parse("2026-12-20T06:00:00Z");
  const ledger = createLedger({ now: () => t, id: "t3st" });
  const a = ledger.open("bitsight_get_alerts", "bitsight");
  a.record({ method: "GET", path: "/v2/alerts", paramNames: ["offset", "limit"], status: 200 });
  a.record({ method: "GET", path: "/v2/alerts", paramNames: ["limit", "offset"], status: 200, cached: true });
  a.gap("x".repeat(500));
  a.gap("x".repeat(500));
  const stamp = a.close({ ok: true, rows: 14, complete: true });
  assert.deepEqual(stamp, { ref: "E1", ledger_id: "t3st", fetched_at: "2026-12-20T06:00:00.000Z", source: "bitsight" });
  const b = ledger.open("bitsight_get_findings", "bitsight");
  b.record({ method: "GET", path: "/v1/companies/g/findings", paramNames: ["limit"], status: 403 });
  b.close({ ok: false, error: "403 not entitled" });

  const [e1, e2] = ledger.list();
  assert.deepEqual(e1.upstream, [{ method: "GET", path: "/v2/alerts", params: ["limit", "offset"], status: 200, calls: 2, cached: 1 }]);
  assert.equal(e1.gaps.length, 1);
  assert.equal(e1.gaps[0].length, 300);
  assert.equal(e1.rows, 14);
  assert.equal(e2.ok, false);
  assert.equal(e2.complete, false);
  assert.equal(e2.http_status, 403);
  assert.deepEqual(ledger.list("E1").map((e) => e.ref), ["E2"]);
  assert.deepEqual(ledger.list("e2"), []);
  assert.equal(ledger.list("garbage").length, 2);
});
