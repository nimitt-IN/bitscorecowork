"use strict";
/**
 * A tripwire between Bitsight data and bitscore.in.
 *
 * The plugin's promise is that nothing from the user's Bitsight portfolio goes to
 * bitscore.in. The bitscore_* tools take almost no free text (see lib/tools/bitscore.js), but
 * a model can put a supplier's name into whatever free text there is. So the server remembers, for this session and in memory only, the company
 * names, primary domains and GUIDs it has itself read from Bitsight, and refuses any call
 * to bitscore.in whose arguments contain one of them.
 *
 * What is remembered, and from where: ONLY the name, domain and GUID fields of company,
 * portfolio and vendor rows, by endpoint (the table in `learn`). Not threat names, not
 * leak names, not free text, and not the provider and product catalogues: those name the
 * technology behind the portfolio (Apache, Docker, Python, "Access", "Domain"), not the
 * companies in it. Measured on a portfolio of 30 companies, 20 December 2026: with the
 * catalogues in, 1,518 name forms are held and 118 ordinary dictionary words are refused
 * as search text (access, content, domain, medical, people, resource, strategy…); without
 * them, 80 forms and 5 words, each the name of a company in the portfolio. The companies that
 * DEPEND on one provider or product are company rows, and are remembered. At most 5,000 entries each;
 * cleared when the token changes; never returned by a tool, never logged, never written
 * to the ledger.
 *
 * What is matched: a GUID or a domain anywhere in an argument; a company name as whole
 * words (so "acme" does not match "acmeology"). Names are matched in three forms: as
 * Bitsight gives them, without a legal suffix ("Acme Holdings Ltd" -> "acme holdings"),
 * and, for a name of several words, by its first word when that word is distinctive.
 *
 * What is never captured, so that ordinary use cannot be broken: a form shorter than five
 * characters, and a form made up entirely of ordinary regulatory or geographic words
 * (bank, insurance, exchange, india, global…). A portfolio company literally called
 * "Insurance" does not make the word "insurance" unusable. The server adds to that list
 * every word of the bitscore_* tools' own enums and flags.
 */

const MAX_ENTRIES = 5_000;

const LEGAL_SUFFIXES = new Set([
  "inc", "incorporated", "ltd", "limited", "llc", "llp", "lp", "plc", "corp", "corporation", "co", "company", "gmbh", "ag", "sa", "sas",
  "srl", "spa", "bv", "nv", "ab", "as", "oy", "pte", "pty", "pvt", "private", "public", "holdings", "holding", "group", "the", "and", "of",
]);

