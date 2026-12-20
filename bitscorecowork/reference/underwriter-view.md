# Underwriter view: what a cyber insurer can see from outside

**Purpose.** Before a cyber insurance renewal or first placement, set what is observable from
outside (Bitsight data) against the questions that cyber proposal forms and ransomware
supplementals commonly ask. The output is a readiness brief: where the user's draft answers are
corroborated, where outside-in evidence appears to contradict them, and what no outside party can
see at all.

The themes below are **commonly asked** across the public forms and broker guidance listed under
[Sources](#sources), read on 20 December 2026. They are not any one insurer's requirement, forms
differ by insurer, market, revenue band and year, and none of their text is reproduced here.

## Rules for any skill using this file

1. **A readiness brief, not underwriting advice.** Never predict a premium, a retention, a limit,
   or whether cover will be offered. Never say a rating determines insurability or price. Insurers
   weigh many things this plugin cannot see, and each uses outside-in data in its own way, if at
   all.
2. **Ask for the draft answers.** Ask the user for the proposal form or their draft answers. Never
   assume an answer, and never fill in a form for them from Bitsight data.
3. **A mismatch is "worth correcting or explaining before submission".** Use those words. A
   proposal is a representation the insurer relies on, and the forms themselves warn that
   misstatements can affect cover. Do not go further: whether an answer is a misstatement, and
   what follows from one, is for the user's broker and legal adviser. No legal advice.
4. **Outside-in evidence can be wrong or stale.** Before calling something a contradiction, check
   attribution (see [`attribution-patterns.md`](attribution-patterns.md)), the finding's last-seen
   date, and whether the asset belongs to the entity being insured. Say "appears to contradict".
5. **Absence of evidence is not corroboration.** No open remote-access port does not show that
   MFA is enforced. Mark such themes "cannot be seen", not "consistent".
6. **Informational vectors stay informational.** Exposed Credentials, Domain Squatting, DNSSEC and
   Web Application Headers do not move the rating. Use them as context for a question, never as a
   rated weakness.
7. **Use the canonical vector names** from [`rules/risk-vectors.md`](rules/risk-vectors.md), and
   its paging and severity-filter rules when pulling findings.
8. **Point to the broker.** End every brief by telling the user to take it to their broker before
   submission. Modelled or comparative figures are not insurance or actuarial advice.

## Question themes and what outside-in data can say

"Corroborate or contradict?" means: can Bitsight data support or undermine the answer the user
intends to give. **Yes** = the control's outcome is externally observable. **Partly** = one part
or a symptom is observable. **No** = internal only.

| # | Commonly asked theme | Corroborate or contradict? | Bitsight vector or data set | What a contradiction looks like | What cannot be seen |
| --- | --- | --- | --- | --- | --- |
| 1 | Email authentication: which of SPF, DKIM and DMARC are in place | Yes | SPF, DKIM, DMARC | The draft says all three are enforced; a sending domain has no DMARC record, a monitoring-only policy, or a failing SPF record | Inbound enforcement on received mail; mail-gateway settings |
| 2 | Exposed remote access: whether RDP or similar remote desktop services are reachable from the internet, and how remote access is controlled | Yes for exposure; no for the control | Open Ports (remote desktop, VNC, Telnet, SMB and similar services) | The draft says RDP is not exposed or is behind a VPN; a remote-administration port is open on an attributed asset | Whether a gateway, VPN or MFA sits in front of the service; internal RDP use |
| 3 | MFA on remote access, email and privileged accounts | No (partly, by inference only) | Open Ports and Exposed Credentials (informational) as context | No direct contradiction is possible. An exposed remote-access service plus recent credential exposure is a reason to check the MFA answer carefully | Whether MFA is enforced, for whom, and on which systems. Entirely internal |
| 4 | Patching: target timelines for critical and high vulnerabilities, and how quickly internet-facing systems are patched | Yes for internet-facing systems | Critical Vulnerability Management; finding first-seen and last-seen dates | The draft states critical patches within N days; a critical, known-exploited CVE has been observed open for longer than N | Internal systems; the patch policy itself; emergency-patch process |
| 5 | Vulnerability scanning and penetration testing frequency | Partly | Critical Vulnerability Management; Web Application Security | Frequent external scanning is claimed, yet long-standing severe findings sit on public assets | Whether scans and tests happen, their scope and reports |
| 6 | End-of-life or unsupported software: whether any is in use and how it is isolated | Yes for what is visible | Server Software, Desktop Software, Mobile Software | The draft says none; unsupported server software or operating-system versions are observed | Internal estate; segmentation of legacy systems; extended-support contracts |
| 7 | Encryption of sensitive data in transit and at rest | Partly (in transit, on public endpoints) | TLS/SSL Configurations, TLS/SSL Certificates | The draft says all data in transit is encrypted to current standards; public endpoints offer deprecated protocols or carry expired certificates | Encryption at rest; internal traffic; which endpoints carry sensitive data |
| 8 | Endpoint protection: EDR or next-generation antivirus and its coverage | Partly (outcome only) | Compromised Systems: Botnet Infections, Malware Servers, Potentially Exploited, Spam Propagation, Unsolicited Communications | The draft claims full EDR coverage; infected hosts have been observed repeatedly or recently | Which product is deployed, coverage percentage, whether it blocks or only alerts |
| 9 | Email filtering and web security | Partly (outcome only) | Spam Propagation; Compromised Systems | Strong filtering is claimed; the entity's own addresses are observed sending spam | Gateway configuration; sandboxing; attachment rules |
| 10 | Firewall and port policy: ports opened only for business need; default-deny | Partly | Open Ports | A default-deny policy is claimed; database or legacy service ports are open to the internet | Internal rules; change approval |
| 11 | Network segmentation, including of legacy systems, backups and operational technology | No | None | n/a | Entirely internal |
| 12 | Backups: frequency, offline or immutable copies, MFA on backup access, restoration testing | No | None | n/a | Entirely internal. Never infer backup quality from the rating |
| 13 | Privileged access: separate admin accounts, privileged access management, local admin rights | No | None | n/a | Entirely internal |
| 14 | Logging, SIEM and security operations monitoring | No (partly, by inference only) | Compromised Systems, as an outcome | Long-lived infections sit uneasily with a claim of round-the-clock monitoring. Treat as a question, not a contradiction | Log coverage, retention, SOC model |
| 15 | Incident response plan and how often it is tested; business continuity and disaster recovery | No | None | n/a | Entirely internal |
| 16 | Security awareness and phishing training | No | None | n/a | Entirely internal |
| 17 | Prior incidents, losses, claims or extortion demands (look-back periods vary by form; one form read uses five years) | Partly | Public Disclosures (security incidents) | The draft says none in the period; a publicly disclosed incident is recorded against the entity inside the look-back window | Undisclosed incidents; claims; circumstances known only to the entity |
| 18 | Credential exposure and password hygiene | Partly (context only) | Exposed Credentials (informational; `bitsight_get_exposed_credentials`) | Not a contradiction. Recent exposure is context for the MFA and password answers | Whether exposed passwords are still valid; whether MFA neutralises them |
| 19 | Third-party and vendor dependency: critical providers, vendor review, managed service provider access | Partly | Portfolio ratings and findings for named vendors; service-provider data only where the session's Bitsight connector exposes it | The draft describes a vendor review programme; critical vendors named on the form carry severe open findings nobody has raised | Contracts, vendor access paths, concentration, the vendor's internal controls |
| 20 | Volume and type of records held (personal, health, payment card) | No | None | n/a | Entirely internal. Do not estimate record counts |
| 21 | Governance: named security lead, written security policy, reporting to the board | No | None | n/a | Entirely internal |
| 22 | Web-facing application protection (for example a web application firewall in front of critical applications) | Partly | Web Application Security | Protection is claimed; public applications lack basic browser-side security controls | Whether a WAF exists and how it is tuned |

## How to present the brief

1. **Scope line.** The entity, the rating date, and the sentence: "This is a readiness brief, not
   underwriting advice or a premium prediction."
2. **Table A: answers outside-in evidence can test** (themes 1, 2, 4, 6, 7, 10, 17, 22, and 5, 8,
   9 as outcomes). Columns: theme, the user's draft answer, what Bitsight shows (count, worst
   severity, last seen), status (**consistent**, **appears to contradict: worth correcting or
   explaining before submission**, or **no draft answer given**).
