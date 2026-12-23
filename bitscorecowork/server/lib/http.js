"use strict";
/**
 * The only code that talks to Bitsight: GET requests with retry, a concurrency limit, a
 * short cache, bounded errors and cancellation.
 *
 * Every tool is read-only: this module issues GET requests only and cannot modify a
 * Bitsight portfolio, and nothing here performs an active scan. (Bitsight has two
 * endpoints that are read-only POST queries; they are deliberately not used, so "GET
 * only" stays a property that can be checked by reading this one file.)
 */

const BASE_URL = "https://api.bitsighttech.com/ratings";

// Map raw HTTP status codes to the standard, user-facing guidance the
// BitScoreCoWork skills expect (401 -> key, 403 -> entitlement, 404 -> id,
// 429 -> backoff).
//
// 401 and 403 mean genuinely different things here and must not be collapsed:
// Bitsight returns 401 for an invalid/expired token on ANY endpoint, and 403
// for a VALID token whose subscription does not include that particular
// endpoint (e.g. findings/summaries, assets and insights are commonly gated
// while portfolio, companies, findings, alerts, industries and threats are
// not). Telling a user to re-paste their token on a 403 sends them rotating a
// perfectly good credential, so the two cases carry different instructions.
//
// The 401 text depends on where the token came from. A token from the plugin's
// configuration never passed through the chat, and asking the user to paste one
// would put it there; the fix for that case is to correct the setting.
function classifyStatus(status, source, retry = {}) {
  if (status === 401) {
    if (source === "plugin_config") {
      return "Authentication failed: the Bitsight API token saved in the BitScoreCoWork plugin's settings is invalid, expired or revoked. Ask the user to update the token in the plugin's settings and restart the session. Do not ask them to paste a token into the chat.";
    }
    return "Authentication failed: the Bitsight API token set this session is invalid, expired or revoked. Ask the user for a valid token and call bitsight_set_token again, or have them save it in the plugin's settings.";
  }
  if (status === 403) {
    return "This Bitsight endpoint is not available to this token's subscription (HTTP 403). The token is VALID — do NOT ask the user to re-paste it. Continue the workflow without this data source and tell the user which part of the analysis is unavailable.";
  }
  if (status === 404) {
    return "Not found — the GUID or slug does not exist or is not in this token's portfolio.";
  }
  if (status === 429) {
    // Say what actually happened. When Bitsight's Retry-After is longer than this server
    // will wait, there is one request and no retry, and the text must not claim otherwise.
    const tail = "Tell the user which data is missing because of it — do not truncate silently or present a partial pull as complete.";
    if (retry.attempts > 1) {
      return `Rate limited by Bitsight (HTTP 429). The server has already backed off and retried (${retry.attempts} attempts), so an immediate retry will not help. ${tail}`;
    }
    const seconds = typeof retry.hintedMs === "number" ? Math.ceil(retry.hintedMs / 1000) : null;
    const asked =
      seconds === null
        ? " The call was not retried."
        : ` Bitsight asked for a wait of ${seconds > 86_400 ? "more than a day" : `about ${seconds} s`}, longer than this server waits, so the call was not retried.`;
    return `Rate limited by Bitsight (HTTP 429).${asked} Do not retry at once. ${tail}`;
  }
  return null;
}

/** The short label a failed call leaves in the evidence ledger's `gaps`. */
function gapLabel(status, retry = {}) {
  if (status === 401) return "401 token rejected";
  if (status === 403) return "403 not entitled";
  if (status === 404) return "404 not found";
  if (status === 429) return retry.attempts === 1 ? "429 rate limited, not retried (wait asked for was too long)" : "429 rate limited, gave up after retries";
  if (status === "not_json") return "200 but not JSON";
  if (status === "bad_shape") return "200 but not the expected shape";
  if (status === "refused_path") return "request refused: not a Bitsight API path";
  if (status === "too_large") return "response larger than the server will read";
  if (status === "timeout") return "timed out, gave up after retries";
  if (status === "network_error") return "network error, gave up after retries";
  if (typeof status === "string") return status;
  return `HTTP ${status}`;
}

/** Bitsight answers well inside this; it exists to bound a stall, not to be a deadline. */
const REQUEST_TIMEOUT_MS = 30_000;

