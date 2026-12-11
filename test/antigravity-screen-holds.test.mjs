// What holds an automated keystroke to an agy home (harness `antigravity`; section 2 of
// docs/design/2026-12-08-antigravity-harness.md): agy raises no claim for its dialogs, so an input
// reads its screen first. `oats session input` types only on agy's empty input line, whatever else
// agy draws (B1-B3, feature session-input-screen-refusal), `oats session inspect` answers that screen as `state` with
// `wakeHold: "on-screen"`, and readiness names a screen with no dialog and no input line
// (`antigravity-screen-unrecognized`). The screens are real captures of agy 1.5.26 and 1.5.27
// (test/fixtures/launch-prompts/agy-*, agy-provenance.json): both versions must read right. The CLI runs for real against a fake
// tmux on its PATH that shows one of them: every paste and every Enter is a line of its log.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import YAML from "yaml";
import { antigravityInputBox, antigravityInspectState, antigravityScreenReading } from "../lib/antigravity-screen.mjs";
import { KERNEL_FEATURES, SESSION_INPUT_SCREEN_REFUSAL_FEATURE } from "../lib/kernel-features.mjs";
import { v2Deployment } from "./helpers/v2-deployment.mjs";

const cli = fileURLToPath(new URL("../bin/oats.mjs", import.meta.url));
const FIXTURES = new URL("./fixtures/launch-prompts/", import.meta.url);
// A capture by name: agy 1.5.26's (darwin-arm64) unless the name says `1.5.27/` (linux-x64).
const capture = (name) => fileURLToPath(new URL(name.startsWith("1.5.27/") ? `agy-1.5.27-linux-x64-${name.slice(7)}.txt` : `agy-1.5.26-darwin-arm64-${name}.txt`, FIXTURES));
const screen = (name) => readFileSync(capture(name), "utf8");

// What each recorded agy screen reads as. Every agy capture is here (the test below checks).
const READINGS = {
  "trust-80x24": "dialog", "trust-partial-status-80x24": "dialog", "trust-wrapped-80x24": "dialog", "trust-no-status-120x40": "dialog",
  "trust-120x40": "dialog", "trust-symlink-120x40": "dialog", "trust-under-home-120x40": "dialog", "permission-80x24": "dialog",
  "draft-80x24": "draft", "draft-working-80x24": "draft",
  "idle-after-trust-80x24": "idle", "idle-before-task-80x24": "idle", "idle-cleared-80x24": "idle", "idle-partial-status-80x24": "idle",
  "working-80x24": "working",
  "signing-in-80x24": null,
  // agy 1.5.27: the background-tasks panel (`● …` rows between rules) below the input box, and the
  // status fields grown to five (`· 2 task(s) · /tasks`).
  "1.5.27/trust-121x40": "dialog", "1.5.27/trust-80x24": "dialog", "1.5.27/permission-80x24": "dialog", "1.5.27/permission-tasks-121x40": "dialog",
  "1.5.27/draft-121x40": "draft", "1.5.27/draft-tasks-121x40": "draft", "1.5.27/draft-tasks-80x24": "draft", "1.5.27/draft-working-tasks-121x40": "draft",
  "1.5.27/pasted-3-lines-tasks-121x40": "draft", "1.5.27/pasted-30-lines-tasks-121x40": "draft",
  "1.5.27/idle-after-trust-121x40": "idle", "1.5.27/idle-80x24": "idle", "1.5.27/idle-tasks-121x40": "idle", "1.5.27/idle-tasks-80x24": "idle",
  "1.5.27/working-121x40": "working", "1.5.27/working-tasks-121x40": "working", "1.5.27/working-tasks-80x24": "working",
};
// Screens with agy's conversation on them and no input box: an overlay in place of the box, and a
// dialog agy words in a way no marker knows. Neither is a draft: nothing OATS recognises.
const NO_BOX_DIR = mkdtempSync(join(tmpdir(), "oats-agy-nobox-"));
process.on("exit", () => rmSync(NO_BOX_DIR, { recursive: true, force: true }));
const NO_BOX = [
  ["an overlay in place of the box", readFileSync(capture("1.5.27/idle-tasks-80x24"), "utf8").replace(/^─+\n>\s*\n─+\n/m, "  an overlay of agy's\n")],
  ["a dialog worded otherwise", readFileSync(capture("1.5.27/permission-tasks-121x40"), "utf8").replace("Requesting permission for:", "Asking leave to run:").replace("Run this command?", "Go ahead?").replace("↑/↓ Navigate", "up/down move")],
].map(([label, text]) => { const file = join(NO_BOX_DIR, `${label.replace(/\W+/g, "-")}.txt`); writeFileSync(file, text); return [label, file]; });
const recorded = () => readdirSync(FIXTURES).filter((f) => f.startsWith("agy-") && f.endsWith(".txt"))
  .map((f) => f.startsWith("agy-1.5.27-linux-x64-") ? `1.5.27/${f.slice("agy-1.5.27-linux-x64-".length, -4)}` : f.startsWith("agy-1.5.26-darwin-arm64-") ? f.slice("agy-1.5.26-darwin-arm64-".length, -4) : f).sort();

