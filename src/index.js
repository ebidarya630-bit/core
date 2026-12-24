import { parse } from "./parser.js";
import { validate } from "./validator.js";

export { tokenize, CoreSyntaxError } from "./lexer.js";
export { parse } from "./parser.js";
export { validate } from "./validator.js";

/**
 * Parse and structurally validate CORE source.
 * This API intentionally does not claim to generate HTML/CSS/JavaScript yet.
 */
export function analyze(source) {
  const ast = parse(source);
  const validation = validate(ast);
  return {
    ast,
    valid: validation.valid,
    diagnostics: validation.errors
  };
}