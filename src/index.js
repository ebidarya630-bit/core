import { parse } from "./parser.js";
import { validate } from "./validator.js";

export { tokenize, CoreSyntaxError } from "./lexer.js";
export { parse } from "./parser.js";
export { validate } from "./validator.js";
export { parseExpression, evaluateExpression, CoreExpressionError } from "./expression.js";
export { parseTemplate, evaluateTemplate } from "./template.js";
export { CoreRuntime, CoreRuntimeError, run, runModules } from "./runtime.js";
export { formatCore } from "./formatter.js";
export { formatMci, registerMciFormatter, getMciLanguages } from "./mci.js";

/**
 * Parse and structurally validate CORE source.
 * This API does not render UI or generate HTML/CSS/JavaScript.
 */
export function analyze(source) {
  const ast = parse(source);
  const validation = validate(ast);
  return { ast, valid: validation.valid, diagnostics: validation.errors };
}
export { CORE_STRING_FUNCTIONS } from "./strings.js";

export { CORE_BUILTIN_FUNCTIONS } from "./builtins.js";
export { CORE_PYTHON_INSPIRED_FUNCTIONS } from "./python-stdlib.js";
export { CORE_STANDARD_LIBRARY } from "./standard-library.js";

export { CORE_TYPES, parseCoreType, coreTypeOf, matchesCoreType, assertCoreType } from "./types.js";

export { parseCorePackage, satisfiesCoreVersion, resolveCorePackages } from "./packages.js";

export { evaluateExpressionAsync } from "./expression.js";
export { evaluateTemplateAsync } from "./template.js";
export { AsyncCoreRuntime, runAsync } from "./async-runtime.js";
export { CoreWebError, compileWeb, renderWeb } from "./web-runtime.js";

export { CoreWebPlatformError, CORE_WEB_FUNCTIONS, webUrlParse, webQueryGet, webQueryAll, webQueryBuild, webRouteMatch, webRequest, webHeaders, webCookieParse, webResponse } from "./web-platform.js";

export { CoreWebAuthoringError, htmlText, htmlElement, htmlRender, htmlDocument, cssRule, cssRender } from "./web-authoring.js";

export { htmlFragment, htmlClass, htmlId, htmlMeta, htmlLink, htmlImage, htmlInput, htmlButton, htmlHeading, htmlList, htmlTable, cssImportant, cssVariable, cssCalc, cssMedia, cssSupports, cssContainer, cssKeyframes, cssFontFace, cssLayer, cssRuleGroup, cssRenderAdvanced, cssTransition, cssGradient, cssGrid, cssFlex } from "./web-authoring.js";

export { coreWebParagraph, coreWebSection, coreWebArticle, coreWebNavigation, coreWebHeader, coreWebFooter, coreWebMain, coreWebAside, coreWebStrong, coreWebEmphasis, coreWebCode, coreWebPreformatted, coreWebQuote, coreWebAnchor, coreWebForm, coreWebLabel, coreWebSelect, coreWebTextarea, coreWebFigure, coreWebCaption, coreWebDisclosure, coreWebProgress, coreWebMedia, corePaintClamp, corePaintMin, corePaintMax, corePaintShadow, corePaintBorder, corePaintSpace, corePaintTransform, corePaintAnimation, corePaintColumns, corePaintRatio, corePaintFilter, corePaintOutline, corePaintSize } from "./web-authoring.js";

export { coreWebPicture, coreWebTrack, coreWebMeter, coreWebTime, coreWebMark, coreWebSmall, coreWebSubscript, coreWebSuperscript, coreWebListItem, coreWebDefinitionList, coreWebAddress, corePaintPosition, corePaintDisplay, corePaintRadius, corePaintOpacity, corePaintDepth, corePaintOverflow, corePaintCursor, corePaintTypography, corePaintLineClamp, corePaintGridArea, corePaintFlexItem, corePaintBackdrop, corePaintResponsive, corePaintTransition, corePaintLayer } from "./web-authoring.js";

