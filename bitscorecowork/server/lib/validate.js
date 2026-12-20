"use strict";
/**
 * One generic argument validator, run before every tool handler.
 *
 * Why it exists. Checks left to each handler are uneven: a date can be any string, and an
 * argument the schema does not declare is silently ignored. With Bitsight that matters
 * more than usual, because the API answers many bad filter values with HTTP 200 and an
 * empty set, which reads as "clean".
 *
 * The rule is reject, not clamp: an out-of-range or mistyped value gets an error naming the
 * argument and what is allowed, so the model corrects the call instead of acting on a
 * result it did not ask for.
 *
 * Schemas are ordinary JSON Schema as sent in tools/list, plus private keys this file
 * reads and `publicSchema` strips:
 *   _id: true            a GUID or slug that reaches a URL (see pathSegment)
 *   _vector: true        a risk-vector name; resolved to its canonical slug
 *   _case: "lower"|"upper"   fold case before checking an enum
 *   _list: [...]         a comma-separated list drawn from these values (deduplicated)
 *   _free: true          free text chosen by the user; never logged or put in the ledger
 *   _min, _max, _maxLen  bounds that are enforced but not advertised (tools/list has a
 *                        size budget; the error names the bound when one is crossed)
 *   _date: true          a YYYY-MM-DD date (the public `format: "date"` works too)
 *   _datetime: true      an ISO 8601 date or date-time (2026-12-20, 2026-12-20T09:30:00+05:30)
 *   _host: true          a hostname or an IP address (lower-cased); nothing else
 *   _cidr: true          an IP address or a CIDR network
 *   _slug: true          a lower-case register id: letters, digits and hyphens
 *   _topic: true         search words sent to bitscore.in: see topicWords
 *   _enum: [...]         allowed values that are enforced but not advertised; the error lists them
 *   _numbers: [...]      (on an object) like _flags, for optional non-negative numbers
 *   _flags: [...]        (on an object) names of optional boolean arguments. They are
 *                        validated like declared booleans, and published compactly as
 *                        `propertyNames` + `additionalProperties: { type: "boolean" }`
 */

const net = require("node:net");
const { canonicalRiskVector } = require("./vectors");
const { shownName } = require("./names");

class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = "ValidationError";
    this.code = "INVALID_ARGUMENTS";
  }
}

/**
 * A value that is about to be interpolated into a request path, checked before it is.
 *
 * `encodeURIComponent` is not enough on its own, and the gap is easy to miss: it escapes `/`
 * but leaves `.` alone, so a segment of `..` survives encoding intact and `new URL()` then
 * resolves it away. Measured:
 *
 *   new URL(BASE_URL + "/v1/companies/" + encodeURIComponent(".."))
 *     -> https://api.bitsighttech.com/ratings/v1/
 *
 * The blast radius is small — the host is a constant, so this is not SSRF, and any call still
 * carries the caller's own token and can only reach what that token already entitles. But the
 * values reaching these handlers are chosen by a model from conversation text, and a tool that
 * silently queries a *different* endpoint from the one its name promises is a bad failure mode
 * in a product whose whole job is reporting accurately on somebody's risk posture. It is one
 * regex to remove the possibility.
 *
 * Deliberately an allowlist rather than a blocklist of `..`. Bitsight GUIDs and industry slugs
 * are alphanumeric with hyphens and underscores; requiring the first character to be
 * alphanumeric excludes `.` and `..` without having to enumerate the tricks.
 */
const SAFE_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;

function pathSegment(value, name) {
  if (typeof value !== "string" || !SAFE_SEGMENT.test(value)) {
    throw new ValidationError(
      `${name} is not a valid identifier. Expected a Bitsight GUID or slug — letters, digits, hyphens and underscores only. Do not retry with a different encoding; ask the user for the correct ${name}.`
    );
  }
  return encodeURIComponent(value);
}

/** The same check for an identifier sent as a query parameter, returned as given. */
function checkedId(value, name) {
  pathSegment(value, name);
  return value;
}