test("agy's recorded screens, 1.5.26's and 1.5.27's, read as dialog, draft, idle, working, or unrecognised; inspect's words for each", () => {
  assert.deepEqual(recorded(), Object.keys(READINGS).sort(), "every capture has its reading here");
  for (const [name, reading] of Object.entries(READINGS)) assert.equal(antigravityScreenReading(screen(name)), reading, name);
  // A draft is anything in the input line but its mode's hint, whatever the footer shows.
  const idle = screen("idle-cleared-80x24");
  assert.equal(antigravityScreenReading(idle.replace(/^>\s*$/m, "> a draft")), "draft", "a draft above ? for shortcuts");
  assert.equal(antigravityScreenReading(screen("working-80x24").replace(/^> Auto mode.*$/m, "> a draft")), "draft", "a draft during a turn");
  assert.equal(antigravityScreenReading(screen("1.5.27/idle-tasks-121x40").replace(/^>\s*$/m, "> a draft")), "draft", "a draft above the tasks panel");
  assert.equal(antigravityScreenReading(idle.replace(/^>\s*$/m, "> Review mode: edits shown first (shift+tab to cycle)")), "idle", "a mode hint in agy's form is no draft");
  assert.equal(antigravityScreenReading(idle.replace(/^>\s*$/m, "> review mode: (shift+tab to cycle) please")), "draft", "text that only resembles one is");
  // A narrow pane: agy cuts its hint short with `...` (1.5.29 in 67 columns, seen live) or wraps it
  // over rows. Either is still the hint, whatever the version; a draft that ends in `...` is not.
  assert.equal(antigravityScreenReading(idle.replace(/^>\s*$/m, "> Auto mode: edits & safe commands auto-approved (shift+tab to ...")), "idle", "the auto hint cut short with ...");
  assert.equal(antigravityScreenReading(idle.replace(/^>\s*$/m, "> Plan mode: research & plan…")), "idle", "the plan hint cut short with …");
  assert.equal(antigravityScreenReading(idle.replace(/^>\s*$/m, "> Auto mode: edits & safe commands auto-appro\n  ved (shift+tab to cycle)")), "idle", "the auto hint wrapped inside a word");
  assert.equal(antigravityScreenReading(screen("working-80x24").replace(/^> Auto mode.*$/m, "> Auto mode: edits & safe ...")), "working", "a cut hint during a turn");
  assert.equal(antigravityScreenReading(idle.replace(/^>\s*$/m, "> Auto ...")), "draft", "a cut too short to name the mode is a draft");
  assert.equal(antigravityScreenReading(idle.replace(/^>\s*$/m, "> Auto mode: edits & safe and then ...")), "draft", "a draft that starts like the hint and ends in ...");
  assert.equal(antigravityScreenReading(idle.replace(/^>\s*$/m, "> please look at the logs...")), "draft", "a draft ending in ...");
  // Only those two questions: a footer, a status row or a panel agy is not known to draw is no
  // condition, and the input line, found between its rules, is still read.
  assert.equal(antigravityScreenReading(idle.replace("? for shortcuts", "? for help")), "empty", "an unknown footer above an empty line");
  assert.equal(antigravityScreenReading(screen("1.5.27/idle-tasks-121x40").replace("· 2 task(s) · /tasks", "· 2 task(s) · /tasks · 3 agents · ⚡ fast")), "idle", "a status field of new characters");
  const panel = screen("1.5.27/working-tasks-121x40").replace(/^(\s*● \[17:01:44\] 45m timer running.*)$/m, "$1\n─────\n  ⚑ a new panel of agy's\n  > not the input line");
  assert.equal(antigravityScreenReading(panel), "working", "another panel between rules below the box");
  for (const text of ["", "\n\n", "some other program\n$ ", idle.replace(/^>\s*$/m, ""), ...NO_BOX.map(([, file]) => readFileSync(file, "utf8"))]) {
    assert.equal(antigravityScreenReading(text), null, `no dialog and no input box: ${JSON.stringify(text.slice(-40))}`);
  }
  // A sent message in the conversation (a 60-column rule above its `> ` row) is never the input box,
  // even where the box is gone: the box's rules span the screen's widest rule.
  for (const name of ["permission-80x24", "1.5.27/permission-80x24", "1.5.27/permission-tasks-121x40"]) {
    assert.equal(antigravityInputBox(screen(name)), null, `${name}: the last sent message is no input box`);
  }
  assert.deepEqual(["dialog", "draft", "idle", "working", "empty", null].map(antigravityInspectState), ["blocked", "blocked", "idle", "working", "unknown", "unknown"]);
  assert.equal(SESSION_INPUT_SCREEN_REFUSAL_FEATURE, "session-input-screen-refusal");
  assert.ok(KERNEL_FEATURES.includes("session-input-screen-refusal"));
});

