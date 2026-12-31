import { parseXOXE3D } from "./xoxe-3d.js";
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
  constructor(message, code = "XOXE_ERROR") {
    super(message);
    this.name = "XOXEError";
    this.code = code;
  }
}

const escapeHtml = value => String(value).replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[c]);

function extractBlocks(source) {
  if (typeof source !== "string") throw new TypeError("XOXE source must be a string.");
  return [...source.matchAll(/<xoxe\b[^>]*>([\s\S]*?)<\/xoxe\s*>/gi)].map(m => m[1]);
}
function assignments(source) {
  const result = Object.create(null);
  let depth = 0;
  for (const raw of source.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const closing = (line.match(/<\/[a-z][a-z0-9_-]*\s*>/gi) || []).length;
    const opening = (line.match(/<[a-z][a-z0-9_-]*\b[^>]*>/gi) || [])
      .filter(tag => !/\/\s*>$/.test(tag)).length;
    if (line.startsWith("<") || depth > 0) {
      depth = Math.max(0, depth + opening - closing);
      continue;
    }
    const m = line.match(/^([a-z][a-z0-9_-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|(.+?))\s*$/i);
    if (m) result[m[1].toLowerCase()] = (m[2] ?? m[3] ?? m[4]).trim();
  }
  return result;
}
function blocksForSection(source, section) {
  return extractBlocks(source).filter(block => assignments(block).section === section);
}
function attributes(source) {
  const out = Object.create(null);
  for (const m of source.matchAll(/([a-z][a-z0-9_-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s/>]+))/gi)) {
    out[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4];
  }
  return out;
}
function safeLength(value, allowUnitless = false) {
  return /^(?:-?0|(?:-?\d+(?:\.\d+)?)(?:px|pt|em|rem|%|vw|vh|ch|ex))$/i.test(value) ||
    (allowUnitless && /^-?\d+(?:\.\d+)?$/.test(value));
}
function safeColor(value) {
  return /^(?:#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})|[a-z]{1,24}|rgba?\(\s*[\d.%\s,]+\)|hsla?\(\s*[\d.%\s,deg]+\))$/i.test(value);
}
function safeCssAtom(value) {
  return !/[;{}<>]|url\s*\(|expression\s*\(/i.test(value);
}

const CSS_MAP = Object.freeze({
  font: "font-family", size: "font-size", weight: "font-weight", italic: "font-style",
  color: "color", background: "background-color", "letter-spacing": "letter-spacing",
  "word-spacing": "word-spacing", "line-height": "line-height", decoration: "text-decoration",
  opacity: "opacity", stretch: "font-stretch", align: "text-align", direction: "direction",
  margin: "margin", "margin-top": "margin-top", "margin-right": "margin-right",
  "margin-bottom": "margin-bottom", "margin-left": "margin-left", padding: "padding",
  "padding-top": "padding-top", "padding-right": "padding-right", "padding-bottom": "padding-bottom",
  "padding-left": "padding-left", "border-radius": "border-radius", "border-width": "border-width",
  "border-color": "border-color", "border-style": "border-style", "outline-width": "outline-width",
  "outline-color": "outline-color", "outline-style": "outline-style", "text-shadow": "text-shadow",
  "box-shadow": "box-shadow", "background-image": "background-image", "text-transform": "text-transform"
});

function styleFor(values, fontAliases = new Set()) {
  const css = [];
  const add = (name, value) => css.push(name + ":" + value);
  for (const [key, property] of Object.entries(CSS_MAP)) {
    let value = values[key];
    if (value === undefined) continue;
    if (!safeCssAtom(value)) throw new XOXEError("Unsafe CSS value for " + key, "XOXE_INVALID_STYLE");
    if (key === "font") {
      if (!/^[\w ,'-]+$/.test(value)) throw new XOXEError("Invalid font family.", "XOXE_INVALID_STYLE");
      value = fontAliases.has(value) ? '"' + value + '"' : value.split(",").map(v => '"' + v.trim().replace(/["']/g, "") + '"').join(",");
    } else if (key === "size" || key === "line-height" || key.endsWith("spacing") || key.startsWith("margin") || key.startsWith("padding") ||
               ["border-radius", "border-width", "outline-width"].includes(key)) {
      if (!safeLength(value, key === "line-height" || key === "word-spacing")) throw new XOXEError("Invalid length for " + key, "XOXE_INVALID_STYLE");
    } else if (key === "weight") {
      if (!/^(100|200|300|400|500|600|700|800|900|normal|bold|bolder|lighter)$/.test(value)) throw new XOXEError("Invalid font weight.", "XOXE_INVALID_STYLE");
    } else if (key === "italic") {
      if (!/^(true|false|italic|normal)$/i.test(value)) throw new XOXEError("Invalid italic value.", "XOXE_INVALID_STYLE");
      value = /^(true|italic)$/i.test(value) ? "italic" : "normal";
    } else if (key === "opacity") {
      if (!Number.isFinite(Number(value)) || Number(value) < 0 || Number(value) > 1) throw new XOXEError("Opacity must be between 0 and 1.", "XOXE_INVALID_STYLE");
    } else if (["color", "background", "border-color", "outline-color"].includes(key)) {
      if (!safeColor(value)) throw new XOXEError("Invalid color for " + key, "XOXE_INVALID_STYLE");
    } else if (key === "align" && !/^(left|right|center|justify|start|end)$/i.test(value)) {
      throw new XOXEError("Invalid text alignment.", "XOXE_INVALID_STYLE");
    } else if (key === "direction" && !/^(ltr|rtl|auto)$/i.test(value)) {
      throw new XOXEError("Invalid text direction.", "XOXE_INVALID_STYLE");
    } else if (key === "decoration" && !/^(none|underline|overline|line-through)$/i.test(value)) {
      throw new XOXEError("Invalid text decoration.", "XOXE_INVALID_STYLE");
    } else if (key === "stretch" && !/^(?:\d+(?:\.\d+)?%|ultra-condensed|extra-condensed|condensed|semi-condensed|normal|semi-expanded|expanded|extra-expanded|ultra-expanded)$/i.test(value)) {
      throw new XOXEError("Invalid font stretch.", "XOXE_INVALID_STYLE");
    } else if (key === "border-style" || key === "outline-style") {
      if (!/^(none|solid|dashed|dotted|double|groove|ridge|inset|outset)$/i.test(value)) throw new XOXEError("Invalid border style.", "XOXE_INVALID_STYLE");
    } else if (key === "text-transform" && !/^(none|capitalize|uppercase|lowercase)$/i.test(value)) {
      throw new XOXEError("Invalid text transform.", "XOXE_INVALID_STYLE");
    }
    add(property, value);
  }

  if (values.gradient !== undefined) {
    const gradient = values.gradient;
    if (!/^(?:linear|radial|conic)(?:-gradient)?\(/i.test(gradient) || !safeCssAtom(gradient)) throw new XOXEError("Invalid gradient.", "XOXE_INVALID_STYLE");
    add("background-image", gradient);
    add("-webkit-background-clip", "text");
    add("background-clip", "text");
    add("color", "transparent");
  }
  if (values.material !== undefined) {
    const material = values.material.toLowerCase();
    const tint = values["material-color"] || values.color || "#08ffc8";
    if (!safeColor(tint)) throw new XOXEError("Invalid material color.", "XOXE_INVALID_STYLE");
    if (material === "metallic") {
      add("background-image", "linear-gradient(180deg,#fff," + tint + ",#59636e," + tint + ")");
      add("-webkit-background-clip", "text"); add("background-clip", "text"); add("color", "transparent");
    } else if (material === "glow") {
      add("color", tint); add("text-shadow", "0 0 5px " + tint + ",0 0 14px " + tint);
    } else if (material === "glass") {
      add("background", "linear-gradient(135deg,rgba(255,255,255,.62),rgba(150,210,255,.12))");
      add("backdrop-filter", "blur(9px)"); add("border", "1px solid rgba(255,255,255,.45)");
    } else if (material === "liquid") {
      add("background-image", "linear-gradient(135deg," + tint + ",#fff," + tint + ")");
      add("-webkit-background-clip", "text"); add("background-clip", "text"); add("color", "transparent");
      add("filter", "drop-shadow(0 3px 4px rgba(0,0,0,.2))");
    } else if (material === "paper") {
      add("text-shadow", "0 1px 0 rgba(255,255,255,.5)");
    } else if (material === "wood") {
      add("background-image", "repeating-linear-gradient(8deg," + tint + ",#8b5a2b 4px,#c58a4d 8px)");
      add("-webkit-background-clip", "text"); add("background-clip", "text"); add("color", "transparent");
    } else if (material === "stone") {
      add("text-shadow", "1px 1px 0 #777,2px 2px 2px rgba(0,0,0,.35)");
    } else if (material === "fabric") {
      add("text-shadow", "0 1px 1px rgba(0,0,0,.25)");
    } else if (material === "flat") {
      // Flat material intentionally adds no effect.
    } else {
      throw new XOXEError("Unsupported material: " + material, "XOXE_UNSUPPORTED_MATERIAL");
    }
  }

  if (values["background-image"] !== undefined &&
      values["background-image"] !== "none" &&
      !/^(?:linear|radial|conic)(?:-gradient)?\(/i.test(values["background-image"])) {
    throw new XOXEError("background-image currently accepts only CSS gradients or none.", "XOXE_INVALID_STYLE");
  }

  const transform = [];
  if (values.rotate !== undefined) {
    if (!/^-?\d+(?:\.\d+)?(?:deg|rad|turn)$/.test(values.rotate)) throw new XOXEError("Invalid rotation.", "XOXE_INVALID_STYLE");
    transform.push("rotate(" + values.rotate + ")");
  }
  if (values.rotatex !== undefined) transform.push("rotateX(" + angle(values.rotatex) + ")");
  if (values.rotatey !== undefined) transform.push("rotateY(" + angle(values.rotatey) + ")");
  if (values.rotatez !== undefined) transform.push("rotateZ(" + angle(values.rotatez) + ")");
  if (values.skewx !== undefined) transform.push("skewX(" + angle(values.skewx) + ")");
  if (values.skewy !== undefined) transform.push("skewY(" + angle(values.skewy) + ")");
  for (const axis of ["x", "y"]) {
    const key = "scale" + axis;
    if (values[key] !== undefined) {
      if (!/^-?\d+(?:\.\d+)?$/.test(values[key]) || Math.abs(Number(values[key])) > 20) throw new XOXEError("Invalid " + key, "XOXE_INVALID_STYLE");
      transform.push("scale" + axis.toUpperCase() + "(" + values[key] + ")");
    }
  }
  if (values.perspective !== undefined) {
    if (!safeLength(values.perspective)) throw new XOXEError("Invalid perspective.", "XOXE_INVALID_STYLE");
    transform.unshift("perspective(" + values.perspective + ")");
  }
  if (transform.length) {
    const origin = values.origin || "center";
    if (!/^(?:center|top|bottom|left|right|top left|top right|bottom left|bottom right|left top|left bottom|right top|right bottom|(?:-?\d+(?:\.\d+)?(?:px|%|em|rem)(?:\s+|$)){1,2})$/i.test(origin)) {
      throw new XOXEError("Invalid transform origin.", "XOXE_INVALID_STYLE");
    }
    add("display", "inline-block"); add("transform", transform.join(" "));
    add("transform-origin", origin);
  }
  if (values.depth !== undefined) {
    if (!safeLength(values.depth)) throw new XOXEError("Invalid depth.", "XOXE_INVALID_STYLE");
    add("text-shadow", "0 1px 0 #888,0 2px 0 #777,0 3px 0 #666,0 4px 0 #555,0 " + values.depth + " 8px rgba(0,0,0,.35)");
  }
  if (values.curve3d === "true") {
    add("display", "inline-block"); add("transform", "perspective(500px) rotateX(12deg)");
  }
  return css.join(";");
}
function angle(value) {
  if (!/^-?\d+(?:\.\d+)?(?:deg|rad|turn)$/.test(value)) throw new XOXEError("Invalid angle.", "XOXE_INVALID_STYLE");
  return value;
}

function parseFontImports(source) {
  const fonts = [];
  for (const [index, rawLine] of source.split(/\r?\n/).entries()) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#") || !/^import\s+font\b/.test(line)) continue;
    const m = line.match(/^import\s+font\s+"([^"]+)"\s+as\s+([A-Za-z][A-Za-z0-9_-]*)\s*$/);
    if (!m) throw new XOXEError("Invalid font import on XOXE line " + (index + 1), "XOXE_INVALID_FONT_IMPORT");
    const relativePath = m[1].replace(/\\/g, "/");
    if (relativePath.startsWith("/") || /^[A-Za-z]:/.test(relativePath) || relativePath.split("/").some(p => p === ".." || p === "")) {
      throw new XOXEError("Font path must stay inside an approved asset root.", "XOXE_UNSAFE_FONT_PATH");
    }
    fonts.push({ relativePath, alias: m[2] });
  }
  return fonts;
}
function isInside(root, target) {
  const rel = path.relative(root, target);
  return rel === "" || (rel !== ".." && !rel.startsWith(".." + path.sep) && !path.isAbsolute(rel));
}
async function findFont(relativePath, assetRoots) {
  if (!Array.isArray(assetRoots) || !assetRoots.length) throw new XOXEError("Font imports require assetRoots.", "XOXE_NO_ASSET_ROOTS");
  const matches = [];
  for (const supplied of assetRoots) {
    let root;
    try { root = await realpath(path.resolve(supplied)); }
    catch (e) { if (e.code === "ENOENT") continue; throw e; }
    let file;
    try { file = await realpath(path.resolve(root, ...relativePath.split("/"))); }
    catch (e) { if (e.code === "ENOENT") continue; throw e; }
    if (!isInside(root, file)) throw new XOXEError("Font path escapes the approved root.", "XOXE_UNSAFE_FONT_PATH");
    const info = await stat(file);
    if (info.isFile()) matches.push({ file, size: info.size });
  }
  if (!matches.length) throw new XOXEError("Font file not found: " + relativePath, "XOXE_FONT_NOT_FOUND");
  if (matches.length > 1) throw new XOXEError("Font file is ambiguous: " + relativePath, "XOXE_FONT_AMBIGUOUS");
  return matches[0];
}
export async function loadXOXEFonts(source, options = {}) {
  const declarations = blocksForSection(source, "cxp").flatMap(parseFontImports);
  const aliases = new Set(), fonts = [];
  for (const declaration of declarations) {
    if (aliases.has(declaration.alias)) throw new XOXEError("Duplicate font alias: " + declaration.alias, "XOXE_DUPLICATE_FONT_ALIAS");
    aliases.add(declaration.alias);
  }
  for (const declaration of declarations) {
    const type = FONT_TYPES[path.extname(declaration.relativePath).toLowerCase()];
    if (!type) throw new XOXEError("Unsupported font format.", "XOXE_UNSUPPORTED_FONT_FORMAT");
    const resolved = await findFont(declaration.relativePath, options.assetRoots ?? []);
    if (resolved.size > MAX_FONT_BYTES) throw new XOXEError("Font exceeds 10 MiB.", "XOXE_FONT_TOO_LARGE");
    const bytes = await readFile(resolved.file);
    const dataUrl = "data:" + type.mime + ";base64," + bytes.toString("base64");
    const css = '@font-face{font-family:"' + declaration.alias + '";src:url("' + dataUrl + '") format("' + type.format + '");font-display: swap}';
    fonts.push({ ...declaration, format: type.format, mimeType: type.mime, dataUrl, css });
  }
  return { fonts, css: fonts.map(f => f.css).join("\n") };
}

function safeSvgPath(value) {
  if (typeof value !== "string" || value.length > 2000 ||
      !/^[MmLlHhVvCcSsQqTtAaZz0-9+.,\s-]+$/.test(value) ||
      !/[Mm]/.test(value)) {
    throw new XOXEError("Invalid SVG path data.", "XOXE_INVALID_PATH");
  }
  const commands = value.match(/[A-Za-z]/g) || [];
  if (commands.some(command => !/[MmLlHhVvCcSsQqTtAaZz]/.test(command))) {
    throw new XOXEError("Unsupported SVG path command.", "XOXE_INVALID_PATH");
  }
  return value.trim();
}

function curvedSvg(content, css, pathData, id) {
  const d = safeSvgPath(pathData);
  return '<svg class="xoxe-curved-text" viewBox="0 0 420 140" role="img" aria-label="' + escapeHtml(content) +
    '" style="width:100%;height:auto;overflow:visible"><defs><path id="' + id +
    '" d="' + escapeHtml(d) + '"/></defs><text style="' + escapeHtml(css) +
    '"><textPath href="#' + id + '" startOffset="50%" text-anchor="middle">' +
    content + '</textPath></text></svg>';
}


function nestedStyleDeclarations(inner) {
  const declarations = [];
  const stack = [Object.create(null)];
  const tokens = String(inner || "").match(/<\/?style\b[^>]*>|[^<]+/gi) || [];
  for (const token of tokens) {
    if (/^<\/style\s*>$/i.test(token)) {
      if (stack.length === 1) throw new XOXEError("Unexpected </style>.", "XOXE_INVALID_STYLE_TREE");
      stack.pop();
    } else if (/^<style\b/i.test(token)) {
      const attrs = attributes(token.replace(/^<style\b|\s*\/?>$/gi, ""));
      stack.push({ ...stack[stack.length - 1], ...attrs });
    } else {
      const value = token.trim();
      if (value) declarations.push({ tag: "word", attrs: { ...stack[stack.length - 1], value }, index: declarations.length });
    }
  }
  if (stack.length !== 1) throw new XOXEError("Unclosed <style> in nested style tree.", "XOXE_INVALID_STYLE_TREE");
  return declarations;
}

function renderInline(baseText, inner, fontAliases, pathPrefix = "xoxe-inline") {
  const source = String(baseText);
  const declarations = [...String(inner || "").matchAll(/<(word|char)\b([^>]*)\/\s*>/gi)]
    .map((match, index) => ({ tag: match[1].toLowerCase(), attrs: attributes(match[2]), index }))
    .concat(nestedStyleDeclarations(inner));
  const words = declarations.filter(item => item.tag === "word");
  const chars = declarations.filter(item => item.tag === "char");
  const isWordChar = char => Boolean(char && /[\p{L}\p{N}_]/u.test(char));
  const renderWords = raw => {
    const matches = [], unmatched = [];
    for (const item of words) {
      const attrs = item.attrs;
      if (attrs.value === undefined || attrs.value === "") throw new XOXEError("<word> requires a non-empty value.", "XOXE_VALUE_REQUIRED");
      const css = styleFor(attrs, fontAliases);
      const escaped = escapeHtml(attrs.value);
      const content = attrs.curve !== undefined
        ? curvedSvg(escaped, css, attrs.path || "M 10 105 Q 210 " + (100 - Math.max(-180, Math.min(180, Number.parseFloat(attrs.curve)))) + " 410 105", pathPrefix + "-word-" + item.index)
        : '<span' + (css ? ' style="' + escapeHtml(css) + '"' : "") + '>' + escaped + '</span>';
      let found = false, at = raw.indexOf(attrs.value);
      while (at !== -1) {
        const before = raw[at - 1], after = raw[at + attrs.value.length];
        if (!isWordChar(before) && !isWordChar(after)) {
          matches.push({ start: at, end: at + attrs.value.length, content, order: item.index });
          found = true;
        }
        at = raw.indexOf(attrs.value, at + attrs.value.length);
      }
      if (!found) unmatched.push(content);
    }
    matches.sort((x,y) => x.start-y.start || x.order-y.order);
    let output = "", cursor = 0;
    for (const match of matches) {
      if (match.start < cursor) continue;
      output += escapeHtml(raw.slice(cursor, match.start)) + match.content;
      cursor = match.end;
    }
    return output + escapeHtml(raw.slice(cursor)) + unmatched.join("");
  };
  if (typeof Intl.Segmenter !== "function") {
    throw new XOXEError("Grapheme-aware character ranges require Intl.Segmenter.", "XOXE_GRAPHEME_UNSUPPORTED");
  }
  const segments = [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(source)].map(item => item.segment);
  const boundaries = [0];
  for (const segment of segments) boundaries.push(boundaries[boundaries.length - 1] + segment.length);
  const ranges = [];
  for (const item of chars) {
    const attrs = item.attrs;
    if (attrs.start !== undefined || attrs.end !== undefined) {
      if (!/^(?:0|[1-9]\d*)$/.test(attrs.start || "") || !/^(?:0|[1-9]\d*)$/.test(attrs.end || "")) {
        throw new XOXEError("Character ranges need non-negative grapheme indexes start and end.", "XOXE_INVALID_RANGE");
      }
      const startIndex = Number(attrs.start), endIndex = Number(attrs.end);
      if (startIndex >= endIndex || endIndex > segments.length) throw new XOXEError("Character range is outside the text.", "XOXE_INVALID_RANGE");
      const start = boundaries[startIndex], end = boundaries[endIndex];
      if (ranges.some(range => start < range.end && end > range.start)) throw new XOXEError("Character ranges cannot overlap.", "XOXE_INVALID_RANGE");
      ranges.push({ start, end, css: styleFor(attrs, fontAliases) });
    } else if (attrs.value === undefined) {
      throw new XOXEError("<char> requires value or start/end.", "XOXE_VALUE_REQUIRED");
    }
  }
  let output = "", cursor = 0;
  for (const range of ranges.sort((x,y) => x.start-y.start)) {
    output += renderWords(source.slice(cursor, range.start));
    const selected = renderWords(source.slice(range.start, range.end));
    output += range.css ? '<span style="' + escapeHtml(range.css) + '">' + selected + '</span>' : selected;
    cursor = range.end;
  }
  output += renderWords(source.slice(cursor));
  for (const item of chars.filter(item => item.attrs.start === undefined && item.attrs.end === undefined)) {
    const attrs = item.attrs, css = styleFor(attrs, fontAliases);
    const escaped = escapeHtml(attrs.value);
    output += css ? '<span style="' + escapeHtml(css) + '">' + escaped + '</span>' : escaped;
  }
  return output;
}

function stripTopLevelTextAssignments(source) {
  let depth = 0;
  const kept = [];
  for (const raw of String(source).split(/\r?\n/)) {
    const line = raw.trim();
    if (depth === 0 && /^[a-z][a-z0-9_-]*\s*=/i.test(line)) continue;
    kept.push(raw);
    const closing = (line.match(/<\/[a-z][a-z0-9_-]*\s*>/gi) || []).length;
    const opening = (line.match(/<[a-z][a-z0-9_-]*\b[^>]*>/gi) || [])
      .filter(tag => !/\/\s*>$/.test(tag)).length;
    depth = Math.max(0, depth + opening - closing);
  }
  return kept.join("\n");
}

function parseTextNodes(block) {
  const nodes = [];
  const pattern = /<text\b([^>]*)>([\s\S]*?)<\/text\s*>/gi;
  for (const m of block.matchAll(pattern)) {
    const body = m[2];
    const values = assignments(body);
    const valueMatch = body.match(/^\s*value\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\r\n]+))\s*(?:\r?\n|$)/i);
    if (!valueMatch) throw new XOXEError("<text> requires a value declaration.", "XOXE_VALUE_REQUIRED");
    const value = (valueMatch[1] ?? valueMatch[2] ?? valueMatch[3]).trim();
    const inner = stripTopLevelTextAssignments(body.replace(valueMatch[0], ""));
    nodes.push({ values: { ...attributes(m[1]), ...values }, value, inner });
  }
  return nodes;
}

export function compileXOXE(source, options = {}) {
  const section = options.section ?? "cxp";
  const blocks = blocksForSection(source, section);
  const fontAliases = new Set(options.fontAliases ?? []);
  const values = options.values ?? Object.create(null);
  const outputs = [], inputs = [], functions = [], timelines = [];
  const meshes = parseXOXE3D(source, { section });
  const inputNames = new Set(), functionNames = new Set(), timelineNames = new Set();
  for (const block of blocks) {
    const blockValues = assignments(block);
    for (const timeline of block.matchAll(/<timeline\b([^>]*)>([\s\S]*?)<\/timeline\s*>/gi)) {
      const attrs = attributes(timeline[1]);
      if (!attrs.name || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(attrs.name)) throw new XOXEError("Timeline needs a valid name.", "XOXE_INVALID_TIMELINE");
      if (timelineNames.has(attrs.name)) throw new XOXEError("Duplicate timeline: " + attrs.name, "XOXE_DUPLICATE_TIMELINE");
      timelineNames.add(attrs.name);
      const duration = attrs.duration || "1s";
      if (!/^(?:\d+(?:\.\d+)?)(?:ms|s)$/.test(duration) || Number.parseFloat(duration) <= 0) throw new XOXEError("Invalid timeline duration.", "XOXE_INVALID_TIMELINE");
      const iterations = attrs.iterations || "1";
      if (!(iterations === "infinite" || /^(?:[1-9]\d*)$/.test(iterations))) throw new XOXEError("Invalid timeline iterations.", "XOXE_INVALID_TIMELINE");
      const timing = attrs.timing || "linear";
      if (!/^(linear|ease|ease-in|ease-out|ease-in-out)$/.test(timing)) throw new XOXEError("Invalid timeline timing.", "XOXE_INVALID_TIMELINE");
      const frames = [];
      for (const frame of timeline[2].matchAll(/<keyframe\b([^>]*)\/\s*>/gi)) {
        const frameAttrs = attributes(frame[1]);
        if (!/^(?:0|100|(?:\d{1,2})(?:\.\d+)?)%$/.test(frameAttrs.at || "")) throw new XOXEError("Keyframe at must be a percentage from 0% to 100%.", "XOXE_INVALID_KEYFRAME");
        const percent = Number.parseFloat(frameAttrs.at);
        if (percent < 0 || percent > 100 || frames.some(item => item.percent === percent)) throw new XOXEError("Duplicate or invalid keyframe position.", "XOXE_INVALID_KEYFRAME");
        const declarations = Object.fromEntries(Object.entries(frameAttrs).filter(([key]) => key !== "at"));
        const css = styleFor(declarations, fontAliases);
        if (!css) throw new XOXEError("Keyframe needs at least one style.", "XOXE_INVALID_KEYFRAME");
        frames.push({ percent, css });
      }
      if (frames.length < 2) throw new XOXEError("Timeline needs at least two keyframes.", "XOXE_INVALID_TIMELINE");
      frames.sort((a,b) => a.percent-b.percent);
      timelines.push({ name: attrs.name, duration, iterations, timing, frames });
    }
    for (const f of block.matchAll(/<function\b([^>]*)>([\s\S]*?)<\/function\s*>/gi)) {
      const attrs = attributes(f[1]);
      if (!attrs.name || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(attrs.name)) throw new XOXEError("Function needs a valid name.", "XOXE_INVALID_FUNCTION");
      if (functionNames.has(attrs.name)) throw new XOXEError("Duplicate function: " + attrs.name, "XOXE_DUPLICATE_FUNCTION");
      functionNames.add(attrs.name);
      const parameters = (attrs.params || "").split(",").map(v => v.trim()).filter(Boolean);
      if (parameters.some(v => !/^[A-Za-z_][A-Za-z0-9_]*$/.test(v)) || new Set(parameters).size !== parameters.length) {
        throw new XOXEError("Invalid or duplicate function parameter.", "XOXE_INVALID_FUNCTION");
      }
      functions.push({ name: attrs.name, parameters, body: f[2].trim() });
    }
    for (const input of block.matchAll(/<input\b([^>]*)\/\s*>/gi)) {
      const attrs = attributes(input[1]);
      if (!attrs.name || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(attrs.name)) throw new XOXEError("Input needs a valid name.", "XOXE_INVALID_INPUT");
      if (inputNames.has(attrs.name)) throw new XOXEError("Duplicate input: " + attrs.name, "XOXE_DUPLICATE_INPUT");
      inputNames.add(attrs.name);
      const type = attrs.type || "text";
      if (!["text", "number", "boolean"].includes(type)) throw new XOXEError("Unsupported input type: " + type, "XOXE_INVALID_INPUT");
      let initial = attrs.value ?? (type === "boolean" ? false : type === "number" ? 0 : "");
      if (type === "number" && !Number.isFinite(Number(initial))) throw new XOXEError("Number input needs a finite numeric value.", "XOXE_INVALID_INPUT");
      if (type === "number") initial = Number(initial);
      if (type === "boolean") {
        if (typeof initial === "string" && /^(true|false)$/i.test(initial)) initial = initial.toLowerCase() === "true";
        else if (typeof initial !== "boolean") throw new XOXEError("Boolean input must be true or false.", "XOXE_INVALID_INPUT");
      }
      const value = Object.hasOwn(values, attrs.name) ? values[attrs.name] : initial;
      if (type === "number" && !Number.isFinite(Number(value))) throw new XOXEError("Invalid runtime number value.", "XOXE_INVALID_INPUT");
      if (type === "boolean" && typeof value !== "boolean") throw new XOXEError("Invalid runtime boolean value.", "XOXE_INVALID_INPUT");
      inputs.push({ name: attrs.name, type, value });
    }
    const inputMap = new Map(inputs.map(input => [input.name, input]));
    for (const node of parseTextNodes(block)) {
      const nodeValues = { ...blockValues, ...node.values };
      let value = node.value;
      if (value.startsWith("$")) {
        const key = value.slice(1);
        if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key) || !inputMap.has(key)) throw new XOXEError("Text binding must reference a declared input.", "XOXE_UNKNOWN_VARIABLE");
        value = String(Object.hasOwn(values, key) ? values[key] : inputMap.get(key).value);
      }
      const css = styleFor(nodeValues, fontAliases);
      const html = renderInline(value, node.inner, fontAliases, "xoxe-" + outputs.length);
      const animation = nodeValues.animation;
      let animationCss = "";
      if (animation !== undefined) {
        const timeline = timelines.find(item => item.name === animation);
        if (!timeline) throw new XOXEError("Unknown timeline: " + animation, "XOXE_TIMELINE_NOT_FOUND");
        animationCss = "animation:xoxe-" + animation + " " + timeline.duration + " " + timeline.timing + " " + timeline.iterations;
      }
      const allCss = [css, animationCss].filter(Boolean).join(";");
      let outputHtml;
      if (nodeValues.curve !== undefined && !/^-?\d+(?:\.\d+)?(?:px|%)$/.test(nodeValues.curve)) throw new XOXEError("Invalid curve amount.", "XOXE_INVALID_STYLE");
      if (nodeValues.curve !== undefined || nodeValues.path !== undefined) {
        const d = nodeValues.path || ("M 10 105 Q 210 " + (100 - Math.max(-180, Math.min(180, Number.parseFloat(nodeValues.curve))) ) + " 410 105");
        outputHtml = curvedSvg(html, [allCss, "font-size:" + (nodeValues.size || "24px"), "fill:" + (nodeValues.color || "#111111")].filter(Boolean).join(";"), d, "xoxe-curve-" + outputs.length);
      } else {
        const binding = nodeValues.bind;
        const bindingAttr = binding ? ' data-xoxe-bind="' + escapeHtml(binding) + '"' : "";
        if (binding && !inputMap.has(binding)) throw new XOXEError("Unknown text binding: " + binding, "XOXE_UNKNOWN_VARIABLE");
        outputHtml = '<span class="xoxe-text"' + bindingAttr + (allCss ? ' style="' + escapeHtml(allCss) + '"' : "") + ">" + html + "</span>";
      }
      outputs.push({ html: outputHtml, value, style: allCss });
    }
  }
  const inputHtml = inputs.map(input => {
    const label = input.name;
    const type = input.type === "boolean" ? "checkbox" : input.type;
    const common = ' data-xoxe-input="' + escapeHtml(input.name) + '" aria-label="' + escapeHtml(label) + '"';
    if (input.type === "boolean") return '<label class="xoxe-control"><input type="checkbox"' + common + (input.value ? " checked" : "") + '>' + escapeHtml(label) + '</label>';
    return '<label class="xoxe-control"><span>' + escapeHtml(label) + '</span><input type="' + type + '"' + common + ' value="' + escapeHtml(input.value) + '"></label>';
  }).join("\n");
  const animationCss = timelines.map(timeline => "@keyframes xoxe-" + timeline.name + "{" +
    timeline.frames.map(frame => frame.percent + "%{" + frame.css + "}").join("") + "}").join("\n");
  const html = [animationCss ? "<style>" + animationCss + "</style>" : "", inputHtml, outputs.map(o => o.html).join("\n")].filter(Boolean).join("\n");
  const browserScript = `(()=>{const root=document;root.addEventListener("input",e=>{const el=e.target;if(!el||!el.hasAttribute("data-xoxe-input"))return;const name=el.getAttribute("data-xoxe-input");const value=el.type==="checkbox"?el.checked:el.type==="number"?Number(el.value):el.value;root.querySelectorAll("[data-xoxe-bind]").forEach(node=>{if(node.getAttribute("data-xoxe-bind")===name)node.textContent=String(value)});root.dispatchEvent(new CustomEvent("xoxe:change",{detail:{name,value}}))})})();`;
  return { section, html, outputs, inputs, functions, timelines, animations: timelines, animationCss, browserScript, meshes };
}

export function renderXOXEText(source, options = {}) {
  return compileXOXE(source, options).html;
}

export function runXOXE(source, options = {}) {
  let compiled = compileXOXE(source, options);
  const state = Object.create(null);
  for (const input of compiled.inputs) state[input.name] = input.value;
  const functionMap = new Map(compiled.functions.map(fn => [fn.name, fn]));
  const render = () => {
    compiled = compileXOXE(source, { ...options, values: state });
    return compiled;
  };
  const call = (name, args = {}) => {
    const fn = functionMap.get(name);
    if (!fn) throw new XOXEError("Unknown XOXE function: " + name, "XOXE_FUNCTION_NOT_FOUND");
    if (!args || typeof args !== "object" || Array.isArray(args)) throw new XOXEError("Function arguments must be an object.", "XOXE_INVALID_ARGUMENTS");
    for (const key of Object.keys(args)) if (!fn.parameters.includes(key)) throw new XOXEError("Unexpected function argument: " + key, "XOXE_INVALID_ARGUMENTS");
    const scope = Object.assign(Object.create(null), state, args);
    for (const raw of fn.body.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line.startsWith("#")) continue;
      const set = line.match(/^set\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.+)$/);
      const update = line.match(/^update\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.+)$/);
      if (set || update) {
        const match = set || update;
        const key = match[1], rawValue = match[2].trim();
        if (rawValue.startsWith("$") && !Object.hasOwn(scope, rawValue.slice(1))) throw new XOXEError("Unknown variable: " + rawValue.slice(1), "XOXE_UNKNOWN_VARIABLE");
        const value = rawValue.startsWith("$") ? scope[rawValue.slice(1)] : rawValue.replace(/^["']|["']$/g, "");
        state[key] = value; scope[key] = value;
      } else throw new XOXEError("Unsupported function statement: " + line, "XOXE_UNSUPPORTED_STATEMENT");
    }
    render();
    return { ...state };
  };
  const runtime = {
    ...compiled,
    call,
    render: () => render()
  };
  Object.defineProperty(runtime, "state", { enumerable: true, get: () => ({ ...state }) });
  Object.defineProperty(runtime, "html", { enumerable: true, get: () => render().html });
  Object.defineProperty(runtime, "inputs", { enumerable: true, get: () => render().inputs });
  return runtime;
}
