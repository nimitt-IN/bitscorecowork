#!/usr/bin/env node
/**
 * Generates `bitscorecowork/reference/markets/*.md` from bitscore.in's public register, and
 * checks whether that register has moved ahead of what the plugin ships.
 *
 * ## Why this exists
 *
 * The India, US and EU references are written by hand from each regulator's own text. The six
 * further markets bitscore.in covers (the United Kingdom, Australia, New Zealand, Singapore, the
 * UAE and Canada) are not: the site has already read those instruments at source and serves
 * them from a public, read-only connector. Copying them by hand would create a second copy to
 * drift. This script renders exactly what the connector returns, adds no interpretation, and
 * stamps each file with the oldest verification date the connector reported for its rows.
 *
 * ## What it calls
 *
 *   GET  /api/connector/openapi.json                    the input flags, per market
 *   POST /api/connector/find_global_cyber_regulations   once per flag: instruments that can bind
 *   POST /api/connector/us_eu_incident_reporting_deadlines   once per flag: incident clocks
 *   POST /api/connector/search_instruments              (--check only) the India register ids
 *
 * The flags are read from the OpenAPI description, not listed here, so a flag the site adds for
 * one of these markets shows up as a difference in `--check` without anyone editing this file.
 * Calls are paced (1.6 s apart; the site allows 60 a minute) and identify themselves as
 * `bitscorecowork-sync`. Nothing is sent but the flag being asked about.
 *
 * ## Usage
 *
 *   node scripts/sync-register.mjs            regenerate reference/markets/
 *   node scripts/sync-register.mjs --check    exit 1 if the committed files differ from what the
 *                                             register returns today (the generation date is
 *                                             ignored), or if the register lists an India
 *                                             instrument that reference/india/ does not cite in
 *                                             body text: by its reference number, or by the
 *                                             distinctive words of its title where the register
 *                                             gives no number. Text inside an HTML comment (a
 *                                             provenance block) does not count
 *
 * `--check` needs the network. Exit codes: 0 in step, 1 the register has moved, 2 the connector
 * could not be read (which is not evidence either way, so it is not reported as drift).
 *
 * Zero dependencies; Node 20 or later.
 */

import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const NAME = 'sync-register';
const BASE = (process.env.BITSCORE_CONNECTOR_BASE || 'https://www.bitscore.in/api/connector').replace(/\/$/, '');
const USER_AGENT = 'bitscorecowork-sync';
const PACE_MS = 1600;
const OUT_DIR = 'bitscorecowork/reference/markets';
const INDIA_DIR = 'bitscorecowork/reference/india';
const REVIEW_AFTER_DAYS = 104;

const CHECK = process.argv.includes('--check');

/**
 * The six markets. `code` is how the connector labels a clock's jurisdiction, `name` how it
 * labels an instrument's, and `key` the token that marks a market's input flags (`sg_cii`,
 * `service_provider_to_sg_fi`).
 */
const MARKETS = [
  { key: 'uk', code: 'UK', name: 'United Kingdom', file: 'uk.md' },
  { key: 'au', code: 'AU', name: 'Australia', file: 'au.md' },
  { key: 'nz', code: 'NZ', name: 'New Zealand', file: 'nz.md' },
  { key: 'sg', code: 'SG', name: 'Singapore', file: 'sg.md' },
  { key: 'ae', code: 'AE', name: 'United Arab Emirates', file: 'ae.md' },
  { key: 'ca', code: 'CA', name: 'Canada', file: 'ca.md' },
];

/** The US and EU inputs the clock endpoint requires; all switched off. */
const CLOCK_BASELINE = {
  sec: 'none',
  nydfs: false,
  us_bank: false,
  bank_service_provider: false,
  hipaa: 'none',
  ftc_safeguards: false,
  nis2: false,
  dora: 'none',
  gdpr: 'none',
  cra_manufacturer: false,
};

class ConnectorError extends Error {}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let lastCall = 0;

