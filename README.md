# AXT CORE

CORE is AXT's source-language kernel. Its responsibility is to parse and validate CORE source files and their import declarations.

## File conventions

- Source extension: \`.xtcr\`
- Conventional entry file: \`axtcore.xtcr\`
- Root element: \`<core> ... </core>\`

Example:

\`\`\`xml
<core>
  import html txt
  import footer
</core>
\`\`\`

## Clear architecture boundary

**CXP is not implemented inside CORE.** COXTEX content resolution and the advanced text engine XOXE CXP are owned by the independent [AXT CXP-core repository](https://github.com/ebidarya630-bit/CXP-core).

CORE only parses the import declarations. The host/runtime is responsible for passing those declarations to CXP-core when it needs to resolve COXTEX content or compile XOXE CXP text.

The \`axtcore.xtcr\` entry file must not contain \`import xoxe cxp\`. XOXE CXP is a capability of CXP-core, not a CORE extension.

## API

\`\`\`js
import { parseCore, loadCore } from "@axt/core";

const parsed = parseCore(source);
console.log(parsed.imports);
\`\`\`

\`loadCore\` currently performs the same CORE-only parsing operation. It does not resolve COXTEX files or render text.

## Development

Requires Node.js 20 or newer.

\`\`\`sh
npm test
\`\`\`
