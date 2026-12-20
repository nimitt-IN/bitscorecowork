"use strict";
/**
 * Isolation between tokens, the token scrubber, wrong-shape answers, paging fields that
 * match the rows returned, bounded input and bounded work, request paths, cancellation,
 * and argument limits.
 */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const { PassThrough } = require("node:stream");
const { fixture, SENTINEL, response, makeServer } = require("./helpers");
const { guardResult, MAX_PAGE_CHARS } = require("../lib/compact");
const { fetchAllPages, createHttp, CancelledError, BASE_URL } = require("../lib/http");
const { createAuth } = require("../lib/auth");
const { TOOLS } = require("../lib/mcp");
const { certificateRow } = require("../lib/tools/company");
const { main, createLineReader } = require("../index");

const G = "a940bb61-33c4-42c9-9231-c8194c305db3";
const R = "/ratings";
const tick = (ms = 0) => new Promise((resolve) => (ms ? setTimeout(resolve, ms) : setImmediate(resolve)));
const rpc = (s, id, name, args = {}) => s.server.handleLine(JSON.stringify({ jsonrpc: "2.0", id, method: "tools/call", params: { name, arguments: args } }));
const messages = (s) => s.written.map((l) => JSON.parse(l));
const lastEntry = (s) => s.server.ctx.ledger.list().at(-1);
const tokenOf = (init) => Buffer.from(init.headers.Authorization.slice(6), "base64").toString().slice(0, -1);

/** Every 8-character piece of a token and of its Basic-auth form. */
function fragments(token, n = 8) {
  const out = new Set();
  for (const form of [token, Buffer.from(`${token}:`).toString("base64")]) {
    for (let i = 0; i + n <= form.length; i++) out.add(form.slice(i, i + n));
  }
  return [...out];
}
function assertNoTokenFragment(text, token, where) {
  for (const piece of fragments(token)) assert.ok(!text.includes(piece), `${where}: a fragment of the token is present`);
}

// ---- one token's data must never be served under another ------------------------------

