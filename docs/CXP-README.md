# AXT CXP-Core

CXP is AXT's advanced text-file system. It is designed for creating, organizing, resolving, processing, and presenting professional text content. It is not merely a plain-text import feature.

## Architecture

- CXP is the integrated advanced text subsystem inside AXT CORE.
- COXTEX defines how CXP text entries are stored and named. Each entry is physically stored as txt.xtcr; its public name is declared inside the file.
- XOXE CXP is the advanced text programming and rendering engine. It provides typography, text shaping, style trees, animation, local fonts, input bindings, safe functions, and HTML/SVG output.
- CORE is the unified source-language kernel and advanced text system. COXTEX and XOXE are built into CORE. XOXE blocks are written directly inside the single `<core>` root, and `section = cxp` identifies the CXP-owned block.

## Repositories

- AXT CORE: https://github.com/ebidarya630-bit/core
- This repository: the complete CORE kernel, including COXTEX and XOXE.

## XOXE pronunciation

The official one-word pronunciation of XOXE is کوکس, written phonetically in Latin characters as COXE. Read it as one complete word, not letter by letter.

## COXTEX entry

    name = hero heading

    Welcome to AXT.

The file must be named txt.xtcr. Its directory does not define the public name.

## XOXE CXP text

    <xoxe>
      section = cxp
      <text>
        value = "Build the future with AXT CORE"
        font = Arial
        size = 30px
        weight = 800
        color = "#08FFC8"
        align = center
        <word value="AXT" material="metallic" />
      </text>
    </xoxe>

The same <xoxe>...</xoxe> tags are used across sections. The section = cxp declaration identifies the owner.

## Advanced capabilities

- Typography, font aliases, spacing, layout, borders, outlines and shadows.
- Gradients and visual material treatments.
- Rotation, skew, scaling, perspective, depth effects and curved SVG text.
- Whole-word matching and styling.
- Character ranges indexed by grapheme clusters, including joined emoji and combining marks.
- Nested style trees with inherited parent styles and child overrides.
- Custom SVG paths and animation timelines/keyframes.
- Text, number and boolean input controls with generated browser event wiring.
- State updates and re-rendering through restricted set and update functions.
- Local font loading with path containment and size checks.

General-purpose conditionals, loops and arbitrary JavaScript are intentionally excluded. They are not text-processing capabilities.

Implementation boundary: 2D text effects use generated HTML/SVG/CSS. XOXE also supports real 3D text meshes through its optional Three.js adapter and physically based rendering (PBR) material presets. PBR describes surface appearance; it is not a physical simulation of liquid flow, deformation, or fracture. Automated tests validate generated output and runtime behavior; they do not replace visual testing across browsers.

## JavaScript API

    import { resolveCXP, compileXOXE, runXOXE } from "@axt/core";

    const text = await resolveCXP("hero heading", ["./content"]);
    const compiled = compileXOXE(text);
    const runtime = runXOXE(text);

compileXOXE returns HTML/SVG, output metadata, input declarations, function definitions, animation CSS, and a restricted browser binding script. The host is responsible for inserting the output and executing the generated binding script where browser interaction is required.

## Tests

Run with Node.js 20 or newer using npm test. GitHub Actions runs the test suite on pushes and pull requests.

## Learning guide

For detailed explanations, examples, and exercises, read the CXP learning guide at examples/COXTEX/cxp-learning-guide/txt.xtcr.

## License

This project is released under the MIT License. See [LICENSE](./LICENSE).


## Real 3D text and PBR materials

XOXE CXP can now describe extruded 3D text meshes and compile them into validated mesh descriptors. The runtime adapter creates actual Three.js `ExtrudeGeometry` meshes and `MeshPhysicalMaterial` surfaces. Three.js is injected by the host rather than bundled as a mandatory dependency.

```text
<xoxe>
  section = cxp
  <mesh
    id="axt-logo"
    text="AXT"
    font="axt-display"
    size="1.4"
    depth="0.32"
    bevel="0.035"
    material="metal"
    color="#08FFC8"
    roughness="0.22"
    metalness="0.95"
    rotation="0, -12, 0"
  />
</xoxe>
```

```js
import { compileXOXE, createXOXE3D, mountXOXE3D } from "@axt/core";
import * as THREE from "three";
// Load a Three.js Font with FontLoader from three/addons/loaders/FontLoader.js.
const compiled = compileXOXE(source);
const descriptor = compiled.meshes[0];
const object3D = createXOXE3D(THREE, loadedFont, descriptor);
const mounted = mountXOXE3D(container, THREE, loadedFont, descriptor);
```

Supported PBR presets: `standard`, `metal`, `glass`, `stone`, `wood`, `ceramic`, `fabric`, and `liquid`. Presets set physically based roughness, metalness, transmission, clearcoat, sheen and index-of-refraction parameters where appropriate. Optional texture maps can be supplied through `materialMaps`. Glass and liquid benefit from an environment map and a renderer configured for transmission.

The mesh `font` alias resolves to a host-provided Three.js Font object loaded with `FontLoader` (typeface JSON). This is separate from the WOFF/TTF CSS font aliases used for 2D text. The host supplies Three.js and the loaded 3D font. `mountXOXE3D` creates a lit WebGL scene, sizes it to the container, observes resize changes, and returns a disposable renderer handle. Call `dispose()` when the view is removed.
