const moduleCache = new Map();

async function loadFormatter(packageName) {
  if (!moduleCache.has(packageName)) {
    moduleCache.set(packageName, import(packageName));
  }
  return moduleCache.get(packageName);
}

function getFormatFunction(module, packageName) {
  const formatter = module.format ?? module.default?.format;
  if (typeof formatter !== "function") {
    throw new TypeError("Formatter package " + packageName + " does not export format().");
  }
  return formatter;
}

export const wasmLanguages = Object.freeze([
  "python", "rust", "ruby", "kotlin", "swift", "go",
  "c", "cpp", "csharp", "objectivec", "lua", "astro", "jinja", "twig", "zig", "wgsl", "protobuf"
]);

/**
 * Format a language through a dedicated WebAssembly-backed formatter.
 * Modules are loaded lazily, so users only pay the startup cost for languages
 * they actually format.
 */
export async function formatWithWasm(language, source, options = {}) {
  const packageByLanguage = {
    python: "@wasm-fmt/ruff_fmt",
    rust: "@scalar/rust-fmt",
    ruby: "@scalar/ruby-fmt",
    kotlin: "@scalar/kotlin-fmt",
    swift: "@scalar/swift-fmt",
    go: "@wasm-fmt/gofmt",
    c: "@wasm-fmt/clang-format",
    cpp: "@wasm-fmt/clang-format",
    csharp: "@wasm-fmt/clang-format",
    objectivec: "@wasm-fmt/clang-format",
    lua: "@wasm-fmt/lua_fmt",
    astro: "@wasm-fmt/web_fmt",
    jinja: "@wasm-fmt/web_fmt",
    twig: "@wasm-fmt/web_fmt",
    zig: "@wasm-fmt/zig_fmt",
    wgsl: "@wasm-fmt/wgslfmt",
    protobuf: "@wasm-fmt/clang-format",
  };
  const packageName = packageByLanguage[language];
  if (!packageName) throw new RangeError("No built-in WASM formatter for " + language + ".");
  const module = await loadFormatter(packageName);
  const format = getFormatFunction(module, packageName);

  if (language === "lua" || language === "zig" || language === "wgsl") {
    return format(source);
  }
  if (language === "astro" || language === "jinja" || language === "twig") {
    const extension = { astro: "astro", jinja: "jinja", twig: "twig" }[language];
    return format(source, "template." + extension);
  }
  if (language === "python") {
    return format(source, "main.py", {
      indent_style: options.useTabs ? "tab" : "space",
      indent_width: options.tabWidth ?? 4,
      line_width: options.printWidth ?? 88,
      quote_style: options.singleQuote ? "single" : "double"
    });
  }
  if (language === "rust") {
    return format(source, {
      tabSpaces: options.tabWidth ?? 4,
      hardTabs: options.useTabs ?? false
    });
  }
  if (language === "ruby") {
    return format(source, { printWidth: options.printWidth ?? 80 });
  }
  if (language === "kotlin" || language === "swift") {
    return format(source);
  }
  if (language === "go") {
    return format(source, "main.go");
  }

  const extension = {
    c: "c",
    cpp: "cpp",
    csharp: "cs",
    objectivec: "m",
    protobuf: "proto"
  }[language];
  return format(source, "main." + extension, JSON.stringify({
    BasedOnStyle: "Google",
    IndentWidth: options.tabWidth ?? 2,
    ColumnLimit: options.printWidth ?? 100,
    UseTab: options.useTabs ?? false
  }));
}