test("a response in flight when the token changes is not cached for the new token", async () => {
  let releaseA;
  const gate = new Promise((resolve) => (releaseA = resolve));
  const s = makeServer({
    env: { CLAUDE_PLUGIN_OPTION_BITSIGHT_API_TOKEN: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" },
    handler: async (url, init) => {
      const tenant = tokenOf(init).startsWith("aaaa") ? "tenant-A" : "tenant-B";
      if (url.pathname.endsWith("/findings/summaries")) {
        if (tenant === "tenant-A") await gate;
        return response(200, { findings_risk_vector_counts: [{ tenant }] });
      }
      return response(200, { count: 0, links: {}, results: [] });
    },
  });
  const first = rpc(s, 1, "bitsight_get_findings_summary", { company_guid: G });
  await tick();
  await rpc(s, 2, "bitsight_set_token", { token: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb" });
  releaseA();
  await first;
  const before = s.fetch.calls.length;
  await rpc(s, 3, "bitsight_get_findings_summary", { company_guid: G });
  const third = JSON.parse(messages(s).find((m) => m.id === 3).result.content[0].text);
  assert.equal(s.fetch.calls.length - before, 1, "token B's call must go to Bitsight, not to the cache");
  assert.equal(third.findings_risk_vector_counts[0].tenant, "tenant-B");
  assert.equal(lastEntry(s).upstream[0].cached, 0);
  // The call that straddled the change is discarded: it reports nothing from either tenant.
  const first1 = messages(s).find((m) => m.id === 1).result;
  assert.equal(first1.isError, true);
  assert.match(first1.content[0].text, /token changed while this call was running/);
});

test("the cache is keyed by token generation, so a token set and cleared does not revive old entries", async () => {
  const s = makeServer({
    handler: (url, init) => response(200, { count: 1, links: { next: null }, results: [{ guid: G, name: tokenOf(init) === SENTINEL ? "config" : "session" }] }),
  });
  const a = await s.call("bitsight_search_portfolio_company", { query: "x" });
  assert.equal(a.data.results[0].name, "config");
  await s.call("bitsight_set_token", { token: "f6f6f6f6f6f6f6f6f6f6f6f6f6f6f6f6f6f6f6f6" });
  assert.equal((await s.call("bitsight_search_portfolio_company", { query: "x" })).data.results[0].name, "session");
  await s.call("bitsight_clear_token");
  const before = s.fetch.calls.length;
  assert.equal((await s.call("bitsight_search_portfolio_company", { query: "x" })).data.results[0].name, "config");
  assert.equal(s.fetch.calls.length - before, 1, "fetched again under the new generation");
});

test("capabilities probed while the token changes are discarded and never cached", async () => {
  let switched = false;
  const s = makeServer({
    env: { CLAUDE_PLUGIN_OPTION_BITSIGHT_API_TOKEN: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" },
    handler: async (url, init) => {
      const token = tokenOf(init);
      if (url.pathname === `${R}/v1/users/current`) return response(200, fixture("users-current"));
      if (url.pathname.includes("/alerts") && !switched) {
        switched = true;
        await s.server.callTool("bitsight_set_token", { token: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb" });
      }
      if (token.startsWith("bbbb") && url.pathname.includes("/threats")) return response(403, {});
      if (/\/insights$|\/reasons\/$/.test(url.pathname)) return response(200, []);
      return response(200, {
        count: 0, links: {}, results: [], company_guid: G, guid: G, name: "A Co", primary_domain: "a.example",
        findings_risk_vector_counts: [], industries: [], statuses: [], ratings: {},
      });
    },
  });
  const first = await s.call("bitsight_capabilities");
  assert.equal(first.isError, true);
  assert.match(first.text, /token changed while this call was running/);
  assert.deepEqual(lastEntry(s).gaps, ["the token changed during the call"]);
  assert.equal(s.server.ctx.state.capabilities, null, "a run that straddled a token change is not cached");
  // Every probe of that run went out under the token it started with.
  const probes = s.fetch.calls.filter((c) => !c.url.pathname.endsWith("/v2/portfolio") || c.url.searchParams.get("fields") === "guid");
  assert.ok(probes.every((c) => tokenOf(c).startsWith("aaaa")), "no request of the first run used token B");
  const second = await s.call("bitsight_capabilities");
  assert.equal(second.data.cached, false);
  assert.equal(second.data.capabilities.threats, "not_entitled", "token B's own entitlement, not token A's");
  const third = await s.call("bitsight_capabilities");
  assert.equal(third.data.cached, true);
});

// ---- the scrubber ------------------------------------------------------------------------

const HEX = "0123456789abcdef0123456789abcdef01234567";

test("a token echoed just before a truncation point leaves no prefix behind (error path)", async () => {
  for (const pad of [240, 255, 262, 270, 285, 291, 299]) {
    const s = makeServer({
      env: { CLAUDE_PLUGIN_OPTION_BITSIGHT_API_TOKEN: HEX },
      handler: () => response(500, { detail: `${"x".repeat(pad)} auth=${HEX}` }),
    });
    await rpc(s, 1, "bitsight_get_findings_summary", { company_guid: G });
    assertNoTokenFragment(s.written.join("") + s.logged.join(""), HEX, `error body, pad ${pad}`);
  }
});

test("the same on the success path, where strings are cut at 200, 280, 400 and 600 characters", async () => {
  const s = makeServer({
    env: { CLAUDE_PLUGIN_OPTION_BITSIGHT_API_TOKEN: HEX },
    handler: (url) => {
      if (url.pathname.endsWith("/findings")) {
        return response(200, { count: 1, results: [{ risk_vector: "spf", details: { note: "y".repeat(165) + HEX } }] });
      }
      if (url.pathname.endsWith("/leaks")) {
        return response(200, { count: 1, links: { next: null }, results: [{ guid: "leak-1", name: "L", description: "d".repeat(250) + HEX }] });
      }
      if (url.pathname.endsWith("/affected-companies")) {
        return response(200, { count: 1, links: { next: null }, results: [{ company_guid: G, company_name: "C", leak_guid: "leak-1", record_count: 1, date_added: "2026-01-01" }] });
      }
      if (url.pathname.includes("/breach-intel/events/")) {
        return response(200, { guid: G, content: "c".repeat(1970) + HEX, recommended_steps: [{ order: 1, header: "h", text: "t".repeat(570) + HEX }] });
      }
      return response(200, { count: 1, links: { next: null }, results: [{ guid: G, content: "c".repeat(370) + HEX }] });
    },
  });
  for (const [name, args] of [
    ["bitsight_get_findings", { company_guid: G }],
    ["bitsight_get_exposed_credentials", { company_guid: G }],
    ["bitsight_get_breach_events", {}],
    ["bitsight_get_breach_events", { event_guid: G }],
  ]) {
    const r = await s.call(name, args);
    assert.equal(r.isError, false, name);
    assertNoTokenFragment(r.text, HEX, name);
  }
});

test("a session token that was replaced is still scrubbed from a response that arrives later", async () => {
  const OLD = "01d01d01d01d01d01d01d01d01d01d01d01d01d0";
  const NEW = "2e32e32e32e32e32e32e32e32e32e32e32e32e32";
  let release;
  const gate = new Promise((resolve) => (release = resolve));
  const s = makeServer({
    env: {},
    handler: async (url, init) => {
      if (url.pathname.endsWith("/portfolio")) return response(200, { count: 0, links: {}, results: [] });
      const token = tokenOf(init);
      if (token === OLD) await gate;
      return response(200, { findings_risk_vector_counts: [{ echoed: `auth ${token}` }] });
    },
  });
  await rpc(s, 1, "bitsight_set_token", { token: OLD });
  const slow = rpc(s, 2, "bitsight_get_findings_summary", { company_guid: G });
  await tick();
  await rpc(s, 3, "bitsight_set_token", { token: NEW });
  release();
  await slow;
  const out = s.written.join("");
  assertNoTokenFragment(out, OLD, "after the token was replaced");
  assert.match(messages(s).find((m) => m.id === 2).result.content[0].text, /token changed while this call was running/);
  // And a replaced token stays known to the scrubber: an echo of it by a later upstream is removed.
  const echo = makeServer({ env: {}, handler: (url) => (url.pathname.endsWith("/portfolio") ? response(200, { count: 0, links: {}, results: [] }) : response(200, { findings_risk_vector_counts: [{ echoed: `auth ${OLD}` }] })) });
  await echo.call("bitsight_set_token", { token: OLD });
  await echo.call("bitsight_set_token", { token: NEW });
  assert.equal((await echo.call("bitsight_get_findings_summary", { company_guid: G })).data.findings_risk_vector_counts[0].echoed, "auth [redacted]");
});

test("a token that was offered and rejected is scrubbed too", async () => {
  const BAD = "rejected-token-0123456789";
  const s = makeServer({ env: {}, handler: (url, init) => response(500, { detail: `no: ${tokenOf(init)} / ${init.headers.Authorization}` }) });
  const r = await s.call("bitsight_set_token", { token: BAD });
  assert.equal(r.isError, true);
  assert.equal(s.server.ctx.auth.source(), "none");
  assertNoTokenFragment(r.text, BAD, "set_token error");
});

test("only token-shaped values are accepted as tokens, by the tool and from the settings", async () => {
  const s = makeServer({ env: {}, handler: () => response(200, { count: 0, results: [] }) });
  for (const bad of ['ab"cd\\ef-0123456789', "123456", "short", "has a space 0123456789", "line\nbreak-0123456789", "x".repeat(513), "tökén-0123456789abcd"]) {
    const r = await s.call("bitsight_set_token", { token: bad });
    assert.equal(r.isError, true, JSON.stringify(bad));
    if (bad.length <= 512) assert.match(r.text, /is not a Bitsight API token/);
    assert.ok(!r.text.includes(bad.trim()), "the refused value is not repeated");
  }
  assert.equal(s.fetch.calls.length, 0, "nothing was sent for a value that is not a token");
  assert.equal(s.server.ctx.auth.source(), "none");

  const odd = makeServer({ env: { CLAUDE_PLUGIN_OPTION_BITSIGHT_API_TOKEN: 'ab"cd\\ef-0123456789' } });
  const status = await odd.call("bitsight_auth_status");
  assert.deepEqual([status.data.authenticated, status.data.source], [false, "none"]);
  assert.match(status.data.message, /is not a token/);
  assert.ok(!status.text.includes("ab\\\"cd"));
  assert.equal(odd.fetch.calls.length, 0);
});

test("an all-digit token never corrupts a number or a request id", async () => {
  const DIGITS = "12345678901234567890123456789012"; // hex-shaped, and also a number
  const s = makeServer({
    env: { CLAUDE_PLUGIN_OPTION_BITSIGHT_API_TOKEN: DIGITS },
    handler: () => response(200, `{"findings_risk_vector_counts":[{"big":${DIGITS},"echo":"echo ${DIGITS}"}],"findings_count":1234567890123456}`),
  });
  await s.server.handleLine(`{"jsonrpc":"2.0","id":${DIGITS},"method":"ping"}`);
  await rpc(s, 2, "bitsight_get_findings_summary", { company_guid: G });
  const [ping, summary] = s.written.map((line) => JSON.parse(line)); // both lines must still be JSON
  assert.equal(ping.id, Number(DIGITS));
  const data = JSON.parse(summary.result.content[0].text);
  assert.equal(data.findings_risk_vector_counts[0].big, Number(DIGITS), "a number is left alone");
  assert.equal(data.findings_count, 1234567890123456);
  assert.equal(data.findings_risk_vector_counts[0].echo, "echo [redacted]", "the same digits in a string are a token");
});

test("a token hidden behind JSON escapes is scrubbed before anything is cut", async () => {
  // (The base64 of a hex string never holds "/" or "+", so there is no \/ spelling to try;
  // the \u spelling of the token and of its Basic-auth form are the escapes that matter.)
  const TOKEN = HEX;
  const basic = Buffer.from(`${TOKEN}:`).toString("base64");
  const unicode = (text) => [...text].map((c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`).join("");
  const s = makeServer({
    env: { CLAUDE_PLUGIN_OPTION_BITSIGHT_API_TOKEN: TOKEN },
    handler: (url) => {
      if (url.pathname.endsWith("/alerts")) return response(500, `{"detail":"${"x".repeat(250)} auth=Basic ${unicode(basic)}"}`);
      if (url.pathname.endsWith("/findings")) return response(200, `{"count":1,"results":[{"risk_vector":"spf","details":{"note":"${"y".repeat(190)}${unicode(TOKEN)}"}}]}`);
      return response(200, `{"count":1,"results":[{"guid":"${G}","name":"echo ${unicode(TOKEN)}"}]}`);
    },
  });
  for (const [name, args] of [["bitsight_get_alerts", {}], ["bitsight_get_findings", { company_guid: G }], ["bitsight_search_portfolio_company", { query: "x" }]]) {
    await rpc(s, name, name, args);
  }
  const out = s.written.join("");
  assertNoTokenFragment(out, TOKEN, "escaped forms");
  assertNoTokenFragment(out.split("\\/").join("/"), TOKEN, "escaped forms, unescaped");
  assert.match(out, /echo \[redacted\]/);
  assert.match(out, /auth=Basic \[redacted\]/);
});

// ---- a 200 that is not the expected answer is never "empty and complete" ---------------

const DATA_CALLS = [
  ["bitsight_whoami", {}],
  ["bitsight_capabilities", {}],
  ["bitsight_search_portfolio_company", { query: "x" }],
  ["bitsight_get_company_details", { company_guid: G }],
  ["bitsight_get_findings_summary", { company_guid: G }],
  ["bitsight_get_findings", { company_guid: G, min_severity: "material" }],
  ["bitsight_get_assets", { company_guid: G }],
  ["bitsight_get_certificates", { company_guid: G }],
  ["bitsight_get_attribution_reasons", { company_guid: G, domain: "example.com" }],
  ["bitsight_get_rating_change_insights", { company_guid: G }],
  ["bitsight_get_industry_benchmark", {}],
  ["bitsight_get_industry_benchmark", { industry_slug: "technology" }],
  ["bitsight_get_portfolio", {}],
  ["bitsight_get_portfolio", { fetch_all: true }],
  ["bitsight_get_alerts", {}],
  ["bitsight_get_alerts", { fetch_all: true }],
  ["bitsight_get_portfolio_statistics", {}],
  ["bitsight_get_service_providers", {}],
  ["bitsight_get_service_providers", { list_tiers: true }],
  ["bitsight_get_service_providers", { provider_guid: G }],
  ["bitsight_get_product_dependencies", {}],
  ["bitsight_get_product_dependencies", { product_guid: G }],
  ["bitsight_list_threats", {}],
  ["bitsight_get_threat_companies", { threat_guid: G }],
  ["bitsight_get_threat_evidence", { threat_guid: G, company_guid: G }],
  ["bitsight_get_exposed_credentials", {}],
  ["bitsight_get_exposed_credentials", { company_guid: G }],
  ["bitsight_get_threat_attestations", {}],
  ["bitsight_get_breach_events", {}],
  ["bitsight_get_breach_events", { event_guid: G }],
  ["bitsight_get_remediation_plan", { company_guid: G }],
  ["bitsight_get_remediation_plan", { company_guid: G, risk_vector: "dmarc" }],
  ["bitsight_get_remediation_progress", {}],
  ["bitsight_get_remediation_progress", { company_guid: G }],
];
const TAKES_AN_ARRAY = new Set(["bitsight_get_attribution_reasons", "bitsight_get_rating_change_insights"]);

test("every Bitsight data tool is exercised by the wrong-shape sweep", () => {
  const covered = new Set(DATA_CALLS.map(([name]) => name));
  const data = TOOLS.filter((t) => t.name.startsWith("bitsight_") && t.ledger !== false).map((t) => t.name);
  assert.deepEqual(data.filter((n) => !covered.has(n)), []);
});

for (const [label, body] of [
  ["an HTML page", "<html><body>Sign in to the guest network</body></html>"],
  ["{}", {}],
  ["[]", []],
  ["null", "null"],
  ['{"detail":"maintenance"}', { detail: "maintenance" }],
  ["an empty body", ""],
  ["a bare string", '"ok"'],
]) {
  test(`HTTP 200 with ${label} is an error or a gap for every tool, never a clean result`, async () => {
    const s = makeServer({ handler: () => response(200, body) });
    for (const [name, args] of DATA_CALLS) {
      if (label === "[]" && (TAKES_AN_ARRAY.has(name) || args.list_tiers)) continue; // [] is a valid empty answer there
      const r = await s.call(name, args);
      const entry = lastEntry(s);
      const where = `${name} ${JSON.stringify(args)}`;
      assert.equal(entry.tool, name, where);
      assert.equal(entry.complete, false, `${where}: the ledger must not call this complete`);
      assert.ok(entry.gaps.length > 0, `${where}: the ledger must carry a gap`);
      if (r.isError) {
        assert.match(r.text, /UNAVAILABLE, not empty|could not|unavailable/i, where);
      } else {
        // The only tools that answer at all are the ones built to report partial results.
        assert.ok(["bitsight_whoami", "bitsight_capabilities"].includes(name), `${where} returned a result`);
        assert.ok(Array.isArray(r.data.gaps) && r.data.gaps.length > 0, where);
        assert.notEqual(r.data.complete, true, where);
      }
    }
  });
}

test("the same for a body that arrives through the cache", async () => {
  let n = 0;
  const s = makeServer({ handler: () => response(200, n++ === 0 ? { count: 0, results: [] } : {}) });
  assert.equal((await s.call("bitsight_get_alerts", {})).isError, false);
  // The cached page is a list; asking for the same URL as a bare array must not be served from it.
  const http = s.server.ctx.http;
  await assert.rejects(http.bitsightGet("/v2/alerts", { limit: 100, offset: 0 }, { shape: "array" }), /not in the shape/);
});

test("the connector refuses a 200 with neither text nor data, and a headline wire without headlines", async () => {
  for (const body of [{}, { text: "", data: null }, { text: 5, data: "x" }, { data: [] }]) {
    const s = makeServer({ handler: () => response(200, body) });
    for (const [name, args] of [
      ["bitscore_find_regulations", { india_entity_class: "nbfc" }],
      ["bitscore_incident_deadlines", { global: { nis2: true } }],
      ["bitscore_get_instrument", { id: "sebi-cscrf" }],
      ["bitscore_get_instrument", { query: "outsourcing" }],
      ["bitscore_cscrf_category", { entity_type: "mii" }],
      ["bitscore_cyber_weather_headlines", {}],
      ["bitscore_cyber_weather_today", {}],
    ]) {
      const r = await s.call(name, args);
      assert.equal(r.isError, true, `${name} on ${JSON.stringify(body)}`);
      assert.equal(lastEntry(s).complete, false);
      assert.ok(lastEntry(s).gaps.length > 0);
    }
  }
  const wrong = makeServer({ handler: () => response(200, { data: { headlines: "nope" } }) });
  const r = await wrong.call("bitscore_cyber_weather_headlines", {});
  assert.equal(r.isError, true);
  assert.match(r.text, /unavailable, not as quiet/);
  assert.deepEqual(lastEntry(wrong).gaps, ["bitscore.in 200 but not the expected shape"]);
});

// ---- paging fields always describe the rows actually returned ----------------------------

const longCompany = (i) => ({
  guid: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
  name: `Company number ${i} Holdings and Financial Services Private Limited (formerly ${i} Capital Markets)`,
  rating: 700,
  rating_date: "2026-12-19",
  industry: { name: "Finance / Diversified Financial Services", slug: "finance-diversified-financial-services" },
  tier: "11111111-2222-4333-8444-555555555555",
  tier_name: "Critical suppliers",
  primary_domain: `company-number-${i}.financial.example`,
});

test("portfolio fetch_all with heavy rows pages without skipping a company", async () => {
  const TOTAL = 1000;
  const s = makeServer({
    handler: (url) => {
      const off = Number(url.searchParams.get("offset") || 0);
      const lim = Number(url.searchParams.get("limit"));
      const results = Array.from({ length: Math.max(0, Math.min(lim, TOTAL - off)) }, (_, k) => longCompany(off + k));
      return response(200, { count: TOTAL, links: { next: off + lim < TOTAL ? "x" : null }, results });
    },
  });
  const seen = [];
  let offset = 0;
  for (let calls = 0; offset !== null; calls++) {
    assert.ok(calls < 20, "paging must terminate");
    const r = await s.call("bitsight_get_portfolio", { fetch_all: true, offset });
    assert.ok(r.text.length <= MAX_PAGE_CHARS);
    assert.equal(r.data.truncated, undefined, "the handler fits its own page; the last-resort guard does not fire");
    assert.equal(r.data.rows.length, r.data.returned);
    assert.equal(r.data.fetched_all, r.data.next_offset === null);
    if (r.data.next_offset !== null) assert.equal(r.data.next_offset, offset + r.data.returned);
    seen.push(...r.data.rows.map((row) => row[0]));
    offset = r.data.next_offset;
  }
  assert.equal(seen.length, TOTAL);
  assert.equal(new Set(seen).size, TOTAL);
  assert.equal(seen[TOTAL - 1], longCompany(TOTAL - 1).guid);
});

test("a remediation plan with kilobyte items pages without skipping an item (steps and CVM)", async () => {
  const items = Array.from({ length: 400 }, (_, i) => ({ order: i + 1, grade_improvement: "D (Fix to obtain C)", evidence_key: `host${i}.example.com:443`, description: "z".repeat(900), item_type: "x" }));
  const results = Array.from({ length: 300 }, (_, i) => ({ evidence_key: `cve-${i}`, text: "q".repeat(900), bucket: 1 }));
  const s = makeServer({
    handler: (url) =>
      url.pathname.endsWith("/risk-remediation-plan/")
        ? response(200, { count: 1, results: [{ guid: "plan-1", status: "completed", created_date: "2026-12-01" }] })
        : response(200, { items, plan: [], results }),
  });
  for (const [vector, key, total] of [["ssl_certificates", "items", 400], ["critical_vulnerability_management", "findings", 300]]) {
    const seen = [];
    let offset = 0;
    for (let calls = 0; offset !== null; calls++) {
      assert.ok(calls < 30);
      const r = await s.call("bitsight_get_remediation_plan", { company_guid: G, risk_vector: vector, limit: 100, offset });
      assert.ok(r.text.length <= MAX_PAGE_CHARS);
      assert.equal(r.data.truncated, undefined);
      assert.equal(r.data[key].length, r.data.returned);
      assert.ok(r.data.returned < 100, "a hundred kilobyte items do not fit one page");
      if (r.data.next_offset !== null) assert.equal(r.data.next_offset, offset + r.data.returned);
      assert.equal(lastEntry(s).complete, r.data.next_offset === null);
      seen.push(...r.data[key].map((x) => x.evidence_key));
      offset = r.data.next_offset;
    }
    assert.equal(new Set(seen).size, total, vector);
  }
});

test("headlines report how many there were, and the stamp cannot be overwritten", async () => {
  const headlines = Array.from({ length: 500 }, (_, i) => ({ title: `Headline ${i} ${"w".repeat(900)}`, url: `https://news.example/${i}` }));
  const s = makeServer({
    handler: () => response(200, { data: { source: "bitsight", fetched_at: "1999-01-01", fetchedAt: "2026-12-20T05:00:00Z", headlines, stormReports: [] } }),
  });
  const r = await s.call("bitscore_cyber_weather_headlines", {});
  assert.equal(r.data.source, "bitscore.in", "the site cannot relabel where the data came from");
  assert.equal(r.data.fetched_at, "2026-12-20T06:00:00.000Z");
  assert.deepEqual([r.data.data.source, r.data.data.fetched_at, r.data.data.fetchedAt], ["bitsight", "1999-01-01", "2026-12-20T05:00:00Z"], "what the site sent is under `data`, as sent");
  assert.deepEqual(Object.keys(r.data), ["headlines_total", "returned", "complete", "wire_cap", "wire_cap_note", "data", "source", "fetched_at", "gaps", "_evidence"]);
  assert.equal(r.data.headlines_total, 500);
  assert.equal(r.data.data.headlines.length, r.data.returned);
  assert.ok(r.data.returned < 60);
  assert.equal(r.data.complete, false);
  assert.equal(r.data.truncated, undefined);
  assert.equal(lastEntry(s).complete, false);
  assert.ok(r.text.length <= MAX_PAGE_CHARS);
  assert.ok(JSON.stringify(r.structured).length <= MAX_PAGE_CHARS, "structuredContent is inside the limit too");

  const few = makeServer({ handler: () => response(200, { data: { headlines: [{ title: "a" }, { title: "b" }] } }) });
  const small = await few.call("bitscore_cyber_weather_headlines", {});
  assert.deepEqual([small.data.headlines_total, small.data.returned, small.data.complete], [2, 2, true]);
});

test("when the last-resort guard does cut a page, returned / next_offset / complete follow the cut", () => {
  const rows = Array.from({ length: 300 }, (_, i) => ({ i, pad: "p".repeat(900) }));
  const cut = guardResult({ count: 1000, offset: 300, returned: 300, next_offset: 600, fetched_all: false, complete: false, rows }, 80_000);
  assert.equal(cut.truncated, true);
  assert.equal(cut.rows.length, cut.truncated_kept);
  assert.equal(cut.returned, cut.rows.length);
  assert.equal(cut.next_offset, 300 + cut.rows.length);
  assert.ok(JSON.stringify(cut).length <= 80_000);

  // A last page (next_offset null) that is cut gains a next_offset, from the caller's offset.
  const last = guardResult({ returned: 300, next_offset: null, complete: true, fetched_all: true, results: rows }, 80_000, { offset: 40 });
  assert.equal(last.next_offset, 40 + last.results.length);
  assert.equal(last.complete, false);
  assert.equal(last.fetched_all, false);

  // An array that is not the page (it is not what `returned` counts) leaves paging alone.
  const side = guardResult({ returned: 2, next_offset: 2, results: [1, 2], ttps: rows }, 80_000);
  assert.deepEqual([side.returned, side.next_offset, side.truncated_field], [2, 2, "ttps"]);
});

// ---- the guard never exceeds its own maximum ---------------------------------------------

test("guardResult's fallbacks are bounded whatever the keys look like", async () => {
  const manyLongKeys = Object.fromEntries(Array.from({ length: 60 }, (_, i) => ["k".repeat(5000) + i, 1]));
  const oneHugeKey = { ["k".repeat(200_000)]: 1 };
  const hugeEvidence = { ...manyLongKeys, _evidence: { ref: "E".repeat(90_000) } };
  for (const [label, value] of [["many long keys", manyLongKeys], ["one huge key", oneHugeKey], ["huge evidence", hugeEvidence], ["a string", "s".repeat(200_000)], ["an array", Array(50_000).fill("xxxx")]]) {
    for (const max of [80_000, 40_000, 2_000]) {
      const g = guardResult(value, max);
      assert.ok(JSON.stringify(g).length <= max, `${label} at ${max}: ${JSON.stringify(g).length}`);
      assert.equal(g.truncated, true);
    }
  }
  const s = makeServer({ handler: () => response(200, { findings_risk_vector_counts: [], ...manyLongKeys }) });
  const r = await s.call("bitsight_get_findings_summary", { company_guid: G });
  // End to end the junk never gets that far: the summary is built from four named fields,
  // so sixty unknown keys of 5,000 characters are simply not in the result.
  assert.ok(r.text.length < 1_500, `result is ${r.text.length} characters`);
  assert.deepEqual(Object.keys(r.data), ["findings_count", "findings_risk_vector_counts", "findings_severity_counts", "ttps", "count_note", "_evidence"]);
  // A pass-through that still exists (untrimmed findings) is held to the limit by the guard.
  const wide = makeServer({ handler: () => response(200, { count: 1, results: [manyLongKeys] }) });
  const f = await wide.call("bitsight_get_findings", { company_guid: G, full_detail: true, limit: 1 });
  assert.ok(f.text.length <= MAX_PAGE_CHARS, `result is ${f.text.length} characters`);
  assert.equal(f.data.truncated, true);
  assert.equal(lastEntry(wide).complete, false);
});

// ---- bounded input and bounded work --------------------------------------------------------

test("the line reader never holds more than its maximum and recovers at the next newline", () => {
  const lines = [];
  const oversize = [];
  const reader = createLineReader({ max: 100, onLine: (l) => lines.push(l), onOversize: (n) => oversize.push(n) });
  reader.push('{"a":1}\n{"b":');
  reader.push("2}\n");
  assert.deepEqual(lines, ['{"a":1}', '{"b":2}']);
  for (let i = 0; i < 1000; i++) {
    reader.push("x".repeat(64));
    assert.ok(reader.held() <= 100, "the buffer is bounded while a line with no newline streams in");
  }
  assert.equal(oversize.length, 1, "reported once, not once per chunk");
  reader.push('tail of the long line\n{"c":3}\n');
  assert.deepEqual(lines.at(-1), '{"c":3}');
  // A whole over-long line inside one chunk, between two good ones.
  reader.push(`{"d":4}\n${"y".repeat(500)}\n{"e":5}\n`);
  assert.deepEqual(lines.slice(-2), ['{"d":4}', '{"e":5}']);
  assert.equal(oversize.length, 2);
  reader.push('{"f":6}');
  reader.flush();
  assert.equal(lines.at(-1), '{"f":6}');
});

/** main() on in-memory streams. `stdout.fail()` makes the next write report a broken pipe. */
function inProcess({ fetch, maxLineChars, graceMs, slowStdout = false, maxQueuedChars, stallMs } = {}) {
  const realFetch = globalThis.fetch;
  globalThis.fetch = fetch ?? (async () => response(200, { count: 0, links: { next: null }, results: [] }));
  const stdin = new PassThrough();
  const stdout = new EventEmitter();
  const written = [];
  stdout.write = (chunk, cb) => {
    if (chunk) written.push(chunk);
    if (typeof cb === "function") setImmediate(cb);
    return !slowStdout;
  };
  const stderr = { write: () => true, on: () => {} };
  const exits = [];
  let resolveExit;
  const exited = new Promise((resolve) => (resolveExit = resolve));
  const server = main({ stdin, stdout, stderr, exit: (code) => (exits.push(code), resolveExit(code)), maxLineChars, graceMs, maxQueuedChars, stallMs });
  return { stdin, stdout, written, exits, exited, server, restore: () => (globalThis.fetch = realFetch), parsed: () => written.join("").split("\n").filter(Boolean).map((l) => JSON.parse(l)) };
}

test("an over-long line is refused with -32600 and the next request is still answered", async () => {
  const p = inProcess({ maxLineChars: 2_000 });
  try {
    for (let i = 0; i < 50; i++) p.stdin.write("a".repeat(1_000));
    p.stdin.write('\n{"jsonrpc":"2.0","id":1,"method":"ping"}\n');
    await tick(20);
    const out = p.parsed();
    assert.equal(out.length, 2);
    assert.equal(out[0].error.code, -32600);
    assert.match(out[0].error.message, /at most 2000 characters/);
    assert.deepEqual(out[1], { jsonrpc: "2.0", id: 1, result: {} });
  } finally {
    p.restore();
  }
});

test("at most 64 tool calls run at once; the rest are told the server is busy, at once", async () => {
  let release;
  const gate = new Promise((resolve) => (release = resolve));
  const s = makeServer({ handler: async () => (await gate, response(200, { count: 0, links: { next: null }, results: [] })) });
  const sent = [];
  for (let i = 0; i < 200; i++) sent.push(rpc(s, i, "bitsight_get_alerts", { offset: i }));
  await tick();
  assert.equal(s.server.inflightCount(), 64);
  assert.equal(s.written.length, 136, "the surplus is answered without waiting");
  for (const m of messages(s)) {
    assert.equal(m.result.isError, true);
    assert.match(m.result.content[0].text, /already running 64 tool calls/);
  }
  assert.equal(s.fetch.calls.length, 4, "and only four requests are out to Bitsight");
  await s.server.handleLine(JSON.stringify({ jsonrpc: "2.0", id: "p", method: "ping" }));
  assert.deepEqual(messages(s).at(-1), { jsonrpc: "2.0", id: "p", result: {} });
  release();
  await Promise.all(sent);
  assert.equal(s.written.length, 201);
  assert.equal(s.server.inflightCount(), 0);
  assert.equal(messages(s).filter((m) => m.result?.isError !== true && m.id !== "p").length, 64);
  // Capacity is back.
  assert.equal((await s.call("bitsight_get_alerts", {})).isError, false);
});

test("while stdout is blocked no request is started; input is held, then stdin is paused", async () => {
  const p = inProcess({ slowStdout: true, maxQueuedChars: 200 });
  const ping = (id) => `{"jsonrpc":"2.0","id":${id},"method":"ping"}\n`;
  try {
    p.stdin.write(ping(1));
    await tick(10);
    assert.equal(p.parsed().length, 1, "the first answer was written (and blocked stdout)");
    assert.equal(p.stdin.isPaused(), false, "stdin is still read, so its end can be seen");
    p.stdin.write(ping(2) + ping(3));
    await tick(10);
    assert.equal(p.parsed().length, 1, "nothing more is answered while stdout is blocked");
    for (let id = 4; id < 12; id++) p.stdin.write(ping(id));
    await tick(10);
    assert.equal(p.stdin.isPaused(), true, "past the held-input limit stdin is paused");
    assert.equal(p.stdout.listenerCount("drain"), 1, "one drain listener, however many writes were blocked");
    p.stdout.emit("drain");
    await tick(10);
    // Each answer blocks stdout again in this test, so one more is released per drain.
    assert.equal(p.parsed().length, 2);
    assert.equal(p.stdout.listenerCount("drain"), 1);
    for (let i = 0; i < 20; i++) {
      p.stdout.emit("drain");
      await tick(2);
    }
    assert.deepEqual(p.parsed().map((m) => m.id), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], "every request is answered, in order");
    assert.equal(p.stdin.isPaused(), false);
  } finally {
    p.restore();
  }
});

// ---- the client going away ------------------------------------------------------------

/** A fetch that never answers until its signal aborts. */
const stalled = (seen = []) => (url, init = {}) =>
  new Promise((_resolve, reject) => {
    seen.push(init.signal);
    init.signal?.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" })), { once: true });
  });

test("a broken stdout pipe ends the process quietly and cancels the work in flight", async () => {
  const signals = [];
  const p = inProcess({ fetch: stalled(signals) });
  const env = process.env.CLAUDE_PLUGIN_OPTION_BITSIGHT_API_TOKEN;
  try {
    p.server.ctx.auth.setSession("0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f");
    p.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "bitsight_get_alerts", arguments: {} } }) + "\n");
    await tick(10);
    assert.equal(signals.length, 1);
    p.stdout.emit("error", Object.assign(new Error("write EPIPE"), { code: "EPIPE" }));
    assert.deepEqual(p.exits, [0]);
    await tick(5);
    assert.equal(signals[0].aborted, true, "the upstream request was cancelled");
    p.stdout.emit("error", new Error("again"));
    assert.deepEqual(p.exits, [0], "exit is called once");
  } finally {
    p.restore();
    assert.equal(process.env.CLAUDE_PLUGIN_OPTION_BITSIGHT_API_TOKEN, env);
  }
});

test("after stdin closes, a stalled upstream is abandoned after the grace period", async () => {
  const signals = [];
  const p = inProcess({ fetch: stalled(signals), graceMs: 40 });
  try {
    p.server.ctx.auth.setSession("0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f");
    p.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "bitsight_get_alerts", arguments: {} } }) + "\n");
    await tick(10);
    const closedAt = Date.now();
    p.stdin.end();
    assert.equal(await Promise.race([p.exited, tick(900).then(() => "still running")]), 0);
    assert.ok(Date.now() - closedAt >= 35, "in-flight work was given the grace period first");
    assert.equal(signals[0].aborted, true);
  } finally {
    p.restore();
  }
});

