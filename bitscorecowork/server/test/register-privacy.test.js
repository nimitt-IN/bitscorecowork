"use strict";
/**
 * Nothing from the user's Bitsight portfolio goes to bitscore.in. A model can put one of
 * the user's suppliers into any free text a tool accepts. These tests hold the three
 * defences: no free-text argument where a closed list will do, a narrow charset where free
 * text is needed, and a tripwire that refuses any value matching a company the server has
 * read from Bitsight in this session.
 */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { response, makeServer, SENTINEL } = require("./helpers");
const { createSeen, REFUSAL, MAX_ENTRIES } = require("../lib/seen");
const { topicWords } = require("../lib/validate");
const { TOOLS, SERVER_INSTRUCTIONS, INSTRUCTIONS_MAX_CHARS, buildInstructions } = require("../lib/mcp");

const G = "a940bb61-33c4-42c9-9231-c8194c305db3";
const R = "/ratings";
const TB = "b".repeat(40);
const page = (results, count = results.length) => ({ links: { next: null, previous: null }, count, results });
const bitscoreCalls = (s) => s.fetch.calls.filter((c) => c.url.host === "www.bitscore.in");
const registerOk = () => response(200, { text: "An answer (verified 2026-12-01).", data: { schema_version: "2.0", headlines: [], instruments: [], findings: [], obligations: [] } });

// ---- 1. The headline wire has no free-text argument ---------------------------------------------------

test("the headline wire takes two closed lists and nothing else", async () => {
  const tool = TOOLS.find((t) => t.name === "bitscore_cyber_weather_headlines");
  assert.deepEqual(Object.keys(tool.inputSchema.properties), ["region", "type"]);
  for (const spec of Object.values(tool.inputSchema.properties)) assert.ok(Array.isArray(spec.enum));
  const s = makeServer({ handler: registerOk });
  for (const args of [{ vendor: "Acme Supplies" }, { region: "india", vendor: "acme" }, { q: "acme" }, { company: "acme" }]) {
    const r = await s.call("bitscore_cyber_weather_headlines", args);
    assert.equal(r.isError, true, JSON.stringify(args));
    assert.match(r.text, /Unknown argument .* This tool takes: region, type\./);
  }
  assert.match((await s.call("bitscore_cyber_weather_headlines", { region: "Acme Supplies" })).text, /region must be one of/);
  assert.equal(s.fetch.calls.length, 0, "nothing was sent for any of them");
  assert.equal((await s.call("bitscore_cyber_weather_headlines", { region: "india", type: "breach" })).isError, false);
  assert.deepEqual([...bitscoreCalls(s)[0].url.searchParams.keys()], ["region", "type"]);
});

test("every string a bitscore_* tool accepts is a closed list, a checked format, or topic words", () => {
  // The audit, as a test: a new free-text argument on a bitscore_* tool fails here until it
  // is deliberately classified.
  const kinds = [];
  const walk = (name, schema) => {
    for (const [key, spec] of Object.entries(schema.properties ?? {})) {
      if (spec.type === "object") walk(`${name}.${key}`, spec);
      else if (spec.enum || spec._enum) kinds.push([`${name}.${key}`, "enum"]);
      else if (spec.type === "string") kinds.push([`${name}.${key}`, spec._topic ? "topic" : spec._slug ? "slug" : spec._datetime ? "datetime" : "FREE TEXT"]);
    }
  };
  for (const t of TOOLS) if (t.source === "bitscore.in") walk(t.name, t.inputSchema);
  const notEnum = kinds.filter(([, kind]) => kind !== "enum");
  assert.deepEqual(notEnum, [
    ["bitscore_incident_deadlines.india.noticed_at", "datetime"],
    ["bitscore_incident_deadlines.india.occurred_at", "datetime"],
    ["bitscore_incident_deadlines.global.aware_at", "datetime"],
    ["bitscore_incident_deadlines.global.decided_at", "datetime"],
    ["bitscore_get_instrument.id", "slug"],
    ["bitscore_get_instrument.query", "topic"],
  ]);
  const listed = makeServer({ env: {} }).server.listed.find((t) => t.name === "bitscore_get_instrument");
  assert.equal(listed.inputSchema.properties.query.description, "Sent to bitscore.in: topic words only; never a company, vendor or domain name.");
});

// ---- 2. The one free-text argument ------------------------------------------------------------------------