/** Ordinary words of this domain. A name form made only of these is not captured. */
const TOPIC_WORDS = [
  "bank", "banks", "banking", "insurance", "insurer", "insurers", "exchange", "exchanges", "india", "indian", "global", "international",
  "national", "federal", "central", "reserve", "state", "states", "united", "kingdom", "america", "american", "europe", "european", "union",
  "asia", "pacific", "australia", "australian", "canada", "canadian", "singapore", "zealand", "emirates", "dubai", "arab", "british",
  "payment", "payments", "broker", "brokers", "cloud", "cyber", "security", "securities", "outsourcing", "digital", "finance", "financial",
  "capital", "market", "markets", "credit", "pension", "pensions", "trust", "mutual", "fund", "funds", "investment", "investments",
  "depository", "clearing", "custodian", "data", "privacy", "protection", "personal", "incident", "incidents", "reporting", "report",
  "resilience", "operational", "technology", "technologies", "information", "service", "services", "system", "systems", "network",
  "networks", "risk", "audit", "compliance", "regulation", "regulations", "regulatory", "regulator", "authority", "board", "commission",
  "ministry", "department", "government", "critical", "infrastructure", "health", "healthcare", "energy", "telecom", "transport",
  "software", "hardware", "vendor", "vendors", "supplier", "suppliers", "provider", "providers", "third", "party", "parties", "first",
  "second", "general", "standard", "standards", "framework", "guideline", "guidelines", "direction", "directions", "master", "circular",
  "notification", "rules", "rule", "deadline", "deadlines", "breach", "breaches", "ransomware", "attack", "attacks", "threat", "threats",
  "vulnerability", "vulnerabilities", "weather", "headline", "headlines", "today", "category", "entity", "entities", "listed", "small",
  "medium", "large", "other", "none", "north", "south", "east", "west", "western", "eastern", "northern", "southern", "world",
  "online", "mobile", "internet", "business", "enterprise", "enterprises", "solutions", "consulting", "partners", "associates", "industries",
  "industry", "resources", "management", "development", "research", "university", "college", "school", "hospital", "city", "county",
  // Regulators, instruments and subjects a search of the register is likely to name.
  "irdai", "pfrda", "ifsca", "meity", "nabard", "cscrf", "nydfs", "hipaa", "aadhaar", "certin",
  "access", "control", "controls", "identity", "password", "passwords", "encryption", "cryptography", "quantum", "artificial", "intelligence",
  "machine", "learning", "model", "models", "continuity", "disaster", "recovery", "backup", "penetration", "testing", "supply", "chain",
  "people", "customer", "customers", "consumer", "consumers", "employee", "employees", "children", "consent", "notice", "medical", "device",
  "devices", "domain", "domains", "content", "contact", "resource", "design", "strategy", "progress", "portal", "object", "material",
  "institute", "institution", "institutions", "modern", "automatic", "automated", "insight", "insights", "application", "applications",
  "platform", "platforms", "product", "products", "process", "processing", "processor", "processors", "fiduciary", "localisation",
  "localization", "storage", "transfer", "transfers", "cross", "border", "retention", "logging", "monitoring", "governance", "policy",
  "policies", "assessment", "assessments", "certification", "accreditation", "licence", "license", "registration", "registered",
];