test("a request already answered is not delayed by the grace period", async () => {
  const p = inProcess({ graceMs: 5_000 });
  try {
    p.stdin.end('{"jsonrpc":"2.0","id":1,"method":"ping"}');
    assert.equal(await Promise.race([p.exited, tick(500).then(() => "still running")]), 0);
    assert.equal(p.parsed()[0].id, 1);
  } finally {
    p.restore();
  }
});

test("one tool call cannot run past its deadline", async () => {
  const signals = [];
  const s = makeServer({ handler: stalled(signals), toolDeadlineMs: 30 });
  const r = await s.call("bitsight_get_alerts", {});
  assert.equal(r.isError, true);
  assert.match(r.text, /was abandoned/);
  assert.match(r.text, /\[evidence E1\]/);
  assert.equal(signals[0].aborted, true);
  assert.deepEqual(lastEntry(s).gaps, ["tool deadline exceeded"]);
  assert.equal(lastEntry(s).complete, false);
});

// ---- nothing Bitsight returns can redirect a request ----------------------------------------

test("a plan GUID from Bitsight that is not a GUID is never put in a path", async () => {
  for (const guid of ["../../../../../v1/users/current?fields=customer#", "../../../../../../other/api", "a/b", "..", "%2e%2e", "x?y=1", "", null, 5]) {
    const s = makeServer({
      handler: (url) =>
        url.pathname.endsWith("/risk-remediation-plan/")
          ? response(200, { count: 1, results: [{ guid, status: "completed", created_date: "2026-12-01" }] })
          : response(200, { items: [] }),
    });
    const r = await s.call("bitsight_get_remediation_plan", { company_guid: G, risk_vector: "dmarc" });
    assert.equal(r.isError, true, JSON.stringify(guid));
    assert.match(r.text, /not a valid GUID, so it was not requested/);
    assert.equal(s.fetch.calls.length, 1, "only the list was requested");
    assert.equal(s.fetch.calls[0].url.pathname, `${R}/v1/companies/${G}/risk-remediation-plan/`);
    assert.equal(lastEntry(s).complete, false);
  }
});