/**
 * Retry policy for transient failures.
 *
 * "429: back off and retry" is not something a model can do: it has no way to wait, so it
 * either retries at once (and is limited again) or gives up and reports a partial pull.
 * The server can wait, so the waiting lives here. Parallel tool calls — which
 * current models issue readily across a portfolio — make a 429 more likely, not less.
 *
 * Only statuses that mean "try again later" are retried. A 401/403/404/422 is an answer.
 *
 * A timeout or a network error is retried on the same budget: one dropped connection in a
 * 13-page pull must not fail the whole tool call.
 */
const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const MAX_ATTEMPTS = 3;
const MAX_TOTAL_WAIT_MS = 20_000;

/** Retry-After is either delta-seconds or an HTTP date; anything else is ignored. */
function retryAfterMs(header, now = Date.now()) {
  if (!header) return null;
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000;
  // Only something that looks like an HTTP date: Date.parse also accepts "-5" (as a year).
  const date = /[a-z]/i.test(String(header)) ? Date.parse(header) : NaN;
  if (!Number.isNaN(date)) return Math.max(0, date - now);
  return null;
}

class UpstreamError extends Error {
  /**
   * `message` is the server's own text. `upstream` is what the remote service said, if
   * anything: it is kept apart and is delivered apart (see errorResult in lib/mcp.js), so
   * text written by a third party never reads as part of the server's guidance.
   */
  constructor(message, { status, path, retry, upstream }) {
    super(message);
    this.name = "UpstreamError";
    this.status = status;
    this.path = path;
    this.gap = gapLabel(status, retry);
    if (upstream) this.upstream = upstream;
  }
}

/** The most this server will read of one response. Bitsight's largest object seen, a TLS
 * remediation plan, is a few megabytes; nothing legitimate approaches this. */
const MAX_RESPONSE_BYTES = 16 * 1024 * 1024;

class TooLargeError extends Error {
  constructor() {
    super("too_large");
    this.kind = "too_large";
  }
}

/**
 * A response body as text, read in chunks and abandoned once it passes `max` bytes, so an
 * upstream (or something in front of it) that sends without end cannot fill memory. A
 * declared Content-Length over the cap is refused without reading at all.
 */
async function readCapped(res, max = MAX_RESPONSE_BYTES) {
  const declared = Number(res.headers?.get?.("content-length"));
  if (Number.isFinite(declared) && declared > max) {
    await res.body?.cancel?.().catch(() => {});
    throw new TooLargeError();
  }
  const reader = typeof res.body?.getReader === "function" ? res.body.getReader() : null;
  if (!reader) {
    const text = await res.text();
    if (text.length > max) throw new TooLargeError();
    return text;
  }
  const decoder = new TextDecoder();
  let text = "";
  let bytes = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > max) {
      await reader.cancel().catch(() => {});
      throw new TooLargeError();
    }
    text += decoder.decode(value, { stream: true });
  }
  return text + decoder.decode();
}

class CancelledError extends Error {
  constructor() {
    super("Cancelled by the client.");
    this.name = "CancelledError";
    this.code = "CANCELLED";
  }
}

/**
 * `work`, abandoned the moment `signal` fires. fetch() is given the signal too and normally
 * rejects by itself; this is for a fetch implementation, or a body read, that does not, so
 * that a cancelled or timed-out call always ends when it is told to.
 */
function untilAborted(work, signal) {
  if (!signal) return work;
  return new Promise((resolve, reject) => {
    const onAbort = () => reject(Object.assign(new Error("aborted"), { name: "AbortError" }));
    if (signal.aborted) return onAbort();
    signal.addEventListener("abort", onAbort, { once: true });
    work.then(resolve, reject).finally(() => signal.removeEventListener("abort", onAbort));
  });
}

/** Resolves after `ms`, or rejects at once if `signal` aborts first. */
function abortableSleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new CancelledError());
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new CancelledError());
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * At most `max` requests in flight to Bitsight at once, across every tool call.
 *
 * Models fan out: a portfolio sweep can issue a dozen tool calls together, and several of
 * them page server-side. Unbounded, that is the surest way to earn a 429. Four at a time
 * keeps a fan-out quick without tripping the limit.
 */
