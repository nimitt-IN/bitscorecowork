# RBI: non-bank PSO cyber Master Directions, 2026 (payment system operators)

Payment aggregators, card networks, NPCI, CCIL, PPI issuers and the other authorised non-bank payment system operators: six hours from detection to the RBI, plus CERT-In.

Part of the India library: [`index.md`](index.md) routes between the files, and the reading rules there
(a drafting aid, not legal advice; applicability is the entity's determination) apply to this file.

**Confidence: Primary.** Read from the RBI's published text on 16 November 2026 (notification Id
13751).

| | |
| --- | --- |
| **Instrument** | Reserve Bank of India (Cyber Resilience and Digital Payment Security Controls for non-bank PSOs) Master Directions, 2026 |
| **Reference** | RBI/DPSS/2026-27/475 · CO.DPSS.CSD.No.S825/01-01-078/2026-2027 |
| **Issued** | 5 November 2026, Department of Payment and Settlement Systems, under section 10(2) read with section 18 of the PSS Act, 2007 |
| **In force** | On the day of issue for **large** and **medium** non-bank PSOs; **1 April 2028** for **small** ones (para 3) |
| **Source** | https://rbi.org.in/scripts/NotificationUser.aspx?Mode=0&Id=13751 |

**Who it covers** (para 4 and footnotes 1–3) — every authorised non-bank payment system operator:

| Tier | Entities | In force |
| --- | --- | --- |
| Large | CCIL, NPCI, NPCI Bharat BillPay, card payment networks, non-bank ATM networks, White Label ATM Operators, large PPI issuers, TReDS operators, Bharat Bill Payment Operating Units, payment aggregators | 5 Nov 2026 |
| Medium | Inbound cross-border Money Transfer Service Scheme operators, medium PPI issuers | 5 Nov 2026 |
| Small | Small PPI issuers, Instant Money Transfer Operators | **1 Apr 2028** |

**The clock.** Para 22(d): incidents — *"cyber-attacks, outage of critical system / infrastructure,
internal fraud, settlement delay, etc."* — are reported to the RBI *"in the Incident Reporting Format
(Annex 1) within 6 hours of detection"*, and *"any cyber security incident shall also be reported to
CERT-In"*. The trigger is **wider than cyber**: an outage or a settlement delay is reportable. The text
names a format, not a portal — **do not route it to DAKSH by analogy with the bank Directions**; say
the channel is the RBI's to specify.

**What it is.** A consolidation of the 2024 PSO cyber Master Directions, not a new regime, which also
folds in system audit (Section V) and cyber controls for third-party ATM switch application service
providers (Section VI). It repeals six older circulars, among them the 2019 ATM-switch ASP controls and
the 2009–2020 system-audit instructions.

**Care points.**

1. **The bank Directions do not reach a PSO, and this does not reach a bank.** A payment aggregator that
   is not a bank files under 475; the 31 July 2026 family in [`rbi.md`](rbi.md) binds banks, NBFCs, AIFIs and CICs.
2. **Para 5 pushes the Directions down the chain** — payment gateways, vendors and ATM switch ASPs
   "subject to mutual agreement", under a Board-approved policy. Vendor evidence goes against para 5.
3. **The 2025 outsourcing family does not cover PSOs** either; their outsourcing framework is separate
   and is not in this library.

---

© 2026 BitScore Cybertech LLP. "Bitsight" is a registered trademark of Bitsight Technologies, Inc.;
this plugin is an independent integration and is not published by Bitsight. Regulatory references are
indicative, are not legal advice, and must be confirmed against the current published text by the
user's compliance and legal team.

<!-- provenance
mirrors: bitscore.in lib/incident-clocks.ts, lib/regulations.ts
verified: 2026-11-16
next-review: 2027-02-16
partial-reread: 2026-12-23, para 3 (commencement) and para 22(d) (six hours) at rbi.org.in; reference against the register
-->
