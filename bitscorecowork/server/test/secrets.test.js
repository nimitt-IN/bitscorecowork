"use strict";
/**
 * The token must never leave the process: not in a tool result, an error, a log line or the
 * evidence ledger. A sentinel token is used throughout, against upstreams that misbehave.
 */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const path = require("node:path");
const { fixture, SENTINEL, SENTINEL_FORMS, response, makeServer } = require("./helpers");
const { TOOLS } = require("../lib/mcp");

const G = "a940bb61-33c4-42c9-9231-c8194c305db3";
const assertClean = (text, where) => {
  for (const form of SENTINEL_FORMS) assert.ok(!text.includes(form), `the token appeared in ${where}`);
};

/** Arguments that pass validation for every tool, so each one reaches its upstream call. */
function argsFor(tool) {
  const special = {
    bitsight_set_token: { token: SENTINEL },
    bitsight_get_attribution_reasons: { company_guid: G, domain: "example.com" },
    bitscore_incident_deadlines: { india: { sector: "none" }, global: { nis2: true } },
    bitscore_cscrf_category: { entity_type: "mii" },
    bitscore_get_instrument: { id: "sebi-cscrf" },
    bitsight_get_remediation_plan: { company_guid: G, risk_vector: "dmarc" },
    bitsight_get_threat_evidence: { threat_guid: G, company_guid: G },
    bitsight_get_threat_companies: { threat_guid: G },
    bitsight_search_portfolio_company: { query: "x" },
  };
  if (special[tool.name]) return special[tool.name];
  const args = {};
  for (const req of tool.inputSchema.required ?? []) args[req] = G;
  return args;
}

async function runEveryTool(handler, env) {
  const s = makeServer({ handler, env });
  const seen = [];
  let id = 0;
  for (const tool of TOOLS) {
    if (tool.name === "bitsight_clear_token") continue;
    await s.server.handleLine(JSON.stringify({ jsonrpc: "2.0", id: ++id, method: "tools/call", params: { name: tool.name, arguments: argsFor(tool) } }));
    seen.push(tool.name);
  }
  await s.server.handleLine(JSON.stringify({ jsonrpc: "2.0", id: ++id, method: "tools/call", params: { name: "bitscore_evidence_ledger", arguments: {} } }));
  await s.server.idle();
  return { s, seen, output: s.written.join("") + s.logged.join("") };
}

test("an upstream that echoes the Authorization header cannot leak the token", async () => {
  const echo = (url, init) =>
    response(500, { detail: `request to ${url.href} carried ${init.headers?.Authorization} ${JSON.stringify(init.headers)} token=${SENTINEL}` });
  const { s, seen, output } = await runEveryTool(echo, { CLAUDE_PLUGIN_OPTION_BITSIGHT_API_TOKEN: SENTINEL });
  assert.ok(seen.length >= 33);
  assert.ok(s.fetch.calls.length >= 25, "the tools did reach the upstream");
  assert.ok(s.fetch.calls.some((c) => c.headers.Authorization?.includes(SENTINEL_FORMS[1])), "and Bitsight calls did carry the token");
  assert.equal(s.written.length, seen.length + 1, "every call was answered");
  assertClean(output, "server output with an echoing upstream");
  assert.match(output, /\[redacted\]/, "the echoed value was scrubbed, so the scrubber is exercised");
  assertClean(JSON.stringify(s.server.ctx.ledger.list()), "the evidence ledger");
});

test("successful responses, 401s and network failures do not leak the token either", async () => {
  const cases = {
    ok: () => response(200, { links: { next: null }, count: 0, results: [], data: { schema_version: "2.0" }, customer: fixture("users-current").customer }),
    unauthorised: () => response(401, { detail: "Invalid token." }),
    down: () => {
      throw Object.assign(new TypeError(`fetch failed for token ${SENTINEL}`), { cause: { code: "ECONNREFUSED" } });
    },
  };
  for (const [name, handler] of Object.entries(cases)) {
    const { s, output } = await runEveryTool(handler, { BITSIGHT_API_TOKEN_FROM_PLUGIN: SENTINEL });
    assertClean(output, `server output (${name})`);
    assertClean(JSON.stringify(s.server.ctx.ledger.list()), `the ledger (${name})`);
  }
});

test("a token given to bitsight_set_token is never echoed, stored or rejected", async () => {
  for (const status of [200, 401, 403, 500]) {
    const s = makeServer({ env: {}, handler: () => response(status, {}) });
    await s.server.handleLine(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "bitsight_set_token", arguments: { token: SENTINEL } } }));
    await s.server.handleLine(JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "bitsight_auth_status", arguments: {} } }));
    await s.server.handleLine(JSON.stringify({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "bitsight_set_token", arguments: { tokn: SENTINEL } } }));
    await s.server.handleLine(JSON.stringify({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "bitsight_set_token", arguments: { token: SENTINEL, extra: SENTINEL } } }));
    assertClean(s.written.join("") + s.logged.join(""), `output after set_token (HTTP ${status})`);
  }
});

test("a line that fails to parse is never logged, even when it holds a token", async () => {
  const s = makeServer({ env: {} });
  await s.server.handleLine(`{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"bitsight_set_token","arguments":{"token":"${SENTINEL}"`);
  assert.equal(s.written.length, 1);
  assert.equal(JSON.parse(s.written[0]).error.code, -32700);
  assertClean(s.written.join("") + s.logged.join(""), "the parse-error path");
});

test("the real process: token in the environment, echoing upstream, nothing on stdout or stderr", async () => {
  const child = spawn(process.execPath, ["--require", path.join(__dirname, "helpers", "mock-fetch.cjs"), path.join(__dirname, "..", "index.js")], {
    env: { PATH: process.env.PATH, CLAUDE_PLUGIN_OPTION_BITSIGHT_API_TOKEN: SENTINEL, MOCK_MODE: "echo" },
    stdio: ["pipe", "pipe", "pipe"],
  });
  let out = "";
  child.stdout.on("data", (d) => (out += d));
  child.stderr.on("data", (d) => (out += d));
  let id = 0;
  for (const name of ["bitsight_auth_status", "bitsight_get_alerts", "bitsight_whoami", "bitsight_get_portfolio", "bitscore_evidence_ledger"]) {
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: ++id, method: "tools/call", params: { name, arguments: {} } }) + "\n");
  }
  child.stdin.end();
  const code = await new Promise((resolve) => child.on("exit", resolve));
  assert.equal(code, 0);
  assert.equal(out.split("\n").filter(Boolean).length, 5);
  assertClean(out, "the spawned server's stdout and stderr");
  assert.match(out, /\[redacted\]/);
});
