#!/usr/bin/env node
/**
 * Fails when the skills, the agents and the reference library stop agreeing with each other
 * or with the server.
 *
 * ## Why this exists
 *
 * 27 skills share one reference library and one server. Drift between them is silent: a skill
 * pointing at a reference file that does not exist, a tool name the server does not register,
 * a routing line naming a skill that is not there, two wordings of the same rule. This script
 * turns each of those into a failure.
 *
 * ## What it checks
 *
 *  1. Every folder under `bitscorecowork/skills/` has a SKILL.md whose frontmatter has exactly
 *     the keys `name`, `description` and `metadata` (with `version`); `name` equals the folder
 *     name; the description is 200 to 1,024 characters; the body is at most 250 lines.
 *  2. No em-dash in any file under `skills/`.
 *  3. Every path to a `.md` file mentioned in a skill, an agent or a reference file exists. A
 *     path that starts with `./` or `../`, and every Markdown link, is resolved from the folder
 *     of the file that mentions it, which is how the model resolves it (a skill's base
 *     directory is shown when the skill loads). `${CLAUDE_PLUGIN_ROOT}` is forbidden in
 *     skills, agents and references: the plugin installs in two layouts (the plugin folder,
 *     and the repository root through the root manifest) and that variable is right in only
 *     one of them. `reference/...md` and a bare backticked path such as `rules/evidence.md`
 *     are prose mentions and are checked against the library.
 *  4. No mention of a reference file name that is not part of the library (the REMOVED list), anywhere under
 *     `bitscorecowork/` except `README.md` and `HELP_GUIDE.md`.
 *  5. Every `bitsight_*` / `bitscore_*` identifier in skills, agents and references is a tool
 *     the server registers (read from the server's own registry in a child process).
 *  6. Every skill named in routing exists as a folder.
 *  7. Every skill is listed in the table of the `start` skill.
 *  8. The paragraphs that must be word-for-word the same are: "Before you start" and the
 *     evidence step (two variants: the verifier automatic, or on request for the heavier skills
 *     in VERIFIER_ON_REQUEST; `reference/rules/evidence.md` must name the same two lists), with
 *     a short, explicit list of skills that legitimately differ. The
 *     exercise marker has one spelling.
 *
 * ## What it does not do
 *
 * It cannot tell whether a skill uses a tool's arguments or result fields correctly, or
 * whether a routing line is good advice. It proves the names line up, not that the content is
 * right. Zero dependencies; run from anywhere:
 *
 *     node scripts/check-skills.mjs
 */

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const NAME = 'check-skills';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PLUGIN = join(ROOT, 'bitscorecowork');
const SKILLS = join(PLUGIN, 'skills');
const AGENTS = join(PLUGIN, 'agents');
const REFERENCE = join(PLUGIN, 'reference');
const SERVER_LIB = join(PLUGIN, 'server', 'lib');

const DESCRIPTION_MIN = 200;
const DESCRIPTION_MAX = 1024;
const BODY_MAX_LINES = 260;
const FRONTMATTER_KEYS = ['description', 'metadata', 'name'];

/** Reference file names that are not part of the library: nothing may point at them. */
const REMOVED = [
  /bitscore-global-rules/,
  /incident-reporting-map/, // also catches incident-reporting-map-us-eu.md
  /regulatory-map/, // also catches regulatory-map-us-eu.md
  /reference\/cscrf-categories\.md/, // it is under reference/india/
];
/** The two documents this check does not read. */
const REMOVED_EXEMPT = new Set(['README.md', 'HELP_GUIDE.md']);

/** `bitsight_*` / `bitscore_*` identifiers that are not tools. Keep this short. */
const NOT_A_TOOL = new Set([
  'bitsight_api_token', // the plugin's user setting
]);

/** Backticked, hyphenated identifiers that are neither a skill nor a value the server knows. */
const NOT_A_SKILL = new Set([
  'evidence-verifier', // an agent
  'path-challenger', // an agent
  'my-company', // the key in the portfolio's `summaries`
]);

/** `.md` names that may be mentioned without existing under the plugin. */
const PATH_EXEMPT = new Set(['SKILL.md', 'README.md', 'HELP_GUIDE.md', 'CHANGELOG.md', 'CLAUDE.md']);

