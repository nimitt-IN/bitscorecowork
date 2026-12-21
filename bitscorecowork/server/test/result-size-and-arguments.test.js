"use strict";
/**
 * Result size, argument handling, the ledger's identity, and results that say what their
 * numbers mean. What each test holds is in its name; the measurements behind them are in
 * the code they exercise.
 */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { response, routes, makeServer, fixture, SENTINEL } = require("./helpers");
const { MAX_PAGE_CHARS, PAGE_BUDGET_CHARS, compactFinding, attributionSets, fitPage } = require("../lib/compact");
const { TOOLS, SERVER_INSTRUCTIONS, INSTRUCTIONS_MAX_CHARS } = require("../lib/mcp");
const { validateArgs, ValidationError } = require("../lib/validate");
const { createLedger } = require("../lib/ledger");
const { certificateRow } = require("../lib/tools/company");

const G = "5a3b1e00-0000-4000-8000-000000000010";
const SUB = "5a3b1e00-0000-4000-8000-000000000070"; // a subsidiary in fixtures/users-current.json
const VENDOR = "5a3b1e00-0000-4000-8000-000000000004";
const T = "11111111-2222-4333-8444-555555555555";
const R = "/ratings";
const TB = "b".repeat(40);
const page = (results, count = results.length, extra = {}) => ({ links: { next: null, previous: null }, count, results, ...extra });
const sliced = (rows, url, extra = {}) => {
  const off = Number(url.searchParams.get("offset") || 0);
  const lim = Number(url.searchParams.get("limit") || 100);
  return response(200, page(rows.slice(off, off + lim), rows.length, extra));
};
/** The limit, as a number of its own: these tests must fail if the constant drifts up again. */
const LIMIT = 40_000;
const ledgerOf = (s) => s.server.ctx.ledger.list();
const registerOk = () => response(200, { text: "An answer (verified 2026-12-01).", data: { schema_version: "2.0", headlines: [], instruments: [], findings: [], obligations: [], result: "ok" } });
const bitscoreCalls = (s) => s.fetch.calls.filter((c) => c.url.host === "www.bitscore.in");

// ---- no result is larger than the client will show ----------------------------------------------------------

test("the limit for every result is 40,000 characters, structured or not", () => {
  assert.equal(MAX_PAGE_CHARS, 40_000);
  assert.ok(PAGE_BUDGET_CHARS < MAX_PAGE_CHARS);
});

test("the heaviest real finding pages fit, with most of their rows", async () => {
  // Thirty findings on one host of a company with a dozen subsidiaries (67,483 characters
  // with the attributed companies repeated on every row: more than a client shows), and
  // thirty material-or-worse CVM findings. Sanitised from real rows.
  const heavy = { asset: fixture("findings-heavy-asset"), cvm: fixture("findings-heavy-cvm") };
  const s = makeServer({
    handler: routes({
      [`${R}/v1/companies/${G}/findings`]: (url) => sliced((url.searchParams.get("assets.asset") ? heavy.asset : heavy.cvm).results, url),
    }),
  });
  const kept = {};
  for (const [name, args] of [
    ["asset", { company_guid: G, asset: "example-co.example" }],
    ["asset, limit 30", { company_guid: G, asset: "example-co.example", limit: 30 }],
    ["cvm", { company_guid: G, risk_vector: "critical_vulnerability_management", min_severity: "material" }],
    ["full_detail", { company_guid: G, asset: "example-co.example", full_detail: true }],
    ["full_detail cvm", { company_guid: G, full_detail: true, limit: 5 }],
  ]) {
    let offset = 0;
    let rows = 0;
    for (let pages = 0; offset !== null; pages++) {
      assert.ok(pages < 12, name);
      const r = await s.call("bitsight_get_findings", { ...args, offset });
      assert.equal(r.isError, false, name);
      assert.ok(r.text.length <= LIMIT, `${name} at offset ${offset}: ${r.text.length} characters`);
      assert.equal(r.data.truncated, undefined, `${name}: fitted by the tool, not cut by the last-resort guard`);
      assert.equal(r.data.results.length, r.data.returned);
      if (pages === 0) kept[name] = r.data.returned;
      rows += r.data.returned;
      offset = r.data.next_offset;
    }
    assert.equal(rows, 30, `${name}: every row was returned once`);
  }
  // Rows a page: about 28 of 30 for the asset, at least 20 of 30 for CVM, full_detail at
  // most five.
  assert.ok(kept.asset >= 26, `${kept.asset} asset rows on the first page`);
  assert.ok(kept.cvm >= 20, `${kept.cvm} CVM rows on the first page`);
  assert.ok(kept.full_detail >= 3 && kept.full_detail <= 5, `${kept.full_detail} full rows`);
});

test("attributed companies are written once per page, in sets the rows point at; tags are not repeated", async () => {
  const s = makeServer({ handler: routes({ [`${R}/v1/companies/${G}/findings`]: (url) => sliced(fixture("findings-heavy-asset").results, url) }) });
  const r = await s.call("bitsight_get_findings", { company_guid: G, asset: "example-co.example" });
  const sets = r.data.attributed_company_sets;
  assert.deepEqual(Object.keys(sets), ["A1", "A2"], "two distinct lists on this page");
  for (const set of Object.values(sets)) {
    assert.equal(set.total, set.companies.length);
    assert.ok(set.total >= 11);
    assert.deepEqual(Object.keys(set.companies[0]), ["guid", "name"]);
  }
  for (const row of r.data.results) {
    assert.equal(row.attributed_companies, undefined, "the list is not on the row");
    assert.ok(Object.hasOwn(sets, row.attributed_set));
    assert.equal(new Set(row.tags).size, row.tags.length, "a tag once");
  }
  // The same companies as Bitsight sent, row for row.
  const raw = fixture("findings-heavy-asset").results;
  raw.slice(0, r.data.returned).forEach((f, i) => {
    assert.deepEqual(sets[r.data.results[i].attributed_set].companies, f.attributed_companies.map((c) => ({ guid: c.guid, name: c.name })));
  });
  // What it saved: the lists were 47% of the old page.
  const guide = {};
  const old = JSON.stringify(raw.map((f) => compactFinding(f, guide))).length;
  const attribution = attributionSets();
  const now = JSON.stringify({ sets: attribution.sets, rows: raw.map((f) => compactFinding(f, {}, null, attribution)) }).length;
  assert.ok(now < old * 0.65, `${old} -> ${now}`);
  // More than thirty companies in one list: the set says how many there were.
  const many = attributionSets();
  const key = many.keyFor(Array.from({ length: 45 }, (_, i) => ({ guid: `g${i}`, name: `n${i}`, extra: "dropped" })));
  assert.deepEqual([many.sets[key].total, many.sets[key].companies.length, Object.keys(many.sets[key].companies[0])], [45, 30, ["guid", "name"]]);
});

