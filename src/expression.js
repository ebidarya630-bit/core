/**
 * Safe expression parser/evaluator for CORE 0.1.1.
 * This module never uses eval() or Function().
 */
const OPERATORS = ["===", "!==", ">=", "<=", "&&", "||", "==", "!=", ">", "<", "+", "-", "*", "/", "%", "!"];
const PRECEDENCE = {
  "||": 1, "&&": 2,
  "==": 3, "!=": 3, "===": 3, "!==": 3,
  ">": 4, ">=": 4, "<": 4, "<=": 4,
  "+": 5, "-": 5, "*": 6, "/": 6, "%": 6
};
const FORBIDDEN_PROPERTIES = new Set(["__proto__", "prototype", "constructor"]);

function currentNodeName(node) {
  if (node.type === "Identifier") return node.name;
  if (node.type === "MemberExpression") return currentNodeName(node.object) + "." + node.property;
  throw new TypeError("Invalid qualified function name.");
}

function readOwnDataProperty(target, key, label) {
  if (target == null || !Object.hasOwn(Object(target), key)) {
    throw new ReferenceError(`Unknown CORE ${label} '${key}'.`);
  }
  const descriptor = Object.getOwnPropertyDescriptor(Object(target), key);
  if (!descriptor || !Object.hasOwn(descriptor, "value")) {
    throw new TypeError("CORE does not evaluate accessor properties.");
  }
  return descriptor.value;
}

export class CoreExpressionError extends SyntaxError {
  constructor(message, source, offset) {
    const before = source.slice(0, offset);
    const line = before.split("\n").length;
    const column = offset - before.lastIndexOf("\n");
    super(`CORE expression error at ${line}:${column}: ${message}`);
    this.name = "CoreExpressionError";
    this.line = line;
    this.column = column;
    this.offset = offset;
  }
}

function lexExpression(source) {
  const tokens = [];
  let i = 0;
  const fail = (message, at = i) => { throw new CoreExpressionError(message, source, at); };
  while (i < source.length) {
    if (/\s/.test(source[i])) { i++; continue; }
    const start = i;
    const ch = source[i];
    if (/[A-Za-z_$]/.test(ch)) {
      i++;
      while (i < source.length && /[A-Za-z0-9_$]/.test(source[i])) i++;
      tokens.push({ type: "identifier", value: source.slice(start, i), start });
      continue;
    }
    if (/[0-9]/.test(ch) || (ch === "." && /[0-9]/.test(source[i + 1] ?? ""))) {
      const match = source.slice(i).match(/^(?:\d+\.\d*|\.\d+|\d+)(?:[eE][+-]?\d+)?/);
      if (!match) fail("Invalid number.");
      i += match[0].length;
      const value = Number(match[0]);
      if (!Number.isFinite(value)) fail("Number must be finite.", start);
      tokens.push({ type: "number", value, start });
      continue;
    }
    if (ch === "'" || ch === '"') {
      const quote = ch;
      i++;
      let value = "";
      while (i < source.length && source[i] !== quote) {
        if (source[i] === "\\") {
          i++;
          if (i >= source.length) fail("Unterminated escape sequence.", start);
          const escapes = { n: "\n", r: "\r", t: "\t", b: "\b", f: "\f", v: "\v", "0": "\0", "\\": "\\", "'": "'", '"' : '"' };
          if (source[i] === "u") {
            const hex = source.slice(i + 1, i + 5);
            if (!/^[0-9A-Fa-f]{4}$/.test(hex)) fail("Unicode escapes must contain exactly four hexadecimal digits.", i - 1);
            value += String.fromCharCode(parseInt(hex, 16));
            i += 5;
            continue;
          }
          if (!Object.hasOwn(escapes, source[i])) fail("Unsupported escape sequence.", i);
          value += escapes[source[i++]];
        } else value += source[i++];
      }
      if (source[i] !== quote) fail("Unterminated string literal.", start);
      i++;
      tokens.push({ type: "string", value, start });
      continue;
    }
    if ("().,".includes(ch)) {
      tokens.push({ type: ch, value: ch, start });
      i++;
      continue;
    }
    const operator = OPERATORS.find((candidate) => source.startsWith(candidate, i));
    if (operator) {
      tokens.push({ type: "operator", value: operator, start });
      i += operator.length;
      continue;
    }
    fail(`Unexpected character '${ch}'.`);
  }
  tokens.push({ type: "eof", value: "", start: source.length });
  return tokens;
}

