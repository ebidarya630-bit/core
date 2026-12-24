import * as prettier from "prettier/standalone";
import * as babel from "prettier/plugins/babel";
import * as estree from "prettier/plugins/estree";
import * as html from "prettier/plugins/html";
import * as postcss from "prettier/plugins/postcss";
import * as typescript from "prettier/plugins/typescript";
import * as yaml from "prettier/plugins/yaml";
import * as markdown from "prettier/plugins/markdown";
import * as graphql from "prettier/plugins/graphql";
import * as php from "@prettier/plugin-php";
import * as xml from "@prettier/plugin-xml";
import * as java from "prettier-plugin-java";
import * as shell from "prettier-plugin-sh";
import * as solidity from "prettier-plugin-solidity";
import * as sql from "prettier-plugin-sql";
import * as svelte from "prettier-plugin-svelte";
import * as properties from "prettier-plugin-properties";
import * as toml from "prettier-plugin-toml";

// Some third-party plugins expose their Prettier plugin object as a default export.
const unwrapPlugin = plugin => plugin.default ?? plugin;
const plugins = [
  babel, estree, html, postcss, typescript, yaml, markdown, graphql,
  php, xml, java, shell, solidity, sql, svelte, toml, properties
].map(unwrapPlugin);

const parserByLanguage = Object.freeze({
  html: "html",
  angular: "angular",
  vue: "vue",
  css: "css",
  less: "less",
  scss: "scss",
  javascript: "babel",
  jsx: "babel",
  flow: "flow",
  typescript: "typescript",
  tsx: "typescript",
  json: "json",
  json5: "json5",
  jsonc: "jsonc",
  yaml: "yaml",
  markdown: "markdown",
  mdx: "mdx",
  graphql: "graphql",
  php: "php",
  xml: "xml",
  java: "java",
  bash: "sh",
  dockerfile: "dockerfile",
  properties: "properties",
  solidity: "solidity",
  sql: "sql",
  svelte: "svelte",
  toml: "toml"
});

export const prettierLanguages = Object.freeze(Object.keys(parserByLanguage));

/** Format an embedded source block using Prettier and installed language plugins. */
export async function formatWithPrettier(language, source, options = {}) {
  const parser = parserByLanguage[language];
  if (!parser) throw new RangeError("No built-in Prettier parser for " + language + ".");
  return prettier.format(source, {
    parser,
    plugins,
    tabWidth: options.tabWidth ?? options.indent ?? 2,
    useTabs: options.useTabs ?? false,
    printWidth: options.printWidth ?? 100,
    singleQuote: options.singleQuote ?? true,
    semi: options.semi ?? true,
    trailingComma: options.trailingComma ?? "all",
    endOfLine: options.endOfLine ?? "lf"
  });
}
