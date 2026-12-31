#!/usr/bin/env node
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parse } from "../src/parser.js";
import { run } from "../src/runtime.js";
import { runModules } from "../src/modules.js";
import { compileWeb } from "../src/web.js";

const help = `CORE - AXT tag-based language

Usage:
  core check <file.xtcr>
  core run <file.xtcr>
  core web <file.xtcr> --output <file.html>
  core --version
  core --help
`;

async function readSource(file) {
  if (!file || !file.endsWith(".xtcr")) throw new Error("CORE files must use the .xtcr extension.");
  return readFile(file, "utf8");
}

export async function main(args = process.argv.slice(2)) {
  const [command, file, ...rest] = args;
  if (!command || command === "--help" || command === "-h") {
    process.stdout.write(help);
    return 0;
  }
  if (command === "--version") {
    process.stdout.write("1.0.0\n");
    return 0;
  }
  try {
    const source = await readSource(file);
    if (command === "check") {
      parse(source);
      process.stdout.write("Valid CORE source: " + file + "\n");
      return 0;
    }
    if (command === "run") {
      const result = await runModules(source, {
        entryId: resolve(file),
        resolveModule: async (specifier, importerId) => {
          const path = resolve(dirname(importerId), specifier);
          return { id: path, source: await readFile(path, "utf8") };
        }
      });
      for (const value of result.output) process.stdout.write((typeof value === "string" ? value : JSON.stringify(value)) + "\n");
      return 0;
    }
    if (command === "web") {
      const index = rest.indexOf("--output");
      const output = index >= 0 ? rest[index + 1] : "dist/index.html";
      const html = compileWeb(source);
      await mkdir(dirname(output), { recursive: true });
      await writeFile(output, html, "utf8");
      process.stdout.write("Built " + output + "\n");
      return 0;
    }
    process.stderr.write(help);
    return 2;
  } catch (error) {
    process.stderr.write((error.name ?? "Error") + ": " + error.message + "\n");
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().then(code => { process.exitCode = code; });
}
