#!/usr/bin/env node
/**
 * Live smoke test: calls every tool once (and the main variants) against the live Bitsight
 * API, through the real server over stdio.
 *
 * Not run in CI: it needs a token and the network. Run it by hand before a release:
 *
 *   node scripts/live-smoke.mjs
 *
 * The token is read from BITSIGHT_API_TOKEN_FROM_PLUGIN, or from ~/.bitsight-token, and is
 * handed to the server through its environment, exactly as the plugin setting would be. It
 * is never printed: this script prints only each tool's name, outcome, result size and
 * evidence ref. For a tool error it prints the LENGTH of the error text, never the text,
 * since an error can quote what an upstream said.
 *
 * It fails if the token, its Basic-auth form, or any 12-character piece of either appears in
 * anything the server wrote to stdout or stderr. That check runs in a `finally` block, so it
 * is made (and reported) even when the run stops half way.
 *
 * Sizes are measured twice: the JSON text block, and `structuredContent` where a tool
 * returns one (a client may hand the model either).
 *
 * Exit code 1 when a call fails that should not, a result is over the size limit, or the
 * token leaks.
 */

import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * No result may be longer than this: the Claude Code client replaces a tool result of about
 * 50,000 characters or more with a 2 KB preview (lib/compact.js MAX_PAGE_CHARS).
 */
const MAX_CHARS = 40_000;
/** Tools that also return structuredContent keep each copy inside the same limit. */
const MAX_STRUCTURED_CHARS = MAX_CHARS;
const FRAGMENT = 12;
const here = dirname(fileURLToPath(import.meta.url));
const serverPath = join(here, '..', 'bitscorecowork', 'server', 'index.js');

let token = (process.env.BITSIGHT_API_TOKEN_FROM_PLUGIN || '').trim();
if (!token) {
  try {
    token = readFileSync(join(homedir(), '.bitsight-token'), 'utf8').trim();
  } catch {
    /* handled below */
  }
}
if (!token) {
  console.error('live-smoke: no token. Set BITSIGHT_API_TOKEN_FROM_PLUGIN or create ~/.bitsight-token.');
  process.exit(2);
}
const secrets = [token, Buffer.from(`${token}:`).toString('base64')];
/** Every 12-character piece of the token and of its Basic-auth form. */
const fragments = new Set();
for (const secret of secrets) {
  for (let i = 0; i + FRAGMENT <= secret.length; i++) fragments.add(secret.slice(i, i + FRAGMENT));
}

/** Runs in `finally`: whatever else happened, say whether the token got out. */
function leakCheck(text) {
  const whole = secrets.some((secret) => text.includes(secret));
  let partial = 0;
  for (const piece of fragments) if (text.includes(piece)) partial += 1;
  // A JSON encoder may write "/" as "\/": look again with that undone.
  const unescaped = text.split('\\/').join('/');
  if (unescaped !== text) for (const piece of fragments) if (unescaped.includes(piece)) partial += 1;
  return { leaked: whole || partial > 0, whole, partial };
}

const child = spawn(process.execPath, [serverPath], {
  env: { PATH: process.env.PATH, BITSIGHT_API_TOKEN_FROM_PLUGIN: token },
  stdio: ['pipe', 'pipe', 'pipe'],
});

let everything = '';
let buffer = '';
let nextId = 1;
const waiting = new Map();
child.stdout.setEncoding('utf8');
child.stdout.on('data', (chunk) => {
  everything += chunk;
  buffer += chunk;
  let i;
  while ((i = buffer.indexOf('\n')) !== -1) {
    const line = buffer.slice(0, i);
    buffer = buffer.slice(i + 1);
    if (!line.trim()) continue;
    const msg = JSON.parse(line);
    waiting.get(msg.id)?.(msg);
    waiting.delete(msg.id);
  }
});
child.stderr.setEncoding('utf8');
child.stderr.on('data', (chunk) => {
  everything += chunk;
});

