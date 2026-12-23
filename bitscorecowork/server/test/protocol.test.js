"use strict";
/** The real server as a child process, driven over stdio exactly as an MCP client would. */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const path = require("node:path");
const { SENTINEL, SENTINEL_FORMS } = require("./helpers");
const { SERVER_VERSION, SERVER_INSTRUCTIONS } = require("../lib/mcp");

const SERVER = path.join(__dirname, "..", "index.js");
const MOCK = path.join(__dirname, "helpers", "mock-fetch.cjs");

/** Start the server; `lines()` resolves with stdout lines once `n` have arrived. */
function start(env = {}) {
  const child = spawn(process.execPath, ["--require", MOCK, SERVER], {
    env: { PATH: process.env.PATH, ...env },
    stdio: ["pipe", "pipe", "pipe"],
  });
  let out = "";
  let err = "";
  const waiters = [];
  const parsed = () => out.split("\n").filter(Boolean).map((l) => JSON.parse(l));
  const check = () => {
    for (const w of [...waiters]) {
      if (parsed().length >= w.n) {
        waiters.splice(waiters.indexOf(w), 1);
        w.resolve(parsed());
      }
    }
  };
  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (d) => {
    out += d;
    check();
  });
  child.stderr.setEncoding("utf8");
  child.stderr.on("data", (d) => (err += d));
  const exited = new Promise((resolve) => child.on("exit", (code) => resolve(code)));
  return {
    send: (msg) => child.stdin.write((typeof msg === "string" ? msg : JSON.stringify(msg)) + "\n"),
    raw: (text) => child.stdin.write(text),
    lines: (n, ms = 5000) =>
      new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`expected ${n} lines, got ${parsed().length}: ${out.slice(0, 500)}`)), ms);
        waiters.push({ n, resolve: (v) => (clearTimeout(timer), resolve(v)) });
        check();
      }),
    end: () => child.stdin.end(),
    exited,
    stdout: () => out,
    stderr: () => err,
    all: () => out + err,
    kill: () => child.kill(),
  };
}

const init = (id, protocolVersion) => ({ jsonrpc: "2.0", id, method: "initialize", params: { protocolVersion, capabilities: {}, clientInfo: { name: "test", version: "1" } } });

test("initialize negotiates old and new protocol versions", async () => {
  const s = start();
  try {
    s.send(init(1, "2024-11-05"));
    s.send(init(2, "2025-03-26"));
    s.send(init(3, "2025-06-18"));
    s.send(init(4, "2025-11-25"));
    s.send(init(5, "2099-01-01"));
    s.send(init(6, undefined));
    const lines = await s.lines(6);
    assert.deepEqual(lines.map((l) => l.result.protocolVersion), ["2024-11-05", "2025-03-26", "2025-06-18", "2025-11-25", "2025-11-25", "2025-11-25"]);
    const r = lines[0].result;
    assert.deepEqual(r.capabilities, { tools: {} }, "only tools are declared");
    assert.deepEqual(r.serverInfo, { name: "bitsight", title: "BitScoreCoWork — Bitsight", version: SERVER_VERSION });
    assert.equal(r.instructions, SERVER_INSTRUCTIONS);
    assert.ok(r.instructions.length < 3000, `instructions are ${r.instructions.length} characters`);
  } finally {
    s.end();
    await s.exited;
  }
});

test("ping, notifications, and methods that are not offered", async () => {
  const s = start();
  try {
    s.send({ jsonrpc: "2.0", method: "notifications/initialized" });
    s.send({ jsonrpc: "2.0", method: "notifications/roots/list_changed" });
    s.send({ jsonrpc: "2.0", method: "some/unknown/notification" });
    s.send({ jsonrpc: "2.0", id: 1, method: "ping" });
    s.send({ jsonrpc: "2.0", id: "two", method: "resources/list" });
    s.send({ jsonrpc: "2.0", id: 3, method: "prompts/list" });
    s.send({ jsonrpc: "2.0", id: 4, method: "nope/nothing" });
    s.send({ jsonrpc: "2.0", id: 5, result: {} });
    s.send({ jsonrpc: "2.0", id: 6, method: "ping" });
    const lines = await s.lines(5);
    assert.deepEqual(lines[0], { jsonrpc: "2.0", id: 1, result: {} });
    assert.deepEqual(lines[1], { jsonrpc: "2.0", id: "two", error: { code: -32601, message: "Method not found: resources/list" } });
    assert.equal(lines[2].error.code, -32601);
    assert.equal(lines[3].error.code, -32601);
    assert.deepEqual(lines[4], { jsonrpc: "2.0", id: 6, result: {} }, "notifications and stray responses were not answered");
  } finally {
    s.end();
    await s.exited;
  }
});

