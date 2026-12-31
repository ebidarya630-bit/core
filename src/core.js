import { resolveCXP } from "./cxp.js";
import { loadXOXEFonts, compileXOXE, runXOXE } from "./xoxe.js";

export class CoreSyntaxError extends Error {
  constructor(message) {
    super(message);
    this.name = "CoreSyntaxError";
  }
}

export function parseCore(source) {
  if (typeof source !== "string") throw new TypeError("CORE source must be a string.");
  const match = source.match(/^\s*<core>\s*([\s\S]*?)\s*<\/core>\s*$/);
  if (!match) throw new CoreSyntaxError("A CORE file must contain one <core> root.");
  const imports = [];
  for (const [index, rawLine] of match[1].split(/\r?\n/).entries()) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    if (!line.startsWith("import ")) throw new CoreSyntaxError("Unsupported CORE statement on line " + (index + 2) + ": " + line);
    const name = line.slice(7).trim();
    if (!name) throw new CoreSyntaxError("Missing import name on line " + (index + 2) + ".");
    imports.push(name);
  }
  return { imports };
}

export async function loadCore(source, options = {}) {
  const parsed = parseCore(source);
  const roots = options.roots ?? [];
  if (!Array.isArray(roots)) throw new TypeError("CORE option 'roots' must be an array.");
  const imports = Object.create(null);
  const extensions = { xoxeCxp: false };
  for (const name of parsed.imports) {
    if (name === "xoxe cxp") {
      if (extensions.xoxeCxp) throw new CoreSyntaxError("Duplicate extension: xoxe cxp");
      extensions.xoxeCxp = true;
      continue;
    }
    if (Object.hasOwn(imports, name)) throw new CoreSyntaxError("Duplicate CXP import: " + name);
    imports[name] = await resolveCXP(name, roots);
  }

  const combinedSource = Object.values(imports).join("\n");
  const xoxe = extensions.xoxeCxp
    ? await loadXOXEFonts(combinedSource, { assetRoots: options.assetRoots ?? [] })
    : { fonts: [], css: "" };
  const rendered = Object.create(null);
  const compiled = Object.create(null);
  const functions = Object.create(null);
  if (extensions.xoxeCxp) {
    const fontAliases = xoxe.fonts.map(font => font.alias);
    for (const [name, content] of Object.entries(imports)) {
      const result = compileXOXE(content, { fontAliases, section: "cxp" });
      compiled[name] = result;
      rendered[name] = result.html;
      functions[name] = result.functions;
    }
  }
  return {
    imports,
    extensions,
    xoxe: { ...xoxe, compiled, functions },
    rendered,
    runXOXE: (contentName, functionName, args = {}) => {
      if (!extensions.xoxeCxp) throw new CoreSyntaxError("XOXE CXP is not enabled.");
      if (!Object.hasOwn(imports, contentName)) throw new CoreSyntaxError("Unknown CXP content: " + contentName);
      return runXOXE(imports[contentName], { section: "cxp", fontAliases: xoxe.fonts.map(font => font.alias) }).call(functionName, args);
    }
  };
}