function createLimiter(max) {
  let active = 0;
  const queue = [];
  const release = () => {
    active -= 1;
    const next = queue.shift();
    if (next) next();
  };
  return async function run(fn, signal) {
    if (signal?.aborted) throw new CancelledError();
    if (active >= max) {
      await new Promise((resolve, reject) => {
        const entry = () => {
          signal?.removeEventListener("abort", onAbort);
          resolve();
        };
        const onAbort = () => {
          const i = queue.indexOf(entry);
          if (i >= 0) queue.splice(i, 1);
          reject(new CancelledError());
        };
        signal?.addEventListener("abort", onAbort, { once: true });
        queue.push(entry);
      });
    }
    active += 1;
    try {
      return await fn();
    } finally {
      release();
    }
  };
}

const MAX_CONCURRENT = 4;
const CACHE_TTL_MS = 60_000;
const CACHE_MAX_ENTRIES = 300;
const CACHE_MAX_CHARS = 24_000_000;
const ERROR_BODY_MAX = 300;
const BITSIGHT_ORIGIN = new URL(BASE_URL).origin;
const BASE_PATH = new URL(BASE_URL).pathname;

/**
 * What a 200 from each kind of endpoint must look like. Bitsight's API, a proxy in front of
 * it or a captive portal can answer 200 with something else entirely ({}, [], a sign-in
 * page, {"detail": "maintenance"}); read leniently, every one of those came out as "no
 * rows, complete", which in this product reads as "clean". So the shape is checked where
 * the body arrives, and a wrong one is an error with a gap, never an empty result.
 *
 *   "list"     an object whose own `results` is an array of objects and whose own `count`
 *              is a whole number >= 0. Every paged collection this server reads carries an
 *              integer `count`: checked live on 20 December 2026 for findings, assets,
 *              portfolio, alerts, threats, threat companies, threat evidence, exposed
 *              credentials (affected-companies and leaks), attestations, breach events,
 *              providers, products, their drill-downs, remediation-plan lists and
 *              historical-statistics. (`links` is absent on providers and products.) A
 *              page whose count is missing, null or a string cannot be paged honestly, so
 *              it is refused, not guessed at.
 *   "array"    a bare array of objects (/v1/insights, /v1/tiers, infrastructure/reasons)
 *   "object"   an object that is not an array (the default)
 *   [keys]     an object that has every one of these keys
 *
 * Only own properties count: a body cannot supply `results` through `__proto__`.
 */
const isPlainObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
function shapeProblem(body, shape) {
  const isObject = isPlainObject(body);
  if (shape === "array") {
    if (!Array.isArray(body)) return "an array was expected";
    return body.every(isPlainObject) ? null : "the list holds entries that are not objects";
  }
  if (shape === "list") {
    if (!isObject || !Object.hasOwn(body, "results") || !Array.isArray(body.results)) return "a page with a `results` array was expected";
    if (!body.results.every(isPlainObject)) return "`results` holds entries that are not objects";
    if (!Object.hasOwn(body, "count") || !Number.isInteger(body.count) || body.count < 0) return "the page has no usable `count`";
    return null;
  }
  if (Array.isArray(shape)) {
    if (!isObject) return "an object was expected";
    const missing = shape.filter((k) => !Object.hasOwn(body, k));
    return missing.length ? `the field ${missing.map((k) => `\`${k}\``).join(", ")} is missing` : null;
  }
  return isObject ? null : "an object was expected";
}

/**
 * An upstream error body, as one bounded line. It is shown to a model as quoted data, so it
 * is cut hard and anything that is not printable text (control characters, line and
 * paragraph separators) becomes a space.
 */
function boundedDetail(body) {
  const text = typeof body === "string" ? body : JSON.stringify(body);
  const flat = String(text ?? "").replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, " ").replace(/\s+/g, " ").trim();
  return flat.length > ERROR_BODY_MAX ? `${flat.slice(0, ERROR_BODY_MAX)}…` : flat;
}

function createHttp({
  fetchImpl,
  auth,
  sleep = abortableSleep,
  now = () => Date.now(),
  random = Math.random,
  timeoutMs = REQUEST_TIMEOUT_MS,
  maxConcurrent = MAX_CONCURRENT,
} = {}) {
  const limit = createLimiter(maxConcurrent);

  // A 60-second, in-process cache of successful GETs, keyed by the token generation and the
  // full URL. Sixty seconds for every entry: there is no longer-lived tier.
  //
  // It exists for the tools that page a whole collection server-side and are then called
  // again for the next slice: a remediation plan is one multi-megabyte object read again
  // for every page of items, and the per-company credential view reads all ~13 pages of
  // affected-companies plus ~8 of leaks each time. Without it, paging re-downloads
  // everything. The cache is dropped whenever the token changes, so one tenant's data can
  // never be served under another's token.
  //
  // A cached answer is up to a minute older than the call that is served it. That is not
  // hidden: the ledger line for a cached request carries the time it was really fetched,
  // and a result built from any cached page says so (`oldest_page_fetched_at`, lib/mcp.js).
  const cache = new Map();
  let cacheChars = 0;
  const NOT_JSON = Symbol("not json");
  /**
   * Parse a body and scrub it where it arrives, before any handler trims or quotes it: an
   * upstream that echoes the Authorization header must not get a token (or the front of
   * one, once a string is cut to 200 characters) into a result. The scrub works on the
   * parsed strings and keys (auth.parseScrubbed), so a token spelt with JSON escapes is
   * found too and a number is never touched.
   */
  const errorDetail = (text) => {
    const body = parseBody(text);
    return boundedDetail(body === NOT_JSON ? scrub(text) : body);
  };
  function parseBody(text) {
    if (!text) return NOT_JSON;
    try {
      return auth?.parseScrubbed ? auth.parseScrubbed(text) : JSON.parse(text);
    } catch {
      return NOT_JSON;
    }
  }
  const cacheDrop = (key) => {
    const hit = cache.get(key);
    if (hit) {
      cacheChars -= hit.text.length;
      cache.delete(key);
    }
  };
  const clearCache = () => {
    cache.clear();
    cacheChars = 0;
  };
  auth?.onChange?.(clearCache);
  const scrub = (text) => (auth?.scrub ? auth.scrub(text) : text);

  function cacheGet(key) {
    const hit = cache.get(key);
    if (!hit) return undefined;
    if (now() - hit.at > CACHE_TTL_MS) {
      cacheDrop(key);
      return undefined;
    }
    return hit;
  }

  function cachePut(key, text) {
    if (text.length > CACHE_MAX_CHARS / 4) return;
    cacheDrop(key);
    cache.set(key, { at: now(), text });
    cacheChars += text.length;
    while (cache.size > CACHE_MAX_ENTRIES || cacheChars > CACHE_MAX_CHARS) {
      cacheDrop(cache.keys().next().value);
    }
  }

  /**
   * One fetch attempt with a timeout, tied to the caller's cancellation signal.
   * Without a signal a hung connection hangs the tool call indefinitely — the session just
   * stops responding. `redirect: "error"` because the Authorization header must never
   * follow a redirect to a host other than Bitsight's.
   */
  async function attemptFetch(url, headers, signal) {
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);
    const onAbort = () => controller.abort();
    // A listener added to a signal that has already fired never runs, so a call cancelled
    // while it waited for a slot would otherwise still be sent.
    if (signal?.aborted) {
      clearTimeout(timer);
      throw new CancelledError();
    }
    signal?.addEventListener("abort", onAbort, { once: true });
    try {
      // The raw text never leaves this module. It is scrubbed before anything else reads
      // it: as text for an error body (bitsightGet), value by value for JSON (parseBody).
      return await untilAborted(
        (async () => {
          const res = await fetchImpl(url, { method: "GET", headers, redirect: "error", signal: controller.signal });
          return { res, text: await readCapped(res) };
        })(),
        controller.signal
      );
    } catch (err) {
      if (err instanceof CancelledError) throw err;
      if (signal?.aborted) throw new CancelledError();
      if (err instanceof TooLargeError) throw err;
      const e = new Error(timedOut ? "timeout" : "network_error");
      e.kind = timedOut ? "timeout" : "network_error";
      // The cause's code (ENOTFOUND, ECONNRESET…) says what happened without quoting anything
      // the request carried.
      e.reason = timedOut ? `no answer within ${Math.round(timeoutMs / 1000)} s` : String(err?.cause?.code || err?.code || err?.name || "network error").slice(0, 60);
      throw e;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    }
  }

  /**
   * GET a Bitsight path. `record` receives one line for the evidence ledger per logical
   * request: method, path, parameter names (never values) and the final status.
   */
  async function bitsightGet(path, params = {}, { signal, record, shape = "object", pin, fresh = false } = {}) {
    const url = new URL(`${BASE_URL}${path}`);
    // The path is built by a handler, sometimes from an identifier Bitsight itself returned.
    // Whatever went into it, the request leaves only if it is still exactly the path that
    // was written, under /ratings/ on Bitsight's host: no "..", no "?" or "#" smuggled in a
    // segment, no other origin. The Authorization header goes nowhere else.
    if (
      url.origin !== BITSIGHT_ORIGIN ||
      url.pathname !== `${BASE_PATH}${path}` ||
      !url.pathname.startsWith(`${BASE_PATH}/`) ||
      url.search !== "" ||
      url.hash !== "" ||
      url.username !== "" ||
      url.password !== ""
    ) {
      record?.({ method: "GET", path: "(refused)", paramNames: [], status: "refused_path" });
      throw new UpstreamError("Refused to send a request: the path built for it is not a plain Bitsight API path. This is a fault in the data used to build it, not in your arguments; report it and continue without this data.", {
        status: "refused_path",
        path: "(refused)",
      });
    }
    const paramNames = [];
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
        paramNames.push(key);
      }
    }
    const note = (status, cachedAt = null) =>
      record?.({ method: "GET", path: url.pathname.replace(/^\/ratings/, ""), paramNames, status, cached: cachedAt !== null, fetchedAt: cachedAt ?? now() });

    // One tool call uses one token. The caller pins it before its handler runs (lib/mcp.js)
    // and every request of that call is sent with the pinned header, whatever happens to
    // the active token meanwhile; without that, a token change between two pages returned
    // rows from two tenants as one result.
    //
    // The pinned generation is part of the cache key (never the token itself), and nothing
    // is stored if the generation has moved by the time the answer arrives: otherwise a
    // response in flight under token A would land in the cache just cleared for token B.
    const pinned = pin ?? auth.pin?.() ?? null;
    if (!pinned) throw auth.noToken ? auth.noToken() : Object.assign(new Error("NO_TOKEN"), { code: "NO_TOKEN" });
    const { source, authorization, generation } = pinned;
    if (signal?.aborted) throw new CancelledError();

    // `fresh` skips the cache for this request (a pull that found its list had changed
    // re-reads every page from Bitsight); the answer still replaces the cached one.
    const key = `${generation} ${url.toString()}`;
    const cached = fresh ? undefined : cacheGet(key);
    if (cached !== undefined) {
      const body = parseBody(cached.text);
      const problem = shapeProblem(body, shape);
      if (!problem) {
        note(200, cached.at);
        return body;
      }
      cacheDrop(key);
    }

    let res;
    let text;
    let waited = 0;
    let attempts = 0;
    let hintedMs = null;
    for (let attempt = 1; ; attempt++) {
      attempts = attempt;
      let failure = null;
      try {
        ({ res, text } = await limit(() => attemptFetch(url, { Authorization: authorization, Accept: "application/json" }, signal), signal));
      } catch (err) {
        if (err instanceof CancelledError) throw err;
        if (err instanceof TooLargeError) {
          note("too_large");
          throw new UpstreamError(
            `Bitsight's answer for ${url.pathname} was larger than ${MAX_RESPONSE_BYTES / (1024 * 1024)} MB and was not read. This data is UNAVAILABLE, not empty: say so. A narrower call (a smaller limit, a filter) may get through.`,
            { status: "too_large", path: url.pathname }
          );
        }
        failure = err;
      }

      if (!failure && !RETRYABLE_STATUS.has(res.status)) break;

      // Honour the server's own hint when it gives one; otherwise 1s, 2s, 4s with jitter.
      const hinted = failure ? null : retryAfterMs(res.headers.get("retry-after"), now());
      hintedMs = hinted;
      const delay = hinted ?? 1000 * 2 ** (attempt - 1) + Math.floor(random() * 250);
      if (attempt >= MAX_ATTEMPTS || waited + delay > MAX_TOTAL_WAIT_MS) {
        if (failure) {
          note(failure.kind);
          throw new UpstreamError(
            `Could not reach Bitsight for ${url.pathname} (${failure.reason}) after ${attempt} attempt${attempt === 1 ? "" : "s"}.${attempt > 1 ? " The server has already retried." : ""} Tell the user which data is missing because of it; do not present a partial pull as complete.`,
            { status: failure.kind, path: url.pathname }
          );
        }
        break;
      }
      await sleep(delay, signal);
      waited += delay;
    }

    if (!res.ok) {
      note(res.status);
      if (res.status === 401) auth.noteRejected?.(source, generation);
      const retry = { attempts, hintedMs };
      const friendly = classifyStatus(res.status, source, retry);
      if (friendly) {
        throw new UpstreamError(`${friendly} (HTTP ${res.status} for ${url.pathname})`, { status: res.status, path: url.pathname, retry });
      }
      // What Bitsight said is carried separately from the server's own sentence (see
      // UpstreamError). It is scrubbed BEFORE it is cut to 300 characters (as parsed JSON
      // when it is JSON, as text otherwise): cut first, and the front of a token could survive.
      throw new UpstreamError(
        `Bitsight API error ${res.status} for ${url.pathname}. Bitsight's own message, if any, is quoted separately as data. Tell the user which data is missing because of it.`,
        { status: res.status, path: url.pathname, upstream: errorDetail(text) }
      );
    }

    // A 2xx whose body is not JSON, or not the shape this endpoint returns, is a failure:
    // see shapeProblem. It is never cached and never read as "no rows".
    const body = parseBody(text);
    if (body === NOT_JSON) {
      note("not_json");
      throw new UpstreamError(
        `Bitsight answered HTTP ${res.status} for ${url.pathname}, but the body was not JSON (${text ? `${text.length} characters` : "empty"}); a proxy, a sign-in page or an outage page may have answered instead. This data is UNAVAILABLE, not empty: say so, and do not report the company or portfolio as clean on the strength of it.`,
        { status: "not_json", path: url.pathname }
      );
    }
    const problem = shapeProblem(body, shape);
    if (problem) {
      note("bad_shape");
      throw new UpstreamError(
        `Bitsight answered HTTP ${res.status} for ${url.pathname}, but not in the shape this endpoint returns (${problem}). This data is UNAVAILABLE, not empty: say so, and do not report the company or portfolio as clean on the strength of it.`,
        { status: "bad_shape", path: url.pathname }
      );
    }

    note(res.status);
    // A data call that Bitsight answered is what confirms a token stored as unconfirmed.
    auth.noteAccepted?.(source, generation);
    if ((auth.generation?.() ?? 0) === generation) cachePut(key, text);
    return body;
  }

  /**
   * One unretried GET with a token that is not (yet) the active one: how `bitsight_set_token`
   * and the config-token check verify a credential. Throws on a network failure. Never cached.
   *
   * Returns { status, verdict } and nothing else: the body is read (bounded), judged here
   * and dropped, so nothing the probe's upstream says can reach a result or a log.
   *
   *   "ok"            2xx whose body is Bitsight's portfolio page: `count`, a `results`
   *                   array, `links` or `summaries` (both were present live on 20 December
   *                   2026), and a `guid` on the first row when there is one. "count and
   *                   results" alone is what any paged JSON API returns.
   *   "forbidden"     403 with a JSON body carrying a string `detail` (seen live:
   *                   {"detail":"You do not have permission to access this resource"}).
   *                   That is how Bitsight answers a valid token whose subscription lacks
   *                   the portfolio endpoint, but the shape is common to many services, so
   *                   it is NOT proof: the caller stores such a token as UNCONFIRMED, and it
   *                   becomes verified only when a data call succeeds with it.
   *   "rejected"      401
   *   "unrecognised"  anything else, including a 200 or 403 that is not Bitsight's: a
   *                   captive portal or a filtering proxy answers every request with its
   *                   own page, and taking that for verification stored any 32-hex string
   *                   as a working token.
   */
  async function probeToken(token, { signal } = {}) {
    const { basicFor } = require("./auth");
    const url = new URL(`${BASE_URL}/v2/portfolio?limit=1`);
    const { res, text } = await limit(() => attemptFetch(url, { Authorization: basicFor(token), Accept: "application/json" }, signal), signal);
    let body = NOT_JSON;
    try {
      body = text ? JSON.parse(text) : NOT_JSON;
    } catch {
      /* not JSON: unrecognised unless it is a 401 */
    }
    let verdict = "unrecognised";
    if (res.status === 401) verdict = "rejected";
    else if (
      res.status >= 200 &&
      res.status < 300 &&
      body !== NOT_JSON &&
      shapeProblem(body, "list") === null &&
      (Object.hasOwn(body, "links") || Object.hasOwn(body, "summaries")) &&
      (body.results.length === 0 || typeof body.results[0].guid === "string")
    ) {
      verdict = "ok";
    }
    else if (res.status === 403 && isPlainObject(body) && typeof body.detail === "string") verdict = "forbidden";
    return { status: res.status, verdict };
  }

  return { bitsightGet, probeToken, clearCache, cacheSize: () => cache.size };
}

