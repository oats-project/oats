// The Antigravity CLI (`agy`) as the harness `antigravity` (docs/design/2026-12-08-antigravity-harness.md):
// its name in every harness list and schema (A1, A6), its launch (A2), its workspace-trust question
// and session screens at launch (A3), a lost session's fresh start (A4) and running detection (A5).
// The agy screens are real captures of agy 1.5.26 (test/fixtures/launch-prompts/agy-*,
// agy-provenance.json); the pane and the process table are the inspector's own seam.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import Ajv2020 from "ajv/dist/2020.js";
import { FRESH_REASON } from "../lib/session-resume-contract.mjs";
import { LAUNCH_HARNESSES, describeLaunchCommand, harnessProcesses, inspectInstanceSession, renderLaunchRecipe, resolveLaunchSelection, resolveModelPreference, resumeConversation, startInstanceSession, stopInstanceSession, validateLaunchConfig } from "../lib/core.mjs";
import { antigravityTrustScreens, createLaunchPromptController } from "../lib/launch-prompts.mjs";
import { ANTIGRAVITY_TRUST_ENTRIES, antigravitySessionScreen, isAntigravityStatusRow, matchAntigravityTrust, validateAntigravityTrustEntries } from "../lib/antigravity-screen.mjs";
import { restartRemote } from "../lib/servers.mjs";
import { validateTrigger } from "../lib/triggers.mjs";
import { validateDefinition } from "../lib/schedule.mjs";
import { NAMING_CALLS, namingPrompt } from "../lib/instance-naming.mjs";
import YAML from "yaml";
import { v2Deployment } from "./helpers/v2-deployment.mjs";

const FIXTURES = new URL("./fixtures/launch-prompts/", import.meta.url);
const screen = (name) => readFileSync(new URL(`agy-1.5.26-darwin-arm64-${name}.txt`, FIXTURES), "utf8");
// The directories the captures were made in (agy-provenance.json): agy names its own in the question.
const CAPTURED = "/private/tmp/oats-agy-fixture/fresh";
const WORKSPACE = { home: `${CAPTURED}/home`, wide: `${CAPTURED}/wide`, wrapped: `${CAPTURED}/agents/oats-developer/instances/a-rather-long-instance-name-for-wrapping` };
const TRUST = [["trust-80x24", WORKSPACE.home], ["trust-partial-status-80x24", WORKSPACE.home], ["trust-wrapped-80x24", WORKSPACE.wrapped], ["trust-no-status-120x40", WORKSPACE.wide], ["trust-120x40", WORKSPACE.wide]];
const MODEL = "gemini-4-hydrogen-xhigh";

const fx = v2Deployment();
test.after(() => fx.cleanup());
// agy is looked up on PATH as every harness's executable is: the fixture's inert one.
writeFileSync(join(fx.base, "runtime-stub", "agy"), "#!/bin/sh\nexit 0\n");
chmodSync(join(fx.base, "runtime-stub", "agy"), 0o755);

// ---------------------------------------------------------------- A1, A6: the name

test("A1: every harness list takes antigravity, and a refusal names it among the choices", async () => {
  assert.ok(LAUNCH_HARNESSES.includes("antigravity"));
  assert.doesNotThrow(() => validateLaunchConfig("agy", { harness: "antigravity" }));
  assert.throws(() => validateLaunchConfig("agy", { harness: "antigravity2" }), (e) => e.code === "E_LAUNCH_CONFIG_INVALID" && e.message.includes("one of pi, claude, codex, antigravity"));
  assert.equal(resolveLaunchSelection({ launchConfigs: Object.create(null), agent: { harness: "claude" }, selection: { harness: "antigravity" } }).harness, "antigravity");
  assert.throws(() => resolveLaunchSelection({ launchConfigs: Object.create(null), agent: { harness: "antigravity2" }, selection: {} }), (e) => e.code === "E_UNSUPPORTED_HARNESS" && e.message.includes("(pi|claude|codex|antigravity)"));

  const trigger = (harness) => ({ id: "kb-review", enabled: true, kind: "trigger",
    on: { source: "github.pull_request", repo: "github.com/acme/knowledge", events: ["opened"], labels: ["okf-harvest"], base: "main", poll: "2m" },
    spawn: { soul: "reviewer", purpose: "review-pr-{number}", task: "Review {repo}#{number}.", harness } });
  assert.equal(validateTrigger(trigger("antigravity")).spawn.harness, "antigravity");
  assert.throws(() => validateTrigger(trigger("antigravity2")), (e) => e.code === "E_TRIGGER_INVALID" && e.field === "spawn.harness" && e.message.includes("antigravity"));

  const schedule = (harness) => ({ id: "digest", kind: "spawn", cron: "0 7 * * *", tz: "UTC", agent: "reviewer", task: "Digest.", harness });
  assert.equal(validateDefinition(fx.dep, schedule("antigravity"), { checkAgent: false }).harness, "antigravity");
  assert.throws(() => validateDefinition(fx.dep, schedule("antigravity2"), { checkAgent: false }), (e) => e.code === "E_SCHEDULE_INVALID" && e.field === "harness" && e.message.includes("antigravity"));

  // A remote start's harness is checked before the server is even looked up.
  assert.throws(() => restartRemote("no-such-server", { instance: "x", harness: "antigravity2" }), (e) => e.code === "E_BAD_ARGS" && e.message === "harness must be pi, claude, codex or antigravity");
  assert.throws(() => restartRemote("no-such-server", { instance: "x", harness: "antigravity" }), (e) => !/harness must be/.test(e.message), "antigravity passes the harness check");

  const version = fx.cli(["version", "--json"]).json();
  assert.deepEqual(version.harnesses, ["pi", "claude", "codex", "antigravity"]);
  for (const [argv, code] of [[["spawn", "dev", "--task", "x", "--harness", "nope", "--json"], "E_UNSUPPORTED_HARNESS"], [["soul", "launch", "set", "dev", "--harness", "nope", "--json"], "E_BAD_ARGS"]]) {
    const refused = fx.cli(argv).json();
    assert.equal(refused.ok, false, argv.join(" "));
    assert.equal(refused.error.code, code, argv.join(" "));
    assert.match(refused.error.message, /antigravity/, `${argv.join(" ")}: ${refused.error.message}`);
  }
});

