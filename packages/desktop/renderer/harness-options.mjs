import { HARNESSES } from '../../client/harness-names.mjs';

// The harnesses a form offers, and the one a read on this machine may name. Where a spawn or a start lands on another
// machine, the choices are still this kernel's list: the Desktop holds no host's harness list. A host whose kernel
// lacks an added harness refuses it before it creates anything (its harness-list refusal), and the dialog shows the
// host's own error.

/** The harnesses the Desktop's fixed Harness selects (the start dialog, the launch configuration editor, the schedule
 * form) have always written into their markup. They stay as they were. */
const FIXED = Object.freeze(['pi', 'claude', 'codex']);

/** The harnesses a fixed select offers beyond FIXED: each one the kernel's own list names (`cli.harnesses`, the
 * server's reading of `oats version --json` through harness-names.mjs `harnessList`), and `keep`, the value the form
 * is editing, so a stored value is shown as it is rather than silently dropped. An older kernel, whose list lacks a
 * newer harness, is never offered it. In HARNESSES order. */
export function addedHarnesses(cli, keep) {
  const listed = Array.isArray(cli?.harnesses) ? cli.harnesses : [];
  return HARNESSES.filter(h => !FIXED.includes(h) && (listed.includes(h) || h === keep));
}

/** Whether this machine's kernel may be asked with `harness` (the suggest-name read, which runs here even for a spawn
 * on another machine, with that host's default for the soul): one of FIXED, or an added harness its own list names. */
export const harnessTakenHere = (cli, harness) => FIXED.includes(harness) || addedHarnesses(cli).includes(harness);

/** Fill `select`'s added harness options (addedHarnesses) after its fixed ones, replacing any it added before, so a
 * reused form follows the kernel it now talks to. Each option's value and text are the harness's value, as the fixed
 * options' are. */
export function syncAddedHarnesses(select, cli, keep) {
  for (const option of [...select.querySelectorAll('option[data-added-harness]')]) option.remove();
  for (const harness of addedHarnesses(cli, keep)) {
    const option = select.ownerDocument.createElement('option');
    option.value = harness; option.textContent = harness; option.dataset.addedHarness = '';
    select.append(option);
  }
}
