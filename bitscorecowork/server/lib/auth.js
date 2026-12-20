"use strict";
/**
 * Where the Bitsight API token comes from, and what is known about it.
 *
 * Bitsight uses HTTP Basic Auth with the API token as the username and an empty password.
 *
 * Two sources, and nothing else on the user's machine is read:
 *
 * 1. The plugin's configuration (preferred). The plugin declares a `bitsight_api_token`
 *    userConfig option marked `sensitive`. The client prompts for it when the plugin is
 *    enabled, keeps it in the client's credential store, where supported, and exports it
 *    to this process as CLAUDE_PLUGIN_OPTION_BITSIGHT_API_TOKEN. The credential then never
 *    enters the conversation. BITSIGHT_API_TOKEN_FROM_PLUGIN is read as well, so the
 *    manifest can map `${user_config.bitsight_api_token}` to it explicitly through the MCP
 *    server's `env` block for clients that do not export the CLAUDE_PLUGIN_OPTION_ form.
 *    Clients that implement neither leave both unset.
 *
 * 2. A token set this session through `bitsight_set_token` (the fallback). It is kept ONLY
 *    in this process's memory for the life of the session, so it is required again every
 *    time the server starts.
 *
 * Precedence: a token set this session > the plugin-config token. A session token wins so a
 * user can switch tokens mid-session without editing configuration.
 *
 * THIS SERVER never writes the token to disk, never logs it, and never echoes it back
 * in a tool result. That is a guarantee about this process and not about the whole
 * path: a token given to `bitsight_set_token` passes through the conversation first, and
 * clients commonly keep conversation transcripts on disk.
 * Nothing here can reach back and redact that. So treat a token pasted into chat as
 * disclosed to whatever retains the transcript: prefer a short-lived, least-entitled
 * Bitsight token, and rotate it when the work is done.
 */

const crypto = require("node:crypto");

function basicFor(token) {
  return "Basic " + Buffer.from(`${token}:`).toString("base64");
}

/**
 * What a token looks like: 32 to 128 hexadecimal characters.
 *
 * Bitsight's API tokens are 40 hexadecimal characters (verified against the live API on
 * 20 December 2026: length 40, digits and lower-case a-f, nothing else).
 * The pattern allows some room either side of that and no other alphabet, for two reasons:
 *
 *   - the scrubber removes a held token wherever it turns up in upstream text. Anything
 *     broader lets ordinary words be "tokens": with the first, wider pattern a call to
 *     bitsight_set_token with a hostname, a GUID or a field name made the server redact
 *     that string for the rest of the session. A run of 32 hex characters is not a word, a
 *     hostname label that occurs in practice, or a GUID (GUIDs have hyphens);
 *   - a value of these characters is written the same way inside JSON as outside it.
 *
 * `reserved` is the server's own static text (tool names, schemas, descriptions,
 * instructions). A candidate that occurs in it is refused as well, so no token can ever
 * make the server redact its own vocabulary.
 */
const TOKEN_PATTERN = /^[A-Fa-f0-9]{32,128}$/;
const isTokenShaped = (value) => typeof value === "string" && TOKEN_PATTERN.test(value);

/**
 * An unexpanded `${user_config.x}` placeholder is not a token, and neither is anything
 * that is not token-shaped.
 */
function cleanToken(value) {
  const v = String(value ?? "").trim();
  if (!v || v.startsWith("${")) return null;
  return isTokenShaped(v) ? v : null;
}

/** True when a setting holds something that is neither empty, a placeholder nor a token. */
function malformedToken(value) {
  const v = String(value ?? "").trim();
  return Boolean(v) && !v.startsWith("${") && !isTokenShaped(v);
}

const REDACTED = "[redacted]";

/** Tokens the scrubber knows at once: the settings token and the most recent session tokens. */
const MAX_REMEMBERED = 8;

/**
 * The spellings of one token that the scrubber looks for: the token (as held,
 * lower-cased, upper-cased), its hex and percent encodings, and the Basic-auth value in each base64
 * dialect (standard and URL-safe, padded and not), with and without the trailing colon.
 * A base64 form holding "/" is also listed as a JSON encoder that escapes it would write it.
 */