test("A6: the soul and oats-local schemas take launch.harness antigravity and refuse antigravity2", () => {
  const ajv = new Ajv2020({ allErrors: true, strict: false, allowUnionTypes: true });
  const schema = (name) => ajv.compile(JSON.parse(readFileSync(new URL(`../docs/${name}.schema.json`, import.meta.url), "utf8")));
  const soul = schema("soul"), local = schema("oats-local");
  const soulDoc = (harness) => ({ schemaVersion: 2, name: "dev", description: "A developer.", work: "directory", launch: { harness, model: MODEL } });
  const localDoc = (harness) => ({ schemaVersion: 2, workspace: "github.com/acme/workspace",
    "launch-configs": { agy: { harness, executable: "agy" } }, souls: { launch: { dev: { harness, model: MODEL } } } });
  assert.equal(soul(soulDoc("antigravity")), true, JSON.stringify(soul.errors));
  assert.equal(local(localDoc("antigravity")), true, JSON.stringify(local.errors));
  assert.equal(soul(soulDoc("antigravity2")), false);
  assert.equal(local(localDoc("antigravity2")), false);
  assert.equal(local({ schemaVersion: 2, workspace: "github.com/acme/workspace", "launch-configs": { agy: { harness: "antigravity2" } } }), false, "a launch configuration's harness");
  assert.equal(local({ schemaVersion: 2, workspace: "github.com/acme/workspace", souls: { launch: { dev: { harness: "antigravity2" } } } }), false, "a launch preference's harness");
});

// ---------------------------------------------------------------- A2: the launch

test("A2: the launch is agy [--model <id>] [--dangerously-skip-permissions] -i <task prompt>, started in the home", () => {
  const home = "/tmp/agy home";
  const argv = (recipe) => describeLaunchCommand(renderLaunchRecipe({ harness: "antigravity", executable: "/x/agy", args: [], env: {}, model: null, hooks: { launch: {}, env: {}, contributions: [] }, ...recipe }, { home, instance: "n" }));
  const prompt = "Read TASK.md in this directory first: it is your briefing and your task.";
  assert.deepEqual(argv({ model: MODEL }), { executable: "/x/agy", argv: ["--model", MODEL, "-i", prompt], environment: [{ name: "OATS_INSTANCE", redacted: true }, { name: "OATS_INSTANCE_HOME", redacted: true }] });
  assert.deepEqual(argv({ model: MODEL, yolo: true }).argv, ["--model", MODEL, "--dangerously-skip-permissions", "-i", prompt]);
  assert.deepEqual(argv({}).argv, ["-i", prompt], "no model: no --model, agy's own default");
  assert.deepEqual(argv({ args: ["--effort", "max"], hooks: { launch: { antigravity: "--sandbox" }, env: {}, contributions: [] } }).argv, ["-i", prompt, "--effort", "max", "--sandbox"], "configuration and capability args follow the kernel's");
  assert.throws(() => renderLaunchRecipe({ harness: "antigravity", executable: "/x/agy", args: [], env: {}, hooks: { launch: {}, env: {}, contributions: [] } }, { home, instance: "n", resume: { sessionId: "s", prompt: "p" } }), /no resume rendering/);

  // agy's own ids pass bare; another provider's id is no agy id.
  assert.equal(resolveModelPreference(MODEL, "antigravity"), MODEL);
  assert.equal(resolveModelPreference(`openai/gpt-5.5,${MODEL}`, "antigravity"), MODEL);
  assert.equal(resolveModelPreference("openai/gpt-5.5", "antigravity"), "");
  assert.equal(resolveModelPreference("", "antigravity"), "");
  assert.throws(() => resolveLaunchSelection({ launchConfigs: Object.create(null), agent: { harness: "pi" }, selection: { harness: "antigravity", model: "openai/gpt-5.5" } }), (e) => e.code === "E_MODEL_UNKNOWN", "an explicit model with no agy entry is refused, as for Codex");
  assert.equal(resolveLaunchSelection({ launchConfigs: Object.create(null), agent: { harness: "pi", model: "openai/gpt-5.5" }, selection: { harness: "antigravity" } }).model, "", "another harness's model is never passed to agy");
});

