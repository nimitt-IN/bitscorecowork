"use strict";
/** Token status, set and clear. These tools make no data call and leave no ledger entry. */

const { ValidationError } = require("../validate");

const CONFIG_HINT =
  "Preferred: the user saves the token in the BitScoreCoWork plugin's settings (kept in the client's credential store, where supported), so it never passes through the chat.";

/** Verify the plugin-config token once; a definitive answer is remembered for the session. */
async function verifyConfigToken(ctx, signal) {
  const { auth, http } = ctx;
  if (auth.configState() !== "unverified") return { state: auth.configState() };
  try {
    const { status, verdict } = await http.probeToken(auth.current(), { signal });
    // Only a 401 means the token itself is bad. A 403 on the probe endpoint means the token
    // is valid but this subscription doesn't include the portfolio endpoint. Either counts
    // only when the answer is recognisably Bitsight's (see probeToken): a proxy's page does not.
    if (verdict === "rejected") auth.setConfigState("rejected");
    else if (verdict === "forbidden") auth.setConfigState("ok_probe_forbidden");
    else if (verdict === "ok") auth.setConfigState("ok");
    else return { state: "unverified", reason: status >= 200 && status < 400 || status === 403 ? `the check returned HTTP ${status}, but not an answer from Bitsight (a proxy or sign-in page may be in the way)` : `the check returned HTTP ${status}` };
  } catch (err) {
    if (err?.code === "CANCELLED") throw err;
    return { state: "unverified", reason: `Bitsight could not be reached (${err?.reason || "network error"})` };
  }
  return { state: auth.configState() };
}

/** What is known about the token that is active at this moment. */
async function statusOf(call) {
  const { auth } = call.ctx;
  const source = auth.source();
  if (source === "none") {
    if (auth.configMalformed()) {
      return {
        authenticated: false,
        source,
        message:
          "The value saved as the Bitsight API token in the plugin's settings is not a token (a Bitsight token is 40 hexadecimal characters, with no spaces, quotes or prefix), so it was not used. Ask the user to paste the token again into the BitScoreCoWork plugin's settings and restart the session. Do not ask them to paste it into the chat.",
      };
    }
    return {
      authenticated: false,
      source,
      message: `No Bitsight API token is available. ${CONFIG_HINT} Fallback: the user pastes it and you call bitsight_set_token; it is then held in memory for this session only.`,
    };
  }
  if (source === "session" && auth.sessionState() === "rejected") {
    return {
      authenticated: false,
      source,
      verified: true,
      message:
        "The Bitsight API token set this session has since been rejected by Bitsight (HTTP 401 on a data call): it was revoked or has expired. Ask the user for a valid token and call bitsight_set_token again, or have them save it in the plugin's settings.",
    };
  }
  if (source === "session" && auth.sessionState() === "unconfirmed") {
    return {
      authenticated: true,
      source,
      verified: false,
      message:
        "A Bitsight API token is set for this session, but its validity is UNCONFIRMED: the check was answered with HTTP 403, which is how Bitsight answers a valid token whose subscription lacks the portfolio endpoint, and also how other things answer. It becomes verified when a data call succeeds; if data calls fail with HTTP 401, the token is bad.",
    };
  }
  if (source === "session") {
    return { authenticated: true, source, verified: true, message: "A Bitsight API token is set for this session, and Bitsight has accepted it." };
  }
  const { state, reason } = await verifyConfigToken(call.ctx, call.signal);
  if (state === "rejected") {
    return {
      authenticated: false,
      source,
      verified: true,
      message:
        "The Bitsight API token saved in the plugin's settings was rejected by Bitsight (HTTP 401): it is invalid, expired or revoked. Ask the user to update it in the BitScoreCoWork plugin's settings and restart the session. Do not ask them to paste a token into the chat.",
    };
  }
  if (state === "unverified") {
    return {
      authenticated: false,
      source,
      verified: false,
      message: `A Bitsight API token is saved in the plugin's settings but could not be verified: ${reason}. Try again shortly. Do not ask the user to paste a token.`,
    };
  }
  if (state === "ok_probe_forbidden") {
    return {
      authenticated: true,
      source,
      verified: false,
      message:
        "Using the Bitsight API token from the plugin's settings. Its validity is UNCONFIRMED: the check was answered with HTTP 403, which is how Bitsight answers a valid token whose subscription does not include the portfolio endpoint, and also how other things answer. It becomes verified when a data call succeeds. Do not ask the user to paste a token.",
    };
  }
  return {
    authenticated: true,
    source,
    verified: true,
    message: "Using the Bitsight API token from the plugin's settings, verified with Bitsight. It did not pass through the conversation.",
  };
}

