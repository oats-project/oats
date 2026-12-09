// Omarchy's Super+C and Super+V in a terminal (renderer/super-clipboard.mjs): Omarchy sends a window it does not tag
// as a terminal Ctrl+C and Ctrl+V for them, with no trace of Super on the event. While Super is held, the terminal
// copies the selection and pastes, and sends the program nothing; without Super, Ctrl+C is still the interrupt and
// Ctrl+V still its byte. The key path is pressed in a real xterm.js Terminal (the installed @xterm/xterm), with the
// events Chromium gives on Linux: Super's own keydown, the compositor's Ctrl+C with metaKey false, Super's keyup.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM, VirtualConsole } from "jsdom";
import { SUPER_KEYS, superClipboardChord, superClipboardKey, trackSuperKey } from "../renderer/super-clipboard.mjs";
import { terminalOptions, terminalKeyDecision } from "../renderer/terminal-tab.mjs";
import { letThrough, matchEvent, registerAction, resetAllBindings, setBinding } from "../renderer/keybindings.mjs";

const XTERM = readFileSync(createRequire(import.meta.url).resolve("@xterm/xterm"), "utf8");
const PKG = join(dirname(fileURLToPath(import.meta.url)), "..");

// What Chromium on Linux reports: Super's press and release, and the chords as the compositor sends them.
const SUPER_DOWN = { key: "Meta", code: "MetaLeft", keyCode: 91, metaKey: true };
const SUPER_UP = { key: "Meta", code: "MetaLeft", keyCode: 91, metaKey: false };
const CTRL_DOWN = { key: "Control", code: "ControlLeft", keyCode: 17, ctrlKey: true };
const CTRL_C = { key: "c", code: "KeyC", keyCode: 67, ctrlKey: true };
const CTRL_V = { key: "v", code: "KeyV", keyCode: 86, ctrlKey: true };

test("superClipboardChord: Ctrl+C is copy and Ctrl+V is paste only while Super is held", () => {
  assert.equal(superClipboardChord(CTRL_C, true), "copy");
  assert.equal(superClipboardChord(CTRL_V, true), "paste");
  assert.equal(superClipboardChord({ ...CTRL_C, key: "C" }, true), "copy", "Caps Lock on");
  assert.equal(superClipboardChord({ ...CTRL_C, metaKey: true }, true), "copy", "metaKey is not read");
  for (const held of [false, undefined, null, "yes"]) {
    assert.equal(superClipboardChord(CTRL_C, held), null, `held ${held}: Ctrl+C is the program's`);
    assert.equal(superClipboardChord(CTRL_V, held), null, `held ${held}: Ctrl+V is the program's`);
  }
  assert.equal(superClipboardChord({ ...CTRL_C, shiftKey: true }, true), null, "Ctrl+Shift+C is terminal.copySelection's");
  assert.equal(superClipboardChord({ ...CTRL_V, shiftKey: true }, true), null, "Ctrl+Shift+V is Chromium's paste already");
  assert.equal(superClipboardChord({ ...CTRL_C, altKey: true }, true), null);
  assert.equal(superClipboardChord({ key: "c", code: "KeyC" }, true), null, "no Ctrl");
  assert.equal(superClipboardChord({ key: "x", code: "KeyX", ctrlKey: true }, true), null, "Super+X is not taken");
  assert.equal(superClipboardChord({ key: "a", code: "KeyA", ctrlKey: true }, true), null);
  assert.equal(superClipboardChord(null, true), null);
  assert.equal(superClipboardChord({ ctrlKey: true }, true), null, "no key");
});

/** A window to track Super in, with a field inside it: what each key reads at the field (bubble phase). */
function trackedWindow(t) {
  const dom = new JSDOM(`<textarea></textarea>`);
  t.after(() => dom.window.close());
  const { window } = dom;
  const tracker = trackSuperKey(window);
  t.after(() => tracker.dispose());
  const field = window.document.querySelector("textarea");
  const seen = [];
  field.addEventListener("keydown", () => seen.push(tracker.held()));
  const key = (type, init) => field.dispatchEvent(new window.KeyboardEvent(type, { bubbles: true, cancelable: true, ...init }));
  return { window, tracker, field, seen, key };
}

