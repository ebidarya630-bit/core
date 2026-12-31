# AXT CORE

CORE is the minimal language kernel maintained by AXT.

## XOXE pronunciation

The official one-word pronunciation of **XOXE** is **کوکس**. Its Latin phonetic spelling is **COXE**. This is the project's defined pronunciation, not a letter-by-letter reading of the characters X-O-X-E.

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

The host supplies the COXTEX search roots. CORE does not search arbitrary locations or access the network. The `import xoxe cxp` statement enables the XOXE CXP extension; it is not itself a COXTEX content name. Every XOXE block keeps the same `<xoxe>...</xoxe>` tags and declares its owner inside the block with `section = cxp`. This lets files share the same XOXE syntax while the loader routes each block to the correct section-specific XOXE kernel.

### Local font loading

When XOXE is enabled, CORE reads font imports from each imported COXTEX text block. The host provides `assetRoots` separately from COXTEX `roots`:

```text
<xoxe>
  section = cxp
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

The loader reads local `.woff2`, `.woff`, `.ttf`, and `.otf` files, converts them to data URLs, and returns browser-ready `@font-face` CSS in `result.xoxe.css`. It rejects missing/ambiguous files, duplicate aliases, unsupported formats, oversized fonts, and paths outside approved asset roots. Each font is limited to 10 MiB.

### Per-word styling

Each word can override the text's default styling with a `<word>` declaration:

```text
<xoxe>
  section = cxp
  <text>
    value = "Welcome to AXT CORE"
    font = Arial
    size = 20px
    color = "#eeeeee"

    <word value="AXT" font="axt-sans" color="#08FFC8" weight="700" />
    <word value="CORE" color="#ffffff" material="metallic" />
  </text>
</xoxe>
```

Supported per-word properties currently include font, size, weight, italic, color, background, letter-spacing, line-height, decoration, opacity, stretch, and the metallic/glow material treatments. The renderer escapes text and validates style values before returning HTML.

After `loadCore`, rendered XOXE HTML is available by COXTEX name in `result.rendered`. The host can insert that HTML into its page, and can add `result.xoxe.css` to the page stylesheet. The renderer currently supports one exact word token at a time; it does not yet support character-level ranges or nested word styling.

## Not included

This repository intentionally does not include the previous runtime tags, variables, expressions, conditions, exports, generic module loader, or web compiler. The language will grow from this kernel only after its foundations are agreed and implemented.

## Development

Requires Node.js 20 or newer.

```bash
npm test
```

## Identity

CORE is developed by AXT. The official extension remains `.xtcr`, and the conventional entry file remains `axtcore.xtcr`.