async function call(path, body) {
  const url = `${BASE}/${path}`;
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    const wait = lastCall + PACE_MS - Date.now();
    if (wait > 0) await sleep(wait);
    lastCall = Date.now();

    let response;
    try {
      response = await fetch(url, {
        method: body === undefined ? 'GET' : 'POST',
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'application/json',
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(30_000),
      });
    } catch (error) {
      if (attempt === 4) throw new ConnectorError(`${path}: ${error.message}`);
      await sleep(2000 * attempt);
      continue;
    }

    if (response.status === 429 || response.status >= 500) {
      if (attempt === 4) throw new ConnectorError(`${path}: HTTP ${response.status} after ${attempt} attempts`);
      const retryAfter = Number(response.headers.get('retry-after'));
      await sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter, 60) * 1000 : 5000 * attempt);
      continue;
    }
    if (!response.ok) throw new ConnectorError(`${path}: HTTP ${response.status}`);

    try {
      return await response.json();
    } catch {
      // A challenge page answers 200 with HTML. That is the connector being unreadable, not empty.
      throw new ConnectorError(`${path}: the response was not JSON`);
    }
  }
  throw new ConnectorError(`${path}: no response`);
}

/**
 * A row's own date: the register gives each instrument and each clock a `verified_on`. A row
 * without one takes the date of the answer it came in.
 */
function rowDate(row, answerDate) {
  return typeof row.verified_on === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(row.verified_on) ? row.verified_on : answerDate;
}

/** The connector also prints one verification date per answer, in its `text`. */
function verifiedDate(answer, path) {
  const match = String(answer.text || '').match(/verified (\d{4}-\d{2}-\d{2})/);
  if (!match) throw new ConnectorError(`${path}: the answer carries no "verified YYYY-MM-DD" date`);
  return match[1];
}

/** Every way of switching one market's flags on, read from the endpoint's own schema. */
function flagsFor(schema, market) {
  const belongs = new RegExp(`(^|_)${market.key}_`);
  const flags = [];
  for (const [name, spec] of Object.entries(schema.properties || {})) {
    if (!belongs.test(name)) continue;
    if (spec.type === 'boolean') {
      flags.push({ name, value: true, label: `\`${name}\``, description: spec.description || '' });
    } else if (Array.isArray(spec.enum)) {
      for (const value of spec.enum) {
        if (value === 'none') continue;
        flags.push({ name, value, label: `\`${name}: ${value}\``, description: spec.description || '' });
      }
    }
  }
  return flags;
}

const cell = (value) =>
  value === null || value === undefined || value === ''
    ? ''
    : String(value).replace(/\s+/g, ' ').replace(/[\\|]/g, '\\$&').trim();

const addDays = (iso, days) => new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
const oldest = (dates) => [...dates].sort()[0];

