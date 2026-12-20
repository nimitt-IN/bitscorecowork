# Examiner crosswalk: Bitsight findings to the clause a supervisor would cite

**Purpose.** Take a company's open Bitsight findings and say, for the instrument that binds that
entity, which clause each kind of externally observable weakness could be cited under by a
supervisor, inspector or auditor. Every clause in the regime files was read in the issuing body's own text on
**20 December 2026**. Where the text does not name a control, this file says so, and does not
stretch.

Read this index, then only the one regime file that binds the entity. Regimes mapped in 1.0:

| Regime | Instrument | File |
| --- | --- | --- |
| India, banks | RBI (Commercial Banks) Directions, 2026, RBI/DoS/2026-27/410, and four siblings sharing its text | [`examiner/rbi.md`](examiner/rbi.md) |
| India, securities market | SEBI CSCRF, SEBI/HO/ITD-1/ITD_CSC_EXT/P/CIR/2024/113, as amended | [`examiner/sebi-cscrf.md`](examiner/sebi-cscrf.md) |
| EU, financial entities | DORA, Regulation (EU) 2022/2554, and RTS (EU) 2024/1774 | [`examiner/dora.md`](examiner/dora.md) |
| US, New York | NYDFS 23 NYCRR Part 500, Second Amendment (1 November 2023) | [`examiner/nydfs.md`](examiner/nydfs.md) |

**Not yet mapped (say so, do not improvise):** RBI Urban Co-operative Banks (437) and NBFCs (461)
at paragraph level, RBI payment system operators (475), RBI outsourcing Directions 2025, IRDAI,
PFRDA, IFSCA, CERT-In, DPDP, NIS2, GDPR, SEC, HIPAA, FTC, GLBA, UK, Australia, New Zealand,
Singapore, UAE, Canada, and every other market. For those, use the chapter-level and thematic
mapping tables that live with each regulator ([`india/rbi.md`](india/rbi.md) for the RBI Directions,
[`india/ifsca-mapping.md`](india/ifsca-mapping.md), [`us/nydfs.md`](us/nydfs.md) and
[`us/sec.md`](us/sec.md), [`eu/nis2.md`](eu/nis2.md) and [`eu/dora.md`](eu/dora.md); the regional
`index.md` names the file) and the framework themes in [`framework-map.md`](framework-map.md), and
state that no clause-level crosswalk exists yet. The six markets under `markets/` have no mapping
table at all.

## Rules for any skill using this file

1. **Evidence, not a finding of non-compliance.** A Bitsight finding is an outside-in observation.
   It is relevant evidence about a control. It is never a determination that a clause is breached.
2. **Never write "you are in breach of clause X".** Write "an examiner could cite this under
   clause X" or "this is the clause an inspection would test this against".
3. **Applicability first.** Establish which instrument binds the entity (and which chapter, level
   or category) before citing anything. Ask the user; never decide it for them. If the instrument
   is not one of the four above, say the crosswalk does not cover it.
4. **Informational vectors are not mapped as rated weaknesses.** DNSSEC and Web Application
   Headers (beta), Domain Squatting, Exposed Credentials and Other Disclosures do not move the
   rating. Where a clause speaks to them the regime file lists it under "Context only", and must be presented
   as context, never ranked with rated findings.
5. **Strength labels are part of the citation.** "Direct" means the clause names the control the
   finding is about. "Indicative" means the finding suggests weakness in a broader obligation.
   Always print the label. Where a regime file says "no specific clause", say that.
6. **Say what cannot be seen.** Policies, approvals, test records, MFA, logging, backups and
   reporting are internal. A clean external surface proves none of them.
7. **BitScore's reading, not legal advice.** The mapping is BitScore's reading of the published
   texts. Paragraph numbers must be confirmed against the source by the entity's compliance
   function before they go into a supervisory response.
8. **Use the canonical vector names** from [`rules/risk-vectors.md`](rules/risk-vectors.md).
   "Critical Vulnerability Management" is the only name for that vector.

### How to present

Group findings; do not list them one by one. One row per finding group:

| Finding group | Open findings | Worst severity | Clause an examiner could cite | Strength | Evidence that closes it |
| --- | --- | --- | --- | --- | --- |
| Critical Vulnerability Management | 14 | severe | RBI 410, paras 58, 99, 153 | direct | Patch records with dates; emergency patch log; re-scan showing closure |
| DMARC | 3 domains | material | RBI 410, para 120 | direct | DMARC records at enforcement for every sending domain; aggregate reports |

Under the table, always add: the instrument and reference, the date this crosswalk was verified,
the sentence "External findings are evidence for discussion, not a finding of non-compliance", and
a short list of what the instrument requires that outside-in data cannot show.

Vector groups used in the regime files: **Compromised Systems** = Botnet Infections, Malware Servers,
Potentially Exploited, Spam Propagation, Unsolicited Communications. **Software currency** =
Server Software, Desktop Software, Mobile Software, Insecure Systems.

---

## Method and limits

- Each instrument was fetched from the issuing body on 20 December 2026 and the text extracted and
  read in full for the provisions cited (RBI: all seven Directions; SEBI: the 205-page framework
  plus two amending circulars; EUR-Lex: both regulations; NYDFS: the Department's Second Amendment
  text). Nothing here was mapped from memory.
- Quoted phrases are short extracts used only where the wording makes the mapping valid.
- SEBI page numbers are the framework's own printed page numbers. SEBI guideline item numbers were
  read from extracted table text; confirm the item letter and the applicability column on the page
  cited before relying on it.
- The RBI paragraph conversion table covers only the paragraphs cited in `examiner/rbi.md`.
- The RBI file complements the chapter-level RBI table in [`india/rbi.md`](india/rbi.md). Paragraph
  references still need the entity's own confirmation (rule 7).
- This index and the four regime files each carry their own provenance block, all verified on the
  same day; `scripts/check-provenance.mjs` reads every file under `reference/`.

© 2026 BitScore Cybertech LLP. "Bitsight" is a registered trademark of Bitsight Technologies, Inc.;
this plugin is an independent integration and is not published by Bitsight. Regulatory names and
texts belong to their issuing bodies; references here are indicative only and not legal advice.

<!-- provenance
mirrors: the issuing regulators' own texts (RBI, SEBI, EUR-Lex, NYDFS) — not a bitscore.in registry
verified: 2026-12-20
next-review: 2027-03-20
-->
