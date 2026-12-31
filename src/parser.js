export class CoreSyntaxError extends Error {
  constructor(message, offset) {
    super(message);
    this.name = "CoreSyntaxError";
    this.offset = offset;
  }
}

function parseAttributes(source, offset) {
  const attrs = {};
  const pattern = /([^\\s=/>]+)\\s*=\\s*(?:"([^"]*)"|'([^']*)')/g;
  let match;
  while ((match = pattern.exec(source))) {
    const key = match[1];
    if (Object.hasOwn(attrs, key)) throw new CoreSyntaxError("Duplicate attribute: " + key, offset + match.index);
    attrs[key] = match[2] ?? match[3] ?? "";
  }
  if (source.replace(pattern, "").trim()) {
    throw new CoreSyntaxError("Invalid tag attribute syntax.", offset);
  }
  return attrs;
}

function findTagEnd(source, start) {
  let quote = null;
  for (let index = start + 1; index < source.length; index += 1) {
    const char = source[index];
    if (quote) {
      if (char === quote) quote = null;
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      continue;
    }
    if (char === ">") return index;
  }
  return -1;
}

export function parse(source) {
  if (typeof source !== "string") throw new TypeError("CORE source must be a string.");
  const root = { type: "root", children: [], offset: 0 };
  const stack = [root];
  let cursor = 0;

  while (cursor < source.length) {
    if (source.startsWith("<!--", cursor)) {
      const end = source.indexOf("-->", cursor + 4);
      if (end < 0) throw new CoreSyntaxError("Unclosed comment.", cursor);
      cursor = end + 3;
      continue;
    }

    if (source[cursor] !== "<") {
      const next = source.indexOf("<", cursor);
      const end = next < 0 ? source.length : next;
      stack[stack.length - 1].children.push({ type: "text", value: source.slice(cursor, end), offset: cursor });
      cursor = end;
      continue;
    }

    const end = findTagEnd(source, cursor);
    if (end < 0) throw new CoreSyntaxError("Unclosed tag.", cursor);
    const token = source.slice(cursor, end + 1);
    const closing = /^<\\//.test(token);
    const selfClosing = /\\/\\s*>$/.test(token);
    const nameMatch = token.match(/^<\\/?\\s*([A-Za-z][A-Za-z0-9:_-]*)/);
    if (!nameMatch) throw new CoreSyntaxError("Invalid tag.", cursor);
    const name = nameMatch[1];

    if (closing) {
      if (token.slice(nameMatch[0].length).replace(/\\s*>$/, "").trim()) {
        throw new CoreSyntaxError("Invalid closing tag.", cursor);
      }
      const current = stack.pop();
      if (stack.length === 0 || current.name !== name) {
        throw new CoreSyntaxError("Unexpected closing tag: " + name, cursor);
      }
    } else {
      const attrSource = token.slice(nameMatch[0].length).replace(/\\/?>$/, "");
      const node = { type: "element", name, attributes: parseAttributes(attrSource, cursor), children: [], offset: cursor };
      stack[stack.length - 1].children.push(node);
      if (!selfClosing) stack.push(node);
    }
    cursor = end + 1;
  }

  if (stack.length !== 1) throw new CoreSyntaxError("Unclosed tag: " + stack[stack.length - 1].name, stack[stack.length - 1].offset);
  const cores = root.children.filter(node => node.type === "element" && node.name === "core");
  if (cores.length !== 1 || root.children.some(node => node.type === "element" && node.name !== "core")) {
    throw new CoreSyntaxError("A CORE file must contain exactly one <core> root element.", 0);
  }
  return cores[0];
}
