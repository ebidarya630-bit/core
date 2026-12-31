import { parse } from "./parser.js";
import { run, CoreRuntimeError } from "./runtime.js";

function importsFrom(ast) {
  return ast.children.filter(node => node.type === "element" && node.name === "import");
}

export async function runModules(entrySource, options = {}) {
  if (typeof options.resolveModule !== "function") {
    throw new CoreRuntimeError("runModules() requires a resolveModule(specifier, importerId) function.", "CORE_MODULE_RESOLVER_REQUIRED");
  }
  const cache = new Map();
  const active = new Set();

  async function load(source, id, globals = {}) {
    if (cache.has(id)) return cache.get(id);
    if (active.has(id)) throw new CoreRuntimeError("Circular module import: " + id, "CORE_CIRCULAR_IMPORT");
    active.add(id);
    const ast = parse(source);
    const imports = importsFrom(ast);
    const importedGlobals = Object.assign(Object.create(null), globals);
    for (const item of imports) {
      const specifier = item.attributes.src;
      const alias = item.attributes.as;
      if (!specifier || !alias) throw new CoreRuntimeError("<import> requires src and as attributes.", "CORE_INVALID_IMPORT");
      const resolved = await options.resolveModule(specifier, id);
      if (!resolved || typeof resolved.source !== "string") throw new CoreRuntimeError("Module resolver did not return source for " + specifier, "CORE_MODULE_NOT_FOUND");
      const childId = resolved.id ?? specifier;
      importedGlobals[alias] = await load(resolved.source, childId, importedGlobals);
    }
    const sourceWithoutImports = ast.children.filter(node => !(node.type === "element" && node.name === "import"));
    const cleanSource = "<core>" + sourceWithoutImports.map(node => node.type === "text" ? node.value : serializeNode(node)).join("") + "</core>";
    const result = run(cleanSource, { globals: importedGlobals });
    active.delete(id);
    cache.set(id, result.exports);
    return result.exports;
  }

  function serializeNode(node) {
    if (node.type === "text") return node.value;
    const attrs = Object.entries(node.attributes).map(([key, value]) => " " + key + "=\"" + value.replaceAll("&", "&amp;").replaceAll("\"", "&quot;") + "\"").join("");
    return "<" + node.name + attrs + (node.children.length ? ">" + node.children.map(serializeNode).join("") + "</" + node.name + ">" : "/>");
  }

  const ast = parse(entrySource);
  const entryImports = importsFrom(ast);
  const globals = Object.assign(Object.create(null), options.globals ?? {});
  for (const item of entryImports) {
    const specifier = item.attributes.src;
    const alias = item.attributes.as;
    if (!specifier || !alias) throw new CoreRuntimeError("<import> requires src and as attributes.", "CORE_INVALID_IMPORT");
    const resolved = await options.resolveModule(specifier, options.entryId ?? "axtcore.xtcr");
    if (!resolved || typeof resolved.source !== "string") throw new CoreRuntimeError("Module resolver did not return source for " + specifier, "CORE_MODULE_NOT_FOUND");
    globals[alias] = await load(resolved.source, resolved.id ?? specifier, globals);
  }
  const source = "<core>" + ast.children.filter(node => !(node.type === "element" && node.name === "import")).map(serializeNode).join("") + "</core>";
  return run(source, { globals });
}

function serializeNode(node) {
  if (node.type === "text") return node.value;
  const attrs = Object.entries(node.attributes).map(([key, value]) => " " + key + "=\"" + value.replaceAll("&", "&amp;").replaceAll("\"", "&quot;") + "\"").join("");
  return "<" + node.name + attrs + (node.children.length ? ">" + node.children.map(serializeNode).join("") + "</" + node.name + ">" : "/>");
}