async function collect() {
  const openapi = await call('openapi.json');
  const schemaOf = (path) => {
    const schema = openapi.paths?.[`/api/connector/${path}`]?.post?.requestBody?.content?.['application/json']?.schema;
    if (!schema) throw new ConnectorError(`openapi.json does not describe ${path}`);
    return schema;
  };
  const findSchema = schemaOf('find_global_cyber_regulations');
  const clockSchema = schemaOf('us_eu_incident_reporting_deadlines');

  const markets = [];
  for (const market of MARKETS) {
    const findFlags = flagsFor(findSchema, market);
    const clockFlags = flagsFor(clockSchema, market);
    if (findFlags.length === 0) throw new ConnectorError(`no ${market.name} inputs in find_global_cyber_regulations`);

    // Instruments, keyed by id; one instrument can be returned by several flags.
    const instruments = new Map();
    const elsewhere = [];
    const emptyFind = [];
    for (const flag of findFlags) {
      const path = 'find_global_cyber_regulations';
      const answer = await call(path, { [flag.name]: flag.value });
      const verified = verifiedDate(answer, path);
      const findings = answer.data?.findings;
      if (!Array.isArray(findings)) throw new ConnectorError(`${path}: no findings array for ${flag.label}`);
      if (findings.length === 0) emptyFind.push(flag);
      for (const finding of findings) {
        if (finding.jurisdiction !== market.name) {
          elsewhere.push({ flag, finding });
          continue;
        }
        const own = rowDate(finding, verified);
        const row = instruments.get(finding.id) || { ...finding, triggers: [], verified: own };
        row.triggers.push({ flag, status: finding.status, because: finding.because, caution: finding.caution });
        if (own < row.verified) row.verified = own;
        instruments.set(finding.id, row);
      }
    }

    const clocks = new Map();
    const emptyClock = [];
    for (const flag of clockFlags) {
      const path = 'us_eu_incident_reporting_deadlines';
      const answer = await call(path, { ...CLOCK_BASELINE, [flag.name]: flag.value });
      const verified = verifiedDate(answer, path);
      const obligations = answer.data?.obligations;
      if (!Array.isArray(obligations)) throw new ConnectorError(`${path}: no obligations array for ${flag.label}`);
      if (obligations.length === 0) emptyClock.push(flag);
      for (const obligation of obligations) {
        if (obligation.jurisdiction !== market.code) continue;
        // The same clock can read differently by role (controller, processor), so key on both.
        const key = `${obligation.id}\u0000${obligation.requirement}\u0000${obligation.window}\u0000${obligation.goes_to}`;
        const own = rowDate(obligation, verified);
        const row = clocks.get(key) || { ...obligation, triggers: [], verified: own };
        row.triggers.push(flag);
        if (own < row.verified) row.verified = own;
        clocks.set(key, row);
      }
    }

    // Inputs the applicability endpoint takes for this market that the clock endpoint does not.
    const clockNames = new Set(clockFlags.map((f) => f.name));
    const noClockInput = [...new Set(findFlags.map((f) => f.name))].filter((name) => !clockNames.has(name));

    markets.push({
      ...market,
      findFlags,
      clockFlags,
      instruments: [...instruments.values()],
      clocks: [...clocks.values()],
      elsewhere,
      emptyFind,
      emptyClock,
      noClockInput,
    });
  }
  return markets;
}

function provenance(verified) {
  return [
    '<!-- provenance',
    'mirrors: bitscore.in connector (generated)',
    `verified: ${verified}`,
    `next-review: ${addDays(verified, REVIEW_AFTER_DAYS)}`,
    '-->',
    '',
  ].join('\n');
}

const HEADER = (today) =>
  [
    "> **Generated from bitscore.in's register. Do not edit by hand: re-run `node scripts/sync-register.mjs`.**",
    `> Generated: ${today} (UTC). Each row carries the date bitscore.in last verified it at the issuing body's`,
    '> own text. Nothing here was re-read for the plugin, and nothing has been added to what the register',
    '> returned.',
  ].join('\n');

const CAVEAT =
  'Indicative, not legal advice, and not a determination that any instrument applies: applicability is\n' +
  "the entity's call, with its compliance and legal team. Where the server offers them, the live tools\n" +
  '(`bitscore_find_regulations`, `bitscore_incident_deadlines`) return the current register; this file\n' +
  'is the offline snapshot.';

