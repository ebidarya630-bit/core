import * as prettier from "prettier/standalone";
import * as babel from "prettier/plugins/babel";
import * as estree from "prettier/plugins/estree";
import * as html from "prettier/plugins/html";
import * as postcss from "prettier/plugins/postcss";
import * as typescript from "prettier/plugins/typescript";
import * as yaml from "prettier/plugins/yaml";
import * as markdown from "prettier/plugins/markdown";
import * as graphql from "prettier/plugins/graphql";

const plugins = [babel, estree, html, postcss, typescript, yaml, markdown, graphql];

const parserByLanguage = Object.freeze({
  html: "html", css: "css", javascript: "babel", jsx: "babel",
  typescript: "typescript", tsx: "typescript", json: "json",
  yaml: "yaml", markdown: "markdown", graphql: "graphql"
});

export const prettierLanguages = Object.freeze(Object.keys(parserByLanguage));

/** Format an embedded source block with Prettier 3 standalone. */
export async function formatWithPrettier(language, source, options = {}) {
  const parser = parserByLanguage[language];
  if (!parser) throw new RangeError("No built-in Prettier parser for " + language + ".");
  return prettier.format(source, {
    parser, plugins,
    tabWidth: options.tabWidth ?? options.indent ?? 2,
    useTabs: options.useTabs ?? false,
    printWidth: options.printWidth ?? 100,
    singleQuote: options.singleQuote ?? true,
    semi: options.semi ?? true,
    trailingComma: options.trailingComma ?? "all",
    endOfLine: options.endOfLine ?? "lf"
  });
}
