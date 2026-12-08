## Upgrade

- **A soul or a configuration that names the harness `antigravity` needs this
  release on every machine that spawns it.** An older kernel refuses it, and
  its message can't name the remedy:
  - a committed soul's `launch.harness: antigravity`: the older kernel's
    workspace read skips that soul, with the problem `E_WORKSPACE_SCHEMA`
    `souls/<soul>/soul.yaml#/launch/harness: expected one of "pi", "claude",
    "codex", got "antigravity"`, so it offers no such soul and `oats spawn`
    refuses it as unknown (`E_SOUL_UNKNOWN`);
  - `oats-local.yaml` naming it, in a launch configuration's `harness` or in
    `souls.launch`: `E_WORKSPACE_SCHEMA`, `oats-local.yaml at <path> is
    invalid: /launch-configs/<name>/harness: expected one of "pi", "claude",
    "codex", got "antigravity"` (or `/souls/launch/<key>/harness`), for every
    command that reads that file;
  - a launch configuration in this machine's
    `~/.oats/config/launch-configs.yaml`: `E_LAUNCH_CONFIG_INVALID`, `… needs
    harness: one of pi, claude, codex`;
  - `oats spawn --harness antigravity`: `E_UNSUPPORTED_HARNESS`, `unknown
    harness "antigravity" (pi|claude|codex)`; `oats soul launch set`, `oats
    session start|restart` and `oats launch-config preview` with `--harness
    antigravity`: `E_BAD_ARGS`, `--harness must be one of pi, claude, codex`
    (`soul launch set` adds `(got "antigravity")`); `oats instance suggest-name
    --harness antigravity`: `E_BAD_ARGS`, `--harness must be one of
    pi|claude|codex`;
  - a schedule's `harness`: `E_SCHEDULE_INVALID`, `harness: pi, claude or
    codex`; a trigger's `spawn.harness`: `E_TRIGGER_INVALID`,
    `spawn.harness: pi, claude or codex`; a server-routed start's
    `--harness`: `E_BAD_ARGS`, `harness must be pi, claude or codex`.

  Until every machine that reads a workspace runs this release, keep the name
  out of its committed souls: name it on the machine that runs `agy`, in its
  own `oats-local.yaml` or with `--harness`. An older Desktop shows the raw
  value `antigravity`.

## Added

- **The Antigravity CLI as a harness, `antigravity`** (#2158). Google's
  terminal agent for individual accounts, whose executable is `agy`, is a
  value wherever a harness is named: `--harness` on spawn, start, restart,
  `launch-config` and `soul launch set`; a soul's `launch.harness`; a launch
  configuration's `harness` and `souls.launch` in `oats-local.yaml`; a
  schedule's and a trigger's `harness`; a server-routed start; and `oats
  version --json` `harnesses`. `agy` is looked up on PATH as every harness's
  executable is, and a missing one is `E_HARNESS_UNAVAILABLE` naming it. The
  launch, in the home, is `agy [--model <id>] [--dangerously-skip-permissions]
  -i <task prompt>`: `agy` reads the home's `AGENTS.md` and `.agents/skills`
  itself, its own model ids pass bare (another provider's `provider/id` passes
  no `--model`), and yolo is `--dangerously-skip-permissions`. No hook is
  installed in the home. `agy`'s first-launch question, `Do you trust the
  contents of this project?`, is answered by the launch-prompt controller with
  one Enter, only while the screen is the recorded question for that home
  (`agy` 1.5.26, `lib/launch-prompt-fixtures/antigravity-trust.json`); `agy`
  writes its own entry, and OATS never reads or writes its settings. Every
  tmux start of such a home is watched: `agy`'s session screen ends the start
  with no key, and any other screen ends it `blocked` with no key and the home
  retained, as for Claude (`E_SPAWN_INCOMPLETE`, readiness `launch-prompt`). A
  lost session starts fresh (`resume-unproven`), and the status row's
  `activity` stays `null`, as for Codex. A suggested name (`oats instance
  suggest-name`, `--suggest-name`) comes from Claude Code's naming call, run
  with this machine's Claude launch (`naming.harness` `claude`); `agy` is never
  run to name, and with no usable claude the name is numbered. The answer's record,
  `launchPrompts.answers[].class`, takes a new value,
  `antigravityWorkspaceTrust`, beside `awebDevelopmentChannel`; the private
  launch evidence takes the pair `completed` / `session-screen`. What every
  Antigravity home shares (the user's sign-in, settings and trust list,
  skills, history and self-updating binary) and what this does not cover
  (input typed into an `agy` pane, which reads no screen yet; whether yolo
  skips the trust question, not checked; transcript capture) are in
  [the Antigravity CLI](../souls-and-instances.md#the-antigravity-cli-antigravity).