test("the instrument search takes topic words and reference fragments, and nothing that looks like an identity", async () => {
  for (const ok of ["outsourcing", "incident reporting", "CSCRF", "2024/113", "846", "RBI/DPSS/2026-27/475", "ITD-1", "payment system operators", "  cloud   adoption  "]) {
    assert.equal(topicWords(ok), ok.trim().replace(/\s+/g, " "), ok);
  }
  const s = makeServer({ handler: registerOk });
  for (const [value, pattern] of [
    ["x.com", /looks like a domain name, a hostname or an IP address/],
    ["www.acme-supplies.example", /looks like a domain name/],
    ["acme supplies ltd.", /looks like a domain name/],
    ["192.0.2.10", /looks like a domain name, a hostname or an IP address/],
    ["2001:db8::1", /looks like a domain name, a hostname or an IP address/],
    ["ciso@acme.example", /looks like an email address/],
    [G, /looks like a GUID or an identifier/],
    [`company ${G.toUpperCase()}`, /looks like a GUID/],
    ["0123456789abcdef0123456789abcdef", /looks like a GUID or an identifier/],
    ["Acme & Sons", /letters, digits, spaces, hyphens and slashes only/],
    ["acme_supplies", /letters, digits, spaces, hyphens and slashes only/],
    ["G.S.R. 846(E)", /For a reference number, give a part without dots, such as 2024\/113/],
    ["Société Générale", /letters, digits, spaces, hyphens and slashes only/],
    ["what are the outsourcing rules that apply to a mid-sized NBFC in India", /at most 60 characters/],
  ]) {
    const r = await s.call("bitscore_get_instrument", { query: value });
    assert.equal(r.isError, true, value);
    assert.match(r.text, pattern, value);
    assert.match(r.text, /^Error: query /);
    assert.ok(!r.text.includes(value) || value.length < 4, "the refused value is not repeated");
  }
  assert.equal(s.fetch.calls.length, 0, "a refused search never reaches bitscore.in");
  // A register id is a slug, and a GUID happens to be made of a slug's characters.
  for (const id of [G, `x-${G}`, "0123456789abcdef0123456789abcdef"]) {
    assert.match((await s.call("bitscore_get_instrument", { id })).text, /^Error: id looks like a GUID, not a register id/);
  }
  assert.equal(s.fetch.calls.length, 0);
  const ok = await s.call("bitscore_get_instrument", { query: "2024/113", issuer: "SEBI" });
  assert.equal(ok.isError, false);
  assert.deepEqual(JSON.parse(bitscoreCalls(s)[0].body), { query: "2024/113", issuer: "SEBI" });
});

// ---- 3. The tripwire --------------------------------------------------------------------------------------

const MARK = {
  company: "Zentravia Logistics Ltd",
  short: "Zentravia",
  domain: "zentravia-logistics.example",
  guid: "5ec4e7c0-1111-4222-8333-00000000beef",
  dependent: "Quillfeather Hosting",
  dependentGuid: "7a7a7a7a-1111-4222-8333-00000000cafe",
};
/** A Bitsight tenant whose every company-bearing endpoint names the marker company. */
function tenant(url) {
  if (url.host === "www.bitscore.in") return registerOk();
  const p = url.pathname.replace(R, "");
  if (p === "/v1/users/current") return response(200, { customer: { name: "Marker Customer Account", my_company_guid: MARK.guid, my_company_subsidiaries: [] } });
  if (/\/v1\/insights$|\/v1\/tiers$|\/infrastructure\/reasons\/$/.test(p)) return response(200, []);
  if (/^\/v1\/companies\/[^/]+$/.test(p)) return response(200, { guid: MARK.guid, name: MARK.company, shortname: MARK.short, primary_domain: MARK.domain, ratings: [] });
  // The catalogues name technology (not remembered); the companies that depend on one are company rows.
  if (/\/(providers|products)$/.test(p)) return response(200, { count: 1, results: [{ provider_guid: G, provider_name: "Apache Access Domain", product_guid: "p-1", product_name: "A product" }] });
  if (/\/(providers|products)\/[^/]+\/companies$/.test(p)) return response(200, { count: 2, results: [{ company_guid: MARK.dependentGuid, company_name: MARK.dependent }, { company_guid: MARK.guid, company_name: MARK.company }] });
  if (p === "/v1/breach-intel/events") return response(200, page([{ guid: "e-1", date: "2026-12-01", companies: [{ guid: MARK.guid, name: MARK.company, domain: MARK.domain }], countries: [] }]));
  if (p === "/v1/threats/attestations/") return response(200, page([{ threat: { guid: "t-1", name: "CVE-2026-0001" }, company: { guid: MARK.guid, name: MARK.company }, attestation: { slug: "UNREVIEWED" }, created_time: "2026-01-01" }]));
  const row = { guid: MARK.guid, name: MARK.company, primary_domain: MARK.domain, company_guid: MARK.guid, company_name: MARK.company, leak_guid: "l-1", record_count: 1, date_added: "2026-01-01", rating: 700 };
  return response(200, { ...page([row]), summaries: { "my-company": MARK.guid }, findings_risk_vector_counts: [], industries: [], statuses: [], ratings: {}, risk_vector_averages: [] });
}
const LEARNERS = [
  ["bitsight_get_portfolio", {}],
  ["bitsight_get_portfolio", { fetch_all: true }],
  ["bitsight_search_portfolio_company", { query: "zen" }],
  ["bitsight_get_company_details", { company_guid: G }],
  ["bitsight_whoami", {}],
  ["bitsight_get_alerts", {}],
  ["bitsight_get_threat_companies", { threat_guid: G }],
  ["bitsight_get_exposed_credentials", {}],
  ["bitsight_get_breach_events", {}],
  ["bitsight_get_threat_attestations", {}],
  ["bitsight_get_service_providers", { provider_guid: G }],
  ["bitsight_get_product_dependencies", { product_guid: G }],
];

