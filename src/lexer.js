/**
 * CORE 0.1.0 lexer.
 * Produces source-located tokens for tags, attributes, text and comments.
 */

const NAME_START = /[A-Za-z_]/;
const NAME_PART = /[A-Za-z0-9_-]/;
const FOREIGN_LANGUAGES = new Set("html css javascript js typescript ts jsx tsx python py java kotlin swift go rust rs c cpp csharp cs php ruby rb sql bash sh shell zsh powershell ps1 psm1 lua perl r scala dart elixir haskell objectivec objc assembly asm solidity sol graphql json json5 jsonc yaml yml toml xml markdown md mdx dockerfile angular vue less scss flow svelte properties astro jinja jinja2 twig zig wgsl protobuf proto".split(" "));

export class CoreSyntaxError extends SyntaxError {
  constructor(message, source, offset) {
    const before = source.slice(0, offset);
    const line = before.split("\n").length;
    const column = offset - before.lastIndexOf("\n");
    super(`CORE syntax error at ${line}:${column}: ${message}`);
    this.name = "CoreSyntaxError";
    this.line = line;
    this.column = column;
    this.offset = offset;
  }
}

export function tokenize(source) {
  if (typeof source !== "string") {
    throw new TypeError("CORE source must be a string.");
  }

  const tokens = [];
  let i = 0;

  const push = (type, value, start, extra = {}) => {
    tokens.push({ type, value, start, end: i, ...extra });
  };

  const fail = (message, at = i) => {
    throw new CoreSyntaxError(message, source, at);
  };

  const readName = () => {
    const start = i;
    if (!NAME_START.test(source[i] ?? "")) fail("Expected a tag or attribute name.");
    i++;
    while (i < source.length && NAME_PART.test(source[i])) i++;
    return source.slice(start, i);
  };

  while (i < source.length) {
    if (source.startsWith("<!--", i)) {
      const start = i;
      const close = source.indexOf("-->", i + 4);
      if (close === -1) fail("Unterminated comment.", start);
      const value = source.slice(i + 4, close);
      i = close + 3;
      push("comment", value, start);
      continue;
    }

    if (source[i] !== "<") {
      const start = i;
      while (i < source.length && source[i] !== "<") i++;
      push("text", source.slice(start, i), start);
      continue;
    }

    const start = i++;
    if (source[i] === "/") {
      i++;
      const name = readName();
      while (i < source.length && /\s/.test(source[i])) i++;
      if (source[i] !== ">") fail("Expected '>' after closing tag name.");
      i++;
      push("closeTag", name, start);
      continue;
    }

    const name = readName();
    const attributes = [];
    let selfClosing = false;

    while (i < source.length) {
      while (i < source.length && /\s/.test(source[i])) i++;
      if (source[i] === ">") {
        i++;
        break;
      }
      if (source[i] === "/" && source[i + 1] === ">") {
        i += 2;
        selfClosing = true;
        break;
      }
      if (i >= source.length) fail(`Unterminated opening tag <${name}>.`, start);

      if (name.toLowerCase() === "mci" && (source[i] === '"' || source[i] === "'")) {
        const quote = source[i++];
        const valueStart = i;
        while (i < source.length && source[i] !== quote) i++;
        if (i >= source.length) fail("Unterminated MCI selection.", valueStart);
        attributes.push({ name: "target", value: source.slice(valueStart, i), start: valueStart });
        i++;
        continue;
      }

      const attrStart = i;
      const attrName = readName();
      if (attributes.some((attribute) => attribute.name === attrName)) {
        fail(`Duplicate attribute "${attrName}" on <${name}>.`, attrStart);
      }
      while (i < source.length && /\s/.test(source[i])) i++;
      if (source[i] !== "=") fail(`Expected '=' after attribute "${attrName}".`);
      i++;
      while (i < source.length && /\s/.test(source[i])) i++;
      const quote = source[i];
      if (quote !== '"' && quote !== "'") {
        fail(`Attribute "${attrName}" must use single or double quotes.`);
      }
      i++;
      const valueStart = i;
      while (i < source.length && source[i] !== quote) i++;
      if (i >= source.length) fail(`Unterminated value for attribute "${attrName}".`, valueStart);
      const value = source.slice(valueStart, i);
      i++;
      attributes.push({ name: attrName, value, start: attrStart });
    }

    if (i > source.length || source[i - 1] !== ">") {
      fail(`Unterminated opening tag <${name}>.`, start);
    }
    if (name.toLowerCase() === "mci" && attributes.some(attribute => attribute.name === "target")) {
      selfClosing = true;
    }
    if (!selfClosing && FOREIGN_LANGUAGES.has(name.toLowerCase())) {
      const closingTag = new RegExp("</" + name + "\\s*>", "i");
      const remainder = source.slice(i);
      const closingMatch = closingTag.exec(remainder);
      if (!closingMatch) fail("Unclosed embedded-language block <" + name + ">.", start);
      const content = remainder.slice(0, closingMatch.index);
      i += closingMatch.index + closingMatch[0].length;
      push("foreignBlock", name, start, { attributes, content });
      continue;
    }

    push("openTag", name, start, { attributes, selfClosing });
  }

  tokens.push({ type: "eof", value: "", start: source.length, end: source.length });
  return tokens;
}
