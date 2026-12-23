#!/usr/bin/env node
"use strict";
/**
 * Turns one JSON description into one self-contained HTML page on this computer.
 *
 *   node render.cjs <data.json | -> [--out <file> | --dir <folder>]
 *   node render.cjs <data.json> --remove-input   (delete the data file once the page is written)
 *   node render.cjs --sample <name | all> [--out <file> | --dir <folder>]
 *   node render.cjs --check <data.json | ->          (validate only, write nothing)
 *
 * Without --out or --dir the page goes to ./bitscorecowork-reports/. An existing file is
 * never overwritten. Nothing is sent anywhere: the page has no outside connection, and its
 * content policy forbids one. The drawing code is fixed; the data goes in as text only.
 *
 * It prints one JSON object: the path, the file:// link, and for a map the numbers the page
 * shows (so that the reply and the page agree). Exit 1 with every problem listed when the
 * data is not usable. The format is in reference/rules/pages.md. Zero dependencies.
 */

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { pathToFileURL } = require("node:url");
const graph = require("./graph.js");

const HERE = __dirname;
const VERSION = JSON.parse(fs.readFileSync(path.join(HERE, "..", "server", "package.json"), "utf8")).version;
const DESIGNS = ["dial", "map", "clock", "wall", "route", "front"];
const TLP = ["RED", "AMBER+STRICT", "AMBER", "GREEN", "CLEAR"];
const TONES = ["good", "warn", "bad", "none"];
const DISCLAIMER = "Super intelligence generated. A human must verify everything before acting on it.";
const EMAIL = "nimitt@bitscore.ai.in";
const MAX_INPUT = 4_000_000;

