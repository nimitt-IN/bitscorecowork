"use strict";
/**
 * The evidence ledger: what this server actually fetched this session.
 *
 * A report built from these tools ends with claims such as "pulled 20 December, 214 of 214
 * companies". Left to a model, that appendix is written from memory of the conversation and
 * can be wrong in the ways that matter: a page that was never fetched, a 403 that became
 * "no findings", a capped pull described as complete. So the server keeps the record itself,
 * in memory, and hands it back through `bitscore_evidence_ledger`. Every data tool result
 * carries `_evidence.ref` ("E7"), which is the key into it.
 *
 * What an entry holds: sequence number, tool name, data source, UTC time, each upstream
 * request (method, path, the NAMES of its query parameters, HTTP status, how many calls and
 * how many were served from the 60-second cache), the worst HTTP status, row count, a
 * `complete` flag (false when the result was paged, capped or truncated) and `gaps`
 * (403 not entitled, 429 gave up, a failed secondary call…).
 *
 * What it never holds: the API token, tool arguments, query-parameter VALUES (a search
 * string or a domain is the user's own text), or any response data. GUIDs appear only where
 * they are part of the request path. Nothing is written to disk; the ledger ends with the
 * process.
 */

const crypto = require("node:crypto");

const MAX_ENTRIES = 2_000;
const ID_ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";

/**
 * Four random lower-case letters or digits, new for every process and derived from
 * nothing. Refs restart at E1 whenever the client starts the server again (resuming a
 * conversation does), so "E7" alone can name two different calls in one conversation; the
 * id tells the two ledgers apart. It identifies nothing else.
 */
const randomId = () => Array.from({ length: 4 }, () => ID_ALPHABET[crypto.randomInt(ID_ALPHABET.length)]).join("");
const MAX_UPSTREAM_GROUPS = 24;
const MAX_GAPS = 20;
const TOKEN_LESS = "not used";

