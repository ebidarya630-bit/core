import { parse } from "./parser.js";
import { validate } from "./validator.js";
import { parseTemplate, evaluateTemplate } from "./template.js";
import { CORE_STRING_FUNCTIONS } from "./strings.js";
import { CORE_BUILTIN_FUNCTIONS } from "./builtins.js";
import { CORE_PYTHON_INSPIRED_FUNCTIONS } from "./python-stdlib.js";
import { CORE_STANDARD_LIBRARY } from "./standard-library.js";
import { CORE_WEB_AUTHORING_FUNCTIONS } from "./web-authoring.js";
import { parseCoreType, assertCoreType, matchesCoreType } from "./types.js";

export class CoreRuntimeError extends Error {
  constructor(message, node = null, code = "CORE_RUNTIME_ERROR") {
    const offset = node?.loc?.offset ?? 0;
    super("CORE runtime error at offset " + offset + ": " + message);
    this.name = "CoreRuntimeError";
    this.code = code;
    this.offset = offset;
  }
}

function readDataEntries(value, label) {
  if (value == null || typeof value !== "object" || Array.isArray(value)) {
    throw new CoreRuntimeError(label + " must be an object.", null, "CORE_INVALID_OPTIONS");
  }
  const entries = [];
  for (const key of Object.keys(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !Object.hasOwn(descriptor, "value")) {
      throw new CoreRuntimeError(label + " cannot contain accessor properties.", null, "CORE_UNSAFE_HOST_VALUE");
    }
    entries.push([key, descriptor.value]);
  }
  return entries;
}

class Environment {
  constructor(parent = null) { this.parent = parent; this.bindings = new Map(); }
  declare(name, value, constant = false, type = null, node = null) {
    if (!name || this.bindings.has(name)) throw new CoreRuntimeError("Duplicate or empty declaration '" + name + "'.");
    const parsedType = type === null ? null : (Array.isArray(type) ? type : this.parseType(type, node));
    if (parsedType) this.assertType(value, parsedType, "Variable '" + name + "'", node);
    this.bindings.set(name, { value, constant, type: parsedType });
  }
  parseType(type, node) {
    try { return parseCoreType(type); }
    catch (error) { throw new CoreRuntimeError(error.message, node, "CORE_INVALID_TYPE"); }
  }
  assertType(value, type, label, node) {
    try { return assertCoreType(value, type, label); }
    catch (error) { throw new CoreRuntimeError(error.message, node, "CORE_TYPE_MISMATCH"); }
  }
  resolve(name) {
    if (this.bindings.has(name)) return this;
    if (this.parent) return this.parent.resolve(name);
    throw new ReferenceError("Unknown CORE variable '" + name + "'.");
  }
  get(name) { return this.resolve(name).bindings.get(name).value; }
  getQualified(name) {
    const parts = name.split(".");
    if (parts.some(part => !/^[A-Za-z_][A-Za-z0-9_-]*$/.test(part) ||
      ["__proto__", "prototype", "constructor"].includes(part))) {
      throw new CoreRuntimeError("Invalid qualified name '" + name + "'.", null, "CORE_INVALID_QUALIFIED_NAME");
    }
    let value = this.get(parts.shift());
    for (const part of parts) {
      if (value === null || typeof value !== "object" || !Object.hasOwn(value, part)) {
        throw new ReferenceError("Unknown CORE namespace member '" + name + "'.");
      }
      const descriptor = Object.getOwnPropertyDescriptor(value, part);
      if (!descriptor || !Object.hasOwn(descriptor, "value")) {
        throw new CoreRuntimeError("Namespace accessors are not supported.", null, "CORE_UNSAFE_NAMESPACE");
      }
      value = descriptor.value;
    }
    return value;
  }
  set(name, value) {
    const binding = this.resolve(name).bindings.get(name);
    if (binding.constant) throw new CoreRuntimeError("Cannot assign to constant '" + name + "'.");
    if (binding.type) this.assertType(value, binding.type, "Variable '" + name + "'", null);
    binding.value = value;
  }
  unset(name) {
    const scope = this.resolve(name), binding = scope.bindings.get(name);
    if (binding.constant) throw new CoreRuntimeError("Cannot unset constant '" + name + "'.", null, "CORE_CONSTANT_UNSET");
    scope.bindings.delete(name);
    return binding.value;
  }
  ownValues() {
    const result = Object.create(null);
    for (const [name, binding] of this.bindings) result[name] = binding.value;
    return result;
  }
  values() {
    const result = this.parent ? this.parent.values() : Object.create(null);
    for (const [name, binding] of this.bindings) result[name] = binding.value;
    return result;
  }
}

const children = node => node.children.filter(child => child.type === "Element");
const attr = (node, key) => Object.hasOwn(node.attributes, key) ? node.attributes[key] : undefined;