test("A2: a spawn of --harness antigravity --model records and describes the agy launch; agy missing names agy", async () => {
  const spawned = await fx.spawn("dev", { name: "agy-launch", harness: "antigravity", model: MODEL });
  const meta = JSON.parse(readFileSync(join(spawned.home, "instance.json"), "utf8"));
  assert.equal(meta.harness, "antigravity");
  assert.equal(meta.launch.harness, "antigravity");
  assert.equal(meta.launch.executable, join(fx.base, "runtime-stub", "agy"), "agy is looked up on PATH");
  const { executable, argv } = describeLaunchCommand(meta.command);
  assert.equal(executable, join(fx.base, "runtime-stub", "agy"));
  assert.deepEqual(argv, ["--model", MODEL, "-i", "Read TASK.md in this directory first: it is your briefing and your task."]);
  assert.ok(!existsSync(join(spawned.home, ".agents", "hooks.json")), "no hook in the home");

  const refused = fx.cli(["spawn", "dev", "--purpose", "agy-missing", "--harness", "antigravity", "--no-launch", "--task", "x", "--json"], { env: { PATH: `${dirname(process.execPath)}:/usr/bin:/bin` } }).json();
  assert.equal(refused.ok, false, JSON.stringify(refused));
  assert.equal(refused.error.code, "E_HARNESS_UNAVAILABLE");
  assert.match(refused.error.message, /agy binary not found on PATH/);
});

// ---------------------------------------------------------------- A3: the trust question at launch

const target = { socket: "/private/test.sock", windowId: "@4", paneId: "%7", pid: "42" };
/** A controller over agy's screens for `workspace`, on a fake transport: `io.text` is the screen;
 *  an Enter shows `afterEnter`. */
function agyLaunch(t, { text, workspace, afterEnter = screen("idle-after-trust-80x24") }) {
  const base = realpathSync(mkdtempSync(join(tmpdir(), "oats-agy-prompt-")));
  const home = join(base, "home");
  mkdirSync(home);
  t.after(() => rmSync(base, { recursive: true, force: true }));
  const io = { time: 0, text, sends: [], audits: [], retained: [],
    snapshot(tgt) { return { ...tgt, width: 80, height: 24, text: typeof this.text === "function" ? this.text(this) : this.text }; },
    send(tgt, key) { this.sends.push(key); this.text = afterEnter; return { status: "submitted" }; },
  };
  const controller = createLaunchPromptController({ home, startId: "start-test", transport: io,
    screens: antigravityTrustScreens({ workspace: workspace ?? home }),
    audit: (data) => { io.audits.push(data); return { ok: true, row: { data }, results: [{ path: join(home, "events.jsonl"), ok: true }] }; },
    retainFrame: (input) => { io.retained.push({ outcome: input.outcome, recognition: input.recognition }); return { ok: true }; },
    now: () => io.time, sleep: (ms) => { io.time += ms; } });
  return { controller, io, home };
}

for (const [name, workspace] of TRUST) {
  test(`A3: agy's recorded trust question (${name}) gets exactly one Enter and the start completes on its session`, (t) => {
    const { controller, io } = agyLaunch(t, { text: screen(name), workspace });
    const result = controller.observeNew(target);
    assert.equal(result.status, "completed", result.reason);
    assert.equal(result.reason, "recognized launch boundary");
    assert.deepEqual(io.sends, ["Enter"]);
    assert.deepEqual(result.answers, [{ class: "antigravityWorkspaceTrust", signatureId: "antigravity-workspace-trust-1", status: "submitted" }]);
    assert.deepEqual(io.audits.map((a) => a.status), ["attempted", "submitted", "completed"]);
    assert.equal(io.audits[0].class, "antigravityWorkspaceTrust");
    assert.deepEqual(io.retained, [{ outcome: "completed", recognition: "session-screen" }]);
  });
}

