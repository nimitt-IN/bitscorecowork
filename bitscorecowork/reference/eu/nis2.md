# NIS2: Directive (EU) 2022/2555

EU essential and important entities. **Displaced by DORA for financial entities**: a bank reads [`dora.md`](dora.md), not this file.

Read [`index.md`](index.md) first: its reading rules (a drafting aid, not legal advice; a determination is a
clock event; scope is the entity's call) apply to this file.

## Incident reporting: Article 23

- **Significant incident (23(3)).** One that has caused or is capable of causing severe operational
  disruption or financial loss to the entity, or considerable material or non-material damage to others.
- **Stages (23(4)).**
  - **(a)** early warning **within 24 hours** of becoming aware — saying whether it is suspected to be
    unlawful or malicious, or could have a cross-border impact;
  - **(b)** incident notification **within 72 hours** of becoming aware — an initial assessment of
    severity and impact, and indicators of compromise where available;
  - **(c)** an intermediate report on request;
  - **(d)** a final report **within one month of the 72-hour notification** — detailed description,
    root cause or threat type, mitigation, cross-border impact;
  - **(e)** if still ongoing at that point, a progress report, and the final report within a month of
    handling the incident.
- **Trust service providers** notify within 24 hours in place of (b).
- **Recipients of services** are notified "where appropriate" of significant incidents likely to affect
  them (23(1)).
- **It is a directive.** The authority, the channel and any national additions come from the Member
  State's transposing law. Ask which Member State.
- **Displaced for financial entities.** Article 4 and Recital 28: DORA is the sector-specific act for
  financial entities, and its major-incident reporting applies **instead of** Article 23.
- **Source.** https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32022L2555 · **Primary**

## Scope detail

**NIS2 sectors.** Annex I (high criticality): energy · transport · banking · financial market
infrastructures · health · drinking water · waste water · digital infrastructure · ICT service management
(business-to-business) · public administration · space. Annex II (other critical): postal and courier ·
waste management · chemicals · food · manufacturing · digital providers · research.

**Essential or important (Art. 3).** An **Annex I** entity **above** the medium-sized ceilings is
**essential** (3(1)(a)), as are qualified trust service providers, TLD registries and DNS providers
regardless of size (3(1)(b)), medium-sized providers of public electronic communications networks or
services (3(1)(c)), central government public administration (3(1)(d)), entities identified as critical
under Directive (EU) 2022/2557 (3(1)(f)), and entities a Member State identifies (3(1)(e) and (g)).
Every other in-scope entity is **important** (3(2)). Member States keep the list; ask the user which one they are on.

**Size (Recommendation 2003/361/EC, Annex Art. 2).** Medium: fewer than 250 staff, and turnover up to
€50m and/or balance sheet up to €43m. Small: fewer than 50 staff, and turnover and/or balance sheet up to
€10m. Counted with partner and linked enterprises. NIS2 disapplies Art. 3(4) of that Annex.

## Mapping evidence: Article 21(2) risk-management measures

Article 21(2) lists ten measures, (a) to (j). Bitsight evidences the external surface of some of them:

| Risk vector | NIS2 Art. 21(2) measure it speaks to |
| --- | --- |
| Critical Vulnerability Management | (e) security in acquisition, development and maintenance, **including vulnerability handling** |
| Server Software · Desktop / Mobile Software · Insecure Systems | (e) maintenance; (g) basic cyber hygiene |
| Web Application Security | (e) acquisition, development and maintenance |
| TLS/SSL Certificates · TLS/SSL Configurations | (h) cryptography and, where appropriate, encryption |
| Open Ports | (i) access control policies and asset management |
| DNSSEC (beta; does not affect the rating) | (g) basic cyber hygiene |
| SPF · DKIM · DMARC | (g) basic cyber hygiene, against spoofed mail and phishing |
| Exposed Credentials (informational; does not affect the rating) | (i) access control; (j) multi-factor authentication |
| File Sharing | (g) basic cyber hygiene and training |
| Botnet Infections · Malware Servers · Spam Propagation · Unsolicited Communications · Potentially Exploited | (b) incident handling |
| Domain Squatting (Bitsight module; does not affect the rating) | (a) risk analysis |
| Security Incidents (public disclosure) | (b) incident handling |
| **Portfolio monitoring of suppliers** | **(d) supply chain security**, including the security of relationships with each direct supplier and service provider |

Measures (c) business continuity and (f) effectiveness assessment are **not evidenced** by external data;
say so.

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
