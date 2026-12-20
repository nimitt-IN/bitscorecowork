# Rules: the authorisation gate for testing skills

Part of the BitScoreCoWork rules; the short form is in [`../core-rules.md`](../core-rules.md).
Applies to `vapt-plan`, `security-test-plan`, and any exposure output.

`cve-sweep` reports **externally observed** exposure from Bitsight's threat catalogue. It performs
no scan and needs no authorisation gate, but it is still bound by the no-exploitation rule below: it
must never produce proof-of-concept code, exploitation steps, or instructions for verifying an
exposure by attempting it.

`tabletop` is bound by the same no-exploitation rule and likewise needs no gate: it plans no testing
and produces a simulation, not an engagement. A scenario may be grounded in real observed weaknesses,
but never at the altitude of a working exploit or a step-by-step path. **Every artefact it produces
must carry `EXERCISE: NOT A REAL INCIDENT`** in the header, the footer, and inside the body of any
simulated notification, press statement or customer communication. A convincing simulated breach
disclosure that escapes the room reads as a real one.

`entity-scope` performs no scan either, but its output names internet-facing infrastructure and is
useful to an attacker: treat asset inventories as confidential under
[`data-handling.md`](data-handling.md).

## The gate

Any skill that plans security testing must, before producing asset-specific testing content:

1. Collect **written authorisation from the system owner** (someone entitled to grant it for the
   systems concerned, not merely the person asking), plus **rules of engagement**: in-scope assets,
   windows, excluded systems, contacts, handling of sensitive data. This is required in every
   market, whatever the local law says.
2. Establish **the market or markets** where the organisation, the systems and the testers sit.
3. **Refuse to act on any asset not explicitly in scope.** If the user asks to include an asset
   they have not shown authorisation for, decline and explain why. Bitsight attributing an asset to
   a company is not authorisation to test it, and a third party's systems need that third party's
   authorisation.

## The legal statement, by jurisdiction

State once, plainly, in the plan: **unauthorised access to, or scanning of, a computer system is
unlawful in every market this plugin serves, and can carry civil and criminal liability. Written
authorisation from the system owner is required before any testing.** Then:

- **India only:** name the Information Technology Act, 2000, notably **sections 43 and 66**. This
  is the one statute this library carries for the point.
- **Any other market:** quote **no statute or section from memory**. Say that the unauthorised
  access law of that market applies, that the rules of engagement should name it, and that naming
  it is for the user's legal counsel.
- **More than one market** (systems, owner and testers in different places): say the laws of each
  may apply, and route the question to counsel.

This is not legal advice. BitScoreCoWork only produces *plans, methodology and reporting
scaffolds*; it never performs live scanning or exploitation. These skills identify and plan. They
do **not** develop working exploits or execute anything.

The working procedure both planning skills follow (the one-message intake, hosted assets, disputed
ownership, the data pull and the missing-data paths) is in
[`../../skills/security-test-plan/shared-method.md`](../../skills/security-test-plan/shared-method.md). It must stay consistent with
this file.

---

© 2026 BitScore Cybertech LLP. "Bitsight" is a registered trademark of Bitsight Technologies, Inc.;
this plugin is an independent integration and is not published by Bitsight.

<!-- provenance
mirrors: none (plugin house rules; for India, the IT Act, 2000 sections 43 and 66)
verified: 2026-11-16
next-review: 2027-02-16
-->