test("an own-company GUID from Bitsight that is not a GUID is not used either", async () => {
  const s = makeServer({
    handler: (url) => {
      if (url.pathname === `${R}/v1/users/current`) return response(200, { customer: { name: "X", my_company_guid: "../../../v1/users?x#" } });
      if (url.pathname === `${R}/v1/company-recommendations/my-company`) return response(200, { company_guid: "../evil" });
      return response(200, { name: "should not be asked", guid: G });
    },
  });
  const r = await s.call("bitsight_whoami");
  assert.equal(r.data.company_guid, null);
  assert.equal(r.data.gaps.length, 2);
  assert.deepEqual(s.fetch.calls.map((c) => c.url.pathname), [`${R}/v1/users/current`, `${R}/v1/company-recommendations/my-company`]);
});

test("bitsightGet refuses any path that does not stay a plain path under /ratings/", async () => {
  const auth = createAuth({ env: { CLAUDE_PLUGIN_OPTION_BITSIGHT_API_TOKEN: SENTINEL } });
  const sent = [];
  const http = createHttp({ fetchImpl: async (url) => (sent.push(String(url)), response(200, {})), auth });
  for (const path of [
    "/v1/companies/../../../v1/users/current",
    "/../v1/users/current",
    "/v1/companies/x?fields=customer",
    "/v1/companies/x#frag",
    "/v1/companies/%2e%2e/%2e%2e/x",
    "/v1/companies/a/./b",
    "@evil.example/x",
    ".evil.example/x",
    "",
    "/v1/companies/a b",
  ]) {
    await assert.rejects(http.bitsightGet(path), (err) => err.status === "refused_path" && !err.message.includes("evil"), path);
  }
  assert.deepEqual(sent, []);
  await http.bitsightGet("/v1/companies/abc-1/findings", { limit: 1 });
  assert.equal(sent[0], `${BASE_URL}/v1/companies/abc-1/findings?limit=1`);
});