/** Pages of one pull requested together (the limiter still allows four requests in all). */
const PULL_PARALLEL = 4;

/**
 * Follow `offset` paging from `start` to the end (or the cap, or the time budget).
 * Returns { rows, count, complete, stopped, first, duplicates, restarted }.
 * `get` is a call-scoped getter, so every page lands in the evidence ledger.
 *
 * ONE completeness rule, used by every pager in this server. A pull is complete only when
 * ALL of these hold:
 *   - the end was reached: with a numeric `count` (which the "list" shape check guarantees
 *     for Bitsight's endpoints) start + rows read equals it, exactly; without one, the
 *     last page came back short or empty and carried no next link;
 *   - every page reported the SAME count. A list that grows or shrinks while it is being
 *     read shifts the offsets under the reader: a row is skipped, another arrives twice.
 *     When a page's count differs from the first page's, the whole pull is read again,
 *     once, without the cache; if it changes again the result is partial (`stopped:
 *     "changed"`);
 *   - no row arrived twice (`idOf` names a row; duplicates are dropped and counted);
 *   - nothing was cut at the cap, the time budget did not run out, and no page repeated.
 *
 * Nothing is stitched together across calls: there is no resume cache. Pages may come from
 * the ordinary 60-second cache, and the count check above applies to them like any other
 * page (a cached page whose count differs from a fresh one triggers the re-read).
 *
 * Once the first page has given the count, the remaining pages are requested PULL_PARALLEL
 * at a time. That is what lets a 10,000-row pull (100 pages) finish inside one call's time
 * budget; a pull that still cannot is returned partial with `stopped: "time"`, and the
 * caller narrows the request.
 *
 * `stopped` says why an incomplete pull ended: "cap", "time", "repeat", "short" (the pages
 * ran out before the count was reached), "changed", "duplicates" or "overrun" (more rows
 * than the count).
 */
