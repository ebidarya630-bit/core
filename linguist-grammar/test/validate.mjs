import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../syntaxes/core.tmLanguage.json", import.meta.url), "utf8");
const grammar = JSON.parse(source);
assert.equal(grammar.scopeName, "source.core");
assert.ok(grammar.fileTypes.includes("xtcr"));
for (const name of ["comments", "embedded-html", "embedded-css", "embedded-javascript", "mci", "interpolation", "tag", "tag-attributes", "expression"]) {
  assert.ok(grammar.repository[name], `Missing grammar repository entry: ${name}`);
}
const regexes = [];
function visit(value) {
  if (!value || typeof value !== "object") return;
  if (typeof value.match === "string") regexes.push(value.match);
  if (typeof value.begin === "string") regexes.push(value.begin);
  if (typeof value.end === "string") regexes.push(value.end);
  for (const child of Object.values(value)) visit(child);
}
visit(grammar);
for (const pattern of regexes) assert.doesNotThrow(() => new RegExp(pattern), `Invalid regex: ${pattern}`);
console.log(`CORE TextMate grammar valid (${regexes.length} regular expressions).`);