/** YYYY-MM-DD that is also a real calendar date (2026-02-30 is refused). */
function isIsoDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** An ISO 8601 calendar date, optionally with a time and an offset; the date must be real. */
function isIsoDateTime(value) {
  if (typeof value !== "string") return false;
  const m = /^(\d{4}-\d{2}-\d{2})(?:T([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,6})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)?)?$/.exec(value);
  return Boolean(m) && isIsoDate(m[1]);
}

/**
 * One hostname or IP address, as Bitsight names an asset: a.example.com, 192.0.2.1,
 * 2001:db8::1. Returns the form to send (lower-case, no trailing dot, no brackets) or
 * throws a ValidationError-style message.
 *
 *   - An IP is whatever node:net accepts as one (so ::ffff:192.0.2.1 is fine and
 *     ":::::::" or 192.0.2.999 is not). Square brackets around an IPv6 address are removed.
 *     A zone id (fe80::1%eth0) names an interface on one machine and is refused.
 *   - A hostname is dot-separated labels of letters, digits, hyphens and underscores, each
 *     1 to 63 characters, not starting or ending with a hyphen, 253 characters in all once
 *     a trailing dot is removed, and its last label is not all digits (that would be a
 *     mistyped IP). Nothing that could carry a second filter value (a comma), a wildcard,
 *     a port or a path gets through.
 *   - A name with non-ASCII letters is refused with a pointer to its punycode form, which
 *     is how Bitsight stores it.
 */
/**
 * An IP address in the one form it is sent in. Bitsight matches an asset exactly, so
 * 2001:0DB8:0:0::1 and 2001:db8::1 must not be two different questions: an IPv6 address is
 * written in its canonical compressed lower-case form (RFC 5952, as the WHATWG URL parser
 * serialises it). An IPv4-mapped address is always sent in its dotted form
 * (::ffff:192.0.2.1), however it was typed. NOT verified against Bitsight: no IPv6 asset was
 * available to check on 20 December 2026, so which spelling Bitsight stores is unknown.
 */
function canonicalIp(v) {
  if (net.isIP(v) !== 6) return v.toLowerCase();
  try {
    const canonical = new URL(`http://[${v}]/`).hostname.slice(1, -1);
    // An IPv4-mapped address has two spellings, ::ffff:192.0.2.1 and ::ffff:c000:201.
    // One is sent, whichever was typed: the dotted one, which is how such an address is
    // normally written and read.
    const mapped = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(canonical);
    if (!mapped) return canonical;
    const hi = parseInt(mapped[1], 16);
    const lo = parseInt(mapped[2], 16);
    return `::ffff:${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`;
  } catch {
    return v.toLowerCase();
  }
}

/**
 * An IP address, or a network in CIDR notation, with a prefix length that fits the address
 * family. Returns the form to send. (Bitsight answers 400 "Invalid net_cidr" for anything
 * else, so 999.999.999.999/999 or a bare word is refused here first.)
 */
function ipOrCidr(raw) {
  let v = String(raw).trim().toLowerCase();
  if (v.length > 60) throw new Error("must be an IP address or a CIDR network.");
  const slash = v.indexOf("/");
  const prefix = slash === -1 ? null : v.slice(slash + 1);
  let address = slash === -1 ? v : v.slice(0, slash);
  if (address.startsWith("[") && address.endsWith("]")) address = address.slice(1, -1);
  const family = address.includes("%") ? 0 : net.isIP(address);
  if (!family) throw new Error("must be an IPv4 or IPv6 address, optionally with a /prefix (192.0.2.0/24). For a hostname use `domain`.");
  if (prefix !== null && (!/^\d{1,3}$/.test(prefix) || Number(prefix) > (family === 4 ? 32 : 128))) {
    throw new Error(`has a prefix length that is not valid for IPv${family} (0 to ${family === 4 ? 32 : 128}).`);
  }
  v = canonicalIp(address);
  return prefix === null ? v : `${v}/${Number(prefix)}`;
}

