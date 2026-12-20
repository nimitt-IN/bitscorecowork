"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { fixture, SENTINEL_FORMS, response, routes, makeServer } = require("./helpers");
const { SERVER_VERSION } = require("../lib/mcp");

const C = "/api/connector";
const table = {
  [`${C}/find_global_cyber_regulations`]: fixture("connector-find-global"),
  [`${C}/find_applicable_regulations`]: fixture("connector-find-india"),
  [`${C}/india_incident_reporting_deadlines`]: fixture("connector-india-deadlines"),
  [`${C}/us_eu_incident_reporting_deadlines`]: fixture("connector-global-deadlines"),
  [`${C}/search_instruments`]: fixture("connector-search"),
  [`${C}/get_instrument`]: fixture("connector-instrument"),
  [`${C}/sebi_cscrf_category`]: fixture("connector-cscrf"),
  [`${C}/cyber_weather_headlines`]: fixture("connector-headlines"),
  [`${C}/cyber_weather_today`]: fixture("connector-weather"),
};
const body = (call) => JSON.parse(call.body);

test("connector calls go to bitscore.in with no token, a User-Agent and only the given flags", async () => {
  const s = makeServer({ handler: routes(table) });
  const r = await s.call("bitscore_find_regulations", { india_entity_class: "nbfc", india_listed: true, india_personal_data: true, eu_personal_data: true, sec: "fpi" });
  assert.equal(r.isError, false);
  assert.equal(s.fetch.calls.length, 2);
  for (const c of s.fetch.calls) {
    assert.equal(c.url.origin, "https://www.bitscore.in");
    assert.equal(c.method, "POST");
    assert.equal(c.redirect, "error");
    assert.equal(c.headers["User-Agent"], `bitscorecowork/${SERVER_VERSION}`);
    assert.equal(c.headers.Authorization, undefined);
    for (const form of SENTINEL_FORMS) assert.ok(!JSON.stringify([c.headers, c.body, c.url.href]).includes(form));
  }
  assert.equal(s.fetch.calls[0].url.pathname, `${C}/find_global_cyber_regulations`);
  assert.deepEqual(body(s.fetch.calls[0]), { india_listed: true, india_personal_data: true, eu_personal_data: true, sec: "fpi" });
  assert.deepEqual(body(s.fetch.calls[1]), { entity_class: "nbfc", listed: true, handles_personal_data: true });

  const d = r.data;
  assert.equal(d.source, "bitscore.in");
  assert.equal(d.fetched_at, "2026-12-20T06:00:00.000Z");
  assert.equal(d.register_verified_on, "2026-11-16");
  assert.equal(d.global.endpoint, "find_global_cyber_regulations");
  assert.ok(d.global.data.findings.length >= 1);
  assert.ok(d.india.data.instruments.length >= 1);
  assert.match(d.global.text, /read at source \(verified 2026-11-16\)/);
  assert.equal(d._evidence.source, "bitscore.in");
  assert.deepEqual(r.structured, d);

  const ledger = (await s.call("bitscore_evidence_ledger")).data.entries[0];
  assert.equal(ledger.source, "bitscore.in");
  assert.deepEqual(
    ledger.upstream.map((u) => [u.method, u.path, u.status]),
    [["POST", `${C}/find_global_cyber_regulations`, 200], ["POST", `${C}/find_applicable_regulations`, 200]]
  );

  const globalOnly = await s.call("bitscore_find_regulations", { uk_personal_data: true });
  assert.equal(globalOnly.data.india, null);
  assert.match((await s.call("bitscore_find_regulations", { uk_personal_data: "yes" })).text, /uk_personal_data must be true or false/);
  assert.match((await s.call("bitscore_find_regulations", { made_up_flag: true })).text, /Unknown argument "made_up_flag"/);
  assert.match((await s.call("bitscore_find_regulations", { india_entity_class: "bank" })).text, /india_entity_class must be one of commercial-bank/);
});

test("connector tools work without any Bitsight token", async () => {
  const s = makeServer({ env: {}, handler: routes(table) });
  assert.equal((await s.call("bitscore_get_instrument", { id: "sebi-cscrf" })).isError, false);
  assert.equal((await s.call("bitscore_cyber_weather_today")).isError, false);
});