3. **Table B: answers no outside party can test** (themes 3, 11 to 16, 20, 21). State plainly
   that these rest on the entity's own evidence, and list the evidence a broker commonly asks to
   see (policy, test record, coverage report).
4. **Fix-before-submission list.** Only items from Table A that are cheap to close before the
   form is signed: an exposed remote-access port, a missing DMARC record, an expired certificate,
   a known-exploited CVE. Give the count and the assets.
5. **Close** with the broker line from rule 8.

## What may be said about ratings and insurance

- An insurer or broker may look at outside-in data, including security ratings, alongside the
  proposal. Whether a particular insurer does, and how, is for the broker to say.
- The only comparative figures this plugin may use are Bitsight's own band-to-band breach
  multiples in [`rules/rating-scale.md`](rules/rating-scale.md) (Intermediate against
  Advanced, Basic against Intermediate, 400 or below against 700 or above), with the caveats
  stated there: they are comparative, not absolute, give no probability for one company, and are
  attributed to Bitsight. Do not use the "50% less likely" figure.
- Do not cite the Marsh McLennan correlation study, or any Bitsight statement about insurers'
  use of ratings, from this file. bitsight.com could not be read on the verification date, so
  nothing from it is carried here. If the user needs that material, link them to Bitsight and
  say it has not been verified in this reference.

