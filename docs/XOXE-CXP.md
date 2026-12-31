# XOXE CXP

XOXE is CORE's built-in advanced text programming and rendering engine. XOXE blocks are written directly inside the single <core> root.

## Architecture

- CXP is AXT's advanced text-file system.
- COXTEX stores named text entries in files physically named txt.xtcr.
- XOXE CXP compiles and renders advanced text content.
- CORE parses its source, resolves COXTEX imports, and compiles its built-in XOXE blocks.

The CORE runtime resolves COXTEX imports and compiles XOXE blocks as part of loading the same CORE source.

## Official name and pronunciation

XOXE is pronounced as one complete word: کوکس. Its Latin phonetic spelling is COXE.

## Ownership marker and common tags

Every section uses the same opening and closing tags:

    <xoxe>
      section = cxp
      ...
    </xoxe>

The section declaration identifies the section-specific XOXE kernel. The tag names do not change between sections or file types.

## Example

    <xoxe>
      section = cxp
      <text>
        value = "Build the future with AXT CORE"
        font = Arial
        size = 30px
        weight = 800
        color = "#08FFC8"
        align = center
        <word value="AXT" color="#08FFC8" weight="900" />
      </text>
    </xoxe>

## Implemented capabilities

### Typography and layout

Font family and aliases, size, weight, italic, stretch, color, background, opacity, text transform, letter spacing, word spacing, line height, alignment, direction, margin, padding, border, outline, decoration, text shadow and box shadow.

### Shapes, depth and transforms

Rotation, skew, independent X/Y scaling, perspective, depth shadow, SVG text curves, and validated custom SVG paths.

These text transforms are CSS/SVG based. Separate <mesh /> declarations create real 3D geometry through the optional Three.js adapter.

### Gradients and materials

Linear, radial and conic gradients. Visual material presets include flat, metallic, glow, glass, liquid, wood, stone, paper and fabric. These are CSS treatments, not physical simulations.

### Whole words, characters and nested style trees

The word token matches standalone occurrences of a value. Character ranges use zero-based, end-exclusive grapheme indexes.

Example text: A👨‍👩‍👧‍👦éZ
A character range from 1 to 2 styles the family emoji as one grapheme cluster.

Nested styles inherit parent declarations and override them locally. For example, an outer style can set color and weight while an inner style overrides the color and weight of just its own text.

### Local font imports

    <xoxe>
      section = cxp
      import font "assets/fonts/AXT-Sans.woff2" as axt-sans
      <text>
        value = "AXT CORE"
        font = axt-sans
      </text>
    </xoxe>

Supported formats: .woff2, .woff, .ttf, .otf. The host supplies approved assetRoots. Path traversal, missing or ambiguous files, duplicate aliases, unsupported formats and files above 10 MiB are rejected.

### Inputs, functions and state

Inputs support text, number and boolean. Function bodies accept only set and update; arbitrary JavaScript, conditionals and loops are not supported. The compiler returns a browser binding script for input controls. The host must execute it to wire browser events and bound text nodes.

### Timelines

Named animation timelines support validated duration, timing, iteration count and keyframes. The compiler emits CSS @keyframes.

## JavaScript API

    import { loadCore, resolveCXP, compileXOXE, runXOXE } from "@axt/core";

    const content = await resolveCXP("hero heading", ["./content"]);
    const compiled = compileXOXE(content);
    const runtime = runXOXE(content);

The host inserts returned HTML/SVG and CSS into its output document. Browser input wiring requires executing compiled.browserScript.

## Explicit exclusions and limitations

- No general-purpose conditionals, loops or arbitrary JavaScript.
- CSS transforms and shadows are visual effects; <mesh /> declarations use the separate real 3D geometry adapter.
- No physical material simulation. Material names select visual CSS treatments.
- Generated markup tests do not replace visual browser testing across browsers and devices.


## Real 3D geometry and physically based materials

XOXE CXP supports self-closing `<mesh />` declarations inside a section-owned block:

```text
<xoxe>
  section = cxp
  <mesh
    id="axt-mark"
    text="AXT"
    font="axt-display"
    size="1.25"
    depth="0.3"
    bevel="0.035"
    material="metal"
    color="#08FFC8"
    roughness="0.22"
    metalness="0.95"
    rotation="0, -12, 0"
  />
</xoxe>
```

The compiler exposes validated descriptors as `compiled.meshes`. The mesh font alias resolves to a Three.js Font object loaded by FontLoader from typeface JSON. It is separate from the CSS font aliases used by 2D text. A host-provided Three.js Font and Three.js namespace are passed to `createXOXE3D(THREE, font, descriptor)` to create a real extruded glyph mesh. `mountXOXE3D(container, THREE, font, descriptor)` additionally creates a lit WebGL scene, handles container resizing, and returns a `dispose()` method for cleanup.

PBR presets include standard, metal, glass, stone, wood, ceramic, fabric and liquid. They use `MeshPhysicalMaterial` properties including roughness, metalness, transmission, thickness, IOR, clearcoat and sheen. Optional host-provided texture maps are supported. For convincing glass/liquid reflections, provide an environment map and configure the WebGL renderer for transmission.

Three.js is intentionally injected by the host instead of being bundled as a mandatory dependency. The host also loads the font and any textures. This is physically based rendering, not a physics simulation of material deformation or fluid motion.