function createLedger({ now = () => Date.now(), id = randomId() } = {}) {
  const ledgerStartedAt = new Date(now()).toISOString();
  const entries = [];
  let seq = 0;
  /** Entries pushed out by MAX_ENTRIES. They are gone; the count says so. */
  let dropped = 0;
  /** The same, per token epoch (and for the token-less entries), so that one token's
   * view never reports another token's evictions. */
  const droppedBy = new Map();

  /**
   * Start an entry for one tool call. Nothing is stored until `close`.
   *
   * `token` is { epoch, source }: which token the call ran under, as an ordinal that is not
   * the token (lib/auth.js), and where that token came from. Every entry carries it,
   * including calls to bitscore.in that use no token: the ledger is shown one token at a
   * time, and those calls belong to the work done under the token active then.
   */
  function open(tool, source, token = { epoch: 0, source: "none" }) {
    const upstream = new Map();
    const gaps = [];
    const startedAt = new Date(now()).toISOString();
    let worst = null;
    /** Once the entry is stored it is final: a request of this call that is still in
     * flight (a sibling page of a pull that has already failed) writes nothing into it. */
    let closed = false;
    /** When the oldest answer used by this call was really fetched, if any came from the cache. */
    let oldestCached = null;

    return {
      /** One upstream response (or failure). `paramNames` are names only, never values. */
      record({ method, path, paramNames = [], status, cached = false, fetchedAt = null }) {
        if (closed) return;
        const names = [...paramNames].sort();
        const key = `${method} ${path} ${names.join(",")} ${status}`;
        const row = upstream.get(key) ?? { method, path, params: names, status, calls: 0, cached: 0 };
        row.calls += 1;
        if (cached) {
          row.cached += 1;
          if (typeof fetchedAt === "number" && (oldestCached === null || fetchedAt < oldestCached)) oldestCached = fetchedAt;
        }
        upstream.set(key, row);
        if (typeof status === "number" && (worst === null || status > worst)) worst = status;
      },
      gap(text) {
        if (closed) return;
        const t = String(text).slice(0, 300);
        // Bounded: an entry must always fit one page of the ledger tool.
        if (!gaps.includes(t) && gaps.length < MAX_GAPS) gaps.push(t);
      },
      gaps: () => gaps.slice(),
      /** How many upstream requests this call has made (or been served from the cache) so far. */
      requests: () => [...upstream.values()].reduce((n, row) => n + row.calls, 0),
      /** ISO time of the oldest cached answer this call has used so far, or null. */
      oldestPage: () => (oldestCached === null ? null : new Date(oldestCached).toISOString()),
      /** Store the entry and return the stamp that goes on the tool result. */
      close({ ok, rows = null, complete = null, error = null }) {
        closed = true;
        seq += 1;
        const groups = [...upstream.values()];
        const oldest = oldestCached === null ? null : new Date(oldestCached).toISOString();
        const entry = {
          ref: `E${seq}`,
          seq,
          tool,
          source,
          token_epoch: token.epoch,
          // A call to bitscore.in uses no token and holds no tenant's data: it is labelled
          // so, and is shown under whichever token is active (see `list`).
          token_source: source === "bitsight" ? token.source : TOKEN_LESS,
          fetched_at: startedAt,
          ...(oldest ? { oldest_page_fetched_at: oldest } : {}),
          ok,
          http_status: worst,
          rows,
          complete: ok ? complete : false,
          gaps: gaps.slice(),
          upstream: groups.slice(0, MAX_UPSTREAM_GROUPS),
        };
        if (groups.length > MAX_UPSTREAM_GROUPS) entry.upstream_omitted = groups.length - MAX_UPSTREAM_GROUPS;
        if (error) entry.error = String(error).slice(0, 200);
        entries.push(entry);
        if (entries.length > MAX_ENTRIES) {
          const gone = entries.shift();
          dropped += 1;
          const key = gone.source === "bitsight" ? gone.token_epoch : TOKEN_LESS;
          droppedBy.set(key, (droppedBy.get(key) ?? 0) + 1);
        }
        // A result built from any cached answer says how old its oldest part is.
        return { ref: entry.ref, ledger_id: id, fetched_at: startedAt, source, ...(oldest ? { oldest_page_fetched_at: oldest } : {}) };
      },
    };
  }

  /**
   * What one token's view of the ledger holds: the Bitsight entries made under that token
   * epoch, and every bitscore.in entry whatever token was active (or none) when it was
   * made. The latter carry no tenant's data, and the model may already hold their
   * `_evidence.ref`: a Cyber Weather reading taken before a token was set must not vanish
   * from the appendix when one is.
   */
  const visible = (e, epoch) => epoch === undefined || e.source !== "bitsight" || e.token_epoch === epoch;

  /** Entries after `sinceRef` ("E12"), or all of them, as one token epoch sees them. */
  function list(sinceRef, epoch) {
    const mine = entries.filter((e) => visible(e, epoch));
    if (!sinceRef) return mine;
    const n = Number(String(sinceRef).replace(/^E/i, ""));
    if (!Number.isInteger(n) || n < 0) return mine;
    return mine.filter((e) => e.seq > n);
  }

  return {
    id,
    startedAt: ledgerStartedAt,
    open,
    list,
    size: (epoch) => entries.filter((e) => visible(e, epoch)).length,
    /** Bitsight entries made under another token: counted, never shown. */
    withheld: (epoch) => entries.filter((e) => !visible(e, epoch)).length,
    lastSeq: () => seq,
    /** Evicted entries this epoch would have seen (all of them when no epoch is given). */
    dropped: (epoch) => (epoch === undefined ? dropped : (droppedBy.get(epoch) ?? 0) + (droppedBy.get(TOKEN_LESS) ?? 0)),
    firstRef: (epoch) => entries.find((e) => visible(e, epoch))?.ref ?? null,
  };
}

module.exports = { createLedger, TOKEN_LESS };
