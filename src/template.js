import { parseExpression, evaluateExpression, evaluateExpressionAsync, CoreExpressionError } from "./expression.js";

function findExpressionEnd(source, start) {
  let quote = null;
  let escaped = false;
  let parentheses = 0;
  for (let i = start; i < source.length - 1; i++) {
    const ch = source[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"') { quote = ch; continue; }
    if (ch === "(") { parentheses++; continue; }
    if (ch === ")") { parentheses--; continue; }
    if (ch === "}" && source[i + 1] === "}" && parentheses === 0) return i;
  }
  throw new CoreExpressionError("Unterminated interpolation; expected '}}'.", source, start - 2);
}

/**
 * Parse a text or attribute template into literal and expression segments.
 * A leading/trailing expression with no literal text retains its value type
 * when evaluated. Mixed templates always produce strings.
 */
export function parseTemplate(source) {
  if (typeof source !== "string") throw new TypeError("CORE template must be a string.");
  const parts = [];
  let literal = "";
  let i = 0;

  const flushLiteral = () => {
    if (literal) parts.push({ type: "Text", value: literal });
    literal = "";
  };

  while (i < source.length) {
    if (source[i] === "\\" && source.startsWith("{{", i + 1)) {
      literal += "{{";
      i += 3;
      continue;
    }
    if (!source.startsWith("{{", i)) {
      literal += source[i++];
      continue;
    }
    flushLiteral();
    const expressionStart = i + 2;
    const expressionEnd = findExpressionEnd(source, expressionStart);
    const expressionSource = source.slice(expressionStart, expressionEnd).trim();
    if (!expressionSource) {
      throw new CoreExpressionError("Interpolation cannot be empty.", source, i);
    }
    parts.push({
      type: "Expression",
      source: expressionSource,
      ast: parseExpression(expressionSource)
    });
    i = expressionEnd + 2;
  }
  flushLiteral();
  return { type: "Template", parts };
}

export function evaluateTemplate(template, context = {}) {
  const { parts } = template;
  if (parts.length === 1 && parts[0].type === "Expression") {
    return evaluateExpression(parts[0].ast, context);
  }
  return parts.map((part) => {
    if (part.type === "Text") return part.value;
    const value = evaluateExpression(part.ast, context);
    return value == null ? "" : String(value);
  }).join("");
}


/** Evaluate a template while awaiting every named function call. */
export async function evaluateTemplateAsync(template, context = {}) {
  const { parts } = template;
  if (parts.length === 1 && parts[0].type === "Expression") {
    return evaluateExpressionAsync(parts[0].ast, context);
  }
  const output = [];
  for (const part of parts) {
    if (part.type === "Text") output.push(part.value);
    else {
      const value = await evaluateExpressionAsync(part.ast, context);
      output.push(value == null ? "" : String(value));
    }
  }
  return output.join("");
}
