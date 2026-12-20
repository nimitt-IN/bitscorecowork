#!/usr/bin/env node
/**
 * Builds the release bundle and proves that it is what the repository holds.
 *
 *     node scripts/build-bundle.mjs
 *
 * writes `dist/bitscorecowork-<version>.plugin`: a zip with the `bitscorecowork/` folder as its
 * one top-level entry, which is the form Claude accepts as an uploaded plugin. The version is
 * read from `bitscorecowork/.claude-plugin/plugin.json`. `dist/` is ignored by git: the bundle is
 * attached to a GitHub release and never committed.
 *
 * ## What is left out
 *
 * `bitscorecowork/server/test/` (tests and fixtures are for CI, and are about a quarter of the
 * tree), `.DS_Store` files and any `node_modules` folder. Nothing else: the bundle is the source.
 *
 * ## What is verified, every time
 *
 * The bundle is unzipped into a temporary folder and:
 *
 *  1. the set of files in it is exactly the set chosen from the tree;
 *  2. every file is byte-identical to the tree's;
 *  3. no test, fixture, `.DS_Store` or `node_modules` entry is inside, and nothing is a symlink;
 *  4. `node bitscorecowork/server/index.js`, started in the UNZIPPED copy with no token, answers
 *     `initialize` and `tools/list` over stdio with the number of tools the tree's registry holds.
 *
 * A failure of any of these removes the bundle and exits 1, so a bundle that exists has passed.
 *
 * Zero dependencies. It shells out to the system `zip` and `unzip` (present on macOS and on
 * GitHub's Ubuntu runners).
 */

import { createHash } from 'node:crypto';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const NAME = 'build-bundle';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PLUGIN = 'bitscorecowork';
const DIST = join(ROOT, 'dist');
const SERVER_START_TIMEOUT_MS = 20_000;

