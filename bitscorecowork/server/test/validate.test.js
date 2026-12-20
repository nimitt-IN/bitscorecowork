"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { validateArgs, publicSchema, ValidationError } = require("../lib/validate");
const { TOOLS } = require("../lib/mcp");

const schema = {
  type: "object",
  properties: {
    company_guid: { type: "string", _id: true },
    risk_vector: { type: "string", _vector: true },
    min_severity: { type: "string", enum: ["severe", "material"], _case: "lower" },
    state: { type: "string", enum: ["EXPOSED", "MITIGATED"], _case: "upper" },
    importance: { type: "string", _case: "lower", _list: ["critical", "high", "medium", "low"] },
    since: { type: "string", _date: true },
    until: { type: "string", format: "date" },
    limit: { type: "integer", _min: 1, _max: 100 },
    offset: { type: "integer", minimum: 0 },
    ratio: { type: "number", minimum: 0, maximum: 1 },
    deep: { type: "boolean" },
    q: { type: "string", _free: true, _maxLen: 10 },
    sort: { type: "string", _enum: ["a", "-a"] },
    nested: { type: "object", properties: { sector: { enum: ["rbi", "none"] } }, _flags: ["listed"], required: ["sector"] },
  },
  required: ["company_guid"],
};
const ok = (args) => validateArgs(schema, { company_guid: "abc-1", ...args });
const bad = (args, pattern) => assert.throws(() => ok(args), (err) => err instanceof ValidationError && pattern.test(err.message), JSON.stringify(args));

test("required arguments", () => {
  assert.throws(() => validateArgs(schema, {}), /company_guid is required/);
  assert.throws(() => validateArgs(schema, { company_guid: null }), /company_guid is required/);
  assert.throws(() => validateArgs(schema, { company_guid: "  " }), /company_guid is required/);
  assert.throws(() => validateArgs(schema, undefined), /company_guid is required/);
  assert.throws(() => validateArgs(schema, []), /arguments must be an object/);
  assert.throws(() => validateArgs(schema, "x"), /arguments must be an object/);
  assert.deepEqual(ok({}), { company_guid: "abc-1" });
});

test("unknown argument names are refused, including prototype names", () => {
  bad({ severity_gte: 8 }, /Unknown argument "severity_gte"\. This tool takes: company_guid, /);
  bad({ Limit: 5 }, /Unknown argument "Limit"/);
  assert.throws(() => validateArgs(schema, JSON.parse('{"company_guid":"a","__proto__":{"x":1}}')), /Unknown argument "__proto__"/);
  bad({ constructor: 1 }, /Unknown argument "constructor"/);
  assert.throws(() => validateArgs({ type: "object", properties: {} }, { a: 1 }), /takes no arguments/);
  assert.deepEqual(validateArgs({ type: "object", properties: {} }, undefined), {});
});

test("null and empty optional arguments are treated as absent", () => {
  assert.deepEqual(ok({ limit: null, q: "", since: undefined, risk_vector: "  " }), { company_guid: "abc-1" });
});

test("types are checked; only a number or a boolean spelt as text is read as what it spells", () => {
  // A client that does not know an argument's type sends it as text.
  assert.equal(ok({ limit: "5" }).limit, 5);
  assert.equal(ok({ limit: " 7 " }).limit, 7);
  assert.equal(ok({ deep: "true" }).deep, true);
  assert.equal(ok({ deep: "FALSE" }).deep, false);
  assert.equal(ok({ deep: " True " }).deep, true);
  assert.equal(ok({ ratio: "0.5" }).ratio, 0.5);
  for (const v of ["5 rows", "1e3", "0x10", "five", "5.", ".5", "+5", "١٢", "5,000", [5], { v: 5 }, true]) bad({ limit: v }, /limit must be an integer/);
  bad({ limit: "5.5" }, /limit must be a whole number/);
  for (const v of ["yes", "no", "1", "0", 1, 0, "t", "truee", "true false", ["true"], {}]) bad({ deep: v }, /deep must be true or false/);
  bad({ limit: 5.5 }, /limit must be a whole number/);
  bad({ limit: NaN }, /limit must be a finite number/);
  bad({ limit: Infinity }, /limit must be a finite number/);
  bad({ q: 5 }, /q must be a string/);
  bad({ ratio: "half" }, /ratio must be a number/);
  bad({ nested: "x" }, /nested must be an object/);
  bad({ nested: [] }, /nested must be an object/);
  assert.equal(ok({ ratio: 0.5 }).ratio, 0.5);
  assert.equal(ok({ deep: false }).deep, false);
});