const HOST_LABEL = /^[a-z0-9_]([a-z0-9_-]{0,61}[a-z0-9_])?$/;
const HOST_HINT = "must be one hostname or IP address, such as www.example.com or 192.0.2.1: no scheme, port, path, wildcard or list.";
function hostOrIp(raw) {
  let v = String(raw).trim().toLowerCase();
  if (v.length > 300) throw new Error("must be at most 253 characters.");
  if (v.startsWith("[") && v.endsWith("]")) v = v.slice(1, -1);
  if (v.includes("%")) throw new Error("must not carry a zone id or percent-encoding: give the bare address or hostname.");
  if (net.isIP(v)) return canonicalIp(v);
  if (v.includes(":")) throw new Error(`is not a valid IP address, and a hostname takes no port; ${HOST_HINT.replace("must be", "it must be")}`);
  if (/[^\x21-\x7e]/.test(v)) {
    throw new Error(
      /[^\x00-\x7f]/.test(v) && !/[\u0000-\u0020\u007f-\u00a0\u2000-\u200f\u2028-\u202f\ufeff]/.test(v)
        ? "has non-ASCII letters: give an internationalised name in its punycode form (xn--…), which is how Bitsight records it."
        : HOST_HINT
    );
  }
  v = v.replace(/\.$/, "");
  if (v.length > 253) throw new Error("must be at most 253 characters.");
  const labels = v.split(".");
  if (!v || !labels.every((l) => HOST_LABEL.test(l))) throw new Error(HOST_HINT);
  if (/^\d+$/.test(labels[labels.length - 1])) throw new Error(`looks like an IP address but is not a valid one; ${HOST_HINT.replace("must be", "it must be")}`);
  return v;
}
function isHostOrIp(value) {
  try {
    return typeof value === "string" && hostOrIp(value) === value;
  } catch {
    return false;
  }
}

const SLUG = /^[a-z0-9][a-z0-9-]{0,99}$/;

/**
 * Search words that are sent to bitscore.in. They are for topics and reference numbers
 * ("outsourcing", "incident reporting", "2024/113"), never for the name of a company, a
 * vendor or a domain: nothing from the user's Bitsight data may go to bitscore.in.
 *
 * So the text is short (60 characters) and plain: letters, digits, spaces, hyphens and
 * slashes. No dot (which rules out domain names, host names and IPv4 addresses), no "@",
 * no colon. A GUID or a long run of hex digits is refused by name. The messages say what
 * the value looked like, so the model corrects the call instead of retrying a variant.
 *
 * Reference numbers: checked against the live register on 20 December 2026. The search
 * matches a reference by any part of it ("2024/113" found SEBI/HO/ITD-1/ITD_CSC_EXT/P/
 * CIR/2024/113; "846" found G.S.R. 846(E)), and 14 of its 40 references contain a
 * character outside this set (& ( ) . _). Those are searched by a part that does not, or
 * fetched by `id`; the characters are not let in for their sake.
 */
function topicWords(raw) {
  const v = String(raw).trim().replace(/\s+/g, " ");
  if (v.length > 60) throw new Error("must be at most 60 characters: a topic or a reference number, not a sentence.");
  if (/@/.test(v)) throw new Error("looks like an email address. It is sent to bitscore.in: topic words only, never a company, vendor or domain name.");
  if (/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i.test(v) || /[0-9a-f]{24,}/i.test(v)) {
    throw new Error("looks like a GUID or an identifier. It is sent to bitscore.in: topic words only, never anything from Bitsight data.");
  }
  if (/[.:]/.test(v)) throw new Error("looks like a domain name, a hostname or an IP address (it has a dot or a colon). It is sent to bitscore.in: topic words only, never a company, vendor or domain name. For a reference number, give a part without dots, such as 2024/113.");
  if (!/^[A-Za-z0-9 /-]+$/.test(v)) throw new Error("may hold letters, digits, spaces, hyphens and slashes only. It is sent to bitscore.in: topic words only, never a company, vendor or domain name.");
  return v;
}

const PRIVATE_KEYS = new Set([
  "_id", "_vector", "_case", "_list", "_free", "_min", "_max", "_maxLen", "_date", "_datetime", "_host", "_cidr", "_slug", "_topic", "_enum", "_flags",
  "_numbers",
]);

