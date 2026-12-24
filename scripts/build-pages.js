import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { compileWeb } from "../src/web-runtime.js";

const root = process.cwd();
const sourcePath = resolve(root, "axtcore.xtcr");
const outputDirectory = resolve(root, "dist");
const outputPath = resolve(outputDirectory, "index.html");

const source = await readFile(sourcePath, "utf8");
const compiled = compileWeb(source);
await mkdir(outputDirectory, { recursive: true });
await writeFile(outputPath, compiled.document, "utf8");

console.log(`Built ${sourcePath} -> ${outputPath} (${compiled.blockCount} web blocks)`);
