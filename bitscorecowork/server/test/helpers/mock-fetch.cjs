"use strict";
/**
 * Preloaded into a spawned server (node --require) so the protocol tests can exercise real
 * stdio without the network. Behaviour is set through the environment:
 *   MOCK_DELAY_MS   wait this long before answering (default 0)
 *   MOCK_MODE       "ok" (default): an empty page
 *                   "echo": HTTP 500 whose body repeats the request's Authorization header
 *                           and URL, as a hostile or broken upstream might
 */
const delay = Number(process.env.MOCK_DELAY_MS || 0);
const mode = process.env.MOCK_MODE || "ok";

globalThis.fetch = async (input, init = {}) => {
  if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
  const headers = init.headers || {};
  const reply = (status, text) => ({
    status,
    ok: status >= 200 && status < 300,
    headers: { get: () => null },
    text: async () => text,
    json: async () => JSON.parse(text),
  });
  if (mode === "echo") {
    return reply(500, JSON.stringify({ detail: `bad request to ${String(input)} with ${headers.Authorization} and ${JSON.stringify(headers)}` }));
  }
  return reply(200, JSON.stringify({ links: { next: null, previous: null }, count: 0, results: [], data: { schema_version: "2.0" } }));
};
