import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");
const [source, packageSource, license] = await Promise.all([
  read("../syntaxes/core.tmLanguage.json"),
  read("../package.json"),
  read("../LICENSE")
]);

const grammar = JSON.parse(source);
const pkg = JSON.parse(packageSource);

assert.equal(grammar.scopeName, "source.core");
assert.deepEqual(grammar.fileTypes, ["xtcr"], "Only the unique primary .xtcr extension may be advertised by the Linguist grammar.");
assert.equal(pkg.license, "MIT");
assert.ok(pkg.name && pkg.version);
assert.equal(pkg.contributes.languages[0].scopeName, grammar.scopeName);
assert.deepEqual(pkg.contributes.languages[0].extensions, [".xtcr"]);
assert.equal(pkg.contributes.grammars[0].path, "./syntaxes/core.tmLanguage.json");
assert.match(license, /MIT License/);

for (const name of ["comments", "embedded-html", "embedded-css", "embedded-javascript", "mci", "interpolation", "tag", "tag-attributes", "expression"]) {
  assert.ok(grammar.repository[name], `Missing grammar repository entry: ${name}`);
}

const regexes = [];
function visit(value) {
  if (!value || typeof value !== "object") return;
  for (const key of ["match", "begin", "end"]) {
    if (typeof value[key] === "string") regexes.push(value[key]);
  }
  for (const child of Object.values(value)) visit(child);
}
visit(grammar);
for (const pattern of regexes) {
  assert.doesNotThrow(() => new RegExp(pattern), `Invalid regex: ${pattern}`);
}

console.log(`AXT CORE Linguist grammar valid: .xtcr only, MIT license, ${regexes.length} regular expressions.`);