test("A3: the question for another directory, or with anything else on the screen, gets no key", (t) => {
  const cases = [
    ["another workspace", screen("trust-80x24"), `${WORKSPACE.home}2`],
    ["a parent of the workspace", screen("trust-80x24"), CAPTURED],
    ["the options swapped", screen("trust-80x24").replace("> Yes, I trust this folder\n  No, exit", "> No, exit\n  Yes, I trust this folder"), WORKSPACE.home],
    ["the selection on No", screen("trust-80x24").replace("> Yes, I trust this folder\n  No, exit", "  Yes, I trust this folder\n> No, exit"), WORKSPACE.home],
    ["a status row with an ordinal", screen("trust-80x24").replace("auto · Gemini 4 Hydrogen · xhigh", "1. Yes, I trust this folder"), WORKSPACE.home],
    ["a status row with a question", screen("trust-80x24").replace("auto · Gemini 4 Hydrogen · xhigh", "auto · Gemini? · xhigh"), WORKSPACE.home],
    ["a status row with a >", screen("trust-80x24").replace("auto · Gemini 4 Hydrogen · xhigh", "> auto · Gemini 4 Hydrogen · xhigh"), WORKSPACE.home],
    ["two status rows", screen("trust-80x24").replace("auto · Gemini 4 Hydrogen · xhigh", "auto · xhigh\nauto · Gemini 4 Hydrogen · xhigh"), WORKSPACE.home],
    ["a notice above the question", `Update available\n${screen("trust-80x24")}`, WORKSPACE.home],
  ];
  for (const [label, text, workspace] of cases) {
    const { controller, io } = agyLaunch(t, { text, workspace });
    const result = controller.observeNew(target);
    assert.equal(result.status, "blocked", label);
    assert.equal(result.reason, "blocked: unexpected prompt", label);
    assert.deepEqual(io.sends, [], `${label}: no key`);
    assert.equal(result.differed.nearest, "antigravity-workspace-trust-1", label);
  }
});

test("A3: agy's session screen completes the start with no key: idle, or a turn already running", (t) => {
  for (const name of ["idle-before-task-80x24", "idle-partial-status-80x24", "idle-cleared-80x24", "working-80x24"]) {
    const { controller, io } = agyLaunch(t, { text: screen(name) });
    const result = controller.observeNew(target);
    assert.equal(result.status, "completed", name);
    assert.equal(result.reason, "recognized launch boundary", name);
    assert.deepEqual(result.answers, [], name);
    assert.deepEqual(io.sends, [], `${name}: no key`);
    assert.deepEqual(io.audits.map((a) => a.status), ["completed"], name);
    assert.deepEqual(io.retained, [{ outcome: "completed", recognition: "session-screen" }], name);
  }
});

test("A3: an unknown screen ends blocked with no key, once settled; one never settling is an observation timeout", (t) => {
  for (const [label, text] of [["a draft in the input line", screen("draft-80x24")], ["a synthetic permission dialog", "Requesting permission for: rm -rf build\nRun this command?\n> 1. Yes, run command\n  2. No\n  ↑/↓ Navigate · enter Confirm\n"]]) {
    const { controller, io } = agyLaunch(t, { text });
    const result = controller.observeNew(target);
    assert.equal(result.status, "blocked", label);
    assert.equal(result.reason, "blocked: unexpected prompt", label);
    assert.deepEqual(io.sends, [], `${label}: no key`);
    assert.ok(io.time >= 2000, `${label}: only once it held still for the settle window`);
  }
  // The sign-in frame's spinner repaints; held for ever, it never settles.
  const spinning = (io) => screen("signing-in-80x24").replace("⣷", "⣷⣯⣟⡿"[Math.floor(io.time / 100) % 4]);
  const { controller, io } = agyLaunch(t, { text: spinning });
  const result = controller.observeNew(target);
  assert.equal(result.status, "blocked");
  assert.equal(result.reason, "blocked: observation timeout");
  assert.deepEqual(io.sends, []);
});

test("A3: the sign-in frame, then the trust question, gets exactly one Enter", (t) => {
  const { controller, io } = agyLaunch(t, { text: (s) => (s.time < 1000 ? screen("signing-in-80x24") : screen("trust-partial-status-80x24")), workspace: WORKSPACE.home });
  const result = controller.observeNew(target);
  assert.equal(result.status, "completed");
  assert.deepEqual(io.sends, ["Enter"]);
});

test("A3: after the Enter, the question back, a dialog, or an unknown screen blocks with no second key", (t) => {
  const dialog = "Requesting permission for: ls\nRun this command?\n> 1. Yes, run command\n  2. No\n  ↑/↓ Navigate · enter Confirm\n";
  for (const [label, afterEnter, reason] of [
    ["the question again", screen("trust-80x24"), "blocked: repeated or unsupported prompt"],
    ["a permission dialog", dialog, "blocked: unexpected prompt"],
    ["a draft", screen("draft-80x24"), "blocked: unexpected prompt"],
  ]) {
    const { controller, io } = agyLaunch(t, { text: screen("trust-80x24"), workspace: WORKSPACE.home, afterEnter });
    const result = controller.observeNew(target);
    assert.equal(result.status, "blocked", label);
    assert.equal(result.reason, reason, label);
    assert.deepEqual(io.sends, ["Enter"], `${label}: one Enter, never a second`);
  }
});