/**
 * The schema as a client should see it: private keys removed, nothing else changed.
 *
 * `_flags` and `_numbers` are published in a short form (`propertyNames` +
 * `additionalProperties`), not as one typed property each. What that costs, measured with
 * Claude Code on 20 December 2026: a TOP-LEVEL argument with no declared type of its own
 * reaches the server as a string (a flag arrives as "true"), while a typed one arrives as
 * itself, and so does anything inside a nested object. The validator therefore reads
 * "true"/"false" and plain numeric strings as what they spell (checkValue). Typing all 43
 * top-level flags and figures one by one would be 662 bytes of tools/list, which has a
 * 20,000-byte budget and no room for it.
 */
function publicSchema(schema) {
  if (Array.isArray(schema)) return schema.map(publicSchema);
  if (!schema || typeof schema !== "object") return schema;
  const out = {};
  for (const [k, v] of Object.entries(schema)) {
    if (PRIVATE_KEYS.has(k)) continue;
    // An enum of strings needs no separate "type": "string"; forty of them were 700 bytes.
    if (k === "type" && v === "string" && Array.isArray(schema.enum)) continue;
    out[k] = publicSchema(v);
  }
  if (Array.isArray(schema._flags) && schema._flags.length) {
    out.propertyNames = { enum: [...Object.keys(schema.properties ?? {}), ...schema._flags] };
    out.additionalProperties = { type: "boolean" };
  }
  if (Array.isArray(schema._numbers) && schema._numbers.length) {
    out.propertyNames = { enum: [...Object.keys(schema.properties ?? {}), ...schema._numbers] };
    out.additionalProperties = { type: "number" };
  }
  return out;
}

function checkValue(name, spec, value) {
  const fail = (what) => {
    throw new ValidationError(`${name} ${what}`);
  };

  switch (spec.type ?? (Array.isArray(spec.enum) ? "string" : undefined)) {
    case "string": {
      if (typeof value !== "string") fail("must be a string.");
      if (spec._host || spec._cidr || spec._topic) {
        // Before the generic length check: a trailing dot is not part of the name's length.
        try {
          return spec._topic ? topicWords(value) : spec._cidr ? ipOrCidr(value) : hostOrIp(value);
        } catch (err) {
          fail(err.message);
        }
      }
      let v = value.trim();
      const maxLen = spec.maxLength ?? spec._maxLen;
      if (maxLen !== undefined && v.length > maxLen) fail(`must be at most ${maxLen} characters.`);
      if (spec._id) return checkedId(v, name);
      if (spec._vector) {
        try {
          return canonicalRiskVector(v);
        } catch (err) {
          throw new ValidationError(err.message);
        }
      }
      if (spec._case === "lower") v = v.toLowerCase();
      if (spec._case === "upper") v = v.toUpperCase();
      if (spec._list) {
        const wanted = v.split(",").map((s) => s.trim()).filter(Boolean);
        const bad = wanted.filter((w) => !spec._list.includes(w));
        if (bad.length || !wanted.length) {
          fail(`must be one or more of ${spec._list.join(", ")}, comma-separated.`);
        }
        return [...new Set(wanted)].join(",");
      }
      const allowed = spec.enum ?? spec._enum;
      if (allowed && !allowed.includes(v)) fail(`must be one of ${allowed.join(", ")}.`);
      if ((spec.format === "date" || spec._date) && !isIsoDate(v)) fail("must be a real date written YYYY-MM-DD.");
      if (spec._datetime && !isIsoDateTime(v)) fail("must be an ISO 8601 date or date-time, such as 2026-12-20 or 2026-12-20T09:30:00+05:30.");
      if (spec._slug && !SLUG.test(v)) fail("must be a register id: lower-case letters, digits and hyphens, such as sebi-cscrf.");
      // A GUID is made of the same characters as a register id, and is never one.
      if (spec._slug && /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{24,}/.test(v)) {
        fail("looks like a GUID, not a register id such as sebi-cscrf. Nothing from Bitsight data is sent to bitscore.in.");
      }
      return v;
    }
    case "integer":
    case "number": {
      // A number written as a string ("30", "120000.5") is read as that number: a client
      // that does not know an argument's type sends it as text (see publicSchema). Nothing
      // else is: not "30 rows", not "1e3", not "0x10", not " ".
      if (typeof value === "string" && /^-?\d{1,15}(\.\d{1,10})?$/.test(value.trim())) value = Number(value.trim());
      if (typeof value === "number" && !Number.isFinite(value)) fail("must be a finite number.");
      if (typeof value !== "number") fail(`must be ${spec.type === "integer" ? "an integer" : "a number"}.`);
      if (spec.type === "integer" && !Number.isInteger(value)) fail("must be a whole number.");
      const min = spec.minimum ?? spec._min;
      const max = spec.maximum ?? spec._max;
      if (min !== undefined && value < min) fail(`must be at least ${min}.`);
      if (max !== undefined && value > max) fail(`must be at most ${max}.`);
      return value;
    }
    case "boolean":
      // The exact words "true" and "false", in any case, are read as the booleans they
      // spell (see publicSchema for why they arrive that way). Nothing else is: not "yes",
      // not 1, not "1".
      if (typeof value === "string" && /^(true|false)$/i.test(value.trim())) return value.trim().toLowerCase() === "true";
      if (typeof value !== "boolean") fail("must be true or false.");
      return value;
    case "object":
      if (!value || typeof value !== "object" || Array.isArray(value)) fail("must be an object.");
      return validateArgs(spec, value, `${name}.`);
    default:
      return value;
  }
}

