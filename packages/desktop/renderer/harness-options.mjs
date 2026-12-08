import { HARNESSES } from '../../client/harness-names.mjs';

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
