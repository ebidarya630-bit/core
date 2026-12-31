import { resolveCXP } from "./coxtex.js";
import { compileXOXE, loadXOXEFonts } from "./xoxe.js";

export class CoreSyntaxError extends Error {
  constructor(message) {
    super(message);
    this.name = "CoreSyntaxError";
  }
}

function extractXOXEBlocks(source) {
  const blocks = [...source.matchAll(/<xoxe\b[^>]*>[\s\S]*?<\/xoxe\s*>/gi)].map(match => match[0]);
  const tags = source.match(/<\/?xoxe\b[^>]*>/gi) || [];
  if (tags.length !== blocks.length * 2) {
    throw new CoreSyntaxError("Every <xoxe> block inside <core> must have a matching </xoxe>.");
  }
  return blocks;
}

function sectionOf(block) {
  const match = block.match(/^\s*section\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s\r\n]+))/im);
  return (match?.[1] ?? match?.[2] ?? match?.[3] ?? "cxp").trim();
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

export function parseCore(source) {
  if (typeof source !== "string") throw new TypeError("CORE source must be a string.");
  const match = source.match(/^\s*<core\b[^>]*>([\s\S]*)<\/core\s*>\s*$/i);
  if (!match) throw new CoreSyntaxError("A CORE file must contain one <core> root.");
  if (/<\/?core\b/i.test(match[1])) throw new CoreSyntaxError("Nested <core> roots are not supported.");
  const inner = match[1];
  const xoxeBlocks = extractXOXEBlocks(inner);
  const body = inner.replace(/<xoxe\b[^>]*>[\s\S]*?<\/xoxe\s*>/gi, "");
  const imports = [];
  for (const [index, rawLine] of body.split(/\r?\n/).entries()) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    if (!line.startsWith("import ")) {
      throw new CoreSyntaxError("Unsupported CORE statement on line " + (index + 2) + ": " + line);
    }
    const name = line.slice(7).trim();
    if (!name) throw new CoreSyntaxError("Missing import name on line " + (index + 2) + ".");
    if (name.toLowerCase() === "xoxe cxp") {
      throw new CoreSyntaxError("XOXE is built into CORE. Declare an <xoxe> block inside <core> instead of importing it.");
    }
    if (imports.includes(name)) throw new CoreSyntaxError("Duplicate CORE import: " + name);
    imports.push(name);
  }
  return { imports, xoxeBlocks };
}

export async function loadCore(source, options = {}) {
  const parsed = parseCore(source);
  const roots = options.roots ?? [];
  const resolvedImports = Object.create(null);
  for (const name of parsed.imports) {
    resolvedImports[name] = await resolveCXP(name, roots);
  }

  const combinedSource = [source, ...Object.values(resolvedImports)].join("\n");
  const sectionNames = new Set(["cxp"]);
  for (const block of extractXOXEBlocks(combinedSource)) sectionNames.add(sectionOf(block));

  const sections = Object.create(null);
  for (const section of sectionNames) {
    sections[section] = compileXOXE(combinedSource, { section });
  }

  const rendered = Object.create(null);
  for (const [name, content] of Object.entries(resolvedImports)) {
    rendered[name] = /<xoxe\b/i.test(content)
      ? compileXOXE(content).html
      : escapeHTML(content);
  }

  const fontResult = await loadXOXEFonts(combinedSource, {
    assetRoots: options.assetRoots ?? []
  });

  return {
    imports: resolvedImports,
    importNames: parsed.imports,
    xoxe: sections.cxp,
    sections,
    rendered,
    fonts: fontResult.fonts,
    css: fontResult.css,
    xoxeBlocks: parsed.xoxeBlocks
  };
}
