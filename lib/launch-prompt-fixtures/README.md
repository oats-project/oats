# Development-channel confirmation tolerance list

`dev-channel-confirmation.json` is the list of Claude development-channel
confirmation wordings the launcher may confirm. `launch-prompt-fixtures.mjs`
loads and validates it; the controller (`launch-prompts.mjs`) sends its one
Enter only while the normalized screen EQUALS one `confirmation` entry's `text`.
It also holds the notice Claude shows when it ignores the development-channel
flag (`flag-ignored` entries), which ends a start with no key.

The engagement tests take the channel arguments from the pinned `oats.aweb`
mirror's `CLAUDE_CHANNEL_ARGUMENTS`. They check that the kernel engages for the
provider's development argument and stays disengaged for its approved argument,
so a provider argument change cannot silently bypass confirmation. The kernel
does not import the provider at runtime.

## Normalization, and only this

1. Split the captured screen into rows.
2. Drop rows made only of box-drawing characters (U+2500–U+257F) and whitespace.
3. Join the rest with single spaces, collapsing every whitespace run.
4. Trim.

This absorbs wrapping at any pane width, indentation and padding. Nothing else
is normalized: no case folding, no character removal, no pattern. Equality is
not a contains test, so anything else on the screen, a second prompt stacked
with it, another or a second channel, or the options in another order, is no
match. A pane too narrow for Claude to wrap at word boundaries (about 40
columns for this prompt) breaks words and is no match either.

## The notice block of a `flag-ignored` entry

When Claude ignores `--dangerously-load-development-channels` (channels are not
available for the account), it shows no confirmation and starts the session,
with a notice in its notices area. A `flag-ignored` entry is matched against a
**notice block**, never the whole screen:

1. Split the captured screen into rows.
2. A notice block is a maximal run of consecutive rows that each begin with `▎`
   (U+258E) in the first column.
3. Drop the `▎` from each row of the block, then normalize the block as above.

The entry matches when one notice block EQUALS its `text`. The controller
accepts it only on a screen with no question marker
(`lib/launch-prompt-completion.mjs`): a notice beside a question is a miss. Another plugin,
another wording, an extra row in the block (another notice stacked against it),
the text without the bar, or the text inside a longer row is no match. A notice
Claude keeps behind `N more notice hidden` is not on the screen, so it is no
match: that start blocks as an unknown screen.

## Entries

Each entry has `id`, `kind` (`confirmation` or `flag-ignored`), `text` (the
normalized confirmation, or the normalized notice block) and `provenance` (one
row per capture: `claudeVersion`, `platform`, `capturedAt`, `source`).
A `confirmation` entry also has `selected` (the option line that carries `❯`);
a `flag-ignored` entry has `input: "none"`: it takes no input, ever.
Loading refuses a `confirmation` entry whose `❯` does not occur exactly once
immediately before `1. `, or whose `selected` is not that line; a `flag-ignored`
entry without `input: "none"`, with any `❯` or a `selected`, or that does not name
`--dangerously-load-development-channels` once; and any entry whose text does not
name exactly one channel, `plugin:aweb-channel@awebai-marketplace`. A hand edit
that moves the selection fails the tests.

One entry today, `aweb-dev-channel-confirmation-1`: Claude 2.1.289 and 2.1.296
on darwin-arm64 and 2.1.296 on linux-arm64 render the same text. The raw
captures and their provenance are in `test/fixtures/launch-prompts/`
(`dev-channel-provenance.json`), each tested against the entry. The entry's
2.1.288 linux-x64 row is reported coverage, not a committed capture: the
oats#917 release review (5481510495) matched its own frames, which it keeps.

One `flag-ignored` entry, `aweb-dev-channel-flag-ignored-1`: Claude 2.1.296 on
darwin-arm64, captured in the oats#917 live run
(`claude-2.1.296-darwin-arm64-flag-ignored-80x24.txt`, the notice visible; the
same run's `…-flag-ignored-hidden-80x24.txt` is the notice hidden, negative
evidence).