const tokens = (text) => String(text).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function createSeen({ extraTopicWords = [] } = {}) {
  const topic = new Set([...TOPIC_WORDS, ...extraTopicWords.flatMap(tokens)]);
  const names = new Set(); // " acme holdings " (space-delimited token strings)
  const domains = new Set();
  const guids = new Set();
  const room = (set) => set.size < MAX_ENTRIES;

  function addForm(words) {
    if (!words.length) return;
    const text = words.join(" ");
    if (text.length < 5) return;
    if (words.every((w) => topic.has(w) || LEGAL_SUFFIXES.has(w) || /^\d+$/.test(w))) return;
    if (room(names)) names.add(` ${text} `);
  }

  function addName(value) {
    if (typeof value !== "string" || value.length > 200) return;
    const words = tokens(value);
    if (!words.length) return;
    addForm(words);
    const core = words.slice();
    while (core.length > 1 && LEGAL_SUFFIXES.has(core[core.length - 1])) core.pop();
    while (core.length > 1 && LEGAL_SUFFIXES.has(core[0])) core.shift();
    addForm(core);
    // "Acme Technologies" is called "Acme": the first word, when it is a word of its own
    // (six letters or more, not a number, not an ordinary word).
    if (core.length > 1 && core[0].length >= 6 && /[a-z]/.test(core[0])) addForm([core[0]]);
  }

  function addDomain(value) {
    if (typeof value !== "string" || value.length > 253 || !value.includes(".")) return;
    const domain = value.toLowerCase().replace(/^\.+|\.+$/g, "");
    if (!/^[a-z0-9_-]+(\.[a-z0-9_-]+)+$/.test(domain)) return;
    if (room(domains)) domains.add(domain);
    // The name part of the domain is, as often as not, the company's name.
    addForm([domain.split(".")[0]]);
  }

  function addGuid(value) {
    if (typeof value === "string" && GUID.test(value.toLowerCase()) && room(guids)) guids.add(value.toLowerCase());
  }

  const company = (c, keys) => {
    if (c === null || typeof c !== "object") return;
    for (const k of keys.name ?? []) addName(c[k]);
    for (const k of keys.domain ?? []) addDomain(c[k]);
    for (const k of keys.guid ?? []) addGuid(c[k]);
  };
  const rows = (body) => (Array.isArray(body?.results) ? body.results : []);

  /** Bitsight endpoints that return company, vendor or provider rows, and the fields that name them. */
  const SOURCES = [
    [/^\/v2\/portfolio$/, (b) => rows(b).forEach((r) => company(r, { name: ["name"], domain: ["primary_domain"], guid: ["guid"] }))],
    [/^\/v1\/companies\/[^/]+$/, (b) => company(b, { name: ["name", "shortname"], domain: ["primary_domain"], guid: ["guid"] })],
    [/^\/v2\/alerts$/, (b) => rows(b).forEach((r) => company(r, { name: ["company_name"], guid: ["company_guid"] }))],
    [/^\/v2\/threats\/[^/]+\/companies$/, (b) => rows(b).forEach((r) => company(r, { name: ["company_name"], guid: ["company_guid"] }))],
    [/^\/v1\/exposed-credentials\/affected-companies$/, (b) => rows(b).forEach((r) => company(r, { name: ["company_name"], guid: ["company_guid"] }))],
    [/\/(providers|products)\/[^/]+\/companies$/, (b) => rows(b).forEach((r) => company(r, { name: ["company_name"], guid: ["company_guid"] }))],
    // Not the provider and product catalogues (/providers, /products): see the note below.
    [/^\/v1\/threats\/attestations\/$/, (b) => rows(b).forEach((r) => company(r?.company, { name: ["name"], guid: ["guid"] }))],
    [
      /^\/v1\/breach-intel\/events(\/[^/]+)?$/,
      (b) => {
        const events = Array.isArray(b?.results) ? b.results : [b];
        for (const e of events) for (const c of Array.isArray(e?.companies) ? e.companies : []) company(c, { name: ["name"], domain: ["domain"], guid: ["guid"] });
      },
    ],
    [/^\/v1\/users\/current$/, (b) => company(b?.customer, { name: ["name"], guid: ["my_company_guid"] })],
    [/^\/v1\/company-recommendations\/my-company$/, (b) => company(b, { guid: ["company_guid"] })],
  ];

  return {
    /** Remember the companies in one parsed Bitsight answer. `path` is the API path (no /ratings). */
    learn(path, body) {
      try {
        for (const [pattern, take] of SOURCES) {
          if (pattern.test(path)) {
            take(body);
            return;
          }
        }
      } catch {
        /* a body of an unexpected kind teaches nothing; the handler deals with it */
      }
    },
    /** True if `value` holds a GUID, a domain or a company name read from Bitsight this session. */
    matches(value) {
      if (typeof value !== "string" || (!names.size && !domains.size && !guids.size)) return false;
      const lower = value.toLowerCase();
      for (const g of lower.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g) ?? []) if (guids.has(g)) return true;
      for (const d of lower.match(/[a-z0-9_-]+(?:\.[a-z0-9_-]+)+/g) ?? []) {
        // The domain itself, or a host under it.
        for (let rest = d; rest.includes("."); rest = rest.slice(rest.indexOf(".") + 1)) if (domains.has(rest)) return true;
      }
      const words = tokens(lower);
      if (!words.length) return false;
      for (let i = 0; i < words.length; i++) {
        // Every run of whole words starting here, longest names being a few words.
        let run = " ";
        for (let j = i; j < Math.min(words.length, i + 8); j++) {
          run += `${words[j]} `;
          if (names.has(run)) return true;
        }
      }
      return false;
    },
    /** Every string anywhere in `value` (an argument object), for checking before a request. */
    anyMatch(value, depth = 0) {
      if (typeof value === "string") return this.matches(value);
      if (value === null || typeof value !== "object" || depth > 6) return false;
      return Object.values(value).some((v) => this.anyMatch(v, depth + 1));
    },
    clear() {
      names.clear();
      domains.clear();
      guids.clear();
    },
    /** Sizes only: what is held is never handed out. */
    size: () => ({ names: names.size, domains: domains.size, guids: guids.size }),
  };
}

const REFUSAL = "That value matches a company in your Bitsight data, and nothing from it is sent to bitscore.in. Use topic words.";

module.exports = { createSeen, REFUSAL, TOPIC_WORDS, MAX_ENTRIES };