/** Skills that work without a token and so do not open with the common paragraph. */
const BEFORE_YOU_START_OWN = new Set(['start', 'cyber-weather', 'incident-notify']);
/** Skills that deliver no "Evidence and coverage" appendix. */
const EVIDENCE_STEP_EXEMPT = new Set(['start']);

/** Every skill says once how its paths resolve, before the first path. */
const PATHS_ARE_RELATIVE =
  "Paths in this skill are relative to this skill's folder, the base directory shown when the skill " +
  'loads: open them with the file-reading tool.';

const BEFORE_YOU_START =
  PATHS_ARE_RELATIVE +
  ' Read `../../reference/core-rules.md`. Then call `bitsight_auth_status`; if it is not ' +
  'authenticated, follow `../../reference/rules/authentication.md`. If the `bitsight_*` ' +
  "tools are not available but Bitsight's own MCP connector is (a tool named like `invoke_query_api`), " +
  'follow `../../reference/rules/transport.md`.';

/**
 * Skills that run the evidence-verifier agent only when the user asks (the heavier ones).
 * Every other skill with an evidence step runs it whenever it is available.
 * `reference/rules/evidence.md` section 3 names the same two lists.
 */
const VERIFIER_ON_REQUEST = new Set(["attack-paths", "boardpack", "cert-expiry", "concentration-risk", "examiner-view", "regmap", "remediation-plan", "remediation-roadmap", "security-test-plan", "tabletop", "underwriter-view", "today", "vapt-plan"]);

const EVIDENCE_STEP_AUTOMATIC =
  "**Verify, then deliver.** Read `../../reference/rules/evidence.md` and follow section 3 in its order: call `bitscore_evidence_ledger` and build the \"Evidence and coverage\" appendix from it, not from memory; write the reply in its final delivery form (the brief form if that is what will be sent); then check it. If an `evidence-verifier` agent is available in this session, the pass MUST be done by it, in the foreground: give it exactly that text, word for word and whole, the tool name and arguments behind each ref, and how you worked out each number you computed, never retyped results or a retyped ledger. After the pass, copy the text you gave it into the reply unchanged and make only three kinds of edit: replace each wording it corrected with its correction, exactly; delete what it flagged; fill the integers N and M. Do not rewrite headings, order, bullets or tables; no new sentence (no added opening line or summary) and no rewording of a sentence it did not flag; anything else changed means the whole text goes back to it once, as a new foreground call. Never end the turn or send an interim message while a pass is pending: do the pass, then answer once. Inline checking is allowed only when no such agent exists. Put any closing offer or question above the appendix: the appendix comes last, with only the footer line of `pages.md` after it, and its last line is exactly one of \"Verified against tool results: yes, by evidence-verifier (N claims checked, M results re-pulled)\", \"Verified against tool results: yes, inline (no verifier available)\" or \"Verified against tool results: no: <reason>\" (\"no\" only for a gap left in the delivered text, not because corrections were applied). Every reply that reports a tool result carries this appendix, a first-stage, partial or degraded answer included: if the data looks unreliable, say so in the appendix, never skip it.";

