import { parse } from "./parser.js";
import { validate } from "./validator.js";

const WEB_LANGUAGES = new Set(["html", "css", "javascript", "js", "typescript", "ts"]);

export class CoreWebError extends Error {
  constructor(message, code = "CORE_WEB_ERROR") {
    super(message);
    this.name = "CoreWebError";
    this.code = code;
  }
}

function collectBlocks(node, output = []) {
  if (node.type === "ForeignBlock") {
    output.push({ language: node.language, code: node.code, attributes: { ...node.attributes }, offset: node.loc?.offset ?? 0 });
    return output;
  }
  if (Array.isArray(node.children)) {
    for (const child of node.children) collectBlocks(child, output);
  }
  return output;
}

function escapeRawTextEndTag(source, tagName) {
  return source.replace(new RegExp("</" + tagName, "gi"), "<\\/" + tagName);
}

function insertBeforeClosing(source, tagName, insertion) {
  const pattern = new RegExp("</" + tagName + "\\s*>", "i");
  if (pattern.test(source)) return source.replace(pattern, insertion + "</" + tagName + ">");
  return source + insertion;
}

/** Compile CORE HTML/CSS/JavaScript blocks into a standalone browser document. */
export function compileWeb(source) {
  const ast = parse(source);
  const validation = validate(ast);
  if (!validation.valid) throw new CoreWebError(validation.errors.map(error => error.message).join(" "), "CORE_INVALID_DOCUMENT");
  const root = ast.children.find(node => node.type === "Element" && node.name === "core");
  const blocks = collectBlocks(root);
  const unsupported = blocks.filter(block => !WEB_LANGUAGES.has(block.language));
  if (unsupported.length) {
    const names = [...new Set(unsupported.map(block => block.language))].join(", ");
    throw new CoreWebError("Non-web embedded languages cannot be executed by the CORE Web Runtime: " + names, "CORE_UNSUPPORTED_WEB_LANGUAGE");
  }
  const html = blocks.filter(block => block.language === "html").map(block => block.code).join("\n");
  const css = blocks.filter(block => block.language === "css").map(block => block.code).join("\n");
  const javascript = blocks.filter(block => ["javascript", "js"].includes(block.language)).map(block => block.code).join("\n");
  if (blocks.some(block => ["typescript", "ts"].includes(block.language))) {
    throw new CoreWebError("TypeScript blocks are recognized but not executable yet. A TypeScript compiler bridge is required.", "CORE_TYPESCRIPT_COMPILER_REQUIRED");
  }

  const styleTag = css ? "<style>\n" + escapeRawTextEndTag(css, "style") + "\n</style>" : "";
  const scriptTag = javascript ? "<script>\n" + escapeRawTextEndTag(javascript, "script") + "\n</script>" : "";
  const hasDocumentElement = /<html(?:\s|>)/i.test(html);
  let document;
  if (!hasDocumentElement) {
    document = "<!doctype html>\n<html>\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n" +
      styleTag + "\n</head>\n<body>\n" + html + "\n" + scriptTag + "\n</body>\n</html>";
  } else {
    let full = html;
    if (styleTag) {
      if (/<head(?:\s|>)/i.test(full)) full = insertBeforeClosing(full, "head", styleTag);
      else full = full.replace(/<html([^>]*)>/i, "<html$1><head>" + styleTag + "</head>");
    }
    if (scriptTag) {
      if (/<body(?:\s|>)/i.test(full)) full = insertBeforeClosing(full, "body", scriptTag);
      else full = insertBeforeClosing(full, "html", "<body>" + scriptTag + "</body>");
    }
    document = /^\s*<!doctype/i.test(full) ? full : "<!doctype html>\n" + full;
  }
  return { html, css, javascript, document, blockCount: blocks.length };
}

/** Mount in an iframe sandboxed from the parent page (scripts allowed, same-origin disabled). */
export function renderWeb(source, options = {}) {
  const compiled = compileWeb(source);
  const documentObject = options.document ?? globalThis.document;
  const target = options.target;
  if (!documentObject || typeof documentObject.createElement !== "function") {
    throw new CoreWebError("renderWeb requires a browser document. Use compileWeb() outside a browser.", "CORE_WEB_DOM_REQUIRED");
  }
  if (!target || typeof target.appendChild !== "function") {
    throw new CoreWebError("renderWeb requires a target element with appendChild().", "CORE_WEB_TARGET_REQUIRED");
  }
  const frame = documentObject.createElement("iframe");
  frame.setAttribute("title", options.title ?? "CORE web application");
  frame.setAttribute("sandbox", "allow-scripts");
  frame.setAttribute("loading", "lazy");
  frame.setAttribute("referrerpolicy", "no-referrer");
  frame.srcdoc = compiled.document;
  if (frame.style) {
    frame.style.width = options.width ?? "100%";
    frame.style.minHeight = options.minHeight ?? "320px";
    frame.style.border = options.border ?? "0";
    frame.style.display = "block";
  }
  target.appendChild(frame);
  return { frame, ...compiled };
}