/* ---- Validation: every problem at once, each with where it is ---- */
function validate(d, { draft = false } = {}) {
  const bad = [];
  const say = (where, what) => bad.length < 60 && bad.push(`${where}: ${what}`);
  const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
  const iso = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v;
  const T = {
    str: (max = 600) => (v, w) => (typeof v !== "string" || !v.trim() ? say(w, "must be text") : v.length > max && say(w, `is ${v.length} characters; at most ${max}`)),
    num: (v, w) => (typeof v !== "number" || !Number.isFinite(v)) && say(w, "must be a number (leave it out, or null where allowed, when it is not known)"),
    numOrNull: (v, w) => v !== null && T.num(v, w),
    bool: (v, w) => typeof v !== "boolean" && say(w, "must be true or false"),
    one: (list) => (v, w) => !list.includes(v) && say(w, `must be one of ${list.join(", ")}`),
    date: (v, w) => !iso(v) && say(w, "must be a real date, YYYY-MM-DD"),
    due: (v, w) => !(iso(v) || (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(v) && iso(v.slice(0, 10)) && !Number.isNaN(Date.parse(v)))) && say(w, "must be a date, or a date and time with its offset (2026-12-23T18:00:00+05:30)"),
    url: (v, w) => {
      try {
        if (typeof v !== "string" || new URL(v).protocol !== "https:") throw 0;
      } catch {
        say(w, "must be an https:// link");
      }
    },
    value: (v, w) => (typeof v === "number" ? T.num(v, w) : T.str(80)(v, w)),
    arr: (item, max, min = 0) => (v, w) => {
      if (!Array.isArray(v)) return say(w, "must be a list");
      if (v.length > max) return say(w, `has ${v.length} entries; at most ${max}`);
      if (v.length < min) return say(w, `needs at least ${min}`);
      v.forEach((x, i) => item(x, `${w}[${i}]`));
    },
    obj: (need, may = {}) => (v, w) => {
      if (!isObj(v)) return say(w, "must be an object");
      for (const k of Object.keys(need)) if (v[k] === undefined) say(`${w}.${k}`, "is missing");
      for (const [k, x] of Object.entries(v)) {
        const check = Object.hasOwn(need, k) ? need[k] : Object.hasOwn(may, k) ? may[k] : null;
        if (!check) say(`${w}.${k}`, `is not a known field (known: ${[...Object.keys(need), ...Object.keys(may)].join(", ")})`);
        else check(x, `${w}.${k}`);
      }
    },
  };
  const tone = T.one(TONES);
  const cell = (v, w) => {
    if (v === null) return;
    if (isObj(v)) return T.obj({ text: (x, y) => (typeof x === "number" ? 0 : T.str(1200)(x, y)) }, { tone, url: T.url })(v, w);
    if (typeof v === "number") return T.num(v, w);
    if (typeof v === "string") return v.length > 1200 && say(w, "is over 1200 characters");
    say(w, "must be text, a number, null, or {text, tone, url}");
  };
  const refT = T.str(40);
  const blocks = {
    dial: T.obj(
      { rating: (v, w) => v !== null && (!Number.isInteger(v) || v < 250 || v > 900 || v % 10 !== 0) && say(w, "must be Bitsight's rating as returned: 250 to 900 in tens, or null when not available") },
      { band: T.one(["Basic", "Intermediate", "Advanced"]), changes: T.arr(T.obj({ label: T.str(80), change: T.numOrNull }), 6), history: T.arr(T.obj({ date: T.date, rating: T.num }), 400) }
    ),
    map: T.obj(
      {
        columns: T.arr(T.str(60), 7, 2),
        nodes: T.arr(
          T.obj(
            { id: T.str(60), label: T.str(90), column: (v, w) => !Number.isInteger(v) && say(w, "must be a column number, from 0"), kind: T.one(["entry", "step", "target"]), status: T.one(["seen", "assumed", "told"]) },
            { note: T.str(140), detail: T.str(700), ref: refT, infected: T.bool }
          ),
          400
        ),
        edges: T.arr(T.obj({ from: T.str(60), to: T.str(60), status: T.one(["seen", "assumed", "told"]) }, { ref: refT }), 1200),
      },
      { mode: T.one(["break", "fail", "view"]), question: T.str(80), count_label: T.str(60), fixes: T.arr(T.obj({ id: T.str(60), label: T.str(90) }, { removes: T.arr(T.str(60), 400), cuts: T.arr((v, w) => (!Array.isArray(v) || v.length !== 2) && say(w, "must be [from, to]"), 400) }), 12) }
    ),
    clock: T.arr(T.obj({ what: T.str(200) }, { due: T.due, when: T.str(120), who: T.str(300), trigger: T.str(400), note: T.str(700), cite: T.str(300), url: T.url, ref: refT, tone }), 200),
    wall: T.obj({ tiles: T.arr(T.obj({ name: T.str(160), value: (v, w) => v !== null && T.value(v, w) }, { tone, change: T.num, note: T.str(700), group: T.str(80), ref: refT }), 20000) }, { legend: T.obj({}, { good: T.str(80), warn: T.str(80), bad: T.str(80), none: T.str(80) }), unit: T.str(30), units: T.str(30) }),
    route: T.arr(T.obj({ title: T.str(200) }, { when: T.str(80), why: T.str(700), owner: T.str(120), effort: T.str(80), effect: T.str(200), where: T.arr(T.str(200), 500), ref: refT }), 60, 1),
    front: T.arr(T.obj({ title: T.str(160) }, { text: T.str(700), tone, ref: refT }), 12, 1),
  };
  const section = T.obj(
    { heading: T.str(120) },
    {
      text: T.str(6000), folded: T.bool, items: T.arr(cell, 300),
      table: T.obj({ columns: T.arr(T.str(80), 12, 1), rows: T.arr(T.arr(cell, 12), 2000) }, { caption: T.str(300) }),
      bars: T.obj({ rows: T.arr(T.obj({ label: T.str(120), high: T.num, text: T.str(80) }, { low: T.num, tone }), 40, 1) }, { max: T.num }),
      lines: T.obj({ labels: T.arr(T.str(40), 400, 1), series: T.arr(T.obj({ name: T.str(80), values: T.arr(T.numOrNull, 400, 1) }, { tone }), 4, 1) }, { unit: T.str(40), zero: T.bool }),
    }
  );
  if (!isObj(d)) return ["the data must be one JSON object"];
  const design = DESIGNS.includes(d.design) ? d.design : null;
  T.obj(
    { design: T.one(DESIGNS), skill: (v, w) => !(typeof v === "string" && /^[a-z][a-z0-9-]{1,40}$/.test(v)) && say(w, "must be the skill's name"), title: T.str(160), tlp: T.one(TLP), ...(design ? { [design]: blocks[design] } : {}) },
    {
      subtitle: T.str(400), company: T.str(160), as_of: T.date, sample: T.bool, exercise: T.bool,
      facts: T.arr(T.obj({ value: T.value, label: T.str(120) }, { tone, ref: refT }), 6),
      actions: T.arr(T.obj({ text: T.str(400) }, { when: T.str(80), owner: T.str(120) }), 8),
      sections: T.arr(section, 30), gaps: T.arr(T.str(700), 40),
      evidence: T.arr(T.obj({ ref: refT, source: T.str(200), fetched_at: T.str(60), rows: (v, w) => cell(v, w), complete: (v, w) => v !== null && typeof v !== "boolean" && T.str(200)(v, w) }), 200),
      verification: T.str(400),
    }
  )(d, "page");
  if (bad.length) return bad;

  /* What must hold between fields. */
  if (!d.sample && !draft && !d.evidence?.length && !d.gaps?.length) say("page", "needs `evidence` (from bitscore_evidence_ledger), or `gaps` saying why there is none");
  if (d.sample && d.tlp !== "CLEAR") say("page.tlp", "is CLEAR on a sample: the data is invented");
  const refs = new Set((d.evidence ?? []).map((e) => e.ref));
  const known = (r, w) => r !== undefined && !d.sample && !draft && r.split(/[,\s]+/).filter(Boolean).forEach((x) => !refs.has(x) && say(w, `cites ${x}, which is not in \`evidence\``));
  if (design === "dial") {
    const { rating, band } = d.dial;
    const right = rating === null ? undefined : rating >= 740 ? "Advanced" : rating >= 640 ? "Intermediate" : "Basic";
    if (band !== right) say("page.dial.band", right ? `is ${right} for a rating of ${rating}` : "must be left out when there is no rating");
  }
  if (design === "wall") d.wall.tiles.forEach((t, i) => known(t.ref, `page.wall.tiles[${i}].ref`));
  for (const k of ["clock", "route", "front"]) if (design === k) d[k].forEach((x, i) => known(x.ref, `page.${k}[${i}].ref`));
  (d.facts ?? []).forEach((f, i) => known(f.ref, `page.facts[${i}].ref`));
  if (design === "clock") d.clock.forEach((c, i) => !c.due && !c.when && say(`page.clock[${i}]`, "needs `due`, or `when` in words"));
  for (const [i, s] of (d.sections ?? []).entries()) {
    const w = `page.sections[${i}]`;
    s.table?.rows.forEach((r, n) => r.length !== s.table.columns.length && say(`${w}.table.rows[${n}]`, `has ${r.length} cells for ${s.table.columns.length} columns`));
    s.lines?.series.forEach((x, n) => x.values.length !== s.lines.labels.length && say(`${w}.lines.series[${n}]`, `has ${x.values.length} values for ${s.lines.labels.length} labels`));
    s.bars?.rows.forEach((r, n) => (r.high < (r.low ?? 0) || (r.low ?? 0) < 0) && say(`${w}.bars.rows[${n}]`, "needs 0 or more, and `high` not below `low`"));
  }
  if (design === "map") {
    const m = d.map;
    const ids = new Set();
    m.nodes.forEach((n, i) => {
      const w = `page.map.nodes[${i}]`;
      if (ids.has(n.id)) say(w, `repeats the id ${n.id}`);
      ids.add(n.id);
      if (n.column < 0 || n.column >= m.columns.length) say(`${w}.column`, "is outside `columns`");
      if (n.status === "seen" && !n.ref && !d.sample) say(w, "is marked seen without a `ref`: a step is seen only when a Bitsight record shows it; otherwise it is assumed");
      known(n.ref, `${w}.ref`);
    });
    m.edges.forEach((e, i) => {
      const w = `page.map.edges[${i}]`;
      for (const k of ["from", "to"]) if (!ids.has(e[k])) say(`${w}.${k}`, `names ${e[k]}, which is not a node`);
      if (e.from === e.to) say(w, "joins a node to itself");
      if (e.status === "seen" && !e.ref && !d.sample) say(w, "is marked seen without a `ref`: otherwise it is assumed");
      known(e.ref, `${w}.ref`);
    });
    (m.fixes ?? []).forEach((f, i) => {
      const w = `page.map.fixes[${i}]`;
      if (!f.removes?.length && !f.cuts?.length) say(w, "needs `removes` (node ids) or `cuts` ([from, to] pairs)");
      (f.removes ?? []).forEach((id) => !ids.has(id) && say(w, `removes ${id}, which is not a node`));
      (f.cuts ?? []).forEach(([a, b]) => !m.edges.some((e) => e.from === a && e.to === b) && say(w, `cuts ${a} to ${b}, which is not a link`));
    });
    if (m.mode === "fail" && m.fixes?.length) say("page.map.fixes", "belongs to mode break; in mode fail the entry nodes are the switches");
  }
  return bad;
}