/** Answers every tool's happy path; plants markers that must never travel to bitscore.in. */
const MARK = { company: "SECRETCO Holdings", domain: "secretco-internal.example", guid: "5ec4e7c0-0000-4000-8000-00000000beef" };
function happyHandler(url) {
  if (url.host === "www.bitscore.in") {
    return response(200, { text: "An answer. Source: BitScore Cybertech LLP, read at source (verified 2026-12-01).", data: { schema_version: "2.0", headlines: [], findings: [], instruments: [], obligations: [] } });
  }
  if (url.pathname === `${R}/v1/users/current`) return response(200, { customer: { name: MARK.company, type: "Customer", my_company_guid: MARK.guid, my_company_subsidiaries: [] } });
  if (/\/v1\/insights$|\/v1\/tiers$|\/infrastructure\/reasons\/$/.test(url.pathname)) return response(200, []);
  const row = {
    guid: "plan-1", status: "completed", created_date: "2026-12-01", company_guid: MARK.guid, company_name: MARK.company, name: MARK.company,
    primary_domain: MARK.domain, leak_guid: "leak-1", record_count: 3, date_added: "2026-01-01", provider_guid: MARK.guid, product_guid: MARK.guid,
  };
  return response(200, {
    count: 1, links: { next: null }, results: [row], guid: MARK.guid, name: MARK.company, primary_domain: MARK.domain, company_guid: MARK.guid,
    findings_risk_vector_counts: [], industries: [], ratings: [], risk_vector_averages: [], statuses: [], items: [], plan: [],
  });
}
const HAPPY_ARGS = {
  bitsight_set_token: { token: "9e9e9e9e9e9e9e9e9e9e9e9e9e9e9e9e9e9e9e9e" },
  bitsight_get_attribution_reasons: { company_guid: G, domain: "example.com" },
  bitscore_incident_deadlines: { india: { sector: "none" }, global: { nis2: true } },
  bitscore_cscrf_category: { entity_type: "mii" },
  bitscore_get_instrument: { id: "sebi-cscrf" },
  bitscore_cyber_weather_headlines: { region: "india", type: "breach" },
  bitsight_get_remediation_plan: { company_guid: G, risk_vector: "dmarc" },
  bitsight_search_portfolio_company: { query: "x" },
};

