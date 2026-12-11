## Fixed

- **`agy` sessions in a narrow pane start, wake and take messages again,
  whichever `agy` version runs.** In a pane narrower than its hint, `agy`
  cuts the hint in its empty input line short (`agy` 1.5.29 in 67 columns
  shows `Auto mode: edits & safe commands auto-approved (shift+tab to ...`).
  OATS read that as a person's draft, so a start timed out after the
  workspace-trust question and every wake and `oats session input` was
  refused. A known mode hint wrapped over rows, or cut short with `...` or
  `…` once it names its mode, is now read as the hint. A person's draft
  still refuses. Upgrade the CLI on each machine that runs an `agy` session;
  no respawn is needed.