test("a company, domain or GUID read from Bitsight is refused by every bitscore_* tool, and nothing is sent", async () => {
  for (const [learner, learnArgs] of LEARNERS) {
    const s = makeServer({ handler: tenant });
    assert.equal((await s.call(learner, learnArgs)).isError, false, learner);
    // The only free-text argument: every way of writing the company that the charset allows.
    for (const value of [MARK.company.replace(" Ltd", ""), MARK.company, MARK.short, MARK.short.toUpperCase(), `news about ${MARK.short} this week`, "zentravia-logistics", `${MARK.short}/2026`]) {
      const r = await s.call("bitscore_get_instrument", { query: value });
      assert.equal(r.isError, true, `${learner}: ${value}`);
      assert.ok(r.text.startsWith(`Error: ${REFUSAL} [evidence E`), `${learner}: ${value}`);
    }
    // And the register id, the only other string that is not a closed list or a time.
    for (const id of [MARK.short.toLowerCase(), "zentravia-logistics", MARK.guid]) {
      assert.match((await s.call("bitscore_get_instrument", { id })).text, /matches a company in your Bitsight data|id must be a register id|id looks like a GUID/, id);
    }
    assert.deepEqual(bitscoreCalls(s), [], `${learner}: no request to bitscore.in was made`);
    // A refused call to bitscore.in is on the record, as a failure with nothing sent.
    const refusals = s.server.ctx.ledger.list().filter((e) => e.source === "bitscore.in");
    assert.ok(refusals.length >= 7);
    assert.ok(refusals.every((e) => e.ok === false && e.upstream.length === 0 && e.gaps[0] === "arguments refused: nothing sent"), "refused, and nothing sent");
    assert.ok(!JSON.stringify(refusals).toLowerCase().includes("zentravia"), "the ledger does not hold the refused value");
    // Ordinary use is untouched.
    assert.equal((await s.call("bitscore_get_instrument", { query: "outsourcing" })).isError, false, learner);
    assert.equal((await s.call("bitscore_get_instrument", { id: "sebi-cscrf" })).isError, false, learner);
  }
});

