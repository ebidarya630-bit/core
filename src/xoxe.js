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

function renderInline(text, fontAliases) {
  let html = "";
  let cursor = 0;
  const token = /<(word|char)\b([^>]*)\/\s*>/gi;
  for (const m of text.matchAll(token)) {
    html += escapeHtml(text.slice(cursor, m.index));
    const attrs = attributes(m[2]);
    const tag = m[1].toLowerCase();
    const key = tag === "word" ? "value" : "value";
    if (attrs[key] === undefined) throw new XOXEError("<" + tag + "> requires value.", "XOXE_VALUE_REQUIRED");
    const css = styleFor(attrs, fontAliases);
    const content = escapeHtml(attrs.value);
    if (attrs.curve !== undefined) {
      if (!/^-?\d+(?:\.\d+)?(?:px|%)$/.test(attrs.curve)) throw new XOXEError("Invalid curve amount.", "XOXE_INVALID_STYLE");
      const amount = Math.max(-180, Math.min(180, Number.parseFloat(attrs.curve)));
      const pathId = "xoxe-inline-curve-" + cursor;
      html += '<svg viewBox="0 0 420 140" role="img" aria-label="' + content + '" style="width:100%;height:auto;overflow:visible"><defs><path id="' + pathId + '" d="M 10 105 Q 210 ' + (100 - amount) + ' 410 105"/></defs><text style="' + escapeHtml(css) + '"><textPath href="#' + pathId + '" startOffset="50%" text-anchor="middle">' + content + '</textPath></text></svg>';
    } else {
      html += css ? '<span style="' + escapeHtml(css) + '">' + content + "</span>" : content;
    }
    cursor = m.index + m[0].length;
  }
  return html + escapeHtml(text.slice(cursor));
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
    const inner = body.split(/\r?\n/).filter(line => /^\s*<(?:word|char)\b/i.test(line)).join("\n");
    nodes.push({ values: { ...attributes(m[1]), ...values }, value, inner });
  }
  return nodes;
}

export function compileXOXE(source, options = {}) {
  const section = options.section ?? "cxp";
  const blocks = blocksForSection(source, section);
  const fontAliases = new Set(options.fontAliases ?? []);
  const outputs = [];
  const inputs = [];
  const functions = [];
  const inputNames = new Set();
  const functionNames = new Set();
  for (const block of blocks) {
    const blockValues = assignments(block);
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
      let value = attrs.value ?? (type === "boolean" ? false : type === "number" ? 0 : "");
      if (type === "number" && (!Number.isFinite(Number(value)))) throw new XOXEError("Number input needs a finite numeric value.", "XOXE_INVALID_INPUT");
      if (type === "number") value = Number(value);
      if (type === "boolean") {
        if (typeof value === "string" && /^(true|false)$/i.test(value)) value = value.toLowerCase() === "true";
        else if (typeof value !== "boolean") throw new XOXEError("Boolean input must be true or false.", "XOXE_INVALID_INPUT");
      }
      inputs.push({ name: attrs.name, type, value });
    }
    for (const node of parseTextNodes(block)) {
      const values = { ...blockValues, ...node.values };
      const css = styleFor(values, fontAliases);
      const html = renderInline(node.inner ? node.value + node.inner : node.value, fontAliases);
      const allCss = [css, values.align ? "text-align:" + values.align : "", values.direction ? "direction:" + values.direction : ""].filter(Boolean).join(";");
      let outputHtml;
      if (values.curve !== undefined) {
        if (!/^-?\d+(?:\.\d+)?(?:px|%)$/.test(values.curve)) throw new XOXEError("Invalid curve amount.", "XOXE_INVALID_STYLE");
        const amount = Math.max(-180, Math.min(180, Number.parseFloat(values.curve)));
        const controlY = 100 - amount;
        const id = "xoxe-curve-" + outputs.length;
        const fontSize = values.size && safeLength(values.size) ? values.size : "24px";
        outputHtml = '<svg class="xoxe-curved-text" viewBox="0 0 420 140" role="img" aria-label="' + escapeHtml(node.value) + '" style="width:100%;height:auto;overflow:visible"><defs><path id="' + id + '" d="M 10 105 Q 210 ' + controlY + ' 410 105"/></defs><text style="' + escapeHtml([allCss, "font-size:" + fontSize, "fill:" + (values.color || "#111111")].filter(Boolean).join(";")) + '"><textPath href="#' + id + '" startOffset="50%" text-anchor="middle">' + html + '</textPath></text></svg>';
      } else {
        outputHtml = '<span class="xoxe-text"' + (allCss ? ' style="' + escapeHtml(allCss) + '"' : "") + ">" + html + "</span>";
      }
      outputs.push({ html: outputHtml, value: node.value, style: allCss });
    }
  }
  return { section, html: outputs.map(o => o.html).join("\n"), outputs, inputs, functions };
}

export function renderXOXEText(source, options = {}) {
  return compileXOXE(source, options).html;
}

export function runXOXE(source, options = {}) {
  const compiled = compileXOXE(source, options);
  const state = Object.create(null);
  for (const input of compiled.inputs) state[input.name] = input.value;
  const functionMap = new Map(compiled.functions.map(fn => [fn.name, fn]));
  const call = (name, args = {}) => {
    const fn = functionMap.get(name);
    if (!fn) throw new XOXEError("Unknown XOXE function: " + name, "XOXE_FUNCTION_NOT_FOUND");
    if (!args || typeof args !== "object" || Array.isArray(args)) throw new XOXEError("Function arguments must be an object.", "XOXE_INVALID_ARGUMENTS");
    for (const key of Object.keys(args)) {
      if (!fn.parameters.includes(key)) throw new XOXEError("Unexpected function argument: " + key, "XOXE_INVALID_ARGUMENTS");
    }
    const scope = Object.assign(Object.create(null), state, args);
    for (const raw of fn.body.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line.startsWith("#")) continue;
      const set = line.match(/^set\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.+)$/);
      const update = line.match(/^update\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.+)$/);
      if (set || update) {
        const match = set || update;
        const key = match[1], rawValue = match[2].trim();
        if (rawValue.startsWith("$") && !Object.hasOwn(scope, rawValue.slice(1))) {
          throw new XOXEError("Unknown variable: " + rawValue.slice(1), "XOXE_UNKNOWN_VARIABLE");
        }
        const value = rawValue.startsWith("$") ? scope[rawValue.slice(1)] : rawValue.replace(/^["']|["']$/g, "");
        state[key] = value;
        scope[key] = value;
      } else {
        throw new XOXEError("Unsupported function statement: " + line, "XOXE_UNSUPPORTED_STATEMENT");
      }
    }
    return { ...state };
  };
  return { ...compiled, state: { ...state }, call };
}