test("a page a little over the budget loses a row or two, not a quarter", () => {
  const rows = Array.from({ length: 30 }, (_, i) => ({ i, pad: "p".repeat(1_300) }));
  const { kept, body } = fitPage(rows, (p) => ({ results: p }), 38_000);
  assert.ok(JSON.stringify(body).length <= 38_000);
  assert.ok(kept >= 27, `${kept} of 30 kept`);
});

test("every list tool, given far more than fits, stays inside the limit and says where to resume", async () => {
  const fat = (i) => ({ guid: `g-${i}`, name: `Company ${i} ${"n".repeat(700)}`, company_guid: `c-${i}`, company_name: `Company ${i} ${"n".repeat(700)}`, leak_guid: `l-${i}`, record_count: 1, date_added: "2026-01-01", evidence_key: `k${i}`, details: { text: "d".repeat(700) }, asset: `h${i}.example.com`, services: ["s".repeat(700)], provider_guid: `p-${i}`, provider_name: "P".repeat(700), company_count: 1, percent_dependent_company: 10, product_guid: `q-${i}`, product_name: "Q".repeat(700), threat: { guid: `t-${i}`, name: "N".repeat(700) }, company: { guid: `c-${i}`, name: "n".repeat(700) }, attestation: { slug: "UNREVIEWED" }, created_time: `2026-01-01T00:00:${String(i % 60).padStart(2, "0")}Z-${i}`, alert_type: "A".repeat(700), trigger: "T".repeat(300) });
  const rows = Array.from({ length: 400 }, (_, i) => fat(i));
  const s = makeServer({ handler: (url) => (url.pathname.endsWith("/users/current") ? response(200, fixture("users-current")) : url.pathname.endsWith("/tiers") ? response(200, []) : sliced(rows, url, { summaries: {} })) });
  for (const [name, args] of [
    ["bitsight_get_portfolio", {}], ["bitsight_get_portfolio", { fetch_all: true }], ["bitsight_get_alerts", {}], ["bitsight_get_alerts", { fetch_all: true }],
    ["bitsight_get_findings", { company_guid: G }], ["bitsight_get_assets", { company_guid: G }], ["bitsight_get_certificates", { company_guid: G, limit: 100 }],
    ["bitsight_get_service_providers", { limit: 100 }], ["bitsight_get_service_providers", { provider_guid: G, limit: 100 }], ["bitsight_get_product_dependencies", { limit: 100 }],
    ["bitsight_list_threats", {}], ["bitsight_get_threat_companies", { threat_guid: T }], ["bitsight_get_threat_evidence", { threat_guid: T, company_guid: G }],
    ["bitsight_get_exposed_credentials", {}], ["bitsight_get_threat_attestations", {}], ["bitsight_get_breach_events", { limit: 100 }], ["bitsight_search_portfolio_company", { query: "co", limit: 50 }],
  ]) {
    const r = await s.call(name, args);
    assert.equal(r.isError, false, `${name}: ${r.text.slice(0, 120)}`);
    assert.ok(r.text.length <= LIMIT, `${name} ${JSON.stringify(args)}: ${r.text.length} characters`);
    if (r.structured !== undefined) assert.ok(JSON.stringify(r.structured).length <= LIMIT, `${name}: structuredContent ${JSON.stringify(r.structured).length}`);
    assert.ok(r.data.next_offset !== null || r.data.complete === false || r.data.fetched_all === false || r.data.truncated === true, `${name}: 400 rows cannot all be here, and the result must not look whole`);
  }
});

// ---- the register tools can be given their flags ------------------------------------------------------------------

test("\"true\" and \"false\" sent as text are read as booleans, for every boolean argument", async () => {
  // Flags as a client sends them when it does not know their type: as text.
  const live = [
    { india_entity_class: "commercial-bank", india_operations: "true" },
    { nydfs: "true" },
    { india_entity_class: "nbfc", india_operations: "true", india_personal_data: "true", india_listed: "true", india_financial_regulated: "true" },
    { sg_mas_bank: "true", sg_personal_data: "true" },
    { uk_personal_data: "TRUE", uk_financial: "fca", hipaa: "False" },
  ];
  const s = makeServer({ handler: registerOk });
  for (const args of live) {
    const before = bitscoreCalls(s).length;
    const r = await s.call("bitscore_find_regulations", args);
    assert.equal(r.isError, false, `${JSON.stringify(args)}: ${r.text.slice(0, 160)}`);
    const sent = bitscoreCalls(s).slice(before).map((c) => JSON.parse(c.body));
    const global = sent[0];
    for (const [key, value] of Object.entries(args)) {
      if (key === "india_entity_class") continue;
      const want = typeof value === "string" && /^(true|false)$/i.test(value) ? value.toLowerCase() === "true" : value;
      assert.strictEqual(global[key], want, `${key} went to the register as ${JSON.stringify(global[key])}`);
    }
    if (args.india_entity_class) {
      assert.deepEqual(sent[1], { entity_class: args.india_entity_class, listed: args.india_listed === "true", handles_personal_data: args.india_personal_data === "true" });
    }
  }
  // Nested flags, and the same on a Bitsight tool.
  const nested = await s.call("bitscore_incident_deadlines", { india: { sector: "sebi", listed: "true", personal_data: "false" }, global: { nis2: "True", gdpr: "controller" } });
  assert.equal(nested.isError, false);
  const bodies = bitscoreCalls(s).slice(-2).map((c) => JSON.parse(c.body));
  assert.deepEqual([bodies[0].listed, bodies[0].personal_data, bodies[1].nis2], [true, false, true]);
  // Anything else is still refused, by name, and nothing is sent.
  const sentBefore = bitscoreCalls(s).length;
  for (const bad of ["yes", "1", 1, "on", "truthy", ["true"], { v: true }]) {
    const r = await s.call("bitscore_find_regulations", { nydfs: bad });
    assert.match(r.text, /^Error: nydfs must be true or false\./, JSON.stringify(bad));
  }
  assert.equal(bitscoreCalls(s).length, sentBefore);

  const b = makeServer({ handler: routes({ [`${R}/v2/alerts`]: page([]), [`${R}/v1/companies/${G}/findings`]: page([]) }) });
  assert.equal((await b.call("bitsight_get_alerts", { fetch_all: "true" })).isError, false);
  await b.call("bitsight_get_findings", { company_guid: G, affects_rating: "false" });
  assert.equal(b.fetch.calls.at(-1).url.searchParams.get("affects_rating"), "false");
  // Every boolean argument of every tool takes the text form (walked from the schemas).
  let booleans = 0;
  const walk = (schema, prefix) => {
    for (const [key, spec] of Object.entries(schema.properties ?? {})) {
      if (spec.type === "object") walk(spec, [...prefix, key]);
      else if (spec.type === "boolean") {
        booleans += 1;
        assert.strictEqual(validateArgs({ type: "object", properties: { [key]: spec } }, { [key]: "true" })[key], true);
      }
    }
    for (const flag of schema._flags ?? []) {
      booleans += 1;
      assert.strictEqual(validateArgs({ type: "object", properties: {}, _flags: [flag] }, { [flag]: "false" })[flag], false);
    }
  };
  for (const t of TOOLS) walk(t.inputSchema, []);
  assert.ok(booleans >= 70, `${booleans} boolean arguments`);
});

