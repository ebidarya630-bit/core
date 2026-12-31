import vm from "node:vm";
import { parse } from "./parser.js";

export class CoreRuntimeError extends Error {
  constructor(message, code = "CORE_RUNTIME_ERROR") {
    super(message);
    this.name = "CoreRuntimeError";
    this.code = code;
  }
}

function expression(value, scope) {
  const source = String(value ?? "");
  const wrapped = source.match(/^\s*\{\{([\s\S]*)\}\}\s*$/);
  const code = wrapped ? wrapped[1] : source;
  try {
    return vm.runInNewContext("(" + code + ")", Object.assign(Object.create(null), scope), { timeout: 100 });
  } catch (error) {
    throw new CoreRuntimeError("Expression failed: " + error.message, "CORE_EXPRESSION_ERROR");
  }
}

function required(node, key) {
  const value = node.attributes[key];
  if (value === undefined) throw new CoreRuntimeError("<" + node.name + "> requires the '" + key + "' attribute.", "CORE_MISSING_ATTRIBUTE");
  return value;
}

function executeNodes(nodes, state) {
  for (const node of nodes) {
    if (node.type === "text") {
      if (node.value.trim()) throw new CoreRuntimeError("Text is only valid inside language blocks.", "CORE_UNEXPECTED_TEXT");
      continue;
    }
    const attrs = node.attributes;
    switch (node.name) {
      case "let":
      case "const": {
        const name = required(node, "name");
        if (Object.hasOwn(state.scope, name)) throw new CoreRuntimeError("Variable already exists: " + name, "CORE_DUPLICATE_VARIABLE");
        state.scope[name] = expression(required(node, "value"), state.scope);
        break;
      }
      case "set": {
        const name = required(node, "name");
        if (!Object.hasOwn(state.scope, name)) throw new CoreRuntimeError("Unknown variable: " + name, "CORE_UNKNOWN_VARIABLE");
        state.scope[name] = expression(required(node, "value"), state.scope);
        break;
      }
      case "emit":
        state.output.push(expression(required(node, "value"), state.scope));
        break;
      case "if":
        if (expression(required(node, "test"), state.scope)) executeNodes(node.children, state);
        break;
      case "import":
        throw new CoreRuntimeError("Use runModules() to execute files containing <import>.", "CORE_MODULE_LOADER_REQUIRED");
      case "export": {
        const name = required(node, "name");
        if (!Object.hasOwn(state.scope, name)) throw new CoreRuntimeError("Cannot export unknown variable: " + name, "CORE_UNKNOWN_EXPORT");
        state.exports[name] = state.scope[name];
        break;
      }
      case "html":
      case "css":
      case "javascript":
      case "js":
        state.foreignBlocks.push({ language: node.name, source: node.children.map(child => child.type === "text" ? child.value : "").join("") });
        break;
      default:
        throw new CoreRuntimeError("Unknown CORE tag: <" + node.name + ">.", "CORE_UNKNOWN_TAG");
    }
  }
}

export function run(source, options = {}) {
  const ast = parse(source);
  const scope = Object.assign(Object.create(null), options.globals ?? {});
  const state = { scope, output: [], exports: Object.create(null), foreignBlocks: [] };
  executeNodes(ast.children, state);
  return { output: state.output, exports: state.exports, foreignBlocks: state.foreignBlocks, scope };
}