test("trackSuperKey: Super's press holds it, the compositor's chords keep it, Super's release ends it", t => {
  const { tracker, seen, key } = trackedWindow(t);
  assert.equal(tracker.held(), false);
  key("keydown", SUPER_DOWN);
  assert.equal(tracker.held(), true);
  key("keydown", CTRL_C); key("keyup", CTRL_C);
  key("keydown", CTRL_V); key("keyup", CTRL_V);
  assert.deepEqual(seen, [true, true, true], "each key's own handler reads the state already current (capture phase)");
  assert.equal(tracker.held(), true, "the chords' keyups do not end it");
  key("keyup", SUPER_UP);
  assert.equal(tracker.held(), false);
  key("keydown", CTRL_C);
  assert.equal(seen.at(-1), false, "a Ctrl+C after Super's release is the program's");
});

test("trackSuperKey: each name Chromium has given Super holds it", t => {
  const { tracker, key } = trackedWindow(t);
  for (const name of SUPER_KEYS) {
    key("keydown", { key: name });
    assert.equal(tracker.held(), true, name);
    key("keyup", { key: name });
    assert.equal(tracker.held(), false, name);
  }
});

test("trackSuperKey fails safe: a missed release ends at the next key pressed without Super, Ctrl itself included", t => {
  const { tracker, seen, key } = trackedWindow(t);
  key("keydown", SUPER_DOWN);
  // Super's keyup never arrives. The person then presses a real Ctrl+C: Ctrl goes down first, without Super.
  key("keydown", CTRL_DOWN);
  assert.equal(tracker.held(), false, "Ctrl pressed without Super ends it");
  key("keydown", CTRL_C);
  assert.equal(seen.at(-1), false, "so that Ctrl+C is still the interrupt");
  key("keydown", SUPER_DOWN);
  key("keydown", { key: "a", code: "KeyA", keyCode: 65 });
  assert.equal(tracker.held(), false, "any other key without Super ends it");
  // A key pressed with Super down (Ctrl while Super is held) keeps it.
  key("keydown", SUPER_DOWN);
  key("keydown", { ...CTRL_DOWN, metaKey: true });
  assert.equal(tracker.held(), true, "a key with Super still down keeps it");
});

test("trackSuperKey: the window losing focus ends it; an element's blur does not; dispose stops tracking", t => {
  const { window, tracker, field, key } = trackedWindow(t);
  key("keydown", SUPER_DOWN);
  field.dispatchEvent(new window.FocusEvent("blur"));
  assert.equal(tracker.held(), true, "a field losing focus inside the window");
  window.dispatchEvent(new window.FocusEvent("blur"));
  assert.equal(tracker.held(), false, "Super+1 to another workspace: the release lands elsewhere");
  key("keydown", SUPER_DOWN);
  tracker.dispose();
  assert.equal(tracker.held(), false);
  key("keydown", SUPER_DOWN);
  assert.equal(tracker.held(), false, "no listener after dispose");
});

/** A real xterm with the shell's key path in front of it (shell.mjs interceptKey, behind terminal-tab.mjs's
 * handler), on Linux, with the window's Super tracker. What xterm sends the program, and the copies made. */
