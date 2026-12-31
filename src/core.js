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
    if (name === "xoxe cxp") throw new CoreSyntaxError("XOXE CXP belongs to the independent CXP-core package, not CORE.");
    if (imports.includes(name)) throw new CoreSyntaxError("Duplicate CORE import: " + name);
    imports.push(name);
  }
  return { imports };
}

// CORE parses its own source only. CXP/COXTEX resolution and XOXE compilation
// are deliberately owned by the independent @axt/cxp-core package.
export function loadCore(source) {
  return parseCore(source);
}
