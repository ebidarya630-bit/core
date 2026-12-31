# AXT CORE

**CORE** is a tag-based programming language designed by **AXT** for web pages, user interfaces, interactive widgets, and multi-file projects.

- Official source extension: `.xtcr`
- Default project entry file: `axtcore.xtcr`
- Syntax style: English, tag-based
- Reference implementation: JavaScript (ES modules)
- Project owner: AXT

CORE source uses a readable document structure. Its own tags describe program behavior, while embedded language blocks can carry HTML, CSS, and JavaScript.

## Quick start

Requirements: Node.js 20 or newer.

```bash
npm install
npm test
npm link
core check axtcore.xtcr
core run axtcore.xtcr
core web axtcore.xtcr --output dist/index.html
```

## A first CORE program

```xml
<core>
  <let name="message" value="'Hello from AXT CORE!'"/>
  <emit value="{{ message }}"/>
</core>
```

Save it as `axtcore.xtcr`.

## Multi-file projects

CORE supports explicit, host-controlled module loading. The entry file can import another `.xtcr` file:

```xml
<core>
  <import src="./modules/greeting.xtcr" as="greeting"/>
  <emit value="{{ greeting.message }}"/>
</core>
```

A module exports selected values:

```xml
<core>
  <let name="message" value="'Hello from a second file!'"/>
  <export name="message"/>
</core>
```

The host resolves module paths. CORE does not gain unrestricted filesystem or network access.

## Web blocks

```xml
<core>
  <html>
    <main>
      <h1>Welcome to CORE</h1>
      <p>A web page authored with AXT CORE.</p>
    </main>
  </html>
  <css>
    body { font-family: system-ui; }
    main { max-width: 48rem; margin: 4rem auto; }
  </css>
</core>
```

Use `core web axtcore.xtcr --output dist/index.html` to compile the web blocks into a static HTML document. This first clean foundation compiles HTML and CSS blocks; JavaScript blocks are preserved in the generated page.

## Language identity

CORE remains a tag-based language. The official extension is **`.xtcr`**, and the conventional entry file is **`axtcore.xtcr`**. The project keeps its original AXT identity and mint language color proposal **`#08FFC8`**.

## Project structure

- `src/`: parser, runtime, module loader, and web compiler
- `bin/`: command-line interface
- `docs/`: language and project guides
- `examples/`: complete multi-file projects
- `tests/`: automated tests

## Current scope

This repository is the clean, maintainable CORE foundation. It implements the documented core tags, explicit multi-file imports/exports, and a basic web compiler. Advanced language features should be added through documented, tested increments instead of being claimed before they exist.

## License

MIT. See [LICENSE](LICENSE).
