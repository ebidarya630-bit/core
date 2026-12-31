export class CoreSyntaxError extends Error {
  constructor(message, offset) {
    super(message);
    this.name = "CoreSyntaxError";
    this.offset = offset;
  }
}

function parseAttributes(source, offset) {
  const attrs = {};
  const pattern = /([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let match;
  let consumed = "";
  while ((match = pattern.exec(source))) {
    const key = match[1];
    if (Object.hasOwn(attrs, key)) throw new CoreSyntaxError("Duplicate attribute: " + key, offset + match.index);
    attrs[key] = match[2] ?? match[3] ?? "";
    consumed += match[0];
  }
  const residue = source.replace(pattern, "").trim();
  if (residue) throw new CoreSyntaxError("Invalid tag attribute syntax: " + residue, offset);
  return attrs;
}

export function parse(source) {
  if (typeof source !== "string") throw new TypeError("CORE source must be a string.");
  const root = { type: "root", children: [], offset: 0 };
  const stack = [root];
  const tokenPattern = /<!--[\s\S]*?-->|<\/?[A-Za-z][A-Za-z0-9:_-]*(?:\s+[^<>]*?)?\s*\/?>|[^<]+|</g;
  let match;
  let cursor = 0;
  while ((match = tokenPattern.exec(source))) {
    const token = match[0];
    const offset = match.index;
    if (offset > cursor) throw new CoreSyntaxError("Unexpected source content.", cursor);
    cursor = tokenPattern.lastIndex;
    if (token.startsWith("<!--")) continue;
    if (token === "<") throw new CoreSyntaxError("Unexpected '<'.", offset);
    if (!token.startsWith("<")) {
      stack[stack.length - 1].children.push({ type: "text", value: token, offset });
      continue;
    }
    const closing = /^<\//.test(token);
    const selfClosing = /\/\s*>$/.test(token);
    const nameMatch = token.match(/^<\/?\s*([A-Za-z][A-Za-z0-9:_-]*)/);
    if (!nameMatch) throw new CoreSyntaxError("Invalid tag.", offset);
    const name = nameMatch[1];
    if (closing) {
      if (token.slice(nameMatch[0].length).replace(/\s*>$/, "").trim()) throw new CoreSyntaxError("Invalid closing tag.", offset);
      const current = stack.pop();
      if (stack.length === 0 || current.name !== name) throw new CoreSyntaxError("Unexpected closing tag: " + name, offset);
      continue;
    }
    const attrSource = token.slice(nameMatch[0].length).replace(/\/?>$/, "");
    const node = { type: "element", name, attributes: parseAttributes(attrSource, offset), children: [], offset };
    stack[stack.length - 1].children.push(node);
    if (!selfClosing) stack.push(node);
  }
  if (cursor < source.length) throw new CoreSyntaxError("Unable to tokenize source.", cursor);
  if (stack.length !== 1) throw new CoreSyntaxError("Unclosed tag: " + stack[stack.length - 1].name, stack[stack.length - 1].offset);
  const cores = root.children.filter(node => node.type === "element" && node.name === "core");
  if (cores.length !== 1 || root.children.some(node => node.type === "element" && node.name !== "core")) {
    throw new CoreSyntaxError("A CORE file must contain exactly one <core> root element.", 0);
  }
  return cores[0];
}