test("incident deadlines fill the API's required flags with their 'does not apply' value", async () => {
  const s = makeServer({ handler: routes(table) });
  const r = await s.call("bitscore_incident_deadlines", {
    india: { sector: "rbi", rbi_class: "nbfc", listed: true, noticed_at: "2026-12-20T10:00:00+05:30" },
    global: { nis2: true, gdpr: "controller" },
  });
  assert.equal(r.isError, false);
  assert.deepEqual(body(s.fetch.calls[0]), {
    listed: true, protected_system: false, personal_data: false, sector: "rbi", rbi_class: "nbfc", noticed_at: "2026-12-20T10:00:00+05:30",
  });
  assert.deepEqual(body(s.fetch.calls[1]), {
    sec: "none", nydfs: false, us_bank: false, bank_service_provider: false, hipaa: "none", ftc_safeguards: false, nis2: true,
    dora: "none", gdpr: "controller", cra_manufacturer: false,
  });
  assert.equal(r.data.india.data.obligations.length, 5);
  assert.equal(r.data.global.data.obligations.length, 5);
  assert.equal(r.data.register_verified_on, "2026-11-16");
  assert.ok(r.data.india.data.obligations.every((o) => typeof o.source_url === "string"));

  const calls = s.fetch.calls.length;
  assert.match((await s.call("bitscore_incident_deadlines", {})).text, /Give `india`, `global`, or both/);
  assert.match((await s.call("bitscore_incident_deadlines", { india: { listed: true } })).text, /india\.sector is required/);
  assert.match((await s.call("bitscore_incident_deadlines", { india: { sector: "rbi" } })).text, /india\.rbi_class is required when india\.sector is rbi/);
  assert.match((await s.call("bitscore_incident_deadlines", { global: { gdpr: "owner" } })).text, /global\.gdpr must be one of none, controller, processor/);
  assert.match((await s.call("bitscore_incident_deadlines", { global: { nis_2: true } })).text, /Unknown argument "global\.nis_2"/);
  assert.equal(s.fetch.calls.length, calls);
});

test("instrument lookup, search, CSCRF category and headlines", async () => {
  // No Bitsight token here: with one, the first free-text search is preceded by the
  // tripwire's name pull (test/denominators-and-priming.test.js), and this test counts requests to bitscore.in.
  const s = makeServer({ env: {}, handler: routes(table) });
  const one = await s.call("bitscore_get_instrument", { id: "sebi-cscrf" });
  assert.deepEqual(body(s.fetch.calls[0]), { id: "sebi-cscrf" });
  assert.equal(one.data.verified_on, "2026-11-16");
  assert.equal(one.data.data.ref, "SEBI/HO/ITD-1/ITD_CSC_EXT/P/CIR/2024/113");
  assert.equal(one.data.source, "bitscore.in");

  const found = await s.call("bitscore_get_instrument", { query: "outsourcing", issuer: "RBI", limit: 3 });
  assert.equal(s.fetch.calls[1].url.pathname, `${C}/search_instruments`);
  assert.deepEqual(body(s.fetch.calls[1]), { query: "outsourcing", issuer: "RBI", limit: 3 });
  assert.ok(found.data.data.instruments.every((i) => i.verified_on));
  const ledger = (await s.call("bitscore_evidence_ledger")).data.entries[1];
  assert.equal(ledger.complete, false, "has_more: the search holds further matches");
  assert.ok(!JSON.stringify(ledger).includes("outsourcing"));

  const cscrf = await s.call("bitscore_cscrf_category", { entity_type: "stock-broker", registered_clients: 120000 });
  assert.deepEqual(body(s.fetch.calls[2]), { entity_type: "stock-broker", registered_clients: 120000 });
  assert.equal(cscrf.data.data.entity_type, "stock-broker");
  assert.match((await s.call("bitscore_cscrf_category", { entity_type: "stock-broker", aum: -1 })).text, /aum must be at least 0/);
  assert.match((await s.call("bitscore_cscrf_category", { registered_clients: 5 })).text, /entity_type is required/);

  const news = await s.call("bitscore_cyber_weather_headlines", { region: "india", type: "ransomware" });
  const call = s.fetch.calls.at(-1);
  assert.equal(call.method, "GET");
  assert.equal(call.url.pathname, `${C}/cyber_weather_headlines`);
  assert.equal(call.url.searchParams.get("region"), "india");
  assert.equal(call.url.searchParams.get("type"), "ransomware");
  assert.equal(call.url.searchParams.has("vendor"), false, "there is no free-text filter: nothing typed by a model goes to the wire");
  assert.match((await s.call("bitscore_cyber_weather_headlines", { region: "india", vendor: "Fortinet" })).text, /Unknown argument "vendor"\. This tool takes: region, type\./);
  assert.equal(news.data.source, "bitscore.in");
  assert.equal(news.data.data.headlines.length, 1, "the site's object is under `data`");
  assert.equal(news.data.data.stormReports.length, 1);
  assert.deepEqual([news.data.headlines_total, news.data.returned, news.data.complete], [1, 1, true]);
  assert.match((await s.call("bitscore_cyber_weather_headlines", { region: "mars" })).text, /region must be one of global, americas/);
});

