## Upgrade

- **A client that reads `oats session inspect` must take `idle`, `working`
  and `blocked` as a tmux home's `state`, and `on-screen` as its
  `wakeHold`.** An `agy` home (harness `antigravity`) on tmux now answers
  them; before, every tmux home answered `unknown`. They are the words a
  session provider's home already answers; a client that doesn't know
  `on-screen` reads it as `unknown`, as the `wakeHold` contract says. A
  scheduled wake's `held` and the `wake-held` event's data take `screen` on
  such a home, with `claimReason` and `producer` both `null`, and
  `unsubmitted: true` on a run whose text was pasted and left in the line. An
  `E_SESSION_PROMPT_OPEN` refusal of such an input can carry
  `details.unsubmitted: true`, which means the text **was** pasted and left
  in the input line, not "nothing was sent". A machine that
  runs 0.70.9 still types onto `agy`'s dialogs and drafts: the holds below
  need this release on the machine that runs the session.

## Added

- **Nothing is typed onto an `agy` dialog or a person's draft** (feature
  `session-input-screen-refusal`). `agy` raises no claim for its dialogs, so
  `oats session input` to an `agy` home on tmux reads the pane's visible
  screen under the input's lock, before any key, and types only on `agy`'s
  idle or working screen with an empty input line. A dialog (the permission
  dialog, the trust question, any `↑/↓ Navigate` list), a draft in the input
  line, or a screen the kernel doesn't recognise is refused
  `E_SESSION_PROMPT_OPEN`, nothing typed, with `details.screen` `dialog`,
  `draft` or `unrecognized`. A dialog's words read as a dialog anywhere on the
  screen, a sent line that quotes them included, until they scroll off. The
  screen is read again just before the Enter:
  unless the input line then holds the input's text alone (or `agy`'s
  placeholder for a long paste), or the screen is idle or working, no Enter is
  sent and the refusal adds `details.unsubmitted: true`: the text was pasted
  and is left in the line, not submitted and not cleared, and inputs to that
  home wait until a person answers the dialog and sends or clears the line.
  Every caller meets it: a person, a client, and
  the aweb host wake broker's mail and chat. A scheduled wake is held on it
  as on a claim (`skipped`, `waiting-on-you`, pending, `held.screen`, one
  `wake-held` event), until the screen reads idle or working.
  `oats session inspect` answers such a home's screen as `state` (`idle`,
  `working`, `blocked`, else `unknown`) with `wakeHold: "on-screen"`, so the
  broker defers mail on `working` and `blocked`; `oats status` is unchanged.
  When an input finds a screen the kernel doesn't recognise, readiness warns
  `antigravity-screen-unrecognized` (`required: false`), naming the version
  the home's `agy` answers: a new `agy` that draws its screens otherwise holds
  every input, and says so, until its screens are recorded. The screens are
  recorded from `agy` 1.5.26, the permission dialog and a draft typed during
  a turn added
  ([the Antigravity CLI](../souls-and-instances.md#the-antigravity-cli-antigravity),
  [Input](../desktop-cli-api.md#input),
  [A held wake](../schedules.md#a-held-wake)).

## Documentation

- **An `agy` model id is passed as it is.** A soul's or a flag's bare model
  id goes to `agy` as `--model` whether `agy` lists it or not; given one it
  doesn't list (a Claude id, say), `agy` 1.5.26 starts on the account's
  default model and shows it only in its banner and status row
  ([the Antigravity CLI](../souls-and-instances.md#the-antigravity-cli-antigravity)).
