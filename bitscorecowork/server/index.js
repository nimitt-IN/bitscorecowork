#!/usr/bin/env node
"use strict";
/**
 * BitScoreCoWork — Bitsight MCP server. An asset by BitScore Cybertech LLP (bitscore.in).
 *
 * Wraps the Bitsight Security Ratings REST API (https://api.bitsighttech.com/ratings)
 * as MCP tools so Claude can look up company ratings, findings, portfolio data,
 * attack-surface assets and certificates, alerts, rating-change insights, industry
 * benchmarks, threat (CVE) exposure and attestations across the portfolio, exposed
 * credentials, breach events, fourth-party and product dependencies, and Bitsight's own
 * risk remediation plans.
 *
 * The `bitscore_*` tools are not Bitsight's: they read BitScore's public data on bitscore.in
 * (the daily Cyber Weather feed and the cyber-regulation register). They need no token and
 * send nothing about the user's portfolio. `bitscore_evidence_ledger` reads only this
 * process's own record of what it fetched.
 *
 * Every tool is read-only: this server issues GET requests only to Bitsight and cannot
 * modify a Bitsight portfolio, and nothing here performs an active scan. The only non-GET
 * requests are read-only lookups to BitScore's public register, which carry no token and no
 * Bitsight data (lib/bitscore.js).
 *
 * Zero runtime dependencies by design: implements the MCP stdio JSON-RPC protocol
 * directly with only Node.js built-ins, so the plugin ships without a bundled
 * node_modules tree.
 *
 * Auth, in one paragraph (lib/auth.js has the detail): the token comes from the plugin's
 * `bitsight_api_token` setting, which the client exports to this process, or, as a
 * fallback, from `bitsight_set_token` for this session only. The server reads no other
 * credential from the user's machine, never writes the token to disk, never logs it, and
 * never returns it in a tool result.
 *
 * Data sensitivity: Bitsight data is confidential per Bitsight's Terms of Service
 * and often concerns third parties' security posture. Do not forward raw findings
 * or ratings outside the current conversation/report without the user's intent,
 * and never persist API tokens to disk or logs.
 *
 * Layout:
 *   lib/mcp.js        the protocol and the tool-call wrapper (validation, evidence, size guard)
 *   lib/http.js       GETs to Bitsight: retry, concurrency limit, cache, cancellation
 *   lib/auth.js       where the token comes from
 *   lib/validate.js   one argument validator for every tool
 *   lib/vectors.js    risk-vector names and the other vocabularies Bitsight enforces silently
 *   lib/compact.js    compact projections and page fitting
 *   lib/ledger.js     the evidence ledger
 *   lib/bitscore.js   bitscore.in: Cyber Weather and the regulation register
 *   lib/tools/*.js    the tool definitions, grouped by area
 */

const { createServer } = require("./lib/mcp");

/**
 * The longest line accepted. A request to this server is a few hundred bytes; the largest
 * legitimate one (a batch of ten calls) is a few kilobytes. Without a bound, a peer that
 * never sends a newline makes the process buffer until it runs out of memory (a 256 MB
 * line held 837 MB).
 */
const MAX_LINE_CHARS = 4 * 1024 * 1024;

/** How long in-flight calls are given to finish after the client closes stdin. */
const SHUTDOWN_GRACE_MS = 3_000;

/**
 * Split a stream of chunks into lines, never holding more than `max` characters of an
 * unfinished line. An over-long line is dropped whole: `onOversize` is called once, and
 * everything up to the next newline is discarded.
 */
function createLineReader({ onLine, onOversize, max = MAX_LINE_CHARS }) {
  let buffer = "";
  let discarding = false;
  let seen = 0;
  return {
    push(chunk) {
      let rest = chunk;
      for (;;) {
        const newline = rest.indexOf("\n");
        if (discarding) {
          if (newline === -1) return;
          discarding = false;
          rest = rest.slice(newline + 1);
          continue;
        }
        if (newline === -1) {
          if (buffer.length + rest.length > max) {
            seen = buffer.length + rest.length;
            buffer = "";
            discarding = true;
            onOversize(seen);
            return;
          }
          buffer += rest;
          return;
        }
        const line = buffer + rest.slice(0, newline);
        buffer = "";
        rest = rest.slice(newline + 1);
        if (line.length > max) onOversize(line.length);
        else onLine(line);
      }
    },
    /** The unfinished last line, when the stream ends without a newline. */
    flush() {
      const line = buffer;
      buffer = "";
      if (!discarding && line.trim()) onLine(line);
      discarding = false;
    },
    held: () => buffer.length,
  };
}

/** Input held, in characters, while stdout is blocked; past this stdin itself is paused. */
const MAX_QUEUED_CHARS = 8 * 1024 * 1024;

/** A client that has not read a byte of output for this long has gone: stop. */
const STALL_EXIT_MS = 60_000;