test("malformed input gets a JSON-RPC error and the server keeps running", async () => {
  const s = start();
  try {
    s.send("null");
    s.send("42");
    s.send('"hello"');
    s.send("this is not json {");
    s.send("{}");
    s.send({ jsonrpc: "2.0", id: 9 });
    s.send({ jsonrpc: "1.0", id: 10, method: "ping" });
    s.send({ jsonrpc: "2.0", id: { a: 1 }, method: "ping" });
    s.send({ jsonrpc: "2.0", id: true, method: "ping" });
    s.send("");
    s.send("   ");
    s.send({ jsonrpc: "2.0", id: 11, method: "ping" });
    const lines = await s.lines(10);
    // Responses are written as each message is handled, so their order is not the input order.
    const anonymous = lines.filter((l) => l.id === null).map((l) => l.error.code).sort((x, y) => x - y);
    assert.deepEqual(anonymous, [-32700, -32600, -32600, -32600, -32600, -32600, -32600], "null, 42, a string, {}, and two bad ids are invalid requests; the garbage line is a parse error");
    const byId = Object.fromEntries(lines.filter((l) => l.id !== null).map((l) => [l.id, l]));
    assert.equal(byId[9].error.code, -32600);
    assert.match(byId[9].error.message, /method is missing/);
    assert.equal(byId[10].error.code, -32600);
    assert.deepEqual(byId[11], { jsonrpc: "2.0", id: 11, result: {} }, "the server is still answering");
    assert.match(s.stderr(), /could not parse an incoming line \(18 characters\)/);
    assert.doesNotMatch(s.stderr(), /this is not json/, "the offending line is not logged");
  } finally {
    s.end();
    await s.exited;
  }
});

test("batches are answered as a batch, capped at ten", async () => {
  const s = start();
  try {
    s.send([
      { jsonrpc: "2.0", id: 1, method: "ping" },
      { jsonrpc: "2.0", method: "notifications/initialized" },
      { jsonrpc: "2.0", id: 2, method: "nope" },
      7,
    ]);
    s.send([]);
    s.send(Array.from({ length: 11 }, (_, i) => ({ jsonrpc: "2.0", id: i + 100, method: "ping" })));
    s.send([{ jsonrpc: "2.0", method: "notifications/initialized" }]);
    s.send(Array.from({ length: 10 }, (_, i) => ({ jsonrpc: "2.0", id: i + 200, method: "ping" })));
    const lines = await s.lines(4);
    const batches = lines.filter(Array.isArray);
    const singles = lines.filter((l) => !Array.isArray(l));
    assert.equal(batches.length, 2);
    const mixed = batches.find((b) => b.length === 3);
    assert.deepEqual(mixed.map((r) => [r.id, r.error?.code ?? "ok"]), [[1, "ok"], [2, -32601], [null, -32600]]);
    const ten = batches.find((b) => b.length === 10);
    assert.deepEqual(ten.map((r) => r.id), Array.from({ length: 10 }, (_, i) => i + 200), "ten requests get ten answers, in order");
    assert.equal(singles.length, 2, "a batch of notifications alone gets no reply");
    assert.ok(singles.every((l) => l.id === null && l.error.code === -32600));
    assert.ok(singles.some((l) => /empty batch/.test(l.error.message)));
    assert.ok(singles.some((l) => /at most 10 messages; this one holds 11/.test(l.error.message)));
  } finally {
    s.end();
    await s.exited;
  }
});

