# CORE file extension migration

AXT CORE's official file extension is **`.xtcr`**.

The former **`.core`** extension remains registered in the VS Code extension for backward compatibility. Existing source files do not need to be rewritten immediately: the CORE parser and CLI read source content and do not require a particular filename suffix.

## Recommended change for new work

- Create new files as `app.xtcr`.
- Rename old files from `app.core` to `app.xtcr` when convenient.
- Update module import paths to the new filename, for example:

```xml
<core>
  <import src="./math.xtcr" as="math"/>
</core>
```

- Use the updated examples: `examples/hello.xtcr`, `examples/expressions.xtcr`, and `examples/hello-web.xtcr`.

## Backward compatibility

The old examples ending in `.core` are intentionally retained. The VS Code language extension recognizes both suffixes, but documentation and new examples use `.xtcr`.

The extension change does not rename the language itself: it remains **AXT CORE**, and its syntax root tag remains `<core>`.
