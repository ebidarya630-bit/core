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

function blocksForSection(source, section) {
  return extractBlocks(source).filter(block => {
    const assignments = parseAssignments(block);
    return assignments.section === section;
  });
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
  const declarations = blocksForSection(source, "cxp").flatMap(parseFontImports);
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

  return { fonts, css: fonts.map(font => font.css).join("\n") };
}


const STYLE_PROPERTIES = Object.freeze({
  font: "font-family",
  size: "font-size",
  weight: "font-weight",
  italic: "font-style",
  color: "color",
  background: "background-color",
  "letter-spacing": "letter-spacing",
  "line-height": "line-height",
  decoration: "text-decoration",
  opacity: "opacity",
  stretch: "font-stretch"
});

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function parseAssignments(source) {
  const values = Object.create(null);
  for (const rawLine of source.split(/\\r?\\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#") || line.startsWith("<") || line.startsWith("</")) continue;
    const match = line.match(/^([a-z][a-z-]*)\\s*=\\s*(?:"([^"]*)"|'([^']*)'|(.+?))\\s*$/i);
    if (match) values[match[1].toLowerCase()] = (match[2] ?? match[3] ?? match[4]).trim();
  }
  return values;
}

function parseWordAttributes(source) {
  const attributes = Object.create(null);
  const pattern = /([a-z][a-z-]*)\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s]+))/gi;
  for (const match of source.matchAll(pattern)) {
    attributes[match[1].toLowerCase()] = match[2] ?? match[3] ?? match[4];
  }
  return attributes;
}

