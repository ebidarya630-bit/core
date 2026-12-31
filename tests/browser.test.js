import test from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { compileXOXE } from "../src/index.js";

test("XOXE output and generated input bindings execute in a real Chromium browser", async () => {
  const source = `<xoxe>
    section = cxp
    <input name="headline" type="text" value="AXT" />
    <text bind="headline">
      value = "$headline"
      size = 28px
      weight = 800
      color = "#08FFC8"
    </text>
  </xoxe>`;
  const compiled = compileXOXE(source);
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  try {
    const page = await browser.newPage();
    await page.setContent(compiled.html);
    await page.addScriptTag({ content: compiled.browserScript });
    const output = page.locator('[data-xoxe-bind="headline"]');
    assert.equal(await output.textContent(), "AXT");
    await page.locator('[data-xoxe-input="headline"]').fill("AXT CORE LIVE");
    assert.equal(await output.textContent(), "AXT CORE LIVE");
    const style = await output.evaluate(element => ({
      fontSize: getComputedStyle(element).fontSize,
      fontWeight: getComputedStyle(element).fontWeight,
      color: getComputedStyle(element).color
    }));
    assert.equal(style.fontSize, "28px");
    assert.equal(style.fontWeight, "800");
    assert.equal(style.color, "rgb(8, 255, 200)");
  } finally {
    await browser.close();
  }
});


test("the real Three.js adapter mounts and renders extruded text in Chromium WebGL", async () => {
  const { createServer } = await import("node:http");
  const { createReadStream, stat } = await import("node:fs");
  const path = await import("node:path");
  const { fileURLToPath } = await import("node:url");
  const root = path.resolve(fileURLToPath(new URL("../", import.meta.url)));
  const serverErrors = [];
  const html = `<!doctype html>
    <html><head>
      <script type="importmap">
        {"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}
      </script>
    </head><body>
      <div id="scene" style="width:480px;height:240px"></div>
      <script type="module">
        import * as THREE from "three";
        import { FontLoader } from "three/addons/loaders/FontLoader.js";
        import { parseXOXE3D, mountXOXE3D } from "/src/xoxe-3d.js";
        try {
          const fontData = await fetch("/node_modules/three/examples/fonts/helvetiker_regular.typeface.json").then(response => response.json());
          const font = new FontLoader().parse(fontData);
          const source = '<xoxe>section = cxp<mesh id="browser-axt" text="AXT CORE" font="helvetiker" material="metal" color="#08FFC8" /></xoxe>';
          const descriptor = parseXOXE3D(source)[0];
          const mounted = mountXOXE3D(document.querySelector("#scene"), THREE, font, descriptor);
          window.meshCheck = {
            canvas: mounted.renderer.domElement.tagName.toLowerCase(),
            geometry: mounted.object.children[0].geometry.isBufferGeometry,
            vertices: mounted.object.children[0].geometry.attributes.position.count,
            pbr: mounted.object.children[0].material.isMeshPhysicalMaterial,
            renderCanvasWidth: mounted.renderer.domElement.width
          };
          window.disposeMesh = () => mounted.dispose();
        } catch (error) {
          window.meshError = String(error && error.stack || error);
        }
      </script>
    </body></html>`;
  const server = createServer(async (request, response) => {
    const pathname = new URL(request.url, "http://127.0.0.1").pathname;
    if (pathname === "/") {
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end(html);
      return;
    }
    const relativePath = decodeURIComponent(pathname).replace(/^\\/+/, "");
    const file = path.resolve(root, relativePath);
    if (!file.startsWith(root + path.sep)) {
      response.writeHead(403);
      response.end();
      return;
    }
    try {
      await stat(file);
      const type = file.endsWith(".js") ? "text/javascript" : file.endsWith(".json") ? "application/json" : "application/octet-stream";
      response.writeHead(200, { "content-type": type });
      createReadStream(file).pipe(response);
    } catch (error) {
      serverErrors.push(root + " | " + pathname + " | " + file + " | " + error.message);
      response.writeHead(404);
      response.end();
    }
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  const browser = await chromium.launch({
    headless: true,
    args: ["--no-sandbox", "--enable-webgl", "--ignore-gpu-blocklist", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
  });
  try {
    const page = await browser.newPage();
    const browserErrors = [];
    page.on("pageerror", error => browserErrors.push(String(error)));
    page.on("console", message => { if (message.type() === "error") browserErrors.push(message.text()); });
    page.on("requestfailed", request => browserErrors.push(request.url() + ": " + request.failure()?.errorText));
    await page.goto(`http://127.0.0.1:${address.port}/`);
    await page.waitForTimeout(1500);
    const result = await page.evaluate(() => ({ check: window.meshCheck, error: window.meshError }));
    assert.ok(result.check || result.error, browserErrors.join("\\n") || "3D browser module did not initialize.");
    assert.equal(result.error, undefined, [result.error, ...browserErrors].filter(Boolean).join("\\n"));
    assert.equal(result.check.canvas, "canvas");
    assert.equal(result.check.geometry, true);
    assert.ok(result.check.vertices > 0);
    assert.equal(result.check.pbr, true);
    assert.ok(result.check.renderCanvasWidth > 0);
    await page.evaluate(() => window.disposeMesh());
    assert.equal(await page.locator("canvas").count(), 0);
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
});
