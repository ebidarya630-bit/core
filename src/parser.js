import { tokenize, CoreSyntaxError } from "./lexer.js";
import { parseTemplate } from "./template.js";

export { CoreSyntaxError };

/**
 * AST node shapes:
 * { type: "Element", name, attributes: object, children, selfClosing, loc }
 * { type: "Text", value, loc }
 * { type: "Comment", value, loc }
 */
export function parse(source) {
  const tokens = tokenize(source);
  let cursor = 0;
  const stack = [];
  const roots = [];

  const currentChildren = () => stack.length
    ? stack[stack.length - 1].children
    : roots;

  while (cursor < tokens.length) {
    const token = tokens[cursor++];

    if (token.type === "eof") break;

    if (token.type === "text") {
      if (token.value.length) {
        currentChildren().push({
          type: "Text",
          value: token.value,
          ...(token.value.includes("{{") || token.value.includes("\\\\{{")
            ? { template: parseTemplate(token.value) }
            : {}),
          loc: { offset: token.start }
        });
      }
      continue;
    }

    if (token.type === "foreignBlock") {
      currentChildren().push({
        type: "ForeignBlock",
        language: token.value.toLowerCase(),
        attributes: Object.fromEntries(token.attributes.map(({ name, value }) => [name, value])),
        code: token.content,
        loc: { offset: token.start }
      });
      continue;
    }

    if (token.type === "comment") {
      currentChildren().push({
        type: "Comment",
        value: token.value,
        loc: { offset: token.start }
      });
      continue;
    }

    if (token.type === "openTag") {
      const attributes = Object.fromEntries(
        token.attributes.map(({ name, value }) => [name, value])
      );
      const attributeTemplates = {};
      for (const [name, value] of Object.entries(attributes)) {
        if (value.includes("{{") || value.includes("\\\\{{")) {
          attributeTemplates[name] = parseTemplate(value);
        }
      }
      const node = {
        type: "Element",
        name: token.value,
        attributes,
        ...(Object.keys(attributeTemplates).length ? { attributeTemplates } : {}),
        children: [],
        selfClosing: token.selfClosing,
        loc: { offset: token.start }
      };
      currentChildren().push(node);
      if (!token.selfClosing) stack.push(node);
      continue;
    }

    if (token.type === "closeTag") {
      const open = stack.pop();
      if (!open) {
        throw new CoreSyntaxError(`Unexpected closing tag </${token.value}>.`, source, token.start);
      }
      if (open.name !== token.value) {
        throw new CoreSyntaxError(
          `Closing tag </${token.value}> does not match <${open.name}>.`,
          source,
          token.start
        );
      }
    }
  }

  if (stack.length) {
    const unclosed = stack[stack.length - 1];
    throw new CoreSyntaxError(`Unclosed tag <${unclosed.name}>.`, source, unclosed.loc.offset);
  }

  return {
    type: "Program",
    children: roots,
    loc: { offset: 0 }
  };
}