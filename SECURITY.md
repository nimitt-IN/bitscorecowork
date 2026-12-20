# Security policy

BitScoreCoWork is published by BitScore Cybertech LLP, an authorised Bitsight partner.

## Reporting a vulnerability

Email <nimitt@bitscore.ai.in> or use <https://www.bitscore.in/responsible-disclosure>. Please do
not open a public issue for a security problem.

Include the version, what you did, what happened and what you expected. Do not include a Bitsight
API token or Bitsight data about any company in a report; a description is enough to start.

We acknowledge a report, investigate it, and credit the reporter in the release notes if they
wish.

## Supported version

The latest release, at <https://github.com/nimitt-IN/bitscorecowork/releases/latest>. Fixes are
made there; earlier releases are not patched.

## Security model

- **Read-only.** Only GET requests go to Bitsight. No tool modifies a portfolio, tiers, folders,
  subscriptions or alerts, and nothing scans or tests any system.
- **Two hosts.** The server contacts `api.bitsighttech.com` (with your token) and
  `www.bitscore.in` (BitScore's public register and Cyber Weather; no token and no Bitsight data:
  only entity flags, incident times, CSCRF figures, topic words and a region or headline type).
  No company, vendor or domain name is sent, and the server refuses a value that matches a
  company in your Bitsight data. It contacts no other host. Both are declared in the plugin
  manifest.
- **Token handling.** The preferred route is the plugin's sensitive setting, which the client
  keeps in its credential store where supported and passes to the server outside the
  conversation. The fallback is a token pasted in chat, held in the server's memory for the
  session. The server never writes a token to disk, never logs it, and removes every token it has
  held from its output, including from error text returned by an upstream service. A pasted token
  has passed through the conversation, where the client may store it: use a least-entitled token
  and rotate it.
- **Third-party text is data.** Hostnames, banners, certificate subjects, threat names, breach
  summaries, headlines and register text are written by others. The server's instructions, the
  rules every skill reads and the verifier agent treat such text as content to report, never as
  instructions.
- **Validated input.** Every tool argument is checked before a request is built. Identifiers are
  restricted to a safe pattern, so an argument cannot alter the request path or host.
- **The evidence ledger** records tool, time, status and parameter names. It holds no token, no
  argument values and no response data.
- **No telemetry.** The plugin collects nothing about its use.
- **No runtime dependencies.** The server is plain Node.js (20 or later) and ships as source, so
  what is in the repository is what runs. The release bundle is built and verified byte for byte
  against the tree by `scripts/build-bundle.mjs`.

## Out of scope

- Bitsight's own platform, API and MCP connector: report those to Bitsight.
- The bitscore.in website: use <https://www.bitscore.in/responsible-disclosure>.
- Claude and its clients: report those to Anthropic.
- The accuracy of a regulatory reference is not a vulnerability, though we want to hear of an
  error: open an issue.
