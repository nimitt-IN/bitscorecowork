"use strict";
/**
 * BitScore's own public data on bitscore.in: the Cyber Weather feed and the regulation
 * register's connector. Not Bitsight data. No token and no Authorization header is ever
 * sent to this host, and nothing from Bitsight is sent to it either.
 */

const CONNECTOR_BASE = "https://www.bitscore.in/api/connector/";

// ---- Cyber Weather (bitscore.in) -------------------------------------------
//
// BitScore's public daily threat forecast, read from the site's own feed so the plugin and
// the page cannot disagree. Not Bitsight data: no token, no Authorization header, no
// parameters — nothing about the user, their company or their portfolio leaves the machine.
//
// The feed refreshes at 07:30 IST with a catch-up at 08:30, and has no SLA: a failed refresh
// keeps the previous reading and marks it `stale` after 26 hours. A schema minor only adds
// fields; a new major renames or removes them, so an unknown major is refused rather than
// misread.
//
// The feed has two schema majors. On 20 December 2026 it served schema_version "2.0" (four
// instruments in `parts`, max_points 15, an `advisories` list beside `advisory`, `traffic`,
// `outlook`, `routing`, `attack_targets`, `cloud_status`). Both majors are read here; the
// result carries `schema_version`, so a reader can tell which it has.

const CYBER_WEATHER_SCHEMA_MAJORS = ["1", "2"];
const SCHEMA_VERSION = /^\d{1,3}\.\d{1,3}(\.\d{1,3})?$/;
const CONNECTOR_TIMEOUT_MS = 15_000;
const CONNECTOR_RETRY_MS = 3_000;

// ---- The regulation register's connector ------------------------------------
//
// https://www.bitscore.in/api/connector/openapi.json (read 20 December 2026, version 1.0.0)
// describes read-only lookups over BitScore's register of cyber and data-protection
// instruments. Each is a POST with a small JSON body of entity flags and returns
// `{ text, data }`: prose that ends "Source: BitScore Cybertech LLP, read at source
// (verified YYYY-MM-DD)…", and the same facts structured. Register entries carry their own
// `verified_on`. Verified live that day:
//   - a bad or missing argument answers 400 with `{ "error": "…" }` (e.g. `Missing required
//     argument "listed".`, `No instrument with id "nope". Call search_instruments…`);
//   - cyber_weather_headlines takes region / type as a GET query (the site also accepts a
//     `vendor` filter, which this server never sends: see lib/tools/bitscore.js) and returns
//     `data.headlines` plus `data.stormReports`;
//   - us_eu_incident_reporting_deadlines, despite its name, covers the US, EU, UK, Australia,
//     New Zealand, Singapore, the UAE and Canada.
// The site rate-limits at 60 requests a minute per IP, so calls here go one at a time, at
// least a second apart; a 403 or 429 is reported as what it is, with the fallback.
//
// These POSTs are the only non-GET requests this server makes. They are lookups: they
// change nothing, and their body holds only the flags the model passed to the tool.

const CONNECTOR_MIN_GAP_MS = 1_000;

/**
 * What to do when the live register cannot be used. `reference` is how lib/mcp.js names the
 * index of the reference library bundled with the plugin: its quoted absolute path when
 * that path is plain text, a description of the folder when it is not, or null when the
 * library is not installed. The same value is used in the server instructions, so the two
 * never disagree. Nothing from bitscore.in goes into this sentence.
 */
function registerFallback(reference) {
  return reference
    ? `The live BitScore register could not be used for this answer. Read ${reference} and the file it points to for this regime, and say the answer comes from the bundled copy with its own verified date, not from the live register. Never state a deadline from memory.`
    : "The live BitScore register could not be used for this answer, and the bundled reference library is not installed with this copy. Tell the user the register was unreachable; do not state a deadline or an applicability from memory.";
}
const FEED_FALLBACK = "Treat it as unavailable, not as quiet, and link https://www.bitscore.in/cyber-weather.";

class ConnectorError extends Error {
  /** `upstream` is the site's own text, kept apart from this server's message (lib/mcp.js). */
  constructor(message, status, upstream) {
    super(message);
    this.name = "ConnectorError";
    this.status = status;
    if (upstream) this.upstream = upstream;
    this.gap =
      typeof status === "number"
        ? `bitscore.in HTTP ${status}`
        : status === "bad_shape"
          ? "bitscore.in 200 but not the expected shape"
          : status === "not_json"
            ? "bitscore.in 200 but not JSON"
            : `bitscore.in ${status}`;
  }
}

