"use strict";
/**
 * The page renderer: data goes in as data, the page has no way out, no file is replaced, and
 * what cannot be right is refused with every reason listed.
 */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const crypto = require("node:crypto");
const { spawnSync } = require("node:child_process");
const PAGES = path.join(__dirname, "..", "..", "pages");
const RENDER = path.join(PAGES, "render.cjs");
const { validate, build, relativeDates, VERSION, DISCLAIMER } = require(RENDER);
const graph = require(path.join(PAGES, "graph.js"));

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "bitscore-pages-"));
const run = (args, input, cwd = tmp()) => ({ cwd, ...spawnSync(process.execPath, [RENDER, ...args], { input, cwd, encoding: "utf8" }) });
const ev = [{ ref: "E1", source: "bitsight_get_company_details", fetched_at: "2026-12-23 04:00", rows: 1, complete: true }, { ref: "E2", source: "bitsight_get_alerts", fetched_at: "2026-12-23 04:00", rows: null, complete: null }];
const front = (extra = {}) => ({ design: "front", skill: "boardpack", title: "T", tlp: "AMBER", front: [{ title: "P", ref: "E1" }], evidence: ev, ...extra });
const names = fs.readdirSync(path.join(PAGES, "samples")).map((f) => f.slice(0, -5));

test("every sample is valid, marked as a sample, public, and about the invented company", () => {
  assert.ok(names.length >= 9);
  const designs = new Set();
  for (const n of names) {
    const d = relativeDates(JSON.parse(fs.readFileSync(path.join(PAGES, "samples", `${n}.json`), "utf8")), new Date("2026-12-23T06:00:00Z"));
    assert.deepEqual(validate(d), [], n);
    assert.deepEqual([d.sample, d.tlp, d.company], [true, "CLEAR", "Meridian Foods Ltd"], n);
    assert.doesNotMatch(JSON.stringify(d), /\{[+-]\d/);
    designs.add(d.design);
  }
  assert.equal(designs.size, 6, "all six designs have a sample");
});

test("hostile text stays data: nothing in it can close the element, add markup or reach a link", () => {
  const evil = `</script><script>alert(1)</script><img src=x onerror=alert(1)>\u2028"';--></style>`;
  const d = front({ title: evil, company: evil, front: [{ title: evil, text: evil }], sections: [{ heading: evil, items: [evil], table: { columns: [evil], rows: [[{ text: evil }]] } }] });
  assert.deepEqual(validate(d), []);
  const html = build(d);
  assert.equal((html.match(/<script/g) ?? []).length, 2, "the data block and the fixed script, no more");
  assert.equal((html.match(/<\/script/g) ?? []).length, 2);
  assert.doesNotMatch(html, /<img/);
  assert.doesNotMatch(html.slice(html.indexOf('<script type="application/json"')), /\u2028/);
  const data = JSON.parse(html.match(/id="data">([\s\S]*?)<\/script>/)[1]);
  assert.equal(data.title, evil, "and it is shown exactly as it was");
  for (const url of ["javascript:alert(1)", "http://a.example", "data:text/html,x", "//a.example", " https", 7]) {
    assert.ok(validate(front({ sections: [{ heading: "h", items: [{ text: "x", url }] }] })).some((p) => /https:\/\/ link/.test(p)), String(url));
  }
});

test("the page has no way out: no outside address is loaded and the policy forbids it", () => {
  const html = build(front());
  const csp = html.match(/Content-Security-Policy" content="([^"]+)"/)[1];
  assert.match(csp, /^default-src 'none'; script-src 'sha256-/);
  assert.doesNotMatch(csp, /unsafe-eval|https?:|\*|script-src[^;]*unsafe-inline/);
  assert.match(csp, /base-uri 'none'; form-action 'none'/);
  const js = html.match(/<script>([\s\S]*)<\/script>\s*<\/body>/)[1];
  assert.ok(csp.includes(crypto.createHash("sha256").update(js).digest("base64")), "the policy names exactly this script");
  assert.doesNotMatch(js, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\(|new Function|fetch\(|XMLHttpRequest|WebSocket|sendBeacon|localStorage|document\.cookie|import\(/);
  assert.doesNotMatch(html, /\s(src|srcset)=/);
  const css = html.match(/<style>([\s\S]*?)<\/style>/)[1];
  assert.doesNotMatch(css, /@import|url\((?!data:font\/woff2)/);
  const addresses = [...html.replace(/w3\.org\/2000\/svg/g, "").matchAll(/https?:\/\/[^\s"'<)]+/g)].map((m) => m[0]);
  assert.deepEqual(addresses.filter((a) => a !== "http://www."), []);
});

test("footer: copyright, TLP, the notice and a feedback link that carries no data", () => {
  const html = build(front({ company: "SECRETCO", tlp: "RED" }), new Date("2027-03-01T00:00:00Z"));
  const { meta } = JSON.parse(html.match(/id="data">([\s\S]*?)<\/script>/)[1]);
  assert.equal(meta.copyright, "© 2027 BitScore Cybertech LLP");
  assert.equal(meta.disclaimer, "Super intelligence generated. A human must verify everything before acting on it.");
  const mail = new URL(meta.feedback);
  assert.equal(`${mail.protocol}${mail.pathname}`, "mailto:nimitt@bitscore.ai.in");
  assert.equal(mail.searchParams.get("subject"), `BitScoreCoWork ${VERSION} feedback: boardpack`);
  assert.doesNotMatch(meta.feedback, /SECRETCO/);
  assert.match(html, /@bottom-center\{content:"© 2027 BitScore Cybertech LLP {2}\| {2}TLP:RED {2}\| {2}Super intelligence/);
  const rules = fs.readFileSync(path.join(PAGES, "..", "reference", "rules", "pages.md"), "utf8");
  assert.ok(rules.includes(DISCLAIMER), "the reply's footer and the page's say the same");
});

test("what cannot be right is refused, all at once, each with its place", () => {
  const bad = (d, re) => assert.ok(validate(d).some((p) => re.test(p)), `${re}: ${JSON.stringify(validate(d))}`);
  for (const d of [null, [], "x", 1, {}]) assert.ok(validate(d).length > 0);
  bad(front({ extra: 1 }), /page\.extra: is not a known field/);
  bad(front({ __proto__: null, constructor: 1 }), /constructor: is not a known field/);
  bad((({ evidence, ...rest }) => rest)(front()), /needs `evidence`/);
  bad(front({ front: [{ title: "x", ref: "E9" }] }), /cites E9, which is not in `evidence`/);
  bad(front({ as_of: "2026-02-30" }), /real date/);
  bad(front({ sample: true }), /CLEAR on a sample/);
  bad(front({ sections: [{ heading: "h", table: { columns: ["a", "b"], rows: [["x"]] } }] }), /1 cells for 2 columns/);
  bad(front({ facts: [{ value: NaN, label: "x" }] }), /must be a number/);
  assert.ok(validate({ design: "front", tlp: "PINK", front: [] }).length >= 4, "every problem, not the first");
  const dial = (d) => ({ ...front(), design: "dial", front: undefined, dial: d });
  const D = (d) => { const x = dial(d); delete x.front; return x; };
  assert.deepEqual(validate(D({ rating: 720, band: "Intermediate" })), []);
  assert.deepEqual(validate(D({ rating: null })), []);
  bad(D({ rating: 740, band: "Intermediate" }), /is Advanced for a rating of 740/);
  bad(D({ rating: 725, band: "Intermediate" }), /in tens/);
  bad(D({ rating: 0, band: "Basic" }), /250 to 900/);
  bad(D({ rating: null, band: "Basic" }), /left out when there is no rating/);
});

const M = (over = {}) => ({
  columns: ["a", "b", "c"],
  nodes: [
    { id: "x", label: "x", column: 0, kind: "entry", status: "seen", ref: "E1" }, { id: "y", label: "y", column: 0, kind: "entry", status: "seen", ref: "E1" },
    { id: "m", label: "m", column: 1, kind: "step", status: "assumed" }, { id: "t", label: "t", column: 2, kind: "target", status: "told" },
  ],
  edges: [{ from: "x", to: "m", status: "assumed" }, { from: "y", to: "m", status: "assumed" }, { from: "m", to: "t", status: "assumed" }, { from: "x", to: "t", status: "seen", ref: "E1" }],
  fixes: [{ id: "f", label: "f", removes: ["m"] }, { id: "g", label: "g", cuts: [["x", "t"]] }], ...over,
});
const mapPage = (map) => { const d = { ...front(), design: "map", map }; delete d.front; return d; };

test("a map: seen needs its evidence, ids must resolve, and code does the counting", () => {
  assert.deepEqual(validate(mapPage(M())), []);
  const noRef = M(); delete noRef.nodes[0].ref;
  assert.match(validate(mapPage(noRef)).join(), /marked seen without a `ref`/);
  assert.match(validate(mapPage(M({ edges: [{ from: "x", to: "zz", status: "assumed" }] }))).join(), /names zz/);
  assert.match(validate(mapPage(M({ fixes: [{ id: "f", label: "f" }] }))).join(), /needs `removes`/);
  assert.match(validate(mapPage(M({ nodes: [...M().nodes, M().nodes[0]] }))).join(), /repeats the id/);
  const s = graph.summary(M());
  assert.deepEqual([s.paths, s.seen_end_to_end, s.capped], [3, 0, false], "the direct path ends at a told target, so it is not seen end to end");
  assert.deepEqual(s.effects.map((e) => [e.id, e.closes]), [["f", 2], ["g", 1]]);
});

test("a map with a loop ends, a huge one stops at the cap and says so", () => {
  const loop = M({ edges: [...M().edges, { from: "m", to: "x", status: "assumed" }] });
  assert.equal(graph.summary(loop).paths, 4, "y, m, x, t is a path too; nothing is visited twice");
  const nodes = [{ id: "s", kind: "entry", status: "seen" }], edges = [];
  for (let c = 0; c < 8; c++) for (let i = 0; i < 10; i++) {
    nodes.push({ id: `${c}-${i}`, kind: c === 7 ? "target" : "step", status: "assumed" });
    for (let j = 0; j < (c ? 10 : 1); j++) edges.push({ from: c ? `${c - 1}-${j}` : "s", to: `${c}-${i}`, status: "assumed" });
  }
  const t = Date.now();
  const s = graph.summary({ nodes, edges });
  assert.deepEqual([s.paths, s.capped], [graph.CAP, true]);
  assert.ok(Date.now() - t < 2000);
});

test("a dead end that no target follows does not hang", () => {
  const nodes = [{ id: "s", kind: "entry", status: "seen" }, { id: "t", kind: "target", status: "seen" }], edges = [{ from: "s", to: "t", status: "seen" }];
  for (let c = 0; c < 9; c++) for (let i = 0; i < 12; i++) {
    nodes.push({ id: `${c}-${i}`, kind: "step", status: "assumed" });
    for (let j = 0; j < (c ? 12 : 1); j++) edges.push({ from: c ? `${c - 1}-${j}` : "s", to: `${c}-${i}`, status: "assumed" });
  }
  const t = Date.now();
  assert.equal(graph.summary({ nodes, edges }).paths, 1);
  assert.ok(Date.now() - t < 2000, `${Date.now() - t} ms`);
});

test("fail mode: what depends on a provider goes down with it, through others too", () => {
  const s = graph.summary({ mode: "fail", nodes: [{ id: "p", kind: "entry" }, { id: "q", kind: "entry" }, { id: "v", kind: "step" }, { id: "a", kind: "target" }, { id: "b", kind: "target" }], edges: [{ from: "p", to: "v" }, { from: "v", to: "a" }, { from: "p", to: "b" }, { from: "q", to: "b" }] });
  assert.deepEqual(s.effects.map((e) => [e.id, e.takes_down]), [["p", 2], ["q", 1]]);
});

test("the command: writes to the default folder, never replaces, --check writes nothing", () => {
  const cwd = tmp();
  const first = run(["-"], JSON.stringify(front()), cwd);
  assert.equal(first.status, 0, first.stderr);
  const out = JSON.parse(first.stdout);
  assert.match(out.file, /bitscorecowork-reports[\\/]boardpack-\d{4}-\d\d-\d\d-\d{4}\.html$/);
  assert.ok(out.open.startsWith("file:///"));
  if (process.platform !== "win32") assert.equal(fs.statSync(out.file).mode & 0o077, 0, "readable by its owner only");
  const a = JSON.parse(run(["-", "--out", "x.html"], JSON.stringify(front()), cwd).stdout).file;
  const before = fs.readFileSync(a, "utf8");
  const b = JSON.parse(run(["-", "--out", "x.html"], JSON.stringify(front({ title: "Other" })), cwd).stdout).file;
  assert.match(b, /x-2\.html$/);
  assert.equal(fs.readFileSync(a, "utf8"), before);
  const checked = run(["--check", "-"], JSON.stringify(mapPage(M())));
  assert.equal(JSON.parse(checked.stdout).map.paths, 3);
  assert.deepEqual(fs.readdirSync(checked.cwd), []);
});

test("the command: says what is wrong and leaves nothing behind", () => {
  for (const [args, input, re] of [
    [["-"], "not json", /not valid JSON/], [["-"], "", /not valid JSON/], [["-"], "{}", /problems:\n- page/], [[], "", /give a data file/],
    [["--bogus"], "", /unknown argument/], [["-", "--out"], "{}", /needs a value/], [["missing.json"], "", /ENOENT/],
    [["-", "--out", "x.exe"], JSON.stringify(front()), /\.html file/], [["--sample", "../../x"], "", /no sample called/], [["-"], " ".repeat(4_100_000), /over 4 MB/],
  ]) {
    const r = run(args, input);
    assert.equal(r.status, 1, args.join(" "));
    assert.match(r.stderr, re);
    assert.deepEqual(fs.readdirSync(r.cwd), [], args.join(" "));
  }
});

test("a check before the ledger is read needs no evidence; writing the page does", () => {
  const { evidence, ...draft } = mapPage(M());
  const checked = run(["--check", "-"], JSON.stringify(draft));
  assert.equal(JSON.parse(checked.stdout).map.paths, 3, checked.stderr);
  assert.match(run(["-"], JSON.stringify(draft)).stderr, /not in `evidence`|needs `evidence`/);
});

test("ids that are also words of the language count like any other", () => {
  for (const id of ["constructor", "__proto__", "toString", "hasOwnProperty"]) {
    const s = graph.summary({ nodes: [{ id: "a", kind: "entry" }, { id, kind: "step" }, { id: "t", kind: "target" }], edges: [{ from: "a", to: id }, { from: id, to: "t" }], fixes: [{ id: "f", removes: [id] }] });
    assert.deepEqual([s.paths, s.effects[0].closes], [1, 1], id);
  }
});

test("a company with no rating is a tile with no value", () => {
  const d = { ...front(), design: "wall", wall: { tiles: [{ name: "New vendor", value: null, tone: "none" }] } };
  delete d.front;
  assert.deepEqual(validate(d), []);
});

test("--remove-input deletes the data file only once its page exists, and only a .json file", () => {
  const cwd = tmp();
  const file = path.join(cwd, "d.json");
  fs.writeFileSync(file, "{}");
  assert.equal(run([file, "--remove-input"], "", cwd).status, 1);
  assert.ok(fs.existsSync(file), "refused data is kept, to be corrected");
  fs.writeFileSync(file, JSON.stringify(front()));
  run(["--check", file, "--remove-input"], "", cwd);
  assert.ok(fs.existsSync(file), "a check removes nothing");
  const r = run([file, "--remove-input"], "", cwd);
  assert.ok(fs.existsSync(JSON.parse(r.stdout).file) && !fs.existsSync(file), r.stderr);
  const other = path.join(cwd, "d.txt");
  fs.writeFileSync(other, JSON.stringify(front()));
  run([other, "--remove-input"], "", cwd);
  assert.ok(fs.existsSync(other));
});
