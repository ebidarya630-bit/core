# AXT CORE

CORE is the minimal language kernel maintained by AXT.

- Source extension: `.xtcr`
- Conventional entry file: `axtcore.xtcr`
- Source identity: one `<core>` document
- External text integration: CXP / COXTEX
- Optional text styling layer: XOXE, enabled with `import xoxe cxp`

## Current kernel scope

The kernel currently has one responsibility: resolve named COXTEX text entries requested by a CORE source file.

A COXTEX entry is always stored in a file named `txt.xtcr`. Its first declaration identifies the content:

```text
name = html txt

Welcome to my website!
# This is a COXTEX comment.
```

A CORE file can opt into XOXE styling and request content by name:

```xml
<core>
  import xoxe cxp
  import html txt
</core>
```

The directory containing the entry is not part of its public name. Multiple entries may therefore use the same physical filename in separate directories.

## JavaScript API

```js
import { loadCore } from "@axt/core";

const result = await loadCore(source, {
  roots: ["./content"]
});

console.log(result.imports["html txt"]);
```

The host supplies the COXTEX search roots. CORE does not search arbitrary locations or access the network. The `xoxe cxp` statement enables the XOXE authoring extension; it is not itself a COXTEX content name.

### Local font loading

When XOXE is enabled, CORE reads font imports from each imported COXTEX text block. The host provides `assetRoots` separately from COXTEX `roots`:

```text
<xoxe>
  import font "assets/fonts/AXT-Sans.woff2" as axt-sans
  <text>
    value = "AXT CORE"
    font = axt-sans
  </text>
</xoxe>
```

```js
const result = await loadCore(source, {
  roots: ["./content"],
  assetRoots: ["./project"]
});

console.log(result.xoxe.css);
```

The loader reads local `.woff2`, `.woff`, `.ttf`, and `.otf` files, converts them to data URLs, and returns browser-ready `@font-face` CSS in `result.xoxe.css`. It rejects missing/ambiguous files, duplicate aliases, unsupported formats, oversized fonts, and paths outside approved asset roots. Each font is limited to 10 MiB. This loads and registers fonts; the full XOXE text-style parser and visual renderer are still separate work.

## Not included

This repository intentionally does not include the previous runtime tags, variables, expressions, conditions, exports, generic module loader, or web compiler. The language will grow from this kernel only after its foundations are agreed and implemented.

## Development

Requires Node.js 20 or newer.

```bash
npm test
```

## Identity

CORE is developed by AXT. The official extension remains `.xtcr`, and the conventional entry file remains `axtcore.xtcr`.