function createBitscore({ fetchImpl, version, sleep, parse = JSON.parse, referenceLabel = null, tripwire = null, now = () => Date.now(), timeoutMs = CONNECTOR_TIMEOUT_MS, retryMs = CONNECTOR_RETRY_MS, minGapMs = CONNECTOR_MIN_GAP_MS }) {
  const userAgent = `bitscorecowork/${version}`;
  const FALLBACK = registerFallback(referenceLabel);
  const cancelled = () => new (require("./http").CancelledError)();
  let chain = Promise.resolve();
  let lastAt = 0;

  /** Run connector calls strictly one after another, spaced out. */
  function paced(fn, signal) {
    const run = chain.then(async () => {
      // A call cancelled while it waited its turn is not sent at all.
      if (signal?.aborted) throw cancelled();
      const wait = lastAt + minGapMs - now();
      if (wait > 0) await sleep(wait, signal);
      if (signal?.aborted) throw cancelled();
      try {
        return await fn();
      } finally {
        lastAt = now();
      }
    });
    chain = run.catch(() => {});
    return run;
  }

  async function once(url, init, signal) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const onAbort = () => controller.abort();
    // An abort listener added after the signal fired never runs: check first.
    if (signal?.aborted) {
      clearTimeout(timer);
      throw cancelled();
    }
    signal?.addEventListener("abort", onAbort, { once: true });
    try {
      return await require("./http").untilAborted(
        (async () => {
          const res = await fetchImpl(url, { ...init, redirect: "error", signal: controller.signal });
          // Read with the same 16 MB cap as Bitsight's answers; nothing here is over 100 KB.
          return { res, text: await require("./http").readCapped(res) };
        })(),
        controller.signal
      );
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    }
  }

  /**
   * One request to bitscore.in with one retry, 3 s later, on a network error or 5xx — the
   * feed's own policy. A 4xx is an answer. Returns { status, body } or throws ConnectorError.
   */
  async function request(name, { method = "GET", query, body, signal, record, what = "BitScore's regulation register", fallback = FALLBACK } = {}) {
    // The tripwire, at the one place every request to bitscore.in passes: if anything about
    // to be sent matches a company the server has read from Bitsight this session, nothing
    // is sent (lib/seen.js). The refusal is an argument error, for the model to correct.
    if (tripwire && (tripwire(query) || tripwire(body))) {
      const { ValidationError } = require("./validate");
      throw new ValidationError(require("./seen").REFUSAL);
    }
    const url = new URL(name, CONNECTOR_BASE);
    const paramNames = [];
    for (const [k, v] of Object.entries(query ?? {})) {
      if (v !== undefined && v !== null && v !== "") {
        url.searchParams.set(k, String(v));
        paramNames.push(k);
      }
    }
    const headers = { Accept: "application/json", "User-Agent": userAgent };
    const init = { method, headers };
    if (method === "POST") {
      headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(body ?? {});
      paramNames.push(...Object.keys(body ?? {}));
    }
    const note = (status) => record?.({ method, path: url.pathname, paramNames, status });

    return paced(async () => {
      let res;
      let text;
      let lastError;
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          ({ res, text } = await once(url, init, signal));
          if (res.status < 500 || attempt === 2) break;
        } catch (err) {
          if (signal?.aborted) throw cancelled();
          if (err?.kind === "too_large") {
            note("too_large");
            throw new ConnectorError(`${what} sent more than this server will read from bitscore.in. ${fallback}`, "too_large");
          }
          lastError = err;
          res = undefined;
          if (attempt === 2) break;
        }
        await sleep(retryMs, signal);
      }

      if (!res) {
        note("network_error");
        throw new ConnectorError(
          `${what} could not be reached on bitscore.in (${String(lastError?.cause?.code || lastError?.name || "network error").slice(0, 60)}). It is BitScore's service, not Bitsight's, so any Bitsight work can continue. ${fallback}`,
          "network_error"
        );
      }
      note(res.status);

      // No token is ever sent to this host, so none should come back; the body is scrubbed
      // all the same, value by value and before anything is cut, like every upstream body.
      let parsed;
      try {
        parsed = text ? parse(text) : null;
      } catch {
        parsed = null;
      }

      if (res.status === 403 || res.status === 429) {
        throw new ConnectorError(
          `bitscore.in refused the request (HTTP ${res.status}): its rate limit is 60 requests a minute per IP address, or the request was challenged as automated. Do not retry at once. ${fallback}`,
          res.status
        );
      }
      if (res.status === 400) {
        // What the site said is quoted separately, as data: it is a third party's text and
        // must not run on into this server's own instruction.
        throw new ConnectorError(
          "bitscore.in did not accept the request (HTTP 400): the arguments were not accepted. The site's own message, if any, is quoted separately as data. Check the arguments against this tool's schema and call again.",
          400,
          typeof parsed?.error === "string" ? parsed.error : undefined
        );
      }
      if (!res.ok) {
        throw new ConnectorError(`${what} answered HTTP ${res.status} on bitscore.in. ${fallback}`, res.status);
      }
      if (parsed === null || typeof parsed !== "object") {
        throw new ConnectorError(`${what} returned something that is not JSON. ${fallback}`, "not_json");
      }
      return { status: res.status, body: parsed };
    }, signal);
  }

  /** A register lookup: POST the flags, return the answer with its provenance. */
  async function lookup(name, body, opts = {}) {
    const { body: answer } = await request(name, { method: "POST", body, ...opts });
    const text = typeof answer.text === "string" && answer.text.trim() ? answer.text : null;
    const data = answer.data !== null && typeof answer.data === "object" && !Array.isArray(answer.data) ? answer.data : null;
    // An answer with neither prose nor data ({}; an error page that parsed as JSON) is not
    // "the register has nothing to say": it is no answer, and must not be reported as one.
    if (text === null && data === null) {
      throw new ConnectorError(
        `BitScore's regulation register answered HTTP 200 on bitscore.in but with neither \`text\` nor \`data\`. Treat the register as unavailable for this question, not as having no applicable entries. ${FALLBACK}`,
        "bad_shape"
      );
    }
    // The prose ends "…read at source (verified 2026-11-16)". That date is when BitScore
    // last re-read the instruments at the regulator, which is what a reader needs to see.
    const verified = text ? /\(verified (\d{4}-\d{2}-\d{2})\)/.exec(text)?.[1] ?? null : null;
    return { endpoint: name, register_verified_on: verified, text, data };
  }

  async function cyberWeatherToday(opts = {}) {
    const unavailable =
      "Tell the user today's reading is unavailable and link https://www.bitscore.in/cyber-weather — do not reconstruct a reading.";
    let answer;
    try {
      answer = (await request("cyber_weather_today", { ...opts, what: "Cyber Weather" })).body;
    } catch (err) {
      if (!(err instanceof ConnectorError)) throw err;
      const e = new ConnectorError(
        err.status === "network_error"
          ? `Cyber Weather could not be reached. It is BitScore's feed, not Bitsight's, so any Bitsight work can continue. ${unavailable}`
          : err.status === "not_json"
            ? "Cyber Weather returned something that is not JSON. Treat today's reading as unavailable."
            : `Cyber Weather answered HTTP ${err.status}. ${unavailable}`,
        err.status
      );
      throw e;
    }
    const data = answer?.data;
    const versionOk = data !== null && typeof data === "object" && !Array.isArray(data) && typeof data.schema_version === "string" && SCHEMA_VERSION.test(data.schema_version);
    const major = versionOk ? data.schema_version.split(".")[0] : "";
    if (!versionOk || !CYBER_WEATHER_SCHEMA_MAJORS.includes(major)) {
      // The version is the site's text. It goes into this server's sentence only when it is
      // nothing but a version number; anything else is described, not quoted.
      const seen = typeof data?.schema_version === "string" && SCHEMA_VERSION.test(data.schema_version) ? data.schema_version : data?.schema_version === undefined ? "(missing)" : "(unreadable)";
      throw new ConnectorError(
        `Cyber Weather schema ${seen} is not one this plugin reads (${CYBER_WEATHER_SCHEMA_MAJORS.map((m) => `${m}.x`).join(", ")}). Update BitScoreCoWork; meanwhile link https://www.bitscore.in/cyber-weather and do not guess at the fields.`,
        "schema"
      );
    }
    return data;
  }

  async function cyberWeatherHeadlines(query, opts = {}) {
    const { body: answer } = await request("cyber_weather_headlines", { query, ...opts, what: "The Cyber Weather headline wire", fallback: FEED_FALLBACK });
    const data = answer?.data;
    if (!data || typeof data !== "object" || Array.isArray(data) || !Array.isArray(data.headlines)) {
      throw new ConnectorError(
        "The Cyber Weather headline wire answered HTTP 200 on bitscore.in but without a `headlines` list. Treat the wire as unavailable, not as quiet; link https://www.bitscore.in/cyber-weather.",
        "bad_shape"
      );
    }
    return data;
  }

  return { request, lookup, cyberWeatherToday, cyberWeatherHeadlines };
}

module.exports = { CONNECTOR_BASE, registerFallback, ConnectorError, createBitscore };
