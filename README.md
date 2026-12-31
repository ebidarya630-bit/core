# AXT CORE

**CORE is AXT's unified source-language kernel.** COXTEX and XOXE are built-in parts of CORE, not separate packages or external extensions.

## Language structure

A CORE source file uses one root element. XOXE blocks live directly inside it:

\`\`\`xml
<core>
  import html txt

  <xoxe>
    section = cxp
    <text>
      value = "Build the future with AXT"
      size = 30px
      weight = 900
      color = "#08FFC8"
      align = center
    </text>
  </xoxe>

  <xoxe>
    section = cxp
    <text>
      value = "Professional text, native to CORE"
      size = 18px
      color = "#ffffff"
    </text>
  </xoxe>
</core>
\`\`\`

- \`<core>\` is the single source root.
- \`import name\` resolves a named COXTEX entry.
- Every XOXE block uses the same \`<xoxe> ... </xoxe>\` tags.
- \`section\` identifies which XOXE section compiler owns the block. The default section is \`cxp\`.

## Integrated subsystems

### COXTEX
Named text storage. Each entry is a UTF-8 file named \`txt.xtcr\`; its first non-empty, non-comment line declares its public name:

\`\`\`text
name = hero heading

Welcome to AXT.
\`\`\`

The host supplies allowed search roots. Missing and duplicate names produce explicit errors.

### XOXE
The built-in professional text engine supports typography, layout, gradients, visual materials, transforms, curved SVG text, word and grapheme-aware character styling, nested style trees, animation timelines, typed inputs, restricted state functions, and approved local font imports.

### XOXE 3D
The integrated 3D adapter validates text-mesh descriptors and can create real extruded text geometry with Three.js and PBR materials. Three.js and a loaded typeface font are injected by the host. This is rendering, not a physical simulation of matter.

## JavaScript API

\`\`\`js
import { loadCore, parseCore, compileXOXE } from "@axt/core";

const parsed = parseCore(source);
const project = await loadCore(source, {
  roots: ["./content"],
  assetRoots: ["./project"]
});

project.imports["hero heading"]; // resolved COXTEX source text
project.rendered["hero heading"]; // escaped text or compiled HTML/SVG
project.xoxe.html;                // default CXP section output
project.sections.cxp;             // complete compiled section metadata
project.css;                       // loaded local font-face CSS
\`\`\`

Direct subsystem exports remain available from the same package: \`resolveCXP\`, \`compileXOXE\`, \`renderXOXEText\`, \`runXOXE\`, \`loadXOXEFonts\`, \`parseXOXE3D\`, \`createXOXE3D\`, and \`mountXOXE3D\`.

CORE requires Node.js 20 or newer. Browser hosts are responsible for inserting compiled HTML/CSS, executing the generated restricted browser binding script when needed, and providing Three.js/font assets for 3D output.

## Development

\`\`\`sh
npm install
npx playwright install chromium
npm test
npm pack --dry-run
\`\`\`

All COXTEX and XOXE source modules, tests, specifications, examples, and the complete learning guide are maintained inside this repository.
