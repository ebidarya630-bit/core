import { parse } from "./parser.js";

function innerSource(node) {
  return node.children.map(child => {
    if (child.type === "text") return child.value;
    return "<" + child.name + Object.entries(child.attributes).map(([key, value]) => " " + key + "=\"" + value + "\"").join("") + ">" + innerSource(child) + "</" + child.name + ">";
  }).join("");
}

export function compileWeb(source, options = {}) {
  const ast = parse(source);
  const blocks = { html: [], css: [], javascript: [] };
  for (const node of ast.children) {
    if (node.type !== "element") continue;
    if (node.name === "html") blocks.html.push(innerSource(node));
    if (node.name === "css") blocks.css.push(innerSource(node));
    if (node.name === "javascript" || node.name === "js") blocks.javascript.push(innerSource(node));
  }
  const title = String(options.title ?? "AXT CORE").replace(/[&<>"]/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char]);
  return "<!doctype html>\n<html lang=\"" + (options.lang ?? "en") + "\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>" + title + "</title>\n<style>\n" + blocks.css.join("\n") + "\n</style>\n</head>\n<body>\n" + blocks.html.join("\n") + "\n<script>\n" + blocks.javascript.join("\n") + "\n</script>\n</body>\n</html>\n";
}