test("ranges are rejected, not clamped", () => {
  bad({ limit: 0 }, /limit must be at least 1/);
  bad({ limit: 101 }, /limit must be at most 100/);
  bad({ offset: -1 }, /offset must be at least 0/);
  bad({ ratio: 1.5 }, /ratio must be at most 1/);
  assert.equal(ok({ limit: 100 }).limit, 100);
  assert.equal(ok({ offset: 0 }).offset, 0);
  bad({ q: "x".repeat(11) }, /q must be at most 10 characters/);
});

test("enums, hidden enums, case folding and comma lists", () => {
  assert.equal(ok({ min_severity: " Material " }).min_severity, "material");
  bad({ min_severity: "critical" }, /min_severity must be one of severe, material/);
  assert.equal(ok({ state: "exposed" }).state, "EXPOSED");
  bad({ state: "open" }, /state must be one of EXPOSED, MITIGATED/);
  assert.equal(ok({ sort: "-a" }).sort, "-a");
  bad({ sort: "bogus" }, /sort must be one of a, -a/);
  assert.equal(ok({ importance: "High, critical ,high" }).importance, "high,critical");
  bad({ importance: "high,urgent" }, /importance must be one or more of critical, high, medium, low, comma-separated/);
  bad({ importance: "," }, /importance must be one or more of/);
});

test("dates must be real YYYY-MM-DD dates", () => {
  assert.equal(ok({ since: "2026-12-20" }).since, "2026-12-20");
  assert.equal(ok({ until: "2026-01-31" }).until, "2026-01-31");
  bad({ since: "20 Dec 2026" }, /since must be a real date written YYYY-MM-DD/);
  bad({ since: "2026-02-30" }, /since must be a real date/);
  bad({ until: "2026-12-20T00:00:00Z" }, /until must be a real date/);
});

test("identifiers and risk vectors", () => {
  assert.throws(() => validateArgs(schema, { company_guid: ".." }), /company_guid is not a valid identifier/);
  assert.throws(() => validateArgs(schema, { company_guid: "a/b" }), /not a valid identifier/);
  assert.equal(ok({ risk_vector: "Patching_Cadence" }).risk_vector, "critical_vulnerability_management");
  assert.equal(ok({ risk_vector: "web_application_security" }).risk_vector, "web_appsec");
  bad({ risk_vector: "not_a_real_vector" }, /is not a Bitsight risk vector.*Valid values: botnet_infections/);
  bad({ risk_vector: "mobile_application_security" }, /retired by Bitsight on 16 August 2026/);
});

test("nested objects and flag sets", () => {
  assert.deepEqual(ok({ nested: { sector: "rbi", listed: true } }).nested, { sector: "rbi", listed: true });
  bad({ nested: { listed: true } }, /nested\.sector is required/);
  bad({ nested: { sector: "sebi" } }, /nested\.sector must be one of rbi, none/);
  bad({ nested: { sector: "rbi", listed: "yes" } }, /nested\.listed must be true or false/);
  bad({ nested: { sector: "rbi", other: true } }, /Unknown argument "nested\.other"\. This tool takes: nested\.sector, nested\.listed/);
});

test("publicSchema strips private keys and publishes flag sets compactly", () => {
  const pub = publicSchema(schema);
  const text = JSON.stringify(pub);
  assert.doesNotMatch(text, /"_[a-zA-Z]+"/);
  assert.deepEqual(pub.properties.limit, { type: "integer" });
  assert.deepEqual(pub.properties.min_severity, { enum: ["severe", "material"] }, "an enum needs no separate string type");
  assert.deepEqual(pub.properties.sort, { type: "string" });
  assert.deepEqual(pub.properties.nested.propertyNames, { enum: ["sector", "listed"] });
  assert.deepEqual(pub.properties.nested.additionalProperties, { type: "boolean" });
  assert.deepEqual(pub.required, ["company_guid"]);
  assert.equal(schema.properties.limit._max, 100, "the source schema is not mutated");
});

test("every tool's schema is well formed and rejects an unknown argument", () => {
  for (const tool of TOOLS) {
    assert.equal(tool.inputSchema.type, "object", tool.name);
    assert.ok(tool.inputSchema.properties && typeof tool.inputSchema.properties === "object", tool.name);
    for (const req of tool.inputSchema.required ?? []) assert.ok(Object.hasOwn(tool.inputSchema.properties, req), `${tool.name}.${req}`);
    assert.throws(() => validateArgs(tool.inputSchema, { definitely_not_an_argument: 1 }), /Unknown argument/, tool.name);
    for (const [name, spec] of Object.entries(tool.inputSchema.properties)) {
      if (/guid$/.test(name) && name !== "company_guids") assert.equal(spec._id, true, `${tool.name}.${name} must be checked as an identifier`);
    }
  }
  const findings = TOOLS.find((t) => t.name === "bitsight_get_findings");
  assert.ok(!Object.hasOwn(findings.inputSchema.properties, "severity_gte"), "the hidden severity_gte argument is gone");
});
