# Rules: the page

Part of the BitScoreCoWork rules; the short form is in [`../core-rules.md`](../core-rules.md).
Every skill gives its answer in chat and, beside it, one page: a self-contained HTML file on the
user's own computer that opens in any browser, works offline, prints cleanly and sends nothing
anywhere.

## 1. When

- **After the verification pass, from the verified text only.** The page repeats what the reply
  says. It never carries a figure, name, date or claim that is not in the checked text or in a
  tool result the appendix lists. If a figure on the page would be new, it goes into the text
  first, before the pass.
- **Every time, unless** the user asked for chat only (then make none for the rest of the
  session), the answer has nothing to show (an error, a question back to the user), or no shell
  or no `node` is available. If it cannot be made, deliver the chat answer: it opens with the answer itself,
  and "No page was made" with the reason is one line at its end, just above the evidence appendix,
  never at the top. Never delay an urgent answer for it: in a live incident, answer first if the
  user is waiting.
- A follow-up question gets a new page only if the answer itself changed.

## 2. How

The drawing code is fixed and ships with the plugin. **Supply data only. Never write HTML, CSS,
SVG or script for a page, and never edit the finished file.**

Run the renderer from the user's working folder, with the data on standard input. `<skill folder>`
is the base directory shown when the skill loads:

```
node "<skill folder>/../../pages/render.cjs" - <<'BITSCORE_PAGE_END'
{ ...one JSON object, every line break inside a string written as \n... }
BITSCORE_PAGE_END
```

In a shell without that form (PowerShell, cmd), or when that command is refused as too long, save the
JSON with the file-writing tool as a new `.json` file in `bitscorecowork-reports`, then run
`node "<skill folder>/../../pages/render.cjs" "<that file>" --remove-input`: the page is written and the
data file is removed.

Keep the quotes round the delimiter: names and banners in the data are other people's text, and
the quotes stop the shell from acting on them. For large data, build the JSON with a script from
the tool results where the client saved them; otherwise show the rows that matter and say how
many are left out in `gaps`.

It writes `bitscorecowork-reports/<skill>-<date>-<time>.html`, never replaces a file, and prints
the path. For another folder the user names, add `--dir <folder>`. If it refuses the data it
lists every problem: correct the data and run it again, at most twice, then deliver in chat.
Never change a figure to satisfy the check. For a map it also prints the number of paths and what
each fix closes: **use those numbers, never your own count.** Where the text states them, run
the renderer with `--check` in place of writing (`render.cjs --check -`) before the pass;
it does not need `evidence` yet. If it says `capped`, write "at least" and group nodes.

## 3. What the reply says about it

Put one line at the very top of the reply, above the verified text: `Page: [<file name>](<the
file:// link it printed>)`, then the folder it was saved in. After the appendix, put the footer
line, last of all:

`© <year> BitScore Cybertech LLP · TLP:<level> · Super intelligence generated. A human must verify everything before acting on it. · Feedback: nimitt@bitscore.ai.in`

`<year>` is the current year and is never left out. These two lines are the only ones added after the verification pass; they are not claims about
the data. The page prints its own footer: do not add one to the data. A document, deck or
workbook the user asks for carries the same footer on every page, slide or sheet.

## 4. TLP

`AMBER` is the default: anything from the user's Bitsight account, their own facts, or an
exercise pack. `CLEAR` only where everything on the page is public (Cyber Weather headlines, the
regulation register) and nothing about the user is on it. `RED`, `AMBER+STRICT` or `GREEN` when the
user says so. The user decides; the label is a handling instruction, not a security control.

## 5. The data

One JSON object. Unknown fields are refused. Leave out what is not known: `null` in a table cell
shows as "Not available"; never write 0 for unknown.