test("A3: the recognizers over every capture, and the entry's loader", () => {
  for (const [name, workspace] of TRUST) {
    assert.equal(matchAntigravityTrust(screen(name), { workspace })?.id, "antigravity-workspace-trust-1", name);
    assert.equal(antigravitySessionScreen(screen(name)), null, name);
  }
  const sessions = { "idle-after-trust-80x24": "idle", "idle-before-task-80x24": "idle", "idle-partial-status-80x24": "idle", "idle-cleared-80x24": "idle", "working-80x24": "working", "draft-80x24": null, "signing-in-80x24": null };
  for (const [name, reading] of Object.entries(sessions)) {
    assert.equal(antigravitySessionScreen(screen(name)), reading, name);
    assert.equal(matchAntigravityTrust(screen(name), { workspace: WORKSPACE.home }), null, name);
  }
  assert.equal(antigravitySessionScreen(screen("working-80x24").replace("> Auto mode: edits & safe commands auto-approved (shift+tab to cycle)", "> half typed draft")), null, "a draft while a turn runs is no working screen");
  // agy 1.5.27 (linux-x64): the same question, and its session with the background-tasks panel.
  const v27 = (name) => readFileSync(new URL(`agy-1.5.27-linux-x64-${name}.txt`, FIXTURES), "utf8");
  const SCRATCH = "/tmp/oats-agy-fixture-1527.JeeeGe";
  for (const [name, workspace] of [["trust-121x40", `${SCRATCH}/home`], ["trust-80x24", `${SCRATCH}/home2`]]) {
    assert.equal(matchAntigravityTrust(v27(name), { workspace })?.id, "antigravity-workspace-trust-1", `1.5.27 ${name}`);
    assert.equal(matchAntigravityTrust(v27(name), { workspace: `${SCRATCH}/other` }), null, `1.5.27 ${name}: another directory`);
    assert.equal(antigravitySessionScreen(v27(name)), null, `1.5.27 ${name}`);
  }
  // Status fields grow (1.5.27's `· 2 task(s) · /tasks`): the question is still the question.
  assert.equal(matchAntigravityTrust(screen("trust-80x24").replace("auto · Gemini 4 Hydrogen · xhigh", "auto · Gemini 4 Hydrogen · xhigh · 2 task(s) · /tasks"), { workspace: WORKSPACE.home })?.id, "antigravity-workspace-trust-1", "five status fields");
  const sessions27 = { "idle-after-trust-121x40": "idle", "idle-tasks-121x40": "idle", "idle-tasks-80x24": "idle", "working-tasks-121x40": "working", "working-tasks-80x24": "working", "draft-tasks-121x40": null, "permission-tasks-121x40": null };
  for (const [name, reading] of Object.entries(sessions27)) assert.equal(antigravitySessionScreen(v27(name)), reading, `1.5.27 ${name}`);
  for (const row of ["auto · Gemini 4 Hydrogen · xhigh", "Gemini 4 Hydrogen · xhigh", "accept-edits · Gemini 4.5 Pro (preview) · max", "auto · Gemini 4 Neon · xhigh · 2 task(s) · /tasks", "a · b · c · d"]) assert.equal(isAntigravityStatusRow(row), true, row);
  for (const row of ["1. Yes", "auto · Gemini? · xhigh", "> Yes", "↑/↓ Navigate · enter Confirm", "", "auto ·  · xhigh", "No, exit", "Gemini 4 Neon · 1. Yes"]) assert.equal(isAntigravityStatusRow(row), false, row);

  // Every capture is the file its provenance row hashes.
  const provenance = JSON.parse(readFileSync(new URL("agy-provenance.json", FIXTURES), "utf8"));
  for (const [file, row] of Object.entries(provenance)) {
    const bytes = readFileSync(new URL(file, FIXTURES));
    assert.equal(createHash("sha256").update(bytes).digest("hex"), row.sha256, file);
    assert.equal(bytes.length, row.bytes, file);
  }
  const entry = ANTIGRAVITY_TRUST_ENTRIES[0];
  assert.ok(Object.isFrozen(entry));
  for (const [label, broken] of [
    ["no placeholder", { ...entry, text: entry.text.replace("{workspace}", "/x") }],
    ["the selection moved", { ...entry, text: entry.text.replace("> Yes, I trust this folder No, exit", "Yes, I trust this folder > No, exit") }],
    ["selected not the first option", { ...entry, selected: "> No, exit" }],
    ["no provenance", { ...entry, provenance: [] }],
  ]) assert.throws(() => validateAntigravityTrustEntries([structuredClone(broken)]), Error, label);
});

test("A3: agy paints the question's status row in stages: the question is answered once it has held still, so a repaint never blocks the start", (t) => {
  // Recorded order (agy-provenance.json): the question with no status row, then with it.
  let polls = 0;
  const { controller, io } = agyLaunch(t, { text: () => (polls++ === 0 ? screen("trust-no-status-120x40") : screen("trust-120x40")), workspace: WORKSPACE.wide });
  const result = controller.observeNew(target);
  assert.equal(result.status, "completed", result.reason);
  assert.deepEqual(io.sends, ["Enter"]);
  assert.ok(io.time >= 2000, "the Enter waited for the settle window");
});

