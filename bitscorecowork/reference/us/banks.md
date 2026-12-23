# US banking organisations: the Computer-Security Incident Notification Rule

US banking organisations (OCC, Federal Reserve, FDIC) and their bank service providers.

Read [`index.md`](index.md) first: its reading rules (a drafting aid, not legal advice; a determination is a
clock event; scope is the entity's call) apply to this file.

## Incident notification

- **Clock.** The primary federal regulator must receive notice "as soon as possible and no later than
  36 hours after the banking organization determines that a notification incident has occurred".
  Identical text in 12 CFR 53.3 (OCC), 225.302 (Federal Reserve) and 304.23 (FDIC).
- **Notification incident.** A computer-security incident that has materially disrupted or degraded —
  or is reasonably likely to — the ability to carry out banking operations, a business line whose failure
  would result in material loss, or operations whose failure would threaten US financial stability.
- **Service-provider limb** (53.4 · 225.303 · 304.24). A bank service provider notifies at least one
  bank-designated point of contact at each affected bank "as soon as possible" when it determines an
  incident "has materially disrupted or degraded, or is reasonably likely to materially disrupt or
  degrade, covered services" **for four or more hours**. That notice is what starts the bank's own
  analysis.
- **Source.** https://www.ecfr.gov/current/title-12/chapter-I/part-53 (and parts 225, 304) · **Primary**

## Mapping evidence: Interagency Guidance on Third-Party Relationships

Portfolio monitoring and pre-contract posture checks speak to **ongoing monitoring** and **due diligence**
across the third-party relationship life cycle. Map at guidance level; the guidance is principles-based
and "commensurate with the bank's risk profile and complexity".

The guidance is OCC, Federal Reserve and FDIC, 6 June 2023: [OCC Bulletin 2023-17](https://www.occ.gov/news-issuances/bulletins/2023/bulletin-2023-17.html).

**A replacement is proposed, not in force.** On 15 September 2026 the OCC, the Federal Reserve, the
FDIC and the NCUA proposed new third-party guidance that would rescind the 2023 text
([Federal Register](https://www.federalregister.gov/documents/full_text/text/2026/09/15/2026-18859.txt)).
Comments, extended on 18 November 2026, closed on 16 December 2026. No final version had been found on
23 December 2026, so map against the 2023 guidance and say that a change is pending.

---

© 2026 BitScore Cybertech LLP. "Bitsight" is a registered trademark of Bitsight Technologies, Inc.;
this plugin is an independent integration and is not published by Bitsight. Regulatory references are
indicative, are not legal advice, and must be confirmed against the current published text by the
user's compliance and legal team.

<!-- provenance
mirrors: bitscore.in lib/incident-clocks-us-eu.ts, lib/tools/global-regulation-finder.ts
verified: 2026-12-23
next-review: 2027-03-23
-->