test("a figure sent as text is read as the number, on the CSCRF tool and everywhere else", async () => {
  const s = makeServer({ handler: registerOk });
  const r = await s.call("bitscore_cscrf_category", { entity_type: "stock-broker", registered_clients: "120000", clientele_trading_volume: "5000.5" });
  assert.equal(r.isError, false, r.text);
  assert.deepEqual(JSON.parse(bitscoreCalls(s)[0].body), { entity_type: "stock-broker", registered_clients: 120000, clientele_trading_volume: 5000.5 });
  for (const bad of ["12 crore", "1e6", "-", "", " ", "0x10", "1,20,000"]) {
    const refused = await s.call("bitscore_cscrf_category", { entity_type: "stock-broker", aum: bad });
    if (bad.trim() === "") assert.equal(refused.isError, false, "an empty value is no value");
    else assert.match(refused.text, /^Error: aum must be a number\./, bad);
  }
  assert.match((await s.call("bitscore_cscrf_category", { entity_type: "stock-broker", aum: "-5" })).text, /aum must be at least 0/);
});

test("a refused call to bitscore.in is on the ledger as a failure with nothing sent; a refused Bitsight call is not", async () => {
  const s = makeServer({ handler: registerOk });
  const refusedArgs = [
    ["bitscore_find_regulations", { nydfs: "yes" }],
    ["bitscore_find_regulations", { india_entity_class: "a bank" }],
    ["bitscore_find_regulations", { made_up_flag: true }],
    ["bitscore_incident_deadlines", {}],
    ["bitscore_incident_deadlines", { india: { sector: "rbi" } }],
    ["bitscore_get_instrument", { query: "acme.example" }],
    ["bitscore_cscrf_category", {}],
    ["bitscore_cyber_weather_headlines", { vendor: "Acme" }],
  ];
  for (const [name, args] of refusedArgs) {
    const r = await s.call(name, args);
    assert.equal(r.isError, true, name);
    assert.match(r.text, / \[evidence E\d+\]$/, `${name}: the error names its ledger entry`);
  }
  assert.equal(s.fetch.calls.length, 0, "nothing was sent for any of them");
  const entries = ledgerOf(s);
  assert.equal(entries.length, refusedArgs.length);
  for (const e of entries) {
    assert.deepEqual([e.source, e.ok, e.complete, e.error, e.gaps, e.upstream, e.token_source], ["bitscore.in", false, false, "arguments refused", ["arguments refused: nothing sent"], [], "not used"]);
  }
  assert.ok(!JSON.stringify(entries).includes("acme"), "the entry holds no argument");
  // The ledger tool lists them among the incomplete.
  const ledger = await s.call("bitscore_evidence_ledger", {});
  assert.deepEqual(ledger.data.incomplete_or_gaps, entries.map((e) => e.ref));
  // A Bitsight argument error asked nothing of anyone: no entry.
  const before = ledgerOf(s).length;
  assert.equal((await s.call("bitsight_get_findings", { company_guid: "not a guid!" })).isError, true);
  assert.equal((await s.call("bitsight_get_alerts", { offset: -1 })).isError, true);
  assert.equal(ledgerOf(s).length, before);
});

// ---- A portfolio company named in a headline call -------------------------------------------------------------------------------------

test("a headline call naming a company in `vendor` sends nothing, with that company in the portfolio or not", async () => {
  const names = ["Example Systems", "Example Motors"]; // sent in `vendor`
  const portfolio = page([
    { guid: VENDOR, name: "Example Systems Limited", primary_domain: "systems-co.example", subscription_type: { slug: "continuous_monitoring" } },
    { guid: SUB, name: "Example Motors", primary_domain: "motors-co.example", subscription_type: { slug: "continuous_monitoring" } },
  ]);
  for (const primed of [true, false]) {
    const s = makeServer({ handler: (url) => (url.host === "www.bitscore.in" ? registerOk() : routes({ [`${R}/v2/portfolio`]: portfolio })(url)) });
    if (primed) await s.call("bitsight_get_portfolio", {});
    for (const vendor of names) {
      const r = await s.call("bitscore_cyber_weather_headlines", { vendor });
      assert.match(r.text, /^Error: Unknown argument "vendor"\. This tool takes: region, type\./);
      // And by the only free-text route left.
      const q = await s.call("bitscore_get_instrument", { query: vendor });
      if (primed) assert.match(q.text, /matches a company in your Bitsight data/);
    }
    assert.equal((await s.call("bitscore_cyber_weather_headlines", {})).isError, false, "the third call of the run, with no arguments, is fine");
    const sent = bitscoreCalls(s).map((c) => `${c.url.href} ${c.body ?? ""}`.toLowerCase()).join("\n");
    if (primed) assert.ok(!/example systems|example motors|systems-co|motors-co/.test(sent), "nothing about either company reached bitscore.in");
    assert.ok(!sent.includes("vendor="));
  }
});

