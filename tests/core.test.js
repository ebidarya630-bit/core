import test from "node:test";
import assert from "node:assert/strict";
import { parse, run, runModules, compileWeb } from "../src/index.js";

test("parses a CORE root", () => {
  const ast = parse("<core><emit value=\"'ok'\"/></core>");
  assert.equal(ast.name, "core");
});

test("runs variables and emits output", () => {
  const result = run("<core><let name=\"n\" value=\"4\"/><set name=\"n\" value=\"{{ n + 3 }}\"/><emit value=\"{{ n }}\"/></core>");
  assert.deepEqual(result.output, [7]);
});

test("runs conditional content", () => {
  const result = run("<core><if test=\"{{ 2 > 1 }}\"><emit value=\"'yes'\"/></if></core>");
  assert.deepEqual(result.output, ["yes"]);
});

test("loads a module through the host resolver", async () => {
  const files = {
    "main.xtcr": "<core><import src=\"./greeting.xtcr\" as=\"g\"/><emit value=\"{{ g.message }}\"/></core>",
    "greeting.xtcr": "<core><let name=\"message\" value=\"'hello'\"/><export name=\"message\"/></core>"
  };
  const result = await runModules(files["main.xtcr"], {
    entryId: "main.xtcr",
    resolveModule: async specifier => ({ id: specifier.slice(2), source: files[specifier.slice(2)] })
  });
  assert.deepEqual(result.output, ["hello"]);
});

test("compiles HTML and CSS blocks", () => {
  const html = compileWeb("<core><html><h1>Hello</h1></html><css>h1 { color: red; }</css></core>");
  assert.match(html, /<h1>Hello<\/h1>/);
  assert.match(html, /h1 \{ color: red; \}/);
});