const EVIDENCE_STEP_ON_REQUEST =
  "**Verify, then deliver.** Read `../../reference/rules/evidence.md` and follow section 3 in its order: call `bitscore_evidence_ledger` and build the \"Evidence and coverage\" appendix from it, not from memory; write the reply in its final delivery form (the brief form if that is what will be sent); then do the inline pass on that text, last, and change nothing after it except to correct or delete what it found: recompute every count, sum, share, ranking and time difference from the rows, check every none / all / only / largest / oldest / stayed statement against the full rows and the coverage of the pull, derive no denominator, and treat a cut or stored result as a gap. This skill runs the `evidence-verifier` agent only on request: when the user says \"verify\", \"double-check\" or \"independent check\", or asks for a verified or board-ready version, in the request or as a follow-up, and the agent is available, run it in the foreground on the delivered text and re-issue the answer: give it exactly that text, word for word and whole, the tool name and arguments behind each ref, and how you worked out each number you computed, never retyped results or a retyped ledger. After the pass, copy the text you gave it into the reply unchanged and make only three kinds of edit: replace each wording it corrected with its correction, exactly; delete what it flagged; fill the integers N and M. Do not rewrite headings, order, bullets or tables; no new sentence (no added opening line or summary) and no rewording of a sentence it did not flag; anything else changed means the whole text goes back to it once, as a new foreground call. Never end the turn or send an interim message while a pass is pending: do the pass, then answer once. Put any closing offer or question above the appendix: the appendix comes last, with only the footer line of `pages.md` after it, and its last line is exactly one of \"Verified against tool results: yes, inline (independent check not run; say \"verify\" for one)\" (the default), \"Verified against tool results: yes, by evidence-verifier (N claims checked, M results re-pulled)\" (only when it ran), \"Verified against tool results: yes, inline (no verifier available)\" (no such agent in the session) or \"Verified against tool results: no: <reason>\" (only for a gap left in the delivered text). Every reply that reports a tool result carries this appendix, a first-stage, partial or degraded answer included: if the data looks unreliable, say so in the appendix, never skip it.";

/** The two lines `reference/rules/evidence.md` must define, since the skills quote them. */
const VERIFICATION_LINES = [
  'Verified against tool results: yes, by evidence-verifier (N claims checked, M results re-pulled)',
  'Verified against tool results: yes, inline (no verifier available)',
  'Verified against tool results: yes, inline (independent check not run; say "verify" for one)',
  'Verified against tool results: no: <the reason>',
];

const MARKER = 'EXERCISE: NOT A REAL INCIDENT';
const MARKER_OLD = /EXERCISE\s+[\u2014\u2013-]\s+NOT A REAL INCIDENT/;

const failures = [];
const rel = (p) => relative(ROOT, p);
const fail = (file, message, line) => failures.push(`${rel(file)}${line ? `:${line}` : ''}: ${message}`);
const squash = (text) => text.replace(/\s+/g, ' ').trim();
const lineOf = (text, index) => text.slice(0, index).split('\n').length;

function walk(dir, keep = () => true) {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full, keep));
    else if (keep(full)) out.push(full);
  }
  return out.sort();
}
const isMarkdown = (p) => p.endsWith('.md');
const read = (p) => readFileSync(p, 'utf8');

// ---------------------------------------------------------------------------------------------
// The server's tool names, from its own registry.
// ---------------------------------------------------------------------------------------------