export function parseExpression(input) {
  if (typeof input !== "string") throw new TypeError("CORE expression must be a string.");
  let source = input.trim();
  if (source.startsWith("{{") && source.endsWith("}}")) source = source.slice(2, -2).trim();
  const tokens = lexExpression(source);
  let cursor = 0;
  const current = () => tokens[cursor];
  const consume = () => tokens[cursor++];
  const fail = (message, token = current()) => { throw new CoreExpressionError(message, source, token.start); };

  function primary() {
    const token = consume();
    if (token.type === "number" || token.type === "string") return { type: "Literal", value: token.value };
    if (token.type === "identifier") {
      if (token.value === "true") return { type: "Literal", value: true };
      if (token.value === "false") return { type: "Literal", value: false };
      if (token.value === "null") return { type: "Literal", value: null };
      return { type: "Identifier", name: token.value };
    }
    if (token.type === "(") {
      const expression = binary(0);
      if (current().type !== ")") fail("Expected ')'.");
      consume();
      return expression;
    }
    if (token.type === "operator" && ["!", "+", "-"].includes(token.value)) {
      return { type: "UnaryExpression", operator: token.value, argument: binary(7) };
    }
    fail("Expected a literal, identifier, or parenthesized expression.", token);
  }

  function postfix(node) {
    while (true) {
      if (current().type === ".") {
        consume();
        const property = consume();
        if (property.type !== "identifier") fail("Expected a property name after '.'.", property);
        if (FORBIDDEN_PROPERTIES.has(property.value)) fail("Access to this property is forbidden.", property);
        node = { type: "MemberExpression", object: node, property: property.value };
        continue;
      }
      if (current().type === "(") {
        consume();
        const args = [];
        if (current().type !== ")") {
          do {
            args.push(binary(0));
            if (current().type !== ",") break;
            consume();
          } while (true);
        }
        if (current().type !== ")") fail("Expected ')' after function arguments.");
        consume();
        if (node.type !== "Identifier" && node.type !== "MemberExpression") fail("Only named or namespace-qualified CORE functions can be called.");
        const qualifiedName = currentNodeName(node);
        node = { type: "CallExpression", name: qualifiedName, arguments: args };
        continue;
      }
      return node;
    }
  }

  function binary(minPrecedence) {
    let left = postfix(primary());
    while (current().type === "operator") {
      const operator = current().value;
      const precedence = PRECEDENCE[operator];
      if (precedence === undefined || precedence < minPrecedence) break;
      consume();
      const right = binary(precedence + 1);
      left = { type: "BinaryExpression", operator, left, right };
    }
    return left;
  }

  const ast = binary(0);
  if (current().type !== "eof") fail("Unexpected token after expression.");
  return ast;
}

