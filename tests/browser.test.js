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
