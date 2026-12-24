test("supports common control and Unicode string escapes", () => {
  assert.equal(run("'line\\nnext'"), "line" + String.fromCharCode(10) + "next");
  assert.equal(run("'tab\\tstop'"), "tab" + String.fromCharCode(9) + "stop");
  assert.equal(run("'\\u0043ORE'"), "CORE");
  assert.equal(run("'\\\\'"), "\\");
});

import test from "node:test";
import assert from "node:assert/strict";
import { parseExpression, evaluateExpression } from "../src/expression.js";

const run = (source, context = {}) => evaluateExpression(parseExpression(source), context);

test("parses and evaluates arithmetic with precedence", () => {
  assert.equal(run("{{ 2 + 3 * 4 }}"), 14);
  assert.equal(run("(2 + 3) * 4"), 20);
});

test("supports literals, variables and member access", () => {
  assert.equal(run("user.name", { variables: { user: { name: "Abid" } } }), "Abid");
  assert.equal(run("true && !false"), true);
  assert.equal(run("null"), null);
});

test("supports comparisons and logical short-circuiting", () => {
  assert.equal(run("score >= 50 && active", { variables: { score: 80, active: true } }), true);
  assert.equal(run("false && missing"), false);
  assert.equal(run("true || missing"), true);
});

test("calls only functions explicitly supplied by the CORE host", () => {
  assert.equal(run("sum(10, 20)", { functions: { sum: (a, b) => a + b } }), 30);
  assert.throws(() => run("sum(1, 2)"), /Unknown CORE function/);
});

test("rejects malformed expressions", () => {
  assert.throws(() => parseExpression("1 +"), /Expected a literal/);
  assert.throws(() => parseExpression("user."), /Expected a property name/);
  assert.throws(() => parseExpression("({})"), /Unexpected character/);
});

test("blocks prototype-related property access", () => {
  assert.throws(() => parseExpression("user.constructor"), /forbidden/);
});

test("does not coerce equality operators", () => {
  assert.equal(run("1 == '1'"), false);
  assert.equal(run("1 != '1'"), true);
});

test("rejects accessor-backed variables and properties", () => {
  const variableContext = {};
  Object.defineProperty(variableContext, "secret", {
    enumerable: true,
    get() { throw new Error("getter must not execute"); }
  });
  assert.throws(() => run("secret", variableContext), /accessor properties/);

  const nested = {};
  Object.defineProperty(nested, "secret", {
    enumerable: true,
    get() { throw new Error("getter must not execute"); }
  });
  assert.throws(() => run("user.secret", { variables: { user: nested } }), /accessor properties/);
});

test("does not resolve inherited function names", () => {
  assert.throws(() => run("toString()"), /Unknown CORE function/);
});


test("supports common control and Unicode string escapes", () => {
  assert.equal(run("'line\\nnext'"), "line\nnext");
  assert.equal(run("'tab\\tstop'"), "tab\tstop");
  assert.equal(run("'\\u0043ORE'"), "CORE");
  assert.equal(run("'\\\\'"), "\\");
});

test("rejects malformed Unicode string escapes", () => {
  assert.throws(() => parseExpression("'\\u12G4'"), /Unicode escapes must contain/);
});