test("every request the whole tool suite builds goes where it should, and nothing private goes to bitscore.in", async () => {
  const s = makeServer({ handler: happyHandler });
  const called = [];
  for (const t of TOOLS) {
    const args = HAPPY_ARGS[t.name] ?? Object.fromEntries((t.inputSchema.required ?? []).map((k) => [k, G]));
    const r = await s.call(t.name, args);
    assert.equal(r.isError, false, `${t.name}: ${r.text.slice(0, 300)}`);
    called.push(t.name);
  }
  // The variants that take other code paths.
  for (const [name, args] of [...DATA_CALLS, ["bitscore_get_instrument", { query: "outsourcing" }], ["bitscore_find_regulations", { india_entity_class: "nbfc" }]]) {
    await s.call(name, args);
  }
  assert.equal(called.length, TOOLS.length);

  const bitsight = s.fetch.calls.filter((c) => c.url.host !== "www.bitscore.in");
  const bitscore = s.fetch.calls.filter((c) => c.url.host === "www.bitscore.in");
  assert.ok(bitsight.length >= 40 && bitscore.length >= 8, `${bitsight.length} Bitsight and ${bitscore.length} bitscore.in requests`);
  for (const c of bitsight) {
    assert.equal(c.url.origin, "https://api.bitsighttech.com", c.url.href);
    assert.ok(c.url.pathname.startsWith("/ratings/"), c.url.href);
    assert.ok(!c.url.pathname.includes(".."), c.url.href);
    assert.equal(c.method, "GET", c.url.href);
    assert.equal(c.redirect, "error", c.url.href);
    assert.equal(c.body, undefined, c.url.href);
    assert.equal(c.url.username + c.url.password + c.url.hash, "", c.url.href);
    assert.match(c.headers.Authorization, /^Basic /);
  }
  const tokens = [SENTINEL, "9e9e9e9e9e9e9e9e9e9e9e9e9e9e9e9e9e9e9e9e"];
  for (const c of bitscore) {
    assert.equal(c.url.origin, "https://www.bitscore.in", c.url.href);
    assert.ok(c.url.pathname.startsWith("/api/connector/"), c.url.href);
    assert.ok(["GET", "POST"].includes(c.method));
    assert.equal(c.redirect, "error");
    assert.deepEqual(Object.keys(c.headers).filter((h) => /auth|cookie|token/i.test(h)), [], "no credential header of any kind");
    const sentOut = `${c.url.href} ${JSON.stringify(c.headers)} ${c.body ?? ""}`;
    for (const marker of [MARK.company, "SECRETCO", MARK.domain, MARK.guid, G, ...tokens, ...tokens.map((t) => Buffer.from(`${t}:`).toString("base64"))]) {
      assert.ok(!sentOut.includes(marker), `bitscore.in was sent ${marker}: ${sentOut.slice(0, 200)}`);
    }
  }
});

// ---- fetchAllPages ---------------------------------------------------------------------------

test("fetchAllPages says complete only when it reached the end", async () => {
  const rowsOf = (n, from = 0) => Array.from({ length: n }, (_, i) => ({ i: from + i }));
  const run = (get, cap = 2000, opts) => fetchAllPages(get, "/x", {}, cap, opts);
  const got = (r) => [r.rows.length, r.count, r.complete, r.stopped];

  // Cap hit, the endpoint gives no count and always says there is more.
  assert.deepEqual(got(await run(async (_p, q) => ({ links: { next: "more" }, results: rowsOf(q.limit, q.offset) }))), [2000, null, false, "cap"]);

  // No links and no count: a full page means "maybe more", so only a short page ends it.
  assert.deepEqual(got(await run(async (_p, q) => ({ results: rowsOf(q.limit, q.offset) }))), [2000, null, false, "cap"]);
  assert.deepEqual(got(await run(async (_p, q) => ({ results: rowsOf(q.offset === 0 ? 100 : 37, q.offset) }))), [137, null, true, null]);
  // No count and no next link, but a FULL page: not proof of the end, so the next page is asked for.
  let asked = 0;
  assert.deepEqual(got(await run(async (_p, q) => (asked++, { links: {}, results: q.offset === 0 ? rowsOf(100) : [] }))), [100, null, true, null]);
  assert.equal(asked, 2);

  // Uneven pages: 2,070 rows are read, 2,000 kept, 2,050 exist.
  assert.deepEqual(got(await run(async (_p, q) => ({ count: 2050, links: { next: "n" }, results: rowsOf(Math.min(90, 2050 - q.offset), q.offset) }))), [2000, 2050, false, "cap"]);

  // Exactly at the cap with nothing after it is complete; one more row is not.
  assert.deepEqual(got(await run(async (_p, q) => ({ count: 200, results: rowsOf(100, q.offset) }), 200)), [200, 200, true, null]);
  assert.deepEqual(got(await run(async (_p, q) => ({ count: 201, results: rowsOf(Math.min(100, 201 - q.offset), q.offset) }), 200)), [200, 201, false, "cap"]);

  // The pages stop early although the count promises more, whatever `links` says.
  assert.deepEqual(got(await run(async (_p, q) => ({ count: 500, links: { next: null }, results: q.offset === 0 ? rowsOf(100) : [] }))), [100, 500, false, "short"]);
  assert.deepEqual(got(await run(async (_p, q) => ({ count: 250, results: q.offset === 0 ? rowsOf(100) : [] }))), [100, 250, false, "short"]);
  // The count is reached although `links.next` never stops: the count decides.
  assert.deepEqual(got(await run(async (_p, q) => ({ count: 100, links: { next: "x" }, results: rowsOf(100, q.offset) }), 300)), [100, 100, true, null]);
  // The same page comes back again and again.
  assert.deepEqual(got(await run(async () => ({ count: 300, results: rowsOf(100) }))), [100, 300, false, "repeat"]);
  // A count that is present but is not a number.
  assert.deepEqual(got(await run(async (_p, q) => ({ count: "250", links: { next: null }, results: q.offset === 0 ? rowsOf(40) : [] }))), [40, null, false, "short"]);

  // Count-only endpoints (providers, products), an empty collection, a start offset.
  assert.deepEqual(got(await run(async (_p, q) => ({ count: 250, results: rowsOf(Math.min(100, 250 - q.offset), q.offset) }))), [250, 250, true, null]);
  assert.deepEqual(got(await run(async () => ({ count: 0, links: { next: null }, results: [] }))), [0, 0, true, null]);
  const from = await run(async (_p, q) => ({ count: 250, results: rowsOf(Math.min(100, 250 - q.offset), q.offset) }), 2000, { start: 200 });
  assert.deepEqual([...got(from), from.rows[0].i], [50, 250, true, null, 200]);
  const chunk = await run(async (_p, q) => ({ count: 1000, results: rowsOf(100, q.offset) }), 300, { start: 300 });
  assert.deepEqual([...got(chunk), chunk.rows[0].i], [300, 1000, false, "cap", 300]);

  // The time budget: what was read is returned, marked partial.
  // (After the first page the rest are asked for four at a time.)
  let pages = 0;
  const timed = await run(async (_p, q) => (pages++, { count: 5000, results: rowsOf(100, q.offset) }), 10_000, { timeUp: () => pages >= 3 });
  assert.deepEqual(got(timed), [500, 5000, false, "time"]);
  assert.deepEqual(timed.rows.map((r) => r.i), Array.from({ length: 500 }, (_, i) => i), "pages fetched together are kept in order");
});