export class CoreRuntime {
  constructor(options = {}) {
    this.maxSteps = options.maxSteps ?? 10000;
    this.maxCallDepth = options.maxCallDepth ?? 100;
    if (!Number.isSafeInteger(this.maxSteps) || this.maxSteps < 1) {
      throw new CoreRuntimeError("maxSteps must be a positive safe integer.", null, "CORE_INVALID_OPTIONS");
    }
    if (!Number.isSafeInteger(this.maxCallDepth) || this.maxCallDepth < 1) {
      throw new CoreRuntimeError("maxCallDepth must be a positive safe integer.", null, "CORE_INVALID_OPTIONS");
    }
    this.hostFunctions = Object.create(null);
    for (const [name, fn] of readDataEntries(options.functions ?? {}, "Host function registry")) {
      if (typeof fn !== "function") {
        throw new CoreRuntimeError("Host function '" + name + "' must be a function.", null, "CORE_INVALID_OPTIONS");
      }
      this.hostFunctions[name] = fn;
    }
    this.capabilities = Object.create(null);
    for (const [capabilityName, capability] of readDataEntries(options.capabilities ?? {}, "Capability registry")) {
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(capabilityName) ||
          ["__proto__", "prototype", "constructor"].includes(capabilityName)) {
        throw new CoreRuntimeError("Invalid capability name '" + capabilityName + "'.", null, "CORE_INVALID_CAPABILITY");
      }
      const methods = Object.create(null);
      for (const [operation, handler] of readDataEntries(capability, "Capability '" + capabilityName + "'")) {
        if (!["read", "write", "delete", "list", "stat", "mkdir"].includes(operation) || typeof handler !== "function") {
          throw new CoreRuntimeError("Capability handlers must be explicitly granted read, write, delete, list, stat, or mkdir functions.", null, "CORE_INVALID_CAPABILITY");
        }
        methods[operation] = handler;
      }
      this.capabilities[capabilityName] = methods;
    }
    this.steps = 0;
    this.output = [];
    this.callDepth = 0;
    this.callStack = [];
    this.loopDepth = 0;
    this.exportNames = new Set();
  }
  evaluate(sourceOrAst, initialVariables = {}) {
    const ast = typeof sourceOrAst === "string" ? parse(sourceOrAst) : sourceOrAst;
    const validation = validate(ast);
    if (!validation.valid) throw new CoreRuntimeError(validation.errors.map(error => error.message).join(" "));
    const root = ast.children.find(node => node.type === "Element" && node.name === "core");
    if (!root) throw new CoreRuntimeError("A <core> root element is required.");
    const env = new Environment();
    for (const [key, value] of readDataEntries(initialVariables, "Initial variables")) env.declare(key, value);
    this.steps = 0;
    this.output = [];
    this.callDepth = 0;
    this.callStack = [];
    this.loopDepth = 0;
    this.exportNames = new Set();
    this.executeChildren(root.children, env);
    const exported = Object.create(null);
    for (const name of this.exportNames) exported[name] = env.get(name);
    return { variables: env.values(), output: [...this.output], exports: exported, foreignBlocks: this.collectForeignBlocks(root), steps: this.steps };
  }
  collectForeignBlocks(node) {
    const blocks = [];
    const visit = current => {
      if (current.type === "ForeignBlock") {
        blocks.push({ language: current.language, code: current.code, attributes: { ...current.attributes }, offset: current.loc.offset });
        return;
      }
      if (Array.isArray(current.children)) current.children.forEach(visit);
    };
    visit(node);
    return blocks;
  }
  tick(node) {
    if (++this.steps > this.maxSteps) throw new CoreRuntimeError("Execution step limit exceeded.", node);
  }
  context(env) {
    const functions = Object.assign(Object.create(null), CORE_BUILTIN_FUNCTIONS, CORE_STRING_FUNCTIONS, CORE_PYTHON_INSPIRED_FUNCTIONS, CORE_STANDARD_LIBRARY, CORE_WEB_AUTHORING_FUNCTIONS, this.hostFunctions);
    // print() is a CORE-native output function. It writes to the runtime output
    // buffer, never to an ambient host console.
    functions.print = (...values) => {
      const result = values.length === 1 ? values[0] : values;
      this.output.push(result);
      return result;
    };
    const callback = (fn, allowedMin, allowedMax, label) => {
      if (!fn || fn.__coreFunction !== true || !Array.isArray(fn.params) ||
          fn.params.length < allowedMin || fn.params.length > allowedMax) {
        throw new CoreRuntimeError(label + " expects a CORE function with " + allowedMin + " to " + allowedMax + " parameters.", null, "CORE_INVALID_CALLBACK");
      }
      return fn;
    };
    const sequence = (values, label) => {
      if (!Array.isArray(values) || values.length > this.maxSteps) throw new CoreRuntimeError(label + " expects an array within the execution limit.", null, "CORE_INVALID_SEQUENCE");
      for (let i = 0; i < values.length; i++) if (!Object.hasOwn(values, i)) throw new CoreRuntimeError(label + " rejects sparse arrays.", null, "CORE_INVALID_SEQUENCE");
      return values;
    };
    functions.functionalMap = (values, fn) => {
      const items = sequence(values, "functionalMap"), cb = callback(fn, 1, 3, "functionalMap"), out = [];
      for (let i = 0; i < items.length; i++) { this.tick(); out.push(this.invoke(cb, [items[i], i, items].slice(0, cb.params.length))); }
      return out;
    };
    functions.functionalFilter = (values, fn) => {
      const items = sequence(values, "functionalFilter"), cb = callback(fn, 1, 3, "functionalFilter"), out = [];
      for (let i = 0; i < items.length; i++) { this.tick(); if (this.invoke(cb, [items[i], i, items].slice(0, cb.params.length))) out.push(items[i]); }
      return out;
    };
    functions.functionalReduce = (...args) => {
      const [values, fn, initial] = args;
      const items = sequence(values, "functionalReduce"), cb = callback(fn, 2, 4, "functionalReduce");
      let index = 0, accumulator;
      if (args.length >= 3) accumulator = initial;
      else { if (!items.length) throw new CoreRuntimeError("functionalReduce requires an initial value for an empty array.", null, "CORE_REDUCE_EMPTY"); accumulator = items[0]; index = 1; }
      for (; index < items.length; index++) { this.tick(); accumulator = this.invoke(cb, [accumulator, items[index], index, items].slice(0, cb.params.length)); }
      return accumulator;
    };
    functions.functionalFind = (values, fn) => {
      const items = sequence(values, "functionalFind"), cb = callback(fn, 1, 3, "functionalFind");
      for (let i = 0; i < items.length; i++) { this.tick(); if (this.invoke(cb, [items[i], i, items].slice(0, cb.params.length))) return items[i]; }
      return null;
    };
    functions.functionalEvery = (values, fn) => {
      const items = sequence(values, "functionalEvery"), cb = callback(fn, 1, 3, "functionalEvery");
      for (let i = 0; i < items.length; i++) { this.tick(); if (!this.invoke(cb, [items[i], i, items].slice(0, cb.params.length))) return false; }
      return true;
    };
    functions.functionalSome = (values, fn) => {
      const items = sequence(values, "functionalSome"), cb = callback(fn, 1, 3, "functionalSome");
      for (let i = 0; i < items.length; i++) { this.tick(); if (this.invoke(cb, [items[i], i, items].slice(0, cb.params.length))) return true; }
      return false;
    };
    functions.functionalFlatMap = (values, fn) => {
      const items = sequence(values, "functionalFlatMap"), cb = callback(fn, 1, 3, "functionalFlatMap"), out = [];
      for (let i = 0; i < items.length; i++) {
        this.tick();
        const value = this.invoke(cb, [items[i], i, items].slice(0, cb.params.length));
        if (Array.isArray(value)) out.push(...value); else out.push(value);
        if (out.length > this.maxSteps) throw new CoreRuntimeError("functionalFlatMap output limit exceeded.", null, "CORE_SEQUENCE_LIMIT");
      }
      return out;
    };
    const addNamespaceFunctions = (value, prefix, depth = 0) => {
      if (depth > 32 || !value || typeof value !== "object") return;
      const marker = Object.getOwnPropertyDescriptor(value, "__coreNamespace");
      if (!marker || !Object.hasOwn(marker, "value") || marker.value !== true) return;
      for (const key of Object.keys(value)) {
        if (["__proto__", "prototype", "constructor"].includes(key)) continue;
        const descriptor = Object.getOwnPropertyDescriptor(value, key);
        if (!descriptor || !Object.hasOwn(descriptor, "value")) continue;
        const qualified = prefix + "." + key;
        const member = descriptor.value;
        const functionMarker = member && typeof member === "object"
          ? Object.getOwnPropertyDescriptor(member, "__coreFunction") : null;
        if (functionMarker && Object.hasOwn(functionMarker, "value") && functionMarker.value === true) {
          functions[qualified] = (...args) => this.invoke(member, args);
        } else if (member && typeof member === "object") {
          addNamespaceFunctions(member, qualified, depth + 1);
        }
      }
    };
    for (let scope = env; scope; scope = scope.parent) {
      for (const [key, binding] of scope.bindings) {
        if (!Object.hasOwn(functions, key) && typeof binding.value === "function") functions[key] = binding.value;
        const functionMarker = binding.value && typeof binding.value === "object"
          ? Object.getOwnPropertyDescriptor(binding.value, "__coreFunction") : null;
        if (!Object.hasOwn(functions, key) && functionMarker && Object.hasOwn(functionMarker, "value") && functionMarker.value === true) {
          functions[key] = (...args) => this.invoke(binding.value, args);
        }
        addNamespaceFunctions(binding.value, key);
      }
    }
    return { variables: env.values(), functions };
  }
  value(source, env, node) {
    if (source === undefined) throw new CoreRuntimeError("Missing required value attribute.", node);
    try { return evaluateTemplate(parseTemplate(source), this.context(env)); }
    catch (error) { throw new CoreRuntimeError(error.message, node); }
  }
  executeLoopChildren(nodes, env) {
    this.loopDepth++;
    try {
      return this.executeChildren(nodes, env);
    } finally {
      this.loopDepth--;
    }
  }
  executeChildren(nodes, env) {
    let last;
    for (let index = 0; index < nodes.length; index++) {
      const node = nodes[index];
      if (node.type !== "Element") continue;
      if (node.name === "try") {
        const nextElementIndex = from => {
          let cursor = from;
          while (cursor < nodes.length) {
            const candidate = nodes[cursor];
            if (candidate.type === "Comment" || (candidate.type === "Text" && !candidate.value.trim())) { cursor++; continue; }
            return candidate.type === "Element" ? cursor : -1;
          }
          return -1;
        };
        const catchIndex = nextElementIndex(index + 1);
        const siblingCatch = catchIndex >= 0 && nodes[catchIndex].name === "catch" ? nodes[catchIndex] : null;
        const finallyIndex = nextElementIndex(siblingCatch ? catchIndex + 1 : index + 1);
        const finallyNode = finallyIndex >= 0 && nodes[finallyIndex].name === "finally" ? nodes[finallyIndex] : null;
        last = this.executeTry(node, env, siblingCatch, finallyNode);
        if (siblingCatch) index = catchIndex;
        if (finallyNode) index = finallyIndex;
      } else {
        last = this.execute(node, env);
      }
      if (last?.__coreReturn === true || last?.__coreBreak === true || last?.__coreContinue === true) return last;
    }
    return last;
  }
  executeTry(node, env, catchNode, finallyNode = null) {
    let result, failure, hasFailure = false;
    try {
      result = this.executeChildren(node.children, new Environment(env));
    } catch (error) {
      if (!catchNode) { failure = error; hasFailure = true; }
      else {
        try {
          const details = Object.create(null);
          const messageDescriptor = error && (typeof error === "object" || typeof error === "function")
            ? Object.getOwnPropertyDescriptor(error, "message") : null;
          const codeDescriptor = error && (typeof error === "object" || typeof error === "function")
            ? Object.getOwnPropertyDescriptor(error, "code") : null;
          const valueDescriptor = error && (typeof error === "object" || typeof error === "function")
            ? Object.getOwnPropertyDescriptor(error, "value") : null;
          details.message = codeDescriptor && Object.hasOwn(codeDescriptor, "value") && typeof valueDescriptor?.value === "string" &&
            valueDescriptor && Object.hasOwn(valueDescriptor, "value") && typeof valueDescriptor.value === "string"
            ? valueDescriptor.value
            : (messageDescriptor && Object.hasOwn(messageDescriptor, "value")
              ? String(messageDescriptor.value) : (error instanceof Error ? error.name : "A value was thrown."));
          details.code = codeDescriptor && Object.hasOwn(codeDescriptor, "value")
            ? String(codeDescriptor.value) : (error instanceof ReferenceError ? "CORE_RUNTIME_ERROR" : "CORE_HOST_ERROR");
          details.value = valueDescriptor && Object.hasOwn(valueDescriptor, "value") ? valueDescriptor.value : undefined;
          details.name = error && typeof error.name === "string" ? error.name : "CoreRuntimeError";
          details.coreTrace = Array.isArray(error?.coreTrace) ? [...error.coreTrace] : [];
          details.coreStack = typeof error?.coreStack === "string" ? error.coreStack : "";
          const catchName = attr(catchNode, "name") ?? "error";
          if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(catchName) || ["__proto__", "prototype", "constructor"].includes(catchName)) {
            throw new CoreRuntimeError("<catch> requires a safe variable name.", catchNode, "CORE_INVALID_CATCH");
          }
          const catchEnv = new Environment(env);
          catchEnv.declare(catchName, details, true);
          result = this.executeChildren(catchNode.children, catchEnv);
        } catch (catchError) {
          failure = catchError;
          hasFailure = true;
        }
      }
    }
    if (finallyNode) {
      try {
        const finalResult = this.executeChildren(finallyNode.children, new Environment(env));
        if (finalResult?.__coreReturn === true || finalResult?.__coreBreak === true || finalResult?.__coreContinue === true) result = finalResult;
      } catch (finalError) {
        failure = finalError;
        hasFailure = true;
      }
    }
    if (hasFailure) throw failure;
    return result;
  }
  execute(node, env) {
    this.tick(node);
    const name = node.name;
    if (name === "namespace") {
      const key = attr(node, "name");
      if (!key || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(key) ||
          ["__proto__", "prototype", "constructor"].includes(key)) {
        throw new CoreRuntimeError("<namespace> requires a safe name.", node, "CORE_INVALID_NAMESPACE");
      }
      const scope = new Environment(env);
      this.executeChildren(node.children, scope);
      const namespace = scope.ownValues();
      Object.defineProperty(namespace, "__coreNamespace", { value: true, enumerable: false });
      env.declare(key, namespace, true);
      return namespace;
    }
    if (name === "io") {
      const capabilityName = attr(node, "capability");
      const operation = attr(node, "action");
      if (!capabilityName || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(capabilityName) ||
          ["__proto__", "prototype", "constructor"].includes(capabilityName)) {
        throw new CoreRuntimeError("<io> requires a safe capability name.", node, "CORE_INVALID_CAPABILITY");
      }
      if (!["read", "write", "delete", "list", "stat", "mkdir"].includes(operation)) {
        throw new CoreRuntimeError("<io> action must be read, write, or delete.", node, "CORE_INVALID_IO_ACTION");
      }
      const handlers = this.capabilities[capabilityName];
      const handler = handlers && handlers[operation];
      if (typeof handler !== "function") {
        throw new CoreRuntimeError("Capability '" + capabilityName + "' does not grant '" + operation + "'.", node, "CORE_CAPABILITY_DENIED");
      }
      const key = this.value(attr(node, "key"), env, node);
      if (typeof key !== "string" || key.length === 0 || key.length > 1024) {
        throw new CoreRuntimeError("<io> key must be a non-empty string of at most 1024 characters.", node, "CORE_INVALID_IO_KEY");
      }
      if (capabilityName === "filesystem" && (key.includes("\\0") || key.startsWith("/") || key.includes("\\\\") || key.split("/").includes(".."))) throw new CoreRuntimeError("Filesystem paths must be relative and cannot escape the granted root.", node, "CORE_UNSAFE_IO_PATH");
      let result;
      try {
        if (operation === "write") {
          if (attr(node, "value") === undefined) throw new CoreRuntimeError("<io action=\"write\"> requires value.", node, "CORE_INVALID_IO");
          result = handler(key, this.value(attr(node, "value"), env, node));
        } else {
          result = handler(key);
        }
      } catch (error) {
        if (error instanceof CoreRuntimeError) throw error;
        throw new CoreRuntimeError("Host capability '" + capabilityName + "' failed: " + (error?.message ?? "unknown error"), node, "CORE_CAPABILITY_ERROR");
      }
      if (result && typeof result.then === "function") {
        throw new CoreRuntimeError("Asynchronous capability handlers are not supported by the synchronous runtime.", node, "CORE_ASYNC_CAPABILITY");
      }
      if (attr(node, "result")) env.declare(attr(node, "result"), result);
      return result;
    }
    if (name === "let" || name === "var" || name === "const") {
      const key = attr(node, "name"), initializer = attr(node, "value");
      if (name === "const" && initializer === undefined) throw new CoreRuntimeError("<const> requires an initial value.", node, "CORE_CONST_REQUIRES_VALUE");
      env.declare(key, initializer === undefined ? undefined : this.value(initializer, env, node), name === "const", attr(node, "type") ?? null, node);
      return env.get(key);
    }
    if (name === "set") {
      const key = attr(node, "name");
      env.set(key, this.value(attr(node, "value"), env, node));
      return env.get(key);
    }
    if (name === "unset") {
      const key = attr(node, "name");
      if (!key) throw new CoreRuntimeError("<unset> requires a variable name.", node, "CORE_INVALID_VARIABLE");
      return env.unset(key);
    }
    if (name === "update" || name === "increment" || name === "decrement") {
      const key = attr(node, "name");
      if (!key) throw new CoreRuntimeError("<" + name + "> requires a variable name.", node, "CORE_INVALID_VARIABLE");
      const current = env.get(key);
      const operand = attr(node, "value") !== undefined ? this.value(attr(node, "value"), env, node) : (attr(node, "by") !== undefined ? this.value(attr(node, "by"), env, node) : 1);
      const operation = name === "increment" ? "add" : name === "decrement" ? "subtract" : attr(node, "operation");
      let next;
      switch (operation) {
        case "add": next = current + operand; break;
        case "subtract": next = current - operand; break;
        case "multiply": next = current * operand; break;
        case "divide": if (operand === 0) throw new CoreRuntimeError("Cannot divide a variable by zero.", node, "CORE_DIVISION_BY_ZERO"); next = current / operand; break;
        case "modulo": if (operand === 0) throw new CoreRuntimeError("Cannot take modulo by zero.", node, "CORE_DIVISION_BY_ZERO"); next = current % operand; break;
        case "append":
          if (Array.isArray(current) && Array.isArray(operand)) next = [...current, ...operand];
          else if (typeof current === "string" && typeof operand === "string") next = current + operand;
          else throw new CoreRuntimeError("append requires two strings or two arrays.", node, "CORE_INVALID_UPDATE");
          break;
        default: throw new CoreRuntimeError("Unknown variable update operation '" + operation + "'.", node, "CORE_INVALID_UPDATE");
      }
      if (typeof next === "number" && !Number.isFinite(next)) throw new CoreRuntimeError("Variable update must produce a finite number.", node, "CORE_INVALID_UPDATE");
      env.set(key, next);
      return next;
    }
    if (name === "array") {
      const values = children(node).filter(child => child.name === "item")
        .map(child => this.value(attr(child, "value"), env, child));
      env.declare(attr(node, "name"), values);
      return values;
    }
    if (name === "object") {
      const value = Object.create(null);
      for (const property of children(node).filter(child => child.name === "property")) {
        const key = attr(property, "name");
        if (!key || ["__proto__", "prototype", "constructor"].includes(key))
          throw new CoreRuntimeError("Invalid or forbidden object property name.", property);
        if (Object.hasOwn(value, key)) throw new CoreRuntimeError("Duplicate object property '" + key + "'.", property);
        value[key] = this.value(attr(property, "value"), env, property);
      }
      env.declare(attr(node, "name"), value);
      return value;
    }
    if (name === "using") {
      const objectName = attr(node, "object"), alias = attr(node, "as") ?? "resource", manager = env.get(objectName);
      if (!manager || typeof manager !== "object" || !Object.hasOwn(manager, "__coreNamespace") ||
          !/^[A-Za-z_][A-Za-z0-9_]*$/.test(alias) || ["__proto__", "prototype", "constructor"].includes(alias)) {
        throw new CoreRuntimeError("<using> requires a CORE instance and a safe as binding.", node, "CORE_INVALID_CONTEXT_MANAGER");
      }
      const enter = Object.getOwnPropertyDescriptor(manager, "enter")?.value;
      const exit = Object.getOwnPropertyDescriptor(manager, "exit")?.value;
      if (!enter || enter.__coreFunction !== true || enter.params.length !== 0 ||
          !exit || exit.__coreFunction !== true || exit.params.length !== 1) {
        throw new CoreRuntimeError("A context manager must define enter() and exit(error) methods.", node, "CORE_INVALID_CONTEXT_MANAGER");
      }
      const resource = this.invoke(enter, []);
      const scope = new Environment(env);
      scope.declare(alias, resource);
      let result;
      try {
        result = this.executeChildren(node.children, scope);
      } catch (error) {
        if (this.invoke(exit, [error])) return undefined;
        throw error;
      }
      this.invoke(exit, [null]);
      return result;
    }
    if (name === "class") {
      const key = attr(node, "name"), baseName = attr(node, "extends");
      if (!key || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(key) || ["__proto__", "prototype", "constructor"].includes(key)) throw new CoreRuntimeError("<class> requires a safe name.", node, "CORE_INVALID_CLASS");
      const base = baseName ? env.get(baseName) : null;
      if (baseName && (!base || base.__coreClass !== true)) throw new CoreRuntimeError("Base class '" + baseName + "' is not a CORE class.", node, "CORE_INVALID_BASE_CLASS");
      const fields = children(node).filter(child => child.name === "field" && attr(child, "static") !== "true");
      const staticFields = children(node).filter(child => child.name === "field" && attr(child, "static") === "true");
      const methods = children(node).filter(child => child.name === "method" && attr(child, "static") !== "true");
      const staticMethods = children(node).filter(child => child.name === "method" && attr(child, "static") === "true");
      const constructors = children(node).filter(child => child.name === "constructor");
      const fieldNames = fields.map(field => attr(field, "name"));
      const methodNames = methods.map(method => attr(method, "name"));
      if (fieldNames.some(name => !name || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(name) || ["__proto__", "prototype", "constructor", "__coreNamespace", "__coreConstructor"].includes(name)) || new Set(fieldNames).size !== fieldNames.length) throw new CoreRuntimeError("Class fields require unique safe names.", node, "CORE_INVALID_CLASS_FIELD");
      if (methodNames.some(name => !name || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(name) || ["__proto__", "prototype", "constructor", "__coreNamespace", "__coreConstructor"].includes(name)) || new Set(methodNames).size !== methodNames.length) throw new CoreRuntimeError("Class methods require unique safe names.", node, "CORE_INVALID_CLASS_METHOD");
      if (fieldNames.some(name => methodNames.includes(name))) throw new CoreRuntimeError("A class field and method cannot share the same name.", node, "CORE_CLASS_MEMBER_COLLISION");
      if (constructors.length > 1) throw new CoreRuntimeError("A class can declare only one constructor.", node, "CORE_DUPLICATE_CONSTRUCTOR");
      const classValue = { __coreClass: true, name: key, base, fields, methods, constructor: constructors[0] ?? null, closure: env };
      Object.defineProperty(classValue, "__coreNamespace", { value: true, enumerable: false });
      for (const field of staticFields) {
        const fieldName = attr(field, "name");
        if (!fieldName || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(fieldName) || ["__proto__", "prototype", "constructor"].includes(fieldName) ||
            Object.hasOwn(classValue, fieldName)) throw new CoreRuntimeError("Static fields require unique safe names and cannot collide with class metadata.", field, "CORE_INVALID_STATIC_FIELD");
        classValue[fieldName] = this.value(attr(field, "value"), env, field);
      }
      for (const method of staticMethods) {
        const methodName = attr(method, "name"), params = children(method).filter(child => child.name === "param"), names = params.map(param => attr(param, "name"));
        if (!methodName || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(methodName) || ["__proto__", "prototype", "constructor"].includes(methodName) ||
            names.some(name => !name || ["self", "__proto__", "prototype", "constructor"].includes(name)) || new Set(names).size !== names.length ||
            Object.hasOwn(classValue, methodName)) throw new CoreRuntimeError("Static methods require unique safe names and cannot collide with class metadata or static fields.", method, "CORE_INVALID_STATIC_METHOD");
        classValue[methodName] = { __coreFunction: true, params: names, paramTypes: params.map(param => attr(param, "type") === undefined ? null : parseCoreType(attr(param, "type"))),
          returnType: attr(method, "returnType") === undefined ? null : parseCoreType(attr(method, "returnType")), body: method.children, closure: new Environment(env) };
      }
      env.declare(key, classValue, true);
      return;
    }
    if (name === "new") {
      const className = attr(node, "class"), instanceName = attr(node, "name"), klass = env.get(className);
      if (!klass || klass.__coreClass !== true || !instanceName) throw new CoreRuntimeError("<new> requires a declared class and an instance name.", node, "CORE_INVALID_INSTANCE");
      const lineage = []; for (let current = klass; current; current = current.base) lineage.unshift(current);
      const instance = Object.create(null);
      for (const current of lineage) {
        for (const field of current.fields) {
          const fieldName = attr(field, "name");
          instance[fieldName] = this.value(attr(field, "value"), current.closure, field);
        }
        for (const method of current.methods) {
          const methodName = attr(method, "name"), params = children(method).filter(child => child.name === "param");
          const names = params.map(param => attr(param, "name"));
          if (names.some(name => !name || ["self", "__proto__", "prototype", "constructor"].includes(name)) || new Set(names).size !== names.length) throw new CoreRuntimeError("Method parameters must be unique safe names and cannot use self.", method, "CORE_INVALID_METHOD_PARAMETER");
          const paramTypes = params.map(param => attr(param, "type") === undefined ? null : parseCoreType(attr(param, "type")));
          const closure = new Environment(current.closure); closure.declare("self", instance, true);
          instance[methodName] = { __coreFunction: true, params: names, paramTypes, returnType: attr(method, "returnType") === undefined ? null : parseCoreType(attr(method, "returnType")), body: method.children, closure };
        }
        if (current.constructor) {
          const ctor = current.constructor, params = children(ctor).filter(child => child.name === "param"), names = params.map(param => attr(param, "name"));
          if (names.some(name => !name || ["self", "__proto__", "prototype", "constructor"].includes(name)) || new Set(names).size !== names.length) throw new CoreRuntimeError("Constructor parameters must be unique safe names and cannot use self.", ctor, "CORE_INVALID_CONSTRUCTOR_PARAMETER");
          const closure = new Environment(current.closure); closure.declare("self", instance, true);
          Object.defineProperty(instance, "__coreConstructor", { value: { __coreFunction: true, params: names, paramTypes: params.map(param => attr(param, "type") === undefined ? null : parseCoreType(attr(param, "type"))), body: ctor.children, closure }, configurable: true });
        }
      }
      Object.defineProperty(instance, "__coreNamespace", { value: true, enumerable: false });
      const args = children(node).filter(child => child.name === "arg").map(child => this.value(attr(child, "value"), env, child));
      const constructor = Object.getOwnPropertyDescriptor(instance, "__coreConstructor")?.value;
      if (constructor) this.invoke(constructor, args);
      else if (args.length) throw new CoreRuntimeError("This class has no constructor accepting arguments.", node, "CORE_CONSTRUCTOR_ARGUMENTS");
      env.declare(instanceName, instance);
      return instance;
    }
    if (name === "set-property") {
      const objectName = attr(node, "object"), property = attr(node, "name"), target = env.get(objectName);
      if (!target || typeof target !== "object" || Array.isArray(target) || !Object.hasOwn(target, "__coreNamespace") ||
          !property || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(property) || ["__proto__", "prototype", "constructor", "__coreNamespace", "__coreConstructor"].includes(property)) {
        throw new CoreRuntimeError("<set-property> requires an instance and a safe property name.", node, "CORE_INVALID_PROPERTY");
      }
      if (!Object.hasOwn(target, property) || typeof Object.getOwnPropertyDescriptor(target, property)?.value === "object" &&
          Object.getOwnPropertyDescriptor(target, property)?.value?.__coreFunction === true) {
        throw new CoreRuntimeError("Only existing instance fields can be changed.", node, "CORE_UNKNOWN_PROPERTY");
      }
      target[property] = this.value(attr(node, "value"), env, node);
      return target[property];
    }
    if (name === "unpack") {
      const value = this.value(attr(node, "value"), env, node);
      if (attr(node, "pattern") !== undefined) {
        let pattern;
        try { pattern = JSON.parse(attr(node, "pattern")); }
        catch { throw new CoreRuntimeError("<unpack pattern> must be valid JSON.", node, "CORE_INVALID_PATTERN"); }
        const bindings = [];
        const safeName = name => typeof name === "string" && /^[A-Za-z_][A-Za-z0-9_]*$/.test(name) &&
          !["__proto__", "prototype", "constructor"].includes(name);
        const visit = (shape, current) => {
          if (typeof shape === "string") {
            if (!safeName(shape)) throw new CoreRuntimeError("Pattern binding names must be safe identifiers.", node, "CORE_INVALID_PATTERN");
            bindings.push([shape, current]); return;
          }
          if (Array.isArray(shape)) {
            if (!Array.isArray(current) || shape.length > current.length) throw new CoreRuntimeError("Array pattern does not match the supplied value.", node, "CORE_PATTERN_MISMATCH");
            for (let i = 0; i < shape.length; i++) {
              const d = Object.getOwnPropertyDescriptor(current, String(i));
              if (!d || !Object.hasOwn(d, "value")) throw new CoreRuntimeError("Patterns reject sparse arrays and accessors.", node, "CORE_UNSAFE_PATTERN");
              visit(shape[i], d.value);
            }
            return;
          }
          if (shape && typeof shape === "object" && !Array.isArray(shape)) {
            if (!current || typeof current !== "object" || Array.isArray(current)) throw new CoreRuntimeError("Object pattern does not match the supplied value.", node, "CORE_PATTERN_MISMATCH");
            for (const key of Object.keys(shape)) {
              if (["__proto__", "prototype", "constructor"].includes(key)) throw new CoreRuntimeError("Object patterns reject unsafe keys.", node, "CORE_UNSAFE_PATTERN");
              const d = Object.getOwnPropertyDescriptor(current, key);
              if (!d || !Object.hasOwn(d, "value")) throw new CoreRuntimeError("Object pattern key '" + key + "' is missing or unsafe.", node, "CORE_PATTERN_MISMATCH");
              visit(shape[key], d.value);
            }
            return;
          }
          throw new CoreRuntimeError("Pattern nodes must be binding names, arrays, or objects.", node, "CORE_INVALID_PATTERN");
        };
        visit(pattern, value);
        const names = bindings.map(([name]) => name);
        if (new Set(names).size !== names.length || names.some(name => env.bindings.has(name))) {
          throw new CoreRuntimeError("Pattern bindings must be unique and cannot redeclare variables.", node, "CORE_DUPLICATE_VARIABLE");
        }
        for (const [name, item] of bindings) env.declare(name, item, attr(node, "constant") === "true");
        return bindings.map(([, item]) => item);
      }
      const names = (attr(node, "names") ?? "").split(",").map(item => item.trim());
      const keys = (attr(node, "keys") ?? names.join(",")).split(",").map(item => item.trim());
      const rest = attr(node, "rest");
      const constant = attr(node, "constant") === "true";
      const validName = item => /^[A-Za-z_][A-Za-z0-9_]*$/.test(item) && !["__proto__", "prototype", "constructor"].includes(item);
      if (!names.length || names.some(item => !validName(item)) || new Set(names).size !== names.length ||
          (rest !== undefined && (!validName(rest) || names.includes(rest))) || keys.length !== names.length ||
          keys.some(key => !key || ["__proto__", "prototype", "constructor"].includes(key)) || new Set(keys).size !== keys.length) {
        throw new CoreRuntimeError("<unpack> requires unique safe names and matching keys.", node, "CORE_INVALID_UNPACK");
      }
      if (!Array.isArray(value) && (value === null || typeof value !== "object")) {
        throw new CoreRuntimeError("<unpack> expects an array or object.", node, "CORE_INVALID_UNPACK");
      }
      if (Array.isArray(value)) for (let index = 0; index < value.length; index++) { const descriptor = Object.getOwnPropertyDescriptor(value, String(index)); if (!descriptor || !Object.hasOwn(descriptor, "value")) throw new CoreRuntimeError("<unpack> rejects sparse arrays and accessors.", node, "CORE_UNSAFE_UNPACK"); }
      if (Array.isArray(value) && value.length < names.length) {
        throw new CoreRuntimeError("<unpack> received fewer array items than names.", node, "CORE_UNPACK_LENGTH");
      }
      const extracted = names.map((item, index) => {
        if (Array.isArray(value)) {
          const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
          if (!descriptor || !Object.hasOwn(descriptor, "value")) throw new CoreRuntimeError("<unpack> rejects sparse arrays and accessors.", node, "CORE_UNSAFE_UNPACK");
          return descriptor.value;
        }
        const key = keys[index];
        if (!key || ["__proto__", "prototype", "constructor"].includes(key)) throw new CoreRuntimeError("<unpack> rejects unsafe object keys.", node, "CORE_UNSAFE_UNPACK");
        const descriptor = Object.getOwnPropertyDescriptor(value, key);
        if (!descriptor || !Object.hasOwn(descriptor, "value")) throw new CoreRuntimeError("Missing or unsafe object key '" + key + "' in <unpack>.", node, "CORE_UNPACK_KEY");
        return descriptor.value;
      });
      if (names.some(item => env.bindings.has(item)) || (rest && env.bindings.has(rest))) {
        throw new CoreRuntimeError("<unpack> cannot redeclare an existing variable.", node, "CORE_DUPLICATE_VARIABLE");
      }
      names.forEach((item, index) => env.declare(item, extracted[index], constant));
      if (rest) {
        if (Array.isArray(value)) env.declare(rest, value.slice(names.length), constant);
        else {
          const remainder = Object.create(null);
          for (const key of Object.keys(value)) {
            if (keys.includes(key)) continue;
            if (["__proto__", "prototype", "constructor"].includes(key)) throw new CoreRuntimeError("<unpack> rejects unsafe object keys.", node, "CORE_UNSAFE_UNPACK");
            const descriptor = Object.getOwnPropertyDescriptor(value, key);
            if (!descriptor || !Object.hasOwn(descriptor, "value")) throw new CoreRuntimeError("<unpack> rejects accessor properties.", node, "CORE_UNSAFE_UNPACK");
            remainder[key] = descriptor.value;
          }
          env.declare(rest, remainder, constant);
        }
      }
      return extracted;
    }
    if (name === "comprehension" || name === "object-comprehension") {
      const resultName = attr(node, "name"), each = attr(node, "each"), source = this.value(attr(node, "in"), env, node);
      const select = name === "comprehension" ? attr(node, "select") : attr(node, "value");
      const keySource = attr(node, "key"), where = attr(node, "where");
      if (!resultName || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(resultName) || ["__proto__", "prototype", "constructor"].includes(resultName) ||
          !each || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(each) || ["__proto__", "prototype", "constructor"].includes(each) ||
          !Array.isArray(source) || source.length > this.maxSteps || select === undefined ||
          (name === "object-comprehension" && keySource === undefined)) {
        throw new CoreRuntimeError("<" + name + "> requires a safe iterator name, bounded array, and selection expression.", node, "CORE_INVALID_COMPREHENSION");
      }
      const output = name === "comprehension" ? [] : Object.create(null);
      for (let index = 0; index < source.length; index++) {
        const descriptor = Object.getOwnPropertyDescriptor(source, String(index));
        if (!descriptor || !Object.hasOwn(descriptor, "value")) throw new CoreRuntimeError("<" + name + "> rejects sparse arrays and accessors.", node, "CORE_UNSAFE_COMPREHENSION");
        this.tick(node);
        const scope = new Environment(env);
        scope.declare(each, descriptor.value, true);
        if (where !== undefined && !this.value(where, scope, node)) continue;
        if (name === "comprehension") output.push(this.value(select, scope, node));
        else {
          const key = this.value(keySource, scope, node);
          if (typeof key !== "string" || !key || ["__proto__", "prototype", "constructor"].includes(key)) {
            throw new CoreRuntimeError("Object comprehension keys must be safe non-empty strings.", node, "CORE_INVALID_COMPREHENSION_KEY");
          }
          if (Object.hasOwn(output, key)) throw new CoreRuntimeError("Object comprehension produced duplicate key '" + key + "'.", node, "CORE_DUPLICATE_KEY");
          output[key] = this.value(select, scope, node);
        }
      }
      env.declare(resultName, output, true);
      return output;
    }
    if (name === "match") {
      const target = this.value(attr(node, "value"), env, node);
      let selected = null;
      for (const branch of children(node)) {
        if (branch.name !== "case") continue;
        const type = attr(branch, "type"), expected = attr(branch, "value");
        let matches = false;
        if (type !== undefined) {
          try { matches = matchesCoreType(target, parseCoreType(type)); }
          catch (error) { throw new CoreRuntimeError(error.message, branch, "CORE_INVALID_MATCH_TYPE"); }
        } else if (expected !== undefined) matches = target === this.value(expected, env, branch);
        else throw new CoreRuntimeError("<match> cases require either type or value.", branch, "CORE_INVALID_MATCH_CASE");
        if (matches) { selected = branch; break; }
      }
      if (!selected) selected = children(node).find(branch => branch.name === "default") ?? null;
      if (!selected) return undefined;
      const scope = new Environment(env), binding = attr(selected, "as");
      if (binding !== undefined) {
        if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(binding) || ["__proto__", "prototype", "constructor"].includes(binding)) {
          throw new CoreRuntimeError("<case as> requires a safe variable name.", selected, "CORE_INVALID_MATCH_BINDING");
        }
        scope.declare(binding, target, true);
      }
      return this.executeChildren(selected.children, scope);
    }
    if (name === "function" || name === "lambda" || name === "generator") {
      const key = attr(node, "name");
      const paramNodes = children(node).filter(child => child.name === "param");
      const params = paramNodes.map(child => attr(child, "name"));
      if (!key || params.some(param => !param) || new Set(params).size !== params.length)
        throw new CoreRuntimeError("Function name and unique non-empty parameter names are required.", node);
      const paramTypes = paramNodes.map(param => {
        const type = attr(param, "type");
        if (type === undefined) return null;
        try { return parseCoreType(type); }
        catch (error) { throw new CoreRuntimeError(error.message, param, "CORE_INVALID_TYPE"); }
      });
      const returnType = attr(node, "returnType") === undefined ? null : (() => {
        try { return parseCoreType(attr(node, "returnType")); }
        catch (error) { throw new CoreRuntimeError(error.message, node, "CORE_INVALID_TYPE"); }
      })();
      if (name === "generator" && attr(node, "decorator") !== undefined) throw new CoreRuntimeError("Generator functions cannot use decorators.", node, "CORE_INVALID_GENERATOR");
      let callable = { __coreFunction: true, name: key, params, paramTypes, returnType, body: node.children, closure: env, generator: name === "generator" };
      const decoratorName = attr(node, "decorator");
      if (decoratorName !== undefined) {
        const decorator = env.get(decoratorName);
        if (!decorator || decorator.__coreFunction !== true || decorator.params.length !== params.length + 1) {
          throw new CoreRuntimeError("Decorator '" + decoratorName + "' must be a CORE function accepting the original function followed by every target parameter.", node, "CORE_INVALID_DECORATOR");
        }
        callable = { __coreFunction: true, name: key, __coreDecorated: true, params, paramTypes, returnType, original: callable, decorator };
      }
      env.declare(key, callable, true);
      return;
    }
    if (name === "throw") {
      const thrown = this.value(attr(node, "value"), env, node);
      const message = typeof thrown === "string" ? thrown
        : (thrown === null || ["number", "boolean", "undefined"].includes(typeof thrown) ? String(thrown) : "A value was thrown by CORE.");
      const error = new CoreRuntimeError(message, node, attr(node, "code") ?? "CORE_USER_THROW");
      error.name = attr(node, "type") ?? "CoreUserError";
      error.value = thrown;
      throw error;
    }
    if (name === "if") {
      const branchName = this.value(attr(node, "test"), env, node) ? "then" : "else";
      const branch = children(node).find(child => child.name === branchName);
      return branch ? this.executeChildren(branch.children, new Environment(env)) : undefined;
    }
    // Case matching is strict and the default branch runs only when no case matches.
    if (name === "switch") {
      const target = this.value(attr(node, "value"), env, node);
      const branches = children(node);
      let selected = branches.find(child => child.name === "case" &&
        this.value(attr(child, "value"), env, child) === target);
      if (!selected) selected = branches.find(child => child.name === "default");
      return selected ? this.executeChildren(selected.children, new Environment(env)) : undefined;
    }
    if (name === "for") {
      const key = attr(node, "each");
      const list = this.value(attr(node, "in"), env, node);
      if (!key || !Array.isArray(list)) throw new CoreRuntimeError("<for> requires each and an array-valued in attribute.", node);
      let last;
      for (const item of list) {
        this.tick(node);
        const scope = new Environment(env);
        scope.declare(key, item, true);
        last = this.executeLoopChildren(node.children, scope);
        if (last?.__coreReturn === true) return last;
        if (last?.__coreBreak === true) { last = undefined; break; }
        if (last?.__coreContinue === true) { last = undefined; continue; }
      }
      return last;
    }
    if (name === "while") {
      let last;
      while (this.value(attr(node, "test"), env, node)) {
        this.tick(node);
        last = this.executeLoopChildren(node.children, new Environment(env));
        if (last?.__coreReturn === true) return last;
        if (last?.__coreBreak === true) { last = undefined; break; }
        if (last?.__coreContinue === true) { last = undefined; continue; }
      }
      return last;
    }
    if (name === "repeat") {
      const count = this.value(attr(node, "count"), env, node);
      if (!Number.isInteger(count) || count < 0 || count > this.maxSteps)
        throw new CoreRuntimeError("<repeat> count must be a non-negative integer within the execution step limit.", node);
      let last;
      for (let index = 0; index < count; index++) {
        this.tick(node);
        const scope = new Environment(env);
        scope.declare("index", index, true);
        last = this.executeLoopChildren(node.children, scope);
        if (last?.__coreReturn === true) return last;
        if (last?.__coreBreak === true) { last = undefined; break; }
        if (last?.__coreContinue === true) { last = undefined; continue; }
      }
      return last;
    }
    if (name === "break" || name === "continue") {
      if (this.loopDepth === 0) {
        throw new CoreRuntimeError("<" + name + "> can only be used inside a loop.", node, "CORE_LOOP_CONTROL_OUTSIDE_LOOP");
      }
      return name === "break" ? { __coreBreak: true } : { __coreContinue: true };
    }
    if (name === "return") {
      if (this.callDepth === 0) throw new CoreRuntimeError("<return> can only be used inside a function.", node);
      return { __coreReturn: true, value: attr(node, "value") === undefined ? undefined : this.value(attr(node, "value"), env, node) };
    }
    if (name === "call") {
      const fn = env.getQualified(attr(node, "name"));
      const args = children(node).filter(child => child.name === "arg")
        .map(child => this.value(attr(child, "value"), env, child));
      const result = this.invoke(fn, args);
      if (attr(node, "result")) env.declare(attr(node, "result"), result);
      return result;
    }
    if (name === "export") {
      const key = attr(node, "name");
      if (!key || ["__proto__", "prototype", "constructor"].includes(key)) {
        throw new CoreRuntimeError("<export> requires a safe variable name.", node, "CORE_INVALID_EXPORT");
      }
      const value = env.get(key);
      if (this.exportNames.has(key)) {
        throw new CoreRuntimeError("Duplicate export '" + key + "'.", node, "CORE_DUPLICATE_EXPORT");
      }
      this.exportNames.add(key);
      return value;
    }
    if (name === "emit" || name === "print" || name === "println") {
      const result = this.value(attr(node, "value"), env, node);
      this.output.push(result);
      return result;
    }
    // Visual elements remain inert until the DOM renderer is implemented.
    return undefined;
  }
  *executeGeneratorChildren(nodes, env) {
    let last;
    for (const node of nodes) {
      if (node.type !== "Element") continue;
      this.tick(node);
      const name = node.name;
      if (name === "yield") {
        const value = attr(node, "value") === undefined ? undefined : this.value(attr(node, "value"), env, node);
        yield value;
        last = value;
      } else if (name === "return") {
        return { __coreReturn: true, value: attr(node, "value") === undefined ? undefined : this.value(attr(node, "value"), env, node) };
      } else if (name === "if") {
        const branchName = this.value(attr(node, "test"), env, node) ? "then" : "else";
        const branch = children(node).find(child => child.name === branchName);
        if (branch) last = yield* this.executeGeneratorChildren(branch.children, new Environment(env));
      } else if (name === "for") {
        const key = attr(node, "each"), values = this.value(attr(node, "in"), env, node);
        if (!key || !Array.isArray(values)) throw new CoreRuntimeError("<for> in a generator requires each and an array-valued in attribute.", node, "CORE_INVALID_GENERATOR_LOOP");
        for (const value of values) {
          this.tick(node);
          const scope = new Environment(env);
          scope.declare(key, value, true);
          const result = yield* this.executeGeneratorChildren(node.children, scope);
          if (result?.__coreReturn) return result;
          if (result?.__coreBreak) break;
        }
      } else if (name === "while" || name === "repeat") {
        throw new CoreRuntimeError("<" + name + "> is not yet supported inside generator bodies; use <for>.", node, "CORE_GENERATOR_UNSUPPORTED_CONTROL");
      } else if (name === "break" || name === "continue") {
        return name === "break" ? { __coreBreak: true } : { __coreContinue: true };
      } else if (name === "emit" || name === "print" || name === "println") {
        last = this.value(attr(node, "value"), env, node);
        this.output.push(last);
      } else if (name === "let" || name === "var" || name === "const" || name === "set" ||
                 name === "update" || name === "increment" || name === "decrement" ||
                 name === "array" || name === "object" || name === "call") {
        last = this.execute(node, env);
      } else {
        throw new CoreRuntimeError("Tag <" + name + "> is not supported inside a generator body.", node, "CORE_GENERATOR_UNSUPPORTED_TAG");
      }
    }
    return last;
  }
  invoke(fn, args) {
    if (!fn || fn.__coreFunction !== true) throw new CoreRuntimeError("Attempted to call a value that is not a CORE function.");
    if (args.length !== fn.params.length)
      throw new CoreRuntimeError("Function expected " + fn.params.length + " arguments but received " + args.length + ".");
    if (this.callDepth >= this.maxCallDepth) {
      throw new CoreRuntimeError("Maximum function call depth exceeded.", null, "CORE_CALL_DEPTH_LIMIT");
    }
    if (fn.__coreDecorated === true) return this.invoke(fn.decorator, [fn.original, ...args]);
    if (fn.generator === true) {
      const scope = new Environment(fn.closure);
      fn.params.forEach((key, index) => scope.declare(key, args[index], true, fn.paramTypes?.[index] ?? null));
      const runtime = this;
      const iterator = this.executeGeneratorChildren(fn.body, scope);
      let finished = false;
      return {
        __coreIterator: true,
        next() {
          if (finished) return { done: true, value: undefined };
          if (runtime.callDepth >= runtime.maxCallDepth) throw new CoreRuntimeError("Maximum function call depth exceeded.", null, "CORE_CALL_DEPTH_LIMIT");
          runtime.callDepth++;
          runtime.callStack.push(fn.name ?? "<generator>");
          try {
            const step = iterator.next();
            if (step.done) {
              finished = true;
              const result = step.value?.__coreReturn ? step.value.value : undefined;
              if (fn.returnType) assertCoreType(result, fn.returnType, "Generator return value");
              return { done: true, value: result };
            }
            return step;
          } catch (error) {
            finished = true;
            if (error && typeof error === "object" && !Object.hasOwn(error, "coreTrace")) {
              const trace = [...runtime.callStack];
              Object.defineProperty(error, "coreTrace", { value: trace, enumerable: true });
              Object.defineProperty(error, "coreStack", { value: trace.slice().reverse().map(name => "  at " + name + " (CORE)").join("\\n"), enumerable: true });
            }
            throw error;
          } finally {
            runtime.callStack.pop();
            runtime.callDepth--;
          }
        }
      };
    }
    const scope = new Environment(fn.closure);
    fn.params.forEach((key, index) => scope.declare(key, args[index], true, fn.paramTypes?.[index] ?? null));
    this.callDepth++;
    const previousLoopDepth = this.loopDepth;
    this.loopDepth = 0;
    const frame = fn.name ?? "<anonymous>";
    this.callStack.push(frame);
    try {
      const result = this.executeChildren(fn.body, scope);
      const value = result?.__coreReturn === true ? result.value : undefined;
      if (fn.returnType) {
        try { assertCoreType(value, fn.returnType, "Return value of function"); }
        catch (error) { throw new CoreRuntimeError(error.message, null, "CORE_TYPE_MISMATCH"); }
      }
      return value;
    } catch (error) {
      if (error && (typeof error === "object" || typeof error === "function") && !Object.hasOwn(error, "coreTrace")) {
        const trace = [...this.callStack];
        try {
          Object.defineProperty(error, "coreTrace", { value: trace, enumerable: true, configurable: true });
          Object.defineProperty(error, "coreStack", { value: trace.slice().reverse().map(name => "  at " + name + " (CORE)").join("\n"), enumerable: true, configurable: true });
        } catch { /* Preserve the original thrown value if it is immutable. */ }
      }
      throw error;
    } finally {
      this.callStack.pop();
      this.loopDepth = previousLoopDepth;
      this.callDepth--;
    }
  }
}