async function fetchAllPages(get, path, params, cap, { pageSize = 100, start = 0, timeUp = () => false, idOf = null, parallel = PULL_PARALLEL } = {}) {
  let result = null;
  for (let attempt = 1; attempt <= 2; attempt++) {
    result = await pullOnce(get, path, params, cap, { pageSize, start, timeUp, parallel, fresh: attempt > 1 });
    result.restarted = attempt > 1;
    if (result.stopped !== "changed") break;
  }
  const { rows } = result;
  // `read` is how far the pull got in BITSIGHT's numbering: rows read, repeats included.
  // `positions[i]` is where kept row i sat in that numbering. Once a repeat has been
  // dropped the kept rows no longer line up with Bitsight's offsets, so a caller that
  // resumes must use these, never a count of the rows it was given: resuming from the
  // de-duplicated count would start inside rows already returned.
  result.read = rows.length;
  result.positions = null;
  let duplicates = 0;
  if (typeof idOf === "function") {
    const seen = new Set();
    const unique = [];
    const positions = [];
    rows.forEach((row, index) => {
      const id = idOf(row);
      // A row with no usable id is never treated as a repeat of another.
      if (id !== null && id !== undefined && id !== "") {
        if (seen.has(id)) {
          duplicates += 1;
          return;
        }
        seen.add(id);
      }
      unique.push(row);
      positions.push(index);
    });
    result.rows = unique;
    if (duplicates > 0) result.positions = positions;
  }
  result.duplicates = duplicates;
  if (duplicates > 0 && result.complete) {
    result.complete = false;
    result.stopped = "duplicates";
  }
  return result;
}

