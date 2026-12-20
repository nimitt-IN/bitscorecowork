"use strict";
/** How text the client supplied may be shown back to it. */

/**
 * A name the CLIENT supplied (a method, a tool, an argument), as it may be shown back.
 *
 * Such a name is echoed only when it is short and plain and holds no long run of hex
 * digits; otherwise only its length is given. Cutting a long name to a fixed width and
 * echoing that is how the front half of a token once appeared in "Method not found: …":
 * the scrubber looks for whole tokens, and a cut one is no longer whole.
 */
function shownName(value) {
  if (typeof value !== "string") return "(not a string)";
  if (/^[A-Za-z0-9_./-]{1,40}$/.test(value) && !/[0-9A-Fa-f]{16,}/.test(value)) return value;
  return `(a name of ${value.length} characters, not shown)`;
}

module.exports = { shownName };