function terminal(t) {
  const virtualConsole = new VirtualConsole(); // jsdom has no canvas: xterm's measuring falls back, quietly
  const dom = new JSDOM(`<div id="host"></div>`, { runScripts: "outside-only", pretendToBeVisual: true, virtualConsole });
  t.after(() => dom.window.close());
  const { window } = dom;
  window.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
  window.eval(XTERM); // navigator.platform is empty in jsdom: xterm evaluates keys as on Linux
  const term = new window.Terminal(terminalOptions({ fontSize: 15, fontFamily: "monospace", fontWeight: "normal", theme: {} }));
  term.open(window.document.getElementById("host"));
  t.after(() => term.dispose());
  const superKey = trackSuperKey(window);
  t.after(() => superKey.dispose());
  const copies = [], ran = [];
  resetAllBindings();
  t.after(() => resetAllBindings());
  const interceptKey = (ev) => {
    if (superClipboardKey(ev, superKey.held(), { copy: () => copies.push(ev.key), letThrough })) return true;
    if (!matchEvent(ev, { isMac: false, insideTerminal: true })) return false;
    ran.push(ev.key);
    return true;
  };
  term.attachCustomKeyEventHandler(event => !terminalKeyDecision(event, interceptKey).handled);
  const textarea = window.document.querySelector(".xterm-helper-textarea");
  let sent = [];
  term.onData(data => sent.push(data));
  const press = (type, init) => {
    sent = [];
    const e = new window.KeyboardEvent(type, { bubbles: true, cancelable: true, ...init });
    textarea.dispatchEvent(e);
    return { data: sent.join(""), prevented: e.defaultPrevented, event: e };
  };
  return { press, copies, ran };
}

test("a terminal on Linux: Super+C copies and sends nothing, so the agent is not interrupted", t => {
  const { press, copies } = terminal(t);
  press("keydown", SUPER_DOWN);
  const down = press("keydown", CTRL_C);
  assert.equal(down.data, "", "no ^C reaches the program");
  assert.equal(down.prevented, true, "the browser's own copy is not run as well");
  assert.deepEqual(copies, ["c"], "the selection is copied, once, on keydown");
  const up = press("keyup", CTRL_C);
  assert.equal(up.data, "");
  assert.deepEqual(copies, ["c"], "not again on keyup");
  press("keyup", SUPER_UP);
  assert.equal(press("keydown", CTRL_C).data, "\x03", "a Ctrl+C without Super is still the interrupt");
  assert.deepEqual(copies, ["c"]);
});

test("a terminal on Linux: Super+V sends nothing and leaves the paste to the browser; no action takes it", t => {
  const { press, ran } = terminal(t);
  // A user's own binding of Ctrl+V to an action that works in a terminal would otherwise take it.
  const off = registerAction({ id: "app.palette", label: "Palette", context: "global", run: () => {} });
  t.after(off);
  setBinding("app.palette", "Ctrl+V");
  press("keydown", SUPER_DOWN);
  const down = press("keydown", CTRL_V);
  assert.equal(down.data, "", "no ^V reaches the program");
  assert.equal(down.prevented, false, "Chromium's paste into xterm's input runs, as for Ctrl+Shift+V");
  assert.equal(matchEvent(down.event, { isMac: false }), null, "the window's keymap listener takes nothing either");
  assert.deepEqual(ran, []);
  press("keyup", SUPER_UP);
  assert.equal(press("keydown", CTRL_V).data, "", "without Super, the user's Ctrl+V binding is the keymap's again");
  assert.deepEqual(ran, ["v"]);
});

test("a terminal on Linux: without Super, Ctrl+V is still the program's byte", t => {
  const { press } = terminal(t);
  assert.equal(press("keydown", CTRL_V).data, "\x16");
  press("keydown", SUPER_DOWN);
  press("keydown", CTRL_DOWN); // Super's release was missed; a real Ctrl press ends the held state
  assert.equal(press("keydown", CTRL_V).data, "\x16");
});

test("the shell wires it: the window's tracker on Linux only, and the chords before the keymap in a terminal", () => {
  const src = readFileSync(join(PKG, "renderer/shell.mjs"), "utf8");
  assert.match(src, /const superKey = navigator\.platform\.includes\("Linux"\) \? trackSuperKey\(window\) : null;/);
  const intercept = src.slice(src.indexOf("interceptKey: (ev) => {"), src.indexOf("interceptKey: (ev) => {") + 1200);
  const clip = intercept.indexOf("superClipboardKey(ev, superKey?.held(), {"), keymap = intercept.indexOf("matchEvent(ev, { insideTerminal: true })");
  assert.ok(clip > 0 && keymap > clip, "Super+C and Super+V are decided before the keymap");
  assert.match(intercept, /copy: \(\) => copyTerminalSelection\(term, writeClipboard, clipboardRefused\), letThrough,/);
});
