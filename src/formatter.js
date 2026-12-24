import { parse } from "./parser.js";

const DEFAULTS = Object.freeze({ indent: 2, finalNewline: true });

function escapeAttribute(value) {
  const text = String(value);
  if (!text.includes('"')) return '"' + text + '"';
  if (!text.includes("'")) return "'" + text + "'";
  return null;
}

function openingTag(node, source) {
  const attributes = Object.entries(node.attributes ?? {});
  let serialized = "<" + node.name;
  for (const [name, value] of attributes) {
    const quoted = escapeAttribute(value);
    if (quoted === null) {
      const start = node.loc?.offset ?? 0;
      const end = source.indexOf(">", start);
      if (end !== -1) return source.slice(start, end + 1);
      throw new SyntaxError("Cannot safely format an attribute containing both quote types.");
    }
    serialized += " " + name + "=" + quoted;
  }
  return serialized + (node.selfClosing ? "/>" : ">");
}

function formatNode(node, depth, unit, source) {
  const pad = unit.repeat(depth);
  if (node.type === "Comment") return pad + "<!--" + node.value + "-->";
  if (node.type === "Text") return node.value.trim() ? pad + node.value : "";
  if (node.type === "ForeignBlock") {
    const attrs = Object.entries(node.attributes ?? {})
      .map(([name, value]) => {
        const quoted = escapeAttribute(value);
        return quoted === null ? "" : " " + name + "=" + quoted;
      }).join("");
    return pad + "<" + node.language + attrs + ">" + node.code + "</" + node.language + ">";
  }
  if (node.type !== "Element") return "";

  const open = openingTag(node, source);
  if (node.selfClosing) return pad + open;

  const meaningful = (node.children ?? []).filter(child =>
    child.type !== "Text" || child.value.trim() !== ""
  );
  if (meaningful.length === 0) return pad + open + "</" + node.name + ">";

  const hasMixedText = meaningful.some(child => child.type === "Text");
  if (hasMixedText) {
    const inner = meaningful.map(child => {
      if (child.type === "Text") return child.value;
      if (child.type === "ForeignBlock") return "<" + child.language + ">" + child.code + "</" + child.language + ">";
      if (child.type === "Comment") return "<!--" + child.value + "-->";
      const childOpen = openingTag(child, source);
      if (child.selfClosing) return childOpen;
      return childOpen + (child.children ?? []).map(grandchild => {
        if (grandchild.type === "Text") return grandchild.value;
        return formatNode(grandchild, 0, unit, source).trim();
      }).join("") + "</" + child.name + ">";
    }).join("");
    return pad + open + inner + "</" + node.name + ">";
  }

  const body = meaningful.map(child => formatNode(child, depth + 1, unit, source))
    .filter(Boolean).join("\n");
  return pad + open + "\n" + body + "\n" + pad + "</" + node.name + ">";
}

/**
 * Format CORE structure with stable indentation.
 * Embedded foreign-language source is deliberately preserved verbatim.
 */
export function formatCore(source, options = {}) {
  if (typeof source !== "string") throw new TypeError("CORE source must be a string.");
  const indent = options.indent ?? DEFAULTS.indent;
  if (!Number.isInteger(indent) || indent < 0 || indent > 8) {
    throw new RangeError("indent must be an integer from 0 to 8.");
  }
  const ast = parse(source);
  const unit = " ".repeat(indent);
  const formatted = ast.children.map(node => formatNode(node, 0, unit, source))
    .filter(Boolean).join("\n").trimEnd();
  return formatted + (options.finalNewline === false ? "" : "\n");
}