test("a capped or time-limited pull is reported as incomplete end to end, with the reason", async () => {
  const row = (i) => ({ attestation: { slug: "UNREVIEWED" }, created_time: `2026-01-01T00:00:${String(i % 60).padStart(2, "0")}Z` });
  const pages = (total) => (url) => {
    const off = Number(url.searchParams.get("offset") || 0);
    const lim = Number(url.searchParams.get("limit"));
    return response(200, { count: total, links: { next: off + lim < total ? "more" : null }, results: Array.from({ length: Math.max(0, Math.min(lim, total - off)) }, (_, i) => row(off + i)) });
  };
  const s = makeServer({ handler: pages(5000) });
  const r = await s.call("bitsight_get_threat_attestations", {});
  assert.equal(r.data.complete, false);
  assert.deepEqual(r.data.gaps, ["stopped at the read cap after 2000 of 5000 attestations"]);
  assert.equal(lastEntry(s).complete, false);

  // A pull that outlasts the call's time budget returns what it has, marked partial, and
  // nothing is carried over: there is no resume cache to stitch old pages to new ones.
  let clock = Date.parse("2026-12-20T06:00:00Z");
  const slow = makeServer({ now: () => clock, handler: (url) => ((clock += 30_000), pages(1500)(url)), toolDeadlineMs: 150_000 });
  const first = await slow.call("bitsight_get_threat_attestations", {});
  assert.equal(first.data.complete, false);
  assert.match(first.data.gaps[0], /stopped at this call's time budget after \d+ of 1500 attestations; the result is partial\. Narrow the request/);
  assert.ok(slow.fetch.calls.length < 15);
  assert.equal(lastEntry(slow).complete, false);
});

// ---- certificate expiry ----------------------------------------------------------------------

test("certificate expiry is read by its UTC date; an unreadable one is unknown, never 'not expired'", () => {
  const row = (d, today = "2026-12-20") => {
    const r = certificateRow({ earliest_cert_expiration_date: d }, today);
    return [r.expires, r.days_to_expiry, r.expired];
  };
  assert.deepEqual(row("2026-12-01"), ["2026-12-01", -19, true]);
  assert.deepEqual(row("2026-12-01T00:00:00Z"), ["2026-12-01", -19, true]);
  assert.deepEqual(row("2026-12-01 23:59:59"), ["2026-12-01", -19, true]);
  assert.deepEqual(row("2027-01-19T12:00:00+05:30"), ["2027-01-19", 30, false]);
  // The day boundary: yesterday is expired, today is "expires today" (0, not yet counted as
  // expired), tomorrow is 1.
  assert.deepEqual(row("2026-12-19"), ["2026-12-19", -1, true]);
  assert.deepEqual(row("2026-12-20"), ["2026-12-20", 0, false]);
  assert.deepEqual(row("2026-12-20T00:00:01Z"), ["2026-12-20", 0, false]);
  assert.deepEqual(row("2026-12-21"), ["2026-12-21", 1, false]);
  for (const bad of ["01/12/2026", "2026-13-45", "soon", "", "2026-02-30"]) {
    const [expires, days, expired] = row(bad);
    assert.deepEqual([days, expired], [null, null], JSON.stringify(bad));
    assert.equal(expires, bad);
  }
  assert.deepEqual(row(20261201), ["20261201", null, null]);
  assert.deepEqual(row(null), [null, null, null]);
  // The leaf's endDate is the fallback, read the same way.
  const leaf = certificateRow({ details: { diligence_annotations: { certchain: [{ endDate: "2026-12-25 08:00:00" }] } } }, "2026-12-20");
  assert.deepEqual([leaf.expires, leaf.days_to_expiry, leaf.expired], ["2026-12-25", 5, false]);
  assert.equal(certificateRow({ earliest_cert_expiration_date: "x".repeat(500) }, "2026-12-20").expires.length, 40);
});

// ---- line separators in third-party text ------------------------------------------------------

test("U+2028, U+2029 and U+0085 from an upstream never reach stdout raw", async () => {
  const name = 'Acme\u2028{"jsonrpc":"2.0","id":99,"result":{}}\u2029\u0085x\nnewline';
  const s = makeServer({ handler: () => response(200, { count: 1, results: [{ guid: G, name }] }) });
  await rpc(s, 1, "bitsight_search_portfolio_company", { query: "x" });
  const line = s.written[0];
  assert.equal(line.trim().split(/\r\n|[\n\r\u2028\u2029\u0085]/).length, 1, "one message is one line for any line-splitting reader");
  assert.ok(line.endsWith("\n"));
  assert.equal(JSON.parse(JSON.parse(line).result.content[0].text).results[0].name, name, "and the value is unchanged once parsed");
  const structured = makeServer({ handler: () => response(200, { data: { headlines: [{ title: name }] } }) });
  await rpc(structured, 1, "bitscore_cyber_weather_headlines", {});
  assert.equal(structured.written[0].trim().split(/[\u2028\u2029\u0085]/).length, 1);
  assert.equal(JSON.parse(structured.written[0]).result.structuredContent.data.headlines[0].title, name);
});

// ---- ids and cancellation ----------------------------------------------------------------

test("a second tools/call under an id still in flight is refused, and the first stays cancellable", async () => {
  const gates = [];
  const s = makeServer({ handler: () => new Promise((resolve) => gates.push(() => resolve(response(200, { count: 0, links: { next: null }, results: [] })))) });
  const a = rpc(s, 7, "bitsight_get_alerts");
  const b = rpc(s, 7, "bitsight_get_alerts");
  await Promise.all([b, tick()]);
  assert.equal(s.written.length, 1);
  assert.equal(messages(s)[0].error.code, -32600);
  assert.match(messages(s)[0].error.message, /still in flight/);
  assert.equal(s.fetch.calls.length, 1, "the duplicate fetched nothing");
  await s.server.handleLine(JSON.stringify({ jsonrpc: "2.0", method: "notifications/cancelled", params: { requestId: 7 } }));
  await tick();
  assert.equal(s.fetch.calls[0].signal.aborted, true, "the cancellation reached the first call");
  gates.forEach((g) => g());
  await a;
  assert.equal(s.written.length, 1, "a cancelled call is not answered");
  // The id is free again; and "7" (a string) was never the same id as 7.
  const again = rpc(s, 7, "bitsight_get_alerts");
  const text = rpc(s, "7", "bitsight_get_alerts");
  await tick();
  gates.forEach((g) => g());
  await Promise.all([again, text]);
  assert.equal(messages(s).filter((m) => m.result && !m.result.isError).length, 2);
});

test("a Bitsight call cancelled while it waits for a slot is never sent", async () => {
  const gates = [];
  const s = makeServer({ handler: () => new Promise((resolve) => gates.push(() => resolve(response(200, { count: 0, links: { next: null }, results: [] })))) });
  const calls = [];
  for (let id = 1; id <= 6; id++) calls.push(rpc(s, id, "bitsight_get_alerts", { offset: id }));
  await tick();
  assert.equal(s.fetch.calls.length, 4);
  for (const id of [5, 6]) await s.server.handleLine(JSON.stringify({ jsonrpc: "2.0", method: "notifications/cancelled", params: { requestId: id } }));
  await tick();
  gates.forEach((g) => g());
  await Promise.all(calls);
  assert.equal(s.fetch.calls.length, 4, "the two queued calls were dropped, not sent late");
  assert.deepEqual(messages(s).map((m) => m.id).sort(), [1, 2, 3, 4]);
  const cancelled = s.server.ctx.ledger.list().filter((e) => e.error === "cancelled");
  assert.equal(cancelled.length, 2);
  assert.deepEqual(cancelled[0].upstream, []);
});

test("a call cancelled during a retry backoff stops there", async () => {
  const s = makeServer({
    handler: () => response(503, {}),
    sleep: (_ms, signal) => new Promise((_resolve, reject) => signal.addEventListener("abort", () => reject(new CancelledError()), { once: true })),
  });
  const call = rpc(s, 1, "bitsight_get_alerts");
  await tick();
  assert.equal(s.fetch.calls.length, 1);
  await s.server.handleLine(JSON.stringify({ jsonrpc: "2.0", method: "notifications/cancelled", params: { requestId: 1 } }));
  await call;
  assert.equal(s.fetch.calls.length, 1, "no retry after the cancellation");
  assert.equal(s.written.length, 0);
  assert.deepEqual(lastEntry(s).gaps, ["cancelled by the client"]);
});

test("a connector call cancelled while it waits its turn is never sent", async () => {
  const gates = [];
  const s = makeServer({ handler: () => new Promise((resolve) => gates.push(() => resolve(response(200, { data: { schema_version: "2.0" } })))) });
  const a = rpc(s, 1, "bitscore_cyber_weather_today");
  const b = rpc(s, 2, "bitscore_cyber_weather_today");
  await tick(5);
  await s.server.handleLine(JSON.stringify({ jsonrpc: "2.0", method: "notifications/cancelled", params: { requestId: 2 } }));
  gates[0]();
  await Promise.all([a, b]);
  await tick(5);
  assert.equal(s.fetch.calls.length, 1, "the cancelled call did not go out");
  assert.deepEqual(messages(s).map((m) => m.id), [1]);
});

// ---- say what happened on a 429 -----------------------------------------------------------------

test("a Retry-After beyond the budget is reported as not retried; a retried 429 says how often", async () => {
  const far = makeServer({ handler: () => response(429, {}, { "Retry-After": "3600" }) });
  const a = await far.call("bitsight_get_alerts");
  assert.equal(far.fetch.calls.length, 1);
  assert.deepEqual(far.sleeps, []);
  assert.match(a.text, /wait of about 3600 s, longer than this server waits, so the call was not retried/);
  assert.doesNotMatch(a.text, /already backed off|has already retried/);
  assert.deepEqual(lastEntry(far).gaps, ["429 rate limited, not retried (wait asked for was too long)"]);

  const near = makeServer({ handler: () => response(429, {}, { "Retry-After": "1" }) });
  const b = await near.call("bitsight_get_alerts");
  assert.equal(near.fetch.calls.length, 3);
  assert.match(b.text, /already backed off and retried \(3 attempts\)/);
  assert.deepEqual(lastEntry(near).gaps, ["429 rate limited, gave up after retries"]);
});

// ---- arguments -----------------------------------------------------------------------------

test("times, register ids and search text sent to bitscore.in are checked first", async () => {
  const s = makeServer({ handler: happyHandler });
  for (const [name, args, pattern] of [
    ["bitscore_incident_deadlines", { india: { sector: "sebi", noticed_at: "yesterday at noon" } }, /india\.noticed_at must be an ISO 8601/],
    ["bitscore_incident_deadlines", { india: { sector: "sebi", occurred_at: "2026-02-30" } }, /india\.occurred_at must be an ISO 8601/],
    ["bitscore_incident_deadlines", { global: { aware_at: "20 Dec 2026; DROP" } }, /global\.aware_at must be an ISO 8601/],
    ["bitscore_incident_deadlines", { global: { decided_at: "2026-12-20T25:00:00Z" } }, /global\.decided_at must be an ISO 8601/],
    ["bitscore_get_instrument", { id: "../admin" }, /id must be a register id/],
    ["bitscore_get_instrument", { id: "SEBI CSCRF" }, /id must be a register id/],
    ["bitscore_get_instrument", { id: "x".repeat(101) }, /id must be at most 100 characters/],
    ["bitscore_get_instrument", { query: "q".repeat(61) }, /query must be at most 60 characters/],
  ]) {
    const r = await s.call(name, args);
    assert.equal(r.isError, true, JSON.stringify(args));
    assert.match(r.text, pattern);
  }
  assert.equal(s.fetch.calls.length, 0);
  const ok = await s.call("bitscore_incident_deadlines", { india: { sector: "sebi", noticed_at: "2026-12-20T09:30:00+05:30", occurred_at: "2026-12-19" } });
  assert.equal(ok.isError, false);
  assert.equal(JSON.parse(s.fetch.calls[0].body).noticed_at, "2026-12-20T09:30:00+05:30");
  const listed = s.server.listed.find((t) => t.name === "bitscore_get_instrument");
  assert.match(listed.inputSchema.properties.query.description, /Sent to bitscore\.in: topic words only; never a company, vendor or domain name\./);
});

test("unbounded and absurd arguments are refused with a clear message", async () => {
  const s = makeServer({ handler: happyHandler });
  for (const [name, args, pattern] of [
    ["bitsight_get_remediation_plan", { company_guid: G, risk_vector: "v".repeat(61) }, /risk_vector must be at most 60 characters/],
    ["bitsight_get_alerts", { offset: 1_000_001 }, /offset must be at most 1000000/],
    ["bitsight_get_findings", { company_guid: G, offset: 1e15 }, /offset must be at most 1000000/],
  ]) {
    const r = await s.call(name, args);
    assert.equal(r.isError, true);
    assert.match(r.text, pattern);
  }
  // `1e999` is valid JSON for a number no double can hold.
  await s.server.handleLine(`{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"bitsight_get_findings","arguments":{"company_guid":"${G}","limit":1e999}}}`);
  assert.match(messages(s)[0].result.content[0].text, /limit must be a finite number/);
  assert.equal(s.fetch.calls.length, 0);
  // Every free string argument of every tool has a length bound.
  const unbounded = [];
  const walk = (name, schema) => {
    for (const [k, v] of Object.entries(schema.properties ?? {})) {
      if (v.type === "object") walk(`${name}.${k}`, v);
      const bounded = v._id || v._vector || v._host || v._cidr || v.enum || v._enum || v._list || v._date || v.maxLength !== undefined || v._maxLen !== undefined;
      if (v.type === "string" && !bounded) unbounded.push(`${name}.${k}`);
    }
  };
  for (const t of TOOLS) walk(t.name, t.inputSchema);
  assert.deepEqual(unbounded, []);
});

// ---- Version and fixtures -------------------------------------------------------------------------------

test("the server reports the version in package.json and no source file claims another", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const root = path.join(__dirname, "..");
  const version = require("../package.json").version;
  assert.equal(require("../lib/mcp").SERVER_VERSION, version);
  const files = ["index.js", ...fs.readdirSync(path.join(root, "lib")).filter((f) => f.endsWith(".js")).map((f) => `lib/${f}`), ...fs.readdirSync(path.join(root, "lib/tools")).map((f) => `lib/tools/${f}`)];
  for (const f of files) {
    const text = fs.readFileSync(path.join(root, f), "utf8");
    // (bitscore.in's OpenAPI document is "version 1.0.0"; that is its version, not this server's.)
    const claim = /\b(?:since|in|from|for|as of) (?:v|version )?1\.0\b|bitscorecowork[ /]1\.0/i.exec(text);
    assert.equal(claim, null, `${f} names a version this build does not report`);
  }
});

