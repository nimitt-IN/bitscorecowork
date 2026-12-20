#!/usr/bin/env node
/**
 * Fails when the plugin disagrees with itself about what it is: its version, its manifests, or
 * the counts its documents quote.
 *
 * ## Why this exists
 *
 * A release bump touches three kinds of file: the two `plugin.json` manifests,
 * `server/package.json` and the `metadata.version` of every skill. Nothing connects them, so
 * they are kept in step by hand, and a file left behind ships silently. The same is true of the
 * second manifest at the repository root, of the number of skills and tools the documents quote,
 * and of a version number or bundle filename written into prose. Each of those is a line here.
 *
 * `bitscorecowork/.claude-plugin/plugin.json` is the source of truth, because it is the one the
 * bundle ships and Claude reads.
 *
 * ## What it checks
 *
 *  1. `server/package.json` and every skill's frontmatter `metadata.version` equal the manifest
 *     version.
 *  2. The root manifest equals the inner one field by field, apart from the documented path
 *     differences (`icon`, `skills`, `agents`, and the server path inside `mcpServers`), and its
 *     `mcpServers` equals `bitscorecowork/.mcp.json`.
 *  3. The manifest description is at most 300 characters with no em-dash, there are at most 20
 *     keywords, the token setting is optional and sensitive, the server entry maps it to
 *     `BITSIGHT_API_TOKEN_FROM_PLUGIN`, and `marketplace.json` carries the same description.
 *  4. Every count of skills or tools quoted in `README.md`, `bitscorecowork/README.md`,
 *     `bitscorecowork/HELP_GUIDE.md` and the three manifests equals the real one: skill folders
 *     on disk, and the server's own registry read in a child process.
 *  5. Those three documents contain no versioned bundle filename and no version string other
 *     than the current one.
 *  6. No built bundle is committed at the repository root.
 *
 * Zero dependencies. Run from anywhere: `node scripts/check-version.mjs`.
 */

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const NAME = 'check-version';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SEMVER = /^\d+\.\d+\.\d+$/;
const DESCRIPTION_MAX = 300;
const KEYWORDS_MAX = 20;
const TOKEN_ENV = 'BITSIGHT_API_TOKEN_FROM_PLUGIN';
const TOKEN_PLACEHOLDER = '${user_config.bitsight_api_token}';

const at = (path) => join(ROOT, path);
const readText = (path) => readFileSync(at(path), 'utf8');
const readJson = (path) => JSON.parse(readText(path));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const INNER_MANIFEST = 'bitscorecowork/.claude-plugin/plugin.json';
const ROOT_MANIFEST = '.claude-plugin/plugin.json';
const MARKETPLACE = '.claude-plugin/marketplace.json';
const INNER_MCP = 'bitscorecowork/.mcp.json';
const DOCS = ['README.md', 'bitscorecowork/README.md', 'bitscorecowork/HELP_GUIDE.md'];

const inner = readJson(INNER_MANIFEST);
const root = readJson(ROOT_MANIFEST);
const marketplace = readJson(MARKETPLACE);
const innerMcp = readJson(INNER_MCP).mcpServers;

const expected = inner.version;
if (!SEMVER.test(String(expected))) {
  console.error(`${NAME}: plugin.json version "${expected}" is not a bare semver.`);
  process.exit(1);
}

const problems = [];

// ---------------------------------------------------------------------------------------------
// 1. One version everywhere.
// ---------------------------------------------------------------------------------------------

const serverVersion = readJson('bitscorecowork/server/package.json').version;
if (serverVersion !== expected) {
  problems.push(`bitscorecowork/server/package.json: version ${serverVersion}, expected ${expected}`);
}