function renderMarket(market, today) {
  const dates = [...market.instruments, ...market.clocks].map((row) => row.verified);
  if (dates.length === 0) throw new ConnectorError(`the register returned nothing for ${market.name}`);
  const verified = oldest(dates);
  const lines = [];

  lines.push(`# ${market.name}: instruments and incident clocks`, '', HEADER(today), '', CAVEAT, '');

  lines.push('## Instruments that can bind', '');
  lines.push(
    'One block per instrument the register returns for this market. "Returned for" is the connector input',
    'that produces it; "status" is the register\'s own word (`applies`, `check` or `pending`).',
    '',
  );
  for (const row of market.instruments) {
    lines.push(`### ${cell(row.name)}`, '');
    lines.push(`- **Reference:** ${cell(row.ref) || 'none given'}`);
    lines.push(`- **Register id:** \`${row.id}\``);
    lines.push(`- **Source:** ${cell(row.source_url) || 'none given'}`);
    lines.push(`- **Verified by bitscore.in:** ${row.verified}`);
    for (const trigger of row.triggers) {
      lines.push(`- **Returned for** ${trigger.flag.label} (status: \`${cell(trigger.status)}\`)`);
      lines.push(`  - Why: ${cell(trigger.because) || 'not stated'}`);
      if (trigger.caution) lines.push(`  - Caution: ${cell(trigger.caution)}`);
    }
    lines.push('');
  }

  lines.push('## Incident clocks', '');
  if (market.clocks.length === 0) {
    lines.push('The register returns no incident clock for this market.', '');
  } else {
    lines.push(
      '"Runs from" is the register\'s trigger word. A clock marked not in force must not be put in a matrix',
      'as though it were running.',
      '',
      '| Instrument | Requirement | Window | Runs from | Goes to | Citation | Returned for | Verified |',
      '| --- | --- | --- | --- | --- | --- | --- | --- |',
    );
    for (const row of market.clocks) {
      lines.push(
        `| ${cell(row.instrument)} | ${cell(row.requirement)} | ${cell(row.window)} | ${cell(row.trigger)} | ` +
          `${cell(row.goes_to)}${row.channel ? ` (${cell(row.channel)})` : ''} | ` +
          `[${cell(row.source)}](${row.source_url}) | ${row.triggers.map((t) => t.label).join(', ')} | ${row.verified} |`,
      );
    }
    lines.push('');
    const notes = market.clocks.filter((row) => row.correction || row.condition || row.not_in_force || row.owed === false);
    if (notes.length > 0) {
      lines.push('**Notes the register attaches to these clocks**', '');
      for (const row of notes) {
        const parts = [];
        if (row.not_in_force) parts.push(`**Not in force:** ${cell(row.not_in_force)}`);
        if (row.owed === false) parts.push('The register marks this as not owed on the inputs given.');
        if (row.condition) parts.push(`Condition: ${cell(row.condition)}`);
        if (row.correction) parts.push(cell(row.correction));
        lines.push(`- ${cell(row.instrument)}, ${cell(row.requirement).toLowerCase()} (${cell(row.window)}): ${parts.join(' ')}`);
      }
      lines.push('');
    }
  }

  lines.push('## Gaps', '');
  lines.push('What the register itself reports as unsettled, pending or absent for this market.', '');
  const gaps = [];
  for (const row of market.instruments) {
    for (const trigger of row.triggers) {
      if (trigger.status !== 'applies') {
        gaps.push(
          `\`${cell(trigger.status)}\`: ${cell(row.name)} (for ${trigger.flag.label}). ${cell(trigger.because)}` +
            (trigger.caution ? ` ${cell(trigger.caution)}` : ''),
        );
      }
    }
  }
  for (const row of market.clocks) {
    if (row.not_in_force) gaps.push(`Not in force: ${cell(row.instrument)}. ${cell(row.not_in_force)}`);
    if (!/\d/.test(String(row.window))) {
      gaps.push(
        `The register states no fixed period: ${cell(row.instrument)}, "${cell(row.window)}".` +
          (row.correction ? ` ${cell(row.correction)}` : ''),
      );
    }
  }
  // The register says in its own words where it has not read a source or does not cover one.
  const admits = /could not be read|could not be confirmed|not confirmed|does not cover|not covered|unverified/i;
  const admissions = new Set();
  for (const row of market.instruments) {
    for (const trigger of row.triggers) {
      for (const text of [trigger.because, trigger.caution]) {
        if (text && admits.test(text)) admissions.add(`The register says, of ${cell(row.name)}: "${cell(text)}"`);
      }
    }
  }
  for (const row of market.clocks) {
    for (const text of [row.correction, row.condition]) {
      if (text && admits.test(text)) admissions.add(`The register says, of ${cell(row.instrument)}: "${cell(text)}"`);
    }
  }
  gaps.push(...admissions);
  for (const flag of market.emptyFind) gaps.push(`The register returns no instrument for ${flag.label}.`);
  for (const flag of market.emptyClock) gaps.push(`The register returns no incident clock for ${flag.label}.`);
  if (market.noClockInput.length > 0) {
    gaps.push(
      `The incident-clock endpoint takes no input for ${market.noClockInput.map((n) => `\`${n}\``).join(', ')}: ` +
        'any reporting duty under the instruments those inputs return is in the cautions above, not in the clocks table.',
    );
  }
  if (gaps.length === 0) lines.push('None reported.', '');
  else lines.push(...gaps.map((gap) => `- ${gap}`), '');

  lines.push('---', '', provenance(verified));
  return { text: lines.join('\n'), verified };
}

function renderIndex(markets, rendered, today) {
  const verified = oldest(rendered.map((r) => r.verified));
  const lines = [];
  lines.push('# Six further markets: UK, Australia, New Zealand, Singapore, UAE, Canada', '', HEADER(today), '', CAVEAT, '');
  lines.push(
    'Read this page, then only the file for the market in play. India, the United States and the European',
    'Union are written by hand from each regulator\'s own text and live in [`../india/index.md`](../india/index.md),',
    '[`../us/index.md`](../us/index.md) and [`../eu/index.md`](../eu/index.md).',
    '',
    '| Market | File | Instruments | Incident clocks | Oldest verification |',
    '| --- | --- | --- | --- | --- |',
  );
  markets.forEach((market, i) => {
    lines.push(
      `| ${market.name} | [\`${market.file}\`](${market.file}) | ${market.instruments.length} | ${market.clocks.length} | ${rendered[i].verified} |`,
    );
  });
  lines.push('', '## Clocks that state a period', '');
  lines.push(
    'Every clock in force for which the register gives a figure, as the register words it. Clocks worded',
    'without one ("without undue delay", "as soon as practicable") are in the market files. Read the file',
    'before quoting any of these.',
    '',
  );
  lines.push('| Market | Instrument | Window | Runs from | Goes to |', '| --- | --- | --- | --- | --- |');
  for (const market of markets) {
    for (const row of market.clocks.filter((c) => /\d/.test(String(c.window)) && !c.not_in_force)) {
      lines.push(`| ${market.name} | ${cell(row.instrument)} | ${cell(row.window)} | ${cell(row.trigger)} | ${cell(row.goes_to)} |`);
    }
  }
  lines.push('', '## Connector inputs per market', '');
  lines.push('The applicability questions the register asks, in its own words.', '');
  for (const market of markets) {
    lines.push(`**${market.name}**`, '');
    const seen = new Set();
    for (const flag of market.findFlags) {
      if (seen.has(flag.name)) continue;
      seen.add(flag.name);
      lines.push(`- \`${flag.name}\`: ${cell(flag.description)}`);
    }
    lines.push('');
  }
  const stray = markets.flatMap((m) => m.elsewhere.map((e) => `${e.flag.label} also returns ${cell(e.finding.name)} (${cell(e.finding.jurisdiction)}).`));
  if (stray.length > 0) {
    lines.push('## Returned for another jurisdiction', '', ...[...new Set(stray)].map((s) => `- ${s}`), '');
  }
  lines.push('---', '', provenance(verified));
  return lines.join('\n');
}