test("tools/list: every tool has a title, annotations and a schema, inside the size budget", async () => {
  const s = start();
  try {
    s.send({ jsonrpc: "2.0", id: 1, method: "tools/list" });
    const [line] = await s.lines(1);
    const bytes = Buffer.byteLength(JSON.stringify(line));
    assert.ok(bytes < 20_000, `tools/list is ${bytes} bytes; the budget is 20,000`);
    const tools = line.result.tools;
    assert.equal(tools.length, 35);
    assert.equal(new Set(tools.map((t) => t.name)).size, tools.length);
    for (const t of tools) {
      assert.match(t.name, /^(bitsight|bitscore)_[a-z_]+$/);
      assert.ok(typeof t.title === "string" && t.title.length > 2, `${t.name} has no title`);
      assert.ok(typeof t.description === "string" && t.description.length >= 40 && t.description.length <= 320, `${t.name} description is ${t.description?.length} characters`);
      assert.equal(typeof t.annotations?.readOnlyHint, "boolean", `${t.name} has no readOnlyHint`);
      assert.equal(t.inputSchema.type, "object");
      assert.doesNotMatch(JSON.stringify(t), /"_[a-zA-Z]+":/, `${t.name} leaks a private schema key`);
      if (t.outputSchema) assert.equal(t.outputSchema.type, "object");
      // Descriptions say what a tool returns; behavioural rules live in the server instructions.
      assert.doesNotMatch(t.description, /\b(always|never) call\b|\bIMPORTANT\b|\byou must\b|call this first/i, `${t.name} description gives orders`);
    }
    const names = tools.map((t) => t.name);
    // The core tools are all present.
    for (const old of [
      "bitsight_auth_status", "bitsight_set_token", "bitsight_clear_token", "bitsight_search_portfolio_company",
      "bitsight_get_company_details", "bitsight_get_findings_summary", "bitsight_get_findings", "bitsight_get_assets",
      "bitsight_get_portfolio", "bitsight_get_alerts", "bitsight_get_rating_change_insights", "bitsight_get_industry_benchmark",
      "bitsight_list_threats", "bitsight_get_threat_companies", "bitsight_get_threat_evidence", "bitsight_get_remediation_plan",
      "bitsight_get_exposed_credentials", "bitsight_get_threat_attestations", "bitscore_cyber_weather_today",
    ]) {
      assert.ok(names.includes(old), `${old} is missing`);
    }
    const writers = tools.filter((t) => t.annotations.readOnlyHint === false).map((t) => t.name);
    assert.deepEqual(writers, ["bitsight_set_token", "bitsight_clear_token"], "only the session-token tools change anything, and only this process's memory");
    for (const name of ["bitsight_whoami", "bitsight_capabilities", "bitsight_get_breach_events", "bitsight_get_service_providers",
      "bitsight_get_product_dependencies", "bitsight_get_portfolio_statistics", "bitsight_get_remediation_progress",
      "bitsight_get_attribution_reasons", "bitsight_get_certificates", "bitscore_find_regulations", "bitscore_incident_deadlines",
      "bitscore_get_instrument", "bitscore_cscrf_category", "bitscore_cyber_weather_headlines", "bitscore_evidence_ledger"]) {
      assert.ok(tools.find((t) => t.name === name)?.outputSchema, `${name} should declare an outputSchema`);
    }
    // The register lookups publish each top-level flag and figure as a typed property.
    const typed = (name, type) => Object.entries(tools.find((t) => t.name === name).inputSchema.properties).filter(([, spec]) => spec.type === type).map(([key]) => key);
    assert.equal(typed("bitscore_find_regulations", "boolean").length, 36);
    for (const flag of ["india_operations", "india_personal_data", "india_listed", "india_financial_regulated", "nydfs", "eu_personal_data", "uk_personal_data", "au_apra", "nz_rbnz", "sg_mas_bank", "ae_difc", "ca_frfi"]) {
      assert.ok(typed("bitscore_find_regulations", "boolean").includes(flag), `${flag} is not a typed boolean`);
    }
    assert.deepEqual(typed("bitscore_cscrf_category", "number"), ["registered_clients", "clientele_trading_volume", "collateral_with_ccs", "aum", "corpus", "auc", "folios"]);
    for (const name of ["bitscore_find_regulations", "bitscore_cscrf_category"]) {
      const schema = tools.find((t) => t.name === name).inputSchema;
      assert.equal(schema.propertyNames, undefined, `${name} publishes an untyped argument`);
      assert.equal(schema.additionalProperties, undefined, `${name} publishes an untyped argument`);
    }
    for (const t of tools.filter((x) => x.name.startsWith("bitscore_") && /regulations|deadlines|instrument|cscrf/.test(x.name))) {
      assert.match(t.description, /Sends only these (flags|arguments|figures)/, `${t.name} must say what it sends`);
    }
  } finally {
    s.end();
    await s.exited;
  }
});