/* ---- The page ---- */
const read = (f) => fs.readFileSync(path.join(HERE, f), "utf8");
const sha = (t) => `'sha256-${crypto.createHash("sha256").update(t, "utf8").digest("base64")}'`;
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const LOGO =
  '<svg viewBox="0 0 64 64" aria-hidden="true"><clipPath id="bs"><rect x="5" y="5" width="54" height="54" rx="11"/></clipPath><g clip-path="url(#bs)"><rect width="64" height="64" fill="#1C99D9"/><path d="M-2 40Q32 30 66 40V66H-2Z" fill="#003866"/><path d="M14 31 27 44 52 14" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="square"/></g></svg>';

function build(data, now = new Date()) {
  const year = now.getFullYear();
  const copyright = `\u00A9 ${year} BitScore Cybertech LLP`;
  const subject = `BitScoreCoWork ${VERSION} feedback: ${data.skill}`;
  const note = "What worked:\n\nWhat did not:\n\nWhat I would like to see:\n\n(Please leave out Bitsight data and never include your token.)";
  const full = {
    ...data,
    meta: { copyright, disclaimer: DISCLAIMER, version: VERSION, feedback: `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(note)}` },
  };
  // "<" is written as an escape, so nothing in the data can close the element it sits in.
  const json = JSON.stringify(full).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
  const js = `${read("graph.js")}\n${read("page.js")}`;
  const font = (w) => `@font-face{font-family:Poppins;font-weight:${w};font-display:swap;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(HERE, "fonts", `poppins-${w}.woff2`)).toString("base64")}) format("woff2")}`;
  const line = `${copyright}  |  TLP:${data.tlp}  |  ${DISCLAIMER}`.replace(/["\\]/g, "");
  const css = `/* Poppins: Copyright 2020 The Poppins Project Authors, SIL Open Font License 1.1 */\n${[400, 500, 600].map(font).join("\n")}\n${read("page.css")}\n@page{${data.design === "map" ? "size:landscape;" : ""}margin:14mm 12mm 18mm;@top-right{content:"TLP:${data.tlp}";font:600 9pt sans-serif}@bottom-center{content:"${line}";font:8pt sans-serif;color:#35485a}}`;
  const csp = `default-src 'none'; script-src ${sha(js)}; style-src 'unsafe-inline'; font-src data:; img-src data:; base-uri 'none'; form-action 'none'`;
  return `<!doctype html>
<html lang="en-IN">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta name="robots" content="noindex">
<meta name="color-scheme" content="light dark">
<title>${esc(data.title)}</title>
<style>${css}</style>
</head>
<body>
<div id="app"></div>
<noscript><p style="padding:24px">This page draws itself with JavaScript, which is off in this browser. ${esc(line)}</p></noscript>
<template id="mark">${LOGO}</template>
<script type="application/json" id="data">${json}</script>
<script>${js}</script>
</body>
</html>
`;
}

/** Writes without ever replacing a file: a taken name gets -2, -3 and so on. */
function save(html, file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const { dir, name, ext } = path.parse(file);
  for (let n = 1; n < 1000; n++) {
    const target = path.join(dir, `${name}${n === 1 ? "" : `-${n}`}${ext || ".html"}`);
    try {
      fs.writeFileSync(target, html, { flag: "wx", mode: 0o600 });
      return target;
    } catch (err) {
      if (err.code !== "EEXIST") throw err;
    }
  }
  throw new Error("too many files with this name");
}

function stamp(now) {
  const p = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}-${p(now.getHours())}${p(now.getMinutes())}`;
}

function main(argv) {
  const opt = { in: null, out: null, dir: "bitscorecowork-reports", sample: null, check: false, remove: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--check") opt.check = true;
    else if (a === "--remove-input") opt.remove = true;
    else if (["--out", "--dir", "--sample"].includes(a)) {
      if (argv[i + 1] === undefined) throw new Error(`${a} needs a value`);
      opt[a.slice(2)] = argv[++i];
    } else if (a.startsWith("--") || opt.in !== null) throw new Error(`unknown argument ${a}`);
    else opt.in = a;
  }
  const jobs = [];
  if (opt.sample) {
    const names = fs.readdirSync(path.join(HERE, "samples")).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)).sort();
    const wanted = opt.sample === "all" ? names : [opt.sample];
    for (const n of wanted) {
      if (!names.includes(n)) throw new Error(`no sample called ${n}. Samples: ${names.join(", ")}`);
      jobs.push([`sample-${n}`, read(`samples/${n}.json`)]);
    }
  } else {
    if (!opt.in) throw new Error("give a data file, or - to read it from standard input");
    if (opt.in !== "-" && fs.statSync(opt.in).size > MAX_INPUT) throw new Error("the data is over 4 MB: page it or summarise it");
    jobs.push([null, fs.readFileSync(opt.in === "-" ? 0 : opt.in, "utf8")]);
  }
  const results = [];
  for (const [name, text] of jobs) {
    if (text.length > MAX_INPUT) throw new Error("the data is over 4 MB: page it or summarise it");
    let data;
    try {
      data = JSON.parse(text.replace(/^\uFEFF/, ""));
    } catch (err) {
      throw new Error(`the data is not valid JSON (${err.message})`);
    }
    if (name) data = relativeDates(data, new Date());
    const problems = validate(data, { draft: opt.check });
    if (problems.length) throw new Error(`the data has ${problems.length} problem${problems.length === 1 ? "" : "s"}:\n- ${problems.join("\n- ")}`);
    const result = { ok: true };
    if (!opt.check) {
      const now = new Date();
      const file = path.resolve(opt.out && opt.sample !== "all" ? opt.out : path.join(opt.dir, `${name ?? data.skill}-${stamp(now)}.html`));
      if (path.extname(file).toLowerCase() !== ".html") throw new Error("the page is an .html file: name it so");
      result.file = save(build(data, now), file);
      result.open = pathToFileURL(result.file).href;
    }
    if (data.design === "map") result.map = graph.summary(data.map);
    results.push(result);
  }
  // Only a .json data file that has just become a page is ever deleted.
  if (opt.remove && !opt.check && !opt.sample && opt.in !== "-" && path.extname(opt.in).toLowerCase() === ".json" && fs.lstatSync(opt.in).isFile()) fs.unlinkSync(opt.in);
  process.stdout.write(`${JSON.stringify(opt.sample === "all" ? results : results[0], null, 1)}\n`);
}

/** In samples only: "{+3}" is the date three days from today, "{+3T14:30}" that time in IST, "{+3h}" three hours from now. */
function relativeDates(v, now) {
  if (typeof v === "string") {
    return v.replace(/\{([+-]\d+)h\}/g, (_, hours) => `${new Date(now.getTime() + Number(hours) * 36e5 + 198e5).toISOString().slice(0, 16)}:00+05:30`).replace(/\{([+-]\d+)(?:T(\d{2}:\d{2}))?\}/g, (_, days, time) => {
      const day = new Date(now.getTime() + Number(days) * 864e5 + 198e5).toISOString().slice(0, 10);
      return time ? `${day}T${time}:00+05:30` : day;
    });
  }
  if (Array.isArray(v)) return v.map((x) => relativeDates(x, now));
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, relativeDates(x, now)]));
  return v;
}

module.exports = { validate, build, save, relativeDates, VERSION, DISCLAIMER, EMAIL };

if (require.main === module) {
  try {
    main(process.argv.slice(2));
  } catch (err) {
    process.stderr.write(`render: ${err.message}\n`);
    process.exit(1);
  }
}