export function run(source, options = {}) {
  return new CoreRuntime(options).evaluate(source, options.variables ?? {});
}


/**
 * Resolve and execute a CORE module graph.
 *
 * resolveModule(specifier, importerId) must return source text or
 * { id: canonicalModuleId, source: sourceText }.
 */
export async function runModules(entrySource, options = {}) {
  if (typeof entrySource !== "string") {
    throw new CoreRuntimeError("Entry module source must be a string.", null, "CORE_INVALID_MODULE_SOURCE");
  }
  if (typeof options.resolveModule !== "function") {
    throw new CoreRuntimeError("runModules requires a resolveModule callback.", null, "CORE_MODULE_RESOLVER_REQUIRED");
  }
  const entryId = options.entryId ?? "<entry>";
  if (typeof entryId !== "string" || !entryId) {
    throw new CoreRuntimeError("entryId must be a non-empty string.", null, "CORE_INVALID_MODULE_ID");
  }
  const cache = new Map();
  const active = [];

  const executeModule = async (source, id) => {
    if (active.includes(id)) {
      const cycle = [...active.slice(active.indexOf(id)), id].join(" -> ");
      throw new CoreRuntimeError("Circular module dependency: " + cycle, null, "CORE_MODULE_CYCLE");
    }
    if (cache.has(id)) return cache.get(id);

    const ast = parse(source);
    const validation = validate(ast);
    if (!validation.valid) {
      throw new CoreRuntimeError(validation.errors.map(error => error.message).join(" "), null, "CORE_INVALID_MODULE");
    }
    const root = ast.children.find(node => node.type === "Element" && node.name === "core");
    if (!root) throw new CoreRuntimeError("A <core> root element is required.", null, "CORE_INVALID_MODULE");

    const imports = root.children.filter(node => node.type === "Element" && node.name === "import");
    const directImportSet = new Set(imports);
    const directExportSet = new Set(root.children.filter(node => node.type === "Element" && node.name === "export"));
    const inspect = nodes => {
      for (const node of nodes) {
        if (node.type !== "Element") continue;
        if ((node.name === "import" && !directImportSet.has(node)) ||
            (node.name === "export" && !directExportSet.has(node))) {
          throw new CoreRuntimeError("<import> and <export> are only allowed directly inside <core>.", node, "CORE_MODULE_TAG_POSITION");
        }
        inspect(node.children);
      }
    };
    inspect(root.children);

    active.push(id);
    try {
      const variables = Object.create(null);
      for (const [key, value] of readDataEntries(options.variables ?? {}, "Initial module variables")) {
        variables[key] = value;
      }
      const aliases = new Set();
      for (const importNode of imports) {
        const specifier = attr(importNode, "src");
        const alias = attr(importNode, "as");
        if (!specifier || !alias || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(alias) ||
            ["__proto__", "prototype", "constructor"].includes(alias)) {
          throw new CoreRuntimeError("<import> requires a src and a safe as alias.", importNode, "CORE_INVALID_IMPORT");
        }
        if (aliases.has(alias) || Object.hasOwn(variables, alias)) {
          throw new CoreRuntimeError("Duplicate module import alias '" + alias + "'.", importNode, "CORE_DUPLICATE_IMPORT");
        }
        aliases.add(alias);
        let resolved;
        try {
          resolved = await options.resolveModule(specifier, id);
        } catch (error) {
          throw new CoreRuntimeError("Could not resolve module '" + specifier + "': " + error.message, importNode, "CORE_MODULE_RESOLUTION_FAILED");
        }
        const moduleId = typeof resolved === "string" ? specifier : resolved?.id;
        const moduleSource = typeof resolved === "string" ? resolved : resolved?.source;
        if (typeof moduleId !== "string" || !moduleId || typeof moduleSource !== "string") {
          throw new CoreRuntimeError("Module resolver must return source text or { id, source }.", importNode, "CORE_INVALID_MODULE_RESOLUTION");
        }
        const moduleResult = await executeModule(moduleSource, moduleId);
        variables[alias] = moduleResult.exports;
      }

      const runtimeOptions = { ...options };
      delete runtimeOptions.resolveModule;
      delete runtimeOptions.entryId;
      delete runtimeOptions.variables;
      const result = new CoreRuntime({ ...runtimeOptions }).evaluate(source, variables);
      cache.set(id, result);
      return result;
    } finally {
      active.pop();
    }
  };

  const result = await executeModule(entrySource, entryId);
  return { ...result, modules: [...cache.keys()] };
}