function cssFor(values, fontAliases) {
  const declarations = [];
  for (const [key, cssName] of Object.entries(STYLE_PROPERTIES)) {
    let value = values[key];
    if (value === undefined) continue;
    if (key === "font") {
      if (!/^[A-Za-z][A-Za-z0-9_-]*$/.test(value) && !/^[A-Za-z0-9 ,_-]+$/.test(value)) {
        throw new XOXEError("Invalid font family or alias.", "XOXE_INVALID_STYLE");
      }
      if (/^[A-Za-z][A-Za-z0-9_-]*$/.test(value) && fontAliases.has(value)) value = '"' + value + '"';
      else value = value.split(",").map(item => '"' + item.trim().replace(/"/g, "") + '"').join(",");
    }
    if (key === "size" && !/^(?:\\d+(?:\\.\\d+)?)(?:px|pt|em|rem|%)$/.test(value)) {
      throw new XOXEError("XOXE size needs a supported unit.", "XOXE_INVALID_STYLE");
    }
    if (key === "weight" && !/^(?:[1-9]00|normal|bold|bolder|lighter)$/.test(value)) {
      throw new XOXEError("Invalid XOXE font weight.", "XOXE_INVALID_STYLE");
    }
    if (key === "italic" && !/^(?:true|false|italic|normal)$/i.test(value)) {
      throw new XOXEError("Invalid XOXE italic value.", "XOXE_INVALID_STYLE");
    }
    if (key === "italic") value = /^(true|italic)$/i.test(value) ? "italic" : "normal";
    if (key === "opacity" && (!Number.isFinite(Number(value)) || Number(value) < 0 || Number(value) > 1)) {
      throw new XOXEError("XOXE opacity must be between 0 and 1.", "XOXE_INVALID_STYLE");
    }
    if (["color", "background"].includes(key) && !/^(#[0-9a-f]{3,8}|[a-z]{1,24}|rgba?\\([0-9.,%\\s]+\\))$/i.test(value)) {
      throw new XOXEError("Invalid XOXE color value.", "XOXE_INVALID_STYLE");
    }
    if (key === "decoration" && !/^(none|underline|overline|line-through)$/i.test(value)) {
      throw new XOXEError("Invalid XOXE decoration.", "XOXE_INVALID_STYLE");
    }
    if (key === "stretch" && !/^(?:\\d+(?:\\.\\d+)?%|condensed|expanded|normal)$/i.test(value)) {
      throw new XOXEError("Invalid XOXE stretch value.", "XOXE_INVALID_STYLE");
    }
    if (["letter-spacing", "line-height"].includes(key) && !/^(?:\\d+(?:\\.\\d+)?(?:px|pt|em|rem|%)|normal)$/i.test(value)) {
      throw new XOXEError("Invalid XOXE spacing value.", "XOXE_INVALID_STYLE");
    }
    declarations.push(cssName + ":" + value);
  }
  if (values.material) {
    const material = values.material.toLowerCase();
    if (material === "metallic") {
      const tint = values["material-color"] || values.color || "#b8c2cc";
      if (!/^#[0-9a-f]{3,8}$/i.test(tint)) throw new XOXEError("Invalid material color.", "XOXE_INVALID_STYLE");
      declarations.push("background:linear-gradient(180deg,#ffffff," + tint + ",#59636e," + tint + ")");
      declarations.push("-webkit-background-clip:text;background-clip:text;color:transparent");
    } else if (material === "glow") {
      const tint = values["material-color"] || values.color || "#08ffc8";
      if (!/^#[0-9a-f]{3,8}$/i.test(tint)) throw new XOXEError("Invalid material color.", "XOXE_INVALID_STYLE");
      declarations.push("color:" + tint, "text-shadow:0 0 8px " + tint);
    } else if (material !== "flat") {
      throw new XOXEError("This material renderer is not implemented yet: " + material, "XOXE_UNSUPPORTED_MATERIAL");
    }
  }
  return declarations.join(";");
}

export function renderXOXEText(source, options = {}) {
  const section = options.section ?? "cxp";
  const blocks = blocksForSection(source, section);
  const fontAliases = new Set(options.fontAliases ?? []);
  const rendered = [];
  for (const block of blocks) {
    const textMatch = block.match(/<text\\b([^>]*)>([\\s\\S]*?)<\\/text\\s*>/i);
    if (!textMatch) continue;
    const body = textMatch[2];
    const valueMatch = body.match(/^\\s*value\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\r\\n]+))\\s*(?:\\r?\\n|$)/i);
    const assignments = parseAssignments(body);
    const textValue = valueMatch ? (valueMatch[1] ?? valueMatch[2] ?? valueMatch[3]).trim() : "";
    const wordPattern = /<word\\b([^>]*)\\/\\s*>/gi;
    const words = [...body.matchAll(wordPattern)].map(match => parseWordAttributes(match[1]));
    const baseCss = cssFor(assignments, fontAliases);
    let html = escapeHtml(textValue);
    for (const word of words) {
      if (!word.value) throw new XOXEError("Each <word> needs a value attribute.", "XOXE_WORD_VALUE_REQUIRED");
      const style = cssFor(word, fontAliases);
      if (!style) continue;
      const escapedWord = escapeHtml(word.value);
      const escapedHtmlWord = escapedWord.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\\\$&");
      const matcher = new RegExp("(^|\\\\s)(" + escapedHtmlWord + ")(?=$|\\\\s)", "g");
      html = html.replace(matcher, (_all, prefix, found) => prefix + '<span style="' + escapeHtml(style) + '">' + found + "</span>");
    }
    const align = assignments.align;
    const direction = assignments.direction;
    if (align && !/^(left|right|center|justify)$/i.test(align)) throw new XOXEError("Invalid text alignment.", "XOXE_INVALID_STYLE");
    if (direction && !/^(ltr|rtl|auto)$/i.test(direction)) throw new XOXEError("Invalid text direction.", "XOXE_INVALID_STYLE");
    const outer = [baseCss, align ? "text-align:" + align : "", direction ? "direction:" + direction : ""].filter(Boolean).join(";");
    rendered.push('<span' + (outer ? ' style="' + escapeHtml(outer) + '"' : "") + ">" + html + "</span>");
  }
  return rendered.join("\\n");
}