export {
  coreWebVideo, coreWebAudio, coreWebDialog, coreWebSearch, coreWebDataList, coreWebOutput,
  coreWebFieldset, coreWebLegend, coreWebOptionGroup, coreWebTableRow, coreWebTableSection,
  coreWebTable, coreWebColumnGroup, coreWebSvgShape, coreWebSvg,
  corePaintColor, corePaintBackground, corePaintGap, corePaintGridTemplate, corePaintGridPlacement,
  corePaintFlexFlow, corePaintAlign, corePaintJustify, corePaintObjectFit, corePaintAspectRatio,
  corePaintTextAlign, corePaintTextDecoration, corePaintLetterSpacing, corePaintWordSpacing,
  corePaintWhiteSpace, corePaintTextOverflow, corePaintTransformOrigin, corePaintMotion
} from "./web-authoring.js";

export { coreWebTextField, coreWebEmailField, coreWebNumberField, coreWebCheckbox, coreWebRadio, coreWebChoiceGroup, coreWebRange, coreWebDateField, coreWebFileField, coreWebFormGroup, coreWebFormActions, coreWebErrorMessage, coreWebValidation, coreWebFormState, corePaintBreakpoint, corePaintFluidType, corePaintContainer, corePaintTheme, corePaintThemeTokens, corePaintPalette, corePaintSpacingScale, corePaintTypeScale, corePaintFocusRing, corePaintElevation } from "./web-authoring.js";

export { coreWebAction, coreWebEvent, coreWebState, coreWebToggle, coreWebTabs, coreWebAccordion, coreWebToast, coreWebTooltip, coreWebMenu, coreWebPopover } from "./web-authoring.js";

export { corePaintStateRule, corePaintPseudoRule, corePaintMediaQuery, corePaintContainerQuery, corePaintReducedMotion, corePaintKeyframes, corePaintAnimationPreset, corePaintTransitionPreset, corePaintScrollSnap, corePaintGridAutoFlow, corePaintTextWrap, corePaintColorScheme } from "./web-authoring.js";

export { coreWebHeading, coreWebButton, coreWebImage, coreWebOrderedList, coreWebUnorderedList, coreWebBreadcrumbs, coreWebCard, coreWebBadge, coreWebCallout, coreWebDivider, coreWebSkipLink, coreWebVisuallyHidden, coreWebBlockquote } from "./web-authoring.js";

export { coreWebInputField, coreWebPasswordField, coreWebSearchField, coreWebTelephoneField, coreWebUrlField, coreWebColorField, coreWebTimeField, coreWebMonthField, coreWebWeekField, coreWebDateTimeField, coreWebHiddenField, coreWebSubmitButton, coreWebResetButton, coreWebRequiredMark } from "./web-authoring.js";

export { corePaintFontFamily, corePaintFontWeight, corePaintLineHeight, corePaintTextTransform, corePaintTextIndent, corePaintListStyle, corePaintBorderStyle, corePaintBoxSizing, corePaintObjectPosition, corePaintScrollBehavior, corePaintPointerEvents, corePaintUserSelect, corePaintVisibility, corePaintZIndex, corePaintOutlineOffset } from "./web-authoring.js";

export { coreWebTableCell, coreWebTableHeaderCell, coreWebTableCaption, coreWebTableHead, coreWebTableBody, coreWebTableFoot, coreWebDataTable, coreWebAbbreviation, coreWebKeyboard, coreWebSample, coreWebVariable, coreWebRuby, coreWebWordBreak, coreWebLineBreak } from "./web-authoring.js";

export { corePaintFlexBasis, corePaintFlexGrow, corePaintFlexShrink, corePaintFlexOrder, corePaintAlignSelf, corePaintJustifySelf, corePaintPlaceItems, corePaintGridAutoRows, corePaintGridAutoColumns, corePaintGridTemplateAreas, corePaintPlaceContent } from "./web-authoring.js";

export { corePaintProperty, corePaintScope, corePaintStartingStyle } from "./web-authoring.js";

export { corePaintPage, corePaintCounterStyle, corePaintScrollTimeline, corePaintTimelineScope, corePaintViewTransition, corePaintAnchorName, corePaintPositionAnchor, corePaintPositionArea, corePaintPositionTry, coreWebSource, coreWebCanvas, coreWebMap, coreWebArea, coreWebData, coreWebSlot, coreWebTemplate } from "./web-authoring.js";

export { corePaintContain, corePaintContentVisibility, corePaintOverscroll, corePaintScrollMargin, corePaintScrollPadding, corePaintColumnRule, corePaintHyphens, corePaintFontFeatureSettings, corePaintFontVariationSettings, corePaintTextEmphasis, corePaintMask, corePaintClipPath, coreWebHgroup, coreWebBdi, coreWebBdo, coreWebCite, coreWebDeleted, coreWebInserted, coreWebSummary, coreWebOption, coreWebOptGroup, coreWebRubyText } from "./web-authoring.js";