const skills = readdirSync(at('bitscorecowork/skills'), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

if (skills.length === 0) {
  console.error(`${NAME}: no skills found. Has the tree moved?`);
  process.exit(1);
}

/**
 * The frontmatter block of a SKILL.md: the lines between the opening `---` and the next `---`.
 * Deliberately not a YAML parse: the frontmatter is hand-written and this repository has no
 * dependencies. Only the block is searched, so a `version:` line in the body (an example, a
 * snapshot schema) is never mistaken for the skill's own.
 */
function frontmatter(text) {
  const lines = text.split('\n');
  if (lines[0].trim() !== '---') return null;
  const close = lines.findIndex((line, i) => i > 0 && line.trim() === '---');
  return close === -1 ? null : lines.slice(1, close);
}

/** `metadata.version`: an indented `version:` under a top-level `metadata:` key. */
function skillVersion(block) {
  let inMetadata = false;
  for (const line of block) {
    if (/^\S/.test(line)) inMetadata = /^metadata:\s*$/.test(line);
    else if (inMetadata) {
      const found = line.match(/^\s+version:\s*["']?([^"'\s]+)["']?\s*$/);
      if (found) return found[1];
    }
  }
  return null;
}

for (const skill of skills) {
  const path = `bitscorecowork/skills/${skill}/SKILL.md`;
  if (!existsSync(at(path))) {
    problems.push(`${path}: missing`);
    continue;
  }
  const block = frontmatter(readText(path));
  if (!block) {
    problems.push(`${path}: no frontmatter block`);
    continue;
  }
  const found = skillVersion(block);
  if (!found) problems.push(`${path}: no metadata.version in the frontmatter`);
  else if (found !== expected) problems.push(`${path}: version ${found}, expected ${expected}`);
}

// ---------------------------------------------------------------------------------------------
// 2. The two manifests are equivalent.
//
// The repository root carries a second plugin.json so that tools given only the repository URL
// find a plugin there. It points into bitscorecowork/ for its components; every other field must
// match the inner manifest, which is the one the bundle ships.
// ---------------------------------------------------------------------------------------------

const agentFiles = existsSync(at('bitscorecowork/agents'))
  ? readdirSync(at('bitscorecowork/agents')).filter((f) => f.endsWith('.md')).sort()
  : [];

/** Fields the root manifest states because its plugin root is one level up. */
const ROOT_ONLY = {
  icon: './bitscorecowork/.claude-plugin/icon.svg',
  skills: './bitscorecowork/skills/',
  // The inner plugin finds agents/ by default; from the root each file must be listed.
  ...(agentFiles.length ? { agents: agentFiles.map((f) => `./bitscorecowork/agents/${f}`) } : {}),
};
/** Their value in the inner manifest, where they are stated at all. */
const INNER_FORM = { icon: './.claude-plugin/icon.svg' };

for (const key of new Set([...Object.keys(inner), ...Object.keys(root), ...Object.keys(ROOT_ONLY)])) {
  if (key === 'mcpServers') continue;
  if (key in ROOT_ONLY) {
    if (!same(root[key], ROOT_ONLY[key])) {
      problems.push(`${ROOT_MANIFEST}: "${key}" must be ${JSON.stringify(ROOT_ONLY[key])}`);
    }
    if (key in inner && !same(inner[key], INNER_FORM[key])) {
      problems.push(`${INNER_MANIFEST}: "${key}" must be ${JSON.stringify(INNER_FORM[key])} or absent`);
    }
    continue;
  }
  if (!same(root[key], inner[key])) {
    problems.push(`${ROOT_MANIFEST}: "${key}" differs from ${INNER_MANIFEST}`);
  }
}

if (inner.mcpServers !== undefined) {
  problems.push(`${INNER_MANIFEST}: declares mcpServers; the inner plugin declares its server in ${INNER_MCP}`);
}
const rootMcp = JSON.parse(
  JSON.stringify(root.mcpServers ?? {}).replaceAll('${CLAUDE_PLUGIN_ROOT}/bitscorecowork/', '${CLAUDE_PLUGIN_ROOT}/'),
);
if (!same(rootMcp, innerMcp)) {
  problems.push(`${ROOT_MANIFEST}: mcpServers differs from ${INNER_MCP} (beyond the bitscorecowork/ path prefix)`);
}

// ---------------------------------------------------------------------------------------------
// 3. What the manifests must say.
// ---------------------------------------------------------------------------------------------

for (const [file, manifest] of [[INNER_MANIFEST, inner], [ROOT_MANIFEST, root]]) {
  const description = String(manifest.description ?? '');
  if (!description) problems.push(`${file}: no description`);
  if (description.length > DESCRIPTION_MAX) {
    problems.push(`${file}: description is ${description.length} characters; the limit is ${DESCRIPTION_MAX}`);
  }
  if (description.includes('\u2014')) problems.push(`${file}: description contains an em-dash`);
  if (!Array.isArray(manifest.keywords) || manifest.keywords.length === 0) {
    problems.push(`${file}: no keywords`);
  } else {
    if (manifest.keywords.length > KEYWORDS_MAX) {
      problems.push(`${file}: ${manifest.keywords.length} keywords; the limit is ${KEYWORDS_MAX}`);
    }
    if (new Set(manifest.keywords).size !== manifest.keywords.length) problems.push(`${file}: a keyword is repeated`);
  }
  const option = manifest.userConfig?.bitsight_api_token;
  if (!option) problems.push(`${file}: userConfig.bitsight_api_token is missing`);
  else {
    if (option.sensitive !== true) problems.push(`${file}: userConfig.bitsight_api_token must be sensitive`);
    if (option.required !== false) problems.push(`${file}: userConfig.bitsight_api_token must be optional (required: false)`);
  }
}

for (const [file, servers] of [[INNER_MCP, innerMcp], [ROOT_MANIFEST, root.mcpServers ?? {}]]) {
  const names = Object.keys(servers);
  if (names.length !== 1) problems.push(`${file}: expected exactly one MCP server, found ${names.length}`);
  for (const name of names) {
    if (servers[name]?.env?.[TOKEN_ENV] !== TOKEN_PLACEHOLDER) {
      problems.push(`${file}: mcpServers.${name}.env.${TOKEN_ENV} must be "${TOKEN_PLACEHOLDER}"`);
    }
  }
}

const listed = (marketplace.plugins ?? []).find((plugin) => plugin.name === inner.name);
if (!listed) problems.push(`${MARKETPLACE}: does not list the plugin "${inner.name}"`);
else {
  if (listed.description !== inner.description) {
    problems.push(`${MARKETPLACE}: the plugin's description differs from ${INNER_MANIFEST}`);
  }
  for (const key of ['homepage', 'repository', 'license']) {
    if (listed[key] !== undefined && listed[key] !== inner[key]) {
      problems.push(`${MARKETPLACE}: the plugin's "${key}" differs from ${INNER_MANIFEST}`);
    }
  }
  if (listed.version !== undefined && listed.version !== expected) {
    problems.push(`${MARKETPLACE}: version ${listed.version}, expected ${expected}`);
  }
}

// ---------------------------------------------------------------------------------------------
// 4. The counts the documents quote.
// ---------------------------------------------------------------------------------------------

/** The number of tools the server registers, from its own registry. */
function toolCount() {
  try {
    const out = execFileSync(
      process.execPath,
      ['-e', "const { TOOLS } = require('./lib/mcp.js'); process.stdout.write(String(TOOLS.length));"],
      { cwd: at('bitscorecowork/server'), encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 20_000 },
    );
    const n = Number(out);
    return Number.isInteger(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

const tools = toolCount();
if (tools === null) problems.push('bitscorecowork/server: the tool registry (lib/mcp.js) could not be loaded, so tool counts were not checked');

const REAL = { skill: skills.length, tool: tools };
// "27 skills", "34 tools", "34 read-only tools", "34 server tools", "all 27 skills".
const QUOTED_COUNT = /\b(\d+)\s+(?:(?:read-only|server|mcp|local|bundled)\s+){0,2}(skill|tool)s\b/gi;
// A count spelt out cannot be checked, so a document must not spell one of ten or more.
const SPELT_COUNT =
  /\b((?:ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty)(?:-[a-z]+)?)\s+(?:(?:read-only|server|mcp|local|bundled)\s+){0,2}(skill|tool)s\b/gi;

const lineOf = (text, index) => text.slice(0, index).split('\n').length;

function checkCounts(file, text) {
  for (const m of text.matchAll(QUOTED_COUNT)) {
    const kind = m[2].toLowerCase();
    const real = REAL[kind];
    if (real !== null && Number(m[1]) !== real) {
      problems.push(`${file}:${lineOf(text, m.index)}: says "${m[0]}"; there are ${real} ${kind}s`);
    }
  }
  for (const m of text.matchAll(SPELT_COUNT)) {
    problems.push(`${file}:${lineOf(text, m.index)}: says "${m[0]}"; write the count in digits so that it is checked`);
  }
}

for (const doc of DOCS) {
  if (!existsSync(at(doc))) problems.push(`${doc}: missing`);
  else checkCounts(doc, readText(doc));
}
checkCounts(INNER_MANIFEST, JSON.stringify(inner));
checkCounts(ROOT_MANIFEST, JSON.stringify(root));
checkCounts(MARKETPLACE, JSON.stringify(marketplace));

// ---------------------------------------------------------------------------------------------
// 5. No stale version and no versioned bundle name in the documents.
//
// A release is linked as .../releases/latest and the bundle is written `bitscorecowork-<version>.plugin`,
// so a document does not need editing at each release and cannot be left behind by one.
// ---------------------------------------------------------------------------------------------

const VERSIONED_BUNDLE = /bitscorecowork-v?\d+\.\d+\.\d+\.plugin/g;
const VERSION_STRING = /(?<![\w./-])v?(\d+\.\d+\.\d+)(?![\w-]|\.\d)/g;
const RELEASE_TAG_URL = /releases\/(?:tag|download)\/v?\d+\.\d+\.\d+/g;

for (const doc of DOCS) {
  if (!existsSync(at(doc))) continue;
  const text = readText(doc);
  for (const m of text.matchAll(VERSIONED_BUNDLE)) {
    problems.push(`${doc}:${lineOf(text, m.index)}: names a versioned bundle "${m[0]}"; write bitscorecowork-<version>.plugin and link releases/latest`);
  }
  for (const m of text.matchAll(RELEASE_TAG_URL)) {
    problems.push(`${doc}:${lineOf(text, m.index)}: links one release ("${m[0]}"); link releases/latest`);
  }
  for (const m of text.matchAll(VERSION_STRING)) {
    if (m[1] !== expected) {
      problems.push(`${doc}:${lineOf(text, m.index)}: states version ${m[1]}; the current version is ${expected}`);
    }
  }
}

// ---------------------------------------------------------------------------------------------
// 6. No bundle committed.
//
// The bundle is a build output (dist/, ignored) attached to each GitHub release. The Claude
// directory does not accept a plugin that ships a file it cannot inspect.
// ---------------------------------------------------------------------------------------------

const bundles = readdirSync(ROOT).filter((f) => f.endsWith('.plugin')).sort();
if (bundles.length > 0) {
  problems.push(`${bundles.join(', ')} at the repository root. Bundles are release assets only: build into dist/ with scripts/build-bundle.mjs.`);
}

// ---------------------------------------------------------------------------------------------
// Report.
// ---------------------------------------------------------------------------------------------

if (problems.length > 0) {
  console.error(`${NAME}: ${problems.length} problem${problems.length === 1 ? '' : 's'} (plugin.json is at ${expected})\n`);
  for (const problem of problems) console.error(`  ✗ ${problem}`);
  process.exit(1);
}

console.log(
  `${NAME}: ${expected} in both manifests, server/package.json and ${skills.length} skills; manifests equivalent; ` +
    `${skills.length} skills and ${tools} tools as quoted in ${DOCS.length} documents and 3 manifests; ` +
    'no stale version or versioned bundle name; no bundle committed.',
);