function formsOf(token) {
  const hex = Buffer.from(token).toString("hex");
  // Percent-encoded character by character (%35%65…), as an over-eager URL encoder writes it.
  const percent = (h) => h.match(/../g).map((b) => `%${b}`).join("");
  const forms = new Set([token, token.toLowerCase(), token.toUpperCase(), hex, percent(hex), percent(hex.toUpperCase())]);
  for (const plain of [`${token}:`, token]) {
    const b64 = Buffer.from(plain).toString("base64");
    const url = b64.replace(/\+/g, "-").replace(/\//g, "_");
    for (const f of [b64, b64.replace(/=+$/, ""), url, url.replace(/=+$/, "")]) {
      forms.add(f);
      if (f.includes("/")) forms.add(f.split("/").join("\\/"));
    }
  }
  return [...forms];
}

function createAuth({ env = {}, reserved = "" } = {}) {
  const reservedText = String(reserved).toLowerCase();
  /** Token-shaped, and not a string the server itself prints. */
  const acceptable = (value) => isTokenShaped(value) && !(reservedText && reservedText.includes(value.toLowerCase()));
  const fromEnv = (value) => {
    const v = cleanToken(value);
    return v !== null && acceptable(v) ? v : null;
  };

  // In-memory session token — set at runtime via the bitsight_set_token tool.
  // Never persisted; cleared when the process exits (i.e. every time the client restarts).
  let sessionToken = null;

  // Set by the client from the plugin's sensitive userConfig option; unset where unsupported.
  const configToken = fromEnv(env.CLAUDE_PLUGIN_OPTION_BITSIGHT_API_TOKEN) ?? fromEnv(env.BITSIGHT_API_TOKEN_FROM_PLUGIN);

  /**
   * What a probe has established about the config token: "unverified" until one definitive
   * answer arrives, then "ok", "ok_probe_forbidden" (valid, but the probe endpoint is not in
   * the subscription) or "rejected" (HTTP 401). A config token is never reported as
   * authenticated before it has been used: otherwise a mistyped setting would look fine
   * until the first data call failed.
   */
  let configState = "unverified";

  /**
   * A session token is verified when it is set. If Bitsight later answers a data call made
   * with it with HTTP 401 (revoked, expired), it is "rejected" from then on, and the status
   * tool says so instead of still calling it verified.
   */
  let sessionState = "ok";

  /**
   * Which token a piece of evidence was gathered under, as a small number that is not the
   * token: 0 for "no token", then 1, 2, 3… in the order distinct tokens were first active
   * in this process. It is keyed by a digest of the token, so going back to an earlier
   * token goes back to its number. The evidence ledger stamps every entry with it and
   * shows only the entries of the token that is active now (lib/ledger.js): a partner who
   * switches from one client's token to another's must not find the first client's calls
   * in the second client's evidence appendix.
   */
  const epochs = new Map();
  const epochOf = (token) => {
    if (!token) return 0;
    const key = crypto.createHash("sha256").update(token).digest("hex");
    if (!epochs.has(key)) epochs.set(key, epochs.size + 1);
    return epochs.get(key);
  };

  /** A setting was present but was not a usable token, so it was not used. */
  const configMalformed =
    configToken === null &&
    (malformedToken(env.CLAUDE_PLUGIN_OPTION_BITSIGHT_API_TOKEN) ||
      malformedToken(env.BITSIGHT_API_TOKEN_FROM_PLUGIN) ||
      cleanToken(env.CLAUDE_PLUGIN_OPTION_BITSIGHT_API_TOKEN) !== null ||
      cleanToken(env.BITSIGHT_API_TOKEN_FROM_PLUGIN) !== null);

  /**
   * Bumped whenever the active token changes. Anything fetched or computed under one
   * generation must not be stored for another, and one tool call must not straddle two:
   * a response still in flight when the token changes belongs to the old token's tenant.
   */
  let generation = 0;

  /**
   * The tokens the scrubber removes from upstream text: ONLY tokens that were actually
   * active in this process, i.e. the settings token and tokens that bitsight_set_token
   * verified and stored. A candidate that Bitsight rejected, or that was refused as
   * malformed, is never kept: its probe returns nothing but an HTTP status, so there is
   * nothing of it to scrub, and keeping it would let any caller teach the server to
   * censor a string of their choosing.
   *
   * A replaced or cleared session token stays (a response that was in flight under it can
   * still arrive and echo it), up to MAX_REMEMBERED tokens in all: the settings token
   * always, and the most recent session tokens. Forms are computed once per token.
   */
  const held = []; // { token, forms }, oldest first; the config token, if any, is held[0]
  let secretForms = [];
  function remember(token) {
    if (!isTokenShaped(token) || held.some((h) => h.token === token)) return;
    // `token` is hexadecimal only (isTokenShaped), so it is safe as a regular expression.
    held.push({ token, forms: formsOf(token), lower: token.toLowerCase(), anyCase: new RegExp(token, "gi") });
    while (held.length > MAX_REMEMBERED) held.splice(configToken ? 1 : 0, 1);
    // Longest first, so a form that contains another is replaced whole.
    secretForms = [...new Set(held.flatMap((h) => h.forms))].sort((a, b) => b.length - a.length);
  }
  remember(configToken);
  // A setting that was refused as malformed (quoted, prefixed with "Bearer ", split by a
  // line break) is never sent anywhere, so nothing can echo it. Should it nonetheless hold
  // a token-shaped run, that run is known to the scrubber too. This is the process's own
  // environment, not something a caller can set at run time.
  if (configMalformed) {
    for (const value of [env.CLAUDE_PLUGIN_OPTION_BITSIGHT_API_TOKEN, env.BITSIGHT_API_TOKEN_FROM_PLUGIN]) {
      for (const run of String(value ?? "").match(/[A-Fa-f0-9]{32,128}/g) ?? []) if (acceptable(run)) remember(run);
    }
  }

  /**
   * `text` with every LISTED form of every remembered token replaced (formsOf above): the
   * token, its case variants and hex, and the Authorization header value in the base64
   * dialects. That covers an upstream echoing the token or the header. It is not "any
   * encoding": a token that something reversed, spaced out, double-encoded or embedded
   * in a longer base64 string is not recognised, and nothing here claims otherwise.
   */
  function scrub(text) {
    if (typeof text !== "string" || !secretForms.length || text.length < 32) return text;
    let out = text;
    for (const secret of secretForms) {
      if (out.includes(secret)) out = out.split(secret).join(REDACTED);
    }
    // A hex token means the same in any mix of letter case, so the token itself is also
    // matched case-insensitively (aBcD… as well as abcd… and ABCD…).
    if (/[A-Fa-f0-9]{32}/.test(out)) {
      const lower = out.toLowerCase();
      for (const h of held) {
        if (lower.includes(h.lower)) out = out.replace(h.anyCase, REDACTED);
      }
    }
    return out;
  }

  /**
   * The same for a parsed value from an upstream: every string and every key, at any
   * depth. Numbers are left alone, which is the point of working on values: replacing
   * inside serialised JSON could turn a number into `"count":[redacted]`, which no longer
   * parses.
   *
   * A key named `__proto__` is dropped. JSON.parse makes it an ordinary own property, but
   * the first `out[key] = value` that copies it would set a prototype instead, and a body
   * such as {"__proto__": {"results": [], "count": 0}} would then read as an empty page.
   * No Bitsight or bitscore.in field has that name.
   *
   * Nothing a tool returns nests deeper than a dozen levels; past sixty-four the detail is
   * dropped, so a hostile, bottomless body cannot exhaust the stack.
   */
  function scrubValue(value, skip, depth = 0) {
    if (typeof value === "string") return scrub(value);
    if (value === null || typeof value !== "object" || skip?.has(value)) return value;
    if (depth > 64) return "(nested detail omitted)";
    if (Array.isArray(value)) return value.map((v) => scrubValue(v, skip, depth + 1));
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (k === "__proto__") continue;
      const key = scrub(k);
      if (key === "__proto__") continue;
      out[key] = scrubValue(v, skip, depth + 1);
    }
    return out;
  }

  /**
   * Parse an upstream body and scrub it before anything else reads it. Throws if `text` is
   * not JSON. The walk is skipped when it cannot matter: no token form occurs in the text,
   * the text holds no escape (\u…, \/) behind which one could be spelt, and it has no
   * `__proto__` key to drop.
   */
  function parseScrubbed(text) {
    const suspect =
      text.includes("\\u") || text.includes("\\/") || text.includes("__proto__") || secretForms.some((s) => text.includes(s)) || scrub(text) !== text;
    const body = JSON.parse(text);
    return suspect ? scrubValue(body) : body;
  }

  const listeners = new Set();
  const changed = () => {
    for (const fn of listeners) fn();
  };

  function source() {
    if (sessionToken) return "session";
    if (configToken) return "plugin_config";
    return "none";
  }

  function current() {
    return sessionToken ?? configToken ?? null;
  }

  const noToken = () => {
    const e = new Error("NO_TOKEN");
    e.code = "NO_TOKEN";
    return e;
  };

  return {
    source,
    current,
    acceptable,
    epoch: () => epochOf(current()),
    sessionState: () => sessionState,
    hasConfigToken: () => configToken !== null,
    configMalformed: () => configMalformed,
    generation: () => generation,
    scrub,
    scrubValue,
    parseScrubbed,
    configState: () => configState,
    setConfigState(state) {
      configState = state;
    },
    /** A 401 was received while this source was in use. */
    /** Bitsight answered a data call made with this source's token: it is a working token. */
    noteAccepted(src, generationThen) {
      if (generationThen !== undefined && generationThen !== generation) return;
      if (src === "plugin_config" && sessionToken === null && configState === "ok_probe_forbidden") configState = "ok";
      if (src === "session" && sessionToken !== null && sessionState === "unconfirmed") sessionState = "ok";
    },
    noteRejected(src, generationThen) {
      if (src === "plugin_config") configState = "rejected";
      // Only if the session token that was rejected is still the one in use.
      if (src === "session" && sessionToken !== null && (generationThen === undefined || generationThen === generation)) sessionState = "rejected";
    },
    /** Store a token that has just been verified. Only now does the scrubber learn it. */
    /**
     * `confirmed` is false when the probe could only say "probably" (a 403 with a JSON
     * `detail`): the token is used, and called verified only once a data call succeeds.
     */
    setSession(token, { confirmed = true } = {}) {
      if (!acceptable(token)) throw new Error("not a token");
      remember(token);
      sessionState = confirmed ? "ok" : "unconfirmed";
      // Setting the token that is already in use changes nothing a running call depends
      // on, so it is not a "token change": the generation stays, caches stay, and calls in
      // flight carry on.
      const same = token === current();
      sessionToken = token;
      if (same) return;
      generation += 1;
      changed();
    },
    clearSession() {
      const had = sessionToken !== null;
      const same = had && sessionToken === configToken;
      sessionToken = null;
      sessionState = "ok";
      if (had && !same) {
        generation += 1;
        changed();
      }
      return had;
    },
    /** Called when the active token changes, so caches keyed to the old one are dropped. */
    onChange(fn) {
      listeners.add(fn);
    },
    /**
     * Authorization header for the active token, or throw the NO_TOKEN sentinel that the
     * tools/call layer turns into a "configure or paste a token" message.
     */
    header() {
      const token = current();
      if (!token) throw noToken();
      return basicFor(token);
    },
    /**
     * The token as it stands now, fixed for the length of one tool call: every request of
     * that call is sent with this header whatever happens to the active token meanwhile,
     * and the call is discarded if `generation` has moved by the time it ends. Null when
     * there is no token (a call that then asks Bitsight for something gets NO_TOKEN).
     */
    pin() {
      const token = current();
      return token ? { generation, source: source(), authorization: basicFor(token) } : null;
    },
    noToken,
    /** The listed forms of the remembered tokens (see formsOf). */
    secrets: () => secretForms.slice(),
    rememberedCount: () => held.length,
  };
}

module.exports = { createAuth, basicFor, cleanToken, isTokenShaped, formsOf, TOKEN_PATTERN, MAX_REMEMBERED, REDACTED };
