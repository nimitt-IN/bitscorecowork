#!/usr/bin/env node
/**
 * Fails when the plugin's version is not the same number in every place that states it.
 *
 * ## Why this exists
 *
 * A release bump touches three kinds of file: `.claude-plugin/plugin.json`,
 * `server/package.json` and the `metadata.version` of every skill. Nothing connects them,
 * so they are kept in step by hand. The built bundle is a release asset, never committed.
 *
 * During the 0.6.0 release `server/package.json` was left at 0.5.0 and caught by a grep run
 * for an unrelated reason. That is the whole argument for this file: the failure is silent,
 * it ships, and the artefact then disagrees with itself about what it is.
 *
 * `plugin.json` is treated as the source of truth because it is the one Claude reads.
 */

import { readFileSync, readdirSync } from 'node:fs';

const NAME = 'check-version';
const SEMVER = /^\d+\.\d+\.\d+$/;

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));

const expected = readJson('bitscorecowork/.claude-plugin/plugin.json').version;
if (!SEMVER.test(expected)) {
  console.error(`${NAME}: plugin.json version "${expected}" is not a bare semver.`);
  process.exit(1);
}

const problems = [];

const serverVersion = readJson('bitscorecowork/server/package.json').version;
if (serverVersion !== expected) {
  problems.push(`bitscorecowork/server/package.json: ${serverVersion}, expected ${expected}`);
}

const skills = readdirSync('bitscorecowork/skills', { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

if (skills.length === 0) {
  console.error(`${NAME}: no skills found. Has the tree moved?`);
  process.exit(1);
}

for (const skill of skills) {
  const path = `bitscorecowork/skills/${skill}/SKILL.md`;
  // Deliberately not a YAML parse: the front matter is hand-written and this repo has no
  // dependencies, which is a property worth keeping for a check that guards a release.
  const found = readFileSync(path, 'utf8').match(/^\s*version:\s*"?([^"\n]+)"?\s*$/m);
  if (!found) problems.push(`${path}: no metadata.version`);
  else if (found[1].trim() !== expected) {
    problems.push(`${path}: ${found[1].trim()}, expected ${expected}`);
  }
}

// The repo root carries a second plugin.json so that tools given only the repo URL — the
// Claude directory submission among them — find a plugin there. It points into
// bitscorecowork/ for its components, and every other field must match the inner manifest,
// which is the one the bundle ships.
const inner = readJson('bitscorecowork/.claude-plugin/plugin.json');
const root = readJson('.claude-plugin/plugin.json');
const ROOT_ONLY = { icon: './bitscorecowork/.claude-plugin/icon.svg', skills: './bitscorecowork/skills/' };
for (const key of new Set([...Object.keys(inner), ...Object.keys(root)])) {
  if (key === 'mcpServers') continue;
  const want = key in ROOT_ONLY ? ROOT_ONLY[key] : inner[key];
  if (JSON.stringify(root[key]) !== JSON.stringify(want)) {
    problems.push(`.claude-plugin/plugin.json: "${key}" differs from bitscorecowork/.claude-plugin/plugin.json`);
  }
}
const innerMcp = readJson('bitscorecowork/.mcp.json').mcpServers;
const rootMcp = JSON.parse(
  JSON.stringify(root.mcpServers ?? {}).replaceAll('${CLAUDE_PLUGIN_ROOT}/bitscorecowork/', '${CLAUDE_PLUGIN_ROOT}/'),
);
if (JSON.stringify(rootMcp) !== JSON.stringify(innerMcp)) {
  problems.push('.claude-plugin/plugin.json: mcpServers differs from bitscorecowork/.mcp.json');
}

// The bundle is a build output attached to each GitHub release, never committed: the Claude
// directory refuses a plugin that ships a file it can't inspect (BINARIES_NOT_INSPECTED).
const bundles = readdirSync('.').filter((f) => f.endsWith('.plugin')).sort();
if (bundles.length > 0) {
  problems.push(
    `${bundles.join(', ')} committed at the repo root. Bundles are release assets only; ` +
      'the Claude directory refuses a plugin that ships one.',
  );
}

if (problems.length > 0) {
  const noun = problems.length === 1 ? 'file disagrees' : 'files disagree';
  console.error(`${NAME} — ${problems.length} ${noun} with plugin.json (${expected})\n`);
  for (const problem of problems) console.error(`  ✗ ${problem}`);
  process.exit(1);
}

console.log(`${NAME}: ${expected} in both plugin.json files, server/package.json, ${skills.length} skills; no bundle committed.`);