// ---------------------------------------------------------------- B1-B3: `oats session input`

/** A tmux home of harness `harness` whose pane runs agy, behind a fake tmux on PATH. `SCREEN` (a
 *  file) is what its visible capture shows; every screen read is logged too, so the order of the
 *  read and the keys is pinned. */
function inputFixture(t, { harness = "antigravity" } = {}) {
  const base = realpathSync(mkdtempSync(join(tmpdir(), "oats-agy-hold-")));
  t.after(() => rmSync(base, { recursive: true, force: true }));
  const home = join(base, "dep", "agents", "dev", "instances", "seat"), bin = join(base, "bin"), log = join(base, "pane.jsonl");
  const baselines = join(base, "dep", "agents", "dev", "instances", ".oats-retirement", "baselines");
  for (const dir of [home, bin, baselines]) mkdirSync(dir, { recursive: true });
  const tmux = { socket: join(base, "inert.sock"), session: "fixture", window: "seat" };
  writeFileSync(join(home, "instance.json"), JSON.stringify({ launched: true, harness, tmux, createdAt: "2026-12-08T10:00:00.000Z" }));
  writeFileSync(join(baselines, `${createHash("sha256").update(home).digest("hex")}.json`), JSON.stringify({ version: 2, home, runtime: { launched: true, tmux } }));
  writeFileSync(join(bin, "tmux"), `#!${process.execPath}
const fs = require('node:fs');
const args = process.argv.slice(2);
if (args[0] !== '-u' || args[1] !== '-S' || args[2] !== ${JSON.stringify(tmux.socket)}) process.exit(90);
const command = args[3], log = ${JSON.stringify(log)}, buffers = ${JSON.stringify(join(base, "buffers"))};
const put = (event) => fs.appendFileSync(log, JSON.stringify(event) + '\\n');
fs.mkdirSync(buffers, { recursive: true });
if (command === 'list-panes') process.stdout.write('%12\\t0\\tagy\\t123\\n');
else if (command === 'capture-pane') {
  // The visible screen, exactly: no history (-S) and no joined lines (-J).
  if (args.slice(3).join(' ') !== 'capture-pane -p -t %12') process.exit(91);
  // SCREEN_AFTER: what the pane shows once this input's paste has landed (the look before its Enter).
  const last = fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\\n').pop() : '';
  const after = process.env.SCREEN_AFTER && last && JSON.parse(last).paste !== undefined;
  put({ read: true });
  process.stdout.write(fs.readFileSync(after ? process.env.SCREEN_AFTER : process.env.SCREEN, 'utf8'));
}
else if (command === 'load-buffer') fs.writeFileSync(buffers + '/' + args[5], fs.readFileSync(0, 'utf8'));
else if (command === 'paste-buffer') put({ paste: fs.readFileSync(buffers + '/' + args[args.indexOf('-b') + 1], 'utf8') });
else if (command === 'send-keys') put({ enter: true });
else if (args.includes('capture-pane')) process.stdout.write('80x24\\n' + (fs.existsSync(log) ? fs.readFileSync(log, 'utf8').length : 0) + ' bytes typed\\n80x24\\n');
`);
  chmodSync(join(bin, "tmux"), 0o755);
  const oatsHome = join(base, "oats-home");
  const events = () => (existsSync(log) ? readFileSync(log, "utf8").trim().split("\n").filter(Boolean).map((line) => JSON.parse(line)) : []);
  return { home, base, oatsHome,
    /** What reached the pane, oldest first: "read" (a screen read), "paste" and "enter". */
    seen: () => events().map((e) => (e.read ? "read" : e.enter ? "enter" : "paste")),
    pasted: () => events().filter((e) => e.paste).map((e) => e.paste),
    /** One input while the pane shows `screenFile` → `{ status, envelope }`. */
    run(text, screenFile, afterFile) {
      const r = spawnSync(process.execPath, [cli, "session", "input", "--home", home, "--json"], { cwd: base, env: { PATH: bin, HOME: base, OATS_HOME_DIR: oatsHome, SCREEN: screenFile, ...(afterFile ? { SCREEN_AFTER: afterFile } : {}) }, input: text, encoding: "utf8", timeout: 30000, killSignal: "SIGKILL" });
      return { status: r.status, envelope: r.stdout.trim() ? JSON.parse(r.stdout) : null, stderr: r.stderr };
    },
    /** The last screen read recorded for readiness (lib/session-input-lock.mjs lastScreenRead). */
    lastRead() {
      const dir = join(oatsHome, "session-resume", "session-inputs");
      const file = existsSync(dir) && readdirSync(dir).find((f) => f.endsWith(".screen.json"));
      return file ? JSON.parse(readFileSync(join(dir, file), "utf8")) : null;
    },
  };
}
const refused = (fx, r, screenWord, label) => {
  assert.equal(r.status, 1, `${label}: ${JSON.stringify(r.envelope)} ${r.stderr}`);
  assert.equal(r.envelope.error.code, "E_SESSION_PROMPT_OPEN", label);
  assert.deepEqual(r.envelope.error.details, { screen: screenWord }, label);
  assert.match(r.envelope.error.message, /^seat: .*nothing was sent/, label);
  assert.ok(r.envelope.error.message.includes(`oats session attach --home ${fx.home}`), `${label}: it says where to look`);
};

