import { readFileSync } from "node:fs";
import { normalizeScreen } from "./launch-prompt-fixtures.mjs";

/** What the kernel reads on the screen of agy, the Antigravity CLI (harness `antigravity`), as
 *  recorded from agy 1.5.26 (test/fixtures/launch-prompts/agy-*, lib/launch-prompt-fixtures/README.md,
 *  "agy's workspace-trust question"). agy has no hook for its dialogs, so its screen is the only
 *  evidence of what it shows: these readings are versioned evidence, and a screen that matches none
 *  of them is unknown, never guessed. */

const SNIPPET = 40;
// Rows made only of box-drawing characters (U+2500–U+257F) and whitespace, as normalizeScreen drops.
const RULE_ROW = /^[\s─-╿]*$/u;
/** The screen's rows that carry text, each with its whitespace collapsed and trimmed. */
const textRows = (text) => String(text).split("\n").filter((row) => !RULE_ROW.test(row)).map((row) => row.replace(/\s+/gu, " ").trim());
const squeeze = (text) => text.replace(/\s+/gu, "");
const count = (text, part) => text.split(part).length - 1;

// One field of agy's status row: words of letters, digits and . ( ) -, one space apart; a word
// that is a list ordinal ("1.") is never a field, so an option row can't pass as a status row.
const STATUS_WORD = "(?![0-9]+\\.(?: |$| ·))[A-Za-z0-9.()-]+";
const STATUS_FIELD = `${STATUS_WORD}(?: ${STATUS_WORD})*`;
const STATUS_ROW = new RegExp(`^${STATUS_FIELD}(?: · ${STATUS_FIELD}){0,2}$`, "u");
/** Whether a row (whitespace collapsed) is agy's status row: one to three " · "-separated fields
 *  (mode · model · effort, painted in stages), of letters, digits, spaces and . ( ) - only. */
export const isAntigravityStatusRow = (row) => STATUS_ROW.test(row);

/** Validate the recorded workspace-trust entries: each `text` already normalized, holding the
 *  `{workspace}` placeholder once and one selection marker, `> `, immediately before the
 *  `selected` option, which is the first one; and a provenance row per capture. */
export function validateAntigravityTrustEntries(entries) {
  const bad = (entry, why) => { throw new Error(`antigravity trust entry ${JSON.stringify(entry?.id ?? null)}: ${why}`); };
  if (!Array.isArray(entries) || !entries.length) bad(null, "the list must be a non-empty array");
  const ids = new Set();
  for (const entry of entries) {
    if (typeof entry?.id !== "string" || !entry.id || ids.has(entry.id)) bad(entry, "needs a unique id");
    ids.add(entry.id);
    if (entry.kind !== "workspace-trust") bad(entry, "kind must be workspace-trust");
    if (typeof entry.text !== "string" || !entry.text || normalizeScreen(entry.text) !== entry.text) bad(entry, "text must be non-empty and already normalized");
    if (count(entry.text, "{workspace}") !== 1) bad(entry, "text must hold {workspace} exactly once");
    if (count(entry.text, ">") !== 1) bad(entry, "> must occur exactly once, as the selection marker");
    if (typeof entry.selected !== "string" || !entry.selected.startsWith("> ") || !entry.text.includes(entry.selected)) bad(entry, "selected must be the > option within text");
    const after = entry.text.slice(entry.text.indexOf(entry.selected) + entry.selected.length);
    if (!entry.options?.length || entry.options[0] !== entry.selected.slice(2) || entry.options.some((o) => typeof o !== "string" || !entry.text.includes(o))
      || !after.startsWith(` ${entry.options.slice(1).join(" ")}`)) bad(entry, "options must list the dialog's options in order, the selected one first");
    if (!Array.isArray(entry.provenance) || !entry.provenance.length
      || entry.provenance.some((p) => ["agyVersion", "platform", "capturedAt", "source"].some((k) => typeof p?.[k] !== "string" || !p[k]))) {
      bad(entry, "provenance must list captures, each with agyVersion, platform, capturedAt and source");
    }
  }
  return deepFreeze(entries);
}
function deepFreeze(value) {
  if (value && typeof value === "object") { for (const v of Object.values(value)) deepFreeze(v); Object.freeze(value); }
  return value;
}

/** The shipped entries: agy's workspace-trust question as recorded. A new agy wording is a new
 *  entry with its captured provenance, in a reviewed change. */
