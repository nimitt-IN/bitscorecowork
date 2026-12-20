# India: one incident, many clocks

The order in which to work several Indian clocks on one incident, and what Bitsight can and cannot contribute to a notification.

Part of the India library: [`index.md`](index.md) routes between the files, and the reading rules there
(a drafting aid, not legal advice; applicability is the entity's determination) apply to this file.

The real difficulty is rarely a single instrument — it is that several run at once, from different
trigger events, to different recipients, in different formats. Work it in this order:

1. **Fix the trigger time and write it down — both of them.** The moment of *noticing*, in IST, with
   the source (alert, vendor call, researcher email, regulator enquiry), **and** the moment of
   *detection* where they differ. Most clocks here run from noticing; the RBI's and IFSCA's run from
   detection. Record it before anything else — it is the first thing every regulator asks and the
   hardest thing to reconstruct afterwards.
2. **Establish where the entity is licensed, before asking what it does.** A GIFT City entity files
   with **IFSCA** and not with the RBI, SEBI or IRDAI, however mainland its business looks. If the
   answer is IFSCA, go to step 3b and skip 3a entirely; if it is not, go to 3a. Asking this second,
   after "what kind of entity is it", is how a GIFT City banking unit ends up with a DAKSH draft.
3. **a — Add the mainland sectoral filing.** For an RBI-regulated entity this means **identifying
   which of the seven 2026 Directions binds it** — commercial bank 410, SFB 419, Payments Bank 428,
   UCB 437, AIFI 456, NBFC 461, CIC 470 — all six hours from detection, all on DAKSH. For an NBFC,
   also establish the **chapter**, since Base Layer below ₹500 crore carries no DAKSH clause.
   Otherwise: SEBI CSCRF (SEBI-regulated entities), IRDAI (insurers and intermediaries). Ask which;
   never rule.

   **b — Or add the IFSCA filing, which replaces it.** Ask **whether the RE is an MII** before
   anything else, because the two IFSC regimes have different triggers. A non-MII RE: six hours from
   **detection** to `cyber-incidents@ifsca.gov.in`, then 3 days, 7 days and 30 days. An IFSC exchange,
   clearing corporation or depository: six hours from noticing, detecting **or being brought to
   notice**, to **IFSCA and CERT-In**, plus NCIIPC for a Protected System — then the same 3/7/30 tail
   and a quarterly report within 15 days of each quarter end. Test the exemptions on the **current**
   two-tier text: para 21 (branch · group-only GIC · under ten employees) or para 23 (foreign
   university · newly incorporated standalone RE · Credit Rating Agency), never the pre-2026 list of
   four. An exempt RE owes IFSCA nothing on this incident but still owes CERT-In, still certifies
   within 90 days of the financial-year end, and — if it is in para 21 — owes an annual cyber security
   audit report as well.
4. **Add the personal-data track if personal data is in scope.** DPDP runs on its own clocks, to
   different recipients, and it reaches individuals — which no other instrument here does.
5. **Add the market-disclosure track if the entity is listed.** SEBI LODR Reg. 30, on materiality,
   decided by the authorised KMP.
6. **Add NCIIPC if a declared protected system is affected.**
7. **Check the third-party direction.** If the incident originated at a service provider, the
   contract's notification SLA and, for regulated entities, the applicable outsourcing instrument are
   both live. If the entity *is* the service provider, its customers' clocks are now running on the
   notice it gives them.

**Care point:** the six-hour clocks are short enough that drafting cannot start when the facts are
complete — they never are at hour four. Draft on what is known, mark every unknown explicitly as
*under investigation*, and file the update. A late filing is a compliance failure; an early filing
with stated unknowns is normal practice.

---

## What Bitsight can and cannot contribute to a notification

**Be honest about this in every output.** Bitsight is a small part of an incident notification.

**It can:**
- confirm whether an affected host or domain sits in the entity's **externally observed footprint**,
  which is useful when attribution of the asset is itself in question — see
  [`../attribution-patterns.md`](../attribution-patterns.md);
- show whether **findings or alerts on that vector or asset preceded the incident**, which matters for
  the root-cause narrative regulators ask for;
- establish, for a **third-party** incident, what the vendor's externally observed posture and trend
  looked like before it — evidence about the diligence performed, not about the breach.

**It cannot:**
- tell you an incident occurred, when it started, what was accessed, or how many records are affected
  — every fact a notification actually turns on comes from the entity's own logs, forensics and
  investigation;
- tell you whether an incident is reportable, or whether an instrument applies;
- substitute for the internal timeline. Bitsight observes externally and on its own refresh cadence,
  which is not incident-response tempo.

---

© 2026 BitScore Cybertech LLP. "Bitsight" is a registered trademark of Bitsight Technologies, Inc.;
this plugin is an independent integration and is not published by Bitsight. Regulatory references are
indicative, are not legal advice, and must be confirmed against the current published text by the
user's compliance and legal team.

<!-- provenance
mirrors: bitscore.in lib/incident-clocks.ts
verified: 2026-11-16
next-review: 2027-02-16
-->