/**
 * Validate `args` against a tool's inputSchema and return the cleaned arguments.
 *
 * - An argument the schema does not declare is refused by name. `Object.hasOwn` is used
 *   throughout so `__proto__`, `constructor` and friends are just unknown names.
 * - An optional argument given as null or "" is treated as not given: models send both
 *   for "no filter", and every handler already read them that way.
 * - Strings are trimmed; enums, dates, ranges, ids, comma lists and risk vectors are checked.
 * - `limit` (the page size, top level only) above the tool's maximum is LOWERED to the
 *   maximum, not refused, and `notes.limit` says so ({ requested, applied }): the result
 *   reports how many rows it holds and where the next page starts, so nothing is lost (a
 *   model that meets a refusal here simply tries again). Every other bound is a refusal,
 *   and so is a limit below 1.
 */
function validateArgs(schema, args, prefix = "", notes = null) {
  const props = { ...(schema?.properties ?? {}) };
  for (const flag of Array.isArray(schema?._flags) ? schema._flags : []) props[flag] = { type: "boolean" };
  for (const n of Array.isArray(schema?._numbers) ? schema._numbers : []) props[n] = { type: "number", _min: 0 };
  const required = Array.isArray(schema?.required) ? schema.required : [];
  const input = args === undefined || args === null ? {} : args;
  if (typeof input !== "object" || Array.isArray(input)) {
    throw new ValidationError(`${prefix ? prefix.slice(0, -1) : "arguments"} must be an object.`);
  }

  const known = Object.keys(props);
  for (const key of Object.keys(input)) {
    if (!Object.hasOwn(props, key)) {
      throw new ValidationError(
        `Unknown argument "${shownName(`${prefix}${key}`)}". ${known.length ? `This tool takes: ${known.map((k) => prefix + k).join(", ")}.` : "This tool takes no arguments."}`
      );
    }
  }

  const out = {};
  for (const key of known) {
    const value = Object.hasOwn(input, key) ? input[key] : undefined;
    const absent = value === undefined || value === null || (typeof value === "string" && value.trim() === "");
    if (absent) {
      if (required.includes(key)) throw new ValidationError(`${prefix}${key} is required.`);
      continue;
    }
    let given = value;
    if (key === "limit" && prefix === "" && notes) {
      const max = props[key].maximum ?? props[key]._max;
      const n = typeof given === "string" && /^\d{1,15}$/.test(given.trim()) ? Number(given.trim()) : given;
      if (typeof n === "number" && Number.isInteger(n) && max !== undefined && n > max) {
        notes.limit = { requested: n, applied: max };
        given = max;
      }
    }
    out[key] = checkValue(`${prefix}${key}`, props[key], given);
  }
  return out;
}

module.exports = {
  ValidationError,
  SAFE_SEGMENT,
  pathSegment,
  checkedId,
  isIsoDate,
  isIsoDateTime,
  isHostOrIp,
  hostOrIp,
  ipOrCidr,
  topicWords,
  canonicalIp,
  publicSchema,
  shownName,
  validateArgs,
};
