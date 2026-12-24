import { parse } from "./parser.js";
import { formatCore } from "./formatter.js";
import { formatWithPrettier, prettierLanguages } from "./mci-prettier.js";
import { formatWithWasm, wasmLanguages } from "./mci-wasm.js";

const aliases = Object.freeze({
  js: "javascript", mjs: "javascript", cjs: "javascript",
  ts: "typescript", mts: "typescript", cts: "typescript",
  py: "python", rb: "ruby", sh: "bash", shell: "bash", zsh: "bash",
  yml: "yaml", md: "markdown", mdx: "mdx",
  csharp: "csharp", cs: "csharp", cpp: "cpp", objc: "objectivec",
  htm: "html", xhtml: "xml", svg: "xml",
  htmx: "html", vuejs: "vue", sveltejs: "svelte",
  docker: "dockerfile", dockerfile: "dockerfile",
  ps1: "powershell", psm1: "powershell", psql: "sql",
  solidity: "solidity", sol: "solidity", rs: "rust",
  lesscss: "less", sass: "scss", scss: "scss",
  astro: "astro", jinja2: "jinja", twightml: "twig",
  json5: "json5", jsonc: "jsonc", gql: "graphql", proto: "protobuf"
});
const formatters = new Map();

function canonicalLanguage(language) {
  const name = String(language).trim().toLowerCase();
  return aliases[name] ?? name;
}

/** Register or replace a formatter. It may return a string or a Promise<string>. */
export function registerMciFormatter(language, formatter) {
  if (typeof language !== "string" || !language.trim()) throw new TypeError("A language name is required.");
  if (typeof formatter !== "function") throw new TypeError("The formatter must be a function.");
  const key = canonicalLanguage(language);
  const previous = formatters.get(key);
  formatters.set(key, formatter);
  return () => {
    if (formatters.get(key) !== formatter) return;
    if (previous) formatters.set(key, previous);
    else formatters.delete(key);
  };
}

for (const language of prettierLanguages) {
  formatters.set(language, (code, options) => formatWithPrettier(language, code, options));
}
for (const language of wasmLanguages) {
  formatters.set(language, (code, options) => formatWithWasm(language, code, options));
}

/** Return sorted canonical language names with an active formatter. */
export function getMciLanguages() {
  return [...formatters.keys()].sort();
}

function findNodes(ast, predicate, result = []) {
  for (const node of ast.children ?? []) {
    if (predicate(node)) result.push(node);
    if (node.type === "Element") findNodes(node, predicate, result);
  }
  return result;
}

function removeDirectives(source, directives) {
  let result = source;
  const ranges = directives.map(node => {
    const start = node.loc.offset;
    const end = source.indexOf(">", start);
    if (end < 0) throw new SyntaxError("Unterminated MCI directive.");
    return { start, end: end + 1 };
  }).sort((a, b) => b.start - a.start);
  for (const range of ranges) result = result.slice(0, range.start) + result.slice(range.end);
  return result;
}

function readBlockRange(source, node) {
  const start = node.loc.offset;
  const openingEnd = source.indexOf(">", start);
  if (openingEnd < 0) throw new SyntaxError("Invalid embedded block opening tag.");
  const closing = new RegExp("</" + node.language + "\\s*>", "i");
  const match = closing.exec(source.slice(openingEnd + 1));
  if (!match) throw new SyntaxError("Missing closing tag for <" + node.language + ">.");
  const contentStart = openingEnd + 1;
  return {
    start: contentStart,
    end: contentStart + match.index,
    code: source.slice(contentStart, contentStart + match.index)
  };
}

function normalizeSelection(selection) {
  if (typeof selection === "string" && selection.trim().toLowerCase() === "all") return null;
  const values = Array.isArray(selection) ? selection : [selection];
  if (!values.every(value => typeof value === "string" && value.trim())) {
    throw new TypeError('MCI selection must be "all", a language name, or an array of names.');
  }
  return new Set(values.map(canonicalLanguage));
}

/**
 * Format CORE structure and selected embedded language blocks.
 * This API is asynchronous because formatter engines may be asynchronous.
 * Returns { code, formatted, skipped }.
 */
export async function formatMci(source, options = {}) {
  if (typeof source !== "string") throw new TypeError("CORE source must be a string.");
  const originalAst = parse(source);
  const directives = findNodes(originalAst, node => node.type === "Element" && node.name.toLowerCase() === "mci");
  const directiveSelection = directives.at(-1)?.attributes?.target ?? "all";
  const selected = normalizeSelection(options.languages ?? directiveSelection);

  const withoutDirectives = removeDirectives(source, directives);
  const coreFormatted = formatCore(withoutDirectives, options);
  const ast = parse(coreFormatted);
  const blocks = findNodes(ast, node => node.type === "ForeignBlock");
  const replacements = [];
  const formatted = [];
  const skipped = [];

  for (const block of blocks) {
    const language = canonicalLanguage(block.language);
    if (selected && !selected.has(language)) continue;
    const formatter = formatters.get(language);
    if (!formatter) {
      skipped.push({ language, reason: "No MCI formatter is registered for this language." });
      continue;
    }
    const range = readBlockRange(coreFormatted, block);
    try {
      const result = await formatter(range.code, { ...options, language });
      if (typeof result !== "string") throw new TypeError("A language formatter must return a string.");
      replacements.push({ start: range.start, end: range.end, code: result });
      formatted.push(language);
    } catch (error) {
      skipped.push({ language, reason: error instanceof Error ? error.message : String(error) });
    }
  }

  let code = coreFormatted;
  for (const replacement of replacements.sort((a, b) => b.start - a.start)) {
    code = code.slice(0, replacement.start) + replacement.code + code.slice(replacement.end);
  }
  return { code, formatted, skipped };
}
