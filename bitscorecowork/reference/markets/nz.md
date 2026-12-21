# New Zealand: instruments and incident clocks

> **Generated from bitscore.in's register. Do not edit by hand: re-run `node scripts/sync-register.mjs`.**
> Generated: 2026-12-21 (UTC). Each row carries the date bitscore.in last verified it at the issuing body's
> own text. Nothing here was re-read for the plugin, and nothing has been added to what the register
> returned.

Indicative, not legal advice, and not a determination that any instrument applies: applicability is
the entity's call, with its compliance and legal team. Where the server offers them, the live tools
(`bitscore_find_regulations`, `bitscore_incident_deadlines`) return the current register; this file
is the offline snapshot.

## Instruments that can bind

One block per instrument the register returns for this market. "Returned for" is the connector input
that produces it; "status" is the register's own word (`applies`, `check` or `pending`).

### Privacy Act 2020: notifiable privacy breaches

- **Reference:** Privacy Act 2020, ss 4, 114 and 115
- **Register id:** `nz-privacy`
- **Source:** https://www.legislation.govt.nz/act/public/2020/31/en/latest/
- **Verified by bitscore.in:** 2026-12-13
- **Returned for** `nz_business` (status: `applies`)
  - Why: Section 4 applies the Act to an overseas agency for what it does in the course of carrying on business in New Zealand, as well as to every New Zealand agency.
  - Caution: Notify the Privacy Commissioner and affected people as soon as practicable after becoming aware of a breach that has caused or is likely to cause serious harm. The Commissioner expects it within 72 hours.

### Reserve Bank of New Zealand cyber resilience requirements

- **Reference:** RBNZ Guidance on Cyber Resilience (April 2021) and cyber resilience data collection
- **Register id:** `nz-rbnz-cyber`
- **Source:** https://www.rbnz.govt.nz/regulation-and-supervision/cross-sector-oversight/improving-cyber-resilience-for-regular-entities
- **Verified by bitscore.in:** 2026-12-14
- **Returned for** `nz_rbnz` (status: `applies`)
  - Why: The Reserve Bank’s guidance sets its cyber resilience expectations for registered banks, non-bank deposit takers and licensed insurers, and since 8 April 2024 they must report cyber resilience information to it.
  - Caution: Report a material cyber incident as soon as practicable, and within 72 hours, on the Reserve Bank’s template; its FAQs count the 72 hours from establishing materiality. Other cyber incidents and a capability self-assessment are reported periodically: check the Reserve Bank’s page for the current schedule.

## Incident clocks

"Runs from" is the register's trigger word. A clock marked not in force must not be put in a matrix
as though it were running.

| Instrument | Requirement | Window | Runs from | Goes to | Citation | Returned for | Verified |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Privacy Act 2020, sections 114 and 115 | Notify a privacy breach that has caused, or is likely to cause, serious harm | As soon as practicable | awareness | Privacy Commissioner and affected people | [Privacy Act 2020, ss 114 and 115](https://www.legislation.govt.nz/act/public/2020/31/en/latest/) | `nz_privacy` | 2026-12-13 |
| RBNZ material cyber incident notification | Notify a material cyber incident on the Reserve Bank’s template | 72 hours | materiality | Reserve Bank of New Zealand | [RBNZ Material Cyber Incident Notification FAQs, November 2024](https://www.rbnz.govt.nz/-/media/project/sites/rbnz/files/regulation-and-supervision/cyber-resilience-data-collection-templates/material-cyber-incident-notification-faqs.pdf) | `nz_rbnz` | 2026-12-14 |

**Notes the register attaches to these clocks**

- Privacy Act 2020, sections 114 and 115, notify a privacy breach that has caused, or is likely to cause, serious harm (As soon as practicable): The Privacy Commissioner expects notification within 72 hours of becoming aware.
- RBNZ material cyber incident notification, notify a material cyber incident on the reserve bank’s template (72 hours): As soon as practicable, and within 72 hours. The FAQs count the 72 hours from when materiality is established, and the template may be sent in parts as facts emerge. An entity also regulated by the FMA may have to notify it as well.

## Gaps

What the register itself reports as unsettled, pending or absent for this market.

- The register states no fixed period: Privacy Act 2020, sections 114 and 115, "As soon as practicable". The Privacy Commissioner expects notification within 72 hours of becoming aware.
- The incident-clock endpoint takes no input for `nz_business`: any reporting duty under the instruments those inputs return is in the cautions above, not in the clocks table.

---

<!-- provenance
mirrors: bitscore.in connector (generated)
verified: 2026-12-13
next-review: 2027-03-27
-->
