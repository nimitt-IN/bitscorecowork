# NYDFS: 23 NYCRR Part 500

Entities licensed or regulated by the New York Department of Financial Services.

Read [`index.md`](index.md) first: its reading rules (a drafting aid, not legal advice; a determination is a
clock event; scope is the entity's call) apply to this file.

## Incident notification

- **500.17(a)(1).** Notify the Superintendent "as promptly as possible but in no event later than 72
  hours after determining that a cybersecurity incident has occurred at the covered entity, its
  affiliates, or a third-party service provider", electronically in the form on the DFS website.
- **500.17(a)(2).** A continuing duty to update with material changes or new information.
- **Definition (500.1).** A *cybersecurity incident* is a cybersecurity event at the entity, an
  affiliate or a third-party service provider that requires notice to a government or supervisory
  body, has a reasonable likelihood of materially harming a material part of normal operations, **or
  results in the deployment of ransomware within a material part of its information systems**.
- **500.17(c).** After an extortion payment: notice **within 24 hours** of paying, and **within 30
  days** a written description of why payment was necessary, the alternatives considered, and the
  diligence performed, including sanctions (OFAC) compliance.
- **Source.** 23 NYCRR Part 500, as amended 1 November 2023 —
  https://www.dfs.ny.gov/system/files/documents/2023/12/rf23_nycrr_part_500_amend02_20231101.pdf ·
  **Primary**

## Mapping evidence

| Evidence | Section |
| --- | --- |
| Portfolio monitoring of third-party service providers | **500.11(a)** — identification and risk assessment, minimum practices, due diligence, and **periodic assessment** based on risk and continued adequacy |
| Exposed Credentials (informational; does not affect the rating) | 500.12 — multi-factor authentication (external evidence of exposure only; enforcement is internal) |
| TLS/SSL vectors | 500.15 — encryption of nonpublic information in transit (external surface only) |

DFS's guidance of 10 September 2026 on conducting and using the **risk assessments** Part 500 requires
(500.9) is guidance, not an amendment; external posture data is an input to a risk assessment, never the
assessment.

---

© 2026 BitScore Cybertech LLP. "Bitsight" is a registered trademark of Bitsight Technologies, Inc.;
this plugin is an independent integration and is not published by Bitsight. Regulatory references are
indicative, are not legal advice, and must be confirmed against the current published text by the
user's compliance and legal team.

<!-- provenance
mirrors: bitscore.in lib/incident-clocks-us-eu.ts, lib/tools/global-regulation-finder.ts
verified: 2026-11-16
next-review: 2027-02-16
-->