## Adding a wording

A new Claude wording is a new entry, in a reviewed change, with the raw
capture (unedited `tmux capture-pane -p`, before any key; for a notice, of the
started session) and its provenance
committed under `test/fixtures/launch-prompts/` and a test that it matches.
Capture it the way the existing ones were: a private tmux socket, a throwaway
`CLAUDE_CONFIG_DIR` seeded only with completed onboarding, a dummy-key
approval, the offline channel gate (`cachedGrowthBookFeatures.tengu_harbor`)
and trust for an empty throwaway directory; a dummy key, no network after the
install, no key sent. The version string is the only kind of variation entries
may carry, and only where a captured wording contains one. Never widen an entry
into a pattern.

Claude's folder-trust prompts are never confirmed. The captured Claude trust
screens in `test/fixtures/launch-prompts/` are negative test evidence. The one
trust question OATS answers is agy's, below.

# agy's workspace-trust question

`antigravity-trust.json` holds the Antigravity CLI's (`agy`'s) question, which
`agy` asks once for each exact directory it starts in:

```text
Accessing workspace:
<the directory>
Do you trust the contents of this project?
Antigravity CLI requires permission to read, edit, and execute files here.
> Yes, I trust this folder
  No, exit
  ↑/↓ Navigate · enter Confirm
                                    auto · Gemini 4 Hydrogen · xhigh
```

`lib/antigravity-screen.mjs` loads and validates it, and the launch-prompt
controller (`antigravityTrustScreens` in `lib/launch-prompts.mjs`) sends its one
Enter only while the screen IS the entry for the home being started, and only
once that screen has held the same bytes for the settle window (2 s): `agy`
paints the status row in stages, and the controller re-reads the screen, which
must not have changed, just before the Enter.

## The match, and its enumerated tolerance

1. Take the screen's rows, less those made only of box-drawing characters
   (U+2500–U+257F) and whitespace, each with its whitespace collapsed.
2. When there is more than one row and the last is a **status row**, drop it. A
   status row is one or more fields joined by ` · `, each made of words of
   letters, digits and `.` `(` `)` `-` `/`, one space apart, where no word is a
   list ordinal (`1.`). `agy` paints it in stages, `Gemini 4 Hydrogen · xhigh`
   and then `auto · Gemini 4 Hydrogen · xhigh`, or not yet at all; its fields
   are the user's mode, the model and the effort, and from `agy` 1.5.27 the
   background tasks (`2 task(s) · /tasks`) while some run. A row holding
   anything else (a `?`, a `>`, an ordinal) is not a status row, and the screen
   is then no match.
3. Join what is left, and compare it with the entry's `text`, its
   `{workspace}` replaced by the path OATS gave tmux to start `agy` in (`tmux
   -c`: the home as spelled for a spawn, its real path for a start), with **all whitespace
   removed on both sides**. Equality, never a contains test.

Step 3 is wider than Claude's normalization on purpose, and only as far as
`agy` needs: it wraps a long workspace path at any character (at a hyphen, in
the captures), which a joining space would break. A path that differs from the
home's only by whitespace would also match; `agy` names the directory OATS
started it in, as tmux gave it (its `$PWD`): through a symlink it shows the
link, and under `$HOME` the whole path, never `~`. Recorded frame by frame (every
distinct frame, read about every 100 ms, three fresh starts at 80x24 and
120x40), a start in a new directory paints the sign-in spinner and then the
question, never its session screen first, so no start in a new directory ends
with no key before the question. Anything else on the screen, the options in another order, the
selection (`>`) on `No, exit`, another directory or a parent of it, is no
match: no key, and the start ends `blocked` once that screen has held still for
2 s.

## agy's screen before an input