## Sources

Public documents actually read on 20 December 2026. Themes were taken from them in aggregate; no
form text is reproduced, and inclusion does not mean any insurer endorses this file.

- Corvus Insurance, Ransomware Supplemental Application (copy published by Alliant):
  https://alliant.com/media/3anac2cr/corvus-ransomware-supplemental-application_-073122.pdf
- The Hartford, CyberChoice Supplemental Ransomware Application:
  https://hig-res.cloudinary.com/image/upload/cyberchoice_supplemental_ransomware_application.pdf
- AXIS Insurance, Cyber Ransomware Supplemental Application (form 1012739 0623):
  https://axiscapital.com/docs/default-source/resources/axis-1012739-0623-axis-cyber-ransomware-supplemental-application-7-20-23.pdf
- Beazley, Cyber Insurance Application (above 250m, UK and rest of world):
  https://www.beazley.com/globalassets/product-documents/application/beazley-cyber-insurance-application-above-250m-ukrow_english.pdf
- Chubb, Cyber Enterprise Risk Management Insurance Proposal Form (Singapore):
  https://chubb.com/content/dam/chubb-sites/chubb-com/sg-en/customer-service-pdfs/cyber-enterprise-risk-management-insurance-proposal-form.pdf
- Marsh McLennan Agency with Arete, "12 Security Controls Recommended by Cyber Insurers":
  https://images.news.marshmma.com/Web/Assurance/%7b340413f7-c106-4e8f-90eb-79889880d7ca%7d_MMA_Arete_12_Security_Controls_for_Insured_PROSPECT_(1).pdf
- Marsh, "Cyber resilience: 12 key controls to strengthen your security" (landing page only; the
  guide itself is gated and was not read):
  https://www.marsh.com/en/services/cyber-risk/insights/cyber-resilience-twelve-key-controls-to-strengthen-your-security.html

The dated forms run from 2021 to 2023, others are undated, and several are United States editions. Expect the user's own form
to differ; the user's form always takes precedence over this table.

© 2026 BitScore Cybertech LLP. "Bitsight" is a registered trademark of Bitsight Technologies, Inc.;
this plugin is an independent integration and is not published by Bitsight. Insurer and broker
names belong to their owners; this file is not insurance, underwriting or legal advice.

<!-- provenance
mirrors: public insurer and broker proposal-form guidance (listed under Sources) — not a bitscore.in registry
verified: 2026-12-20
next-review: 2027-03-20
-->
