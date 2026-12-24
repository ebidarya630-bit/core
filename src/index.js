export { tokenize, CoreSyntaxError } from "./lexer.js";
export { parse } from "./parser.js";
export { validate } from "./validator.js";

/**
 * Parse and structurally validate a CORE source string.
 * This is the first public API; code generation is not part of 0.1.0 yet.
 */
export function compile(source) {
  const { parse } = awaitlessParser();
  const ast = parse(source);
  const result = validate(ast);
  if (!result.valid) {
    const error = new Error(result.errors.map((item) => item.message).join("\n"));
    error.name = "CoreValidationError";
    error.errors = result.errors;
    throw error;
  }
  return { ast, diagnostics: [] };
}

function awaitlessParser() {
  // Static module reference kept synchronous for the initial compiler API.
  return { parse: parseDocument };
}

import { parse as parseDocument } from "./parser.js";
import { validate } from "./validator.js";