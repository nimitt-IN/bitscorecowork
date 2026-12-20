# Rules: authentication and the API token

Part of the BitScoreCoWork rules. [`../core-rules.md`](../core-rules.md) carries the short form; this
file is the full procedure.

## Authentication first

No skill pulls Bitsight data until a valid API token is available. There are two ways one arrives,
in this order of preference:

- **Plugin configuration (preferred).** The plugin declares a `bitsight_api_token` setting marked
  sensitive. The client asks for it when the plugin is enabled, keeps it in its credential store,
  where supported, and
  hands it to the server without it ever entering the conversation. `bitsight_auth_status` then
  reports `source: "plugin_config"`. A scheduled or headless run relies on this route.
- **Paste-in (fallback).** Where the client does not support the setting, or the user has not set
  one, the plugin holds no token at startup. The user may paste one into the chat; it is held in
  memory for that session only, so a user relying on this route is asked again next session.

So this is the first thing every skill does, with these exceptions. The `bitscore_*` tools (Cyber
Weather and the regulation register) need no token, so `cyber-weather` gives the day's reading
first, `incident-notify` puts the clocks on the page first, the register half of `regmap` and a
generic-profile `tabletop` run without one, and each runs this flow only when Bitsight data is
wanted. `start` checks the token as its own first step.

1. **Call `bitsight_auth_status`.** If `authenticated` is `true`, proceed.
2. If `authenticated` is `false`, **say that the token is best set in the plugin's configuration**,
   which keeps it out of the chat entirely. If the user cannot or would rather not do that now, ask
   them to paste their Bitsight API token, and explain that a pasted token is held in memory for this
   session only.
3. **Call `bitsight_set_token`** with the pasted token. The server verifies it with a lightweight
   call before storing:
   - On success: proceed.
   - On rejection (invalid token): tell the user it was rejected and ask them to paste it again.
     The token is **not** stored on rejection.
4. **Never repeat the token back** in your text responses, and don't summarize or partially quote
   it. Treat the message containing it as sensitive.

If any later data call still returns an authentication error (see [`errors.md`](errors.md)) or the
"No Bitsight API token is set" message, re-run this flow: do not proceed with fabricated or partial data.

**Unattended runs:** a scheduled or headless run skips the prompt when the token is set in the
plugin's configuration. The client hands that setting to the server; the server reads no token from
any other variable or file.

**A 401 names its own fix.** If the rejected token came from the plugin setting, the message says to
update the setting, not to paste one; if it was a session token, ask for a new one.

## Never persist the API token

Hold the token only in active session memory (the `bitsight` server process); use it solely to
authenticate Bitsight calls.

- Never write it to disk, logs, memory files, config, environment dumps, or any output
  document (report, deck, `.pptx`, `.docx`, `.md`).
- Note the limit of that promise. A token the user pastes has already passed through the
  conversation, and the client may persist the transcript — so if a user asks whether the token
  is safe, say what is true: **this plugin never stores it, and the transcript is outside the
  plugin's control.** Recommend the plugin-configuration token (kept in the client's credential store,
  where supported, and never in the conversation), and a short-lived, least-entitled token; the plugin configuration also
  serves headless recurring use. Never claim the token is
  unrecoverable once pasted.
- Never paste it back into the conversation or echo it in a tool call other than `bitsight_set_token`.
  Never repeat any part of it, the last characters included (not to "identify which token").
- Never give the user commands or steps for saving it to a file. The supported way to avoid
  pasting it again is the plugin's token setting.
- A token that has been pasted into chat should be rotated: say so.
- A pasted token lives only in the server's memory and is **discarded when the session ends**, so a
  user relying on paste-in is asked again next session; a token set in the plugin's configuration is
  not asked for again. Use `bitsight_clear_token` if the user wants to forget it mid-session.

## Bitsight's own documentation

- API overview: https://help.bitsighttech.com/hc/en-us/articles/231872628-API-Documentation-Overview
- API Token Management: https://help.bitsighttech.com/hc/en-us/articles/115014888388-API-Token-Management

---

© 2026 BitScore Cybertech LLP. "Bitsight" is a registered trademark of Bitsight Technologies, Inc.;
this plugin is an independent integration and is not published by Bitsight.

<!-- provenance
mirrors: none (plugin behaviour; Bitsight KB links)
verified: 2026-11-16
next-review: 2027-02-16
-->
