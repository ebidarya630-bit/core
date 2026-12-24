import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { parse } from "../src/index.js";

const readJson = async path => JSON.parse(await readFile(new URL(path, import.meta.url), "utf8"));

test("VS Code extension registers CORE files and the mint theme", async () => {
  const manifest = await readJson("../vscode-extension/package.json");
  assert.equal(manifest.name, "axt-core-language");
  assert.ok(manifest.contributes.languages.some(language => language.id === "core" && language.extensions.includes(".xtcr") && language.extensions.includes(".core")));
  assert.ok(manifest.contributes.themes.some(theme => theme.label === "CORE Mint"));
});

test("CORE TextMate grammar and editor snippets are valid JSON", async () => {
  const grammar = await readJson("../vscode-extension/syntaxes/core.tmLanguage.json");
  const snippets = await readJson("../vscode-extension/snippets/core.json");
  assert.equal(grammar.scopeName, "source.core");
  assert.ok(grammar.repository.tag);
  assert.ok(grammar.repository["tag-attributes"]);
  assert.ok(snippets["CORE document"]);
});

test("CORE Mint theme uses the official mint accent", async () => {
  const theme = await readJson("../vscode-extension/themes/core-mint-color-theme.json");
  assert.equal(theme.name, "CORE Mint");
  assert.equal(theme.colors["editorCursor.foreground"], "#08FFC8");
  assert.equal(theme.colors["statusBar.background"], "#08FFC8");
});

test("official .xtcr example files parse as CORE documents", async () => {
  for (const path of ["../examples/hello.xtcr", "../examples/expressions.xtcr", "../examples/hello-web.xtcr"]) {
    const source = await readFile(new URL(path, import.meta.url), "utf8");
    assert.doesNotThrow(() => parse(source), path);
  }
});

test("published language documentation identifies .xtcr as primary", async () => {
  const spec = await readFile(new URL("../docs/language-spec-0.1.md", import.meta.url), "utf8");
  const migration = await readFile(new URL("../docs/file-extension-migration.md", import.meta.url), "utf8");
  assert.match(spec, /Primary extension:\*\* `\.xtcr`/);
  assert.match(spec, /Legacy extension:\*\* `\.core`/);
  assert.ok(migration.includes("official file extension is **`.xtcr`**"));
});

test("TextMate grammar local includes resolve to defined repository rules", async () => {
  const grammar = await readJson("../vscode-extension/syntaxes/core.tmLanguage.json");
  const references = [];
  const visit = value => {
    if (!value || typeof value !== "object") return;
    if (typeof value.include === "string" && value.include.startsWith("#")) {
      references.push(value.include.slice(1));
    }
    for (const child of Object.values(value)) {
      if (Array.isArray(child)) child.forEach(visit);
      else if (child && typeof child === "object") visit(child);
    }
  };
  visit(grammar.patterns);
  visit(grammar.repository);
  for (const reference of references) {
    assert.ok(Object.hasOwn(grammar.repository, reference), `Undefined grammar include: #${reference}`);
  }
});
