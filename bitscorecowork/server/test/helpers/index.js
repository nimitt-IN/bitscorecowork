"use strict";
/** Shared test helpers: fixtures, a fake fetch and an in-process server. */

const fs = require("node:fs");
const path = require("node:path");
const { createServer } = require("../../lib/mcp");

const FIXTURES = path.join(__dirname, "..", "fixtures");
const fixture = (name) => JSON.parse(fs.readFileSync(path.join(FIXTURES, `${name}.json`), "utf8"));

/** A token that must never appear in anything the server writes. */
// Token-shaped (40 hex characters, like a real Bitsight token) and recognisable in output.
const SENTINEL = "5e471e15e471e19f3c1e7a5b2d4c68a0b1c2d3e4";
const SENTINEL_FORMS = [SENTINEL, Buffer.from(`${SENTINEL}:`).toString("base64")];

/** A token-shaped test value (40 characters) built from a short seed. */
const fakeToken = (seed) => seed.repeat(40).slice(0, 40);

function response(status, body, headers = {}) {
  const text = typeof body === "string" ? body : JSON.stringify(body);
  const lower = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), String(v)]));
  return {
    status,
    ok: status >= 200 && status < 300,
    headers: { get: (k) => lower[String(k).toLowerCase()] ?? null },
    text: async () => text,
    json: async () => JSON.parse(text),
    body: { cancel: async () => {} },
  };
}

/**
 * A fetch that answers from `handler(url, init, n)`, where `url` is a URL object and `n`
 * counts calls. The handler returns a response(), throws, or returns a promise of either.
 * Every call is recorded in `fetch.calls`.
 */
function fakeFetch(handler) {
  const calls = [];
  const fetch = async (input, init = {}) => {
    const url = input instanceof URL ? input : new URL(String(input));
    const call = { url, method: init.method ?? "GET", headers: init.headers ?? {}, body: init.body, redirect: init.redirect, signal: init.signal };
    calls.push(call);
    if (init.signal?.aborted) throw Object.assign(new Error("aborted"), { name: "AbortError" });
    return handler(url, init, calls.length);
  };
  fetch.calls = calls;
  return fetch;
}

/** Route by pathname: { "/ratings/v2/portfolio": (url) => response(...) | body } */
function routes(table, fallback) {
  return (url, init, n) => {
    const hit = table[url.pathname];
    if (hit === undefined) {
      if (fallback) return fallback(url, init, n);
      return response(404, { detail: "Not found." });
    }
    const out = typeof hit === "function" ? hit(url, init, n) : hit;
    return out && typeof out.status === "number" && typeof out.text === "function" ? out : response(200, out);
  };
}

/** An in-process server with no real time and no network. */
function makeServer({ handler, env = { CLAUDE_PLUGIN_OPTION_BITSIGHT_API_TOKEN: SENTINEL }, now, ...rest } = {}) {
  const written = [];
  const logged = [];
  const fetch = fakeFetch(handler ?? (() => response(404, { detail: "Not found." })));
  const sleeps = [];
  const server = createServer({
    fetch,
    env,
    write: (line) => written.push(line),
    log: (line) => logged.push(line),
    now: now ?? (() => Date.parse("2026-12-20T06:00:00Z")),
    sleep: async (ms, signal) => {
      sleeps.push(ms);
      if (signal?.aborted) {
        const { CancelledError } = require("../../lib/http");
        throw new CancelledError();
      }
    },
    random: () => 0,
    connectorGapMs: 0,
    connectorRetryMs: 0,
    ...rest,
  });
  /** Call a tool and unpack the result. */
  async function call(name, args = {}, signal) {
    const result = await server.callTool(name, args, signal);
    if (result === null) return null;
    const text = result.content[0].text;
    // What a remote service said, when an error quotes it: a second content block.
    const second = result.content[1]?.text;
    return {
      isError: result.isError === true,
      blocks: result.content.length,
      upstream: second ? JSON.parse(second) : null,
      text,
      data: result.isError ? null : JSON.parse(text),
      structured: result.structuredContent,
    };
  }
  return { server, call, fetch, written, logged, sleeps };
}

module.exports = { fakeToken, fixture, SENTINEL, SENTINEL_FORMS, response, fakeFetch, routes, makeServer, FIXTURES };
