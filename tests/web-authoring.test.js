import test from "node:test";
import assert from "node:assert/strict";
import { htmlText, htmlElement, htmlRender, htmlDocument, cssRule, cssRender } from "../src/web-authoring.js";

test("renders nested HTML elements and escapes text and attributes", () => {
  const tree = htmlElement("main", { id: "app", "data-label": '"<&' }, [htmlElement("h1", {}, [htmlText("A < B & C")])]);
  assert.equal(htmlRender(tree), '<main id="app" data-label="&quot;&lt;&amp;"><h1>A &lt; B &amp; C</h1></main>');
});
test("renders boolean and omitted attributes", () => {
  assert.equal(htmlRender(htmlElement("input", { disabled: true, required: false, value: 0 })), '<input disabled value="0">');
});
test("supports void elements and rejects their children", () => {
  assert.equal(htmlRender(htmlElement("img", { src: "/logo.png", alt: "Logo" })), '<img src="/logo.png" alt="Logo">');
  assert.throws(() => htmlElement("br", {}, [htmlText("no")]), e => e.code === "CORE_WEB_VOID_CHILDREN");
});
test("rejects event attributes and dangerous URL schemes", () => {
  assert.throws(() => htmlElement("button", { onclick: "alert(1)" }), e => e.code === "CORE_WEB_INVALID_ATTRIBUTE");
  assert.throws(() => htmlElement("a", { href: "javascript:alert(1)" }), e => e.code === "CORE_WEB_UNSAFE_URL");
});
test("rejects accessor attributes", () => {
  const attrs = {}; Object.defineProperty(attrs, "title", { enumerable: true, get() { return "unsafe"; } });
  assert.throws(() => htmlElement("div", attrs), e => e.code === "CORE_WEB_UNSAFE_VALUE");
});
test("builds a complete escaped HTML document", () => {
  const doc = htmlDocument({ lang: "en", title: "A & B", body: [htmlElement("h1", {}, [htmlText("Hello")])] });
  assert.match(doc, /^<!doctype html><html lang="en">/);
  assert.match(doc, /<title>A &amp; B<\/title>/);
  assert.match(doc, /<body><h1>Hello<\/h1><\/body>/);
});
test("renders structured CSS rules and camelCase property names", () => {
  const css = cssRender([cssRule(".card", { backgroundColor: "white", "border-radius": "12px", opacity: 0.9 })]);
  assert.match(css, /background-color: white;/);
  assert.match(css, /border-radius: 12px;/);
  assert.match(css, /opacity: 0.9;/);
});
test("supports minified CSS output", () => {
  assert.equal(cssRender([cssRule("h1", { color: "red" })], { minify: true }), "h1{color:red;}");
});
test("rejects CSS injection and malformed selectors", () => {
  assert.throws(() => cssRule("h1", { color: "red; } body { display:none" }), e => e.code === "CORE_WEB_UNSAFE_CSS");
  assert.throws(() => cssRule("h1{body", { color: "red" }), e => e.code === "CORE_WEB_INVALID_SELECTOR");
});

import { CoreRuntime } from "../src/runtime.js";
import { parseExpression, evaluateExpression } from "../src/expression.js";

test("HTML and CSS authoring functions are available to CORE expressions", () => {
  const runtime = new CoreRuntime();
  const context = runtime.context({ values: () => ({}), bindings: new Map(), parent: null });
  const result = evaluateExpression(
    parseExpression('htmlRender(htmlElement("p", {}, [htmlText("CORE")]))'),
    { variables: {}, functions: context.functions }
  );
  assert.equal(result, "<p>CORE</p>");
});
