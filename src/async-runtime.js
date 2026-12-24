import { parse } from "./parser.js";
import { validate } from "./validator.js";
import { parseTemplate, evaluateTemplateAsync } from "./template.js";
import { CoreRuntime, CoreRuntimeError } from "./runtime.js";
import { parseCoreType, assertCoreType, matchesCoreType } from "./types.js";

const kids = node => node.children.filter(child => child.type === "Element");
const attr = (node, key) => Object.hasOwn(node.attributes, key) ? node.attributes[key] : undefined;
const forbidden = ["__proto__", "prototype", "constructor"];

class AsyncEnvironment {
  constructor(parent = null) { this.parent = parent; this.bindings = new Map(); }
  declare(name, value, constant = false, type = null, node = null) {
    if (!name || this.bindings.has(name)) throw new CoreRuntimeError("Duplicate or empty declaration '" + name + "'.", node);
    const parsed = type === null ? null : (Array.isArray(type) ? type : parseCoreType(type));
    if (parsed) assertCoreType(value, parsed, "Variable '" + name + "'");
    this.bindings.set(name, { value, constant, type: parsed });
  }
  resolve(name) {
    if (this.bindings.has(name)) return this;
    if (this.parent) return this.parent.resolve(name);
    throw new ReferenceError("Unknown CORE variable '" + name + "'.");
  }
  get(name) { return this.resolve(name).bindings.get(name).value; }
  set(name, value) {
    const binding = this.resolve(name).bindings.get(name);
    if (binding.constant) throw new CoreRuntimeError("Cannot assign to constant '" + name + "'.");
    if (binding.type) assertCoreType(value, binding.type, "Variable '" + name + "'");
    binding.value = value;
  }
  unset(name) {
    const scope = this.resolve(name), binding = scope.bindings.get(name);
    if (binding.constant) throw new CoreRuntimeError("Cannot unset constant '" + name + "'.", null, "CORE_CONSTANT_UNSET");
    scope.bindings.delete(name);
    return binding.value;
  }
  getQualified(name) {
    const parts = name.split(".");
    if (parts.some(part => !/^[A-Za-z_][A-Za-z0-9_-]*$/.test(part) || forbidden.includes(part))) throw new CoreRuntimeError("Invalid qualified name '" + name + "'.", null, "CORE_INVALID_QUALIFIED_NAME");
    let value = this.get(parts.shift());
    for (const part of parts) {
      if (value === null || typeof value !== "object" || !Object.hasOwn(value, part)) throw new ReferenceError("Unknown CORE namespace member '" + name + "'.");
      const descriptor = Object.getOwnPropertyDescriptor(value, part);
      if (!descriptor || !Object.hasOwn(descriptor, "value")) throw new CoreRuntimeError("Namespace accessors are not supported.", null, "CORE_UNSAFE_NAMESPACE");
      value = descriptor.value;
    }
    return value;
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

export class AsyncCoreRuntime extends CoreRuntime {
  constructor(options = {}) {
    super(options);
    this.asyncOptions = options;
  }
  async evaluateAsync(sourceOrAst, initialVariables = {}) {
    const ast = typeof sourceOrAst === "string" ? parse(sourceOrAst) : sourceOrAst;
    const validation = validate(ast);
    if (!validation.valid) throw new CoreRuntimeError(validation.errors.map(error => error.message).join(" "));
    const root = ast.children.find(node => node.type === "Element" && node.name === "core");
    if (!root) throw new CoreRuntimeError("A <core> root element is required.");
    if (initialVariables == null || typeof initialVariables !== "object" || Array.isArray(initialVariables)) throw new CoreRuntimeError("Initial variables must be an object.", null, "CORE_INVALID_OPTIONS");
    const env = new AsyncEnvironment();
    for (const key of Object.keys(initialVariables)) {
      const descriptor = Object.getOwnPropertyDescriptor(initialVariables, key);
      if (!descriptor || !Object.hasOwn(descriptor, "value")) throw new CoreRuntimeError("Initial variables cannot contain accessor properties.", null, "CORE_UNSAFE_HOST_VALUE");
      env.declare(key, descriptor.value);
    }
    this.steps = 0; this.output = []; this.callDepth = 0; this.callStack = []; this.loopDepth = 0; this.exportNames = new Set();
    await this.executeChildrenAsync(root.children, env);
    const exports = Object.create(null);
    for (const name of this.exportNames) exports[name] = env.get(name);
    return { variables: env.values(), output: [...this.output], exports, foreignBlocks: this.collectForeignBlocks(root), steps: this.steps };
  }
  contextAsync(env) {
    const context = super.context({ values: () => env.values(), bindings: new Map(), parent: null });
    const callback = (fn, min, max, label) => {
      if (!fn || fn.__coreFunction !== true || !Array.isArray(fn.params) || fn.params.length < min || fn.params.length > max) {
        throw new CoreRuntimeError(label + " expects a CORE function with " + min + " to " + max + " parameters.", null, "CORE_INVALID_CALLBACK");
      }
      return fn;
    };
    const sequence = (values, label) => {
      if (!Array.isArray(values) || values.length > this.maxSteps) throw new CoreRuntimeError(label + " expects an array within the execution limit.", null, "CORE_INVALID_SEQUENCE");
      for (let i = 0; i < values.length; i++) if (!Object.hasOwn(values, i)) throw new CoreRuntimeError(label + " rejects sparse arrays.", null, "CORE_INVALID_SEQUENCE");
      return values;
    };
    context.functions.functionalMap = async (values, fn) => {
      const items = sequence(values, "functionalMap"), cb = callback(fn, 1, 3, "functionalMap"), out = [];
      for (let i = 0; i < items.length; i++) { this.tick(); out.push(await this.invokeAsync(cb, [items[i], i, items].slice(0, cb.params.length))); }
      return out;
    };
    context.functions.functionalFilter = async (values, fn) => {
      const items = sequence(values, "functionalFilter"), cb = callback(fn, 1, 3, "functionalFilter"), out = [];
      for (let i = 0; i < items.length; i++) { this.tick(); if (await this.invokeAsync(cb, [items[i], i, items].slice(0, cb.params.length))) out.push(items[i]); }
      return out;
    };
    context.functions.functionalReduce = async (...args) => {
      const [values, fn, initial] = args, items = sequence(values, "functionalReduce"), cb = callback(fn, 2, 4, "functionalReduce");
      let index = 0, accumulator;
      if (args.length >= 3) accumulator = initial;
      else { if (!items.length) throw new CoreRuntimeError("functionalReduce requires an initial value for an empty array.", null, "CORE_REDUCE_EMPTY"); accumulator = items[0]; index = 1; }
      for (; index < items.length; index++) { this.tick(); accumulator = await this.invokeAsync(cb, [accumulator, items[index], index, items].slice(0, cb.params.length)); }
      return accumulator;
    };
    context.functions.functionalFind = async (values, fn) => {
      const items = sequence(values, "functionalFind"), cb = callback(fn, 1, 3, "functionalFind");
      for (let i = 0; i < items.length; i++) { this.tick(); if (await this.invokeAsync(cb, [items[i], i, items].slice(0, cb.params.length))) return items[i]; }
      return null;
    };
    context.functions.functionalEvery = async (values, fn) => {
      const items = sequence(values, "functionalEvery"), cb = callback(fn, 1, 3, "functionalEvery");
      for (let i = 0; i < items.length; i++) { this.tick(); if (!await this.invokeAsync(cb, [items[i], i, items].slice(0, cb.params.length))) return false; }
      return true;
    };
    context.functions.functionalSome = async (values, fn) => {
      const items = sequence(values, "functionalSome"), cb = callback(fn, 1, 3, "functionalSome");
      for (let i = 0; i < items.length; i++) { this.tick(); if (await this.invokeAsync(cb, [items[i], i, items].slice(0, cb.params.length))) return true; }
      return false;
    };
    context.functions.functionalFlatMap = async (values, fn) => {
      const items = sequence(values, "functionalFlatMap"), cb = callback(fn, 1, 3, "functionalFlatMap"), out = [];
      for (let i = 0; i < items.length; i++) {
        this.tick();
        const value = await this.invokeAsync(cb, [items[i], i, items].slice(0, cb.params.length));
        if (Array.isArray(value)) out.push(...value); else out.push(value);
        if (out.length > this.maxSteps) throw new CoreRuntimeError("functionalFlatMap output limit exceeded.", null, "CORE_SEQUENCE_LIMIT");
      }
      return out;
    };
    // Replace namespace and CORE function wrappers with their asynchronous equivalents.
    const visit = (value, prefix, depth = 0) => {
      if (depth > 32 || !value || typeof value !== "object") return;
      const marker = Object.getOwnPropertyDescriptor(value, "__coreNamespace");
      if (!marker || !Object.hasOwn(marker, "value") || marker.value !== true) return;
      for (const key of Object.keys(value)) {
        if (forbidden.includes(key)) continue;
        const d = Object.getOwnPropertyDescriptor(value, key);
        if (!d || !Object.hasOwn(d, "value")) continue;
        const member = d.value;
        const fm = member && typeof member === "object" ? Object.getOwnPropertyDescriptor(member, "__coreFunction") : null;
        if (fm && Object.hasOwn(fm, "value") && fm.value === true) context.functions[prefix + "." + key] = (...args) => this.invokeAsync(member, args);
        else visit(member, prefix + "." + key, depth + 1);
      }
    };
    const asyncIterator = (value, label) => {
      if (!value || value.__coreAsyncIterator !== true || typeof value.next !== "function") {
        throw new CoreRuntimeError(label + " expects a CORE async iterator.", null, "CORE_INVALID_ASYNC_ITERATOR");
      }
      return value;
    };
    const asyncStep = async (iterator, label) => {
      const step = await asyncIterator(iterator, label).next();
      if (!step || typeof step !== "object" || typeof step.done !== "boolean" ||
          (step.done === false && !Object.hasOwn(step, "value"))) {
        throw new CoreRuntimeError(label + " received an invalid iterator result.", null, "CORE_INVALID_ITERATOR_RESULT");
      }
      return step;
    };
    context.functions.asyncIterCreate = values => {
      if (!Array.isArray(values) || values.length > this.maxSteps) throw new CoreRuntimeError("asyncIterCreate expects a bounded array.", null, "CORE_INVALID_SEQUENCE");
      for (let i = 0; i < values.length; i++) if (!Object.hasOwn(values, i)) throw new CoreRuntimeError("asyncIterCreate rejects sparse arrays.", null, "CORE_INVALID_SEQUENCE");
      let index = 0;
      return { __coreAsyncIterator: true, async next() { return index >= values.length ? { done: true } : { done: false, value: values[index++] }; } };
    };
    context.functions.asyncIterFrom = iterator => {
      if (!iterator || typeof iterator.next !== "function") throw new CoreRuntimeError("asyncIterFrom expects an iterator.", null, "CORE_INVALID_ASYNC_ITERATOR");
      let finished = false;
      return { __coreAsyncIterator: true, async next() {
        if (finished) return { done: true };
        const step = await iterator.next();
        if (!step || typeof step.done !== "boolean") throw new CoreRuntimeError("asyncIterFrom received an invalid iterator result.", null, "CORE_INVALID_ITERATOR_RESULT");
        if (step.done) finished = true;
        return step;
      } };
    };
    context.functions.asyncIterNext = iterator => asyncStep(iterator, "asyncIterNext");
    context.functions.asyncIterMap = (iterator, fn) => {
      asyncIterator(iterator, "asyncIterMap");
      callback(fn, 1, 3, "asyncIterMap");
      let index = 0;
      return { __coreAsyncIterator: true, async next() {
        const step = await asyncStep(iterator, "asyncIterMap");
        if (step.done) return step;
        const current = index++;
        return { done: false, value: await thisRuntime.invokeAsync(fn, [step.value, current].slice(0, fn.params.length)) };
      } };
    };
    const thisRuntime = this;
    context.functions.asyncIterFilter = (iterator, fn) => {
      asyncIterator(iterator, "asyncIterFilter");
      callback(fn, 1, 2, "asyncIterFilter");
      let index = 0, ended = false;
      return { __coreAsyncIterator: true, async next() {
        if (ended) return { done: true };
        while (true) {
          const step = await asyncStep(iterator, "asyncIterFilter");
          if (step.done) { ended = true; return step; }
          const current = index++;
          if (await thisRuntime.invokeAsync(fn, [step.value, current].slice(0, fn.params.length))) return step;
        }
      } };
    };
    context.functions.asyncIterTake = (iterator, count) => {
      asyncIterator(iterator, "asyncIterTake");
      if (!Number.isSafeInteger(count) || count < 0 || count > 100000) throw new CoreRuntimeError("asyncIterTake count must be an integer from 0 to 100000.", null, "CORE_INVALID_RANGE");
      let remaining = count;
      return { __coreAsyncIterator: true, async next() {
        if (remaining <= 0) return { done: true };
        remaining--;
        return asyncStep(iterator, "asyncIterTake");
      } };
    };
    context.functions.asyncIterCollect = async (iterator, limit = 10000) => {
      asyncIterator(iterator, "asyncIterCollect");
      if (!Number.isSafeInteger(limit) || limit < 0 || limit > 100000) throw new CoreRuntimeError("asyncIterCollect limit must be an integer from 0 to 100000.", null, "CORE_INVALID_RANGE");
      const values = [];
      while (values.length < limit) {
        this.tick();
        const step = await asyncStep(iterator, "asyncIterCollect");
        if (step.done) return values;
        values.push(step.value);
      }
      const extra = await asyncStep(iterator, "asyncIterCollect");
      if (!extra.done) throw new CoreRuntimeError("asyncIterCollect limit exceeded.", null, "CORE_ITERATOR_LIMIT");
      return values;
    };
    context.functions.asyncTaskGroup = async tasks => {
      if (!Array.isArray(tasks) || tasks.length > this.maxSteps) throw new CoreRuntimeError("asyncTaskGroup expects a bounded array of CORE functions.", null, "CORE_INVALID_TASK_GROUP");
      for (let i = 0; i < tasks.length; i++) {
        if (!Object.hasOwn(tasks, i) || !tasks[i] || tasks[i].__coreFunction !== true || tasks[i].params.length !== 1) {
          throw new CoreRuntimeError("Every asyncTaskGroup task must be a CORE function accepting one cancellation signal.", null, "CORE_INVALID_TASK_GROUP");
        }
      }
      const controller = new AbortController();
      const pending = tasks.map(task => Promise.resolve().then(() => thisRuntime.invokeAsync(task, [controller.signal])));
      try { return await Promise.all(pending); }
      catch (error) {
        controller.abort(error);
        await Promise.allSettled(pending);
        throw error;
      }
    };
    for (let scope = env; scope; scope = scope.parent) {
      for (const [key, binding] of scope.bindings) {
        const value = binding.value;
        if (!Object.hasOwn(context.functions, key) && typeof value === "function") context.functions[key] = value;
        const fm = value && typeof value === "object" ? Object.getOwnPropertyDescriptor(value, "__coreFunction") : null;
        if (fm && Object.hasOwn(fm, "value") && fm.value === true) context.functions[key] = (...args) => this.invokeAsync(value, args);
        visit(value, key);
      }
    }
    context.variables = env.values();
    return context;
  }
  async valueAsync(source, env, node) {
    if (source === undefined) throw new CoreRuntimeError("Missing required value attribute.", node);
    try { return await evaluateTemplateAsync(parseTemplate(source), this.contextAsync(env)); }
    catch (error) {
      if (error instanceof CoreRuntimeError) throw error;
      throw new CoreRuntimeError(error.message, node, error.code ?? "CORE_ASYNC_EVALUATION_ERROR");
    }
  }
  child(env) { return new AsyncEnvironment(env); }
  async executeChildrenAsync(nodes, env) {
    let last;
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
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
        const catchIndex = nextElementIndex(i + 1);
        const catcher = catchIndex >= 0 && nodes[catchIndex].name === "catch" ? nodes[catchIndex] : null;
        const finallyIndex = nextElementIndex(catcher ? catchIndex + 1 : i + 1);
        const finalizer = finallyIndex >= 0 && nodes[finallyIndex].name === "finally" ? nodes[finallyIndex] : null;
        last = await this.executeTryAsync(node, env, catcher, finalizer);
        if (catcher) i = catchIndex;
        if (finalizer) i = finallyIndex;
      } else last = await this.executeAsync(node, env);
      if (last?.__coreReturn || last?.__coreBreak || last?.__coreContinue) return last;
    }
    return last;
  }
  async executeTryAsync(node, env, catcher, finalizer = null) {
    let result, failure, hasFailure = false;
    try {
      result = await this.executeChildrenAsync(node.children, this.child(env));
    } catch (error) {
      if (!catcher) {
        failure = error;
        hasFailure = true;
      } else {
        try {
          const name = attr(catcher, "name") ?? "error";
          if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name) || forbidden.includes(name)) {
            throw new CoreRuntimeError("<catch> requires a safe variable name.", catcher, "CORE_INVALID_CATCH");
          }
          const details = Object.create(null);
          details.message = error?.code === "CORE_USER_THROW" && typeof error.value === "string"
            ? error.value : (error?.message ?? "A value was thrown.");
          details.code = error?.code ?? "CORE_HOST_ERROR";
          details.value = error?.value;
          const scope = this.child(env);
          scope.declare(name, details, true);
          result = await this.executeChildrenAsync(catcher.children, scope);
        } catch (catchError) {
          failure = catchError;
          hasFailure = true;
        }
      }
    }
    if (finalizer) {
      try {
        const finalResult = await this.executeChildrenAsync(finalizer.children, this.child(env));
        if (finalResult?.__coreReturn || finalResult?.__coreBreak || finalResult?.__coreContinue) result = finalResult;
      } catch (finalError) {
        failure = finalError;
        hasFailure = true;
      }
    }
    if (hasFailure) throw failure;
    return result;
  }
  async executeAsync(node, env) {
    this.tick(node);
    const name = node.name;
    if (name === "namespace") {
      const key = attr(node, "name");
      if (!key || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(key) || forbidden.includes(key)) throw new CoreRuntimeError("<namespace> requires a safe name.", node, "CORE_INVALID_NAMESPACE");
      const scope = this.child(env); await this.executeChildrenAsync(node.children, scope);
      const namespace = scope.ownValues(); Object.defineProperty(namespace, "__coreNamespace", { value: true });
      env.declare(key, namespace, true); return namespace;
    }
    if (name === "io") {
      const capability = attr(node, "capability"), operation = attr(node, "action");
      if (!capability || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(capability) || forbidden.includes(capability)) throw new CoreRuntimeError("<io> requires a safe capability name.", node, "CORE_INVALID_CAPABILITY");
      if (!["read", "write", "delete", "list", "stat", "mkdir"].includes(operation)) throw new CoreRuntimeError("<io> action must be read, write, or delete.", node, "CORE_INVALID_IO_ACTION");
      const handler = this.capabilities[capability]?.[operation];
      if (typeof handler !== "function") throw new CoreRuntimeError("Capability '" + capability + "' does not grant '" + operation + "'.", node, "CORE_CAPABILITY_DENIED");
      const key = await this.valueAsync(attr(node, "key"), env, node);
      if (typeof key !== "string" || !key || key.length > 1024) throw new CoreRuntimeError("<io> key must be a non-empty string of at most 1024 characters.", node, "CORE_INVALID_IO_KEY");
      if (capability === "filesystem" && (key.includes("\\0") || key.startsWith("/") || key.includes("\\\\") || key.split("/").includes(".."))) throw new CoreRuntimeError("Filesystem paths must be relative and cannot escape the granted root.", node, "CORE_UNSAFE_IO_PATH");
      try {
        let result;
        if (operation === "write") {
          if (attr(node, "value") === undefined) throw new CoreRuntimeError("<io action=\"write\"> requires value.", node, "CORE_INVALID_IO");
          result = await handler(key, await this.valueAsync(attr(node, "value"), env, node));
        } else result = await handler(key);
        if (attr(node, "result")) env.declare(attr(node, "result"), result);
        return result;
      } catch (error) {
        if (error instanceof CoreRuntimeError) throw error;
        throw new CoreRuntimeError("Host capability '" + capability + "' failed: " + (error?.message ?? "unknown error"), node, "CORE_CAPABILITY_ERROR");
      }
    }
    if (name === "await") {
      const result = await this.valueAsync(attr(node, "value"), env, node);
      if (attr(node, "result")) env.declare(attr(node, "result"), result);
      return result;
    }
    if (name === "let" || name === "var" || name === "const") {
      const key = attr(node, "name"), initializer = attr(node, "value");
      if (name === "const" && initializer === undefined) throw new CoreRuntimeError("<const> requires an initial value.", node, "CORE_CONST_REQUIRES_VALUE");
      const value = initializer === undefined ? undefined : await this.valueAsync(initializer, env, node);
      env.declare(key, value, name === "const", attr(node, "type") ?? null, node); return value;
    }
    if (name === "set") { const value = await this.valueAsync(attr(node, "value"), env, node); env.set(attr(node, "name"), value); return value; }
    if (name === "unset") {
      const key = attr(node, "name");
      if (!key) throw new CoreRuntimeError("<unset> requires a variable name.", node, "CORE_INVALID_VARIABLE");
      return env.unset(key);
    }
    if (name === "update" || name === "increment" || name === "decrement") {
      const key = attr(node, "name");
      if (!key) throw new CoreRuntimeError("<" + name + "> requires a variable name.", node, "CORE_INVALID_VARIABLE");
      const current = env.get(key);
      const operand = attr(node, "value") !== undefined ? await this.valueAsync(attr(node, "value"), env, node) : (attr(node, "by") !== undefined ? await this.valueAsync(attr(node, "by"), env, node) : 1);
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
      const values = [];
      for (const item of kids(node).filter(child => child.name === "item")) values.push(await this.valueAsync(attr(item, "value"), env, item));
      env.declare(attr(node, "name"), values); return values;
    }
    if (name === "object") {
      const value = Object.create(null);
      for (const prop of kids(node).filter(child => child.name === "property")) {
        const key = attr(prop, "name");
        if (!key || forbidden.includes(key) || Object.hasOwn(value, key)) throw new CoreRuntimeError("Invalid, forbidden, or duplicate object property name.", prop);
        value[key] = await this.valueAsync(attr(prop, "value"), env, prop);
      }
      env.declare(attr(node, "name"), value); return value;
    }
    if (name === "using") {
      const objectName = attr(node, "object"), alias = attr(node, "as") ?? "resource", manager = env.get(objectName);
      if (!manager || typeof manager !== "object" || !Object.hasOwn(manager, "__coreNamespace") ||
          !/^[A-Za-z_][A-Za-z0-9_]*$/.test(alias) || forbidden.includes(alias)) {
        throw new CoreRuntimeError("<using> requires a CORE instance and a safe as binding.", node, "CORE_INVALID_CONTEXT_MANAGER");
      }
      const enter = Object.getOwnPropertyDescriptor(manager, "enter")?.value;
      const exit = Object.getOwnPropertyDescriptor(manager, "exit")?.value;
      if (!enter || enter.__coreFunction !== true || enter.params.length !== 0 ||
          !exit || exit.__coreFunction !== true || exit.params.length !== 1) {
        throw new CoreRuntimeError("A context manager must define enter() and exit(error) methods.", node, "CORE_INVALID_CONTEXT_MANAGER");
      }
      const resource = await this.invokeAsync(enter, []);
      const scope = this.child(env);
      scope.declare(alias, resource);
      let result;
      try {
        result = await this.executeChildrenAsync(node.children, scope);
      } catch (error) {
        if (await this.invokeAsync(exit, [error])) return undefined;
        throw error;
      }
      await this.invokeAsync(exit, [null]);
      return result;
    }
    if (name === "class") {
      const key = attr(node, "name"), baseName = attr(node, "extends");
      if (!key || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(key) || forbidden.includes(key)) throw new CoreRuntimeError("<class> requires a safe name.", node, "CORE_INVALID_CLASS");
      const base = baseName ? env.get(baseName) : null;
      if (baseName && (!base || base.__coreClass !== true)) throw new CoreRuntimeError("Base class '" + baseName + "' is not a CORE class.", node, "CORE_INVALID_BASE_CLASS");
      const fields = kids(node).filter(child => child.name === "field" && attr(child, "static") !== "true"), staticFields = kids(node).filter(child => child.name === "field" && attr(child, "static") === "true"), methods = kids(node).filter(child => child.name === "method" && attr(child, "static") !== "true"), staticMethods = kids(node).filter(child => child.name === "method" && attr(child, "static") === "true"), constructors = kids(node).filter(child => child.name === "constructor");
      const fieldNames = fields.map(field => attr(field, "name")), methodNames = methods.map(method => attr(method, "name"));
      if (fieldNames.some(n => !n || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(n) || [...forbidden, "__coreNamespace", "__coreConstructor"].includes(n)) || new Set(fieldNames).size !== fieldNames.length) throw new CoreRuntimeError("Class fields require unique safe names.", node, "CORE_INVALID_CLASS_FIELD");
      if (methodNames.some(n => !n || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(n) || [...forbidden, "__coreNamespace", "__coreConstructor"].includes(n)) || new Set(methodNames).size !== methodNames.length) throw new CoreRuntimeError("Class methods require unique safe names.", node, "CORE_INVALID_CLASS_METHOD");
      if (fieldNames.some(name => methodNames.includes(name))) throw new CoreRuntimeError("A class field and method cannot share the same name.", node, "CORE_CLASS_MEMBER_COLLISION");
      if (constructors.length > 1) throw new CoreRuntimeError("A class can declare only one constructor.", node, "CORE_DUPLICATE_CONSTRUCTOR");
      const classValue = { __coreClass: true, name: key, base, fields, methods, constructor: constructors[0] ?? null, closure: env };
      Object.defineProperty(classValue, "__coreNamespace", { value: true, enumerable: false });
      for (const field of staticFields) {
        const fieldName = attr(field, "name");
        if (!fieldName || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(fieldName) || forbidden.includes(fieldName) ||
            Object.hasOwn(classValue, fieldName)) throw new CoreRuntimeError("Static fields require unique safe names and cannot collide with class metadata.", field, "CORE_INVALID_STATIC_FIELD");
        classValue[fieldName] = await this.valueAsync(attr(field, "value"), env, field);
      }
      for (const method of staticMethods) {
        const methodName = attr(method, "name"), params = kids(method).filter(child => child.name === "param"), names = params.map(param => attr(param, "name"));
        if (!methodName || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(methodName) || forbidden.includes(methodName) ||
            names.some(name => !name || ["self", ...forbidden].includes(name)) || new Set(names).size !== names.length ||
            Object.hasOwn(classValue, methodName)) throw new CoreRuntimeError("Static methods require unique safe names and cannot collide with class metadata or static fields.", method, "CORE_INVALID_STATIC_METHOD");
        classValue[methodName] = { __coreFunction: true, params: names, paramTypes: params.map(param => attr(param, "type") === undefined ? null : parseCoreType(attr(param, "type"))),
          returnType: attr(method, "returnType") === undefined ? null : parseCoreType(attr(method, "returnType")), body: method.children, closure: new AsyncEnvironment(env), async: true };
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
        for (const field of current.fields) instance[attr(field, "name")] = await this.valueAsync(attr(field, "value"), current.closure, field);
        for (const method of current.methods) {
          const methodName = attr(method, "name"), params = kids(method).filter(child => child.name === "param"), names = params.map(param => attr(param, "name"));
          if (names.some(n => !n || ["self", ...forbidden].includes(n)) || new Set(names).size !== names.length) throw new CoreRuntimeError("Method parameters must be unique safe names and cannot use self.", method, "CORE_INVALID_METHOD_PARAMETER");
          const closure = new AsyncEnvironment(current.closure); closure.declare("self", instance, true);
          instance[methodName] = { __coreFunction: true, params: names, paramTypes: params.map(param => attr(param, "type") === undefined ? null : parseCoreType(attr(param, "type"))), returnType: attr(method, "returnType") === undefined ? null : parseCoreType(attr(method, "returnType")), body: method.children, closure, async: true };
        }
        if (current.constructor) {
          const ctor = current.constructor, params = kids(ctor).filter(child => child.name === "param"), names = params.map(param => attr(param, "name"));
          if (names.some(n => !n || ["self", ...forbidden].includes(n)) || new Set(names).size !== names.length) throw new CoreRuntimeError("Constructor parameters must be unique safe names and cannot use self.", ctor, "CORE_INVALID_CONSTRUCTOR_PARAMETER");
          const closure = new AsyncEnvironment(current.closure); closure.declare("self", instance, true);
          Object.defineProperty(instance, "__coreConstructor", { value: { __coreFunction: true, params: names, paramTypes: params.map(param => attr(param, "type") === undefined ? null : parseCoreType(attr(param, "type"))), body: ctor.children, closure, async: true }, configurable: true });
        }
      }
      Object.defineProperty(instance, "__coreNamespace", { value: true, enumerable: false });
      const args = []; for (const arg of kids(node).filter(child => child.name === "arg")) args.push(await this.valueAsync(attr(arg, "value"), env, arg));
      const constructor = Object.getOwnPropertyDescriptor(instance, "__coreConstructor")?.value;
      if (constructor) await this.invokeAsync(constructor, args);
      else if (args.length) throw new CoreRuntimeError("This class has no constructor accepting arguments.", node, "CORE_CONSTRUCTOR_ARGUMENTS");
      env.declare(instanceName, instance);
      return instance;
    }
    if (name === "set-property") {
      const objectName = attr(node, "object"), property = attr(node, "name"), target = env.get(objectName);
      if (!target || typeof target !== "object" || Array.isArray(target) || !Object.hasOwn(target, "__coreNamespace") ||
          !property || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(property) || [...forbidden, "__coreNamespace", "__coreConstructor"].includes(property)) throw new CoreRuntimeError("<set-property> requires an instance and a safe property name.", node, "CORE_INVALID_PROPERTY");
      const descriptor = Object.getOwnPropertyDescriptor(target, property);
      if (!descriptor || descriptor.value?.__coreFunction === true) throw new CoreRuntimeError("Only existing instance fields can be changed.", node, "CORE_UNKNOWN_PROPERTY");
      target[property] = await this.valueAsync(attr(node, "value"), env, node);
      return target[property];
    }
    if (name === "unpack") {
      const value = await this.valueAsync(attr(node, "value"), env, node);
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
      const rest = attr(node, "rest"), constant = attr(node, "constant") === "true";
      const validName = item => /^[A-Za-z_][A-Za-z0-9_]*$/.test(item) && !forbidden.includes(item);
      if (!names.length || names.some(item => !validName(item)) || new Set(names).size !== names.length ||
          (rest !== undefined && (!validName(rest) || names.includes(rest))) || keys.length !== names.length ||
          keys.some(key => !key || forbidden.includes(key)) || new Set(keys).size !== keys.length) {
        throw new CoreRuntimeError("<unpack> requires unique safe names and matching keys.", node, "CORE_INVALID_UNPACK");
      }
      if (!Array.isArray(value) && (value === null || typeof value !== "object")) throw new CoreRuntimeError("<unpack> expects an array or object.", node, "CORE_INVALID_UNPACK");
      if (Array.isArray(value)) for (let index = 0; index < value.length; index++) { const descriptor = Object.getOwnPropertyDescriptor(value, String(index)); if (!descriptor || !Object.hasOwn(descriptor, "value")) throw new CoreRuntimeError("<unpack> rejects sparse arrays and accessors.", node, "CORE_UNSAFE_UNPACK"); }
      if (Array.isArray(value) && value.length < names.length) throw new CoreRuntimeError("<unpack> received fewer array items than names.", node, "CORE_UNPACK_LENGTH");
      const extracted = names.map((item, index) => {
        if (Array.isArray(value)) {
          const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
          if (!descriptor || !Object.hasOwn(descriptor, "value")) throw new CoreRuntimeError("<unpack> rejects sparse arrays and accessors.", node, "CORE_UNSAFE_UNPACK");
          return descriptor.value;
        }
        const key = keys[index];
        if (!key || forbidden.includes(key)) throw new CoreRuntimeError("<unpack> rejects unsafe object keys.", node, "CORE_UNSAFE_UNPACK");
        const descriptor = Object.getOwnPropertyDescriptor(value, key);
        if (!descriptor || !Object.hasOwn(descriptor, "value")) throw new CoreRuntimeError("Missing or unsafe object key '" + key + "' in <unpack>.", node, "CORE_UNPACK_KEY");
        return descriptor.value;
      });
      if (names.some(item => env.bindings.has(item)) || (rest && env.bindings.has(rest))) throw new CoreRuntimeError("<unpack> cannot redeclare an existing variable.", node, "CORE_DUPLICATE_VARIABLE");
      names.forEach((item, index) => env.declare(item, extracted[index], constant));
      if (rest) {
        if (Array.isArray(value)) env.declare(rest, value.slice(names.length), constant);
        else {
          const remainder = Object.create(null);
          for (const key of Object.keys(value)) {
            if (keys.includes(key)) continue;
            if (forbidden.includes(key)) throw new CoreRuntimeError("<unpack> rejects unsafe object keys.", node, "CORE_UNSAFE_UNPACK");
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
      const resultName = attr(node, "name"), each = attr(node, "each"), source = await this.valueAsync(attr(node, "in"), env, node);
      const select = name === "comprehension" ? attr(node, "select") : attr(node, "value");
      const keySource = attr(node, "key"), where = attr(node, "where");
      if (!resultName || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(resultName) || forbidden.includes(resultName) ||
          !each || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(each) || forbidden.includes(each) ||
          !Array.isArray(source) || source.length > this.maxSteps || select === undefined ||
          (name === "object-comprehension" && keySource === undefined)) {
        throw new CoreRuntimeError("<" + name + "> requires a safe iterator name, bounded array, and selection expression.", node, "CORE_INVALID_COMPREHENSION");
      }
      const output = name === "comprehension" ? [] : Object.create(null);
      for (let index = 0; index < source.length; index++) {
        const descriptor = Object.getOwnPropertyDescriptor(source, String(index));
        if (!descriptor || !Object.hasOwn(descriptor, "value")) throw new CoreRuntimeError("<" + name + "> rejects sparse arrays and accessors.", node, "CORE_UNSAFE_COMPREHENSION");
        this.tick(node);
        const scope = this.child(env);
        scope.declare(each, descriptor.value, true);
        if (where !== undefined && !await this.valueAsync(where, scope, node)) continue;
        if (name === "comprehension") output.push(await this.valueAsync(select, scope, node));
        else {
          const key = await this.valueAsync(keySource, scope, node);
          if (typeof key !== "string" || !key || forbidden.includes(key)) throw new CoreRuntimeError("Object comprehension keys must be safe non-empty strings.", node, "CORE_INVALID_COMPREHENSION_KEY");
          if (Object.hasOwn(output, key)) throw new CoreRuntimeError("Object comprehension produced duplicate key '" + key + "'.", node, "CORE_DUPLICATE_KEY");
          output[key] = await this.valueAsync(select, scope, node);
        }
      }
      env.declare(resultName, output, true);
      return output;
    }
    if (name === "match") {
      const target = await this.valueAsync(attr(node, "value"), env, node);
      let selected = null;
      for (const branch of kids(node)) {
        if (branch.name !== "case") continue;
        const type = attr(branch, "type"), expected = attr(branch, "value");
        let matches = false;
        if (type !== undefined) {
          try { matches = matchesCoreType(target, parseCoreType(type)); }
          catch (error) { throw new CoreRuntimeError(error.message, branch, "CORE_INVALID_MATCH_TYPE"); }
        } else if (expected !== undefined) matches = target === await this.valueAsync(expected, env, branch);
        else throw new CoreRuntimeError("<match> cases require either type or value.", branch, "CORE_INVALID_MATCH_CASE");
        if (matches) { selected = branch; break; }
      }
      if (!selected) selected = kids(node).find(branch => branch.name === "default") ?? null;
      if (!selected) return undefined;
      const scope = this.child(env), binding = attr(selected, "as");
      if (binding !== undefined) {
        if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(binding) || forbidden.includes(binding)) throw new CoreRuntimeError("<case as> requires a safe variable name.", selected, "CORE_INVALID_MATCH_BINDING");
        scope.declare(binding, target, true);
      }
      return this.executeChildrenAsync(selected.children, scope);
    }
    if (name === "function" || name === "lambda" || name === "generator") {
      const key = attr(node, "name"), params = kids(node).filter(child => child.name === "param");
      const names = params.map(param => attr(param, "name"));
      if (!key || names.some(n => !n || forbidden.includes(n)) || new Set(names).size !== names.length) throw new CoreRuntimeError("Function name and unique safe parameter names are required.", node);
      const paramTypes = params.map(param => attr(param, "type") === undefined ? null : parseCoreType(attr(param, "type")));
      const returnType = attr(node, "returnType") === undefined ? null : parseCoreType(attr(node, "returnType"));
      if (name === "generator" && attr(node, "decorator") !== undefined) throw new CoreRuntimeError("Generator functions cannot use decorators.", node, "CORE_INVALID_GENERATOR");
      let callable = { __coreFunction: true, name: key, params: names, paramTypes, returnType, body: node.children, closure: env, async: true, generator: name === "generator" };
      const decoratorName = attr(node, "decorator");
      if (decoratorName !== undefined) {
        const decorator = env.get(decoratorName);
        if (!decorator || decorator.__coreFunction !== true || decorator.params.length !== names.length + 1) {
          throw new CoreRuntimeError("Decorator '" + decoratorName + "' must be a CORE function accepting the original function followed by every target parameter.", node, "CORE_INVALID_DECORATOR");
        }
        callable = { __coreFunction: true, name: key, __coreDecorated: true, params: names, paramTypes, returnType, original: callable, decorator, async: true };
      }
      env.declare(key, callable, true); return;
    }
    if (name === "throw") {
      const value = await this.valueAsync(attr(node, "value"), env, node);
      const message = typeof value === "string" ? value : (value == null || ["number", "boolean", "undefined"].includes(typeof value) ? String(value) : "A value was thrown by CORE.");
      const error = new CoreRuntimeError(message, node, "CORE_USER_THROW"); error.value = value; throw error;
    }
    if (name === "if") {
      const branchName = await this.valueAsync(attr(node, "test"), env, node) ? "then" : "else";
      const branch = kids(node).find(child => child.name === branchName);
      return branch ? this.executeChildrenAsync(branch.children, this.child(env)) : undefined;
    }
    if (name === "switch") {
      const target = await this.valueAsync(attr(node, "value"), env, node); let selected;
      for (const branch of kids(node)) if (branch.name === "case" && await this.valueAsync(attr(branch, "value"), env, branch) === target) { selected = branch; break; }
      if (!selected) selected = kids(node).find(child => child.name === "default");
      return selected ? this.executeChildrenAsync(selected.children, this.child(env)) : undefined;
    }
    if (["for", "while", "repeat"].includes(name)) {
      let list, count;
      if (name === "for") { list = await this.valueAsync(attr(node, "in"), env, node); if (!attr(node, "each") || !Array.isArray(list)) throw new CoreRuntimeError("<for> requires each and an array-valued in attribute.", node); }
      if (name === "repeat") { count = await this.valueAsync(attr(node, "count"), env, node); if (!Number.isInteger(count) || count < 0 || count > this.maxSteps) throw new CoreRuntimeError("<repeat> count must be a non-negative integer within the execution step limit.", node); list = Array.from({ length: count }, (_, i) => i); }
      let last, index = 0;
      while (name === "while" ? await this.valueAsync(attr(node, "test"), env, node) : index < list.length) {
        this.tick(node); const scope = this.child(env);
        if (name === "for") scope.declare(attr(node, "each"), list[index], true);
        if (name === "repeat") scope.declare("index", index, true);
        this.loopDepth++;
        try { last = await this.executeChildrenAsync(node.children, scope); } finally { this.loopDepth--; }
        if (last?.__coreReturn) return last;
        if (last?.__coreBreak) return undefined;
        index++;
      }
      return last;
    }
    if (name === "break" || name === "continue") {
      if (!this.loopDepth) throw new CoreRuntimeError("<" + name + "> can only be used inside a loop.", node, "CORE_LOOP_CONTROL_OUTSIDE_LOOP");
      return name === "break" ? { __coreBreak: true } : { __coreContinue: true };
    }
    if (name === "return") {
      if (!this.callDepth) throw new CoreRuntimeError("<return> can only be used inside a function.", node);
      return { __coreReturn: true, value: attr(node, "value") === undefined ? undefined : await this.valueAsync(attr(node, "value"), env, node) };
    }
    if (name === "call") {
      const fn = env.getQualified(attr(node, "name")), args = [];
      for (const arg of kids(node).filter(child => child.name === "arg")) args.push(await this.valueAsync(attr(arg, "value"), env, arg));
      const result = await this.invokeAsync(fn, args);
      if (attr(node, "result")) env.declare(attr(node, "result"), result);
      return result;
    }
    if (name === "export") {
      const key = attr(node, "name");
      if (!key || forbidden.includes(key)) throw new CoreRuntimeError("<export> requires a safe variable name.", node, "CORE_INVALID_EXPORT");
      const value = env.get(key); if (this.exportNames.has(key)) throw new CoreRuntimeError("Duplicate export '" + key + "'.", node, "CORE_DUPLICATE_EXPORT");
      this.exportNames.add(key); return value;
    }
    if (name === "emit" || name === "print" || name === "println") { const value = await this.valueAsync(attr(node, "value"), env, node); this.output.push(value); return value; }
    return undefined;
  }
  async *executeGeneratorChildrenAsync(nodes, env) {
    let last;
    for (const node of nodes) {
      if (node.type !== "Element") continue;
      this.tick(node);
      const name = node.name;
      if (name === "yield") {
        const value = attr(node, "value") === undefined ? undefined : await this.valueAsync(attr(node, "value"), env, node);
        yield value;
        last = value;
      } else if (name === "return") {
        return { __coreReturn: true, value: attr(node, "value") === undefined ? undefined : await this.valueAsync(attr(node, "value"), env, node) };
      } else if (name === "if") {
        const branchName = await this.valueAsync(attr(node, "test"), env, node) ? "then" : "else";
        const branch = kids(node).find(child => child.name === branchName);
        if (branch) last = yield* this.executeGeneratorChildrenAsync(branch.children, this.child(env));
      } else if (name === "for") {
        const key = attr(node, "each"), values = await this.valueAsync(attr(node, "in"), env, node);
        if (!key || !Array.isArray(values)) throw new CoreRuntimeError("<for> in an async generator requires each and an array-valued in attribute.", node, "CORE_INVALID_GENERATOR_LOOP");
        for (const value of values) {
          this.tick(node);
          const scope = this.child(env);
          scope.declare(key, value, true);
          const result = yield* this.executeGeneratorChildrenAsync(node.children, scope);
          if (result?.__coreReturn) return result;
          if (result?.__coreBreak) break;
        }
      } else if (name === "while" || name === "repeat") {
        throw new CoreRuntimeError("<" + name + "> is not yet supported inside generator bodies; use <for>.", node, "CORE_GENERATOR_UNSUPPORTED_CONTROL");
      } else if (name === "break" || name === "continue") {
        return name === "break" ? { __coreBreak: true } : { __coreContinue: true };
      } else if (name === "emit" || name === "print" || name === "println") {
        last = await this.valueAsync(attr(node, "value"), env, node);
        this.output.push(last);
      } else if (name === "await") {
        last = await this.valueAsync(attr(node, "value"), env, node);
        if (attr(node, "result")) env.declare(attr(node, "result"), last);
      } else if (name === "let" || name === "var" || name === "const" || name === "set" ||
                 name === "update" || name === "increment" || name === "decrement" ||
                 name === "array" || name === "object" || name === "call") {
        last = await this.executeAsync(node, env);
      } else {
        throw new CoreRuntimeError("Tag <" + name + "> is not supported inside an async generator body.", node, "CORE_GENERATOR_UNSUPPORTED_TAG");
      }
    }
    return last;
  }
  async invokeAsync(fn, args) {
    if (!fn || fn.__coreFunction !== true) throw new CoreRuntimeError("Attempted to call a value that is not a CORE function.");
    if (args.length !== fn.params.length) throw new CoreRuntimeError("Function expected " + fn.params.length + " arguments but received " + args.length + ".");
    if (this.callDepth >= this.maxCallDepth) throw new CoreRuntimeError("Maximum function call depth exceeded.", null, "CORE_CALL_DEPTH_LIMIT");
    if (fn.__coreDecorated === true) return this.invokeAsync(fn.decorator, [fn.original, ...args]);
    if (fn.generator === true) {
      const scope = this.child(fn.closure);
      fn.params.forEach((name, index) => scope.declare(name, args[index], true, fn.paramTypes?.[index] ?? null));
      const runtime = this;
      const iterator = this.executeGeneratorChildrenAsync(fn.body, scope);
      let finished = false;
      return {
        __coreAsyncIterator: true,
        async next() {
          if (finished) return { done: true, value: undefined };
          if (runtime.callDepth >= runtime.maxCallDepth) throw new CoreRuntimeError("Maximum function call depth exceeded.", null, "CORE_CALL_DEPTH_LIMIT");
          runtime.callDepth++;
          runtime.callStack.push(fn.name ?? "<async-generator>");
          try {
            const step = await iterator.next();
            if (step.done) {
              finished = true;
              const result = step.value?.__coreReturn ? step.value.value : undefined;
              if (fn.returnType) assertCoreType(result, fn.returnType, "Async generator return value");
              return { done: true, value: result };
            }
            return step;
          } catch (error) {
            finished = true;
            if (error && typeof error === "object" && !Object.hasOwn(error, "coreTrace")) {
              const trace = [...runtime.callStack];
              Object.defineProperty(error, "coreTrace", { value: trace, enumerable: true });
              Object.defineProperty(error, "coreStack", { value: trace.slice().reverse().map(name => "  at " + name + " (CORE)").join("\n"), enumerable: true });
            }
            throw error;
          } finally {
            runtime.callStack.pop();
            runtime.callDepth--;
          }
        }
      };
    }
    const scope = this.child(fn.closure);
    fn.params.forEach((name, i) => scope.declare(name, args[i], true, fn.paramTypes?.[i] ?? null));
    this.callDepth++; const previousLoopDepth = this.loopDepth; this.loopDepth = 0;
    this.callStack.push(fn.name ?? "<anonymous>");
    try {
      const result = await this.executeChildrenAsync(fn.body, scope), value = result?.__coreReturn ? result.value : undefined;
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
    } finally { this.callStack.pop(); this.loopDepth = previousLoopDepth; this.callDepth--; }
  }
}

export async function runAsync(source, options = {}) {
  const runtime = new AsyncCoreRuntime(options);
  return runtime.evaluateAsync(source, options.variables ?? {});
}
