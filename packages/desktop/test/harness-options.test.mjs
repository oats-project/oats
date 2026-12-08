// The Desktop's fixed Harness selects (start dialog, launch configuration editor, schedule form) offer a harness newer
// than the three they always wrote (antigravity) only where the kernel's own list names it, or where the value the form
// edits already names it. In-memory only: no server, CLI or GUI.
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { addedHarnesses, syncAddedHarnesses, harnessTakenHere } from '../renderer/harness-options.mjs';
import { harnessList } from '../../client/harness-names.mjs';

const probe = harnesses => ({ features: ['harness'], harnesses });

test('an added harness is offered only where the kernel lists it, or kept where the form edits it', () => {
  const older = { harnesses: harnessList(probe(['pi', 'claude', 'codex'])) }, newer = { harnesses: harnessList(probe(['pi', 'claude', 'codex', 'antigravity'])) };
  assert.deepEqual(addedHarnesses(older), [], 'an older kernel is never offered antigravity');
  assert.deepEqual(addedHarnesses(newer), ['antigravity']);
  for (const cli of [null, undefined, {}, { harnesses: 'antigravity' }, { harnesses: null }]) assert.deepEqual(addedHarnesses(cli), [], String(cli));
  assert.deepEqual(addedHarnesses(older, 'antigravity'), ['antigravity'], 'a stored value is shown as it is, not silently dropped');
  for (const keep of ['opencode', 'pi', 'Antigravity', '', null]) assert.deepEqual(addedHarnesses(older, keep), [], `${keep}: only a known added harness is kept`);
  assert.deepEqual(addedHarnesses({ harnesses: ['antigravity', 'opencode'] }), ['antigravity'], 'a value this Desktop does not know is never offered');
});

test('a reused select follows the kernel it now talks to: the fixed options stay, the added ones are replaced', t => {
  const dom = new JSDOM('<select><option value="">Default</option><option>codex</option><option>claude</option><option>pi</option></select>');
  t.after(() => dom.window.close());
  const select = dom.window.document.querySelector('select'), values = () => [...select.options].map(o => [o.value, o.textContent]);
  const fixed = [['', 'Default'], ['codex', 'codex'], ['claude', 'claude'], ['pi', 'pi']];
  syncAddedHarnesses(select, { harnesses: ['pi', 'claude', 'codex', 'antigravity'] });
  assert.deepEqual(values(), [...fixed, ['antigravity', 'antigravity']]);
  syncAddedHarnesses(select, { harnesses: ['pi', 'claude', 'codex', 'antigravity'] });
  assert.deepEqual(values(), [...fixed, ['antigravity', 'antigravity']], 'never twice');
  syncAddedHarnesses(select, { harnesses: ['pi', 'claude', 'codex'] });
  assert.deepEqual(values(), fixed, 'gone when the kernel no longer lists it');
});

test('this kernel may be asked with a fixed harness always, and with an added one only where it lists it', () => {
  for (const harness of ['pi', 'claude', 'codex']) assert.equal(harnessTakenHere(null, harness), true, harness);
  assert.equal(harnessTakenHere({ harnesses: ['pi', 'claude', 'codex'] }, 'antigravity'), false);
  assert.equal(harnessTakenHere(null, 'antigravity'), false);
  assert.equal(harnessTakenHere({ harnesses: ['pi', 'claude', 'codex', 'antigravity'] }, 'antigravity'), true);
  for (const harness of ['opencode', '', null, undefined]) assert.equal(harnessTakenHere({ harnesses: ['opencode'] }, harness), false, String(harness));
});
