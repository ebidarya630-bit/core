import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { analyze, compileWeb } from "../src/index.js";

const applications = [
  "calculator",
  "expense-tracker",
  "knowledge-quiz",
  "task-board",
  "accessibility-auditor",
  "contrast-checker",
  "budget-planner",
  "csv-inspector",
  "security-headers-checklist"
];

for (const name of applications) {
  test("application " + name + " is valid CORE and compiles for the web", async () => {
    const source = await readFile(new URL("../examples/apps/" + name + ".xtcr", import.meta.url), "utf8");
    const analysis = analyze(source);
    assert.equal(analysis.valid, true, JSON.stringify(analysis.diagnostics));
    const compiled = compileWeb(source);
    assert.equal(typeof compiled.document, "string");
    assert.match(compiled.document, /<html[\\s>]/i);
    assert.match(compiled.document, /<script[\\s>]/i);
  });
}
