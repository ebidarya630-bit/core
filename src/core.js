import { resolveCXP } from "./cxp.js";
import { loadXOXEFonts, renderXOXEText } from "./xoxe.js";

export class CoreSyntaxError extends Error {
  constructor(message) {
    super(message);
    this.name = "CoreSyntaxError";
  }
}

export function parseCore(source) {
  if (typeof source !== "string") {
    throw new TypeError("CORE source must be a string.");
  }

  const match = source.match(/^\s*<core>\s*([\s\S]*?)\s*<\/core>\s*$/);
  if (!match) {
    throw new CoreSyntaxError("A CORE file must contain one <core> root.");
  }

  const imports = [];
  for (const [index, rawLine] of match[1].split(/\r?\n/).entries()) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    if (!line.startsWith("import ")) {
      throw new CoreSyntaxError(`Unsupported CORE statement on line ${index + 2}: ${line}`);
    }

    const name = line.slice(7).trim();
    if (!name) throw new CoreSyntaxError(`Missing CXP content name on line ${index + 2}.`);
    imports.push(name);
  }

  return { imports };
}

export async function loadCore(source, options = {}) {
  const parsed = parseCore(source);
  const roots = options.roots ?? [];
  if (!Array.isArray(roots)) {
    throw new TypeError("CORE option 'roots' must be an array of directories.");
  }

  const imports = Object.create(null);
  const extensions = { xoxeCxp: false };

  for (const name of parsed.imports) {
    if (name === "xoxe cxp") {
      if (extensions.xoxeCxp) throw new Error("Duplicate extension: xoxe cxp");
      extensions.xoxeCxp = true;
      continue;
    }
    if (Object.hasOwn(imports, name)) {
      throw new Error(`Duplicate CXP import: ${name}`);
    }
    imports[name] = await resolveCXP(name, roots);
  }

  const xoxe = extensions.xoxeCxp
    ? await loadXOXEFonts(Object.values(imports).join("\n"), { assetRoots: options.assetRoots ?? [] })
    : { fonts: [], css: "" };
  const rendered = Object.create(null);
  if (extensions.xoxeCxp) {
    const fontAliases = xoxe.fonts.map(font => font.alias);
    for (const [name, text] of Object.entries(imports)) {
      rendered[name] = renderXOXEText(text, { fontAliases, section: "cxp" });
    }
  }

  return { imports, extensions, xoxe, rendered };
}