`antigravityScreenReading` (`lib/antigravity-screen.mjs`) is read before every
key of `oats session input`, a scheduled wake and `oats session inspect` on an
`agy` home (feature `session-input-screen-refusal`). It asks two questions
only, whichever `agy` version drew the screen:

- **Does a dialog ask for an option?** Any dialog marker anywhere on the screen
  (`ANTIGRAVITY_DIALOG_MARKERS`: `↑/↓ Navigate`, the trust question, and the
  permission dialog's `Requesting permission for:` and `Run this command?`)
  reads `dialog`. An Enter would answer it with its preselected Yes.
- **Is a person typing?** The input line is found by its structure: the lowest
  run of rows between two rule rows (box-drawing characters only) as wide as
  the screen's widest rule, whose first text row is `>`, alone or followed by a
  space. A sent message in `agy`'s conversation is a `> ` row under a shorter
  rule (60 columns), so it is never taken for the box when the box is gone; in
  a pane of 60 columns or fewer it can be, and then reads `draft`, which
  refuses. Anything in that box but its
  mode's hint (`ANTIGRAVITY_INPUT_HINTS`, or a hint in the same form, `<Name>
  mode: … (shift+tab to cycle)`) reads `draft`. A line typed there would be
  joined to it. A narrow pane shows the hint wrapped over rows or cut short
  with `...` or `…` (`agy` 1.5.29 in 67 columns); whitespace aside, a known
  hint, or its start reaching past the mode's name and then the cut mark, is
  still the hint, whichever version drew it.

Anything else is typed: the input line is empty. Its reading is `idle` when the
screen's last text row begins `? for shortcuts`, `working` when it begins `esc
to cancel` (the line is queued as the next prompt), and `empty` for any other
footer; inspect's `state` answers `idle`, `working` and `unknown` for them.
Panels `agy` draws between rules below the input box (1.5.27's background
tasks, `● …` rows) and its status fields are no condition. A screen with no
dialog and no input box at all (an overlay such as `/tasks`, the sign-in frame,
another program) is not recognised: nothing is typed, and readiness warns
`antigravity-screen-unrecognized` until an input finds the box again.

`antigravitySessionScreen` ends a start with no key before the trust question's
Enter, and completes it after one, on the same reading: an empty input line and
no dialog (`idle`, `working` or `empty`).

`antigravityPastedReading` is the second look, just before an input's Enter,
and asks the same two questions of the same box: `pasted` when the box holds
the input's text alone, whitespace aside, or `agy`'s placeholder for it
(`[Pasted text #N +M lines]`, `[Pasted text #N K chars]`, seen live from `agy`
1.5.26 for 30 lines and 1500 characters, and the same from 1.5.27), and no
dialog's words show outside the box; else the reading above.

## Entries and captures

Each entry has `id`, `kind: "workspace-trust"`, `text` (normalized, with
`{workspace}` once and `>` once), `selected` (the `>` option), `options` (in
order, the selected one first) and `provenance` (`agyVersion`, `platform`,
`capturedAt`, `source`). Loading refuses anything else.

One entry today, `antigravity-workspace-trust-1`, from `agy` 1.5.26 on
darwin-arm64, and the same words from `agy` 1.5.27 on linux-x64. The captures
are in `test/fixtures/launch-prompts/agy-*.txt`, hashed in
`agy-provenance.json`, both versions kept: both must read right.

- **1.5.26, darwin-arm64:** the question with no status row, a partial one, a
  full one and a wrapped path, at 80x24 and 120x40; the sign-in frame every
  start paints first; idle and working sessions; a draft, and one typed during
  a turn; the permission dialog for a shell command; and the question of a
  start through a symlink and of one under `$HOME`. Taken in empty throwaway
  directories under `/private/tmp/oats-agy-fixture` (one under `$HOME`). Two
  have the account's row replaced (`person@example.com`), and the one under
  `$HOME` its host-specific prefix (`/Users/person/…`).
- **1.5.27, linux-x64:** the question at 121x40 and 80x24; idle, working and a
  draft with no background tasks; the same with the background-tasks panel
  (two tasks, the status fields grown to `· 2 task(s) · /tasks`), at 121x40
  and 80x24; a draft typed during a turn; the permission dialog with and
  without tasks; and a 3-line and a 30-line paste in the input box. Taken in
  empty throwaway directories under `/tmp/oats-agy-fixture-1527.*`, in a
  scratch session of their own. Those that show the account's row have its
  address replaced (`person@example.com`).

All were taken with `tmux capture-pane -p` in a private tmux socket, with no
key sent before the capture but those the provenance names. A new agy wording
of the trust question is a new entry, recorded the same way, in a reviewed
change; never widen that match. A new agy panel or status field needs nothing:
the input check reads only dialogs and the input box.

# Resume-confirmation entries

`resume-confirmation.json` lists the dialogs Claude may show when OATS resumes a
lost session (`claude --resume <id> -- '<notice>'`) and Claude asks how to resume
a long, inactive conversation (Pro/Max plans). `launch-prompt-fixtures.mjs`
loads and validates it (`validateResumeConfirmationEntries`,
`RESUME_CONFIRMATION_ENTRIES`, `matchResumeConfirmation`), and
`launch-prompt-resume.mjs` watches the resumed pane for it. OATS only
**reports** this dialog ("waiting for you to choose"): it never answers it, never
sends a key, and never sets or reads an undocumented Claude variable.

## Derived, not captured

No real capture of these dialogs exists. The entries are **derived** from
Claude's own strings: `claude-resume-cost-2.1.308` from the strings of the
Claude Code 2.1.308 binary, `claude-resume-conversation-documented` from Claude's
documentation (sessions page, "The 'Resume this conversation?' dialog") and the
2.1.304 changelog. Each provenance row says so (`source: "derived"`, the Claude
version, the evidence). A `note` may record context strings the dialog shows (its
title, body, a `Don't ask me again` option); they are never required to match.

## Matched by whole labels, not by equality

An entry is a list of option `labels`. It matches when **every** label appears
in the normalized screen (the same normalization as above) as a **whole label**:
an occurrence not preceded or followed by a letter or digit. So
`❯ 1. Resume from summary (instant, recommended)` matches the label
`Resume from summary`, and `Resume from summaryX` does not. One label of a pair
alone is no match. A label split across rows that each carry a side border
(`│`) does not normalize back to the label, and is no match.

A label match is acceptable here, where a `confirmation` entry keeps full-screen
equality, because of what a match does: a resume-confirmation match only
reports, so a false match costs a wrong "waiting" line, whereas a `confirmation`
entry gates a keystroke and stays exact.

Loading refuses an entry with a `selected` key, any `❯` anywhere (labels
included), an `input` other than `"none"`, a kind other than
`resume-confirmation`, fewer than two labels, an empty or not already normalized
label, or a provenance row without a `source`; ids are unique. The loaded entries
are frozen. The development-channel loader still refuses a `resume-confirmation`
kind in `dev-channel-confirmation.json`.

## The watcher

`watchResumeConfirmation` polls the pane through the launch transport's
`snapshot` for at most 20 s. A matching screen reports the entry at once. It
stops early once the screen has shown a working session (Claude's
running-session banner, or the notice echoed as the session's first turn) with
no match for the settle window (2 s): Claude shows the dialog on the first
message after resuming, so a session showing that message without the dialog has
passed it. A false early stop costs only a missing "waiting" line, never a key. A
snapshot that fails (pane gone, replaced, not exclusively owned) stops it as
unobservable; an unknown screen at the bound is not a block.

## Replacing a derived entry

When a real capture of a dialog exists, it replaces the derived entry in a
follow-up, reviewed change, with the raw capture (unedited
`tmux capture-pane -p`, no key sent) committed under
`test/fixtures/launch-prompts/` and a test that it matches.
