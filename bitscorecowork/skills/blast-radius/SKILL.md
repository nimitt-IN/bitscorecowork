---
name: blast-radius
description: >
  What goes down with it: starts from the services you cannot do without, and shows which vendors
  and shared providers each depends on, so you can switch a provider off on an interactive map and
  see what you would lose. Use for "what if AWS goes down", "what happens to us if this vendor
  fails", "map our critical services to vendors", "blast radius of this supplier", "which outage
  would hurt us most". Not for a ranking of shared providers across the whole portfolio: use
  `concentration-risk`. Not for a vendor's breach and your reporting clocks: use `vendor-breach`.
  Not for how an attacker gets in: use `attack-paths`. Not for a buying decision: use
  `vendor-brief`.
metadata:
  version: "1.1.0"
---

# blast-radius: what goes down with it

`concentration-risk` asks which providers your vendors share. This asks the question the business
asks: if one of them stops, what do *we* lose?

## Before you start

Paths in this skill are relative to this skill's folder, the base directory shown when the skill
loads: open them with the file-reading tool. Read `../../reference/core-rules.md`. Then call
`bitsight_auth_status`; if it is not authenticated, follow
`../../reference/rules/authentication.md`. If the `bitsight_*` tools are not available but
Bitsight's own MCP connector is (a tool named like `invoke_query_api`), follow
`../../reference/rules/transport.md`.

## What you need from the user

The two to six services the organisation cannot do without, and the vendors behind each. Ask once:
"Which services would hurt most if they stopped for a day, and who runs or supports each one?" Offer
the most critical tier of the portfolio as a starting list. If the user has no answer, use the
vendors of that tier as the things that would be lost, and say the link to services is missing.

## Steps

1. **Resolve the vendors.** `bitsight_search_portfolio_company` for each one named; several matches:
   show them and ask. No list from the user: `bitsight_get_service_providers` with `list_tiers:
   true`, then `bitsight_get_portfolio` with the most critical `tier` and `fetch_all: true`. At most
   25 vendors; say how many were left out.

2. **Find the providers.** `bitsight_get_service_providers` with `tier` (or without it when there
   are no tiers), `limit: 100`, following `next_offset` up to 300 rows. Keep the ten with the
   highest `percent_dependent_company`, and any the user named (`q`).

3. **Who depends on each.** For each of those, `bitsight_get_service_providers` with
   `provider_guid`, following `next_offset`. Join to the vendors by `company_guid`, never by name.
   Keep each row's `percent_dependent` and `product_types`.

4. **Build the graph**, from provider to vendor to service:
   - provider to vendor: `seen`, with the ref of the drill-down that lists it;
   - vendor to service: `told`, in the user's words;
   - the user's own direct use of a provider: `told`; Bitsight's list covers third parties, not the
     user's own estate.

   Count what each provider takes down with the renderer's `--check`
   (`../../reference/rules/pages.md`), not by eye.

5. **Is anything wrong with them now?** For the three with the widest effect: `provider_rating` with
   its band, and `bitsight_get_breach_events` with `company_guids` and `date_gte` one year back.
   `verified: false` is an unverified claim.

6. **What to do.** For each of the top three: the question to put to the vendor ("How long could you
   run without <provider>, and when did you last test it?"), the user's own fallback, and who owns
   it. Never claim a vendor has no fallback: it cannot be seen.

7. **Verify, then deliver.** Read `../../reference/rules/evidence.md` and follow section 3 in its
   order: call `bitscore_evidence_ledger` and build the "Evidence and coverage" appendix from it,
   not from memory; write the reply in its final delivery form (the brief form if that is what will
   be sent); then check it. If an `evidence-verifier` agent is available in this session, the pass
   MUST be done by it, in the foreground: give it exactly that text, word for word and whole, the
   tool name and arguments behind each ref, and how you worked out each number you computed, never
   retyped results or a retyped ledger. After the pass, copy the text you gave it into the reply
   unchanged and make only three kinds of edit: replace each wording it corrected with its
   correction, exactly; delete what it flagged; fill the integers N and M. Do not rewrite headings,
   order, bullets or tables; no new sentence (no added opening line or summary) and no rewording of
   a sentence it did not flag; anything else changed means the whole text goes back to it once, as a
   new foreground call. Never end the turn or send an interim message while a pass is pending: do
   the pass, then answer once. Inline checking is allowed only when no such agent exists. Put any
   closing offer or question above the appendix: the appendix comes last, with only the footer line
   of `pages.md` after it, and its last line is exactly one of "Verified against tool results: yes,
   by evidence-verifier (N claims checked, M results re-pulled)", "Verified against tool results:
   yes, inline (no verifier available)" or "Verified against tool results: no: <reason>" ("no" only
   for a gap left in the delivered text, not because corrections were applied). Every reply that
   reports a tool result carries this appendix, a first-stage, partial or degraded answer included:
   if the data looks unreliable, say so in the appendix, never skip it.

## Output

```
If <provider> stops, <n> of your <m> critical services are affected.
| Provider | Vendors behind it | Services affected | Rating | Seen |
What we could not link: <services with no vendor given; vendors with no provider seen>
Ask this week: 1. ... 2. ... 3. ...
What this does not show: outside view only; a dependency is not proof of an outage, and a missing one
is not proof of independence.

Evidence and coverage
```

## The page

After the verification pass, follow `../../reference/rules/pages.md`: make the page from the
verified text, unless the user asked for chat only, and add its link and the footer line. Design
`map`: mode `fail`: providers are `entry`, vendors `step`, services `target`. `question`: "What if
this fails?"; `count_label`: "services affected". It opens on the worst case. Actions: the questions
to ask.

## Guardrails

- "Affected" means a dependency exists. Never say a service *will* stop: a vendor may have a second
  provider.
- Providers and vendors are not blamed: no word on their security beyond their rating, band and
  dated events.
- No recovery time, cost or likelihood unless the user supplied it. For money, `quantify`.
- Never send a provider or vendor name to a `bitscore_*` tool or a web search.
- Whether an outage must be reported to a regulator: `vendor-breach` or `incident-notify` give the
  clocks.

## If something is missing

- **Service providers answer 403**: say the provider layer is not in the subscription, and draw
  vendors to services only, from what the user said (mode `view`).
- **A vendor is not in the portfolio**: keep it on the map as `told`, with "not monitored in
  Bitsight".
- **A provider is not found**: "not seen for your vendors" is a gap, not independence.