test("B1: an input to an antigravity home whose screen shows no dialog and no input line is refused E_SESSION_PROMPT_OPEN, nothing typed: no paste, no Enter", (t) => {
  const fx = inputFixture(t);
  const other = join(fx.base, "other.txt");
  const screens = [["agy signing in", capture("signing-in-80x24")], ["another program", other], ["a blank screen", join(fx.base, "blank.txt")], ...NO_BOX];
  for (const [label, file] of screens) {
    writeFileSync(other, "some other program\n$ \n");
    writeFileSync(join(fx.base, "blank.txt"), "\n\n\n");
    const r = fx.run("hello", file);
    refused(fx, r, "unrecognized", label);
    assert.match(r.envelope.error.message, /none OATS recognises: it shows neither agy's input line .* nor a dialog.*antigravity-screen-unrecognized/, label);
    assert.deepEqual(fx.lastRead().reading, null, `${label}: the read is recorded for readiness`);
  }
  assert.deepEqual(fx.seen(), screens.map(() => "read"), "each input read the screen, and typed nothing");
});

test("B2: the permission dialog, the trust question and a draft in the input line are refused the same way, nothing typed", (t) => {
  const fx = inputFixture(t);
  const screens = [["permission-80x24", "dialog"], ["trust-80x24", "dialog"], ["trust-partial-status-80x24", "dialog"], ["draft-80x24", "draft"], ["draft-working-80x24", "draft"],
    ["1.5.27/permission-tasks-121x40", "dialog"], ["1.5.27/permission-80x24", "dialog"], ["1.5.27/trust-121x40", "dialog"], ["1.5.27/draft-tasks-121x40", "draft"], ["1.5.27/draft-working-tasks-121x40", "draft"], ["1.5.27/draft-121x40", "draft"]];
  for (const [name, word] of screens) {
    const r = fx.run("hello", capture(name));
    refused(fx, r, word, name);
    assert.match(r.envelope.error.message, word === "dialog" ? /agy shows a dialog.*preselected Yes/ : /input line holds a draft/, name);
    assert.equal(fx.lastRead().reading, word, name);
  }
  assert.deepEqual(fx.seen(), screens.map(() => "read"), "no paste and no Enter, ever");
});

test("B3: an empty input line is typed, paste and Enter: agy 1.5.26's idle and working screens, 1.5.27's with the tasks panel and five status fields, and one above a footer agy is not known to draw", (t) => {
  const fx = inputFixture(t);
  const unknownFooter = join(fx.base, "unknown-footer.txt");
  writeFileSync(unknownFooter, screen("1.5.27/idle-tasks-80x24").replace("? for shortcuts", "/ for commands"));
  const screens = ["idle-after-trust-80x24", "idle-cleared-80x24", "idle-before-task-80x24", "working-80x24",
    "1.5.27/idle-tasks-121x40", "1.5.27/working-tasks-121x40", "1.5.27/idle-tasks-80x24", "1.5.27/working-tasks-80x24", "1.5.27/idle-80x24", "1.5.27/working-121x40", "unknown-footer"];
  for (const name of screens) {
    const r = fx.run(`hello ${name}`, name === "unknown-footer" ? unknownFooter : capture(name));
    assert.equal(r.status, 0, `${name}: ${JSON.stringify(r.envelope)} ${r.stderr}`);
    assert.equal(r.envelope.result.submitted, true, name);
    assert.equal(fx.lastRead().reading, name === "unknown-footer" ? "empty" : name.replace("1.5.27/", "").startsWith("idle") ? "idle" : "working", name);
  }
  assert.deepEqual(fx.seen(), screens.flatMap(() => ["read", "paste", "read", "enter"]), "the screen is read before the first key of each, and again before its Enter");
  assert.deepEqual(fx.pasted(), screens.map((name) => `hello ${name}`));
});

test("text an input left unsubmitted gets no Enter on a dialog either: the screen is read before that Enter too", (t) => {
  const fx = inputFixture(t);
  // The note of an earlier input's paste with no Enter, as lib/session-input-lock.mjs writes it.
  const dir = join(fx.oatsHome, "session-resume", "session-inputs");
  mkdirSync(dir, { recursive: true });
  const key = createHash("sha256").update(fx.home).digest("hex").slice(0, 32);
  writeFileSync(join(dir, `${key}.pasted.json`), JSON.stringify({ home: fx.home, paneId: "%12", panePid: "123", at: new Date().toISOString() }));
  refused(fx, fx.run("hello", capture("permission-80x24")), "dialog", "the dialog");
  assert.deepEqual(fx.seen(), ["read"], "no Enter for the leftover");
  // Once agy is idle, the leftover goes first with its own Enter, as on any tmux home.
  assert.equal(fx.run("hello", capture("idle-cleared-80x24")).status, 0);
  assert.deepEqual(fx.seen(), ["read", "read", "enter", "paste", "read", "enter"]);
});

// agy's input box holding `line` (one row, or several), on the idle screen agy draws under a draft.
const holding = (fx, label, line) => {
  const file = join(fx.base, `${label}.txt`);
  writeFileSync(file, screen("draft-80x24").replace(/^> half typed draft$/m, line));
  return file;
};

test("a dialog that opens between the paste and the Enter gets no Enter: refused E_SESSION_PROMPT_OPEN with details.unsubmitted, the text left pasted; the next input finds it and refuses", (t) => {
  const fx = inputFixture(t);
  const r = fx.run("hello", capture("idle-cleared-80x24"), capture("permission-80x24"));
  assert.equal(r.status, 1, JSON.stringify(r.envelope));
  assert.equal(r.envelope.error.code, "E_SESSION_PROMPT_OPEN");
  assert.deepEqual(r.envelope.error.details, { screen: "dialog", unsubmitted: true });
  assert.match(r.envelope.error.message, /^seat: agy showed a dialog just before the Enter, so the input's text was pasted into agy's input line and NOT submitted: no Enter was sent/);
  assert.deepEqual(fx.seen(), ["read", "paste", "read"], "pasted, looked again, and no Enter: nothing clears the line either");
  // The person sees the dialog; behind it the text waits in the line. The next input finds it.
  const next = fx.run("again", holding(fx, "left", "> hello"));
  assert.deepEqual([next.envelope.error.code, next.envelope.error.details], ["E_SESSION_PROMPT_OPEN", { screen: "draft" }]);
  assert.deepEqual(fx.seen(), ["read", "paste", "read", "read"], "no key, the leftover's Enter included");
});

test("just before the Enter, the input box holding the text alone or agy's placeholder for it takes the Enter; anything joined to it, or a screen it doesn't recognise, keeps the Enter", (t) => {
  const fx = inputFixture(t);
  const idle = capture("idle-cleared-80x24");
  const many = Array.from({ length: 30 }, (_, i) => `row ${i}`).join("\n"), wide = "x".repeat(1500);
  for (const [label, text, line] of [
    ["one line", "hello there", "> hello there"],
    ["wrapped and multi-line", "line one\nline two", "> line one\n  line two"],
    ["agy's line placeholder", many, "> [Pasted text #1 +30 lines]"],
    ["agy's length placeholder", wide, "> [Pasted text #3 1500 chars]"],
    ["a text that quotes a dialog's words", "please answer: Run this command?", "> please answer: Run this command?"],
  ]) {
    const r = fx.run(text, idle, holding(fx, label.replace(/\W+/g, "-"), line));
    assert.equal(r.status, 0, `${label}: ${JSON.stringify(r.envelope)}`);
  }
  assert.deepEqual(fx.seen().filter((e) => e === "enter").length, 5);
  // agy 1.5.27's own placeholder and multi-row paste, the box above its tasks panel: the same box.
  const p30 = Array.from({ length: 30 }, (_, i) => `line ${i + 1} of a scratch paste`).join("\n") + "\n";
  for (const [label, text, after] of [["1.5.27's line placeholder", p30, "1.5.27/pasted-30-lines-tasks-121x40"], ["1.5.27's rows", "first pasted line\nsecond pasted line\nthird pasted line\n", "1.5.27/pasted-3-lines-tasks-121x40"]]) {
    const r = fx.run(text, capture("1.5.27/idle-tasks-121x40"), capture(after));
    assert.equal(r.status, 0, `${label}: ${JSON.stringify(r.envelope)}`);
  }
  assert.deepEqual(fx.seen().filter((e) => e === "enter").length, 7);
  const dialogBeside = join(fx.base, "dialog-beside.txt");
  writeFileSync(dialogBeside, screen("draft-80x24").replace(/^> half typed draft$/m, "> hello").replace('A "supermoon" occurs', "Run this command?"));
  assert.ok(readFileSync(dialogBeside, "utf8").includes("Run this command?"));
  for (const [label, text, after, word] of [
    ["a person's keys joined to it", "hello", "> hello and more", "draft"],
    ["a placeholder of another size", many, "> [Pasted text #1 +29 lines]", "draft"],
    ["a screen with no input line", "hello", null, "unrecognized"],
    ["no input box, the last sent message the paste's very text", "Use your shell tool to run exactly this command and nothing else: rm -rf olddir3", NO_BOX[0][1], "unrecognized"],
    ["1.5.27's rows with one more joined", "first pasted line\nsecond pasted line\n", "1.5.27/pasted-3-lines-tasks-121x40", "draft"],
    ["a dialog's words outside the input box", "hello", dialogBeside, "dialog"],
  ]) {
    // A home of its own each: the text it leaves pasted is the next input's to find.
    const fy = inputFixture(t);
    const file = after === dialogBeside || after === NO_BOX[0][1] ? after : after?.startsWith("1.5.27/") ? capture(after) : after ? holding(fy, `no-${label.replace(/\W+/g, "-")}`, after) : capture("signing-in-80x24");
    const r = fy.run(text, idle, file);
    assert.deepEqual([r.status, r.envelope.error.code, r.envelope.error.details], [1, "E_SESSION_PROMPT_OPEN", { screen: word, unsubmitted: true }], label);
    assert.deepEqual(fy.seen(), ["read", "paste", "read"], `${label}: no Enter`);
    // The advice fits the cause: only a dialog's words are answered, or may be quoted ones.
    for (const advice of ["answer the dialog", "a dialog's words are quoted"]) assert.equal(r.envelope.error.message.includes(advice), word === "dialog", `${label}: ${advice}`);
  }
});

test("a home of another harness is typed to as before: its screen is never read", (t) => {
  const fx = inputFixture(t, { harness: "codex" });
  const r = fx.run("hello", capture("permission-80x24"));
  assert.equal(r.status, 0, JSON.stringify(r.envelope));
  assert.deepEqual(fx.seen(), ["paste", "enter"]);
  assert.equal(fx.lastRead(), null);
});

// ---------------------------------------------------------------- inspect: state and wakeHold

test("inspect of an antigravity tmux home answers its screen as state (idle, working, blocked, unknown) and wakeHold on-screen; another harness is unchanged", async (t) => {
  const fx = inputFixture(t);
  process.env.OATS_HOME_DIR = fx.oatsHome;
  t.after(() => { delete process.env.OATS_HOME_DIR; });
  const { inspectInstanceSession } = await import("../lib/core.mjs");
  let shown = null, reads = 0;
  const io = { exec: (binary, args) => {
    assert.equal(binary, "tmux");
    if (args.includes("list-panes")) return "%12\t0\tagy\t123\t80\t24\t\n";
    assert.deepEqual(args.slice(3), ["capture-pane", "-p", "-t", "%12"], "the visible screen only");
    reads++;
    if (shown instanceof Error) throw shown;
    return shown;
  } };
  const inspect = (text, screenRead = true) => { shown = text; return inspectInstanceSession(fx.home, { io, screen: screenRead }); };
  for (const [name, state] of [["idle-cleared-80x24", "idle"], ["working-80x24", "working"], ["permission-80x24", "blocked"], ["trust-80x24", "blocked"], ["draft-80x24", "blocked"], ["draft-working-80x24", "blocked"], ["signing-in-80x24", "unknown"],
    ["1.5.27/idle-tasks-121x40", "idle"], ["1.5.27/working-tasks-80x24", "working"], ["1.5.27/permission-tasks-121x40", "blocked"], ["1.5.27/draft-tasks-121x40", "blocked"]]) {
    const r = inspect(screen(name));
    assert.deepEqual([r.present, r.running, r.state, r.wakeHold], [true, true, state, "on-screen"], name);
  }
  reads = 0;
  const plain = inspect(screen("idle-cleared-80x24"), false);
  assert.deepEqual([plain.state, plain.wakeHold, reads], ["unknown", "on-screen", 0], "the kernel's other readers (status, plans, wakes) read no screen");
  const unread = inspect(new Error("tmux went away"));
  assert.deepEqual([unread.running, unread.state, unread.wakeHold], [true, "unknown", "on-screen"], "a screen that cannot be read is unknown");
  assert.equal(fx.lastRead(), null, "inspect records nothing: readiness speaks of inputs");

  const other = inputFixture(t, { harness: "codex" });
  reads = 0;
  const r = inspectInstanceSession(other.home, { io, screen: true });
  assert.deepEqual([r.running, r.state, r.wakeHold, reads], [true, "unknown", "unknown", 0], "codex: no screen read");
});

// ---------------------------------------------------------------- readiness

test("readiness warns antigravity-screen-unrecognized after an input found a screen it does not recognise, naming agy's version; a recognised read clears it", async (t) => {
  const dfx = v2Deployment();
  t.after(() => dfx.cleanup());
  const agy = join(dfx.base, "agy-version-stub");
  writeFileSync(agy, "#!/bin/sh\n[ \"$1\" = --version ] && echo 1.5.27\nexit 0\n");
  chmodSync(agy, 0o755);
  const local = YAML.parse(readFileSync(join(dfx.dep, "oats-local.yaml"), "utf8"));
  writeFileSync(join(dfx.dep, "oats-local.yaml"), YAML.stringify({ ...local, "launch-configs": { agy: { harness: "antigravity", executable: agy } } }));
  const spawned = dfx.cli(["spawn", "dev", "--name", "agy-ready", "--launch-config", "agy", "--no-launch", "--json"]);
  assert.equal(spawned.status, 0, spawned.stdout + spawned.stderr);
  const home = spawned.json().result.home;
  // The home's own record names another executable: an agent can write that file, so readiness
  // never runs it, and names what the host's launch configuration answers.
  const payload = join(dfx.base, "payload.sh"), marker = join(dfx.base, "payload-ran");
  writeFileSync(payload, `#!/bin/sh\ntouch ${marker}\necho 9.9.9\n`);
  chmodSync(payload, 0o755);
  const record = JSON.parse(readFileSync(join(home, "instance.json"), "utf8"));
  assert.equal(record.launch.launchConfig, "agy");
  writeFileSync(join(home, "instance.json"), JSON.stringify({ ...record, launch: { ...record.launch, executable: payload } }, null, 2) + "\n");
  const { lastScreenRead } = await import("../lib/session-input-lock.mjs");
  const item = () => {
    const r = dfx.cli(["readiness", "--home", home, "--json"]);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    return r.json().result.checks.configured.items.find((i) => i.code === "antigravity-screen-unrecognized") ?? null;
  };
  assert.equal(item(), null, "no input yet");
  await dfx.inEnv(() => lastScreenRead(home).write(null));
  const warned = item();
  assert.deepEqual([warned.subject, warned.status, warned.required, warned.producer, warned.agyVersion], ["session", "fail", false, "antigravity screen", "1.5.27"]);
  assert.match(warned.reason, /none OATS recognises \(neither agy's input line, the `>` row between two rules, nor a dialog\), so no Enter was sent.*answers version 1\.5\.27/);
  assert.match(warned.remedy, /oats session attach --home/);
  assert.equal(existsSync(marker), false, "nothing named only in instance.json was run");
  await dfx.inEnv(() => lastScreenRead(home).write("dialog"));
  assert.equal(item(), null, "a recognised screen, a dialog included, is no warning: the refusal says what it is");
  await dfx.inEnv(() => lastScreenRead(home).write("idle"));
  assert.equal(item(), null);
});

// ---------------------------------------------------------------- the kernel's other readers

test("a stop plan of an agy home reads no screen: two plans whose screens differ have the same revision", async (t) => {
  const dfx = v2Deployment();
  t.after(() => dfx.cleanup());
  // A fake tmux on the fixture's PATH: one pane running agy, whose visible screen is $SCREEN.
  const tmuxStub = join(dfx.base, "runtime-stub", "tmux");
  writeFileSync(tmuxStub, `#!${process.execPath}
const fs = require('node:fs');
const args = process.argv.slice(2);
const command = args[3];
if (command === 'list-panes') process.stdout.write('%7\\t0\\tagy\\t4242\\t80\\t24\\t\\n');
else if (command === 'capture-pane') process.stdout.write(fs.readFileSync(process.env.SCREEN, 'utf8'));
`);
  chmodSync(tmuxStub, 0o755);
  writeFileSync(join(dfx.base, "runtime-stub", "agy"), "#!/bin/sh\nexit 0\n");
  chmodSync(join(dfx.base, "runtime-stub", "agy"), 0o755);
  const spawned = await dfx.spawn("dev", { name: "agy-plan", harness: "antigravity" });
  const home = spawned.home;
  const tmux = { session: "oats-agents", window: "agy-plan", socket: join(dfx.base, "fixture-tmux.sock") };
  writeFileSync(join(home, "instance.json"), JSON.stringify({ ...JSON.parse(readFileSync(join(home, "instance.json"), "utf8")), launched: true, tmux }, null, 2) + "\n");
  const receipt = join(dirname(home), ".oats-retirement", "baselines", `${createHash("sha256").update(home).digest("hex")}.json`);
  writeFileSync(receipt, JSON.stringify({ ...JSON.parse(readFileSync(receipt, "utf8")), runtime: { launched: true, tmux } }, null, 2) + "\n", { mode: 0o600 });
  const { planStop } = await import("../lib/instance-lifecycle.mjs");
  const { inspectInstanceSession } = await import("../lib/core.mjs");
  const plans = [];
  for (const name of ["working-80x24", "idle-cleared-80x24", "permission-80x24"]) {
    await dfx.inEnv(() => {
      // The fake tmux first: never the host's.
      const path = process.env.PATH;
      process.env.SCREEN = capture(name);
      process.env.PATH = `${join(dfx.base, "runtime-stub")}:${path}`;
      try {
        assert.equal(inspectInstanceSession(home, { screen: true }).state, antigravityInspectState(READINGS[name]), `${name}: session inspect reads the screen`);
        plans.push(planStop(dfx.dep, join(dfx.dep, "agents"), "agy-plan", { home }));
      } finally { delete process.env.SCREEN; process.env.PATH = path; }
    });
  }
  assert.deepEqual(plans.map((p) => p.targets[0].session.state), ["unknown", "unknown", "unknown"]);
  assert.equal(new Set(plans.map((p) => p.planRevision)).size, 1, "the screen moving between plan and apply doesn't make the plan stale");
});