/** Path prefixes (relative to the repository root, with `/`) that never ship. */
const EXCLUDED_PREFIXES = [`${PLUGIN}/server/test/`];
/** File and folder names that never ship, at any depth. */
const EXCLUDED_NAMES = new Set(['.DS_Store', 'node_modules', '.git']);
/** What must not be found in a bundle, checked on the unzipped copy by a second route. */
const FORBIDDEN = [/(^|\/)test\//, /(^|\/)tests\//, /(^|\/)fixtures\//, /\.test\.[cm]?js$/, /(^|\/)\.DS_Store$/, /(^|\/)node_modules\//, /\.plugin$/];

class BuildError extends Error {}
const fail = (message) => {
  throw new BuildError(message);
};

const toPosix = (path) => path.split(sep).join('/');

/** Every file under `dir` (relative to `base`, `/`-separated), sorted; symlinks are refused. */
function walk(base, dir, keep) {
  const out = [];
  for (const entry of readdirSync(join(base, dir), { withFileTypes: true })) {
    const rel = `${dir}/${entry.name}`;
    if (!keep(rel, entry.name)) continue;
    const info = lstatSync(join(base, rel));
    if (info.isSymbolicLink()) fail(`${rel} is a symbolic link; a bundle holds regular files only`);
    if (info.isDirectory()) out.push(...walk(base, rel, keep));
    else if (info.isFile()) out.push(toPosix(rel));
    else fail(`${rel} is neither a file nor a folder`);
  }
  return out.sort();
}

const ships = (rel, name) => !EXCLUDED_NAMES.has(name) && !EXCLUDED_PREFIXES.some((p) => `${rel}/`.startsWith(p));
const sha256 = (buffer) => createHash('sha256').update(buffer).digest('hex');

function requireTool(tool) {
  try {
    execFileSync(tool, ['-v'], { stdio: 'ignore' });
  } catch {
    fail(`the system \`${tool}\` command is needed and was not found`);
  }
}

/** The number of tools the tree's server registers. */
function treeToolCount() {
  const out = execFileSync(
    process.execPath,
    ['-e', "const { TOOLS } = require('./lib/mcp.js'); process.stdout.write(String(TOOLS.length));"],
    { cwd: join(ROOT, PLUGIN, 'server'), encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 20_000 },
  );
  const n = Number(out);
  if (!Number.isInteger(n) || n <= 0) fail('could not read the tool registry of the tree (server/lib/mcp.js)');
  return n;
}

/**
 * Start the server from `cwd` and ask it for its tool list. No token is passed: the environment
 * is cut down to what Node needs, so a token configured on the build machine cannot leak into
 * the check, and the server is proved to start without one.
 */
function toolsFromServer(cwd) {
  return new Promise((resolvePromise, reject) => {
    const env = { PATH: process.env.PATH ?? '', HOME: cwd, NODE_ENV: 'production' };
    const child = spawn(process.execPath, [join(PLUGIN, 'server', 'index.js')], { cwd, env, stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    let settled = false;
    const finish = (error, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      child.stdin.end();
      child.kill();
      if (error) reject(error);
      else resolvePromise(value);
    };
    const timer = setTimeout(
      () => finish(new BuildError(`the bundled server did not answer within ${SERVER_START_TIMEOUT_MS / 1000} s. stderr: ${stderr.slice(0, 400) || '(empty)'}`)),
      SERVER_START_TIMEOUT_MS,
    );
    const answers = new Map();
    child.stdout.on('data', (chunk) => {
      stdout += chunk;
      let newline;
      while ((newline = stdout.indexOf('\n')) !== -1) {
        const line = stdout.slice(0, newline).trim();
        stdout = stdout.slice(newline + 1);
        if (!line) continue;
        let message;
        try {
          message = JSON.parse(line);
        } catch {
          return finish(new BuildError(`the bundled server wrote a line that is not JSON: ${line.slice(0, 120)}`));
        }
        if (message.id !== undefined) answers.set(message.id, message);
        if (answers.has(1) && answers.has(2)) {
          const init = answers.get(1);
          const list = answers.get(2);
          if (init.error || !init.result?.serverInfo) return finish(new BuildError(`initialize failed: ${JSON.stringify(init.error ?? init).slice(0, 300)}`));
          if (list.error || !Array.isArray(list.result?.tools)) return finish(new BuildError(`tools/list failed: ${JSON.stringify(list.error ?? list).slice(0, 300)}`));
          return finish(null, { serverInfo: init.result.serverInfo, protocolVersion: init.result.protocolVersion, tools: list.result.tools });
        }
      }
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk;
    });
    child.on('error', (error) => finish(new BuildError(`the bundled server could not be started: ${error.message}`)));
    child.on('exit', (code) => finish(new BuildError(`the bundled server exited (code ${code}) before answering. stderr: ${stderr.slice(0, 400) || '(empty)'}`)));

    const send = (message) => child.stdin.write(`${JSON.stringify(message)}\n`);
    send({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: NAME, version: '1' } },
    });
    send({ jsonrpc: '2.0', method: 'notifications/initialized' });
    send({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  });
}

async function main() {
  requireTool('zip');
  requireTool('unzip');

  const manifest = JSON.parse(readFileSync(join(ROOT, PLUGIN, '.claude-plugin', 'plugin.json'), 'utf8'));
  const version = String(manifest.version ?? '');
  if (!/^\d+\.\d+\.\d+$/.test(version)) fail(`plugin.json version "${version}" is not a bare semver`);

  const files = walk(ROOT, PLUGIN, ships);
  if (files.length === 0) fail(`nothing to bundle under ${PLUGIN}/`);
  for (const needed of [`${PLUGIN}/.claude-plugin/plugin.json`, `${PLUGIN}/.mcp.json`, `${PLUGIN}/server/index.js`, `${PLUGIN}/README.md`, `${PLUGIN}/LICENSE`]) {
    if (!files.includes(needed)) fail(`${needed} is missing from the tree`);
  }
  const expectedTools = treeToolCount();

  mkdirSync(DIST, { recursive: true });
  const bundleName = `${PLUGIN}-${version}.plugin`;
  const bundle = join(DIST, bundleName);
  rmSync(bundle, { force: true });

  // -X: no extra file attributes (uid, gid, extended timestamps). -@: the file list on stdin, so
  // the archive holds exactly the files chosen above, in sorted order, and no directory entries.
  execFileSync('zip', ['-X', '-q', bundle, '-@'], { cwd: ROOT, input: `${files.join('\n')}\n`, stdio: ['pipe', 'inherit', 'inherit'] });

  const scratch = mkdtempSync(join(tmpdir(), 'bitscorecowork-bundle-'));
  try {
    execFileSync('unzip', ['-q', bundle, '-d', scratch], { stdio: ['ignore', 'inherit', 'inherit'] });

    // 1 and 3. Exactly the chosen files, one top-level folder, nothing forbidden.
    const top = readdirSync(scratch);
    if (top.length !== 1 || top[0] !== PLUGIN) fail(`the bundle's top level is [${top.join(', ')}]; it must be the single folder ${PLUGIN}/`);
    const unpacked = walk(scratch, PLUGIN, () => true);
    const chosen = new Set(files);
    const got = new Set(unpacked);
    const extra = unpacked.filter((f) => !chosen.has(f));
    const absent = files.filter((f) => !got.has(f));
    if (extra.length) fail(`the bundle holds files that were not chosen: ${extra.slice(0, 5).join(', ')}`);
    if (absent.length) fail(`the bundle is missing files: ${absent.slice(0, 5).join(', ')}`);
    const forbidden = unpacked.filter((f) => FORBIDDEN.some((pattern) => pattern.test(f)));
    if (forbidden.length) fail(`the bundle holds files that must not ship: ${forbidden.slice(0, 5).join(', ')}`);

    // 2. Byte-identical to the tree.
    let bytes = 0;
    for (const file of files) {
      const original = readFileSync(join(ROOT, file));
      const copy = readFileSync(join(scratch, file));
      if (original.length !== copy.length || sha256(original) !== sha256(copy)) fail(`${file} in the bundle differs from the tree`);
      bytes += original.length;
    }

    // 4. The unzipped server starts and lists its tools.
    const { serverInfo, protocolVersion, tools } = await toolsFromServer(scratch);
    if (tools.length !== expectedTools) fail(`the bundled server lists ${tools.length} tools; the tree's registry holds ${expectedTools}`);
    if (serverInfo.version !== version) fail(`the bundled server reports version ${serverInfo.version}; plugin.json says ${version}`);

    const size = statSync(bundle).size;
    const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
    console.log(`${NAME}: dist/${bundleName}`);
    console.log(`  files:      ${files.length} (server/test, .DS_Store and node_modules left out)`);
    console.log(`  size:       ${kb(size)} zipped, ${kb(bytes)} unzipped`);
    console.log(`  sha256:     ${sha256(readFileSync(bundle))}`);
    console.log(`  verified:   every file byte-identical to the tree; no test or fixture inside`);
    console.log(`  server:     ${serverInfo.name} ${serverInfo.version} started from the unzipped copy with no token, MCP ${protocolVersion}, ${tools.length} tools`);
  } catch (error) {
    rmSync(bundle, { force: true });
    throw error;
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

main().then(
  () => process.exit(0),
  (error) => {
    if (error instanceof BuildError) console.error(`${NAME}: FAILED. ${error.message}`);
    else console.error(error);
    process.exit(1);
  },
);
