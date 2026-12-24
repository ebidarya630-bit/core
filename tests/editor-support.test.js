import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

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
  assert.ok(grammar.repository.tags);
  assert.ok(snippets["CORE document"]);
});

test("CORE Mint theme uses the official mint accent", async () => {
  const theme = await readJson("../vscode-extension/themes/core-mint-color-theme.json");
  assert.equal(theme.name, "CORE Mint");
  assert.equal(theme.colors["editorCursor.foreground"], "#08FFC8");
  assert.equal(theme.colors["statusBar.background"], "#08FFC8");
});
