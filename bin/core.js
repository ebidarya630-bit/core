#!/usr/bin/env node
import { readFile, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { pathToFileURL } from "node:url";
import { parse } from "../src/parser.js";
import { validate } from "../src/validator.js";
import { runAsync } from "../src/async-runtime.js";
import { formatCore } from "../src/formatter.js";
import { parseCorePackage } from "../src/packages.js";
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

const HELP = `CORE ${pkg.version}

Usage:
  core run <file.xtcr>             Execute a CORE file
  core check <file.xtcr>           Parse and validate without executing
  core format <file.xtcr> [--write] Format CORE source
  core package check <manifest>    Validate a package manifest
  core repl                        Start the interactive REPL
  core --version                   Print the installed version
  core --help                      Show this help

REPL commands:
  :help    Show REPL help
  :exit    Exit the REPL
  :clear   Clear the current unfinished submission
`;

function location(source, offset = 0) {
  const safeOffset = Math.max(0, Math.min(source.length, Number.isFinite(offset) ? offset : 0));
  const before = source.slice(0, safeOffset);
  return { line: before.split("\n").length, column: safeOffset - before.lastIndexOf("\n") };
}

function reportError(error, source = "") {
  if (Number.isInteger(error?.line) && Number.isInteger(error?.column)) {
    process.stderr.write(`${error.name}: ${error.message}\n`);
    return;
  }
  if (Number.isInteger(error?.offset)) {
    const pos = location(source, error.offset);
    process.stderr.write(`CORE error at ${pos.line}:${pos.column}: ${error.message}\n`);
    return;
  }
  process.stderr.write(`CORE error: ${error?.message ?? String(error)}\n`);
}

function validateSource(source) {
  const ast = parse(source);
  const result = validate(ast);
  if (!result.valid) {
    const details = result.errors.map(item => {
      const pos = location(source, item.loc?.offset ?? 0);
      return `${item.code} at ${pos.line}:${pos.column}: ${item.message}`;
    });
    const error = new Error(details.join("\n"));
    error.offset = result.errors[0]?.loc?.offset ?? 0;
    throw error;
  }
  return ast;
}

function printValue(value) {
  if (typeof value === "string") return value;
  if (value === undefined) return "undefined";
  try {
    const json = JSON.stringify(value);
    return json === undefined ? String(value) : json;
  } catch {
    return String(value);
  }
}

async function readCoreFile(file) {
  if (!file || file.startsWith("-")) throw new Error("Please provide a .core file path.");
  if (!/\\.(?:xtcr|core)$/i.test(file)) throw new Error("CORE source files must use the .xtcr extension (legacy .core is also supported).");
  return readFile(file, "utf8");
}

async function startRepl() {
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: Boolean(process.stdin.isTTY && process.stdout.isTTY) });
  let buffer = "";
  const prompt = () => { if (rl.terminal) rl.setPrompt(buffer ? "... " : "core> "); if (rl.terminal) rl.prompt(); };
  process.stdout.write(`CORE ${pkg.version} REPL. Type :help for commands and :exit to quit.\n`);
  prompt();
  for await (const line of rl) {
    if (!buffer && line.startsWith(":")) {
      const command = line.trim();
      if (command === ":exit" || command === ":quit") break;
      if (command === ":help") process.stdout.write("Enter a complete <core>...</core> program. Commands: :help, :clear, :exit.\n");
      else if (command === ":clear") buffer = "";
      else process.stdout.write(`Unknown REPL command: ${command}\n`);
      prompt();
      continue;
    }
    buffer += line + "\n";
    try {
      validateSource(buffer);
      const result = await runAsync(buffer);
      for (const value of result.output) process.stdout.write(printValue(value) + "\n");
      buffer = "";
    } catch (error) {
      if (/Unclosed tag|Unterminated opening tag|Unterminated comment|Unclosed embedded-language block/.test(error.message)) {
        prompt();
        continue;
      }
      reportError(error, buffer);
      buffer = "";
    }
    prompt();
  }
  rl.close();
  process.stdout.write("CORE REPL closed.\n");
}

export async function main(args = process.argv.slice(2)) {
  const [command, ...rest] = args;
  if (!command || command === "--help" || command === "-h" || command === "help") {
    process.stdout.write(HELP);
    return 0;
  }
  if (command === "--version" || command === "-v" || command === "version") {
    process.stdout.write(pkg.version + "\n");
    return 0;
  }
  if (command === "repl") {
    await startRepl();
    return 0;
  }
  if (command === "run" || command === "check" || command === "format") {
    const file = rest.find(item => item !== "--write");
    try {
      const source = await readCoreFile(file);
      if (command === "check") {
        validateSource(source);
        process.stdout.write(`✓ ${file} is valid CORE.\n`);
      } else if (command === "run") {
        validateSource(source);
        const result = await runAsync(source);
        for (const value of result.output) process.stdout.write(printValue(value) + "\n");
      } else {
        const formatted = formatCore(source);
        if (rest.includes("--write")) {
          await writeFile(file, formatted, "utf8");
          process.stdout.write(`Formatted ${file}.\n`);
        } else process.stdout.write(formatted);
      }
      return 0;
    } catch (error) {
      reportError(error, "");
      return 1;
    }
  }
  if (command === "package" && rest[0] === "check") {
    try {
      const file = rest[1];
      if (!file) throw new Error("Please provide a package manifest path.");
      const manifest = parseCorePackage(await readFile(file, "utf8"));
      process.stdout.write(`✓ ${manifest.name}@${manifest.version} is a valid CORE package manifest.\n`);
      return 0;
    } catch (error) {
      reportError(error);
      return 1;
    }
  }
  process.stderr.write(`Unknown command: ${command}\n\n${HELP}`);
  return 2;
}

const invokedPath = process.argv[1] ? pathToFileURL(process.argv[1]).href : "";
if (import.meta.url === invokedPath) {
  main().then(code => { process.exitCode = code; }).catch(error => {
    reportError(error);
    process.exitCode = 1;
  });
}