test("driving every bitscore_* tool after the portfolio has been read sends none of its names, domains or GUIDs", async () => {
  const s = makeServer({ handler: tenant });
  for (const [learner, args] of [...LEARNERS, ["bitsight_get_service_providers", {}], ["bitsight_get_product_dependencies", {}]]) await s.call(learner, args);
  assert.ok(s.server.ctx.seen.size().names >= 3);
  const markers = [MARK.company, MARK.short, MARK.domain, MARK.guid, MARK.dependent, "Quillfeather", MARK.dependentGuid];
  for (const catalogueWord of ["apache", "access", "domain", "apache access domain"]) assert.equal(s.server.ctx.seen.matches(catalogueWord), false, "the provider catalogue teaches nothing");
  const tools = TOOLS.filter((t) => t.source === "bitscore.in");
  assert.equal(tools.length, 6);
  let attempts = 0;
  for (const t of tools) {
    // Every string-typed argument, at any depth, is tried with every marker; enums and
    // flags are tried too, to show a marker cannot ride in through them either.
    const paths = [];
    const walk = (schema, prefix) => {
      for (const [key, spec] of Object.entries(schema.properties ?? {})) {
        if (spec.type === "object") walk(spec, [...prefix, key]);
        else paths.push([...prefix, key]);
      }
      for (const flag of schema._flags ?? []) paths.push([...prefix, flag]);
    };
    walk(t.inputSchema, []);
    const base = { bitscore_incident_deadlines: { india: { sector: "sebi" } }, bitscore_cscrf_category: { entity_type: "mii" } }[t.name] ?? {};
    for (const path of [...paths, ["vendor"], ["q"], ["company"]]) {
      for (const marker of markers) {
        for (const value of [marker, marker.toLowerCase(), `${marker} outsourcing`, marker.replace(/[^A-Za-z0-9 /-]/g, " ")]) {
          const args = JSON.parse(JSON.stringify(base));
          let at = args;
          for (const key of path.slice(0, -1)) at = at[key] ??= {};
          at[path.at(-1)] = value;
          await s.call(t.name, args);
          attempts += 1;
        }
      }
    }
    // The tool as it is meant to be used still works.
    const plain = { bitscore_incident_deadlines: { india: { sector: "sebi" } }, bitscore_cscrf_category: { entity_type: "mii" }, bitscore_get_instrument: { query: "incident reporting" } }[t.name] ?? {};
    assert.equal((await s.call(t.name, plain)).isError, false, t.name);
  }
  assert.ok(attempts > 1500, `${attempts} attempts`);
  const sent = bitscoreCalls(s);
  assert.ok(sent.length >= 6, "the plain calls went out");
  const needles = [...markers, "zentravia", "quillfeather", "5ec4e7c0", "7a7a7a7a", "Marker Customer", SENTINEL].map((m) => m.toLowerCase());
  for (const c of sent) {
    const wire = `${c.url.href} ${JSON.stringify(c.headers)} ${c.body ?? ""}`.toLowerCase();
    for (const needle of needles) assert.ok(!wire.includes(needle), `bitscore.in was sent "${needle}": ${wire.slice(0, 160)}`);
  }
});

