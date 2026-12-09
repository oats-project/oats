## Fixed

- **Wakes and `oats session input` reach an `agy` home again after `agy`
  updates itself.** 0.70.10 typed only on `agy`'s idle or working screen as
  recorded from `agy` 1.5.26, so `agy` 1.5.27 (its background-tasks panel
  between the input box and the footer, and its status row grown to
  `· 2 task(s) · /tasks`) refused every scheduled wake and every input with
  `antigravity-screen-unrecognized`. The check before typing now asks two
  questions only, whichever `agy` version drew the screen: does a dialog ask
  for an option (any of its words anywhere on the screen), and does `agy`'s
  input line hold a person's draft? The input line is found by its
  structure, the `>` row between two rules, wherever `agy` draws other
  panels. Anything else is typed: an empty input line takes the input,
  whatever panels, status fields or footer `agy` shows. Nothing is ever typed
  on a dialog (`agy` preselects Yes, so an Enter would approve it) or on a
  person's draft. A screen with no input line at all (an overlay such as
  `/tasks`, the sign-in frame) is still refused, `details.screen:
  "unrecognized"`, and readiness's `antigravity-screen-unrecognized` now
  means exactly that. The second look just before the Enter asks the same two
  questions of the same box. A start's session screen and the trust
  question's status row read the same way, so a start no longer depends on
  them either. Captures of `agy` 1.5.27 (linux-x64) join 1.5.26's as
  fixtures, and both read right.
- **A wake refused after its text was typed stays in `agy`'s line for the
  person's Enter, and is not typed again.** When the look just before the
  Enter refuses (`held.unsubmitted: true`: a dialog opened, or a person typed,
  while the paste settled), the scheduled wake now ends (`pending: false`):
  the person may send that line, so typing it again would deliver it twice.
  0.70.10 kept it pending. Every other hold is unchanged: a wake held by a
  dialog or a draft stays pending, with no expiry, and is typed once, at the
  first tick that finds `agy`'s input line empty again.

## Documentation

- **What a caller does with `E_SESSION_PROMPT_OPEN`**
  ([Input](../desktop-cli-api.md#input)): with `details.unsubmitted: true`,
  treat it as delivered to the line and don't send it again; without it,
  nothing was typed, so send it again later.