/** The generation date changes daily and says nothing about the register, so a check ignores it. */
const comparable = (text) => text.replace(/^> Generated: \d{4}-\d{2}-\d{2} \(UTC\)\./m, '> Generated: (date).');

function walk(dir) {
  const files = [];
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) files.push(...walk(path));
    else if (entry.endsWith('.md')) files.push(path);
  }
  return files;
}

/**
 * Reference numbers are printed inconsistently, by regulators as well as by us: bold markers
 * around the last segment, a stray space, `CSD0MSC` for `CSD/MSC`, `05` for `5`. Compare on
 * letters and digits alone, with leading zeros dropped.
 */
const squash = (text) =>
  text
    .toLowerCase()
    .replace(/csd0msc/g, 'csdmsc')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\b0+(\d)/g, '$1')
    .replace(/ /g, '');

async function indiaInstruments() {
  const all = new Map();
  const first = await call('search_instruments', { limit: 50 });
  for (const instrument of first.data?.instruments || []) all.set(instrument.id, instrument);
  if (first.data?.has_more || (first.data?.total ?? 0) > all.size) {
    // No offset on this endpoint, so page by issuer and status, which partition the register.
    const schema = (await call('openapi.json')).paths['/api/connector/search_instruments'].post.requestBody.content['application/json'].schema;
    for (const issuer of schema.properties.issuer.enum) {
      for (const status of schema.properties.status.enum) {
        const page = await call('search_instruments', { issuer, status, limit: 50 });
        if (page.data?.has_more) throw new ConnectorError(`search_instruments: more than 50 ${issuer} instruments with status ${status}`);
        for (const instrument of page.data?.instruments || []) all.set(instrument.id, instrument);
      }
    }
    if ((first.data?.total ?? 0) > all.size) throw new ConnectorError('search_instruments: could not page through the whole register');
  }
  if (all.size === 0) throw new ConnectorError('search_instruments: the register came back empty');
  return [...all.values()];
}