module.exports = [
  {
    name: "bitsight_auth_status",
    title: "Token status",
    annotations: { readOnlyHint: true },
    ledger: false,
    description:
      "Whether a working Bitsight API token is available and its `source` (plugin_config, session, none). Never returns the token.",
    inputSchema: { type: "object", properties: {} },
    handler: async (args, call) => {
      // The answer describes the token that is active when it is GIVEN. Verifying a
      // settings token takes a request; if the token is changed or cleared while that is
      // in flight, the status is worked out again for the token active now.
      const { auth } = call.ctx;
      for (let attempt = 0; ; attempt++) {
        const generation = auth.generation();
        const answer = await statusOf(call);
        if (auth.generation() === generation || attempt >= 2) return answer;
      }
    },
  },
  {
    name: "bitsight_set_token",
    title: "Set session token",
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    ledger: false,
    description:
      "Fallback when no token is saved in the plugin's settings: verify a pasted Bitsight API token and hold it in memory for this session only.",
    inputSchema: {
      type: "object",
      properties: { token: { type: "string", _maxLen: 512 } },
      required: ["token"],
    },
    handler: async ({ token }, call) => {
      const { auth, http } = call.ctx;
      // Checked before anything is sent or stored. The message never repeats the value.
      if (!auth.acceptable(token)) {
        throw new ValidationError(
          "token is not a Bitsight API token: one is 40 hexadecimal characters (this server accepts 32 to 128, digits and a-f only). Nothing was sent or stored. Ask the user to copy the token again from Bitsight."
        );
      }
      let status;
      let verdict;
      try {
        ({ status, verdict } = await http.probeToken(token, { signal: call.signal }));
      } catch (err) {
        if (err?.code === "CANCELLED") throw err;
        throw new Error(
          `Could not verify the token because Bitsight could not be reached (${err?.reason || "network error"}). The token was NOT stored — ask the user to retry.`
        );
      }
      // Only a 401 means the token itself is bad. A 403 on the probe endpoint
      // means the token is valid but this subscription doesn't include the
      // portfolio endpoint — that token can still be used for everything it
      // IS entitled to, so store it rather than sending the user away.
      if (verdict === "rejected") {
        throw new Error(
          "That Bitsight API token was rejected as invalid or expired (HTTP 401) and was NOT stored. Ask the user to re-check the token and paste it again."
        );
      }

      // 403 is the one non-OK status that still means "this credential works".
      //
      // Storing on anything that is not a 401 would be too generous: a mistyped token
      // that happens to elicit a 500, or an HTML error page from a captive portal, would
      // be kept and reported as a warning, and every later data call would fail for a
      // reason the status line had implied was fine. Anything outside {2xx, 403} is a
      // verification failure and stores nothing.
      //
      // And a 2xx or a 403 counts only when its body is Bitsight's own: the portfolio page
      // for a 2xx, Bitsight's JSON error for a 403. On a network where something else
      // answers every request (a captive portal, a filtering proxy), any 32-hex string used
      // to be "verified" and stored.
      const ok = verdict === "ok";
      if (!ok && verdict !== "forbidden") {
        const foreign = (status >= 200 && status < 300) || status === 403;
        throw new Error(
          foreign
            ? `Could not verify that token: the check returned HTTP ${status}, but the answer did not come from Bitsight (a proxy, a firewall or a sign-in page may be answering instead). It was NOT stored. Ask the user to check the network, then retry.`
            : `Could not verify that token: the check returned HTTP ${status}. It was NOT stored. If Bitsight is having an incident, retry shortly; otherwise re-check the token.`
        );
      }

      auth.setSession(token, { confirmed: ok });
      if (!ok) {
        return {
          status: "stored_with_warning",
          message:
            "Token stored in memory for this session, but its validity is UNCONFIRMED. The check was answered with HTTP 403 and a JSON error: that is how Bitsight answers a valid token whose subscription does not include the portfolio endpoint, but it is not proof. The token counts as verified once a data call succeeds; if data calls fail with HTTP 401 it is bad. bitsight_auth_status shows which.",
        };
      }
      return {
        status: "ok",
        message:
          "Bitsight API token accepted and stored in memory for this session only. It will be required again the next time the plugin starts. Do not repeat the token in your reply.",
      };
    },
  },
  {
    name: "bitsight_clear_token",
    title: "Clear session token",
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    ledger: false,
    description:
      "Forget the session token. A token in the plugin's settings stays active (`config_token_active`).",
    inputSchema: { type: "object", properties: {} },
    handler: async (_args, call) => {
      const { auth } = call.ctx;
      const had = auth.clearSession();
      const config = auth.hasConfigToken();
      return {
        status: had ? "cleared" : "nothing_to_clear",
        config_token_active: config,
        source: auth.source(),
        message: `${had ? "The session token was cleared from memory." : "There was no session token to clear."} ${
          config
            ? "A token saved in the plugin's settings REMAINS ACTIVE, so Bitsight calls will still work, under that token. To stop using it, the user must remove it in the plugin's settings."
            : "No Bitsight token is now available."
        }`,
      };
    },
  },
];

module.exports.verifyConfigToken = verifyConfigToken;