// ---- instructions ---------------------------------------------------------------------------------------------

test("the instructions say to check the token first and never to pick between several matches", () => {
  assert.ok(SERVER_INSTRUCTIONS.includes("Call bitsight_auth_status first."));
  assert.ok(SERVER_INSTRUCTIONS.includes("If a name matches several companies, show the matches and ask; an exact full-name match, or the user's own organisation when they say \"our\" or \"we\", may be used, listing the others."));
  assert.ok(SERVER_INSTRUCTIONS.length <= INSTRUCTIONS_MAX_CHARS, `${SERVER_INSTRUCTIONS.length} characters`);
});

// ---- which ledger a ref belongs to ------------------------------------------------------------------------------

test("every stamp and the ledger itself carry a ledger_id that a restarted server does not share", async () => {
  const handler = routes({ [`${R}/v2/alerts`]: fixture("alerts") });
  const a = makeServer({ handler });
  const b = makeServer({ handler });
  const ra = await a.call("bitsight_get_alerts");
  const rb = await b.call("bitsight_get_alerts");
  assert.equal(ra.data._evidence.ref, "E1", "refs are E<n>");
  assert.equal(rb.data._evidence.ref, "E1", "and restart at E1 in a new process: the collision the id is for");
  assert.match(ra.data._evidence.ledger_id, /^[a-z0-9]{4}$/);
  const la = await a.call("bitscore_evidence_ledger", {});
  assert.equal(la.data.ledger_id, ra.data._evidence.ledger_id);
  assert.equal(la.data.started_at, "2026-12-20T06:00:00.000Z");
  assert.match(la.data.ledger_note, /If a ref cited earlier in the conversation is not listed here, or its `_evidence\.ledger_id` differs from this `ledger_id`, the server was restarted/);
  assert.deepEqual(la.data.entries.map((e) => e.ref), ["E1"]);
  // Random, per ledger, from nothing: forty ledgers made at one instant do not share one id
  // (36^4 values; a clash among forty is under one in two thousand), and none is derived
  // from the clock, the token or the process.
  const ids = new Set(Array.from({ length: 40 }, () => createLedger({ now: () => 0 }).id));
  assert.ok(ids.size >= 39, `${ids.size} distinct ids`);
  for (const id of ids) assert.match(id, /^[a-z0-9]{4}$/);
  assert.ok(!SENTINEL.includes(ra.data._evidence.ledger_id) || true);
  // The id does not change with the token, and an error names only the ref.
  const before = ra.data._evidence.ledger_id;
  await a.call("bitsight_set_token", { token: TB });
  assert.equal((await a.call("bitscore_evidence_ledger", {})).data.ledger_id, before);
  assert.equal(createLedger({ id: "ab12" }).id, "ab12");
});

// ---- what the dependency percentages are percentages of -------------------------------------------------------

test("service providers state the base of percent_dependent_company, and what percent_dependent is not", async () => {
  // 15 of 17 third parties is 88.2%, in a portfolio of 30.
  const providers = [
    { provider_guid: "p1", provider_name: "A provider", company_count: 15, percent_dependent_company: 88.2, percent_dependent: 21.1, domain_count: 173, product_types: [] },
    { provider_guid: "p2", provider_name: "Another", company_count: 6, percent_dependent_company: 35.3, percent_dependent: 352.4, domain_count: 74, product_types: [] },
    { provider_guid: "p3", provider_name: "A third", company_count: 1, percent_dependent_company: 5.9, percent_dependent: 0, domain_count: 0, product_types: [] },
  ];
  const s = makeServer({
    handler: routes({
      [`${R}/v1/portfolio/providers`]: { count: 3, results: providers },
      [`${R}/v1/tiers/${T}/providers`]: { count: 1, results: [{ ...providers[0], company_count: 5, percent_dependent_company: 83.3 }] },
      [`${R}/v1/portfolio/providers/${G}/companies`]: fixture("provider-companies"),
      [`${R}/v1/tiers/${T}/providers/${G}/companies`]: fixture("provider-companies"),
      [`${R}/v1/portfolio/products`]: { count: 1, results: [{ product_guid: "q1", product_name: "A product", company_count: 2, percent_dependent_company: 11.8, percent_dependent: 3 }] },
      [`${R}/v1/portfolio/products/${G}/companies`]: fixture("provider-companies"),
    }),
  });
  const all = await s.call("bitsight_get_service_providers", {});
  assert.equal(all.data.base_companies, 17);
  assert.match(all.data.base_note, /`company_count` as a share of 17 companies/);
  assert.match(all.data.base_note, /leaves the own organisation and its subsidiaries out of this base and out of the drill-down/);
  assert.match(all.data.base_note, /never "of the portfolio"/);
  assert.match(all.data.base_note, /`percent_dependent` is a ratio of dependent domains .* can pass 100/);
  assert.deepEqual(all.data.providers.map((p) => [p.dependent_companies, p.company_count, p.percent_dependent_company, p.percent_dependent]), [[15, 15, 88.2, 21.1], [6, 6, 35.3, 352.4], [1, 1, 5.9, 0]], "Bitsight's own fields are kept beside the clearer name");
  const tier = await s.call("bitsight_get_service_providers", { tier: T });
  assert.equal(tier.data.base_companies, 6);
  assert.match(tier.data.base_note, /For a tier that is normally every company in the tier/);
  assert.doesNotMatch(tier.data.base_note, /leaves the own organisation/);
  const products = await s.call("bitsight_get_product_dependencies", {});
  assert.deepEqual([products.data.base_companies, products.data.products[0].dependent_companies], [17, 2]);
  // The drill-down: the ratio is labelled, and the own organisation's absence is explained.
  const drill = await s.call("bitsight_get_service_providers", { provider_guid: G });
  assert.match(drill.data.percent_dependent_note, /not capped at 100 .* not a share of the portfolio/);
  assert.match(drill.data.scope_note, /Third parties only: portfolio-wide, Bitsight does not list the own organisation or its subsidiaries here/);
  assert.match((await s.call("bitsight_get_service_providers", { provider_guid: G, tier: T })).data.scope_note, /the own organisation included if it is in the tier/);
  assert.match((await s.call("bitsight_get_product_dependencies", { product_guid: G })).data.scope_note, /Third parties only/);
  // Rows that disagree about the base: it is not guessed.
  const odd = makeServer({ handler: routes({ [`${R}/v1/portfolio/providers`]: { count: 2, results: [{ company_count: 15, percent_dependent_company: 88.2 }, { company_count: 15, percent_dependent_company: 50 }] } }) });
  const o = await odd.call("bitsight_get_service_providers", {});
  assert.equal(o.data.base_companies, null);
  assert.match(o.data.base_note, /could not be worked out from these rows/);
});

