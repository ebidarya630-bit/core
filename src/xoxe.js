import { readFile, realpath, stat } from "node:fs/promises";
import path from "node:path";

const FONT_TYPES = Object.freeze({
  ".woff2": { mime: "font/woff2", format: "woff2" },
  ".woff": { mime: "font/woff", format: "woff" },
  ".ttf": { mime: "font/ttf", format: "truetype" },
  ".otf": { mime: "font/otf", format: "opentype" }
});
const MAX_FONT_BYTES = 10 * 1024 * 1024;

export class XOXEError extends Error {
  constructor(message, code) {
    super(message);
    this.name = "XOXEError";
    this.code = code;
  }
}

function extractBlocks(source) {
  if (typeof source !== "string") {
    throw new TypeError("XOXE source must be a string.");
  }
  const blocks = [];
  const pattern = /<xoxe\s*>([\s\S]*?)<\/xoxe\s*>/gi;
  for (const match of source.matchAll(pattern)) blocks.push(match[1]);
  return blocks;
}

function parseFontImports(source) {
  const fonts = [];
  for (const [index, rawLine] of source.split(/\r?\n/).entries()) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    if (!/^import\s+font\b/.test(line)) continue;

    const match = line.match(/^import\s+font\s+"([^"]+)"\s+as\s+([A-Za-z][A-Za-z0-9_-]*)\s*$/);
    if (!match) {
      throw new XOXEError(`Invalid font import on XOXE line ${index + 1}: ${line}`, "XOXE_INVALID_FONT_IMPORT");
    }

    const relativePath = match[1].replace(/\\/g, "/");
    const alias = match[2];
    if (relativePath.startsWith("/") || /^[A-Za-z]:/.test(relativePath) ||
        relativePath.split("/").some(part => part === ".." || part === "")) {
      throw new XOXEError(`Font path must be a safe project-relative path: ${relativePath}`, "XOXE_UNSAFE_FONT_PATH");
    }

    fonts.push({ relativePath, alias });
  }
  return fonts;
}

function isInside(root, target) {
  const relative = path.relative(root, target);
  return relative === "" || (!relative.startsWith(`..${path.sep}`) && relative !== ".." && !path.isAbsolute(relative));
}

async function findFont(relativePath, assetRoots) {
  if (!Array.isArray(assetRoots) || assetRoots.length === 0) {
    throw new XOXEError("Font imports require at least one asset root.", "XOXE_NO_ASSET_ROOTS");
  }

  const matches = [];
  for (const suppliedRoot of assetRoots) {
    let root;
    try {
      root = await realpath(path.resolve(suppliedRoot));
    } catch (error) {
      if (error.code === "ENOENT") continue;
      throw error;
    }

    const candidate = path.resolve(root, ...relativePath.split("/"));
    let file;
    try {
      file = await realpath(candidate);
    } catch (error) {
      if (error.code === "ENOENT") continue;
      throw error;
    }

    if (!isInside(root, file)) {
      throw new XOXEError(`Font path escapes the allowed asset root: ${relativePath}`, "XOXE_UNSAFE_FONT_PATH");
    }
    const info = await stat(file);
    if (!info.isFile()) continue;
    matches.push({ file, size: info.size });
  }

  if (matches.length === 0) {
    throw new XOXEError(`Font file not found in the allowed asset roots: ${relativePath}`, "XOXE_FONT_NOT_FOUND");
  }
  if (matches.length > 1) {
    throw new XOXEError(`Font file is ambiguous across asset roots: ${relativePath}`, "XOXE_FONT_AMBIGUOUS");
  }
  return matches[0];
}

function quoteCss(value) {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\\"');
}

export async function loadXOXEFonts(source, options = {}) {
  const assetRoots = options.assetRoots ?? [];
  const declarations = extractBlocks(source).flatMap(parseFontImports);
  const aliases = new Set();
  const fonts = [];

  for (const declaration of declarations) {
    if (aliases.has(declaration.alias)) {
      throw new XOXEError(`Duplicate XOXE font alias: ${declaration.alias}`, "XOXE_DUPLICATE_FONT_ALIAS");
    }
    aliases.add(declaration.alias);

    const extension = path.extname(declaration.relativePath).toLowerCase();
    const type = FONT_TYPES[extension];
    if (!type) {
      throw new XOXEError(`Unsupported font format: ${extension || "(no extension)"}`, "XOXE_UNSUPPORTED_FONT_FORMAT");
    }

    const resolved = await findFont(declaration.relativePath, assetRoots);
    if (resolved.size > MAX_FONT_BYTES) {
      throw new XOXEError(`Font exceeds the 10 MiB size limit: ${declaration.relativePath}`, "XOXE_FONT_TOO_LARGE");
    }

    const bytes = await readFile(resolved.file);
    const dataUrl = `data:${type.mime};base64,${bytes.toString("base64")}`;
    const css = `@font-face { font-family: "${quoteCss(declaration.alias)}"; src: url("${dataUrl}") format("${type.format}"); font-display: swap; }`;
    fonts.push({
      alias: declaration.alias,
      path: declaration.relativePath,
      format: type.format,
      mimeType: type.mime,
      dataUrl,
      css
    });
  }

  return { fonts, css: fonts.map(font => font.css).join("\\n") };
}