export { corePaintCaretColor, corePaintAccentColor, corePaintAppearance, corePaintResize, corePaintScrollSnapType, corePaintScrollSnapAlign, corePaintScrollSnapStop, corePaintTextDecorationThickness, corePaintTextUnderlineOffset, corePaintShapeOutside, corePaintMaskMode, corePaintMaskComposite, corePaintColumnFill, corePaintBreakInside, corePaintBreakBefore, corePaintBreakAfter, corePaintScrollbarGutter, corePaintScrollbarWidth, corePaintScrollbarColor, corePaintWritingMode, corePaintTextOrientation, corePaintTabSize, corePaintLineBreak, corePaintTextRendering, coreWebSpan, coreWebDfn, coreWebNoScript, coreWebHorizontalRule, coreWebBreak, coreWebWordBreakOpportunity } from "./web-authoring.js";

export { corePaintTextDecorationColor, corePaintTextDecorationStyle, corePaintTextDecorationSkipInk, corePaintTextUnderlinePosition, corePaintTextAlignLast, corePaintTextJustify, corePaintWordBreakMode, corePaintOverflowWrap, corePaintDirection, corePaintUnicodeBidi, corePaintFontKerning, corePaintFontOpticalSizing, corePaintFontSynthesis, corePaintFontVariantLigatures, corePaintFontVariantCaps, corePaintFontVariantNumeric, corePaintFontVariantEastAsian, corePaintTextCombineUpright, corePaintColumnSpan, corePaintColumnWidth, corePaintColumnCount, corePaintColumnGap, corePaintBoxDecorationBreak, corePaintHyphenateCharacter, corePaintHyphenateLimitChars, corePaintInitialLetter, coreWebDataTerm, coreWebDataDescription, coreWebFigureCaption, coreWebIframe, coreWebEmbed, coreWebObject, coreWebParameter, coreWebH1, coreWebH2, coreWebH3, coreWebH4, coreWebH5, coreWebH6 } from "./web-authoring.js";

export { corePaintTextStroke, corePaintTextStrokeColor, corePaintTextStrokeWidth, corePaintFontStretch, corePaintFontSizeAdjust, corePaintFontVariantPosition, corePaintFontVariantAlternates, corePaintFontPalette, corePaintFontLanguageOverride, corePaintWhiteSpaceCollapse, corePaintTextWrapMode, corePaintTextWrapStyle, corePaintVerticalAlign, corePaintFillRule, corePaintFillOpacity, corePaintStroke, corePaintStrokeWidth, corePaintStrokeLinecap, corePaintStrokeLinejoin, corePaintStrokeDasharray, corePaintStrokeDashoffset, corePaintStrokeOpacity, corePaintVectorEffect, corePaintShapeRendering, corePaintDominantBaseline, corePaintAlignmentBaseline, corePaintPaintOrder, corePaintStopColor, corePaintStopOpacity, corePaintStrokeMiterlimit, coreWebRubyParenthesis, coreWebQuotation } from "./web-authoring.js";

export { corePaintTransitionProperty, corePaintTransitionDuration, corePaintTransitionTimingFunction, corePaintTransitionDelay, corePaintTransitionBehavior, corePaintAnimationName, corePaintAnimationDuration, corePaintAnimationTimingFunction, corePaintAnimationDelay, corePaintAnimationIterationCount, corePaintAnimationDirection, corePaintAnimationFillMode, corePaintAnimationPlayState, corePaintAnimationComposition, corePaintTransformStyle, corePaintPerspective, corePaintPerspectiveOrigin, corePaintBackfaceVisibility, corePaintTranslate, corePaintRotate, corePaintScale, corePaintTransformBox, corePaintTextEmphasisStyle, corePaintTextEmphasisPosition, corePaintTextEmphasisColor, coreWebSearchRegion, coreWebDetails, coreWebRubyAnnotation, coreWebDescriptionList, coreWebDefinitionTerm, coreWebDefinitionDescription, coreWebInlineQuote, coreWebPreformattedText, coreWebCodeSpan, coreWebKeyboardInput, coreWebSampleOutput, coreWebVariableName, coreWebAbbreviationText, coreWebDeletedText, coreWebInsertedText, coreWebTimeElement } from "./web-authoring.js";
