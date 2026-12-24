# CORE Native HTML and CSS Foundations

This module introduces structured HTML and CSS authoring APIs. It does not execute raw JavaScript and does not replace the foreign-language import roadmap.

## HTML

- \`htmlText(value)\` creates an escaped text node.
- \`htmlElement(tag, attributes, children)\` creates a validated immutable element tree.
- \`htmlRender(node)\` serializes a CORE HTML tree.
- \`htmlDocument({ lang, title, head, body })\` creates a complete HTML5 document.

Event-handler attributes are rejected. Dangerous URL schemes are rejected in URL-bearing attributes. Boolean attributes use HTML presence semantics. Void elements cannot contain children.

## CSS

- \`cssRule(selector, declarations)\` creates a validated immutable CSS rule.
- \`cssRender(rules, { minify })\` serializes a rule list.

Declarations are structured data, not concatenated source fragments. Values containing rule delimiters, braces, CSS expression calls, or JavaScript schemes are rejected.

## Example

\`\`\`js
import { htmlText, htmlElement, htmlDocument, cssRule, cssRender } from "@axt/core";

const page = htmlDocument({
  title: "CORE",
  body: [htmlElement("main", { class: "card" }, [
    htmlElement("h1", {}, [htmlText("Hello from CORE")])
  ])]
});
const css = cssRender([cssRule(".card", { color: "#08FFC8", padding: "1rem" })]);
\`\`\`

These APIs are the first structured HTML/CSS foundation. Native XTCR syntax integration, style scoping, layout primitives, and the \`<imp...>\` language module system remain subsequent steps.


## Expanded native building blocks

HTML helpers: \`htmlFragment\`, \`htmlClass\`, \`htmlId\`, \`htmlMeta\`, \`htmlLink\`, \`htmlImage\`, \`htmlInput\`, \`htmlButton\`, \`htmlHeading\`, \`htmlList\`, and \`htmlTable\`.

CSS helpers: \`cssImportant\`, \`cssVariable\`, \`cssCalc\`, \`cssMedia\`, \`cssSupports\`, \`cssContainer\`, \`cssKeyframes\`, \`cssFontFace\`, \`cssLayer\`, \`cssRuleGroup\`, \`cssRenderAdvanced\`, \`cssTransition\`, \`cssGradient\`, \`cssGrid\`, and \`cssFlex\`.

The public package entry point exports these APIs, and the CORE runtime registers them as expression functions.

## CORE-native semantic and visual vocabulary

CORE 0.43 adds a distinct semantic web vocabulary. These names are CORE built-ins, not aliases for foreign-language blocks:

- Structure: `coreWebParagraph`, `coreWebSection`, `coreWebArticle`, `coreWebNavigation`, `coreWebHeader`, `coreWebFooter`, `coreWebMain`, and `coreWebAside`.
- Text and links: `coreWebStrong`, `coreWebEmphasis`, `coreWebCode`, `coreWebPreformatted`, `coreWebQuote`, and `coreWebAnchor`.
- Forms and media: `coreWebForm`, `coreWebLabel`, `coreWebSelect`, `coreWebTextarea`, `coreWebFigure`, `coreWebCaption`, `coreWebDisclosure`, `coreWebProgress`, and `coreWebMedia`.
- Visual composition: `corePaintClamp`, `corePaintMin`, `corePaintMax`, `corePaintShadow`, `corePaintBorder`, `corePaintSpace`, `corePaintTransform`, `corePaintAnimation`, `corePaintColumns`, `corePaintRatio`, `corePaintFilter`, `corePaintOutline`, and `corePaintSize`.

The new vocabulary is registered in the CORE expression runtime and exported from the package entry point. Values and child nodes pass through CORE validation before serialization. Direct declarative XTCR syntax and the user's `imp(...)` import header remain separate compiler/runtime work; they are not claimed as implemented by this API batch.

## CORE 0.44: semantic media and layout vocabulary

This batch adds 25 CORE-native builders:

- Content/media: `coreWebPicture`, `coreWebTrack`, `coreWebMeter`, `coreWebTime`, `coreWebMark`, `coreWebSmall`, `coreWebSubscript`, `coreWebSuperscript`, `coreWebListItem`, `coreWebDefinitionList`, and `coreWebAddress`.
- Layout and visual behavior: `corePaintPosition`, `corePaintDisplay`, `corePaintRadius`, `corePaintOpacity`, `corePaintDepth`, `corePaintOverflow`, `corePaintCursor`, `corePaintTypography`, `corePaintLineClamp`, `corePaintGridArea`, `corePaintFlexItem`, `corePaintBackdrop`, `corePaintResponsive`, `corePaintTransition`, and `corePaintLayer`.

The builders validate domain-specific options and return immutable CORE nodes, CSS declaration sets, or responsive rule output. They are registered in the native authoring registry and exported through the package entry point.

## 0.45 semantic controls and visual design

The next authoring layer adds structured controls and layout presets:

- Media and interaction structures: `coreWebVideo`, `coreWebAudio`, `coreWebDialog`, `coreWebSearch`, `coreWebDataList`, `coreWebOutput`, `coreWebFieldset`, `coreWebLegend`, and `coreWebOptionGroup`.
- Data presentation: `coreWebTableRow`, `coreWebTableSection`, `coreWebTable`, and `coreWebColumnGroup`.
- Safe vector graphics: `coreWebSvgShape` supports a restricted set of SVG geometry; `coreWebSvg` accepts only those shape nodes and does not permit scripts or foreign content.
- Visual vocabulary: `corePaintColor`, `corePaintBackground`, `corePaintGap`, `corePaintGridTemplate`, `corePaintGridPlacement`, `corePaintFlexFlow`, `corePaintAlign`, `corePaintJustify`, `corePaintObjectFit`, `corePaintAspectRatio`, and text/transform presets.
- Accessibility: `corePaintMotion` exposes a reduced-motion preference descriptor so renderers can honor the user's system preference.

All builders return immutable CORE nodes or structured style descriptors. They remain registered as CORE runtime functions; a browser renderer is a separate runtime milestone.


## CORE 0.46: forms and design systems

This release adds 24 CORE-native APIs:

- Form controls: `coreWebTextField`, `coreWebEmailField`, `coreWebNumberField`, `coreWebCheckbox`, `coreWebRadio`, `coreWebChoiceGroup`, `coreWebRange`, `coreWebDateField`, and `coreWebFileField`.
- Form composition and validation: `coreWebFormGroup`, `coreWebFormActions`, `coreWebErrorMessage`, `coreWebValidation`, and `coreWebFormState`.
- Responsive and design-system primitives: `corePaintBreakpoint`, `corePaintFluidType`, `corePaintContainer`, `corePaintTheme`, `corePaintThemeTokens`, `corePaintPalette`, `corePaintSpacingScale`, `corePaintTypeScale`, `corePaintFocusRing`, and `corePaintElevation`.

Inputs are built with safe attribute handling, generated IDs where needed, and semantic labels. Validation and form-state APIs return immutable descriptors; they do not pretend to run browser-side event handling yet. All APIs are available through the runtime registry and package exports.


## CORE 0.47: interaction vocabulary

This release adds ten APIs: `coreWebAction`, `coreWebEvent`, `coreWebState`, `coreWebToggle`, `coreWebTabs`, `coreWebAccordion`, `coreWebToast`, `coreWebTooltip`, `coreWebMenu`, and `coreWebPopover`. Actions and events are serializable descriptors with allowlisted names. UI builders produce semantic HTML with accessibility roles and safe text/attribute handling. Browser-side event dispatch and live state updates remain a separate runtime milestone.


## CORE 0.48: CSS behavior, responsive queries, and motion

This batch adds 12 APIs: `corePaintStateRule`, `corePaintPseudoRule`, `corePaintMediaQuery`, `corePaintContainerQuery`, `corePaintReducedMotion`, `corePaintKeyframes`, `corePaintAnimationPreset`, `corePaintTransitionPreset`, `corePaintScrollSnap`, `corePaintGridAutoFlow`, `corePaintTextWrap`, and `corePaintColorScheme`. These helpers create structured CSS rules or validated declarations using CORE's existing CSS safety layer.


## CORE 0.49: semantic HTML and accessibility components

This release adds 13 builders: `coreWebHeading`, `coreWebButton`, `coreWebImage`, `coreWebOrderedList`, `coreWebUnorderedList`, `coreWebBreadcrumbs`, `coreWebCard`, `coreWebBadge`, `coreWebCallout`, `coreWebDivider`, `coreWebSkipLink`, `coreWebVisuallyHidden`, and `coreWebBlockquote`. These produce semantic HTML nodes through the existing safe serializer; text is escaped and URL-bearing attributes are validated.


## CORE 0.50: expanded native form controls

This release adds 14 APIs: `coreWebInputField`, `coreWebPasswordField`, `coreWebSearchField`, `coreWebTelephoneField`, `coreWebUrlField`, `coreWebColorField`, `coreWebTimeField`, `coreWebMonthField`, `coreWebWeekField`, `coreWebDateTimeField`, `coreWebHiddenField`, `coreWebSubmitButton`, `coreWebResetButton`, and `coreWebRequiredMark`. The generic field accepts only a controlled set of input types, and labelled controls generate stable explicit label/input associations.


## CORE 0.51: typography and CSS control vocabulary

This release adds 15 helpers: `corePaintFontFamily`, `corePaintFontWeight`, `corePaintLineHeight`, `corePaintTextTransform`, `corePaintTextIndent`, `corePaintListStyle`, `corePaintBorderStyle`, `corePaintBoxSizing`, `corePaintObjectPosition`, `corePaintScrollBehavior`, `corePaintPointerEvents`, `corePaintUserSelect`, `corePaintVisibility`, `corePaintZIndex`, and `corePaintOutlineOffset`. Each helper validates its domain and returns immutable CSS declarations.


## CORE 0.52: structured tables and semantic text

This release adds 14 APIs: `coreWebTableCell`, `coreWebTableHeaderCell`, `coreWebTableCaption`, `coreWebTableHead`, `coreWebTableBody`, `coreWebTableFoot`, `coreWebDataTable`, `coreWebAbbreviation`, `coreWebKeyboard`, `coreWebSample`, `coreWebVariable`, `coreWebRuby`, `coreWebWordBreak`, and `coreWebLineBreak`. Table composition uses CORE row/section nodes and validates header scope values for accessibility.


## CORE 0.53: grid and flex layout controls

This release adds 11 helpers: `corePaintFlexBasis`, `corePaintFlexGrow`, `corePaintFlexShrink`, `corePaintFlexOrder`, `corePaintAlignSelf`, `corePaintJustifySelf`, `corePaintPlaceItems`, `corePaintGridAutoRows`, `corePaintGridAutoColumns`, `corePaintGridTemplateAreas`, and `corePaintPlaceContent`. The helpers validate sizing values, alignment keywords, integer ordering, and equal-width named grid rows.


## CORE 0.54: HTML component safety hardening

This maintenance release corrects class composition for reusable components and enforces semantic type/title attributes for hidden fields, submit/reset buttons, and required markers. Regression tests cover conflicting caller attributes.


## CORE 0.55: modern CSS authoring

- `corePaintProperty(name, syntax, inherits, initialValue)` emits a validated typed `@property` registration.
- `corePaintScope(startSelector, endSelector, rules)` creates a scoped CSS block from validated CORE CSS rules.
- `corePaintStartingStyle(rules)` creates an `@starting-style` block for entry transitions.

The registered-property grammar is allowlisted, property names are validated, and initial values pass through CORE's CSS value checks. Scoped and starting-style blocks accept structured `cssRule` results rather than raw CSS strings.


## CORE 0.56: advanced CSS and HTML primitives

CSS additions: `corePaintPage`, `corePaintCounterStyle`, `corePaintScrollTimeline`, `corePaintTimelineScope`, `corePaintViewTransition`, `corePaintAnchorName`, `corePaintPositionAnchor`, `corePaintPositionArea`, and `corePaintPositionTry`. These produce validated at-rules or immutable CSS declaration objects for modern pagination, counters, scroll-driven animation, view transitions, and anchor positioning.

HTML additions: `coreWebSource`, `coreWebCanvas`, `coreWebMap`, `coreWebArea`, `coreWebData`, `coreWebSlot`, and `coreWebTemplate`. Canvas dimensions, image-map geometry, slot names, and media URLs are validated before HTML nodes are created.


## CORE 0.57: typography, containment, and semantic HTML

Added CSS helpers for containment, content visibility, overscroll, scroll spacing, multicolumn rules, hyphenation, OpenType features, variable-font axes, text emphasis, masks, and clip paths. Added HTML builders for hgroup, bidirectional isolation/override, citations, revision semantics, disclosure summaries, option groups, and ruby annotations. Each helper validates its input and returns structured CORE data or HTML nodes.


## CORE 0.58: layout, scrolling, text flow, and structural HTML

CSS additions: corePaintCaretColor, corePaintAccentColor, corePaintAppearance, corePaintResize, corePaintScrollSnapType, corePaintScrollSnapAlign, corePaintScrollSnapStop, corePaintTextDecorationThickness, corePaintTextUnderlineOffset, corePaintShapeOutside, corePaintMaskMode, corePaintMaskComposite, corePaintColumnFill, corePaintBreakInside, corePaintBreakBefore, corePaintBreakAfter, corePaintScrollbarGutter, corePaintScrollbarWidth, corePaintScrollbarColor, corePaintWritingMode, corePaintTextOrientation, corePaintTabSize, corePaintLineBreak, corePaintTextRendering. These cover scroll snapping, decoration, masks, columns, fragmentation, scrollbars, writing modes, and text rendering. Keyword-driven properties use explicit allowlists; free-form CSS values pass through the shared CSS safety validator.

HTML additions: coreWebSpan, coreWebDfn, coreWebNoScript, coreWebHorizontalRule, coreWebBreak, coreWebWordBreakOpportunity. These create validated semantic containers, no-script fallback content, and safe void elements with no child content.


## CORE 0.59: typography, text shaping, and embedded content

Added CSS APIs: corePaintTextDecorationColor, corePaintTextDecorationStyle, corePaintTextDecorationSkipInk, corePaintTextUnderlinePosition, corePaintTextAlignLast, corePaintTextJustify, corePaintWordBreakMode, corePaintOverflowWrap, corePaintDirection, corePaintUnicodeBidi, corePaintFontKerning, corePaintFontOpticalSizing, corePaintFontSynthesis, corePaintFontVariantLigatures, corePaintFontVariantCaps, corePaintFontVariantNumeric, corePaintFontVariantEastAsian, corePaintTextCombineUpright, corePaintColumnSpan, corePaintColumnWidth, corePaintColumnCount, corePaintColumnGap, corePaintBoxDecorationBreak, corePaintHyphenateCharacter, corePaintHyphenateLimitChars, corePaintInitialLetter. These cover decoration styling, bidi and line wrapping, font synthesis and variants, text combination, multicolumn sizing, fragmentation decoration, hyphenation, and initial-letter behavior. Enumerated values are allowlisted; free-form values use the shared CSS safety validator.

Added HTML APIs: coreWebDataTerm, coreWebDataDescription, coreWebFigureCaption, coreWebIframe, coreWebEmbed, coreWebObject, coreWebParameter, coreWebH1, coreWebH2, coreWebH3, coreWebH4, coreWebH5, coreWebH6. They cover definition terms/descriptions, figure captions, accessible embedded content, object parameters, and explicit heading levels h1-h6. Iframes require a non-empty accessible title and all embedded URLs pass the URL safety validator.


## CORE 0.60: typography and SVG graphics

Added 30 CSS presentation helpers for text stroke, font selection and alternates, whitespace collapsing, text wrapping, vertical alignment, SVG fill/stroke geometry, opacity, vector effects, baselines, and paint order. Numeric opacity values are restricted to the inclusive 0-1 range; enum-driven SVG properties use explicit allowlists. Added `coreWebRubyParenthesis` and `coreWebQuotation` for ruby fallback parentheses and inline quotations.


## CORE 0.61: motion, transforms, and semantic content

Added 25 CSS helpers for transition timing and behavior, animation lifecycle controls, independent 2D/3D transform properties, and text emphasis styling/placement. Added 16 semantic HTML builders for search landmarks, disclosure, ruby annotations, definition lists, quotations, code/preformatted content, keyboard and sample output, variables, abbreviations, revisions, and time elements. Discrete enum values and numeric animation iteration counts are validated before serialization.
