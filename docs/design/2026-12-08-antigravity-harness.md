# The Antigravity CLI as a harness: `antigravity`

**Status:** sections 1, 3, 4 and 5 ship in 0.70.9: the name, the trust question at launch, the
launch with its naming, and the Desktop. On the project owner's direct word 0.70.9 went out without
waiting for the other side's answer on section 2's contract additions; section 2 ships in 0.70.10,
as proposed, with what the build added under "As built".
This is a patch-release exception to the freeze on this repository
([hold oats-project/oats#2152](https://github.com/oats-project/oats/issues/2152)), on the project
owner's direct word: this harness and nothing else.

**Why this harness.** Google's supported terminal agent for individual accounts is the Antigravity
CLI (executable `agy`). Gemini CLI stopped serving Google AI Pro, Ultra and free individual accounts
on 2026-06-18
([Google Developers Blog](https://developers.googleblog.com/an-important-update-transitioning-gemini-cli-to-antigravity-cli/),
[gemini-cli discussion #28017](https://github.com/google-gemini/gemini-cli/discussions/28017)).
The facts below come from a probe of `agy` 1.5.26 on macOS, run by hand in a made-up home.

## 1. The name

`antigravity` becomes a value wherever a harness is named:

- a soul's `launch.harness` (`docs/soul.schema.json`);
- `oats-local.yaml`'s launch configurations (`harness`) and `souls.launch` (`launchPreference`);
- `--harness` on spawn, start, restart, `launch-config` and `soul launch set`;
- a schedule's and a trigger's `harness`, and a remote server's spawn;
- `oats version --json` `harnesses`.

The value is the product's name, as `claude`, `codex` and `pi` are. The executable it runs is `agy`,
looked up as every harness's executable is; a launch configuration's `executable` can name another.

**What an older kernel does with it.** It refuses before it creates anything (as found in the
build, against the kernel before this change):

| Where the name appears | An older kernel answers |
|---|---|
| `oats spawn --harness antigravity` | `E_UNSUPPORTED_HARNESS`: `unknown harness "antigravity" (pi\|claude\|codex)` |
| `soul launch set`, `session start\|restart`, `launch-config preview` with `--harness antigravity` | `E_BAD_ARGS`: `--harness must be one of pi, claude, codex` |
| `instance suggest-name --harness antigravity` | `E_BAD_ARGS`: `--harness must be one of pi\|claude\|codex` |
| a committed soul's `launch.harness` | its workspace read skips the soul (`E_WORKSPACE_SCHEMA`: `…#/launch/harness: expected one of "pi", "claude", "codex"`), so the soul isn't offered |
| `oats-local.yaml` (`launch-configs`, `souls.launch`) | `E_WORKSPACE_SCHEMA` for the whole file: every command that reads it refuses |
| this machine's `~/.oats/config/launch-configs.yaml` | `E_LAUNCH_CONFIG_INVALID`: `needs harness: one of pi, claude, codex` |
| a schedule or trigger spec | its harness-list refusal |

An older kernel's message can't change, so the release notes carry the remedy: **a soul or a
configuration that names `antigravity` needs the patch release that ships it (0.70.9) or later on every machine that spawns it.**
Until then, keep the name on the host that runs `agy` (its own `oats-local.yaml`, or `--harness`)
rather than in a committed soul. An older
Desktop shows the raw value `antigravity` with no mark.

## 2. Waiting on a person: what holds an automated keystroke

**What the probe found.** `agy` has hooks, in `<home>/.agents/hooks.json`, but:

- no hook fires when a dialog opens;
- a refused dialog fires nothing at all: no `PostToolUse`, no `PostInvocation`, no `Stop`;
- the permission dialog's preselected answer is "1. Yes, run command", and the trust question's is
  "Yes, I trust this folder", so an Enter approves either one;
- a workspace `PreToolUse` hook that prints `{}` denies the tool call ("tool call denied by
  pre-tool hook"), although the docs say such a hook fails open. Empty output lets it through.

So no hook-built claim can cover this harness's dialogs, and this change installs no hooks.

**What the screen shows.** The probe read these states from the pane's visible text:

| Screen | Reading |
|---|---|
| a selector dialog: "Requesting permission for: … Run this command?", "Do you trust the contents of this project?", or any `↑/↓ Navigate` list | dialog open |
| the input line holds text (`> half typed draft`), and the idle hint `? for shortcuts` is gone | a person is typing |
| footer `esc to cancel` with no dialog | a turn is running; typed input is queued and runs as the next prompt |
| empty input line and `? for shortcuts` | idle |

**In 0.70.9** nothing reads the screen. The host wake broker holds messages back only on states an
`agy` tmux home never reads (it inspects `unknown`), and a scheduled wake holds only on a
`permission` or `question` claim, which no hook writes for an `agy` home. So mail, chat and
scheduled wakes alike are typed whenever the session runs: onto a dialog, whose Enter confirms the
preselected Yes, and onto a person's draft, which is submitted with them. A claim set by hand
(`oats instance waiting set --producer <id> --reason permission|question --home <home>`) holds as on
any tmux home, until it is cleared or the session starts again. The proposal below closes this in
0.70.10.

**The proposal** (contract; 0.70.10):

1. **`oats session input` refuses over an Antigravity dialog or draft.** For a home whose harness is
   `antigravity`, the kernel captures the pane's visible screen under the input's existing
   serialization, immediately before the paste. It refuses `E_SESSION_PROMPT_OPEN` with nothing
   typed (no paste, no Enter) when the screen shows a dialog or a non-empty input line. This extends
   the existing tmux refusal (feature `session-input-permission-refusal`) from a held `permission`
   claim to what this harness's screen shows. It adds no new code. A screen the kernel doesn't
   recognize is refused the same way (fail closed): a new `agy` version that repaints its screen
   holds delivery and is reported (point 4), rather than typing into something unknown. New feature
   word: `session-input-screen-refusal`.
2. **`oats session inspect`'s `state` for an Antigravity tmux home** uses the words session providers
   already answer: `blocked` (dialog or draft), `working` (a turn running), `idle` (empty prompt). Any
   other screen answers `unknown`, as every tmux home answers today. This adds values to a tmux home's
   `state`. The aweb host wake broker already understands them: it defers mail on `working` and
   `blocked`, and a refused input keeps the mail pending, with no change in aweb. Every client that
   reads `state` must take `idle`, `working` and `blocked` for a tmux home, as it does for a provider
   home.
3. **`wakeHold` for an Antigravity home answers `on-screen`**, a new value. The kernel's scheduled
   wake holds while the screen reads `blocked`, through the same check as point 1, and is held,
   never dropped, as a claim holds it. `wakeHold` today is `on-claims`, `not-exposed` or `unknown`,
   so a client that knows only those must read any other value as `unknown`.
4. **Readiness** warns `antigravity-screen-unrecognized` when the last screen read matched none of
   the known shapes, naming the `agy` version, so a delivery the kernel holds doesn't go unexplained.

**As built** (0.70.10):

- **The reading** (`lib/antigravity-screen.mjs`, `antigravityScreenReading`) is of the visible
  screen only (`tmux capture-pane -p`, no history and no joined lines), as the fixtures were
  recorded: `dialog` when a dialog's words show anywhere on it (`Requesting permission for:`,
  `Run this command?`, the trust question, `↑/↓ Navigate`); `draft` when the input line, the text row
  above the footer, holds anything but its mode's hint, above a footer `agy` draws (`? for
  shortcuts`, `esc to cancel`, or the status fields alone, as under a draft); `idle` and `working`
  with an empty input line above `? for shortcuts` and `esc to cancel`; anything else is
  unrecognised. The permission dialog and a draft typed mid-turn were recorded for this build.
- **The input** reads it under its lock, after the claims and before any key, the Enter for a paste
  an earlier input left unsubmitted included. Its refusal carries `details.screen`: `dialog`,
  `draft` or `unrecognized`. It reads it again once the paste has settled, just before the Enter
  (`antigravityPastedReading`; the expert's decision after review round 1): the input box holding
  the input's text alone, all whitespace aside, or `agy`'s placeholder for it, or an idle or working
  screen, takes the Enter. `agy` 1.5.26 shows a paste of 30 lines as `[Pasted text #N +30 lines]`
  and one of 1500 characters as `[Pasted text #N 1500 chars]`; 10 lines and 500 characters show as
  text (seen live). Anything else sends no Enter and refuses `E_SESSION_PROMPT_OPEN` with
  `details.unsubmitted: true` (a scheduled wake's `held.unsubmitted`): the text is left in the
  line, never cleared, so the next input finds a draft and refuses, and delivery waits until a
  person answers the dialog and sends or clears the line.
- **A scheduled wake** is held by that refusal: the run is `skipped`, `waiting-on-you`, pending,
  with `held: {since, claimReason: null, producer: null, screen, unsubmitted?}` and one `wake-held` event, as a
  claim's hold is recorded. There is no read ahead of the input's own.
- **Chat while working:** the broker defers only mail on `working`, so a chat, a waiting sender's
  included, is typed mid-turn, and `agy` queues a line typed mid-turn and runs it as the next prompt
  (probe). On `blocked` the input's own refusal holds chat as well as mail.
- **Inspect** reads the screen of an `agy` tmux home whose harness runs, in `oats session inspect`'s
  own answer only; a read that fails leaves `unknown`. It records nothing. The kernel's other
  readers of a session (`oats status`, the stop and retire plans, whose revisions hash its state,
  an upgrade's check, a scheduled wake's look) read `unknown`, as before, so a screen that moves
  between a plan and its apply doesn't make the plan stale.
- **Readiness** reads the last screen an input read, which the kernel keeps beside the input's lock,
  outside the home. The version it names is what `agy` answers to `--version` when readiness is
  read, the executable taken from the host's side only (the home's antigravity launch configuration
  in the deployment or on this machine, else `agy` on PATH), never from the home's own record, which
  its agent can write. The version that drew the screen can't be read from the pane.
- **One feature word**, `session-input-screen-refusal`. `wakeHold: "on-screen"` and inspect's new
  states need none: a client reads a `wakeHold` it doesn't know as `unknown`, and takes `idle`,
  `working` and `blocked` as it does from a provider home.

What this doesn't cover is in section 6.

**Revised in 0.70.11: two questions, not a recorded layout.** `agy` updated itself from 1.5.26 to
1.5.27 on 9 December 2026 and drew a background-tasks panel (`● …` rows between rules) between the
input box and the footer, and two more status fields (`· 2 task(s) · /tasks`). The 0.70.10 reading
took the last two text rows as the input line and the footer and pinned the status row's shape, so
every wake and input to every `agy` home was refused `antigravity-screen-unrecognized`. The decision:
check neither the version nor the screen's layout, only the input state: is a person typing, or is
agy asking for an option? So, as built in 0.70.11:

- **Only two questions before any key, whichever `agy` drew the screen.** A dialog's words anywhere
  (`dialog`), or text other than its mode's hint in `agy`'s input box (`draft`), refuse as before.
  The input box is found by its structure: the lowest run of rows between two rule rows of the
  screen's full rule width whose first text row is `>` (`antigravityInputBox`). A sent message in
  the conversation has the same shape under a shorter rule (60 columns), so it is never taken for
  the box when the box is not on the screen (in a pane of 60 columns or fewer it can be: it then
  reads `draft`, which refuses). Panels below it, its status fields and its footer are no
  condition: an empty input line is typed onto (`idle` and `working` where the footer is one `agy`
  is known to draw, else `empty`, which inspect answers as `unknown`). A mode hint in `agy`'s form
  (`<Name> mode: … (shift+tab to cycle)`) is read as a hint, so a new mode does not read as a draft.
  So is a known hint a narrow pane wraps over rows or cuts short with `...` or `…` (`agy` 1.5.29
  in 67 columns), whitespace aside, once its start reaches past the mode's name.
- **No input box at all refuses** (`unrecognized`): an overlay such as `/tasks`, the sign-in frame,
  another program. An Enter there could pick something nobody saw; the wake waits and goes in once
  the box is back. Readiness's `antigravity-screen-unrecognized` and inspect's `unknown` keep their
  codes and meanings; their words now say "no dialog and no input line".
- **The second look** asks the same two questions of the same box.
- **A wake refused after its text was typed** (`held.unsubmitted`) ends: its text stays in `agy`'s
  line for the person's Enter and is not typed again, since the person may send that line (one
  delivery only). Any other held wake stays pending, without expiry, and is typed once at the first
  tick that finds the input line empty again; one pending wake stands for every later due minute of
  its job, so a draft left for hours costs one late wake, never a pile.
- **Callers of `oats session input`:** `E_SESSION_PROMPT_OPEN` with `details.unsubmitted: true`
  means delivered to the line, don't send again; without it, nothing was typed, send again later.
  The aweb host wake broker's handling of that refusal (it pauses the home today) is aw's, outside
  this repository.
- **The trust question** is still matched exactly against recorded entries (a selector whose Enter
  trusts a directory); only its status row may now hold `/` and any number of fields. 1.5.27 asks it
  in the same words.

Rejected: *recording 1.5.27's layout beside 1.5.26's.* It fixes today's screen and breaks at the
next panel `agy` adds; the protection lives in the two questions, not in the layout.


**Rejected:**

- *Hook-built claims, as for Claude Code:* there is no event for a dialog, and nothing marks a
  refused one closed.
- *Writing a claim from a screen read:* a claim is a producer's report that outlives the screen.
  Reading the screen at the moment of the keystroke is the fact itself.
- *Changing the broker:* out of scope (nothing goes to aweb), and unnecessary: the kernel's refusal
  is the broker's path already.

## 3. Trust, and the user state every Antigravity home shares

`agy` has no switch for another config directory. Every Antigravity home therefore shares the
launching user's:

- **sign-in:** the OS keychain;
- **user settings:** `~/.gemini/antigravity-cli/settings.json`, including its `trustedWorkspaces`
  list, plus its conversations, transcripts (`brain/`), `history.jsonl` and logs under
  `~/.gemini/antigravity-cli/`;
- **user-global skills:** `~/.agents/skills`, `~/.gemini/config/skills` and `agy`'s built-ins, read
  beside the home's own `.agents/skills`;
- **the binary itself,** which updates itself in place in the background.

**Trust.** `agy` asks "Do you trust the contents of this project?" once for each new directory. The
entry is the exact path: a trusted parent doesn't cover a child, so every new home asks. The kernel
answers it at the home's first launch through its launch-prompt controller: one Enter, sent only
while the screen is the recorded trust question for the home (a fixture beside Claude's
development-channel confirmation). The screen carries the path, which `agy` wraps at any
character, and a status row it paints in stages (mode · model · effort), so the match is the
recorded dialog with all whitespace removed, plus at most one status row: the entry's enumerated
tolerance (`lib/launch-prompt-fixtures/README.md`). `agy` then writes its own entry. **The kernel
never edits that file.** `--dangerously-skip-permissions` (yolo) does not skip the question: a
yolo spawn in a live deployment (`agy` 1.5.26) was asked it and the controller answered it, the
same way as without yolo.

The question doesn't hold the first turn back: `agy` runs the `-i` prompt behind it, and the
answer to the task's first prompt was already on screen when the Enter landed in the recordings.

The controller watches every tmux start of an Antigravity home, not only the first: `agy`'s
session screen, idle or with a turn running (`esc to cancel`, no dialog, an empty input line), ends
the start with no key.

| | Adds to the user's state | Retire takes back |
|---|---|---|
| a spawn's first launch | one `trustedWorkspaces` entry, the path `agy` was started in as tmux gave it (written by `agy`); a conversation, its transcript and history lines | nothing |
| the first start of a home reached through a symlink | a second entry, its real path (a start runs `agy` there) | nothing |
| each later start | conversation data | nothing |

Retire leaves the trust entry. Removing it would mean OATS editing a file it doesn't own, under
`agy`'s own writes. A home path is never reused (instance names are never reused), so a stale entry
trusts a directory that no longer exists. Conversations and transcripts stay, as for every other
harness's own history. Both are listed in the limits.

## 4. The launch

`agy [--model <id>] [--dangerously-skip-permissions] [-i <task prompt>]`, started in the home:

- **Instructions:** `agy` reads `AGENTS.md` in its start directory natively. No flag or setting is
  needed. With no Git repository around the home, it reads no parent's `AGENTS.md`.
- **Skills:** it reads `<home>/.agents/skills/` natively, where every home already has them.
- **Model:** `--model`, in `agy`'s own words (`agy models` lists them). Absent, the account's
  default is used. A bare id is passed as it is: the kernel doesn't ask `agy models`, which asks
  Google's service for the account's list, at every launch. Given an id it doesn't list (a Claude
  id, say), `agy` 1.5.26 runs the account's default model, shown only in its banner and status row
  (seen live).
- **Yolo:** `--dangerously-skip-permissions`, only on the explicit opt-in.
- **Task:** `-i` starts the session with a prompt.
- **Running:** `agy` is a plain non-shell process in the pane. Inspect's harness-agnostic check
  already reads it as running, with no change.
- **A lost session** starts a fresh conversation (resume unproven), as Codex does.
- **No native start is recorded:** `packages/record` knows no transcript location of `agy`'s, so an
  `agy` launch runs without its recorder, and transcript capture finds none of its conversations.
- **Authentication** is `agy`'s own: the person signs in once, natively. OATS handles no credential.
- **Naming** (Amendment 2, on the project owner's word): `agy` has no naming call and is never run
  to name. `oats instance suggest-name` and `--suggest-name` on a spawn's preview and apply name an
  antigravity instance through Claude Code's naming call (`haiku`), run with this machine's Claude
  launch (its claude default launch configuration, else plain `claude`), never the antigravity
  launch's. With no usable claude the name is numbered with that call's own reason; codex keeps
  `unsupported-harness`.

## 5. Desktop

`antigravity` joins the client's harness list and names ("Antigravity"), with a mark: an original
OATS drawing, as Codex's is (`harness-marks/README.md`), and theme colours. It is the smallest change
that lets the Desktop pick and show the new harness, with a mark for it, on the owner's request.

## 6. Not covered (the honest list)

- **A kernel before 0.70.10** reads no screen: on 0.70.9 a message or a scheduled wake can answer
  an open `agy` dialog (preselected Yes) or be submitted with a person's draft (section 2, "In
  0.70.9"). A repainted trust question or session screen ends the start `blocked` there as here.
- **The read-to-Enter window.** The screen is read again just before the Enter, so the window is
  the milliseconds between that read and the Enter: a dialog `agy` opens in them, or a key a person
  presses, is still met by the Enter (a dialog's preselected Yes). It is not zero.
- **A pasted text left in the line.** An input refused after its paste (`details.unsubmitted`)
  leaves its text in `agy`'s input line. If a person then sends the line, and the caller sends the
  text again, it arrives twice; a scheduled wake is retried by rule, so word wake messages so that
  receiving one twice is harmless.
- **Typing by other routes.** Any tool that types into the pane without `oats session input` is not
  covered.
- **Screen reading is versioned evidence.** It holds for the screens recorded from `agy` 1.5.26. A
  new `agy` that draws them otherwise ends its start `blocked` and has every input refused, with
  readiness `antigravity-screen-unrecognized` naming its version, rather than typed into. Then the
  fixtures need updating.
- **A screen with a dialog's words in it** (an agent's reply, or a sent message, that quotes `Run
  this command?`, say) reads `blocked` while they show, and every input is refused `dialog`. `agy`
  echoes each sent line into its transcript, so an input that quotes them holds the home once it
  is sent, until the words scroll off; nothing the kernel does scrolls them, since its refusal
  stops every input that could: a person, or the agent's own work, has to. Failing closed is the
  choice. Only an input's own text, alone in the input box at the read before its Enter, is not
  searched for them.
- **Shared user state** (section 3): the sign-in, the settings and trust list, the user's personal
  skills seen by every agent, and conversation history, shared across homes and with the person's
  own `agy` use. A retire leaves the trust entry and the history.
- **The binary updates itself** under a running deployment. A launch pin's check can't hold it.
- **Activity on the roster:** `activity` stays `null`, as for Codex. The screen reading feeds
  delivery and inspect, not the roster or `oats status`.
- **Transcripts:** `agy` keeps them under the user's `~/.gemini`; OATS records no native start for
  an `agy` launch, and transcript capture finds none.
- **Model ids** (section 4): a bare id `agy` doesn't list is passed, and `agy` runs its default.
- **Yolo** is the mode for an unattended agent that takes messages: the default mode stops at every
  permission dialog, where its messages wait for a person, and auto mode blocks the network `aw`
  needs. It does not skip the trust question (section 3).
- **Permission prompts and auto mode:** in `agy`'s default mode an unattended agent stops at every
  permission dialog until a person answers. Its auto mode runs commands in its own sandbox instead
  (network blocked). Without `--yolo`, which mode a home runs in is the person's `agy` setting, not
  OATS's.