async function pullOnce(get, path, params, cap, { pageSize, start, timeUp, parallel, fresh }) {
  const page = (offset) => get(path, { ...params, limit: pageSize, offset }, "list", { fresh });
  const numeric = (p) => (typeof p?.count === "number" && Number.isFinite(p.count) ? p.count : null);
  const rows = [];
  let stopped = null;
  let ended = false;

  const first = await page(start);
  const count = numeric(first);
  const badCount = count === null && first?.count !== undefined && first?.count !== null;
  let batch = Array.isArray(first?.results) ? first.results : [];
  rows.push(...batch);
  let offset = start + batch.length;
  const print = (b) => (b.length ? JSON.stringify(b[0]) + b.length : null);
  let previous = print(batch);

  if (count !== null) {
    // The count is known: the remaining offsets are too. Pages step by the size the first
    // page actually had, in case Bitsight caps a page below what was asked for.
    const step = batch.length;
    if (batch.length === 0 || offset >= count) ended = true;
    while (!ended && !stopped && rows.length < cap) {
      if (timeUp()) {
        stopped = "time";
        break;
      }
      const offsets = [];
      for (let o = offset; o < count && o - start < cap && offsets.length < parallel; o += step) offsets.push(o);
      if (!offsets.length) break;
      const pages = await Promise.all(offsets.map((o) => page(o)));
      for (const p of pages) {
        const b = Array.isArray(p?.results) ? p.results : [];
        if (numeric(p) !== count) {
          stopped = "changed";
          break;
        }
        const fp = print(b);
        if (fp !== null && fp === previous) {
          stopped = "repeat";
          break;
        }
        previous = fp;
        rows.push(...b);
        offset += b.length;
        if (offset >= count) {
          ended = true;
          break;
        }
        if (b.length < step) {
          // A short or empty page before the count is reached: the pages have run out.
          ended = true;
          break;
        }
      }
    }
  } else {
    // No count: page by page until a short or empty page with no next link.
    ended = batch.length === 0 || !(Boolean(first?.links?.next) || batch.length >= pageSize);
    while (!ended && rows.length < cap) {
      if (timeUp()) {
        stopped = "time";
        break;
      }
      const p = await page(offset);
      batch = Array.isArray(p?.results) ? p.results : [];
      const fp = print(batch);
      if (fp !== null && fp === previous) {
        stopped = "repeat";
        break;
      }
      previous = fp;
      rows.push(...batch);
      offset += batch.length;
      if (batch.length === 0 || !(Boolean(p?.links?.next) || batch.length >= pageSize)) ended = true;
    }
  }

  const kept = rows.slice(0, cap);
  // More rows than the count allows from this offset is as wrong as fewer. (An offset
  // at or past the end legitimately yields none.)
  const overrun = count !== null && rows.length > Math.max(0, count - start);
  const complete = ended && !stopped && !badCount && !overrun && kept.length === rows.length && (count === null || start + kept.length >= count);
  if (!complete && !stopped) stopped = overrun ? "overrun" : kept.length < rows.length || !ended ? "cap" : "short";
  return { rows: kept, count, complete, stopped: complete ? null : stopped, first };
}

module.exports = {
  BASE_URL,
  REQUEST_TIMEOUT_MS,
  RETRYABLE_STATUS,
  MAX_ATTEMPTS,
  MAX_TOTAL_WAIT_MS,
  MAX_CONCURRENT,
  CACHE_TTL_MS,
  classifyStatus,
  gapLabel,
  retryAfterMs,
  boundedDetail,
  shapeProblem,
  readCapped,
  MAX_RESPONSE_BYTES,
  PULL_PARALLEL,
  UpstreamError,
  CancelledError,
  abortableSleep,
  untilAborted,
  createLimiter,
  createHttp,
  fetchAllPages,
};