/** Wire a server to stdin/stdout. Exported so a test can drive real streams. */
function main({
  stdin = process.stdin,
  stdout = process.stdout,
  stderr = process.stderr,
  exit = (code) => process.exit(code),
  maxLineChars = MAX_LINE_CHARS,
  graceMs = SHUTDOWN_GRACE_MS,
  maxQueuedChars = MAX_QUEUED_CHARS,
  stallMs = STALL_EXIT_MS,
} = {}) {
  let closed = false;
  const leave = () => {
    if (closed) return;
    closed = true;
    clearInterval(stallTimer);
    server.abortAll();
    exit(0);
  };

  // ---- Backpressure -----------------------------------------------------------
  //
  // When the client is not reading, answers must not pile up in memory. So while stdout is
  // blocked no further request is STARTED: lines that arrive are held (up to
  // MAX_QUEUED_CHARS, then stdin is paused) and are handled when stdout drains.
  //
  // Stdin is deliberately still read while the held input is small, because a paused
  // stream never reports its end: a client that closed stdin without reading stdout would
  // otherwise keep this process alive for ever. And if stdout stays blocked for
  // STALL_EXIT_MS nobody is there at all, whatever stdin says: the process leaves.
  //
  // One `drain` listener at a time (`blocked` guards it): adding one per blocked write is
  // what produced MaxListenersExceededWarning on stderr under load.
  let blocked = false;
  let paused = false;
  let stallTimer = null;
  const held = [];
  let heldChars = 0;
  let pumping = false;
  /** Start the held lines one at a time, giving each answer the chance to block stdout again. */
  function pump() {
    if (pumping) return;
    pumping = true;
    const step = () => {
      if (blocked || closed || !held.length) {
        pumping = false;
        if (!blocked && !closed && paused) {
          paused = false;
          stdin.resume();
        }
        return;
      }
      const line = held.shift();
      heldChars -= line.length;
      server.handleLine(line);
      setImmediate(step);
    };
    step();
  }
  function unblock() {
    blocked = false;
    clearInterval(stallTimer);
    pump();
  }
  function block() {
    if (blocked || closed) return;
    blocked = true;
    stdout.once("drain", unblock);
    // "Gone" means not reading at all. A client that reads slowly but steadily is still
    // there: whenever the amount waiting in stdout's buffer has fallen since the last look,
    // that is progress and the clock starts again. Only `stallMs` with no progress at all
    // ends the process. (A stream that does not report `writableLength` gives no evidence
    // of progress, and is judged on `drain` alone.)
    //
    // What is waiting is measured in two places: the stream's own buffer and, for a pipe
    // or socket, the operating-system write queue beneath it (`writeQueueSize`). The
    // second matters: Node hands a whole burst of answers to the pipe in one write, and
    // the stream's own count then stays put until all of it has gone, however steadily
    // the client is reading. (Seen with 200 answers and a client reading 32 KB a second:
    // judged on the stream's count alone it was cut off mid-message at 60 s.)
    const pendingBytes = () => {
      if (typeof stdout.writableLength !== "number") return null;
      const queued = stdout._handle?.writeQueueSize;
      return stdout.writableLength + (typeof queued === "number" ? queued : 0);
    };
    let waiting = pendingBytes();
    let lastProgress = Date.now();
    stallTimer = setInterval(() => {
      const nowWaiting = pendingBytes();
      if (nowWaiting !== null && waiting !== null && nowWaiting < waiting) lastProgress = Date.now();
      waiting = nowWaiting;
      if (Date.now() - lastProgress >= stallMs) {
        clearInterval(stallTimer);
        leave();
      }
    }, Math.max(10, Math.min(1_000, Math.floor(stallMs / 4))));
    stallTimer.unref?.();
  }
  function take(line) {
    // Held lines go first: order is kept.
    if (!blocked && !held.length) return void server.handleLine(line);
    held.push(line);
    heldChars += line.length;
    if (heldChars > maxQueuedChars && !paused && typeof stdin.pause === "function") {
      paused = true;
      stdin.pause();
    }
    if (!blocked) pump();
  }

  const server = createServer({
    write: (line) => {
      if (closed) return;
      if (stdout.write(line) === false) block();
    },
    log: (line) => {
      try {
        stderr.write(line);
      } catch {
        /* nowhere left to say it */
      }
    },
  });

  // The client closed its end of stdout (EPIPE) or the pipe failed some other way: there
  // is nobody to answer. Stop the work in flight and leave quietly; without this handler
  // Node treats the stream error as an uncaught exception and prints a stack trace.
  stdout.on("error", leave);
  stderr.on?.("error", () => {});

  const reader = createLineReader({
    max: maxLineChars,
    onLine: take,
    onOversize: (chars) => server.refuseOversizeLine(chars, maxLineChars),
  });
  stdin.setEncoding("utf8");
  stdin.on("data", (chunk) => reader.push(chunk));

  // The client closing stdin ends the session. Requests already received are answered
  // first (exiting at once would drop a call still waiting on Bitsight without a reply),
  // but only for a few seconds: after that whatever is
  // still in flight is cancelled, so a stalled upstream cannot keep the process alive.
  //
  // The last timer is unconditional. Flushing stdout before exit is a courtesy to a client
  // that is still reading; one that is not must not be able to hold the process open.
  let ending = false;
  const finish = async () => {
    if (ending) return;
    ending = true;
    reader.flush();
    const hard = setTimeout(leave, graceMs + 1_500);
    hard.unref?.();
    const settled = async () => {
      while (held.length && !closed) await new Promise((resolve) => setTimeout(resolve, 20));
      await server.idle();
    };
    let timer;
    const grace = new Promise((resolve) => {
      timer = setTimeout(resolve, graceMs, "grace over");
    });
    if ((await Promise.race([settled(), grace])) === "grace over") {
      server.abortAll();
      await Promise.race([server.idle(), new Promise((resolve) => setTimeout(resolve, 1_000))]);
    }
    clearTimeout(timer);
    if (closed) return;
    // Let stdout drain before exiting; a pipe write can still be queued.
    stdout.write("", () => {
      clearTimeout(hard);
      leave();
    });
  };
  stdin.on("end", finish);
  // A read error on stdin (EIO when the terminal or the parent goes away) is the end of the
  // session too. Without a listener Node treats it as an uncaught exception and the process
  // dies with a stack trace; with one, requests already received are still answered.
  stdin.on("error", finish);

  return server;
}

if (require.main === module) {
  main();
}

module.exports = { main, createServer, createLineReader, MAX_LINE_CHARS, SHUTDOWN_GRACE_MS, MAX_QUEUED_CHARS, STALL_EXIT_MS };
