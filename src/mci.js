import { parse } from "./parser.js";
import { formatCore } from "./formatter.js";

const aliases = Object.freeze({
  js: "javascript", ts: "typescript", py: "python", rb: "ruby",
  sh: "bash", yml: "yaml", md: "markdown", csharp: "csharp",
  cs: "csharp", cpp: "cpp", h: "haskell", objc: "objectivec"
});

const formatters = new Map();

function canonicalLanguage(language) {
  const name = String(language).toLowerCase();
  return aliases[name] ?? name;
}

/** Register a language-specific formatter. The formatter receives source and options. */
export function registerMciFormatter(language, formatter) {
  if (typeof language !== "string" || !language.trim()) {
    throw new TypeError("A language name is required.");
  }
  if (typeof formatter !== "function") {
    throw new TypeError("The formatter must be a function.");
  }
  formatters.set(canonicalLanguage(language), formatter);
  return () => formatters.delete(canonicalLanguage(language));
}

/** Return the canonical languages that currently have a formatter. */
export function getMciLanguages() {
  return [...formatters.keys()].sort();
}

registerMciFormatter("json", (code, options = {}) => {
  const value = JSON.parse(code);
  return JSON.stringify(value, null, options.jsonIndent ?? 2);
});

function findForeignBlocks(ast, result = []) {
  for (const node of ast.children ?? []) {
    if (node.type === "ForeignBlock") result.push(node);
    if (node.type === "Element") findForeignBlocks(node, result);
  }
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

/**
 * MCI formats CORE and selected embedded languages.
 * selection accepts "all", one language, or an array of language names.
 * Returns { code, formatted, skipped } so unsupported languages are explicit.
 */
export function formatMci(source, options = {}) {
  if (typeof source !== "string") throw new TypeError("CORE source must be a string.");

  const directives = [...source.matchAll(/<mci\s+["']([^"']+)["']\s*\/>/gi)];
  const selection = options.languages ?? directives.at(-1)?.[1] ?? "all";
  const selected = selection === "all"
    ? null
    : new Set((Array.isArray(selection) ? selection : [selection]).map(canonicalLanguage));

  const withoutDirectives = source.replace(/\s*<mci\s+["'][^"']+["']\s*\/>\s*/gi, "\n");
  const coreFormatted = formatCore(withoutDirectives, options);
  const ast = parse(coreFormatted);
  const blocks = findForeignBlocks(ast);
  const replacements = [];
  const formatted = [];
  const skipped = [];

  for (const block of blocks) {
    const language = canonicalLanguage(block.language);
    if (selected && !selected.has(language) && !selected.has(block.language)) continue;
    const formatter = formatters.get(language);
    if (!formatter) {
      skipped.push({ language, reason: "No MCI formatter is registered for this language." });
      continue;
    }
    const range = readBlockRange(coreFormatted, block);
    try {
      const result = formatter(range.code, { ...options, language });
      if (typeof result !== "string") {
        throw new TypeError("A language formatter must return a string.");
      }
      replacements.push({ start: range.start, end: range.end, code: result });
      formatted.push(language);
    } catch (error) {
      skipped.push({
        language,
        reason: error instanceof Error ? error.message : String(error)
      });
    }
  }

  let code = coreFormatted;
  for (const replacement of replacements.sort((a, b) => b.start - a.start)) {
    code = code.slice(0, replacement.start) + replacement.code + code.slice(replacement.end);
  }

  return { code, formatted, skipped };
}