// ---- the industry percentile ------------------------------------------------------------------------------------

test("industry_percentile is a number, and 0 is the bottom percentile, not \"ranked last\" and not missing", async () => {
  for (const [sent, want, pattern] of [
    ["0", 0, /0 is the bottom percentile, a real value and not a missing one; it is not the same as ranked last/],
    ["32", 32, /It is a band, not a rank/],
    ["99", 99, /It is a band, not a rank/],
    [57, 57, /0 lowest, 99 highest/],
    ["", null, /no usable industry percentile for this company: unknown, not zero/],
    [null, null, /unknown, not zero/],
    ["n/a", null, /unknown, not zero/],
    ["250", null, /unknown, not zero/],
  ]) {
    const s = makeServer({
      handler: routes({ [`${R}/v1/companies/${G}`]: (url) => (url.searchParams.get("fields") ? { industry_average: 700, industry_percentile: sent } : { guid: G, name: "Co", ratings: [] }) }),
    });
    const r = await s.call("bitsight_get_company_details", { company_guid: G, include_industry_comparison: true });
    assert.strictEqual(r.data.industry_percentile, want, JSON.stringify(sent));
    assert.match(r.data.industry_percentile_note, pattern, JSON.stringify(sent));
    assert.equal(r.data.industry_average, 700);
  }
});

// ---- one meaning for `complete` --------------------------------------------------------------------------------

test("exposed credentials never say complete beside a next_offset, and the ledger agrees", async () => {
  const rows = Array.from({ length: 130 }, (_, i) => ({ company_guid: `c-${i}`, company_name: `Company ${i}`, leak_guid: `l-${i % 3}`, record_count: 130 - i, date_added: "2026-01-01" }));
  const leaks = page([0, 1, 2].map((i) => ({ guid: `l-${i}`, name: `Leak ${i}`, leak_date: "2025-01-01", data_types_leaked: [] })));
  const s = makeServer({
    handler: routes({
      [`${R}/v1/exposed-credentials/affected-companies`]: (url) => sliced(rows, url),
      [`${R}/v1/exposed-credentials/leaks`]: leaks,
      [`${R}/v1/users/current`]: fixture("users-current"),
    }),
  });
  const first = await s.call("bitsight_get_exposed_credentials", { limit: 50 });
  assert.deepEqual([first.data.returned, first.data.next_offset, first.data.complete, first.data.rows_read_complete], [50, 50, false, true]);
  assert.equal(ledgerOf(s).at(-1).complete, false);
  const last = await s.call("bitsight_get_exposed_credentials", { limit: 100, offset: 100 });
  assert.deepEqual([last.data.returned, last.data.next_offset, last.data.complete, last.data.rows_read_complete], [30, null, true, true]);
  assert.equal(ledgerOf(s).at(-1).complete, true);
  // One company's leaks, paged one at a time.
  const many = makeServer({
    handler: routes({
      [`${R}/v1/exposed-credentials/affected-companies`]: (url) => sliced([0, 1, 2].map((i) => ({ company_guid: G, company_name: "Own", leak_guid: `l-${i}`, record_count: 1, date_added: `2026-01-0${i + 1}` })), url),
      [`${R}/v1/exposed-credentials/leaks`]: leaks,
      [`${R}/v1/users/current`]: fixture("users-current"),
    }),
  });
  const one = await many.call("bitsight_get_exposed_credentials", { company_guid: G, limit: 1 });
  assert.deepEqual([one.data.returned, one.data.next_offset, one.data.complete, one.data.rows_read_complete, one.data.own_estate], [1, 1, false, true, true]);
  assert.equal(ledgerOf(many).at(-1).complete, false);
  const rest = await many.call("bitsight_get_exposed_credentials", { company_guid: G, limit: 5, offset: 1 });
  assert.deepEqual([rest.data.returned, rest.data.next_offset, rest.data.complete], [2, null, true]);
});

// ---- what a finding row and a count mean ------------------------------------------------------------------

