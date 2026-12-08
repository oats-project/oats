# The Antigravity CLI as a harness: `antigravity`

**Status:** sections 1, 3, 4 and 5 ship in 0.70.9: the name, the trust question at launch, the
launch with its naming, and the Desktop. Section 2's proposal is **not in 0.70.9**: on the project
owner's direct word the release goes out without waiting for the other side's answer on the
contract additions, and section 2 follows in a later release (what that leaves open: section 6).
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

**Not in 0.70.9.** The host wake broker holds messages back only on states an `agy` tmux home
never reads (it inspects `unknown`), and a scheduled wake holds only on a `permission` or
`question` claim, which no hook writes for an `agy` home (nothing reports its dialogs). So until the
proposal below ships, mail, chat and scheduled wakes alike are typed whenever the session runs, mid-turn included, and `agy` queues a line typed mid-turn and runs
it as the next prompt. A message or wake that arrives while a dialog is open can answer it: its Enter
confirms the selected option, preselected Yes unless the pasted text moved the selection; one that arrives on a person's draft is appended to it and submitted with it.
`--yolo` removes the permission dialogs. A claim set by hand (`oats instance waiting set`) holds as
on any tmux home: `permission` refuses every input, the broker's included, and `question` holds a
scheduled wake; nothing sets or clears one from the screen.

**The proposal** (contract, for a later release):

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

What this doesn't cover is in section 6.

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
  default is used.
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

- **Section 2 is not in 0.70.9.** Nothing holds a message or a scheduled wake back from an open
  `agy` dialog or a person's draft: it can answer the dialog (preselected Yes), or is appended to the
  draft and submitted with it. The items below about the screen read apply once section 2 ships.

- **The inspect-to-input window.** A key a person presses between the screen read and the paste is
  not seen. The read is done under the input's own serialization, immediately before the paste, so
  the window is milliseconds, but it is not zero.
- **Typing by other routes.** A person typing straight into the terminal while the broker's paste
  lands, and any tool that types into the pane without `oats session input`, are not covered.
- **Screen reading is versioned evidence.** It holds for the screens recorded from `agy` 1.5.26. A
  new `agy` that repaints is held (fail closed) and reported, not typed into. Then the fixtures need
  updating.
- **Shared user state** (section 3): the sign-in, the settings and trust list, the user's personal
  skills seen by every agent, and conversation history, shared across homes and with the person's
  own `agy` use. A retire leaves the trust entry and the history.
- **The binary updates itself** under a running deployment. A launch pin's check can't hold it.
- **Activity on the roster:** `activity` stays `null`, as for Codex. The screen reading feeds
  delivery, not the roster.
- **Transcripts:** `agy` keeps them under the user's `~/.gemini`; OATS records no native start for
  an `agy` launch, and transcript capture finds none.
- **Yolo** is the mode for an unattended agent that takes messages: the default mode stops at every
  permission dialog, which a message can answer while section 2 is not built, and auto mode
  blocks the network `aw` needs. It does not skip the trust question (section 3).
- **Permission prompts and auto mode:** in `agy`'s default mode an unattended agent stops at every
  permission dialog until a person answers (or a message answers it, above). Its auto mode runs
  commands in its own sandbox instead (network blocked). Without `--yolo`, which mode a home runs
  in is the person's `agy` setting, not OATS's.
