import test from "node:test";
import assert from "node:assert/strict";
import { formatMci, getMciLanguages, registerMciFormatter } from "../src/mci.js";
import { parse } from "../src/parser.js";

test("parses positional MCI selection with or without slash", () => {
  const ast = parse('<core><mci "all"/></core>');
  assert.equal(ast.children[0].children[0].attributes.target, "all");
  const compact = parse('<core><mci "all"></core>');
  assert.equal(compact.children[0].children[0].selfClosing, true);
});

test("MCI removes its directive and formats all built-in language blocks", async () => {
  const source = '<core><mci "all"><json>{"x":1}</json><javascript>const x={a:1}</javascript><css>.box{color:red}</css></core>';
  const result = await formatMci(source);
  assert.ok(!result.code.includes("<mci"));
  assert.ok(result.code.includes('"x": 1'));
  assert.ok(result.code.includes("const x = { a: 1 };"));
  assert.ok(result.code.includes(".box {"));
  assert.deepEqual(result.formatted, ["json", "javascript", "css"]);
  assert.deepEqual(result.skipped, []);
});

test("MCI can select one language and preserves other blocks", async () => {
  const source = '<core><mci "json"><json>{"a":1}</json><python>print(  1 )</python></core>';
  const result = await formatMci(source);
  assert.ok(result.code.includes('"a": 1'));
  assert.ok(result.code.includes("print(  1 )"));
  assert.deepEqual(result.formatted, ["json"]);
  assert.deepEqual(result.skipped, []);
});

test("all selection reports languages without a formatter without changing them", async () => {
  const source = '<core><mci "all"><powershell>Write-Output 1</powershell><assembly>MOV RAX, RBX</assembly><wgsl>@vertex fn vs() {}</wgsl></core>';
  const result = await formatMci(source);
  assert.ok(result.code.includes("<powershell>Write-Output 1</powershell>"));
  assert.ok(result.code.includes("<assembly>MOV RAX, RBX</assembly>"));
  assert.ok(result.code.includes("<wgsl>@vertex fn vs() {}</wgsl>"));
  assert.deepEqual(result.skipped.map(item => item.language), ["powershell", "assembly", "wgsl"]);
});

test("custom synchronous and asynchronous formatters can be registered", async () => {
  const unregisterPy = registerMciFormatter("py", code => code.trim());
  const unregisterRust = registerMciFormatter("rust", async code => code.trim());
  try {
    const result = await formatMci('<core><mci "all"><python>  print(1)  </python><rust>  fn main(){}  </rust></core>');
    assert.ok(result.code.includes("<python>print(1)</python>"));
    assert.ok(result.code.includes("<rust>fn main(){}</rust>"));
    assert.deepEqual(result.formatted, ["python", "rust"]);
  } finally {
    unregisterPy();
    unregisterRust();
  }
});

test("invalid embedded source is reported and left unchanged", async () => {
  const source = '<core><mci "all"><json>{bad json}</json></core>';
  const result = await formatMci(source);
  assert.ok(result.code.includes("{bad json}"));
  assert.equal(result.skipped[0].language, "json");
});

test("MCI-looking text inside foreign source is not treated as a directive", async () => {
  const source = '<core><powershell>Write-Output \'<mci "all"/>\'</powershell><json>{"a":1}</json></core>';
  const result = await formatMci(source);
  assert.ok(result.code.includes('<mci "all"/>'));
  assert.ok(result.code.includes('"a": 1'));
  assert.deepEqual(result.formatted, ["json"]);
});

test("options can select languages without an in-source directive", async () => {
  const result = await formatMci('<core><json>{"v":1}</json><css>.a{color:blue}</css></core>', { languages: ["json"] });
  assert.deepEqual(result.formatted, ["json"]);
  assert.ok(result.code.includes(".a{color:blue}"));
});

