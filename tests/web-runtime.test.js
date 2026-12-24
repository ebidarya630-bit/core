import test from "node:test";
import assert from "node:assert/strict";
import { compileWeb, renderWeb, CoreWebError } from "../src/web-runtime.js";

test("compiles HTML, CSS, and JavaScript into a browser document", () => {
  const source = '<core><html><h1 id="title">Hello CORE</h1><button id="go">Go</button></html><css>h1 { color: gold; }</css><javascript>document.getElementById("go").onclick = () => { document.getElementById("title").textContent = "Clicked"; };</javascript></core>';
  const result = compileWeb(source);
  assert.match(result.document, /<h1 id="title">Hello CORE<\/h1>/);
  assert.match(result.document, /h1 \{ color: gold; \}/);
  assert.match(result.document, /getElementById\("go"\)/);
  assert.match(result.document, /<!doctype html>/i);
  assert.equal(result.blockCount, 3);
});

test("combines repeated web blocks in source order", () => {
  const result = compileWeb("<core><html><p>A</p></html><html><p>B</p></html><css>.a{color:red}</css><css>.b{color:blue}</css><js>const a = 1;</js></core>");
  assert.ok(result.document.indexOf("<p>A</p>") < result.document.indexOf("<p>B</p>"));
  assert.ok(result.css.indexOf(".a") < result.css.indexOf(".b"));
  assert.match(result.javascript, /const a = 1/);
});

test("injects assets into a complete HTML document", () => {
  const result = compileWeb('<core><html><html><head><title>Test</title></head><body><main>Hi</main></body></html></html><css>main{color:red}</css><js>console.log("ready")</js></core>');
  assert.match(result.document, /<head><title>Test<\/title>.*<style>/s);
  assert.match(result.document, /<body><main>Hi<\/main>.*<script>/s);
});

test("rejects non-web languages rather than pretending to execute them", () => {
  assert.throws(() => compileWeb("<core><python>print(1)</python></core>"), error => error instanceof CoreWebError && error.code === "CORE_UNSUPPORTED_WEB_LANGUAGE");
});

test("reports that TypeScript needs a compiler bridge", () => {
  assert.throws(() => compileWeb("<core><ts>const value: number = 1;</ts></core>"), error => error instanceof CoreWebError && error.code === "CORE_TYPESCRIPT_COMPILER_REQUIRED");
});

test("mounts the document in a sandboxed iframe", () => {
  const appended = [];
  const target = { appendChild(frame) { appended.push(frame); } };
  const frame = { attributes: {}, style: {}, setAttribute(name, value) { this.attributes[name] = value; } };
  const fakeDocument = { createElement(name) { assert.equal(name, "iframe"); return frame; } };
  const result = renderWeb("<core><html><h1>Live</h1></html><js>console.log('live')</js></core>", { document: fakeDocument, target });
  assert.equal(appended[0], frame);
  assert.equal(frame.attributes.sandbox, "allow-scripts");
  assert.match(frame.srcdoc, /<h1>Live<\/h1>/);
  assert.equal(result.frame, frame);
});

test("requires a browser DOM and a mount target", () => {
  assert.throws(() => renderWeb("<core><html>Hi</html></core>", { document: null, target: {} }), /browser document/);
  assert.throws(() => renderWeb("<core><html>Hi</html></core>", { document: { createElement() { return {}; } } }), /target element/);
});
