import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";

const cli = resolve("bin/core.js");
const runCli = (args, input) => spawnSync(process.execPath, [cli, ...args], {
  encoding: "utf8",
  input,
  timeout: 10000
});

test("shows CLI help and version", () => {
  const help = runCli(["--help"]);
  assert.equal(help.status, 0);
  assert.match(help.stdout, /core run <file\.xtcr>/);
  const version = runCli(["--version"]);
  assert.equal(version.status, 0);
  assert.match(version.stdout.trim(), /^\d+\.\d+\.\d+$/);
});

test("runs CORE files and checks them without executing", async () => {
  const dir = await mkdtemp(join(tmpdir(), "core-cli-"));
  try {
    const file = join(dir, "hello.core");
    await writeFile(file, '<core><emit value="Hello CLI"/></core>');
    const checked = runCli(["check", file]);
    assert.equal(checked.status, 0, checked.stderr);
    assert.match(checked.stdout, /is valid CORE/);
    const executed = runCli(["run", file]);
    assert.equal(executed.status, 0, executed.stderr);
    assert.equal(executed.stdout.trim(), "Hello CLI");
  } finally { await rm(dir, { recursive: true, force: true }); }
});


test("runs official .xtcr files while preserving legacy .core support", async () => {
  const dir = await mkdtemp(join(tmpdir(), "core-cli-"));
  try {
    const file = join(dir, "hello.xtcr");
    await writeFile(file, '<core><emit value="XTCR works" /></core>');
    const checked = runCli(["check", file]);
    assert.equal(checked.status, 0, checked.stderr);
    const executed = runCli(["run", file]);
    assert.equal(executed.status, 0, executed.stderr);
    assert.equal(executed.stdout.trim(), "XTCR works");
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test("reports malformed CORE source with a useful location", async () => {
  const dir = await mkdtemp(join(tmpdir(), "core-cli-"));
  try {
    const file = join(dir, "broken.core");
    await writeFile(file, "<core>\n  </wrong>\n</core>");
    const result = runCli(["check", file]);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /CORE syntax error at 2:/);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test("formats CORE source and supports in-place writes", async () => {
  const dir = await mkdtemp(join(tmpdir(), "core-cli-"));
  try {
    const file = join(dir, "format.core");
    await writeFile(file, '<core><emit value="42"/></core>');
    const preview = runCli(["format", file]);
    assert.equal(preview.status, 0, preview.stderr);
    assert.match(preview.stdout, /\n  <emit/);
    const saved = runCli(["format", file, "--write"]);
    assert.equal(saved.status, 0, saved.stderr);
    assert.equal(await readFile(file, "utf8"), preview.stdout);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test("validates CORE package manifests from the CLI", async () => {
  const dir = await mkdtemp(join(tmpdir(), "core-cli-"));
  try {
    const file = join(dir, "core.package.json");
    await writeFile(file, JSON.stringify({ name: "@axt/demo", version: "1.0.0" }));
    const result = runCli(["package", "check", file]);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /@axt\/demo@1\.0\.0/);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test("REPL executes complete multiline submissions and exits cleanly", () => {
  const result = runCli(["repl"], '<core>\n<emit value="REPL works"/>\n</core>\n:exit\n');
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /REPL works/);
  assert.match(result.stdout, /REPL closed/);
});