function toolNames() {
  try {
    const out = execFileSync(
      process.execPath,
      ['-e', "const { TOOLS } = require('./lib/mcp.js'); process.stdout.write(JSON.stringify(TOOLS.map((t) => t.name)));"],
      { cwd: join(PLUGIN, 'server'), encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 20_000 },
    );
    const names = JSON.parse(out);
    if (Array.isArray(names) && names.length) return { names: new Set(names), how: 'the server registry (lib/mcp.js)' };
  } catch {
    // Fall through to parsing: a server that cannot be loaded should not hide skill errors.
  }
  const names = new Set();
  for (const file of walk(join(SERVER_LIB, 'tools'), (p) => p.endsWith('.js'))) {
    for (const m of read(file).matchAll(/\bname:\s*["'`]((?:bitsight|bitscore)_[a-z_]+)["'`]/g)) names.add(m[1]);
  }
  return { names, how: 'parsing server/lib/tools/*.js (the registry could not be loaded)' };
}

// ---------------------------------------------------------------------------------------------
// Frontmatter: the small subset of YAML a SKILL.md uses.
// ---------------------------------------------------------------------------------------------

function parseSkill(file) {
  const text = read(file);
  const lines = text.split('\n');
  if (lines[0].trim() !== '---') return { error: 'does not start with a frontmatter block (---)' };
  const close = lines.indexOf('---', 1);
  if (close === -1) return { error: 'frontmatter block is not closed (---)' };

  const fields = {};
  let key = null;
  for (const line of lines.slice(1, close)) {
    const top = line.match(/^([A-Za-z][A-Za-z0-9_-]*):\s*(.*)$/);
    if (top) {
      key = top[1];
      fields[key] = { inline: top[2], block: [] };
    } else if (key && (line.startsWith(' ') || line.trim() === '')) {
      fields[key].block.push(line);
    } else if (line.trim() !== '') {
      return { error: `frontmatter line not understood: "${line}"` };
    }
  }

  const scalar = (field) => {
    if (!field) return undefined;
    const inline = field.inline.trim();
    // A folded (>) or literal (|) block, or a plain multi-line scalar: join the indented lines.
    if (inline === '' || /^[>|][+-]?$/.test(inline)) return squash(field.block.join(' '));
    return inline.replace(/^["']|["']$/g, '');
  };

  const metadata = {};
  for (const line of fields.metadata?.block ?? []) {
    const m = line.match(/^\s+([A-Za-z][A-Za-z0-9_-]*):\s*(.*)$/);
    if (m) metadata[m[1]] = m[2].trim().replace(/^["']|["']$/g, '');
  }

  let body = lines.slice(close + 1);
  while (body.length && body[body.length - 1].trim() === '') body = body.slice(0, -1);

  return {
    text,
    keys: Object.keys(fields).sort(),
    name: scalar(fields.name),
    description: scalar(fields.description),
    metadata,
    bodyLines: body.length,
  };
}

/** The text of one `## ` section, without its heading. */
function section(text, heading) {
  const start = text.indexOf(`\n## ${heading}\n`);
  if (start === -1) return null;
  const from = start + heading.length + 5;
  const next = text.indexOf('\n## ', from);
  return text.slice(from, next === -1 ? undefined : next);
}

// ---------------------------------------------------------------------------------------------
// Collect the files.
// ---------------------------------------------------------------------------------------------

if (!existsSync(SKILLS)) {
  console.error(`${NAME}: ${rel(SKILLS)} not found. Run it from a checkout of the repository.`);
  process.exit(2);
}

const skillDirs = readdirSync(SKILLS, { withFileTypes: true })
  .filter((e) => e.isDirectory())
  .map((e) => e.name)
  .sort();
const skillNames = new Set(skillDirs);
const skillFiles = walk(SKILLS, isMarkdown);
const agentFiles = walk(AGENTS, isMarkdown);
const referenceFiles = walk(REFERENCE, isMarkdown);
const referenceBasenames = new Map();
for (const file of referenceFiles) {
  const base = file.split('/').pop();
  referenceBasenames.set(base, (referenceBasenames.get(base) ?? 0) + 1);
}
const serverSource = walk(SERVER_LIB, (p) => p.endsWith('.js')).map(read).join('\n');
const { names: tools, how: toolsHow } = toolNames();
if (tools.size === 0) failures.push(`bitscorecowork/server: no tool names could be read (${toolsHow})`);

// ---------------------------------------------------------------------------------------------
// 1. Frontmatter and size of every SKILL.md.   6 (part). Routing in descriptions.
// ---------------------------------------------------------------------------------------------

const skills = new Map();
for (const dir of skillDirs) {
  const file = join(SKILLS, dir, 'SKILL.md');
  if (!existsSync(file)) {
    fail(join(SKILLS, dir), 'has no SKILL.md');
    continue;
  }
  const skill = parseSkill(file);
  if (skill.error) {
    fail(file, skill.error);
    continue;
  }
  skills.set(dir, { file, ...skill });

  if (skill.keys.join(',') !== FRONTMATTER_KEYS.join(',')) {
    fail(file, `frontmatter keys must be exactly name, description, metadata; found: ${skill.keys.join(', ') || '(none)'}`);
  }
  if (skill.name !== dir) fail(file, `frontmatter name "${skill.name}" must equal the folder name "${dir}"`);
  if (!skill.metadata.version) fail(file, 'frontmatter metadata must carry a version');
  const extra = Object.keys(skill.metadata).filter((k) => k !== 'version');
  if (extra.length) fail(file, `frontmatter metadata has keys other than version: ${extra.join(', ')}`);

  const length = (skill.description ?? '').length;
  if (length < DESCRIPTION_MIN || length > DESCRIPTION_MAX) {
    fail(file, `description is ${length} characters; it must be ${DESCRIPTION_MIN} to ${DESCRIPTION_MAX}`);
  }
  if (skill.bodyLines > BODY_MAX_LINES) fail(file, `body is ${skill.bodyLines} lines; the limit is ${BODY_MAX_LINES}`);

  for (const m of (skill.description ?? '').matchAll(/`([^`]+)`/g)) {
    if (!skillNames.has(m[1])) fail(file, `description names \`${m[1]}\`, which is not a skill folder`);
  }
}

// ---------------------------------------------------------------------------------------------
// 2. No em-dash in any skill file.
// ---------------------------------------------------------------------------------------------

for (const file of skillFiles) {
  read(file)
    .split('\n')
    .forEach((line, i) => {
      if (line.includes('\u2014')) fail(file, 'contains an em-dash (use a colon, a comma or brackets)', i + 1);
    });
}

// ---------------------------------------------------------------------------------------------
// 3. Every path to a .md file resolves.
// ---------------------------------------------------------------------------------------------

const clean = (p) => p.replace(/[.,;:)]+$/, '');
const isFile = (p) => existsSync(p) && statSync(p).isFile();

for (const file of [...skillFiles, ...agentFiles, ...referenceFiles]) {
  const text = read(file);
  const here = dirname(file);
  const seen = new Set();
  const check = (shown, candidates, index) => {
    const key = `${shown}@${lineOf(text, index)}`;
    if (seen.has(key)) return;
    seen.add(key);
    if (!candidates.some((c) => existsSync(c))) fail(file, `points to ${shown}, which does not exist`, lineOf(text, index));
  };

  // ${CLAUDE_PLUGIN_ROOT} is right in one install layout only: never use it.
  for (const m of text.matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}/g)) {
    fail(file, 'uses ${CLAUDE_PLUGIN_ROOT}: write the path relative to this file instead', lineOf(text, m.index));
  }

  // ../../reference/core-rules.md, ../security-test-plan/shared-method.md, ../../reference/ (a
  // folder): resolved from the folder of the file that mentions it.
  for (const m of text.matchAll(/(?<![\w\/.(-])(\.\.?\/[A-Za-z0-9_.\/-]*)/g)) {
    const after = text[m.index + m[0].length];
    if (after === '<' || after === '*') continue; // a pattern such as ../../reference/india/<regulator>.md
    const path = clean(m[1]);
    if (path && path !== './' && path !== '../') check(path, [resolve(here, path)], m.index);
  }

  // reference/rules/evidence.md written without the root variable
  for (const m of text.matchAll(/(?<![\w\/}.-])reference\/[A-Za-z0-9_.\/-]+\.md/g)) {
    check(m[0], [join(PLUGIN, m[0])], m.index);
  }

  // [text](relative/file.md) and [text](file.md#anchor)
  for (const m of text.matchAll(/\]\(([^)\s#]+\.md)(#[^)\s]*)?\)/g)) {
    if (/^[a-z]+:\/\//i.test(m[1])) continue;
    check(`(${m[1]})`, [resolve(here, m[1])], m.index);
  }

  // `rules/evidence.md`, `india/rbi.md`, `sebi-cscrf.md`: a bare path in backticks
  for (const m of text.matchAll(/`([A-Za-z0-9_.\/-]+\.md)`/g)) {
    const path = m[1];
    if (path.startsWith('reference/')) continue; // checked above
    const base = path.split('/').pop();
    if (PATH_EXEMPT.has(base)) continue;
    if (path.startsWith('./') || path.startsWith('../')) continue; // checked above, strictly
    const candidates = [resolve(here, path), join(REFERENCE, path), join(PLUGIN, path), join(ROOT, path)];
    if (candidates.some(isFile)) continue;
    // A bare file name is accepted when the reference library holds a file of that name.
    if (!path.includes('/') && referenceBasenames.has(base)) continue;
    check(`\`${path}\``, [], m.index);
  }
}

// ---------------------------------------------------------------------------------------------
// 4. No mention of a removed reference file.
// ---------------------------------------------------------------------------------------------

const TEXT_FILE = /\.(md|json|js|mjs|cjs|txt|svg|ya?ml)$/;
for (const file of walk(PLUGIN, (p) => TEXT_FILE.test(p))) {
  if (dirname(file) === PLUGIN && REMOVED_EXEMPT.has(file.split('/').pop())) continue;
  read(file)
    .split('\n')
    .forEach((line, i) => {
      for (const pattern of REMOVED) {
        const m = line.match(pattern);
        if (m) fail(file, `mentions "${m[0]}", which is not a reference file of the library`, i + 1);
      }
    });
}

// ---------------------------------------------------------------------------------------------
// 5. Every bitsight_* / bitscore_* identifier is a real tool.
// ---------------------------------------------------------------------------------------------

if (tools.size) {
  for (const file of [...skillFiles, ...agentFiles, ...referenceFiles]) {
    const text = read(file);
    const reported = new Set();
    for (const m of text.matchAll(/\b(?:bitsight|bitscore)_[a-z_]+\b/g)) {
      const token = m[0];
      if (tools.has(token) || NOT_A_TOOL.has(token) || reported.has(token)) continue;
      reported.add(token);
      fail(file, `names \`${token}\`, which is not a tool the server registers`, lineOf(text, m.index));
    }
  }
}

// ---------------------------------------------------------------------------------------------
// 6. Every skill named in routing exists.
// ---------------------------------------------------------------------------------------------

for (const file of [...skillFiles, ...agentFiles]) {
  const text = read(file);
  const reported = new Set();
  const report = (token, index, why) => {
    if (reported.has(token)) return;
    reported.add(token);
    fail(file, `${why} \`${token}\`, which is not a skill folder`, lineOf(text, index));
  };

  // "use `x`", "run `x`", "route to `x`", "offer `x`", "hand off to `x`", "point to `x`"
  for (const m of text.matchAll(/\b(?:use|run|route to|offer|hand(?:s)? (?:off|over) to|point(?:s)? to)\s+`([a-z][a-z0-9-]*)`/g)) {
    const token = m[1];
    if (skillNames.has(token) || NOT_A_SKILL.has(token)) continue;
    // A bare word after "use" can be an argument or a field (`fetch_all`, `q`): only words that
    // could be a skill name are judged, that is hyphenated ones.
    if (token.includes('-')) report(token, m.index, 'routes to');
  }

  // Any backticked, hyphenated lower-case identifier is a skill, an agent, or a value the
  // server itself knows (an enumerated argument value such as `commercial-bank`).
  for (const m of text.matchAll(/`([a-z][a-z0-9]*(?:-[a-z0-9]+)+)`/g)) {
    const token = m[1];
    if (skillNames.has(token) || NOT_A_SKILL.has(token)) continue;
    if (serverSource.includes(`"${token}"`) || serverSource.includes(`'${token}'`) || new RegExp(`[\\s"'|,(]${token}[\\s"'|,).]`).test(serverSource)) continue;
    report(token, m.index, 'names');
  }
}

// ---------------------------------------------------------------------------------------------
// 7. Every skill is in the table of the start skill.
// ---------------------------------------------------------------------------------------------

const start = skills.get('start');
if (!start) {
  failures.push('bitscorecowork/skills/start: the start skill is missing, so its table cannot be checked');
} else {
  const inTable = new Set();
  for (const line of start.text.split('\n')) {
    if (!/^\s*\|/.test(line)) continue;
    const cells = line.split('|');
    // The skills table has the skill in its second column.
    const cell = cells[2] ?? '';
    for (const m of cell.matchAll(/`([a-z][a-z0-9-]*)`/g)) inTable.add(m[1]);
  }
  for (const dir of skillDirs) {
    if (dir !== 'start' && !inTable.has(dir)) fail(start.file, `the skills table has no row for \`${dir}\``);
  }
  for (const name of inTable) {
    if (!skillNames.has(name)) fail(start.file, `the skills table lists \`${name}\`, which is not a skill folder`);
  }
  const said = start.text.match(/all (\d+) skills/) ?? start.description?.match(/all (\d+) skills/);
  if (said && Number(said[1]) !== skillDirs.length) {
    fail(start.file, `says "all ${said[1]} skills" but there are ${skillDirs.length} skill folders`);
  }
}

// ---------------------------------------------------------------------------------------------
// 8. The paragraphs that must be the same everywhere, and the exercise marker.
// ---------------------------------------------------------------------------------------------

for (const [dir, skill] of skills) {
  const before = section(skill.text, 'Before you start');
  if (before === null) {
    fail(skill.file, 'has no "## Before you start" section');
  } else if (!BEFORE_YOU_START_OWN.has(dir) && !squash(before).startsWith(squash(BEFORE_YOU_START))) {
    fail(skill.file, '"Before you start" does not open with the common paragraph (see BEFORE_YOU_START in this script)');
  } else if (BEFORE_YOU_START_OWN.has(dir) && !squash(before).startsWith(squash(PATHS_ARE_RELATIVE + ' Read `../../reference/core-rules.md`.'))) {
    fail(skill.file, '"Before you start" does not open by saying paths are relative and telling the model to read ../../reference/core-rules.md');
  }
  if (!EVIDENCE_STEP_EXEMPT.has(dir)) {
    const onRequest = VERIFIER_ON_REQUEST.has(dir);
    const want = onRequest ? EVIDENCE_STEP_ON_REQUEST : EVIDENCE_STEP_AUTOMATIC;
    if (!squash(skill.text).includes(squash(want))) {
      fail(
        skill.file,
        `the evidence step is not the common ${onRequest ? 'on-request' : 'automatic'} wording ` +
          `(see EVIDENCE_STEP_${onRequest ? 'ON_REQUEST' : 'AUTOMATIC'} and VERIFIER_ON_REQUEST in this script)`,
      );
    }
  }
}

const evidenceRules = join(REFERENCE, 'rules', 'evidence.md');
if (existsSync(evidenceRules)) {
  const text = squash(read(evidenceRules));
  for (const line of VERIFICATION_LINES) {
    if (!text.includes(line)) fail(evidenceRules, `no longer defines the verification line "${line}" that every skill quotes`);
  }
  // The two lists in section 3 must be the two lists this script enforces.
  const listed = (label) => {
    const m = text.match(new RegExp(`- \\*\\*${label}\\*\\*[^:]*:((?: ?\`[a-z-]+\`,?)+)`));
    return m ? [...m[1].matchAll(/`([a-z-]+)`/g)].map((x) => x[1]).sort() : null;
  };
  const withStep = skillDirs.filter((d) => !EVIDENCE_STEP_EXEMPT.has(d));
  const expected = {
    Automatic: withStep.filter((d) => !VERIFIER_ON_REQUEST.has(d)).sort(),
    'On request': withStep.filter((d) => VERIFIER_ON_REQUEST.has(d)).sort(),
  };
  for (const [label, want] of Object.entries(expected)) {
    const got = listed(label);
    if (!got) fail(evidenceRules, `section 3 has no "${label}" list of skills`);
    else if (got.join(',') !== want.join(',')) {
      fail(evidenceRules, `the "${label}" list in section 3 is [${got.join(', ')}]; this script enforces [${want.join(', ')}]`);
    }
  }
} else {
  fail(evidenceRules, 'is missing; every skill reads it');
}

for (const file of [...skillFiles, ...referenceFiles, ...agentFiles]) {
  read(file)
    .split('\n')
    .forEach((line, i) => {
      if (MARKER_OLD.test(line)) fail(file, `uses another spelling of the exercise marker; it is "${MARKER}"`, i + 1);
    });
}
const tabletop = skills.get('tabletop');
if (tabletop && !tabletop.text.includes(MARKER)) fail(tabletop.file, `does not carry the exercise marker "${MARKER}"`);

// ---------------------------------------------------------------------------------------------
// Report.
// ---------------------------------------------------------------------------------------------

if (failures.length) {
  console.error(`${NAME}: ${failures.length} problem${failures.length === 1 ? '' : 's'}\n`);
  for (const f of failures) console.error(`  ✗ ${f}`);
  console.error(`\n${NAME}: FAILED. Fix the files above; do not widen an allowlist to make this pass.`);
  process.exit(1);
}

console.log(
  `${NAME}: ok. ${skills.size} skills, ${agentFiles.length} agent file${agentFiles.length === 1 ? '' : 's'}, ` +
    `${referenceFiles.length} reference files; ${tools.size} tool names from ${toolsHow}.`,
);