/** A file's body text: everything outside `<!-- ... -->` comments (the provenance block among them). */
const bodyOf = (text) => text.replace(/<!--[\s\S]*?-->/g, ' ');

/** Words that say nothing about which instrument a title names. */
const TITLE_STOPWORDS = new Set([
  'the', 'and', 'for', 'of', 'on', 'in', 'to', 'by', 'with', 'under', 'from',
  'india', 'indian', 'board', 'authority', 'reserve', 'bank', 'securities', 'exchange',
  'act', 'rules', 'regulations', 'regulation', 'directions', 'direction', 'guidelines', 'guideline',
  'circular', 'master', 'framework', 'amendment', 'order', 'notification',
]);

/** The distinctive words of a title: what is left after the stopwords, years included. */
const distinctiveWords = (name) =>
  [...new Set((String(name).toLowerCase().match(/[a-z0-9]+/g) || []).filter((w) => !TITLE_STOPWORDS.has(w) && (w.length >= 4 || /^\d{4}$/.test(w))))];

/**
 * Is the instrument cited in body text under reference/india/?
 *
 * By its reference number where the register gives one. Where it gives none (LODR), by its
 * title: every distinctive word of the name in the body of one file. The register id is not
 * accepted, and neither is anything inside a comment: an id in a provenance block says the file
 * mirrors a registry, not that it tells a skill about the instrument.
 */
function citedInBody(instrument, bodies) {
  if (instrument.ref) {
    const ref = squash(instrument.ref);
    return bodies.some((body) => body.squashed.includes(ref));
  }
  const words = distinctiveWords(instrument.name);
  if (words.length === 0) return bodies.some((body) => body.squashed.includes(squash(instrument.name)));
  return bodies.some((body) => words.every((word) => body.words.has(word)));
}

async function checkIndia() {
  const instruments = await indiaInstruments();
  const files = walk(INDIA_DIR).map((file) => ({ file, text: readFileSync(file, 'utf8') }));
  const bodies = files.map(({ text }) => {
    const body = bodyOf(text);
    return { squashed: squash(body), words: new Set(body.toLowerCase().match(/[a-z0-9]+/g) || []) };
  });
  // A looser test: the id, the reference or the name, anywhere.
  const anywhere = squash(files.map(({ text }) => text).join('\n'));
  const loosely = (instrument) =>
    anywhere.includes(squash(instrument.id)) ||
    (instrument.ref ? anywhere.includes(squash(instrument.ref)) : anywhere.includes(squash(instrument.name)));

  const missing = [];
  for (const instrument of instruments) {
    if (citedInBody(instrument, bodies)) continue;
    missing.push({ ...instrument, elsewhereOnly: loosely(instrument) });
  }
  return { total: instruments.length, missing };
}