export function evaluateExpression(ast, context = {}) {
  const variables = context.variables ?? context;
  const functions = context.functions ?? {};
  const evaluate = (node) => {
    switch (node.type) {
      case "Literal": return node.value;
      case "Identifier":
        return readOwnDataProperty(variables, node.name, "variable");
      case "MemberExpression": {
        const object = evaluate(node.object);
        if (object == null) throw new TypeError(`Cannot read '${node.property}' from null or undefined.`);
        if (FORBIDDEN_PROPERTIES.has(node.property)) throw new TypeError("Forbidden property access.");
        if (!Object.hasOwn(Object(object), node.property)) return undefined;
        const descriptor = Object.getOwnPropertyDescriptor(Object(object), node.property);
        if (!descriptor || !Object.hasOwn(descriptor, "value")) {
          throw new TypeError("CORE does not evaluate accessor properties.");
        }
        return descriptor.value;
      }
      case "CallExpression": {
        const fn = readOwnDataProperty(functions, node.name, "function");
        if (typeof fn !== "function") throw new TypeError(`CORE function '${node.name}' is not callable.`);
        return fn(...node.arguments.map(evaluate));
      }
      case "UnaryExpression": {
        const value = evaluate(node.argument);
        if (node.operator === "!") return !value;
        if (node.operator === "+") return +value;
        if (node.operator === "-") return -value;
        break;
      }
      case "BinaryExpression": {
        const left = evaluate(node.left);
        if (node.operator === "&&") return left && evaluate(node.right);
        if (node.operator === "||") return left || evaluate(node.right);
        const right = evaluate(node.right);
        switch (node.operator) {
          case "+": return left + right;
          case "-": return left - right;
          case "*": return left * right;
          case "/": return left / right;
          case "%": return left % right;
          case "==": case "===": return left === right;
          case "!=": case "!==": return left !== right;
          case ">": return left > right;
          case ">=": return left >= right;
          case "<": return left < right;
          case "<=": return left <= right;
        }
        break;
      }
      default: throw new TypeError(`Unknown CORE expression node '${node.type}'.`);
    }
    throw new TypeError("Invalid CORE expression.");
  };
  return evaluate(ast);
}

/**
 * Asynchronous counterpart to evaluateExpression. Named calls are awaited,
 * while operators retain the same short-circuit and safety semantics.
 */
export async function evaluateExpressionAsync(ast, context = {}) {
  const variables = context.variables ?? context;
  const functions = context.functions ?? {};
  const evaluate = async node => {
    switch (node.type) {
      case "Literal": return node.value;
      case "Identifier": return readOwnDataProperty(variables, node.name, "variable");
      case "MemberExpression": {
        const object = await evaluate(node.object);
        if (object == null) throw new TypeError(`Cannot read '${node.property}' from null or undefined.`);
        if (FORBIDDEN_PROPERTIES.has(node.property)) throw new TypeError("Forbidden property access.");
        if (!Object.hasOwn(Object(object), node.property)) return undefined;
        const descriptor = Object.getOwnPropertyDescriptor(Object(object), node.property);
        if (!descriptor || !Object.hasOwn(descriptor, "value")) throw new TypeError("CORE does not evaluate accessor properties.");
        return descriptor.value;
      }
      case "CallExpression": {
        const fn = readOwnDataProperty(functions, node.name, "function");
        if (typeof fn !== "function") throw new TypeError(`CORE function '${node.name}' is not callable.`);
        const args = [];
        for (const argument of node.arguments) args.push(await evaluate(argument));
        return await fn(...args);
      }
      case "UnaryExpression": {
        const value = await evaluate(node.argument);
        if (node.operator === "!") return !value;
        if (node.operator === "+") return +value;
        if (node.operator === "-") return -value;
        break;
      }
      case "BinaryExpression": {
        const left = await evaluate(node.left);
        if (node.operator === "&&") return left && await evaluate(node.right);
        if (node.operator === "||") return left || await evaluate(node.right);
        const right = await evaluate(node.right);
        switch (node.operator) {
          case "+": return left + right;
          case "-": return left - right;
          case "*": return left * right;
          case "/": return left / right;
          case "%": return left % right;
          case "==": case "===": return left === right;
          case "!=": case "!==": return left !== right;
          case ">": return left > right;
          case ">=": return left >= right;
          case "<": return left < right;
          case "<=": return left <= right;
        }
        break;
      }
      default: throw new TypeError(`Unknown CORE expression node '${node.type}'.`);
    }
    throw new TypeError("Invalid CORE expression.");
  };
  return evaluate(ast);
}