function rpc(method, params) {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timeout waiting for ${method}`)), 180_000);
    waiting.set(id, (msg) => {
      clearTimeout(timer);
      resolve(msg);
    });
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  });
}

const rows = [];
let failures = 0;

/** Call a tool; `expect` is "ok" (default) or "error" for calls that should be refused. */
async function call(name, args = {}, label = '', expect = 'ok') {
  const started = Date.now();
  const msg = await rpc('tools/call', { name, arguments: args });
  const ms = Date.now() - started;
  let status;
  let chars = 0;
  let structuredChars = 0;
  let data = null;
  let ref = '';
  let note = '';
  if (msg.error) {
    status = `rpc-error ${msg.error.code}`;
  } else {
    const text = msg.result.content?.[0]?.text ?? '';
    chars = text.length;
    if (msg.result.structuredContent !== undefined) structuredChars = JSON.stringify(msg.result.structuredContent).length;
    if (msg.result.isError) {
      status = 'tool-error';
      // The length only: an error message can quote an upstream body.
      note = `(error text: ${text.length} chars)`;
      ref = /\[evidence (E\d+)\]/.exec(text)?.[1] ?? '';
    } else {
      status = 'ok';
      data = JSON.parse(text);
      ref = data?._evidence?.ref ?? '';
      const bits = [];
      for (const k of ['count', 'returned', 'next_offset', 'complete', 'truncated']) {
        if (data && data[k] !== undefined) bits.push(`${k}=${data[k]}`);
      }
      if (Array.isArray(data?.gaps)) bits.push(`gaps=${data.gaps.length}`);
      note = bits.join(' ');
      // A tool fits its own pages; the last-resort guard cutting one is a failure here.
      if (data?.truncated === true) note += ' TRUNCATED-BY-GUARD';
      if (msg.result.structuredContent && JSON.stringify(msg.result.structuredContent) !== text) note += ' STRUCTURED-MISMATCH';
    }
  }
  const good = expect === 'ok' ? status === 'ok' : status !== 'ok';
  const tooBig = chars > MAX_CHARS || structuredChars > MAX_STRUCTURED_CHARS || note.includes('TRUNCATED-BY-GUARD');
  if (!good || tooBig) failures += 1;
  rows.push({ name, label, status: (good ? '' : 'UNEXPECTED ') + status + (tooBig ? ' OVERSIZE' : ''), chars, structuredChars, ms, ref, note });
  return data;
}

const isoDaysAgo = (n) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);

try {
  const init = await rpc('initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'live-smoke', version: '1' } });
  const list = await rpc('tools/list', {});
  const tools = list.result.tools;
  const listBytes = Buffer.byteLength(JSON.stringify(list));
  console.log(`server ${init.result.serverInfo.version}, protocol ${init.result.protocolVersion}, ${tools.length} tools, tools/list ${listBytes} bytes`);

  await call('bitsight_auth_status');
  const me = await call('bitsight_whoami');
  const G = me?.company_guid;
  await call('bitsight_capabilities');
  await call('bitsight_capabilities', {}, 'cached');

  const hits = await call('bitsight_search_portfolio_company', { query: (me?.company_name || 'a').split(/[ ,]/)[0], limit: 5 });
  if (hits?.next_offset) await call('bitsight_search_portfolio_company', { query: (me?.company_name || 'a').split(/[ ,]/)[0], limit: 5, offset: hits.next_offset }, 'next page');
  const company = await call('bitsight_get_company_details', { company_guid: G, include_industry_comparison: true });
  await call('bitsight_get_company_details', { company_guid: G, full_history: true }, 'full_history');
  await call('bitsight_get_findings_summary', { company_guid: G });
  await call('bitsight_get_exposure_map', { company_guid: G, limit: 5 }, 'own estate');
  await call('bitsight_get_findings', { company_guid: G });
  await call('bitsight_get_findings', { company_guid: G, risk_vector: 'critical_vulnerability_management', min_severity: 'material' }, 'cvm material+');
  await call('bitsight_get_findings', { company_guid: G, limit: 5, full_detail: true }, 'full_detail');
  await call('bitsight_get_findings', { company_guid: G, risk_vector: 'not_a_real_vector' }, 'unknown vector (refused)', 'error');
  const assets = await call('bitsight_get_assets', { company_guid: G });
  // One asset: every finding returned must be on it, and an unknown one must say what an
  // empty answer does not prove.
  const oneAsset = assets?.results?.find((a) => a?.findings?.total_count > 0)?.asset ?? assets?.results?.[0]?.asset;
  if (oneAsset) {
    const on = await call('bitsight_get_findings', { company_guid: G, asset: oneAsset }, 'one asset');
    const stray = (on?.results ?? []).filter((f) => !(f.assets ?? []).some((a) => a.asset === oneAsset)).length;
    if (stray) {
      failures += 1;
      rows.push({ name: 'bitsight_get_findings', label: 'one asset: rows on another asset', status: 'UNEXPECTED', chars: 0, structuredChars: 0, ms: 0, ref: '', note: `${stray} rows` });
    }
  }
  // The heaviest pages there are: every finding on the primary domain and on its www host
  // (a dozen attributing subsidiaries on each row), page after page, plus a limit above the
  // maximum, which is lowered and reported, not refused.
  for (const host of [company?.primary_domain, company?.primary_domain ? `www.${company.primary_domain}` : null].filter(Boolean)) {
    let offset = 0;
    for (let pages = 0; offset !== null && offset !== undefined && pages < 5; pages++) {
      const heavy = await call('bitsight_get_findings', { company_guid: G, asset: host, limit: 30, offset }, `primary host p${pages + 1}`);
      offset = heavy?.next_offset;
    }
  }
  const clamped = await call('bitsight_get_findings', { company_guid: G, limit: 500 }, 'limit 500 (lowered)');
  if (clamped && !(clamped.limit_requested === 500 && clamped.limit_applied === 30)) {
    failures += 1;
    rows.push({ name: 'bitsight_get_findings', label: 'limit 500: not lowered to 30', status: 'UNEXPECTED', chars: 0, structuredChars: 0, ms: 0, ref: '', note: '' });
  }
  const unknown = await call('bitsight_get_findings', { company_guid: G, asset: 'no-such-host.invalid' }, 'unknown asset');
  if (unknown && !(unknown.count === 0 && typeof unknown.note === 'string')) {
    failures += 1;
    rows.push({ name: 'bitsight_get_findings', label: 'unknown asset: no note', status: 'UNEXPECTED', chars: 0, structuredChars: 0, ms: 0, ref: '', note: '' });
  }
  await call('bitsight_get_findings', { company_guid: G, asset: 'a.example.com,b.example.com' }, 'asset list (refused)', 'error');
  await call('bitsight_get_assets', { company_guid: G, product_support: 'obsolete-version,obsolete-package', importance: 'critical,high' }, 'end-of-life');
  await call('bitsight_get_certificates', { company_guid: G, expiring_within_days: 30 }, 'expiring 30d');
  await call('bitsight_get_certificates', { company_guid: G, include_expired: true, limit: 100 }, 'incl. expired, 100');
  await call('bitsight_get_certificates', { company_guid: G, expiring_within_days: 0 }, 'expiring today');
  const expired = await call('bitsight_get_certificates', { company_guid: G, expired_only: true, limit: 100 }, 'expired only');
  const expiries = (expired?.certificates ?? []).map((c) => c.expires);
  const ordered = expiries.every((d, i) => i === 0 || expiries[i - 1] >= d) && (expired?.certificates ?? []).every((c) => c.expired === true);
  if (expired && !ordered) {
    failures += 1;
    rows.push({ name: 'bitsight_get_certificates', label: 'expired only: order', status: 'UNEXPECTED', chars: 0, structuredChars: 0, ms: 0, ref: '', note: 'not latest-expired first' });
  }
  await call('bitsight_get_attribution_reasons', { company_guid: G, domain: company?.primary_domain || 'example.com' }, 'domain');
  await call('bitsight_get_attribution_reasons', { company_guid: G, ip: '192.0.2.1' }, 'unattributed ip');

  const portfolio = await call('bitsight_get_portfolio', { fetch_all: true }, 'fetch_all');
  await call('bitsight_get_portfolio', { limit: 100 });
  await call('bitsight_get_alerts');
  await call('bitsight_get_alerts', { fetch_all: true }, 'fetch_all');
  await call('bitsight_get_portfolio_statistics');
  await call('bitsight_get_portfolio_statistics', { compare_to: isoDaysAgo(180) }, 'compare_to');
  const tiers = await call('bitsight_get_service_providers', { list_tiers: true }, 'list_tiers');
  const providers = await call('bitsight_get_service_providers', { limit: 100 }, 'portfolio, 100');
  const tier = tiers?.tiers?.[0]?.guid;
  if (tier) await call('bitsight_get_service_providers', { tier, relative_criticality: 'critical' }, 'tier, critical');
  const provider = providers?.providers?.[0]?.provider_guid;
  if (provider) await call('bitsight_get_service_providers', { provider_guid: provider }, 'provider drill-down');
  const products = await call('bitsight_get_product_dependencies', { q: 'apache' }, 'q');
  const product = products?.products?.[0]?.product_guid;
  if (product) await call('bitsight_get_product_dependencies', { product_guid: product }, 'product drill-down');

  await call('bitsight_get_rating_change_insights', { company_guid: G });
  await call('bitsight_get_industry_benchmark');
  await call('bitsight_get_industry_benchmark', { industry_slug: company?.industry_slug || 'technology' }, 'one industry');

  const threats = await call('bitsight_list_threats', { sort: '-exposed_count', limit: 100 }, '100, most exposed');
  await call('bitsight_list_threats', { q: 'CVE-2024-3400' }, 'q');
  const batch = await call('bitsight_list_threats', { q: 'CVE-2024-3400, CVE-2014-3566, CVE-2099-99999' }, 'q: three names');
  if (batch && !(batch.names_asked === 3 && batch.found === 2 && batch.not_found?.[0] === 'CVE-2099-99999')) {
    failures += 1;
    rows.push({ name: 'bitsight_list_threats', label: 'batch: not 2 of 3 found', status: 'UNEXPECTED', chars: 0, structuredChars: 0, ms: 0, ref: '', note: `found=${batch.found}` });
  }
  const threat = threats?.results?.find((t) => t.category === 'vulnerability' && t.exposed_count > 0) ?? threats?.results?.[0];
  let exposedCompany = null;
  if (threat) {
    const tc = await call('bitsight_get_threat_companies', { threat_guid: threat.guid, exposure_detection: 'EXPOSED' });
    exposedCompany = tc?.results?.[0]?.company_guid;
    if (exposedCompany) await call('bitsight_get_threat_evidence', { threat_guid: threat.guid, company_guid: exposedCompany });
  }
  const creds = await call('bitsight_get_exposed_credentials');
  const leaky = creds?.companies?.[0]?.company_guid;
  if (leaky) await call('bitsight_get_exposed_credentials', { company_guid: leaky }, 'one company');
  await call('bitsight_get_threat_attestations');
  const breaches = await call('bitsight_get_breach_events');
  const event = breaches?.events?.[0]?.guid;
  if (event) await call('bitsight_get_breach_events', { event_guid: event }, 'one event');
  await call('bitsight_get_breach_events', { source: 'ransomware_leak', severity: 'high,critical' }, 'leak-site, high+');

  const plans = await call('bitsight_get_remediation_plan', { company_guid: G }, 'list');
  const planned = plans?.available?.filter((p) => p.latest_completed) ?? [];
  for (const p of planned.filter((x) => ['dmarc', 'ssl_certificates', 'critical_vulnerability_management'].includes(x.risk_vector))) {
    await call('bitsight_get_remediation_plan', { company_guid: G, risk_vector: p.risk_vector, limit: 100 }, p.risk_vector);
  }
  await call('bitsight_get_remediation_progress');
  await call('bitsight_get_remediation_progress', { company_guid: G, risk_vector: 'ssl_certificates' }, 'trend');

  // Both feeds arrive under `data`; every top-level key is the server's own.
  const expectShape = (name, result, keys, optional = []) => {
    const got = Object.keys(result ?? {}).filter((k) => k !== '_evidence' && !optional.includes(k)).sort().join(',');
    if (result && got !== keys.slice().sort().join(',')) {
      failures += 1;
      rows.push({ name, label: 'shape', status: 'UNEXPECTED', chars: 0, structuredChars: 0, ms: 0, ref: '', note: `top-level keys: ${got}` });
    }
  };
  const weather = await call('bitscore_cyber_weather_today');
  expectShape('bitscore_cyber_weather_today', weather, ['schema_version', 'stale', 'data', 'source', 'fetched_at']);
  const wire = await call('bitscore_cyber_weather_headlines', { region: 'india' });
  // `wire_cap_note` and `gaps` appear when the wire came back full (25 headlines): it is then not complete.
  expectShape('bitscore_cyber_weather_headlines', wire, ['headlines_total', 'returned', 'complete', 'wire_cap', 'data', 'source', 'fetched_at'], ['wire_cap_note', 'gaps']);
  const fullWire = await call('bitscore_cyber_weather_headlines', {}, 'unfiltered');
  if (fullWire && fullWire.headlines_total >= fullWire.wire_cap && fullWire.complete !== false) {
    failures += 1;
    rows.push({ name: 'bitscore_cyber_weather_headlines', label: 'full wire called complete', status: 'UNEXPECTED', chars: 0, structuredChars: 0, ms: 0, ref: '', note: '' });
  }
  await call('bitscore_find_regulations', { india_entity_class: 'nbfc', india_operations: true, india_listed: true, india_personal_data: true, eu_personal_data: true });
  await call('bitscore_incident_deadlines', {
    india: { sector: 'rbi', rbi_class: 'nbfc', listed: true, personal_data: true },
    global: { nis2: true, gdpr: 'controller' },
  });
  await call('bitscore_get_instrument', { query: 'outsourcing', limit: 5 }, 'search');
  await call('bitscore_get_instrument', { id: 'sebi-cscrf' }, 'id');
  await call('bitscore_cscrf_category', { entity_type: 'stock-broker', registered_clients: 120000, clientele_trading_volume: 5000 });
  // Flags and figures as TEXT, the way a client that does not know their type sends them.
  const asText = await call('bitscore_find_regulations', { india_entity_class: 'nbfc', india_operations: 'true', india_personal_data: 'true', india_listed: 'true', nydfs: 'false', sg_mas_bank: 'TRUE' }, 'flags as "true" strings');
  if (asText && !(Array.isArray(asText.global?.data?.findings) && asText.global.data.findings.length > 0 && asText.india)) {
    failures += 1;
    rows.push({ name: 'bitscore_find_regulations', label: 'string flags: no findings', status: 'UNEXPECTED', chars: 0, structuredChars: 0, ms: 0, ref: '', note: '' });
  }
  await call('bitscore_cscrf_category', { entity_type: 'stock-broker', registered_clients: '120000', clientele_trading_volume: '5000' }, 'figures as strings');
  await call('bitscore_find_regulations', { nydfs: 'yes' }, 'flag "yes" (refused)', 'error');

  // Nothing from the portfolio goes to bitscore.in. The register calls above ran AFTER the
  // portfolio, alerts, threats and providers were read, so they show that ordinary use still
  // works with the tripwire loaded. Here the other half: a company name, a domain and a
  // GUID from the portfolio just read are each refused. (The values are never printed.)
  await call('bitscore_cyber_weather_headlines', { region: 'india', vendor: 'acme' }, 'vendor is gone', 'error');
  await call('bitscore_get_instrument', { query: 'acme.example' }, 'domain-like query', 'error');
  const theirs = (portfolio?.rows ?? []).find((r) => /^[A-Za-z]{6,}( [A-Za-z0-9 /-]*)?$/.test(String(r[1])) && String(r[1]).length <= 60);
  if (theirs) {
    await call('bitscore_get_instrument', { query: String(theirs[1]) }, 'portfolio name', 'error');
    await call('bitscore_get_instrument', { query: `${String(theirs[1]).split(' ')[0]} outsourcing` }, 'portfolio short name', 'error');
    await call('bitscore_get_instrument', { id: String(theirs[0]) }, 'portfolio guid as id', 'error');
  } else {
    console.log('note: no portfolio company with a plain name to try against the tripwire');
  }
  for (const query of ['incident reporting', 'cloud', 'insurance', 'bank', '2024/113', 'data protection']) {
    await call('bitscore_get_instrument', { query, limit: 3 }, `after portfolio: ${query}`);
  }

  await call('bitsight_set_token', { token }, 'session token');
  await call('bitsight_clear_token');
  const ledger = await call('bitscore_evidence_ledger');

  // A FRESH process (what a resumed conversation gets): its very first call is a register
  // search. With a portfolio company's name it must be refused, because the server reads
  // the portfolio's names before the first free-text call; with a topic word it must be
  // answered. (The name is never printed.)
  if (theirs) {
    const fresh = spawn(process.execPath, [serverPath], { env: { PATH: process.env.PATH, BITSIGHT_API_TOKEN_FROM_PLUGIN: token }, stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '';
    let pending = '';
    const got = new Map();
    for (const stream of [fresh.stdout, fresh.stderr]) stream.setEncoding('utf8');
    fresh.stderr.on('data', (chunk) => { everything += chunk; });
    fresh.stdout.on('data', (chunk) => {
      everything += chunk;
      out += chunk;
      pending += chunk;
      let i;
      while ((i = pending.indexOf('\n')) !== -1) {
        const line = pending.slice(0, i);
        pending = pending.slice(i + 1);
        if (!line.trim()) continue;
        const msg = JSON.parse(line);
        got.get(msg.id)?.(msg);
      }
    });
    const ask = (id, method, params) => new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`fresh process: timeout on ${method}`)), 60_000);
      got.set(id, (msg) => { clearTimeout(timer); resolve(msg); });
      fresh.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
    });
    const check = (label, ok, note = '') => {
      if (!ok) failures += 1;
      rows.push({ name: 'fresh process', label, status: ok ? 'ok' : 'UNEXPECTED', chars: 0, structuredChars: 0, ms: 0, ref: '', note });
    };
    try {
      await ask(1, 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'live-smoke', version: '1' } });
      const named = await ask(2, 'tools/call', { name: 'bitscore_get_instrument', arguments: { query: String(theirs[1]) } });
      const refusal = named.result?.content?.[0]?.text ?? '';
      check('first call: portfolio name refused', named.result?.isError === true && refusal.includes('matches a company in your Bitsight data'), `(error text: ${refusal.length} chars)`);
      const topic = await ask(3, 'tools/call', { name: 'bitscore_get_instrument', arguments: { query: 'outsourcing', limit: 3 } });
      const answer = topic.result?.isError ? null : JSON.parse(topic.result.content[0].text);
      check('then a topic word: answered, no gap', Boolean(answer) && answer.gaps === undefined && Array.isArray(answer.data?.instruments), answer ? `instruments=${answer.data?.instruments?.length}` : '');
      const book = await ask(4, 'tools/call', { name: 'bitscore_evidence_ledger', arguments: {} });
      const entries = book.result?.isError ? [] : JSON.parse(book.result.content[0].text).entries;
      const prime = entries.find((e) => e.tool === 'tripwire-prime');
      check('ledger: the name pull is its own entry', Boolean(prime) && prime.ref === 'E1' && prime.source === 'bitsight' && prime.ok === true && entries[1]?.ok === false, prime ? `rows=${prime.rows} complete=${prime.complete}` : 'no entry');
    } finally {
      fresh.stdin.end();
    }
  } else {
    console.log('note: no portfolio company with a plain name for the fresh-process check');
  }

  const called = new Set(rows.map((r) => r.name).filter((n) => n !== 'fresh process'));
  const missed = tools.map((t) => t.name).filter((n) => !called.has(n));

  const pad = (s, n) => String(s).padEnd(n);
  console.log(`\n${pad('tool', 36)} ${pad('variant', 24)} ${pad('status', 12)} ${pad('chars', 7)} ${pad('struct', 7)} ${pad('ms', 6)} ${pad('ref', 5)} note`);
  for (const r of rows) {
    console.log(`${pad(r.name, 36)} ${pad(r.label, 24)} ${pad(r.status, 12)} ${pad(r.chars, 7)} ${pad(r.structuredChars || '', 7)} ${pad(r.ms, 6)} ${pad(r.ref, 5)} ${r.note}`);
  }
  console.log(
    `\n${rows.length} calls, ${failures} unexpected, largest result ${Math.max(...rows.map((r) => r.chars))} chars, largest structuredContent ${Math.max(...rows.map((r) => r.structuredChars))} chars`
  );
  console.log(
    `ledger: ${ledger?.session_entries} entries for token epoch ${ledger?.token_epoch} (${ledger?.withheld_other_tokens} withheld from other tokens), incomplete or with gaps: ${(ledger?.incomplete_or_gaps ?? []).join(' ') || 'none'}`
  );
  // The session token set above is the settings token again: not a change of token, so nothing is withheld.
  if (ledger && ledger.withheld_other_tokens !== 0) failures += 1;
  if (missed.length) {
    console.log(`NOT CALLED: ${missed.join(', ')}`);
    failures += 1;
  }
  if (portfolio && portfolio.fetched_all !== true) console.log('note: portfolio fetch_all needs a further page');
} catch (err) {
  // The message of an error raised here is this script's own (a timeout, a parse failure of
  // a line); print its length-bounded first line only.
  console.error(`live-smoke: stopped early (${String(err?.message ?? err).split('\n')[0].slice(0, 80)})`);
  failures += 1;
} finally {
  const { leaked, whole, partial } = leakCheck(everything);
  console.log(
    leaked
      ? `TOKEN LEAK: ${whole ? 'the token' : `${partial} fragment(s) of the token`} appeared in server output`
      : `token check: neither the token, its Basic-auth form, nor any ${FRAGMENT}-character piece of either appears in the ${everything.length} characters the server wrote`
  );
  if (leaked) failures += 1;
  child.stdin.end();
}

child.on('exit', () => process.exit(failures ? 1 : 0));
