import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { resolveCXP, CXPError } from "../src/index.js";

test("resolves COXTEX content by its declared public name and strips comments", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "axt-coxtex-"));
  try {
    await mkdir(path.join(root, "page"));
    await writeFile(path.join(root, "page", "txt.xtcr"), "name = html txt\n\nWelcome!\n# hidden\n");
    assert.equal(await resolveCXP("html txt", [root]), "Welcome!");
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("rejects ambiguous COXTEX names across directories", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "axt-coxtex-"));
  try {
    for (const folder of ["one", "two"]) {
      await mkdir(path.join(root, folder));
      await writeFile(path.join(root, folder, "txt.xtcr"), "name = shared\nText");
    }
    await assert.rejects(resolveCXP("shared", [root]), { code: "CXP_AMBIGUOUS" });
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("rejects missing declarations and missing names", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "axt-coxtex-"));
  try {
    await mkdir(path.join(root, "bad"));
    await writeFile(path.join(root, "bad", "txt.xtcr"), "# only a comment\nplain text");
    await assert.rejects(resolveCXP("bad", [root]), { code: "CXP_INVALID_NAME" });
    const empty = await mkdtemp(path.join(os.tmpdir(), "axt-coxtex-empty-"));
    try {
      await assert.rejects(resolveCXP("missing", [empty]), { code: "CXP_NOT_FOUND" });
    } finally { await rm(empty, { recursive: true, force: true }); }
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("requires a non-empty name and at least one search root", async () => {
  await assert.rejects(resolveCXP("", ["."]), TypeError);
  await assert.rejects(resolveCXP("x", []), { code: "CXP_NO_ROOTS" });
});