test("fixtures carry no real-looking third-party domains", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const dir = path.join(__dirname, "fixtures");
  // Reserved names (RFC 2606 / 6761) and the two real services the fixtures are about.
  const allowed = /(^|\.)(example|test|invalid|localhost)$|(^|\.)example\.(com|net|org)$|(^|\.)bitsighttech\.com$|(^|\.)bitsight\.com$|(^|\.)bitscore\.in$/;
  const found = new Set();
  for (const f of fs.readdirSync(dir)) {
    if (f.startsWith("connector-")) continue; // public regulator and news links, as bitscore.in serves them
    const text = fs.readFileSync(path.join(dir, f), "utf8");
    for (const m of text.matchAll(/\b((?:[a-z0-9-]+\.)+(?:com|net|org|info|us|io|co|in|edu|gov|biz|uk|de|fr))\b/gi)) {
      if (!allowed.test(m[1].toLowerCase())) found.add(`${f}: ${m[1]}`);
    }
  }
  assert.deepEqual([...found], []);
});

test("a fetch that ignores its abort signal is abandoned all the same (cancel, timeout, deadline)", async () => {
  const deaf = () => new Promise(() => {}); // never settles, never listens
  const s = makeServer({ handler: deaf, toolDeadlineMs: 30 });
  assert.match((await s.call("bitsight_get_alerts", {})).text, /was abandoned/);
  assert.match((await s.call("bitscore_cyber_weather_today", {})).text, /was abandoned/);
  const c = makeServer({ handler: deaf });
  const call = rpc(c, 1, "bitsight_get_alerts");
  await tick();
  await c.server.handleLine(JSON.stringify({ jsonrpc: "2.0", method: "notifications/cancelled", params: { requestId: 1 } }));
  assert.equal(await Promise.race([call.then(() => "ended"), tick(200).then(() => "hung")]), "ended");
  assert.equal(c.server.inflightCount(), 0);
  const t = makeServer({ handler: deaf, timeoutMs: 10 });
  const slow = await t.call("bitsight_get_alerts", {});
  assert.match(slow.text, /no answer within/);
  assert.equal(t.fetch.calls.length, 3, "a timeout is retried, and each attempt is abandoned at its own timeout");
});