test("HTML, TypeScript, YAML, Markdown, and GraphQL are formatted", async () => {
  const cases = [
    ["html", "<div><span>Hello</span></div>", "<div>"],
    ["typescript", "const answer:number=42", "const answer: number = 42;"],
    ["yaml", "name: CORE\nitems: [one, two]", "items:"],
    ["markdown", "# Hello\n\nA   paragraph.", "# Hello"],
    ["graphql", "query{user{id name}}", "query"]
  ];
  for (const [language, code, expected] of cases) {
    const result = await formatMci('<core><' + language + '>' + code + '</' + language + '></core>');
    assert.ok(result.code.includes(expected), language + " should be formatted");
    assert.deepEqual(result.formatted, [language]);
  }
});

test("all selection is case-insensitive", async () => {
  const result = await formatMci('<core><mci "ALL"><json>{"a":1}</json></core>');
  assert.deepEqual(result.formatted, ["json"]);
});

test("built-in formatter registry includes web and data languages", () => {
  const languages = getMciLanguages();
  for (const language of ["html", "css", "javascript", "typescript", "json", "yaml", "markdown", "graphql"]) {
    assert.ok(languages.includes(language), language + " formatter should be registered");
  }
});

test("expanded built-in registry includes additional framework and data languages", () => {
  const languages = getMciLanguages();
  for (const language of [
    "angular", "vue", "less", "scss", "flow", "json5", "jsonc", "mdx",
    "php", "xml", "java", "bash", "dockerfile",
    "sql", "svelte", "toml", "zig", "wgsl", "protobuf"
  ]) {
    assert.ok(languages.includes(language), language + " formatter should be registered");
  }
});

test("MCI formats PHP, XML, SQL, TOML, and Java through installed plugins", async () => {
  const cases = [
    ["php", "<?php $x=1; echo $x;", "<?php"],
    ["xml", "<root><item>CORE</item></root>", "<root>"],
    ["sql", "select id,name from users where active=true", "select"],
    ["toml", 'name="CORE"\n[app]\nversion="0.7"', "[app]"],
    ["java", "class Hello{void run(){System.out.println(\"CORE\");}}", "class Hello"],
    ["bash", "if true;then echo hello;fi", "echo"],
    ["dockerfile", "FROM node:20\nRUN npm install", "FROM"],
    ["svelte", "<script>let count=0</script><button>{count}</button>", "<button>"],
    ["python", "def add(a,b):\n return a+b", "def add"],
    ["rust", "pub fn add(a:i32,b:i32)->i32{a+b}", "pub fn add"],
    ["go", "package main\nfunc main(){println(\"CORE\")}", "func main"],
    ["cpp", "int main(){int x=1;return x;}", "int main"],
    ["ruby", "class A\ndef run\n@x=1\nend\nend", "class A"],
    ["kotlin", "fun main(){println(\"CORE\")}", "fun main"],
    ["swift", "func greet(){print(\"CORE\")}", "func greet"],
    ["csharp", "class A{void Run(){Console.WriteLine(\"CORE\");}}", "class A"],
    ["c", "int main(){return 0;}", "int main"],
    ["objectivec", "@interface A @end", "@interface A"],
    ["lua", "local x={a=1,b=2}", "local x"],
    ["astro", "---\nconst name='CORE'\n---\n<h1>{name}</h1>", "<h1>"],
    ["jinja", "<ul>{% for item in items %}<li>{{item}}</li>{% endfor %}</ul>", "<ul>"],
    ["twig", "<ul>{% for item in items %}<li>{{ item }}</li>{% endfor %}</ul>", "<ul>"],
    ["zig", 'const std=@import("std");pub fn main()!void{std.debug.print("CORE",.{});}', "pub fn main"],
    ["protobuf", 'syntax="proto3";message Person{string name=1;int32 age=2;}', "message Person"],
  ];
  for (const [language, code, expected, options = {}] of cases) {
    const result = await formatMci("<core><" + language + ">" + code + "</" + language + "></core>", options);
    assert.ok(result.code.includes(expected), language + " should be formatted");
    assert.deepEqual(result.formatted, [language], language + " formatter skipped: " + JSON.stringify(result.skipped));
    assert.deepEqual(result.skipped, []);
  }
});
