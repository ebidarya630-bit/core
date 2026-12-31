# AXT CORE

CORE is AXT's minimal source-language kernel. Its CXP integration is split into two clear layers:

- **CXP / COXTEX:** the simple content layer. A content author declares a public name and writes plain text. No styling code is required.
- **XOXE CXP:** the programming and rendering engine. XOXE owns the advanced text system, input declarations, functions, state updates, validation, font loading, transforms, and output generation.

The official one-word pronunciation of **XOXE** is **کوکس** (Latin phonetic spelling: **COXE**).

## File conventions

- CORE source extension: \`.xtcr\`
- Conventional CORE entry: \`axtcore.xtcr\`
- Every COXTEX content entry: \`txt.xtcr\`
- Every XOXE block uses the same \`<xoxe>...</xoxe>\` tags and declares its owner with \`section = cxp\`.

A simple COXTEX entry:

\`\`\`text
name = html txt

Welcome to my website!
# COXTEX comments are removed from imported content.
\`\`\`

A CORE file opts into XOXE separately:

\`\`\`xml
<core>
  import xoxe cxp
  import html txt
</core>
\`\`\`

Without \`import xoxe cxp\`, the imported content remains plain text. With it, XOXE compiles the XOXE blocks embedded in the imported content.

## XOXE CXP language

A complete basic XOXE text block:

\`\`\`text
<xoxe>
  section = cxp

  <text>
    value = "Build the future with AXT CORE"
    font = axt-sans
    size = 30px
    weight = 800
    color = "#08FFC8"
    align = center
    letter-spacing = 1px
    line-height = 1.3
    <word value="AXT" material="metallic" material-color="#08FFC8" />
  </text>
</xoxe>
\`\`\`

### Typography and spacing

XOXE supports font family and local font aliases, size, weight, italic, stretch, color, background, opacity, text transform, decoration, letter spacing, word spacing, line height, alignment, direction, margin, padding, individual side spacing, border radius, border, outline, text shadow, and box shadow.

### Shape, depth, and transforms

The text engine supports horizontal/vertical scaling (\`scaleX\`, \`scaleY\`), rotation (\`rotate\`, \`rotateX\`, \`rotateY\`, \`rotateZ\`), skew (\`skewX\`, \`skewY\`), perspective, depth shadow, and curved text on an SVG path. These can be applied to a text block or an individual \`<word>\` / \`<char>\`.

\`\`\`text
<xoxe>
  section = cxp
  <text>
    value = "AXT DIMENSION"
    size = 34px
    perspective = 700px
    rotatex = 18deg
    rotatey = -12deg
    depth = 5px
    scaleX = 1.15
    <word value="DIMENSION" curve="42px" />
  </text>
</xoxe>
\`\`\`

\`curve\` creates actual path-based curved text. It is not a simple skew or rotation. \`scaleX\` and \`scaleY\` independently stretch or compress each axis.

### Gradients and materials

\`gradient\` accepts a CSS linear, radial, or conic gradient. The material system includes \`flat\`, \`metallic\`, \`glow\`, \`glass\`, \`liquid\`, \`wood\`, \`stone\`, \`paper\`, and \`fabric\`. These are visual rendering treatments, not physical simulations.

\`\`\`text
<word value="AXT" gradient="linear-gradient(90deg,#08FFC8,#ffffff,#087f70)" />
<word value="CORE" material="glass" />
\`\`\`

### Fonts

\`\`\`text
<xoxe>
  section = cxp
  import font "assets/fonts/AXT-Sans.woff2" as axt-sans
  <text>
    value = "AXT CORE"
    font = axt-sans
  </text>
</xoxe>
\`\`\`

The host passes approved \`assetRoots\`. XOXE supports \`.woff2\`, \`.woff\`, \`.ttf\`, and \`.otf\`; it returns \`@font-face\` CSS. It rejects unsafe paths, missing or ambiguous files, duplicate aliases, unsupported formats, and fonts larger than 10 MiB.

### Word and character styling

\`\`\`text
<text>
  value = "Build with AXT CORE"
  <word value="AXT" color="#08FFC8" weight="900" />
  <char value="C" rotate="-8deg" color="#ffffff" />
</text>
\`\`\`

\`<word>\` and \`<char>\` apply local styles to the supplied token or character. The engine escapes text and validates style values before emitting HTML/SVG.

### Inputs, functions, and updates

XOXE can declare typed input state and safe functions. Function bodies currently support explicit \`set\` and \`update\` statements. Values can be referenced with \`$name\`; arbitrary JavaScript is never evaluated.

\`\`\`text
<xoxe>
  section = cxp
  <input name="headline" type="text" value="AXT" />
  <input name="edition" type="number" value="1" />
  <function name="revise" params="next">
    set headline = $next
    update status = ready
  </function>
</xoxe>
\`\`\`

## JavaScript API

\`\`\`js
import { loadCore, compileXOXE, runXOXE } from "@axt/core";

const result = await loadCore(source, {
  roots: ["./content"],
  assetRoots: ["./project"]
});

console.log(result.imports["html txt"]); // original plain text
console.log(result.rendered["html txt"]); // compiled HTML/SVG
console.log(result.xoxe.css); // local font-face CSS

const runtime = runXOXE(result.imports["html txt"]);
console.log(runtime.state);
console.log(runtime.call("revise", { next: "AXT CORE" }));
\`\`\`

\`compileXOXE()\` returns the compiled HTML, text outputs, declared inputs, and function definitions. \`runXOXE()\` creates input state and executes the supported safe function statements. \`loadCore()\` connects the engine to named COXTEX imports and exposes \`result.runXOXE(contentName, functionName, args)\`.

## Safety and execution model

XOXE is a language engine, not an unrestricted JavaScript evaluator. It validates style values, escapes text, limits font imports to host-approved roots, and executes only its defined function statements. The host remains responsible for inserting returned HTML/SVG and CSS into a browser document and for providing asset roots.

## Development

Requires Node.js 20 or newer.

\`\`\`bash
npm test
\`\`\`

CORE is developed by AXT. The extension remains \`.xtcr\`.
