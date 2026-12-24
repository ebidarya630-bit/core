import { parse } from "./parser.js";
import { validate } from "./validator.js";

export { tokenize, CoreSyntaxError } from "./lexer.js";
export { parse } from "./parser.js";
export { validate } from "./validator.js";
export { parseExpression, evaluateExpression, CoreExpressionError } from "./expression.js";
export { parseTemplate, evaluateTemplate } from "./template.js";

/**
 * Parse and structurally validate CORE source.
 * Expression parsing is available as a separate API in 0.1.1.
 * This API does not yet generate HTML/CSS/JavaScript.
 */
export function analyze(source) {
  const ast = parse(source);
  const validation = validate(ast);
  return { ast, valid: validation.valid, diagnostics: validation.errors };
}