// The question, then for 100 ms another screen (the selection moved to No, a person pressing down,
// then up) or a blank capture, then the question again: the 2 s count from its return.
const question80 = screen("trust-80x24");
for (const [label, between] of [
  ["the selection on No", question80.replace("> Yes, I trust this folder", "  Yes, I trust this folder").replace("  No, exit", "> No, exit")],
  ["a blank capture", "   \n"],
]) {
  test(`A3: a question that leaves (${label}) and comes back waits the whole settle window again before its Enter`, (t) => {
    assert.notEqual(between, question80);
    let backAt;
    const { controller, io } = agyLaunch(t, { text: (s) => { if (s.time < 1900) return question80; if (s.time < 2000) return between; backAt ??= s.time; return question80; }, workspace: WORKSPACE.home });
    const sendAt = [];
    const send = io.send;
    io.send = function (tgt, key) { sendAt.push(this.time); return send.call(this, tgt, key); };
    const result = controller.observeNew(target);
    assert.equal(result.status, "completed", result.reason);
    assert.deepEqual(io.sends, ["Enter"]);
    assert.ok(sendAt[0] - backAt >= 2000, `the Enter waited 2 s after the question came back (back at ${backAt}, Enter at ${sendAt[0]})`);
  });
}

test("A3: a trust question that never holds still gets no key, and the start ends at the bound", (t) => {
  let polls = 0;
  const { controller, io } = agyLaunch(t, { text: () => (polls++ % 2 ? screen("trust-no-status-120x40") : screen("trust-120x40")), workspace: WORKSPACE.wide });
  const result = controller.observeNew(target);
  assert.equal(result.status, "blocked");
  assert.match(result.reason, /observation timeout/);
  assert.deepEqual(io.sends, []);
});

// agy names the directory tmux started it in, as tmux gave it (its $PWD), not its real path: a
// start through a symlink shows the link (trust-symlink-120x40), and a home under $HOME is shown
// whole, never as ~ (trust-under-home-120x40). The controller is given that same path.
test("A3: agy's question names the directory as tmux gave it, under $HOME too: the match takes that path", () => {
  const link = "/private/tmp/oats-agy-fixture/sym-link-1796738047";
  assert.ok(matchAntigravityTrust(screen("trust-symlink-120x40"), { workspace: link }));
  assert.equal(matchAntigravityTrust(screen("trust-symlink-120x40"), { workspace: "/private/tmp/oats-agy-fixture/sym-real-1796738047" }), null, "not its real path");
  const underHome = "/Users/person/OATS/agents/oats-developer/instances/home-probe-1796738032";
  assert.ok(matchAntigravityTrust(screen("trust-under-home-120x40"), { workspace: underHome }));
  assert.equal(matchAntigravityTrust(screen("trust-under-home-120x40"), { workspace: "~/OATS/agents/oats-developer/instances/home-probe-1796738032" }), null);
});

test("A3: a spawn through a symlinked deployment path and a later start each answer agy's question once (real tmux, synthetic agy)", async (t) => {
  const dfx = v2Deployment();
  t.after(() => dfx.cleanup());
  // SYNTHETIC agy: draws the recorded trust question naming its $PWD, as agy does, logs every key,
  // and on Enter shows the recorded session screen.
  const stub = join(dfx.base, "agy-trust-stub");
  writeFileSync(stub, `#!${process.execPath}
const fs = require("fs");
const question = fs.readFileSync(${JSON.stringify(new URL("agy-1.5.26-darwin-arm64-trust-80x24.txt", FIXTURES).pathname)}, "utf8").replace("/private/tmp/oats-agy-fixture/fresh/home", process.env.PWD);
const idle = fs.readFileSync(${JSON.stringify(new URL("agy-1.5.26-darwin-arm64-idle-after-trust-80x24.txt", FIXTURES).pathname)}, "utf8");
process.stdout.write(question.replace(/\\n$/, ""));
process.stdin.setRawMode(true); process.stdin.resume();
process.stdin.on("data", (d) => { fs.appendFileSync("stub-keys.log", JSON.stringify(d.toString()) + "\\n"); if (d.includes(13)) process.stdout.write("\\x1b[2J\\x1b[H" + idle.replace(/\\n$/, "")); });
`);
  chmodSync(stub, 0o755);
  const local = YAML.parse(readFileSync(join(dfx.dep, "oats-local.yaml"), "utf8"));
  writeFileSync(join(dfx.dep, "oats-local.yaml"), YAML.stringify({ ...local, "launch-configs": { agy: { harness: "antigravity", executable: stub } } }));
  const linked = join(dfx.base, "deployment-link");
  symlinkSync(dfx.dep, linked);
  const keysOf = (h) => existsSync(join(h, "stub-keys.log")) ? readFileSync(join(h, "stub-keys.log"), "utf8").trim().split("\n").map(JSON.parse) : [];

  const spawned = dfx.cli(["spawn", "dev", "--name", "agy-linked", "--launch-config", "agy", "--dir", linked, "--task", "x", "--json"]);
  assert.equal(spawned.status, 0, spawned.stdout + spawned.stderr);
  const result = spawned.json().result;
  const home = realpathSync(result.home);
  assert.notEqual(result.home, home, "the spawn spelled its home through the link");
  assert.equal(result.launchPrompts.status, "completed", JSON.stringify(result.launchPrompts));
  assert.equal(result.launchPrompts.answers[0].class, "antigravityWorkspaceTrust");
  assert.deepEqual(keysOf(home), ["\r"], "one Enter");

  // A start runs agy in the real path, and the question names that.
  for (const deadline = Date.now() + 10000; ; await new Promise((r) => setTimeout(r, 25))) {
    const meta = JSON.parse(readFileSync(join(home, "instance.json"), "utf8"));
    if ((await dfx.inEnv(() => harnessProcesses(meta.tmux))).length) break;
    assert.ok(Date.now() < deadline, "the stub runs under the pane");
  }
  await dfx.inEnv(() => stopInstanceSession(home));
  unlinkSync(join(home, "stub-keys.log"));
  const started = await dfx.inEnv(() => startInstanceSession(home));
  assert.equal(started.launchPrompts.status, "completed", JSON.stringify(started.launchPrompts));
  assert.deepEqual(keysOf(home), ["\r"], "one Enter");
});