test("tools/call: unknown tool is a protocol error; bad arguments are a tool error", async () => {
  const s = start({ CLAUDE_PLUGIN_OPTION_BITSIGHT_API_TOKEN: SENTINEL });
  try {
    s.send({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "bitsight_delete_everything", arguments: {} } });
    s.send({ jsonrpc: "2.0", id: 2, method: "tools/call", params: {} });
    s.send({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "constructor" } });
    s.send({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "bitsight_get_findings", arguments: { company_guid: "abc", risk_vector: "nope" } } });
    s.send({ jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "bitsight_get_alerts", arguments: [] } });
    s.send({ jsonrpc: "2.0", id: 6, method: "tools/call", params: { name: "bitsight_get_alerts" } });
    const lines = await s.lines(6);
    const byId = Object.fromEntries(lines.map((l) => [l.id, l]));
    assert.deepEqual(byId[1].error, { code: -32602, message: "Unknown tool: bitsight_delete_everything" });
    assert.equal(byId[2].error.code, -32602);
    assert.equal(byId[3].error.code, -32602);
    assert.equal(byId[4].result.isError, true);
    assert.match(byId[4].result.content[0].text, /is not a Bitsight risk vector/);
    assert.equal(byId[5].result.isError, true);
    assert.match(byId[5].result.content[0].text, /arguments must be an object/);
    const ok = JSON.parse(byId[6].result.content[0].text);
    assert.equal(ok.count, 0);
    assert.equal(ok._evidence.ref, "E1");
  } finally {
    s.end();
    await s.exited;
  }
});

test("stdin closing does not drop a request that is still in flight", async () => {
  const s = start({ CLAUDE_PLUGIN_OPTION_BITSIGHT_API_TOKEN: SENTINEL, MOCK_DELAY_MS: "300" });
  s.send({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "bitsight_get_alerts", arguments: {} } });
  // The last line has no trailing newline, as happens when a client writes and closes.
  s.raw(JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "bitsight_get_threat_attestations", arguments: {} } }));
  s.end();
  const code = await s.exited;
  assert.equal(code, 0);
  const lines = s.stdout().split("\n").filter(Boolean).map((l) => JSON.parse(l));
  assert.deepEqual(lines.map((l) => l.id).sort(), [1, 2]);
  assert.ok(lines.every((l) => l.result && !l.result.isError));
});

test("stdout carries only JSON-RPC, one message per line", async () => {
  const s = start({ CLAUDE_PLUGIN_OPTION_BITSIGHT_API_TOKEN: SENTINEL });
  s.send(init(1, "2025-06-18"));
  s.send("garbage");
  s.send({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "bitscore_cyber_weather_today", arguments: {} } });
  s.send({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "bitsight_whoami", arguments: {} } });
  await s.lines(4);
  s.end();
  await s.exited;
  for (const line of s.stdout().split("\n").filter(Boolean)) {
    const msg = JSON.parse(line);
    assert.equal(msg.jsonrpc, "2.0");
    assert.ok("result" in msg || "error" in msg);
  }
  for (const form of SENTINEL_FORMS) assert.ok(!s.all().includes(form));
});