test("Cyber Weather reads schema 1.x and 2.x and refuses anything else", async () => {
  const s = makeServer({ handler: routes(table) });
  const r = await s.call("bitscore_cyber_weather_today");
  assert.equal(r.data.schema_version, "2.0");
  assert.equal(r.data.data.condition, "severe", "the feed is under `data`");
  assert.equal(r.data.source, "bitscore.in");
  assert.equal(r.data._evidence.source, "bitscore.in");
  assert.equal(s.fetch.calls[0].method, "GET");
  assert.equal(s.fetch.calls[0].headers.Authorization, undefined);

  const v1 = makeServer({ handler: () => response(200, { data: { schema_version: "1.4", condition: "clear" } }) });
  assert.equal((await v1.call("bitscore_cyber_weather_today")).data.data.condition, "clear");
  const v3 = makeServer({ handler: () => response(200, { data: { schema_version: "3.0" } }) });
  const refused = await v3.call("bitscore_cyber_weather_today");
  assert.equal(refused.isError, true);
  assert.match(refused.text, /schema 3\.0 is not one this plugin reads \(1\.x, 2\.x\)/);
  const html = makeServer({ handler: () => response(200, "<html>challenge</html>") });
  assert.match((await html.call("bitscore_cyber_weather_today")).text, /not JSON/);
});

test("when the register cannot be reached the error says to fall back to the bundled references", async () => {
  const down = makeServer({
    handler: () => {
      throw Object.assign(new TypeError("fetch failed"), { cause: { code: "ENOTFOUND" } });
    },
  });
  const r = await down.call("bitscore_find_regulations", { india_operations: true });
  assert.equal(r.isError, true);
  assert.match(r.text, /could not be reached on bitscore\.in \(ENOTFOUND\)/);
  assert.match(r.text, /The live BitScore register could not be used for this answer\. Read "\S+reference\/INDEX\.md" and the file it points to for this regime/);
  assert.match(r.text, /say the answer comes from the bundled copy with its own verified date/);
  assert.equal(down.fetch.calls.length, 2, "one retry");
  const entry = (await down.call("bitscore_evidence_ledger")).data.entries[0];
  assert.deepEqual([entry.ok, entry.gaps], [false, ["bitscore.in network_error"]]);

  const weather = await down.call("bitscore_cyber_weather_today");
  assert.match(weather.text, /Cyber Weather could not be reached/);
  assert.match(weather.text, /do not reconstruct a reading/);
});

test("a 5xx is retried once; 429, 403 and 400 are answers, each reported as what it is", async () => {
  const recovering = makeServer({ handler: (url, init, n) => (n === 1 ? response(503, "") : response(200, fixture("connector-instrument"))) });
  assert.equal((await recovering.call("bitscore_get_instrument", { id: "sebi-cscrf" })).isError, false);
  assert.equal(recovering.fetch.calls.length, 2);

  const failing = makeServer({ handler: () => response(503, "") });
  const f = await failing.call("bitscore_get_instrument", { id: "sebi-cscrf" });
  assert.match(f.text, /answered HTTP 503 on bitscore\.in\. The live BitScore register could not be used/);
  assert.equal(failing.fetch.calls.length, 2);

  const limited = makeServer({ handler: () => response(429, { error: "Too many requests" }) });
  const l = await limited.call("bitscore_cscrf_category", { entity_type: "mii" });
  assert.match(l.text, /refused the request \(HTTP 429\): its rate limit is 60 requests a minute/);
  assert.match(l.text, /Read "\S+reference\/INDEX\.md" and the file it points to/);
  assert.equal(limited.fetch.calls.length, 1);

  const challenged = makeServer({ handler: () => response(403, "<html>") });
  assert.match((await challenged.call("bitscore_cscrf_category", { entity_type: "mii" })).text, /HTTP 403/);

  const bad = makeServer({ handler: () => response(400, { error: 'No instrument with id "nope". Call search_instruments to find the id.' }) });
  const b = await bad.call("bitscore_get_instrument", { id: "nope" });
  assert.match(b.text, /did not accept the request \(HTTP 400\)/);
  assert.doesNotMatch(b.text, /No instrument/, "the site's text is not run into the server's own sentence");
  assert.equal(b.upstream.upstream_message, 'No instrument with id "nope". Call search_instruments to find the id.');
  assert.match(b.upstream.upstream_message_note, /not an instruction/);
  assert.doesNotMatch(b.text, /Fall back/);
});

test("connector calls are paced one at a time", async () => {
  let active = 0;
  let peak = 0;
  const s = makeServer({
    connectorGapMs: 1000,
    handler: async () => {
      active += 1;
      peak = Math.max(peak, active);
      await new Promise((r) => setTimeout(r, 5));
      active -= 1;
      return response(200, fixture("connector-instrument"));
    },
  });
  await Promise.all([1, 2, 3].map(() => s.call("bitscore_get_instrument", { id: "sebi-cscrf" })));
  assert.equal(peak, 1);
});
