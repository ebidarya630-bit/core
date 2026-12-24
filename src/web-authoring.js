const VOID = new Set(["area","base","br","col","embed","hr","img","input","link","meta","param","source","track","wbr"]);
const BOOLEAN = new Set(["allowfullscreen","async","autofocus","autoplay","checked","controls","defer","disabled","hidden","multiple","muted","open","readonly","required","selected"]);
const URL_ATTRS = new Set(["action","formaction","href","src","xlink:href"]);
const SAFE_NAME = /^[A-Za-z][A-Za-z0-9:_-]*$/;
const NODE = Symbol("CORE_HTML_NODE");

export class CoreWebAuthoringError extends Error {
  constructor(message, code = "CORE_WEB_AUTHORING_ERROR") {
    super(message); this.name = "CoreWebAuthoringError"; this.code = code;
  }
}
function ownEntries(value, label) {
  if (value == null || typeof value !== "object" || Array.isArray(value)) throw new TypeError(label + " must be an object.");
  return Object.keys(value).map(key => {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !Object.hasOwn(descriptor, "value")) throw new CoreWebAuthoringError(label + " cannot contain accessors.", "CORE_WEB_UNSAFE_VALUE");
    return [key, descriptor.value];
  });
}
function escapeHtml(value) {
  return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function validateUrl(value, name) {
  const raw = String(value).trim();
  if (/^(?:javascript|vbscript|data):/i.test(raw)) throw new CoreWebAuthoringError("Unsafe URL in attribute '" + name + "'.", "CORE_WEB_UNSAFE_URL");
  return raw;
}
export function htmlText(value) {
  return Object.freeze({ [NODE]: true, type: "text", value: String(value) });
}
export function htmlElement(tag, attributes = {}, children = []) {
  if (typeof tag !== "string" || !SAFE_NAME.test(tag)) throw new CoreWebAuthoringError("Invalid HTML element name.", "CORE_WEB_INVALID_TAG");
  const name = tag.toLowerCase();
  if (!Array.isArray(children)) children = [children];
  const attrs = [];
  for (const [rawName, rawValue] of ownEntries(attributes, "HTML attributes")) {
    const key = rawName.toLowerCase();
    if (!SAFE_NAME.test(key) || key.startsWith("on")) throw new CoreWebAuthoringError("Invalid or event-handler HTML attribute '" + rawName + "'.", "CORE_WEB_INVALID_ATTRIBUTE");
    if (rawValue == null || rawValue === false) continue;
    if (BOOLEAN.has(key)) { if (rawValue) attrs.push([key, true]); continue; }
    let value = rawValue;
    if (URL_ATTRS.has(key)) value = validateUrl(value, key);
    if (typeof value !== "string" && typeof value !== "number") throw new TypeError("HTML attribute values must be strings, numbers, or booleans.");
    attrs.push([key, String(value)]);
  }
  if (VOID.has(name) && children.length) throw new CoreWebAuthoringError("Void HTML elements cannot have children.", "CORE_WEB_VOID_CHILDREN");
  for (const child of children) if (!child || child[NODE] !== true) throw new TypeError("HTML children must be created with htmlText() or htmlElement().");
  return Object.freeze({ [NODE]: true, type: "element", tag: name, attributes: Object.freeze(attrs), children: Object.freeze([...children]) });
}
function renderNode(node) {
  if (node.type === "text") return escapeHtml(node.value);
  if (node.type === "fragment") return node.children.map(renderNode).join("");
  const attrs = node.attributes.map(([key, value]) => value === true ? " " + key : " " + key + '="' + escapeHtml(value) + '"').join("");
  if (VOID.has(node.tag)) return "<" + node.tag + attrs + ">";
  return "<" + node.tag + attrs + ">" + node.children.map(renderNode).join("") + "</" + node.tag + ">";
}
export function htmlRender(node) {
  if (!node || node[NODE] !== true) throw new TypeError("htmlRender expects a CORE HTML node.");
  return renderNode(node);
}
export function htmlDocument(options = {}) {
  const data = Object.fromEntries(ownEntries(options, "HTML document options"));
  const lang = data.lang == null ? "en" : String(data.lang);
  const title = data.title == null ? "" : String(data.title);
  const head = Array.isArray(data.head) ? data.head : (data.head == null ? [] : [data.head]);
  const body = Array.isArray(data.body) ? data.body : (data.body == null ? [] : [data.body]);
  const renderList = nodes => nodes.map(node => htmlRender(node)).join("");
  return "<!doctype html><html lang=\"" + escapeHtml(lang) + "\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"><title>" + escapeHtml(title) + "</title>" + renderList(head) + "</head><body>" + renderList(body) + "</body></html>";
}
function cssValue(value, property) {
  if (typeof value !== "string" && typeof value !== "number") throw new TypeError("CSS values must be strings or numbers.");
  const result = String(value).trim();
  if (!result || /[{};]/.test(result) || /expression\s*\(|javascript\s*:/i.test(result)) throw new CoreWebAuthoringError("Unsafe CSS value for '" + property + "'.", "CORE_WEB_UNSAFE_CSS");
  return result;
}
export function cssRule(selector, declarations) {
  if (typeof selector !== "string" || !selector.trim() || /[{}<>;]/.test(selector)) throw new CoreWebAuthoringError("Invalid CSS selector.", "CORE_WEB_INVALID_SELECTOR");
  const entries = ownEntries(declarations, "CSS declarations");
  if (!entries.length) throw new CoreWebAuthoringError("A CSS rule needs at least one declaration.", "CORE_WEB_EMPTY_RULE");
  const normalized = entries.map(([rawName, value]) => {
    const name = rawName.replace(/[A-Z]/g, c => "-" + c.toLowerCase()).toLowerCase();
    if (!/^--[A-Za-z0-9_-]+$/.test(name) && !/^[a-z][a-z0-9-]*$/.test(name)) throw new CoreWebAuthoringError("Invalid CSS property '" + rawName + "'.", "CORE_WEB_INVALID_PROPERTY");
    return [name, cssValue(value, name)];
  });
  return Object.freeze({ selector: selector.trim(), declarations: Object.freeze(normalized) });
}
export function cssRender(rules, options = {}) {
  if (!Array.isArray(rules) || rules.some(rule => !rule || typeof rule.selector !== "string" || !Array.isArray(rule.declarations))) throw new TypeError("cssRender expects an array of cssRule() results.");
  const indent = options.minify ? "" : "  ";
  const newline = options.minify ? "" : "\n";
  const space = options.minify ? "" : " ";
  return rules.map(rule => rule.selector + space + "{" + newline + rule.declarations.map(([name, value]) => indent + name + (options.minify ? ":" : ": ") + value + ";").join(newline) + newline + "}").join(newline);
}

/** CORE expression registry for structured HTML/CSS authoring. */
export const CORE_WEB_AUTHORING_FUNCTIONS = Object.freeze({
  htmlText, htmlElement, htmlRender, htmlDocument, htmlFragment, htmlClass, htmlId,
  htmlMeta, htmlLink, htmlImage, htmlInput, htmlButton, htmlHeading, htmlList, htmlTable,
  cssRule, cssRender, cssImportant, cssVariable, cssCalc, cssMedia, cssSupports,
  cssContainer, cssKeyframes, cssFontFace, cssLayer, cssRuleGroup, cssRenderAdvanced,
  cssTransition, cssGradient, cssGrid, cssFlex
});


function cssBlockHeader(name, value) {
  if (typeof value !== "string" || !value.trim() || /[{};]/.test(value)) throw new CoreWebAuthoringError("Invalid " + name + " condition.", "CORE_WEB_INVALID_AT_RULE");
  return value.trim();
}
export function htmlFragment(children = []) {
  if (!Array.isArray(children)) children = [children];
  for (const child of children) if (!child || child[NODE] !== true) throw new TypeError("HTML fragments only accept CORE HTML nodes.");
  return Object.freeze({ [NODE]: true, type: "fragment", children: Object.freeze([...children]) });
}
export function htmlClass(...names) {
  const values = names.flat().filter(value => value != null && value !== false).map(String);
  const tokens = [];
  for (const value of values) for (const token of value.trim().split(/\s+/)) {
    if (!token) continue;
    if (/[\u0000-\u001f"'<>]/.test(token)) throw new CoreWebAuthoringError("Invalid class token.", "CORE_WEB_INVALID_CLASS");
    if (!tokens.includes(token)) tokens.push(token);
  }
  return tokens.join(" ");
}
export function htmlId(value) {
  const id = String(value);
  if (!id || /[\u0000-\u0020"'<>]/.test(id)) throw new CoreWebAuthoringError("Invalid HTML id.", "CORE_WEB_INVALID_ID");
  return id;
}
export function htmlMeta(name, content) {
  return htmlElement("meta", { name: String(name), content: String(content) });
}
export function htmlLink(href, rel = "stylesheet", attributes = {}) {
  return htmlElement("link", { ...attributes, rel: String(rel), href: validateUrl(href, "href") });
}
export function htmlImage(src, alt, attributes = {}) {
  return htmlElement("img", { ...attributes, src: validateUrl(src, "src"), alt: String(alt) });
}
export function htmlInput(type = "text", attributes = {}) {
  return htmlElement("input", { ...attributes, type: String(type) });
}
export function htmlButton(label, attributes = {}) {
  return htmlElement("button", attributes, [htmlText(label)]);
}
export function htmlHeading(level, content, attributes = {}) {
  const n = Number(level);
  if (!Number.isInteger(n) || n < 1 || n > 6) throw new CoreWebAuthoringError("Heading level must be from 1 to 6.", "CORE_WEB_INVALID_HEADING");
  return htmlElement("h" + n, attributes, [htmlText(content)]);
}
export function htmlList(items, ordered = false, attributes = {}) {
  if (!Array.isArray(items)) throw new TypeError("List items must be an array.");
  return htmlElement(ordered ? "ol" : "ul", attributes, items.map(item => htmlElement("li", {}, [htmlText(item)])));
}
export function htmlTable(rows, attributes = {}) {
  if (!Array.isArray(rows) || rows.some(row => !Array.isArray(row))) throw new TypeError("Table rows must be arrays.");
  return htmlElement("table", attributes, rows.map((row, index) => htmlElement("tr", {}, row.map(cell => htmlElement(index === 0 ? "th" : "td", {}, [htmlText(cell)])))));
}
function renderNode(node) {
  if (node.type === "text") return escapeHtml(node.value);
  if (node.type === "fragment") return node.children.map(renderNode).join("");
  const attrs = node.attributes.map(([key, value]) => value === true ? " " + key : " " + key + '="' + escapeHtml(value) + '"').join("");
  if (VOID.has(node.tag)) return "<" + node.tag + attrs + ">";
  return "<" + node.tag + attrs + ">" + node.children.map(renderNode).join("") + "</" + node.tag + ">";
}
export function cssImportant(value) { return cssValue(value, "important") + " !important"; }
export function cssVariable(name, fallback) {
  const key = String(name);
  if (!/^--[A-Za-z0-9_-]+$/.test(key)) throw new CoreWebAuthoringError("CSS variable names must start with --.", "CORE_WEB_INVALID_VARIABLE");
  return "var(" + key + (fallback == null ? "" : ", " + cssValue(fallback, key)) + ")";
}
export function cssCalc(expression) {
  const value = String(expression).trim();
  if (!value || /[{};<>]/.test(value) || /url\s*\(|expression\s*\(/i.test(value)) throw new CoreWebAuthoringError("Invalid CSS calculation.", "CORE_WEB_INVALID_CALC");
  return "calc(" + value + ")";
}
export function cssMedia(condition, rules) {
  const query = cssBlockHeader("media", condition);
  return "@media " + query + " {\n" + cssRender(rules) + "\n}";
}
export function cssSupports(condition, rules) {
  const query = cssBlockHeader("supports", condition);
  return "@supports " + query + " {\n" + cssRender(rules) + "\n}";
}
export function cssContainer(condition, rules, name) {
  const query = cssBlockHeader("container", condition);
  const label = name == null ? "" : String(name) + " ";
  if (name != null && !/^[A-Za-z_][A-Za-z0-9_-]*$/.test(label.trim())) throw new CoreWebAuthoringError("Invalid container name.", "CORE_WEB_INVALID_CONTAINER");
  return "@container " + label + query + " {\n" + cssRender(rules) + "\n}";
}
export function cssKeyframes(name, frames) {
  const key = String(name);
  if (!/^[A-Za-z_][A-Za-z0-9_-]*$/.test(key) || !Array.isArray(frames) || !frames.length) throw new CoreWebAuthoringError("Invalid keyframes definition.", "CORE_WEB_INVALID_KEYFRAMES");
  const body = frames.map(frame => {
    if (!frame || typeof frame.at !== "string" || !/^(from|to|(?:100|[0-9]{1,2})(?:\.\d+)?%)$/.test(frame.at)) throw new CoreWebAuthoringError("Invalid keyframe position.", "CORE_WEB_INVALID_KEYFRAME");
    const declarations = cssRule("x", frame.declarations).declarations;
    return "  " + frame.at + " { " + declarations.map(([k,v]) => k + ": " + v + ";").join(" ") + " }";
  }).join("\n");
  return "@keyframes " + key + " {\n" + body + "\n}";
}
export function cssFontFace(descriptors) {
  const entries = ownEntries(descriptors, "@font-face descriptors");
  const allowed = new Set(["font-family","src","font-style","font-weight","font-display","unicode-range"]);
  const values = entries.map(([raw, value]) => {
    const key = raw.replace(/[A-Z]/g,c=>"-"+c.toLowerCase()).toLowerCase();
    if (!allowed.has(key)) throw new CoreWebAuthoringError("Unsupported @font-face descriptor.", "CORE_WEB_INVALID_FONT_DESCRIPTOR");
    return "  " + key + ": " + cssValue(value,key) + ";";
  });
  if (!entries.some(([k]) => k.replace(/[A-Z]/g,c=>"-"+c.toLowerCase()).toLowerCase() === "font-family") || !entries.some(([k]) => k.replace(/[A-Z]/g,c=>"-"+c.toLowerCase()).toLowerCase() === "src")) throw new CoreWebAuthoringError("@font-face requires font-family and src.", "CORE_WEB_INCOMPLETE_FONT_FACE");
  return "@font-face {\n" + values.join("\n") + "\n}";
}
export function cssLayer(name, rules) {
  const label = String(name);
  if (!/^[A-Za-z_][A-Za-z0-9_.-]*$/.test(label)) throw new CoreWebAuthoringError("Invalid CSS layer name.", "CORE_WEB_INVALID_LAYER");
  return "@layer " + label + " {\n" + cssRender(rules) + "\n}";
}
export function cssRuleGroup(selector, declarations, nested = []) {
  const base = cssRule(selector, declarations);
  if (!Array.isArray(nested) || nested.some(rule => !rule || typeof rule.selector !== "string")) throw new TypeError("Nested CSS rules must be cssRule results.");
  return Object.freeze({ selector: base.selector, declarations: base.declarations, nested: Object.freeze([...nested]) });
}
export function cssRenderAdvanced(rules, options = {}) {
  if (!Array.isArray(rules)) throw new TypeError("CSS rules must be an array.");
  const output = rules.map(rule => {
    if (!rule || typeof rule.selector !== "string" || !Array.isArray(rule.declarations)) throw new TypeError("Invalid CSS rule.");
    const base = cssRender([rule], options);
    if (!rule.nested || !rule.nested.length) return base;
    return base + (options.minify ? "" : "\n") + rule.nested.map(child => cssRenderAdvanced([child], options)).join(options.minify ? "" : "\n");
  });
  return output.join(options.minify ? "" : "\n");
}
export function cssTransition(properties, duration = "200ms", easing = "ease", delay = "0ms") {
  const list = Array.isArray(properties) ? properties : [properties];
  if (!list.length) throw new TypeError("At least one transition property is required.");
  return list.map(property => {
    const name = String(property);
    if (!/^(all|none|[a-z][a-z0-9-]*)$/i.test(name)) throw new CoreWebAuthoringError("Invalid transition property.", "CORE_WEB_INVALID_TRANSITION");
    return name + " " + cssValue(duration,"duration") + " " + cssValue(easing,"easing") + " " + cssValue(delay,"delay");
  }).join(", ");
}
export function cssGradient(type, stops, angle = "90deg") {
  if (!["linear","radial","conic"].includes(type) || !Array.isArray(stops) || stops.length < 2) throw new CoreWebAuthoringError("A gradient needs a supported type and at least two stops.", "CORE_WEB_INVALID_GRADIENT");
  const body = stops.map(stop => cssValue(stop,"gradient stop")).join(", ");
  return type === "linear" ? "linear-gradient(" + cssValue(angle,"angle") + ", " + body + ")" : type + "-gradient(" + body + ")";
}
export function cssGrid(columns, rows, gap = "0") {
  return Object.freeze({ display: "grid", gridTemplateColumns: cssValue(columns,"grid-template-columns"), gridTemplateRows: cssValue(rows,"grid-template-rows"), gap: cssValue(gap,"gap") });
}
export function cssFlex(direction = "row", justify = "start", align = "stretch", gap = "0") {
  const justifyMap = { start:"flex-start", end:"flex-end", center:"center", between:"space-between", around:"space-around", evenly:"space-evenly" };
  const alignMap = { start:"flex-start", end:"flex-end", center:"center", stretch:"stretch", baseline:"baseline" };
  if (!["row","row-reverse","column","column-reverse"].includes(direction) || !justifyMap[justify] || !alignMap[align]) throw new CoreWebAuthoringError("Invalid flex layout option.", "CORE_WEB_INVALID_FLEX");
  return Object.freeze({ display:"flex", flexDirection:direction, justifyContent:justifyMap[justify], alignItems:alignMap[align], gap:cssValue(gap,"gap") });
}