export const ANTIGRAVITY_TRUST_ENTRIES = validateAntigravityTrustEntries(
  JSON.parse(readFileSync(new URL("./launch-prompt-fixtures/antigravity-trust.json", import.meta.url), "utf8")).entries);

const withWorkspace = (entry, workspace) => entry.text.split("{workspace}").join(workspace);

/** The trust entry the screen is, for the workspace `workspace` (the home's real path), or null.
 *  The screen's text rows, less at most one final status row, are compared with the entry's text
 *  (`{workspace}` replaced) with all whitespace removed on both sides: that absorbs agy wrapping
 *  the path at any character, its padding and the pane's width, and nothing else. Never a
 *  contains test: anything else on the screen is no match. */
export function matchAntigravityTrust(text, { workspace, entries = ANTIGRAVITY_TRUST_ENTRIES } = {}) {
  if (typeof workspace !== "string" || !workspace) return null;
  const rows = textRows(text);
  if (!rows.length) return null;
  const body = rows.length > 1 && isAntigravityStatusRow(rows.at(-1)) ? rows.slice(0, -1) : rows;
  const screen = squeeze(body.join(""));
  return entries.find((entry) => entry.kind === "workspace-trust" && squeeze(withWorkspace(entry, workspace)) === screen) ?? null;
}

/** Text that, anywhere on the screen, says agy shows a dialog: a selector list's key hint, the
 *  trust question, and the permission dialog's words (docs/design/2026-12-08-antigravity-harness.md,
 *  section 2). Its session screen is never read where one shows. */
export const ANTIGRAVITY_DIALOG_MARKERS = Object.freeze([
  "↑/↓ Navigate",
  "Do you trust the contents of this project?",
  "Requesting permission for:",
  "Run this command?",
]);
export const hasAntigravityDialog = (text) => ANTIGRAVITY_DIALOG_MARKERS.some((marker) => String(text).includes(marker));

/** What agy's empty input line shows in each of its modes (auto, plan, accept-edits; the default
 *  mode shows nothing): the hint, not a person's draft. */
export const ANTIGRAVITY_INPUT_HINTS = Object.freeze([
  "Auto mode: edits & safe commands auto-approved (shift+tab to cycle)",
  "Plan mode: research & plan only (shift+tab to cycle)",
  "Accept-edits mode: file edits auto-approved (shift+tab to cycle)",
]);
const IDLE_HINT = "? for shortcuts";
const WORKING_HINT = "esc to cancel";
const footerHint = (row, hint) => row === hint || (row.startsWith(`${hint} `) && isAntigravityStatusRow(row.slice(hint.length + 1)));

/** agy's session screen: `idle` (the footer begins `? for shortcuts`, which agy hides while the
 *  input line holds a draft) or `working` (the footer begins `esc to cancel`: a turn is running,
 *  and the input line is empty or shows its mode's hint), with no dialog on the screen; else null.
 *  The footer is the last text row, after it the optional status fields; the input line (`>`) is
 *  the text row above it. */
export function antigravitySessionScreen(text) {
  if (hasAntigravityDialog(text)) return null;
  const rows = textRows(text);
  if (rows.length < 2) return null;
  const [input, footer] = rows.slice(-2);
  if (input !== ">" && !input.startsWith("> ")) return null;
  if (footerHint(footer, IDLE_HINT)) return "idle";
  if (footerHint(footer, WORKING_HINT)) {
    const shown = input.slice(1).trim();
    return !shown || ANTIGRAVITY_INPUT_HINTS.includes(shown) ? "working" : null;
  }
  return null;
}

/** What a non-matching screen differed in, against the nearest trust entry (its `{workspace}`
 *  replaced): bounded snippets of the normalized texts, as devChannelDifference gives. */
export function antigravityTrustDifference(text, { workspace, entries = ANTIGRAVITY_TRUST_ENTRIES } = {}) {
  const screen = normalizeScreen(text);
  let best, index = -1;
  for (const entry of entries) {
    const expected = normalizeScreen(withWorkspace(entry, workspace ?? "{workspace}"));
    let i = 0;
    while (i < expected.length && i < screen.length && expected[i] === screen[i]) i++;
    if (i > index) { best = { entry, expected }; index = i; }
  }
  return { nearest: best.entry.id, firstDifference: { index, expected: best.expected.slice(index, index + SNIPPET), found: screen.slice(index, index + SNIPPET) } };
}