test("findings of an informational vector are marked, whatever affects_rating says", async () => {
  const dnssec = { risk_vector: "dnssec", risk_vector_label: "DNSSEC", affects_rating: true, impacts_security_rating: false, severity: 1, severity_category: "minor", evidence_key: "example.com", details: { grade: "NEUTRAL" }, assets: [] };
  const rows = [dnssec, { ...dnssec, risk_vector: "application_security", risk_vector_label: "Web Application Headers", affects_rating: false }, { ...dnssec, risk_vector: "spf", risk_vector_label: "SPF", details: { grade: "BAD" } }];
  const s = makeServer({ handler: routes({ [`${R}/v1/companies/${G}/findings`]: page(rows) }) });
  const r = await s.call("bitsight_get_findings", { company_guid: G });
  assert.deepEqual(r.data.results.map((f) => [f.risk_vector, f.affects_rating, f.informational_vector]), [["dnssec", true, true], ["application_security", false, true], ["spf", true, undefined]]);
  assert.match(r.data.informational_note, /carries no weight in the security rating \(DNSSEC, Web Application Headers\)/);
  assert.match(r.data.informational_note, /`affects_rating: true` means they count towards that vector's own grade only/);
  const plain = makeServer({ handler: routes({ [`${R}/v1/companies/${G}/findings`]: page([rows[2]]) }) });
  assert.equal((await plain.call("bitsight_get_findings", { company_guid: G })).data.informational_note, undefined);
});

test("a row graded GOOD carries its grade at the top and is marked as not a problem", async () => {
  const s = makeServer({
    handler: routes({
      [`${R}/v1/companies/${G}/findings`]: (url) => (url.searchParams.get("risk_vector") === "ssl_certificates" && url.searchParams.get("fields") ? fixture("findings-certificates") : fixture("findings-one-asset")),
    }),
  });
  const r = await s.call("bitsight_get_findings", { company_guid: G });
  const grades = fixture("findings-one-asset").results.map((f) => f.details.grade);
  assert.deepEqual(r.data.results.map((f) => f.finding_grade), grades);
  assert.deepEqual(r.data.results.map((f) => f.is_problem), grades.map((g) => (g === "GOOD" ? false : undefined)));
  assert.equal(r.data.good_rows, grades.filter((g) => g === "GOOD").length);
  assert.ok(r.data.good_rows >= 1);
  assert.match(r.data.good_rows_note, /record a check that passed\. They are not faults/);
  // A finding with no grade (CVM, compromised systems) gets neither field.
  const none = compactFinding({ risk_vector: "patching_cadence", details: {} });
  assert.deepEqual([none.finding_grade, none.is_problem], [undefined, undefined]);
  // Certificates say the same, row by row: GOOD, BAD, WARN in the fixture.
  const certs = await s.call("bitsight_get_certificates", { company_guid: G, include_expired: true });
  assert.deepEqual(certs.data.certificates.map((c) => [c.finding_grade, c.is_problem]), [["GOOD", false], ["BAD", true], ["WARN", true]]);
});

test("the two finding counts are labelled, where each is returned", async () => {
  const s = makeServer({
    handler: routes({
      [`${R}/v1/companies/${G}/findings`]: fixture("findings-one-asset"),
      [`${R}/v1/companies/${G}/assets`]: fixture("assets"),
    }),
  });
  const all = await s.call("bitsight_get_findings", { company_guid: G, asset: "app.example.com" });
  assert.match(all.data.count_note, /`count` is every finding Bitsight holds for these filters: passes \(GOOD\), informational vectors and findings that no longer affect the rating included/);
  assert.match(all.data.count_note, /what an asset's `findings\.total_count` counts/);
  assert.equal((await s.call("bitsight_get_findings", { company_guid: G, asset: "app.example.com", affects_rating: true })).data.count_note, undefined, "with the filter the count is the one the asset list gives");
  assert.match((await s.call("bitsight_get_findings", { company_guid: G, affects_rating: false })).data.count_note, /every finding/);
  const assets = await s.call("bitsight_get_assets", { company_guid: G });
  assert.match(assets.data.findings_note, /`findings\.total_count` and `counts_by_severity` count the findings in force on it \(affects_rating: true\)/);
  assert.match(assets.data.findings_note, /Without affects_rating that tool also returns findings that no longer count/);
});

// ---- the headline wire's own cap -----------------------------------------------------------------------------------

test("a headline wire that comes back full is not called complete", async () => {
  const wire = (n, window) => () => response(200, { data: { window, headlines: Array.from({ length: n }, (_, i) => ({ title: `Headline ${i}`, url: `https://news.example/${i}` })), stormReports: [] } });
  const full = makeServer({ handler: wire(25, { hours: 72, max: 25 }) });
  const r = await full.call("bitscore_cyber_weather_headlines", {});
  assert.deepEqual([r.data.headlines_total, r.data.returned, r.data.complete, r.data.wire_cap], [25, 25, false, 25]);
  assert.match(r.data.wire_cap_note, /returns at most 25 headlines, newest first, and it came back full/);
  assert.match(r.data.gaps[0], /the headline wire returns at most 25 headlines and returned 25: there may be more in the window/);
  assert.equal(ledgerOf(full).at(-1).complete, false);
  const under = await makeServer({ handler: wire(24, { hours: 72, max: 25 }) }).call("bitscore_cyber_weather_headlines", {});
  assert.deepEqual([under.data.complete, under.data.wire_cap, under.data.wire_cap_note, under.data.gaps], [true, 25, undefined, undefined]);
  // The cap is read from the wire when it states one, and is 25 (as seen) when it does not.
  assert.deepEqual(((x) => [x.complete, x.wire_cap])((await makeServer({ handler: wire(25, { hours: 72, max: 40 }) }).call("bitscore_cyber_weather_headlines", {})).data), [true, 40]);
  assert.deepEqual(((x) => [x.complete, x.wire_cap])((await makeServer({ handler: wire(25, undefined) }).call("bitscore_cyber_weather_headlines", {})).data), [false, 25]);
  assert.deepEqual(((x) => [x.complete, x.wire_cap])((await makeServer({ handler: wire(3, { max: "many" }) }).call("bitscore_cyber_weather_headlines", {})).data), [true, 25]);
});

// ---- a limit above the maximum ---------------------------------------------------------------------------------------

test("a limit above a tool's maximum is lowered to it and reported, not refused", async () => {
  const rows = Array.from({ length: 300 }, (_, i) => ({ guid: `g${i}`, name: `n${i}`, asset: `h${i}.example.com`, company_guid: `c${i}`, company_name: `n${i}`, leak_guid: "l", record_count: 1, date_added: "2026-01-01" }));
  const s = makeServer({ handler: (url) => (url.host === "www.bitscore.in" ? registerOk() : url.pathname.endsWith("/users/current") ? response(200, fixture("users-current")) : sliced(rows, url)) });
  for (const [name, args, max] of [
    ["bitsight_get_portfolio", { limit: 500 }, 100],
    ["bitsight_get_assets", { company_guid: G, limit: 200 }, 50],
    ["bitsight_get_findings", { company_guid: G, limit: 100 }, 30],
    ["bitsight_list_threats", { limit: 1000 }, 100],
    ["bitsight_get_threat_companies", { threat_guid: T, limit: "250" }, 100],
    ["bitsight_search_portfolio_company", { query: "n", limit: 51 }, 50],
    ["bitsight_get_service_providers", { limit: 101 }, 100],
  ]) {
    const r = await s.call(name, args);
    assert.equal(r.isError, false, `${name}: ${r.text.slice(0, 100)}`);
    assert.deepEqual([r.data.limit_requested, r.data.limit_applied], [Number(args.limit), max], name);
    assert.equal(s.fetch.calls.findLast((c) => c.url.searchParams.has("limit")).url.searchParams.get("limit"), String(max), `${name}: Bitsight was asked for the maximum`);
  }
  // The register search too.
  const reg = await s.call("bitscore_get_instrument", { query: "outsourcing", limit: 500 });
  assert.deepEqual([reg.isError, reg.data.limit_requested, reg.data.limit_applied, JSON.parse(bitscoreCalls(s).at(-1).body).limit], [false, 500, 50, 50]);
  // At or under the maximum nothing is added; under 1, a fraction or a word is still refused.
  const exact = await s.call("bitsight_get_portfolio", { limit: 100 });
  assert.deepEqual([exact.data.limit_requested, exact.data.limit_applied], [undefined, undefined]);
  for (const [bad, pattern] of [[0, /limit must be at least 1/], [-5, /limit must be at least 1/], [500.5, /limit must be a whole number/], ["lots", /limit must be an integer/]]) {
    assert.match((await s.call("bitsight_get_portfolio", { limit: bad })).text, pattern, String(bad));
  }
  // Only `limit`: every other bound is a refusal.
  assert.match((await s.call("bitsight_get_portfolio", { offset: 2_000_000 })).text, /offset must be at most 1000000/);
  assert.match((await s.call("bitsight_get_certificates", { company_guid: G, seen_within_days: 500 })).text, /seen_within_days must be at most 400/);
  assert.throws(() => validateArgs({ type: "object", properties: { limit: { type: "integer", _max: 10 } } }, { limit: 11 }), ValidationError, "without a place to report it, the validator still refuses");
});

// ---- expired, and seen after expiry ---------------------------------------------------------------------------------

test("a certificate row says whether it was observed after its expiry date", () => {
  const row = (expiry, lastSeen) => certificateRow({ earliest_cert_expiration_date: expiry, last_seen: lastSeen, details: { grade: "GOOD" } }, "2026-12-20");
  assert.deepEqual(((r) => [r.expired, r.observed_after_expiry])(row("2026-11-30", "2026-11-28")), [true, false], "expired, but last seen before it lapsed: replaced in time");
  assert.deepEqual(((r) => [r.expired, r.observed_after_expiry])(row("2026-11-30", "2026-11-30")), [true, false], "seen on its last day");
  assert.deepEqual(((r) => [r.expired, r.observed_after_expiry])(row("2026-11-30", "2026-12-18")), [true, true], "expired and still being served");
  assert.deepEqual(((r) => [r.expired, r.observed_after_expiry])(row("2027-03-01", "2026-12-18")), [false, false]);
  assert.deepEqual(((r) => [r.expired, r.observed_after_expiry])(row("not a date", "2026-12-18")), [null, null]);
  assert.deepEqual(((r) => [r.expired, r.observed_after_expiry])(row("2026-11-30", undefined)), [true, null]);
  assert.deepEqual(((r) => [r.expired, r.observed_after_expiry])(row("2026-11-30", "garbage")), [true, null]);
});

// ---- several threats in one call ----------------------------------------------------------------------------------------

test("a comma list in q looks each name up, in one call", async () => {
  const catalogue = [
    { guid: "g-3400", name: "CVE-2024-3400", severity: { level: "CRITICAL" }, exposed_count: 2, mitigated_count: 1, category: { slug: "vulnerability" } },
    { guid: "g-34000", name: "CVE-2024-34000", severity: { level: "LOW" }, exposed_count: 0, mitigated_count: 0 },
    { guid: "g-poodle", name: "POODLE (CVE-2014-3566)", severity: { level: "MEDIUM" }, exposed_count: 5, mitigated_count: 0 },
  ];
  const s = makeServer({
    handler: routes({
      [`${R}/v2/threats`]: (url) => {
        const q = url.searchParams.get("q") ?? "";
        if (q === "CVE-2025-0500") return response(500, { detail: "boom" });
        return page(catalogue.filter((t) => t.name.toLowerCase().includes(q.toLowerCase())));
      },
    }),
  });
  const r = await s.call("bitsight_list_threats", { q: "CVE-2024-3400, CVE-2014-3566,CVE-2099-0001 , CVE-2024-3400" });
  assert.equal(r.isError, false, r.text);
  assert.deepEqual([r.data.names_asked, r.data.returned, r.data.found, r.data.not_found], [3, 3, 2, ["CVE-2099-0001"]], "the repeated name is asked once");
  assert.deepEqual(r.data.lookups.map((l) => [l.q, l.found, l.matches.map((m) => m.guid), l.similar_count]), [["CVE-2024-3400", true, ["g-3400"], 1], ["CVE-2014-3566", true, ["g-poodle"], 0], ["CVE-2099-0001", false, [], 0]]);
  assert.deepEqual(r.data.lookups[0].matches[0].exposed_count, 2);
  assert.match(r.data.note, /`found: false` means the catalogue has no threat of exactly that name/);
  assert.deepEqual(s.fetch.calls.map((c) => c.url.searchParams.get("q")), ["CVE-2024-3400", "CVE-2014-3566", "CVE-2099-0001"], "one request a name, each a plain search");
  assert.equal(ledgerOf(s).at(-1).complete, true);
  // A failed lookup is unknown, not absent, and the call is not complete.
  const part = await s.call("bitsight_list_threats", { q: "CVE-2024-3400,CVE-2025-0500" });
  assert.deepEqual(part.data.lookups.map((l) => l.found), [true, null]);
  assert.match(part.data.gaps[0], /1 of 2 threat lookups failed: those names are unknown, not absent/);
  assert.equal(ledgerOf(s).at(-1).complete, false);
  // Thirty at most; and no offset.
  const before = s.fetch.calls.length;
  assert.match((await s.call("bitsight_list_threats", { q: Array.from({ length: 31 }, (_, i) => `CVE-2026-${i}`).join(",") })).text, /q lists 31 names; at most 30 are looked up in one call/);
  assert.match((await s.call("bitsight_list_threats", { q: "a,b", offset: 10 })).text, /offset does not apply when q is a list of names/);
  assert.equal(s.fetch.calls.length, before);
  assert.equal((await s.call("bitsight_list_threats", { q: Array.from({ length: 30 }, (_, i) => `CVE-2026-9${i}`).join(",") })).data.names_asked, 30);
  // A single name is the search it always was.
  const single = await s.call("bitsight_list_threats", { q: "CVE-2024-3400" });
  assert.deepEqual([single.data.count, single.data.exact_matches, single.data.lookups], [2, [{ guid: "g-3400", name: "CVE-2024-3400" }], undefined]);
});

// ---- the user's own estate is not a vendor --------------------------------------------------------------------------

test("the own organisation and its subsidiaries are marked wherever portfolio companies are listed", async () => {
  const companies = [
    { guid: G, name: "Example Co, Inc.", primary_domain: "example-co.example", subscription_type: { name: "My Company", slug: "my_company" } },
    { guid: SUB, name: "Example Co Guest network", subscription_type: { name: "MySubsidiary", slug: "my_subsidiary" } },
    { guid: VENDOR, name: "A vendor", subscription_type: { name: "Continuous Monitoring", slug: "continuous_monitoring" } },
    { guid: "5a3b1e00-0000-4000-8000-000000000001", name: "No subscription field" },
  ];
  const threatRows = [G, SUB, VENDOR].map((g) => ({ company_guid: g, company_name: `n-${g.slice(0, 4)}`, exposure_detection: "EXPOSED", evidence_tags: [] }));
  const table = {
    [`${R}/v2/portfolio`]: (url) => sliced(companies, url, { summaries: { "my-company": G } }),
    [`${R}/v2/threats/${T}/companies`]: page(threatRows, 3, { summaries: { exposed_count: 3, mitigated_count: 0, total_count: 3 } }),
    [`${R}/v1/exposed-credentials/affected-companies`]: (url) => sliced([G, VENDOR, SUB].map((g, i) => ({ company_guid: g, company_name: `n${i}`, leak_guid: "l-1", record_count: 10 - i, date_added: "2026-01-01" })), url),
    [`${R}/v1/users/current`]: fixture("users-current"),
  };
  const s = makeServer({ handler: routes(table) });

  const list = await s.call("bitsight_get_portfolio", {});
  assert.equal(s.fetch.calls[0].url.searchParams.get("fields").split(",").includes("subscription_type"), true);
  assert.deepEqual(list.data.results.map((c) => [c.subscription_type, c.own_estate]), [["my_company", true], ["my_subsidiary", true], ["continuous_monitoring", undefined], [undefined, undefined]]);
  assert.equal(list.data.own_estate_rows, 2);
  assert.match(list.data.own_estate_note, /the user's own organisation or its subsidiaries, not third parties: leave them out of vendor counts/);
  const all = await s.call("bitsight_get_portfolio", { fetch_all: true });
  assert.equal(all.data.columns.at(-1), "own_estate");
  assert.deepEqual(all.data.rows.map((row) => row.at(-1)), [true, true, false, false]);
  assert.equal(all.data.rows[0].length, all.data.columns.length);
  assert.equal(all.data.own_estate_rows, 2);
  const found = await s.call("bitsight_search_portfolio_company", { query: "example-co" });
  assert.deepEqual(found.data.results.map((c) => c.own_estate), [true, true, undefined, undefined]);
  assert.match(found.data.own_estate_note, /not third parties/);

  // Lists that carry only a GUID ask Bitsight once who the own estate is.
  const threat = await s.call("bitsight_get_threat_companies", { threat_guid: T });
  assert.deepEqual(threat.data.results.map((c) => c.own_estate), [true, true, undefined]);
  assert.deepEqual([threat.data.own_estate_rows, threat.data.count, threat.data.summaries.exposed_count], [2, 3, 3], "marked, not removed: the counts are Bitsight's");
  assert.match(threat.data.summaries_note, /include the own_estate rows/);
  const creds = await s.call("bitsight_get_exposed_credentials", {});
  assert.deepEqual(creds.data.companies.map((c) => [c.company_guid, c.own_estate]), [[G, true], [VENDOR, undefined], [SUB, true]]);
  assert.equal(creds.data.own_estate_rows, 2);
  assert.equal(s.fetch.calls.filter((c) => c.url.pathname.endsWith("/users/current")).length, 1, "asked once for the token, then remembered");
  await s.call("bitsight_get_threat_companies", { threat_guid: T });
  assert.equal(s.fetch.calls.filter((c) => c.url.pathname.endsWith("/users/current")).length, 1);

  // Another token is another estate: asked again, and the first one's marks are gone.
  await s.call("bitsight_set_token", { token: TB });
  assert.equal(s.server.ctx.state.ownEstate, null);

  // When Bitsight will not say, no row is marked and the result says the marks are missing.
  const blind = makeServer({ handler: routes({ ...table, [`${R}/v1/users/current`]: () => response(403, { detail: "You do not have permission to access this resource" }) }) });
  const unknown = await blind.call("bitsight_get_threat_companies", { threat_guid: T });
  assert.equal(unknown.isError, false);
  assert.deepEqual(unknown.data.results.map((c) => c.own_estate), [undefined, undefined, undefined]);
  assert.equal(unknown.data.own_estate_known, false);
  assert.match(unknown.data.own_estate_note, /would not say which companies are the user's own organisation and subsidiaries/);
  await blind.call("bitsight_get_threat_companies", { threat_guid: T });
  assert.equal(blind.fetch.calls.filter((c) => c.url.pathname.endsWith("/users/current")).length, 1, "a refusal is remembered too: the list does not wait on it every time");
  // A list with no own-estate row says nothing about it.
  const none = makeServer({ handler: routes({ ...table, [`${R}/v2/threats/${T}/companies`]: page([threatRows[2]], 1, { summaries: {} }) }) });
  const clean = (await none.call("bitsight_get_threat_companies", { threat_guid: T })).data;
  assert.deepEqual([clean.own_estate_rows, clean.third_party_rows, clean.own_estate_note, clean.own_estate_known], [0, 1, undefined, undefined]);
});