async function main() {
  const today = new Date().toISOString().slice(0, 10);
  const markets = await collect();
  const rendered = markets.map((market) => renderMarket(market, today));
  const files = new Map(markets.map((market, i) => [market.file, rendered[i].text]));
  files.set('index.md', renderIndex(markets, rendered, today));

  if (!CHECK) {
    mkdirSync(OUT_DIR, { recursive: true });
    for (const [file, text] of files) writeFileSync(join(OUT_DIR, file), text);
    const calls = markets.reduce((n, m) => n + m.findFlags.length + m.clockFlags.length, 0);
    console.log(`${NAME}: wrote ${files.size} files to ${OUT_DIR}/ from ${calls} connector calls.`);
    for (const market of markets) {
      console.log(`  ${market.file}: ${market.instruments.length} instruments, ${market.clocks.length} clocks`);
    }
    return 0;
  }

  const problems = [];
  for (const [file, text] of files) {
    const path = join(OUT_DIR, file);
    if (!existsSync(path)) {
      problems.push(`${OUT_DIR}/${file} is not committed.`);
      continue;
    }
    const before = comparable(readFileSync(path, 'utf8')).split('\n');
    const after = comparable(text).split('\n');
    if (before.join('\n') === after.join('\n')) continue;
    const had = new Set(before);
    const has = new Set(after);
    const added = after.filter((line) => !had.has(line));
    const removed = before.filter((line) => !has.has(line));
    problems.push(
      `${OUT_DIR}/${file} differs from the register: ${added.length} line${added.length === 1 ? '' : 's'} new or changed, ` +
        `${removed.length} no longer returned.` +
        added.slice(0, 3).map((line) => `\n      + ${line.slice(0, 160)}`).join('') +
        removed.slice(0, 3).map((line) => `\n      - ${line.slice(0, 160)}`).join(''),
    );
  }
  for (const file of existsSync(OUT_DIR) ? readdirSync(OUT_DIR) : []) {
    if (file.endsWith('.md') && !files.has(file)) problems.push(`${OUT_DIR}/${file} is committed but no longer generated.`);
  }

  const india = await checkIndia();
  for (const instrument of india.missing) {
    problems.push(
      `India register instrument not cited in body text under ${INDIA_DIR}/: ${instrument.id}` +
        `${instrument.ref ? ` (${instrument.ref})` : ' (no reference number; matched on its title)'}, ` +
        `${instrument.short_name || instrument.name}, issued ${instrument.issued}, verified by bitscore.in ${instrument.verified_on}.` +
        (instrument.elsewhereOnly ? ' It appears only by its register id or inside a comment.' : ''),
    );
  }

  if (problems.length > 0) {
    console.error(`${NAME} --check: bitscore.in's register has moved ahead of the plugin (${problems.length})\n`);
    for (const problem of problems) console.error(`  ✗ ${problem}`);
    console.error(
      '\n  For reference/markets/: run `node scripts/sync-register.mjs` and commit the result.\n' +
        '  For an India instrument: read it at the regulator and cite it, by its reference number, in the\n' +
        '  body of the right file under reference/india/ (or carry the register entry and say in the\n' +
        '  body that it is carried). A mention inside a comment does not count.',
    );
    return 1;
  }
  console.log(
    `${NAME} --check: ${files.size} generated files match the register; all ${india.total} India register ` +
      `instruments are cited in body text under ${INDIA_DIR}/.`,
  );
  return 0;
}

main().then(
  (code) => process.exit(code),
  (error) => {
    if (error instanceof ConnectorError) {
      console.error(`${NAME}: could not read the connector: ${error.message}`);
      console.error('  This says nothing about whether the register has moved. Re-run when the connector answers.');
      process.exit(2);
    }
    console.error(error);
    process.exit(2);
  },
);
