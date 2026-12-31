import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

export class CXPError extends Error {
  constructor(message, code) {
    super(message);
    this.name = "CXPError";
    this.code = code;
  }
}

function parseEntry(source, filePath) {
  const lines = source.replace(/^\uFEFF/, "").split(/\r?\n/);
  const declarationIndex = lines.findIndex(line => line.trim() !== "" && !line.trim().startsWith("#"));
  if (declarationIndex < 0) {
    throw new CXPError(`Missing name declaration in ${filePath}`, "CXP_MISSING_NAME");
  }

  const declaration = lines[declarationIndex].trim().match(/^name\s*=\s*(.+)$/);
  if (!declaration) {
    throw new CXPError(`Invalid name declaration in ${filePath}`, "CXP_INVALID_NAME");
  }

  const name = declaration[1].trim();
  if (!name) throw new CXPError(`Empty name declaration in ${filePath}`, "CXP_INVALID_NAME");

  const content = lines
    .slice(declarationIndex + 1)
    .filter(line => !line.trimStart().startsWith("#"))
    .join("\n")
    .replace(/^\n+|\n+$/g, "");

  return { name, content };
}

async function findEntries(directory, found = []) {
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT") return found;
    throw error;
  }

  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      await findEntries(fullPath, found);
    } else if (entry.isFile() && entry.name === "txt.xtcr") {
      found.push(fullPath);
    }
  }
  return found;
}

export async function resolveCXP(name, roots = []) {
  if (typeof name !== "string" || !name.trim()) {
    throw new TypeError("CXP content name must be a non-empty string.");
  }
  if (!Array.isArray(roots) || roots.length === 0) {
    throw new CXPError("At least one COXTEX search root is required.", "CXP_NO_ROOTS");
  }

  const matches = [];
  for (const root of roots) {
    const files = await findEntries(path.resolve(root));
    for (const filePath of files) {
      const source = await readFile(filePath, "utf8");
      const entry = parseEntry(source, filePath);
      if (entry.name === name.trim()) matches.push({ ...entry, filePath });
    }
  }

  if (matches.length === 0) {
    throw new CXPError(`COXTEX content not found: ${name}`, "CXP_NOT_FOUND");
  }
  if (matches.length > 1) {
    throw new CXPError(`COXTEX content name is ambiguous: ${name}`, "CXP_AMBIGUOUS");
  }

  return matches[0].content;
}
