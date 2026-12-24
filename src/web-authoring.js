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
  htmlText, htmlElement, htmlRender, htmlDocument, cssRule, cssRender
});