// ---------------------------------------------------------------- Amendment 2: naming through Claude Code

// agy has no naming call: an antigravity instance is named by Claude Code's (NAMING_CALLS.claude), run
// as this machine launches Claude (its claude default launch configuration, else plain `claude`),
// never the antigravity launch's, and agy is never run to name.
function namingFixture(t, { claudeConfig = true } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "oats-agy-naming-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const claude = join(dir, "claude-fake"), agy = join(dir, "agy-trap"), record = join(dir, "record.json"), agyRan = join(dir, "agy-ran");
  writeFileSync(claude, `#!${process.execPath}
const fs = require("fs");
let input = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (d) => { input += d; });
process.stdin.on("end", () => {
  fs.writeFileSync(${JSON.stringify(record)}, JSON.stringify({ argv: process.argv.slice(2), stdin: input, mark: process.env.NAMING_MARK ?? null, agyConfig: process.env.AGY_ONLY ?? null }));
  process.stdout.write("agy-login-fixer\\n");
});
`);
  writeFileSync(agy, `#!/bin/sh\necho ran > ${JSON.stringify(agyRan)}\n`);
  chmodSync(claude, 0o755);
  chmodSync(agy, 0o755);
  const launchConfigs = { agy: { harness: "antigravity", executable: agy, env: { AGY_ONLY: "agy-launch" } } };
  if (claudeConfig) launchConfigs.claudework = { harness: "claude", executable: claude, env: { NAMING_MARK: "claude-launch" }, default: true };
  const nfx = v2Deployment({ t, local: { "launch-configs": launchConfigs } });
  return { nfx, record, agyRan, read: () => JSON.parse(readFileSync(record, "utf8")) };
}
const okOf = (r, label) => { assert.equal(r.status, 0, `${label}: ${r.stdout}${r.stderr}`); const j = r.json(); assert.equal(j.ok, true, label); return j.result; };
// No claude anywhere: no claude configuration, and a PATH with no claude on it (node's own directory
// can hold one, so only a link to node itself is kept from it).
function noClaudePath(t) {
  const dir = mkdtempSync(join(tmpdir(), "oats-agy-noclaude-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  symlinkSync(process.execPath, join(dir, "node"));
  return `${dir}:/usr/bin:/bin`;
}

test("N1: suggest-name and a spawn's --suggest-name (preview and apply) of an antigravity instance run Claude's naming call with the claude launch configuration's executable and env", (t) => {
  const { nfx, read } = namingFixture(t);
  const viaSuggest = okOf(nfx.cli(["instance", "suggest-name", "--harness", "antigravity", "--task", "Fix the login bug", "--json"]), "suggest-name --harness");
  assert.equal(viaSuggest.name, "agy-login-fixer");
  assert.deepEqual({ ...viaSuggest.naming, ms: 0 }, { source: "suggested", ms: 0, harness: "claude", model: "haiku" });
  assert.deepEqual(read(), { argv: NAMING_CALLS.claude.argv("haiku"), stdin: namingPrompt("Fix the login bug"), mark: "claude-launch", agyConfig: null }, "claude's argv, the claude configuration's env, never the agy launch's");
  const viaConfig = okOf(nfx.cli(["instance", "suggest-name", "--launch-config", "agy", "--task", "x", "--json"]), "suggest-name --launch-config agy");
  assert.deepEqual([viaConfig.naming.source, viaConfig.naming.harness, read().mark], ["suggested", "claude", "claude-launch"]);
  const preview = okOf(nfx.cli(["spawn", "dev", "--preview", "--suggest-name", "--launch-config", "agy", "--task", "Fix the login bug", "--json"]), "spawn preview");
  assert.equal(preview.instance, "agy-login-fixer");
  assert.deepEqual({ ...preview.naming, ms: 0 }, { source: "suggested", ms: 0, harness: "claude", model: "haiku" });
  assert.deepEqual([read().argv, read().mark, read().agyConfig], [NAMING_CALLS.claude.argv("haiku"), "claude-launch", null]);
  const applied = okOf(nfx.cli(["spawn", "dev", "--suggest-name", "--launch-config", "agy", "--task", "Fix the login bug", "--no-launch", "--json"]), "spawn apply");
  assert.equal(applied.instance, "agy-login-fixer");
  assert.equal(applied.naming.harness, "claude");
  assert.equal(JSON.parse(readFileSync(join(applied.home, "instance.json"), "utf8")).harness, "antigravity", "the instance itself is agy's");
});

test("N2: naming an antigravity instance never runs agy", (t) => {
  const { nfx, agyRan } = namingFixture(t);
  okOf(nfx.cli(["instance", "suggest-name", "--launch-config", "agy", "--task", "x", "--json"]), "suggest-name");
  okOf(nfx.cli(["spawn", "dev", "--preview", "--suggest-name", "--launch-config", "agy", "--task", "x", "--json"]), "spawn preview");
  assert.equal(existsSync(agyRan), false, "agy was not run");
});

test("N3: with no usable claude, an antigravity instance is numbered harness-failed, never unsupported-harness, and agy is not run", (t) => {
  const { nfx, agyRan } = namingFixture(t, { claudeConfig: false });
  const env = { PATH: noClaudePath(t) };
  const suggested = okOf(nfx.cli(["instance", "suggest-name", "--harness", "antigravity", "--task", "x", "--json"], { env }), "suggest-name");
  assert.equal("name" in suggested, false);
  assert.deepEqual([suggested.naming.source, suggested.naming.reason], ["numbered", "harness-failed"]);
  assert.match(suggested.naming.message, /^claude could not be run: claude is not installed on this machine/);
  const preview = okOf(nfx.cli(["spawn", "dev", "--preview", "--suggest-name", "--launch-config", "agy", "--task", "x", "--json"], { env }), "spawn preview");
  assert.deepEqual([preview.naming.source, preview.naming.reason], ["numbered", "harness-failed"]);
  assert.match(preview.naming.message, /^claude could not be run: /);
  const empty = join(nfx.base, "empty-task.md");
  writeFileSync(empty, "  \n");
  const noTask = okOf(nfx.cli(["spawn", "dev", "--preview", "--suggest-name", "--launch-config", "agy", "--task-file", empty, "--json"], { env }), "no task");
  assert.equal(noTask.naming.reason, "no-task", "no task comes first, as for every harness");
  assert.equal(existsSync(agyRan), false, "agy was not run");
});

// ---------------------------------------------------------------- A4, A5: a lost session, running

test("A4: a lost antigravity session's resume decision is a fresh start (resume-unproven)", () => {
  assert.deepEqual(resumeConversation("/nonexistent/home", { instance: "x", harness: "antigravity" }), { harness: "antigravity", reason: FRESH_REASON.RESUME_UNPROVEN });
  assert.deepEqual(resumeConversation("/nonexistent/home", { instance: "x", harness: "claude", launch: { harness: "antigravity" } }), { harness: "antigravity", reason: FRESH_REASON.RESUME_UNPROVEN });
});

test("A5: inspect of a tmux pane whose harness process is agy reads running: true", async () => {
  const spawned = await fx.spawn("dev", { name: "agy-running", harness: "antigravity" });
  const home = spawned.home;
  const tmux = { session: "oats-agents", window: "agy-running", socket: join(fx.base, "fixture-tmux.sock") };
  writeFileSync(join(home, "instance.json"), JSON.stringify({ ...JSON.parse(readFileSync(join(home, "instance.json"), "utf8")), launched: true, tmux }, null, 2) + "\n");
  const receipt = join(dirname(home), ".oats-retirement", "baselines", `${createHash("sha256").update(home).digest("hex")}.json`);
  writeFileSync(receipt, JSON.stringify({ ...JSON.parse(readFileSync(receipt, "utf8")), runtime: { launched: true, tmux } }, null, 2) + "\n", { mode: 0o600 });
  const PANE_PID = "4242";
  for (const [label, command, ps] of [
    ["tmux names agy itself", "agy", `${PANE_PID} 1 agy\n`],
    ["agy runs under the launch's wrapper shell", "zsh", `${PANE_PID} 1 zsh\n4300 ${PANE_PID} /Users/x/.local/bin/agy\n`],
  ]) {
    const io = { exec: (binary) => binary === "ps" ? ps : `%7\t0\t${command}\t${PANE_PID}\t80\t24\n` };
    const inspected = await fx.inEnv(() => inspectInstanceSession(home, { io }));
    assert.equal(inspected.present, true, label);
    assert.equal(inspected.running, true, label);
  }
});