test("the tripwire cannot be made to block ordinary words, and holds nothing across a token change", async () => {
  const seen = createSeen({ extraTopicWords: ["commercial-bank", "stock-broker"] });
  seen.learn("/v2/portfolio", page([
    { guid: "11111111-2222-4333-8444-555555555555", name: "Insurance", primary_domain: "insurance.example" },
    { guid: "11111111-2222-4333-8444-555555555556", name: "Global Payments Inc", primary_domain: "payments.example" },
    { guid: "11111111-2222-4333-8444-555555555557", name: "Bank of India", primary_domain: "bank.example" },
    { guid: "11111111-2222-4333-8444-555555555558", name: "Exchange", primary_domain: "exchange.example" },
    { guid: "11111111-2222-4333-8444-555555555559", name: "AB", primary_domain: "ab.example" },
    { guid: "11111111-2222-4333-8444-55555555555a", name: "Acme", primary_domain: "acme.example" },
    { guid: "11111111-2222-4333-8444-55555555555b", name: "Northwind Systems Limited", primary_domain: "nwsl.example" },
    { guid: "11111111-2222-4333-8444-55555555555c", name: "The Cloud Security Company", primary_domain: "csc.example" },
    { guid: "11111111-2222-4333-8444-55555555555d", name: "United Outsourcing Services", primary_domain: "uos.example" },
    { guid: "11111111-2222-4333-8444-55555555555e", name: "Stock Broker", primary_domain: "sb.example" },
  ]));
  for (const ordinary of ["insurance", "insurance regulation", "global payments", "payments", "bank", "banking in india", "exchange", "stock exchange", "cloud security", "outsourcing", "united kingdom", "outsourcing services", "stock broker", "commercial bank", "AB testing", "acmeology", "north", "systems", "limited", "2024/113"]) {
    assert.equal(seen.matches(ordinary), false, `"${ordinary}" must stay usable`);
  }
  // Short names are not captured (under five characters), so they block nothing.
  assert.equal(seen.matches("acme"), false);
  for (const theirs of ["Northwind Systems Limited", "northwind systems", "NORTHWIND", "about northwind systems rules", "northwind-systems", "nwsl.example", "www.nwsl.example", "11111111-2222-4333-8444-55555555555B", "acme.example", "insurance.example"]) {
    assert.equal(seen.matches(theirs), true, `"${theirs}" is theirs`);
  }
  assert.equal(seen.matches("northwinds"), false, "whole words only");
  assert.equal(seen.anyMatch({ a: { b: ["x", { c: "Northwind Systems" }] } }), true);
  assert.equal(seen.anyMatch({ a: 5, b: true, c: null }), false);
  // Names come only from company rows: a threat, a leak or a product teaches nothing.
  const other = createSeen();
  other.learn("/v2/threats", page([{ guid: "11111111-2222-4333-8444-555555555555", name: "Heartbleed" }]));
  other.learn("/v1/exposed-credentials/leaks", page([{ guid: "x", name: "LinkedIn" }]));
  other.learn("/v1/companies/abc/findings", page([{ name: "Zentravia" }]));
  other.learn("/v1/industries", { industries: [{ name: "Technology", slug: "technology" }] });
  assert.deepEqual(other.size(), { names: 0, domains: 0, guids: 0 });
  // Bounded.
  const many = createSeen();
  many.learn("/v2/portfolio", page(Array.from({ length: 9_000 }, (_, i) => ({ guid: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`, name: `Zzcompany${i}x`, primary_domain: `zzdomain${i}.example` }))));
  const sizes = many.size();
  assert.ok(sizes.names <= MAX_ENTRIES && sizes.domains <= MAX_ENTRIES && sizes.guids <= MAX_ENTRIES, JSON.stringify(sizes));
  // A body of the wrong kind teaches nothing and breaks nothing.
  for (const junk of [null, 5, "x", [], { results: [null, 5, "x", { name: 7, primary_domain: {}, guid: [] }] }]) many.learn("/v2/portfolio", junk);

  // Cleared when the token changes; never in a result, the ledger or a log.
  // (The second token's portfolio does not hold the company: its names are read afresh.)
  let second = false;
  const s = makeServer({
    handler: (url) => (url.host === "www.bitscore.in" ? registerOk() : second && url.pathname.endsWith("/v2/portfolio") ? response(200, page([{ guid: "99999999-2222-4333-8444-555555555555", name: "Another Tenant Vendor" }])) : tenant(url)),
  });
  await s.call("bitsight_get_portfolio", {});
  assert.match((await s.call("bitscore_get_instrument", { query: MARK.short })).text, /matches a company in your Bitsight data/);
  second = true;
  await s.call("bitsight_set_token", { token: TB });
  assert.deepEqual(s.server.ctx.seen.size(), { names: 0, domains: 0, guids: 0 });
  assert.equal((await s.call("bitscore_get_instrument", { query: MARK.short })).isError, false, "another tenant's names are not this one's");
  const ledger = await s.call("bitscore_evidence_ledger", {});
  assert.ok(!JSON.stringify([ledger, s.logged]).toLowerCase().includes("zentravia"));
});

test("a call still running when the token changes teaches the new tenant's tripwire nothing", async () => {
  let release;
  const gate = new Promise((resolve) => (release = resolve));
  const s = makeServer({
    handler: async (url, init) => {
      if (url.host === "www.bitscore.in") return registerOk();
      if (url.searchParams.get("limit") === "1") return response(200, page([]));
      if (String(init.headers.Authorization).includes(Buffer.from(`${SENTINEL}:`).toString("base64"))) await gate;
      return tenant(url);
    },
  });
  const pending = s.call("bitsight_get_portfolio", { limit: 50 });
  await new Promise((resolve) => setTimeout(resolve, 5));
  await s.call("bitsight_set_token", { token: TB });
  release();
  await pending;
  assert.deepEqual(s.server.ctx.seen.size(), { names: 0, domains: 0, guids: 0 });
});

// ---- 4. The instructions --------------------------------------------------------------------------------------

test("the instructions say it in so many words, and still fit", () => {
  assert.ok(SERVER_INSTRUCTIONS.includes("Never pass a company, vendor, supplier or domain name, or anything from Bitsight data, to a bitscore_* tool."));
  assert.ok(SERVER_INSTRUCTIONS.length <= INSTRUCTIONS_MAX_CHARS, `${SERVER_INSTRUCTIONS.length} characters`);
  assert.ok(buildInstructions(`/${"d".repeat(289)}/INDEX.md`).length <= INSTRUCTIONS_MAX_CHARS, "with the longest path that is ever quoted");
  assert.ok(buildInstructions(`/${"d".repeat(400)}/INDEX.md`).length <= INSTRUCTIONS_MAX_CHARS);
});