| Field | What |
| --- | --- |
| `design`, `skill`, `title`, `tlp` | Required. `title` is the answer in one plain sentence, not a label: "Two vendors need a call this week", not "Portfolio report" |
| `subtitle`, `company`, `as_of` | One sentence more; whose data; the date of the data (YYYY-MM-DD) |
| `facts` | Up to 6 of `{value, label, tone, ref}`: the headline numbers |
| `actions` | Up to 8 of `{text, when, owner}`: what to do next, most urgent first |
| `sections` | `{heading, text, items, table, bars, lines, folded}`. `table` is `{columns, rows, caption}`, a cell being text, a number, null or `{text, tone, url}`. `bars` is `{rows: [{label, low, high, text, tone}], max}`. `lines` is `{labels, series: [{name, values, tone}], unit, zero}`. `folded: true` for detail |
| `gaps` | What the page does not show, in plain words: every gap in the appendix, and the limits of an outside view |
| `evidence` | From the ledger: `{ref, source, fetched_at, rows, complete}`, `source` being the tool, the rest as the ledger gives it |
| `verification` | The verification line, exactly as in the reply |
| `exercise` | `true` on every exercise page: it prints the marker |

`tone` is `good`, `warn`, `bad` or `none` (no data, or no judgement). For a rating it follows the
band: Advanced good, Intermediate warn, Basic bad, no rating none. `ref` is a ledger ref (E4).

**The six designs.** Each needs the field of its own name:

- `dial`: `{rating, band, changes: [{label, change}], history: [{date, rating}]}`. Bitsight's rating
  as returned; `rating: null` and no `band` when there is none. The number belongs to the company
  named in `company`.
- `map`: `{columns, nodes, edges, mode, question, count_label, fixes}`. A node is `{id, label, column,
  kind, status, note, detail, ref, infected}`: `column` counts from 0, `kind` is `entry`, `step` or
  `target`. An edge is `{from, to, status, ref}`. **`status` is `seen` only when a record in the
  ledger shows that very thing (then `ref` is required), `told` when the user stated it, and
  otherwise `assumed`.** A link between two seen things is itself usually assumed. `mode`:
  `break` (default) lists every path from an entry to a target, and `fixes`, `{id, label, removes: [node
  ids], cuts: [[from, to]]}`, close them; `fail` makes each entry a switch that takes down whatever
  depends on it, with links running from provider to dependant; `view` is a plain map. Labels are read at a glance: a fix is two to five words
  ("Close Remote Desktop"), its owner goes in `actions` or a table; a node's `note` holds its host or
  date in a few words, the rest goes in `detail`.
- `clock`: a list of `{what, due, when, who, trigger, note, cite, url, ref, tone}`. `due` is a date, or a
  date and time with its offset, exactly as the register or certificate result gives it; `when`
  is for a duty with no fixed time.
- `wall`: `{tiles: [{name, value, tone, change, note, group, ref}], legend: {bad, warn, good, none}, unit,
  units}`. One tile per company, host or leak; `value` is `null` where there is no rating; the page groups by colour,
  searches and filters, and keeps your order within a colour: give the worst first.
- `route`: a list, in order, of `{title, when, why, owner, effort, effect, where, ref}`. `effect` is
  direction only, never points.
- `front`: up to 12 of `{title, text, tone, ref}`: the three to five things that matter.

## 6. How it should read

Someone outside security reads the page first. The title is the answer. Short words, one idea a
sentence, no unexplained abbreviation. Put detail in a `folded` section. Never enlarge a finding to
make the page striking, and never leave out a gap because it spoils it.

## 7. Never on a page

The API token or any credential; a leaked password; a step-by-step way to exploit anything; a
claim that the organisation is safe, compliant or certified; another customer's data. The page
holds confidential data and is readable by anyone who has the file: say so when the user asks
about sharing, and share, email or upload it only when they ask.

## 8. The sample company

`node "<skill folder>/../../pages/render.cjs" --sample all` makes example pages for an invented company,
so that anyone can see the designs with no token. They are marked as a sample. Never mix sample
data with real data.

## 9. Feedback

Feedback goes by email to nimitt@bitscore.ai.in: each page has a link that opens the user's own
mail program. Nothing is sent by the plugin. Remind the user to leave out Bitsight data and never
to include a token.

---

© 2026 BitScore Cybertech LLP. "Bitsight" is a registered trademark of Bitsight Technologies, Inc.;
this plugin is an independent integration and is not published by Bitsight.

<!-- provenance
mirrors: none (plugin house rules; pages/render.cjs)
verified: 2026-12-23
next-review: 2027-03-23
-->
