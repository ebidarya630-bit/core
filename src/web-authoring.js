const VOID = new Set(["area","base","br","col","embed","hr","img","input","link","meta","param","source","track","wbr"]);
const BOOLEAN = new Set(["allowfullscreen","async","autofocus","autoplay","checked","controls","defer","disabled","hidden","multiple","muted","open","playsinline","readonly","required","selected"]);
const URL_ATTRS = new Set(["action","formaction","href","src","xlink:href"]);
const SAFE_NAME = /^[A-Za-z][A-Za-z0-9:_-]*$/;
const NODE = Symbol("CORE_HTML_NODE");

export class CoreWebAuthoringError extends Error {
  constructor(message, code = "CORE_WEB_AUTHORING_ERROR") {
    super(message); this.name = "CoreWebAuthoringError"; this.code = code;
  }
}
function ownEntries(value, label) {
  if (value == null || typeof value !== "object" || Array.isArray(value)) throw new TypeError(label + " must be an object.");
  return Object.keys(value).map(key => {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !Object.hasOwn(descriptor, "value")) throw new CoreWebAuthoringError(label + " cannot contain accessors.", "CORE_WEB_UNSAFE_VALUE");
    return [key, descriptor.value];
  });
}
function escapeHtml(value) {
  return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function validateUrl(value, name) {
  const raw = String(value).trim();
  if (/^(?:javascript|vbscript|data):/i.test(raw)) throw new CoreWebAuthoringError("Unsafe URL in attribute '" + name + "'.", "CORE_WEB_UNSAFE_URL");
  return raw;
}
export function htmlText(value) {
  return Object.freeze({ [NODE]: true, type: "text", value: String(value) });
}
export function htmlElement(tag, attributes = {}, children = []) {
  if (typeof tag !== "string" || !SAFE_NAME.test(tag)) throw new CoreWebAuthoringError("Invalid HTML element name.", "CORE_WEB_INVALID_TAG");
  const name = tag.toLowerCase();
  if (!Array.isArray(children)) children = [children];
  const attrs = [];
  for (const [rawName, rawValue] of ownEntries(attributes, "HTML attributes")) {
    const key = rawName.toLowerCase();
    if (!SAFE_NAME.test(key) || key.startsWith("on")) throw new CoreWebAuthoringError("Invalid or event-handler HTML attribute '" + rawName + "'.", "CORE_WEB_INVALID_ATTRIBUTE");
    if (rawValue == null || rawValue === false) continue;
    if (BOOLEAN.has(key)) { if (rawValue) attrs.push([key, true]); continue; }
    let value = rawValue;
    if (URL_ATTRS.has(key)) value = validateUrl(value, key);
    if (typeof value !== "string" && typeof value !== "number") throw new TypeError("HTML attribute values must be strings, numbers, or booleans.");
    attrs.push([key, String(value)]);
  }
  if (VOID.has(name) && children.length) throw new CoreWebAuthoringError("Void HTML elements cannot have children.", "CORE_WEB_VOID_CHILDREN");
  for (const child of children) if (!child || child[NODE] !== true) throw new TypeError("HTML children must be created with htmlText() or htmlElement().");
  return Object.freeze({ [NODE]: true, type: "element", tag: name, attributes: Object.freeze(attrs), children: Object.freeze([...children]) });
}
function renderNode(node) {
  if (node.type === "text") return escapeHtml(node.value);
  if (node.type === "fragment") return node.children.map(renderNode).join("");
  const attrs = node.attributes.map(([key, value]) => value === true ? " " + key : " " + key + '="' + escapeHtml(value) + '"').join("");
  if (VOID.has(node.tag)) return "<" + node.tag + attrs + ">";
  return "<" + node.tag + attrs + ">" + node.children.map(renderNode).join("") + "</" + node.tag + ">";
}
export function htmlRender(node) {
  if (!node || node[NODE] !== true) throw new TypeError("htmlRender expects a CORE HTML node.");
  return renderNode(node);
}
export function htmlDocument(options = {}) {
  const data = Object.fromEntries(ownEntries(options, "HTML document options"));
  const lang = data.lang == null ? "en" : String(data.lang);
  const title = data.title == null ? "" : String(data.title);
  const head = Array.isArray(data.head) ? data.head : (data.head == null ? [] : [data.head]);
  const body = Array.isArray(data.body) ? data.body : (data.body == null ? [] : [data.body]);
  const renderList = nodes => nodes.map(node => htmlRender(node)).join("");
  return "<!doctype html><html lang=\"" + escapeHtml(lang) + "\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"><title>" + escapeHtml(title) + "</title>" + renderList(head) + "</head><body>" + renderList(body) + "</body></html>";
}
function cssValue(value, property) {
  if (typeof value !== "string" && typeof value !== "number") throw new TypeError("CSS values must be strings or numbers.");
  const result = String(value).trim();
  if (!result || /[{};]/.test(result) || /expression\s*\(|javascript\s*:/i.test(result)) throw new CoreWebAuthoringError("Unsafe CSS value for '" + property + "'.", "CORE_WEB_UNSAFE_CSS");
  return result;
}
export function cssRule(selector, declarations) {
  if (typeof selector !== "string" || !selector.trim() || /[{}<>;]/.test(selector)) throw new CoreWebAuthoringError("Invalid CSS selector.", "CORE_WEB_INVALID_SELECTOR");
  const entries = ownEntries(declarations, "CSS declarations");
  if (!entries.length) throw new CoreWebAuthoringError("A CSS rule needs at least one declaration.", "CORE_WEB_EMPTY_RULE");
  const normalized = entries.map(([rawName, value]) => {
    const name = rawName.replace(/[A-Z]/g, c => "-" + c.toLowerCase()).toLowerCase();
    if (!/^--[A-Za-z0-9_-]+$/.test(name) && !/^[a-z][a-z0-9-]*$/.test(name)) throw new CoreWebAuthoringError("Invalid CSS property '" + rawName + "'.", "CORE_WEB_INVALID_PROPERTY");
    return [name, cssValue(value, name)];
  });
  return Object.freeze({ selector: selector.trim(), declarations: Object.freeze(normalized) });
}
export function cssRender(rules, options = {}) {
  if (!Array.isArray(rules) || rules.some(rule => !rule || typeof rule.selector !== "string" || !Array.isArray(rule.declarations))) throw new TypeError("cssRender expects an array of cssRule() results.");
  const indent = options.minify ? "" : "  ";
  const newline = options.minify ? "" : "\n";
  const space = options.minify ? "" : " ";
  return rules.map(rule => rule.selector + space + "{" + newline + rule.declarations.map(([name, value]) => indent + name + (options.minify ? ":" : ": ") + value + ";").join(newline) + newline + "}").join(newline);
}

/** CORE expression registry for structured HTML/CSS authoring. */
export const CORE_WEB_AUTHORING_FUNCTIONS = Object.freeze({
  htmlText, htmlElement, htmlRender, htmlDocument, htmlFragment, htmlClass, htmlId,
  htmlMeta, htmlLink, htmlImage, htmlInput, htmlButton, htmlHeading, htmlList, htmlTable,
  cssRule, cssRender, cssImportant, cssVariable, cssCalc, cssMedia, cssSupports,
  cssContainer, cssKeyframes, cssFontFace, cssLayer, cssRuleGroup, cssRenderAdvanced,
  cssTransition, cssGradient, cssGrid, cssFlex,
  coreWebParagraph, coreWebSection, coreWebArticle, coreWebNavigation, coreWebHeader,
  coreWebFooter, coreWebMain, coreWebAside, coreWebStrong, coreWebEmphasis, coreWebCode,
  coreWebPreformatted, coreWebQuote, coreWebAnchor, coreWebForm, coreWebLabel, coreWebSelect,
  coreWebTextarea, coreWebFigure, coreWebCaption, coreWebDisclosure, coreWebProgress, coreWebMedia,
  corePaintClamp, corePaintMin, corePaintMax, corePaintShadow, corePaintBorder, corePaintSpace,
  corePaintTransform, corePaintAnimation, corePaintColumns, corePaintRatio, corePaintFilter,
  corePaintOutline, corePaintSize,
  coreWebPicture, coreWebTrack, coreWebMeter, coreWebTime, coreWebMark, coreWebSmall,
  coreWebSubscript, coreWebSuperscript, coreWebListItem, coreWebDefinitionList, coreWebAddress,
  corePaintPosition, corePaintDisplay, corePaintRadius, corePaintOpacity, corePaintDepth,
  corePaintOverflow, corePaintCursor, corePaintTypography, corePaintLineClamp, corePaintGridArea,
  corePaintFlexItem, corePaintBackdrop, corePaintResponsive, corePaintTransition, corePaintLayer,
  coreWebVideo, coreWebAudio, coreWebDialog, coreWebSearch, coreWebDataList, coreWebOutput,
  coreWebFieldset, coreWebLegend, coreWebOptionGroup, coreWebTableRow, coreWebTableSection,
  coreWebTable, coreWebColumnGroup, coreWebSvgShape, coreWebSvg,
  corePaintColor, corePaintBackground, corePaintGap, corePaintGridTemplate, corePaintGridPlacement,
  corePaintFlexFlow, corePaintAlign, corePaintJustify, corePaintObjectFit, corePaintAspectRatio,
  corePaintTextAlign, corePaintTextDecoration, corePaintLetterSpacing, corePaintWordSpacing,
  corePaintWhiteSpace, corePaintTextOverflow, corePaintTransformOrigin, corePaintMotion,
  coreWebAction, coreWebEvent, coreWebState, coreWebToggle, coreWebTabs, coreWebAccordion, coreWebToast, coreWebTooltip, coreWebMenu, coreWebPopover,
  corePaintStateRule, corePaintPseudoRule, corePaintMediaQuery, corePaintContainerQuery, corePaintReducedMotion, corePaintKeyframes, corePaintAnimationPreset, corePaintTransitionPreset, corePaintScrollSnap, corePaintGridAutoFlow, corePaintTextWrap, corePaintColorScheme,
  coreWebHeading, coreWebButton, coreWebImage, coreWebOrderedList, coreWebUnorderedList, coreWebBreadcrumbs, coreWebCard, coreWebBadge, coreWebCallout, coreWebDivider, coreWebSkipLink, coreWebVisuallyHidden, coreWebBlockquote,
  coreWebInputField, coreWebPasswordField, coreWebSearchField, coreWebTelephoneField, coreWebUrlField, coreWebColorField, coreWebTimeField, coreWebMonthField, coreWebWeekField, coreWebDateTimeField, coreWebHiddenField, coreWebSubmitButton, coreWebResetButton, coreWebRequiredMark,
  corePaintFontFamily, corePaintFontWeight, corePaintLineHeight, corePaintTextTransform, corePaintTextIndent, corePaintListStyle, corePaintBorderStyle, corePaintBoxSizing, corePaintObjectPosition, corePaintScrollBehavior, corePaintPointerEvents, corePaintUserSelect, corePaintVisibility, corePaintZIndex, corePaintOutlineOffset,
  coreWebTableCell, coreWebTableHeaderCell, coreWebTableCaption, coreWebTableHead, coreWebTableBody, coreWebTableFoot, coreWebDataTable, coreWebAbbreviation, coreWebKeyboard, coreWebSample, coreWebVariable, coreWebRuby, coreWebWordBreak, coreWebLineBreak,
  corePaintFlexBasis, corePaintFlexGrow, corePaintFlexShrink, corePaintFlexOrder, corePaintAlignSelf, corePaintJustifySelf, corePaintPlaceItems, corePaintGridAutoRows, corePaintGridAutoColumns, corePaintGridTemplateAreas, corePaintPlaceContent,
  coreWebTextField, coreWebEmailField, coreWebNumberField, coreWebCheckbox, coreWebRadio, coreWebChoiceGroup, coreWebRange, coreWebDateField, coreWebFileField, coreWebFormGroup, coreWebFormActions, coreWebErrorMessage, coreWebValidation, coreWebFormState, corePaintBreakpoint, corePaintFluidType, corePaintContainer, corePaintTheme, corePaintThemeTokens, corePaintPalette, corePaintSpacingScale, corePaintTypeScale, corePaintFocusRing, corePaintElevation, corePaintProperty, corePaintScope, corePaintStartingStyle, corePaintPage, corePaintCounterStyle, corePaintScrollTimeline, corePaintTimelineScope, corePaintViewTransition, corePaintAnchorName, corePaintPositionAnchor, corePaintPositionArea, corePaintPositionTry, coreWebHgroup, coreWebBdi, coreWebBdo, coreWebCite, coreWebDeleted, coreWebInserted, coreWebSummary, coreWebOption, coreWebOptGroup, coreWebRubyText, corePaintContain, corePaintContentVisibility, corePaintOverscroll, corePaintScrollMargin, corePaintScrollPadding, corePaintColumnRule, corePaintHyphens, corePaintFontFeatureSettings, corePaintFontVariationSettings, corePaintTextEmphasis, corePaintMask, corePaintClipPath, corePaintCaretColor, corePaintAccentColor, corePaintAppearance, corePaintResize, corePaintScrollSnapType, corePaintScrollSnapAlign, corePaintScrollSnapStop, corePaintTextDecorationThickness, corePaintTextUnderlineOffset, corePaintShapeOutside, corePaintMaskMode, corePaintMaskComposite, corePaintColumnFill, corePaintBreakInside, corePaintBreakBefore, corePaintBreakAfter, corePaintScrollbarGutter, corePaintScrollbarWidth, corePaintScrollbarColor, corePaintWritingMode, corePaintTextOrientation, corePaintTabSize, corePaintLineBreak, corePaintTextRendering, coreWebSpan, coreWebDfn, coreWebNoScript, coreWebHorizontalRule, coreWebBreak, coreWebWordBreakOpportunity, corePaintTextDecorationColor, corePaintTextDecorationStyle, corePaintTextDecorationSkipInk, corePaintTextUnderlinePosition, corePaintTextAlignLast, corePaintTextJustify, corePaintWordBreakMode, corePaintOverflowWrap, corePaintDirection, corePaintUnicodeBidi, corePaintFontKerning, corePaintFontOpticalSizing, corePaintFontSynthesis, corePaintFontVariantLigatures, corePaintFontVariantCaps, corePaintFontVariantNumeric, corePaintFontVariantEastAsian, corePaintTextCombineUpright, corePaintColumnSpan, corePaintColumnWidth, corePaintColumnCount, corePaintColumnGap, corePaintBoxDecorationBreak, corePaintHyphenateCharacter, corePaintHyphenateLimitChars, corePaintInitialLetter, coreWebDataTerm, coreWebDataDescription, coreWebFigureCaption, coreWebIframe, coreWebEmbed, coreWebObject, coreWebParameter, coreWebH1, coreWebH2, coreWebH3, coreWebH4, coreWebH5, coreWebH6,
  corePaintTextStroke, corePaintTextStrokeColor, corePaintTextStrokeWidth, corePaintFontStretch, corePaintFontSizeAdjust, corePaintFontVariantPosition, corePaintFontVariantAlternates, corePaintFontPalette, corePaintFontLanguageOverride, corePaintWhiteSpaceCollapse, corePaintTextWrapMode, corePaintTextWrapStyle, corePaintVerticalAlign, corePaintFillRule, corePaintFillOpacity, corePaintStroke, corePaintStrokeWidth, corePaintStrokeLinecap, corePaintStrokeLinejoin, corePaintStrokeDasharray, corePaintStrokeDashoffset, corePaintStrokeOpacity, corePaintVectorEffect, corePaintShapeRendering, corePaintDominantBaseline, corePaintAlignmentBaseline, corePaintPaintOrder, corePaintStopColor, corePaintStopOpacity, corePaintStrokeMiterlimit, coreWebRubyParenthesis, coreWebQuotation, corePaintTransitionProperty, corePaintTransitionDuration, corePaintTransitionTimingFunction, corePaintTransitionDelay, corePaintTransitionBehavior, corePaintAnimationName, corePaintAnimationDuration, corePaintAnimationTimingFunction, corePaintAnimationDelay, corePaintAnimationIterationCount, corePaintAnimationDirection, corePaintAnimationFillMode, corePaintAnimationPlayState, corePaintAnimationComposition, corePaintTransformStyle, corePaintPerspective, corePaintPerspectiveOrigin, corePaintBackfaceVisibility, corePaintTranslate, corePaintRotate, corePaintScale, corePaintTransformBox, corePaintTextEmphasisStyle, corePaintTextEmphasisPosition, corePaintTextEmphasisColor, coreWebSearchRegion, coreWebDetails, coreWebRubyAnnotation, coreWebDescriptionList, coreWebDefinitionTerm, coreWebDefinitionDescription, coreWebInlineQuote, coreWebPreformattedText, coreWebCodeSpan, coreWebKeyboardInput, coreWebSampleOutput, coreWebVariableName, coreWebAbbreviationText, coreWebDeletedText, coreWebInsertedText, coreWebTimeElement
});


function cssBlockHeader(name, value) {
  if (typeof value !== "string" || !value.trim() || /[{};]/.test(value)) throw new CoreWebAuthoringError("Invalid " + name + " condition.", "CORE_WEB_INVALID_AT_RULE");
  return value.trim();
}
export function htmlFragment(children = []) {
  if (!Array.isArray(children)) children = [children];
  for (const child of children) if (!child || child[NODE] !== true) throw new TypeError("HTML fragments only accept CORE HTML nodes.");
  return Object.freeze({ [NODE]: true, type: "fragment", children: Object.freeze([...children]) });
}
export function htmlClass(...names) {
  const values = names.flat().filter(value => value != null && value !== false).map(String);
  const tokens = [];
  for (const value of values) for (const token of value.trim().split(/\s+/)) {
    if (!token) continue;
    if (/[\u0000-\u001f"'<>]/.test(token)) throw new CoreWebAuthoringError("Invalid class token.", "CORE_WEB_INVALID_CLASS");
    if (!tokens.includes(token)) tokens.push(token);
  }
  return tokens.join(" ");
}
export function htmlId(value) {
  const id = String(value);
  if (!id || /[\u0000-\u0020"'<>]/.test(id)) throw new CoreWebAuthoringError("Invalid HTML id.", "CORE_WEB_INVALID_ID");
  return id;
}
export function htmlMeta(name, content) {
  return htmlElement("meta", { name: String(name), content: String(content) });
}
export function htmlLink(href, rel = "stylesheet", attributes = {}) {
  return htmlElement("link", { ...attributes, rel: String(rel), href: validateUrl(href, "href") });
}
export function htmlImage(src, alt, attributes = {}) {
  return htmlElement("img", { ...attributes, src: validateUrl(src, "src"), alt: String(alt) });
}
export function htmlInput(type = "text", attributes = {}) {
  return htmlElement("input", { ...attributes, type: String(type) });
}
export function htmlButton(label, attributes = {}) {
  return htmlElement("button", attributes, [htmlText(label)]);
}
export function htmlHeading(level, content, attributes = {}) {
  const n = Number(level);
  if (!Number.isInteger(n) || n < 1 || n > 6) throw new CoreWebAuthoringError("Heading level must be from 1 to 6.", "CORE_WEB_INVALID_HEADING");
  return htmlElement("h" + n, attributes, [htmlText(content)]);
}
export function htmlList(items, ordered = false, attributes = {}) {
  if (!Array.isArray(items)) throw new TypeError("List items must be an array.");
  return htmlElement(ordered ? "ol" : "ul", attributes, items.map(item => htmlElement("li", {}, [htmlText(item)])));
}
export function htmlTable(rows, attributes = {}) {
  if (!Array.isArray(rows) || rows.some(row => !Array.isArray(row))) throw new TypeError("Table rows must be arrays.");
  return htmlElement("table", attributes, rows.map((row, index) => htmlElement("tr", {}, row.map(cell => htmlElement(index === 0 ? "th" : "td", {}, [htmlText(cell)])))));
}
export function cssImportant(value) { return cssValue(value, "important") + " !important"; }
export function cssVariable(name, fallback) {
  const key = String(name);
  if (!/^--[A-Za-z0-9_-]+$/.test(key)) throw new CoreWebAuthoringError("CSS variable names must start with --.", "CORE_WEB_INVALID_VARIABLE");
  return "var(" + key + (fallback == null ? "" : ", " + cssValue(fallback, key)) + ")";
}
export function cssCalc(expression) {
  const value = String(expression).trim();
  if (!value || /[{};<>]/.test(value) || /url\s*\(|expression\s*\(/i.test(value)) throw new CoreWebAuthoringError("Invalid CSS calculation.", "CORE_WEB_INVALID_CALC");
  return "calc(" + value + ")";
}
export function cssMedia(condition, rules) {
  const query = cssBlockHeader("media", condition);
  return "@media " + query + " {\n" + cssRender(rules) + "\n}";
}
export function cssSupports(condition, rules) {
  const query = cssBlockHeader("supports", condition);
  return "@supports " + query + " {\n" + cssRender(rules) + "\n}";
}
export function cssContainer(condition, rules, name) {
  const query = cssBlockHeader("container", condition);
  const label = name == null ? "" : String(name) + " ";
  if (name != null && !/^[A-Za-z_][A-Za-z0-9_-]*$/.test(label.trim())) throw new CoreWebAuthoringError("Invalid container name.", "CORE_WEB_INVALID_CONTAINER");
  return "@container " + label + query + " {\n" + cssRender(rules) + "\n}";
}
export function cssKeyframes(name, frames) {
  const key = String(name);
  if (!/^[A-Za-z_][A-Za-z0-9_-]*$/.test(key) || !Array.isArray(frames) || !frames.length) throw new CoreWebAuthoringError("Invalid keyframes definition.", "CORE_WEB_INVALID_KEYFRAMES");
  const body = frames.map(frame => {
    if (!frame || typeof frame.at !== "string" || !/^(from|to|(?:100|[0-9]{1,2})(?:\.\d+)?%)$/.test(frame.at)) throw new CoreWebAuthoringError("Invalid keyframe position.", "CORE_WEB_INVALID_KEYFRAME");
    const declarations = cssRule("x", frame.declarations).declarations;
    return "  " + frame.at + " { " + declarations.map(([k,v]) => k + ": " + v + ";").join(" ") + " }";
  }).join("\n");
  return "@keyframes " + key + " {\n" + body + "\n}";
}
export function cssFontFace(descriptors) {
  const entries = ownEntries(descriptors, "@font-face descriptors");
  const allowed = new Set(["font-family","src","font-style","font-weight","font-display","unicode-range"]);
  const values = entries.map(([raw, value]) => {
    const key = raw.replace(/[A-Z]/g,c=>"-"+c.toLowerCase()).toLowerCase();
    if (!allowed.has(key)) throw new CoreWebAuthoringError("Unsupported @font-face descriptor.", "CORE_WEB_INVALID_FONT_DESCRIPTOR");
    return "  " + key + ": " + cssValue(value,key) + ";";
  });
  if (!entries.some(([k]) => k.replace(/[A-Z]/g,c=>"-"+c.toLowerCase()).toLowerCase() === "font-family") || !entries.some(([k]) => k.replace(/[A-Z]/g,c=>"-"+c.toLowerCase()).toLowerCase() === "src")) throw new CoreWebAuthoringError("@font-face requires font-family and src.", "CORE_WEB_INCOMPLETE_FONT_FACE");
  return "@font-face {\n" + values.join("\n") + "\n}";
}
export function cssLayer(name, rules) {
  const label = String(name);
  if (!/^[A-Za-z_][A-Za-z0-9_.-]*$/.test(label)) throw new CoreWebAuthoringError("Invalid CSS layer name.", "CORE_WEB_INVALID_LAYER");
  return "@layer " + label + " {\n" + cssRender(rules) + "\n}";
}
export function cssRuleGroup(selector, declarations, nested = []) {
  const base = cssRule(selector, declarations);
  if (!Array.isArray(nested) || nested.some(rule => !rule || typeof rule.selector !== "string")) throw new TypeError("Nested CSS rules must be cssRule results.");
  return Object.freeze({ selector: base.selector, declarations: base.declarations, nested: Object.freeze([...nested]) });
}
export function cssRenderAdvanced(rules, options = {}) {
  if (!Array.isArray(rules)) throw new TypeError("CSS rules must be an array.");
  const output = rules.map(rule => {
    if (!rule || typeof rule.selector !== "string" || !Array.isArray(rule.declarations)) throw new TypeError("Invalid CSS rule.");
    const base = cssRender([rule], options);
    if (!rule.nested || !rule.nested.length) return base;
    return base + (options.minify ? "" : "\n") + rule.nested.map(child => cssRenderAdvanced([child], options)).join(options.minify ? "" : "\n");
  });
  return output.join(options.minify ? "" : "\n");
}
export function cssTransition(properties, duration = "200ms", easing = "ease", delay = "0ms") {
  const list = Array.isArray(properties) ? properties : [properties];
  if (!list.length) throw new TypeError("At least one transition property is required.");
  return list.map(property => {
    const name = String(property);
    if (!/^(all|none|[a-z][a-z0-9-]*)$/i.test(name)) throw new CoreWebAuthoringError("Invalid transition property.", "CORE_WEB_INVALID_TRANSITION");
    return name + " " + cssValue(duration,"duration") + " " + cssValue(easing,"easing") + " " + cssValue(delay,"delay");
  }).join(", ");
}
export function cssGradient(type, stops, angle = "90deg") {
  if (!["linear","radial","conic"].includes(type) || !Array.isArray(stops) || stops.length < 2) throw new CoreWebAuthoringError("A gradient needs a supported type and at least two stops.", "CORE_WEB_INVALID_GRADIENT");
  const body = stops.map(stop => cssValue(stop,"gradient stop")).join(", ");
  return type === "linear" ? "linear-gradient(" + cssValue(angle,"angle") + ", " + body + ")" : type + "-gradient(" + body + ")";
}
export function cssGrid(columns, rows, gap = "0") {
  return Object.freeze({ display: "grid", gridTemplateColumns: cssValue(columns,"grid-template-columns"), gridTemplateRows: cssValue(rows,"grid-template-rows"), gap: cssValue(gap,"gap") });
}
export function cssFlex(direction = "row", justify = "start", align = "stretch", gap = "0") {
  const justifyMap = { start:"flex-start", end:"flex-end", center:"center", between:"space-between", around:"space-around", evenly:"space-evenly" };
  const alignMap = { start:"flex-start", end:"flex-end", center:"center", stretch:"stretch", baseline:"baseline" };
  if (!["row","row-reverse","column","column-reverse"].includes(direction) || !justifyMap[justify] || !alignMap[align]) throw new CoreWebAuthoringError("Invalid flex layout option.", "CORE_WEB_INVALID_FLEX");
  return Object.freeze({ display:"flex", flexDirection:direction, justifyContent:justifyMap[justify], alignItems:alignMap[align], gap:cssValue(gap,"gap") });
}


// CORE-native web vocabulary: semantic structures and visual composition.
function coreWebChildren(children) {
  const list = Array.isArray(children) ? children : (children == null ? [] : [children]);
  return list.map(child => child && child[NODE] === true ? child : htmlText(child));
}
function coreWebElement(tag, children, attributes = {}) {
  return htmlElement(tag, attributes, coreWebChildren(children));
}
export function coreWebParagraph(content, attributes = {}) { return coreWebElement("p", content, attributes); }
export function coreWebSection(content, attributes = {}) { return coreWebElement("section", content, attributes); }
export function coreWebArticle(content, attributes = {}) { return coreWebElement("article", content, attributes); }
export function coreWebNavigation(content, attributes = {}) { return coreWebElement("nav", content, attributes); }
export function coreWebHeader(content, attributes = {}) { return coreWebElement("header", content, attributes); }
export function coreWebFooter(content, attributes = {}) { return coreWebElement("footer", content, attributes); }
export function coreWebMain(content, attributes = {}) { return coreWebElement("main", content, attributes); }
export function coreWebAside(content, attributes = {}) { return coreWebElement("aside", content, attributes); }
export function coreWebStrong(content, attributes = {}) { return coreWebElement("strong", content, attributes); }
export function coreWebEmphasis(content, attributes = {}) { return coreWebElement("em", content, attributes); }
export function coreWebCode(content, attributes = {}) { return coreWebElement("code", content, attributes); }
export function coreWebPreformatted(content, attributes = {}) { return coreWebElement("pre", content, attributes); }
export function coreWebQuote(content, attributes = {}) { return coreWebElement("blockquote", content, attributes); }
export function coreWebAnchor(label, href, attributes = {}) { return coreWebElement("a", label, { ...attributes, href: validateUrl(href, "href") }); }
export function coreWebForm(content, attributes = {}) { return coreWebElement("form", content, attributes); }
export function coreWebLabel(content, attributes = {}) { return coreWebElement("label", content, attributes); }
export function coreWebSelect(options, attributes = {}) {
  if (!Array.isArray(options)) throw new TypeError("CORE select choices must be an array.");
  const children = options.map(option => {
    if (!option || typeof option !== "object" || option.value == null) throw new TypeError("Each CORE select choice needs a value.");
    return htmlElement("option", { value: String(option.value), selected: option.selected === true, disabled: option.disabled === true }, [htmlText(option.label ?? option.value)]);
  });
  return htmlElement("select", attributes, children);
}
export function coreWebTextarea(content = "", attributes = {}) { return coreWebElement("textarea", content, attributes); }
export function coreWebFigure(content, attributes = {}) { return coreWebElement("figure", content, attributes); }
export function coreWebCaption(content, attributes = {}) { return coreWebElement("figcaption", content, attributes); }
export function coreWebDisclosure(summary, details, attributes = {}) {
  return htmlElement("details", attributes, [coreWebElement("summary", summary), ...coreWebChildren(details)]);
}
export function coreWebProgress(value, max = 100, attributes = {}) {
  const amount = Number(value), ceiling = Number(max);
  if (!Number.isFinite(amount) || !Number.isFinite(ceiling) || ceiling <= 0 || amount < 0 || amount > ceiling) throw new CoreWebAuthoringError("Progress must be between zero and its positive maximum.", "CORE_WEB_INVALID_PROGRESS");
  return htmlElement("progress", { ...attributes, max: ceiling, value: amount });
}
export function coreWebMedia(kind, source, attributes = {}) {
  if (!["audio", "video"].includes(kind)) throw new CoreWebAuthoringError("CORE media kind must be audio or video.", "CORE_WEB_INVALID_MEDIA");
  const url = validateUrl(source, "src");
  return htmlElement(kind, { controls: true, ...attributes }, [htmlElement("source", { src: url })]);
}

function corePaintArgs(values, label) {
  if (!values.length) throw new TypeError(label + " requires at least one value.");
  return values.map(value => cssValue(value, label));
}
export function corePaintClamp(minimum, preferred, maximum) {
  return "clamp(" + corePaintArgs([minimum, preferred, maximum], "clamp").join(", ") + ")";
}
export function corePaintMin(...values) { return "min(" + corePaintArgs(values, "min").join(", ") + ")"; }
export function corePaintMax(...values) { return "max(" + corePaintArgs(values, "max").join(", ") + ")"; }
export function corePaintShadow(x, y, blur, color, spread = "0") {
  return [x, y, blur, spread, color].map(value => cssValue(value, "shadow")).join(" ");
}
export function corePaintBorder(width = "1px", style = "solid", color = "currentColor") {
  if (!["none","solid","dashed","dotted","double","groove","ridge","inset","outset"].includes(style)) throw new CoreWebAuthoringError("Unsupported CORE border style.", "CORE_WEB_INVALID_BORDER");
  return [cssValue(width,"border-width"), style, cssValue(color,"border-color")].join(" ");
}
export function corePaintSpace(top, right = top, bottom = top, left = right) {
  return [top, right, bottom, left].map(value => cssValue(value,"spacing")).join(" ");
}
export function corePaintTransform(...operations) {
  return corePaintArgs(operations, "transform").join(" ");
}
export function corePaintAnimation(name, duration = "1s", easing = "ease", iterations = 1, direction = "normal") {
  const key = String(name);
  if (!/^[A-Za-z_][A-Za-z0-9_-]*$/.test(key)) throw new CoreWebAuthoringError("Invalid CORE motion name.", "CORE_WEB_INVALID_ANIMATION");
  const count = iterations === "infinite" ? "infinite" : Number(iterations);
  if (count !== "infinite" && (!Number.isFinite(count) || count <= 0)) throw new CoreWebAuthoringError("Animation iterations must be positive or infinite.", "CORE_WEB_INVALID_ANIMATION");
  if (!["normal","reverse","alternate","alternate-reverse"].includes(direction)) throw new CoreWebAuthoringError("Invalid animation direction.", "CORE_WEB_INVALID_ANIMATION");
  return [key, cssValue(duration,"duration"), cssValue(easing,"easing"), count, direction].join(" ");
}
export function corePaintColumns(count, gap = "1rem", width = "auto") {
  const n = Number(count);
  if (!Number.isInteger(n) || n < 1 || n > 24) throw new CoreWebAuthoringError("CORE columns must be from 1 to 24.", "CORE_WEB_INVALID_COLUMNS");
  return Object.freeze({ columnCount: n, columnGap: cssValue(gap,"column-gap"), columnWidth: cssValue(width,"column-width") });
}
export function corePaintRatio(width = 1, height = 1) {
  const w = Number(width), h = Number(height);
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) throw new CoreWebAuthoringError("Aspect ratio values must be positive.", "CORE_WEB_INVALID_RATIO");
  return w + " / " + h;
}
export function corePaintFilter(...filters) { return corePaintArgs(filters, "filter").join(" "); }
export function corePaintOutline(width = "2px", style = "solid", color = "currentColor", offset = "2px") {
  return Object.freeze({ outline: corePaintBorder(width, style, color), outlineOffset: cssValue(offset,"outline-offset") });
}
export function corePaintSize(width = "auto", height = "auto", limits = {}) {
  const result = { width: cssValue(width,"width"), height: cssValue(height,"height") };
  for (const key of ["minWidth","minHeight","maxWidth","maxHeight"]) {
    if (limits[key] != null) result[key] = cssValue(limits[key], key);
  }
  return Object.freeze(result);
}

// CORE-native content and composition primitives, batch 0.44.
export function coreWebPicture(sources, image, attributes = {}) {
  if (!Array.isArray(sources) || !sources.length || !image || image.type !== "element" || image.tag !== "img") throw new TypeError("CORE picture requires source descriptors and an image node.");
  const nodes = sources.map(source => {
    if (!source || typeof source !== "object" || source.srcset == null) throw new TypeError("Each picture source needs srcset.");
    const attrs = { srcset: String(source.srcset) };
    for (const key of ["media","type","sizes"]) if (source[key] != null) attrs[key] = String(source[key]);
    return htmlElement("source", attrs);
  });
  return htmlElement("picture", attributes, [...nodes, image]);
}
export function coreWebTrack(source, kind = "captions", language = "en", label = "", attributes = {}) {
  if (!["subtitles","captions","descriptions","chapters","metadata"].includes(kind)) throw new CoreWebAuthoringError("Unsupported track kind.", "CORE_WEB_INVALID_TRACK");
  return htmlElement("track", { ...attributes, src: validateUrl(source,"src"), kind, srclang: String(language), label: String(label) });
}
export function coreWebMeter(value, min = 0, max = 1, attributes = {}) {
  const v=Number(value), lo=Number(min), hi=Number(max);
  if (![v,lo,hi].every(Number.isFinite) || hi<=lo || v<lo || v>hi) throw new CoreWebAuthoringError("Meter value must be within its increasing range.", "CORE_WEB_INVALID_METER");
  return htmlElement("meter", { ...attributes, min:lo, max:hi, value:v });
}
export function coreWebTime(value, content = value, attributes = {}) {
  const date = String(value);
  if (!date || /[<>]/.test(date)) throw new CoreWebAuthoringError("Invalid machine-readable time.", "CORE_WEB_INVALID_TIME");
  return coreWebElement("time", content, { ...attributes, datetime: date });
}
export function coreWebMark(content, attributes = {}) { return coreWebElement("mark", content, attributes); }
export function coreWebSmall(content, attributes = {}) { return coreWebElement("small", content, attributes); }
export function coreWebSubscript(content, attributes = {}) { return coreWebElement("sub", content, attributes); }
export function coreWebSuperscript(content, attributes = {}) { return coreWebElement("sup", content, attributes); }
export function coreWebListItem(content, attributes = {}) { return coreWebElement("li", content, attributes); }
export function coreWebDefinitionList(entries, attributes = {}) {
  if (!Array.isArray(entries)) throw new TypeError("Definition entries must be an array.");
  const nodes = entries.flatMap(entry => {
    if (!entry || entry.term == null || entry.definition == null) throw new TypeError("Each definition needs a term and definition.");
    return [coreWebElement("dt", entry.term), coreWebElement("dd", entry.definition)];
  });
  return htmlElement("dl", attributes, nodes);
}
export function coreWebAddress(content, attributes = {}) { return coreWebElement("address", content, attributes); }

export function corePaintPosition(mode = "relative", inset = {}) {
  if (!["static","relative","absolute","fixed","sticky"].includes(mode)) throw new CoreWebAuthoringError("Invalid positioning mode.", "CORE_WEB_INVALID_POSITION");
  const result={ position:mode };
  for (const key of ["top","right","bottom","left"]) if (inset[key] != null) result[key]=cssValue(inset[key],key);
  return Object.freeze(result);
}
export function corePaintDisplay(mode) {
  const allowed=["block","inline","inline-block","flex","inline-flex","grid","inline-grid","none","contents","flow-root","table"];
  if (!allowed.includes(mode)) throw new CoreWebAuthoringError("Unsupported display mode.", "CORE_WEB_INVALID_DISPLAY");
  return Object.freeze({ display:mode });
}
export function corePaintRadius(value = "0.5rem") { return Object.freeze({ borderRadius:cssValue(value,"border-radius") }); }
export function corePaintOpacity(value) {
  const n=Number(value);
  if (!Number.isFinite(n) || n<0 || n>1) throw new CoreWebAuthoringError("Opacity must be between zero and one.", "CORE_WEB_INVALID_OPACITY");
  return Object.freeze({ opacity:String(n) });
}
export function corePaintDepth(value = 1) {
  const n=Number(value);
  if (!Number.isInteger(n) || n<0 || n>2147483647) throw new CoreWebAuthoringError("Depth must be a non-negative integer.", "CORE_WEB_INVALID_DEPTH");
  return Object.freeze({ zIndex:String(n) });
}
export function corePaintOverflow(x = "auto", y = x) {
  const allowed=["visible","hidden","clip","scroll","auto"];
  if (!allowed.includes(x) || !allowed.includes(y)) throw new CoreWebAuthoringError("Invalid overflow mode.", "CORE_WEB_INVALID_OVERFLOW");
  return Object.freeze({ overflowX:x, overflowY:y });
}
export function corePaintCursor(value = "pointer") {
  const allowed=["auto","default","pointer","wait","text","move","not-allowed","grab","grabbing","crosshair","help","progress","zoom-in","zoom-out"];
  if (!allowed.includes(value)) throw new CoreWebAuthoringError("Unsupported cursor preset.", "CORE_WEB_INVALID_CURSOR");
  return Object.freeze({ cursor:value });
}
export function corePaintTypography(size = "1rem", weight = 400, lineHeight = 1.5, family = "inherit") {
  const w=Number(weight), lh=Number(lineHeight);
  if (!Number.isFinite(w) || w<1 || w>1000 || !Number.isFinite(lh) || lh<=0) throw new CoreWebAuthoringError("Invalid typography weight or line height.", "CORE_WEB_INVALID_TYPE");
  return Object.freeze({ fontSize:cssValue(size,"font-size"), fontWeight:String(w), lineHeight:String(lh), fontFamily:cssValue(family,"font-family") });
}
export function corePaintLineClamp(lines, mode = "vertical") {
  const n=Number(lines);
  if (!Number.isInteger(n) || n<1 || n>100 || mode!=="vertical") throw new CoreWebAuthoringError("Line clamp needs 1-100 vertical lines.", "CORE_WEB_INVALID_CLAMP");
  return Object.freeze({ display:"-webkit-box", WebkitBoxOrient:"vertical", WebkitLineClamp:String(n), overflow:"hidden" });
}
export function corePaintGridArea(name) {
  const value=String(name);
  if (!/^[A-Za-z_][A-Za-z0-9_-]*$/.test(value)) throw new CoreWebAuthoringError("Invalid grid area name.", "CORE_WEB_INVALID_GRID_AREA");
  return Object.freeze({ gridArea:value });
}
export function corePaintFlexItem(grow = 0, shrink = 1, basis = "auto", order = 0) {
  const g=Number(grow), sh=Number(shrink), o=Number(order);
  if (![g,sh,o].every(Number.isFinite) || g<0 || sh<0 || !Number.isInteger(o)) throw new CoreWebAuthoringError("Invalid flex item values.", "CORE_WEB_INVALID_FLEX_ITEM");
  return Object.freeze({ flexGrow:String(g), flexShrink:String(sh), flexBasis:cssValue(basis,"flex-basis"), order:String(o) });
}
export function corePaintBackdrop(value) {
  return Object.freeze({ backdropFilter:cssValue(value,"backdrop-filter"), WebkitBackdropFilter:cssValue(value,"-webkit-backdrop-filter") });
}
export function corePaintResponsive(query, selector, declarations) {
  const rule=cssRule(selector,declarations);
  return cssMedia(query,[rule]);
}
export function corePaintTransition(property, duration = "200ms", easing = "ease", delay = "0ms") {
  return Object.freeze({ transition:cssTransition(property,duration,easing,delay) });
}
export function corePaintLayer(name, declarations) {
  const key=String(name);
  if (!/^[A-Za-z_][A-Za-z0-9_-]*$/.test(key)) throw new CoreWebAuthoringError("Invalid visual layer name.", "CORE_WEB_INVALID_LAYER");
  return Object.freeze({ position:"relative", isolation:"isolate", zIndex:"var(--core-layer-" + key + ", 0)", "--core-layer-name":key });
}

// CORE 0.45: semantic controls, structured tables, SVG primitives, and design systems.
function coreWebOptionNodes(options) {
  if (!Array.isArray(options)) throw new TypeError("CORE choices must be an array.");
  return options.map(option => {
    if (option == null || typeof option !== "object" || option.value == null) throw new TypeError("Each choice needs a value.");
    return htmlElement("option", { value: String(option.value), ...(option.label != null ? { label: String(option.label) } : {}), ...(option.disabled ? { disabled: true } : {}), ...(option.selected ? { selected: true } : {}) }, [htmlText(option.text ?? option.label ?? option.value)]);
  });
}
export function coreWebVideo(source, options = {}) {
  const { tracks = [], ...attributes } = options;
  if (!Array.isArray(tracks)) throw new TypeError("Video tracks must be an array of CORE track nodes.");
  const children = [];
  if (source != null) children.push(htmlElement("source", { src: validateUrl(source, "src") }));
  for (const track of tracks) {
    if (!track || track.type !== "element" || track.tag !== "track") throw new TypeError("Video tracks must be created with coreWebTrack().");
    children.push(track);
  }
  return htmlElement("video", { controls: true, playsInline: true, ...attributes }, children);
}
export function coreWebAudio(source, attributes = {}) {
  return htmlElement("audio", { controls: true, ...attributes }, source == null ? [] : [htmlElement("source", { src: validateUrl(source, "src") })]);
}
export function coreWebDialog(content, attributes = {}) { return coreWebElement("dialog", content, attributes); }
export function coreWebSearch(placeholder = "Search…", attributes = {}) {
  const { button = "Search", ...formAttributes } = attributes;
  return htmlElement("form", { role: "search", ...formAttributes }, [
    htmlElement("label", { class: "core-search-label" }, [htmlText("Search")]),
    htmlElement("input", { type: "search", name: "q", placeholder: String(placeholder), autocomplete: "off" }),
    htmlElement("button", { type: "submit" }, [htmlText(button)])
  ]);
}
export function coreWebDataList(name, options, attributes = {}) {
  if (!/^[A-Za-z][A-Za-z0-9_-]*$/.test(String(name))) throw new CoreWebAuthoringError("Invalid suggestion-list name.", "CORE_WEB_INVALID_DATALIST");
  return htmlElement("datalist", { ...attributes, id: String(name) }, coreWebOptionNodes(options));
}
export function coreWebOutput(content = "", attributes = {}) { return coreWebElement("output", content, attributes); }
export function coreWebFieldset(content, attributes = {}) { return coreWebElement("fieldset", content, attributes); }
export function coreWebLegend(content, attributes = {}) { return coreWebElement("legend", content, attributes); }
export function coreWebOptionGroup(label, options, attributes = {}) {
  return htmlElement("optgroup", { ...attributes, label: String(label) }, coreWebOptionNodes(options));
}
export function coreWebTableRow(cells, options = {}) {
  if (!Array.isArray(cells)) throw new TypeError("Table row cells must be an array.");
  const { header = false, ...attributes } = options;
  return htmlElement("tr", attributes, cells.map(cell => {
    if (cell && cell.type === "element") return cell;
    return htmlElement(header ? "th" : "td", {}, [htmlText(cell)]);
  }));
}
export function coreWebTableSection(kind, rows, attributes = {}) {
  if (!["thead", "tbody", "tfoot"].includes(kind) || !Array.isArray(rows)) throw new CoreWebAuthoringError("Table section must be head, body, or foot with row nodes.", "CORE_WEB_INVALID_TABLE_SECTION");
  for (const row of rows) if (!row || row.type !== "element" || row.tag !== "tr") throw new TypeError("Table sections accept coreWebTableRow() nodes.");
  return htmlElement(kind, attributes, rows);
}
export function coreWebTable(content, attributes = {}) {
  const sections = Array.isArray(content) ? content : [content];
  for (const section of sections) if (!section || section.type !== "element" || !["thead", "tbody", "tfoot"].includes(section.tag)) throw new TypeError("CORE tables accept structured table sections.");
  return htmlElement("table", attributes, sections);
}
export function coreWebColumnGroup(columns, attributes = {}) {
  if (!Array.isArray(columns) || columns.some(count => !Number.isInteger(Number(count)) || Number(count) < 1)) throw new TypeError("Column spans must be positive integers.");
  return htmlElement("colgroup", attributes, columns.map(span => htmlElement("col", { span: Number(span) })));
}
const CORE_SVG_SHAPES = new Set(["circle", "ellipse", "line", "path", "polygon", "polyline", "rect"]);
export function coreWebSvgShape(shape, attributes = {}) {
  const tag = String(shape).toLowerCase();
  if (!CORE_SVG_SHAPES.has(tag)) throw new CoreWebAuthoringError("Unsupported safe SVG shape.", "CORE_WEB_INVALID_SVG_SHAPE");
  return htmlElement(tag, attributes);
}
export function coreWebSvg(shapes, attributes = {}) {
  if (!Array.isArray(shapes) || shapes.some(shape => !shape || shape.type !== "element" || !CORE_SVG_SHAPES.has(shape.tag))) throw new TypeError("CORE SVG accepts only coreWebSvgShape() nodes.");
  return htmlElement("svg", { xmlns: "http://www.w3.org/2000/svg", viewBox: "0 0 24 24", fill: "none", ...attributes }, shapes);
}

export function corePaintColor(value) { return Object.freeze({ color: cssValue(value, "color") }); }
export function corePaintBackground(value) { return Object.freeze({ background: cssValue(value, "background") }); }
export function corePaintGap(value = "1rem", row = value, column = value) {
  return Object.freeze({ rowGap: cssValue(row, "row-gap"), columnGap: cssValue(column, "column-gap"), gap: cssValue(value, "gap") });
}
export function corePaintGridTemplate(columns = "1fr", rows = "auto", areas) {
  const result = { gridTemplateColumns: cssValue(columns, "grid-template-columns"), gridTemplateRows: cssValue(rows, "grid-template-rows") };
  if (areas != null) {
    if (!Array.isArray(areas) || areas.some(area => typeof area !== "string" || !area.trim() || /[;{}]/.test(area))) throw new CoreWebAuthoringError("Grid areas must be non-empty row strings.", "CORE_WEB_INVALID_GRID_TEMPLATE");
    result.gridTemplateAreas = areas.map(area => '"' + area.trim() + '"').join(" ");
  }
  return Object.freeze(result);
}
export function corePaintGridPlacement(row, column, rowSpan = 1, columnSpan = 1) {
  const values = [row, column, rowSpan, columnSpan].map(Number);
  if (!values.every(Number.isInteger) || values[0] < 1 || values[1] < 1 || values[2] < 1 || values[3] < 1) throw new CoreWebAuthoringError("Grid placement coordinates and spans must be positive integers.", "CORE_WEB_INVALID_GRID_PLACEMENT");
  return Object.freeze({ gridRow: values[2] === 1 ? String(values[0]) : values[0] + " / span " + values[2], gridColumn: values[3] === 1 ? String(values[1]) : values[1] + " / span " + values[3] });
}
export function corePaintFlexFlow(direction = "row", wrap = "nowrap") {
  if (!["row", "row-reverse", "column", "column-reverse"].includes(direction) || !["nowrap", "wrap", "wrap-reverse"].includes(wrap)) throw new CoreWebAuthoringError("Invalid flex flow configuration.", "CORE_WEB_INVALID_FLEX_FLOW");
  return Object.freeze({ display: "flex", flexFlow: direction + " " + wrap });
}
export function corePaintAlign(value = "center", axis = "items") {
  const allowed = ["normal", "start", "end", "center", "stretch", "baseline", "flex-start", "flex-end"];
  if (!allowed.includes(value) || !["items", "self", "content"].includes(axis)) throw new CoreWebAuthoringError("Invalid alignment preset.", "CORE_WEB_INVALID_ALIGNMENT");
  return Object.freeze({ [axis === "items" ? "alignItems" : axis === "self" ? "alignSelf" : "alignContent"]: value });
}
export function corePaintJustify(value = "center", axis = "content") {
  const allowed = ["normal", "start", "end", "center", "space-between", "space-around", "space-evenly", "stretch", "flex-start", "flex-end"];
  if (!allowed.includes(value) || !["content", "items", "self"].includes(axis)) throw new CoreWebAuthoringError("Invalid justification preset.", "CORE_WEB_INVALID_JUSTIFICATION");
  return Object.freeze({ [axis === "content" ? "justifyContent" : axis === "items" ? "justifyItems" : "justifySelf"]: value });
}
export function corePaintObjectFit(value = "cover", position = "center") {
  if (!["contain", "cover", "fill", "none", "scale-down"].includes(value)) throw new CoreWebAuthoringError("Invalid object-fit preset.", "CORE_WEB_INVALID_OBJECT_FIT");
  return Object.freeze({ objectFit: value, objectPosition: cssValue(position, "object-position") });
}
export function corePaintAspectRatio(width = 1, height = 1) { return Object.freeze({ aspectRatio: corePaintRatio(width, height) }); }
export function corePaintTextAlign(value = "start") {
  if (!["start", "end", "left", "right", "center", "justify", "match-parent"].includes(value)) throw new CoreWebAuthoringError("Invalid text alignment.", "CORE_WEB_INVALID_TEXT_ALIGN");
  return Object.freeze({ textAlign: value });
}
export function corePaintTextDecoration(line = "none", style = "solid", color = "currentColor") {
  if (!["none", "underline", "overline", "line-through", "underline overline"].includes(line) || !["solid", "double", "dotted", "dashed", "wavy"].includes(style)) throw new CoreWebAuthoringError("Invalid text decoration preset.", "CORE_WEB_INVALID_TEXT_DECORATION");
  return Object.freeze({ textDecorationLine: line, textDecorationStyle: style, textDecorationColor: cssValue(color, "text-decoration-color") });
}
export function corePaintLetterSpacing(value = "normal") { return Object.freeze({ letterSpacing: cssValue(value, "letter-spacing") }); }
export function corePaintWordSpacing(value = "normal") { return Object.freeze({ wordSpacing: cssValue(value, "word-spacing") }); }
export function corePaintWhiteSpace(value = "normal") {
  if (!["normal", "nowrap", "pre", "pre-wrap", "pre-line", "break-spaces"].includes(value)) throw new CoreWebAuthoringError("Invalid white-space mode.", "CORE_WEB_INVALID_WHITE_SPACE");
  return Object.freeze({ whiteSpace: value });
}
export function corePaintTextOverflow(value = "ellipsis") {
  if (!["clip", "ellipsis"].includes(value)) throw new CoreWebAuthoringError("Text overflow must be clip or ellipsis.", "CORE_WEB_INVALID_TEXT_OVERFLOW");
  return Object.freeze({ overflow: "hidden", textOverflow: value, whiteSpace: "nowrap" });
}
export function corePaintTransformOrigin(x = "center", y = "center", z = "0") {
  return Object.freeze({ transformOrigin: [x, y, z].map(value => cssValue(value, "transform-origin")).join(" ") });
}
export function corePaintMotion(name, duration = "220ms", easing = "ease", options = {}) {
  const { reduced = "minimize", properties = ["opacity", "transform"] } = options;
  if (!["minimize", "remove", "keep"].includes(reduced) || !Array.isArray(properties) || !properties.length) throw new CoreWebAuthoringError("Invalid accessible motion configuration.", "CORE_WEB_INVALID_MOTION");
  const transition = cssTransition(properties, duration, easing, "0ms");
  const base = Object.freeze({ transition });
  if (reduced === "keep") return base;
  const safeName = String(name || "motion");
  if (!/^[A-Za-z_][A-Za-z0-9_-]*$/.test(safeName)) throw new CoreWebAuthoringError("Invalid motion name.", "CORE_WEB_INVALID_MOTION");
  return Object.freeze({ ...base, reducedMotion: Object.freeze({ query: "(prefers-reduced-motion: reduce)", behavior: reduced }) });
}


// CORE 0.46: validated form composition and reusable design-system primitives.
function coreWebControl(type, label, attributes = {}) {
  const attrs = { type, ...attributes };
  if (label != null && attrs["aria-label"] == null && attrs.id == null) attrs["aria-label"] = String(label);
  return htmlElement("input", attrs);
}
let CORE_FIELD_SEQUENCE = 0;
function coreWebFieldId(attributes, prefix = "core-field") {
  if (attributes.id != null) return htmlId(attributes.id);
  return prefix + "-" + (++CORE_FIELD_SEQUENCE);
}
export function coreWebTextField(label, attributes = {}) {
  const id = coreWebFieldId(attributes, "core-text");
  const input = coreWebControl("text", label, { ...attributes, id });
  return htmlElement("div", { class: "core-field" }, [htmlElement("label", { for: id }, [htmlText(label)]), input]);
}
export function coreWebEmailField(label, attributes = {}) {
  const id = coreWebFieldId(attributes, "core-email");
  return htmlElement("div", { class: "core-field" }, [htmlElement("label", { for: id }, [htmlText(label)]), coreWebControl("email", label, { autocomplete: "email", ...attributes, id })]);
}
export function coreWebNumberField(label, attributes = {}) {
  const id = coreWebFieldId(attributes, "core-number");
  return htmlElement("div", { class: "core-field" }, [htmlElement("label", { for: id }, [htmlText(label)]), coreWebControl("number", label, { ...attributes, id })]);
}
export function coreWebCheckbox(label, attributes = {}) {
  const id = coreWebFieldId(attributes, "core-check");
  return htmlElement("label", { class: "core-choice" }, [coreWebControl("checkbox", label, { ...attributes, id }), htmlText(label)]);
}
export function coreWebRadio(name, value, label, attributes = {}) {
  if (name == null || value == null) throw new TypeError("CORE radio requires a group name and value.");
  const id = coreWebFieldId(attributes, "core-radio");
  return htmlElement("label", { class: "core-choice" }, [coreWebControl("radio", label, { ...attributes, name: String(name), value: String(value), id }), htmlText(label)]);
}
export function coreWebChoiceGroup(name, choices, options = {}) {
  if (typeof name !== "string" || !name.trim() || !Array.isArray(choices) || !choices.length) throw new CoreWebAuthoringError("A choice group needs a name and at least one choice.", "CORE_WEB_INVALID_CHOICES");
  const type = options.type === "checkbox" ? "checkbox" : "radio";
  const children = choices.map(choice => {
    if (!choice || choice.value == null || choice.label == null) throw new TypeError("Each choice needs a value and label.");
    return type === "radio"
      ? coreWebRadio(name, choice.value, choice.label, { checked: choice.checked === true, disabled: choice.disabled === true })
      : htmlElement("label", { class: "core-choice" }, [coreWebControl("checkbox", choice.label, { name, value: String(choice.value), checked: choice.checked === true, disabled: choice.disabled === true }), htmlText(choice.label)]);
  });
  return htmlElement("fieldset", { class: "core-choice-group", disabled: options.disabled === true }, [
    ...(options.legend == null ? [] : [htmlElement("legend", {}, [htmlText(options.legend)])]), ...children
  ]);
}
export function coreWebRange(label, attributes = {}) {
  const id = coreWebFieldId(attributes, "core-range");
  const min = attributes.min == null ? 0 : Number(attributes.min), max = attributes.max == null ? 100 : Number(attributes.max);
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) throw new CoreWebAuthoringError("Range maximum must exceed its minimum.", "CORE_WEB_INVALID_RANGE");
  return htmlElement("label", { class: "core-range" }, [htmlText(label), coreWebControl("range", label, { ...attributes, min, max, id })]);
}
export function coreWebDateField(label, attributes = {}) {
  const id = coreWebFieldId(attributes, "core-date");
  return htmlElement("div", { class: "core-field" }, [htmlElement("label", { for: id }, [htmlText(label)]), coreWebControl("date", label, { ...attributes, id })]);
}
export function coreWebFileField(label, attributes = {}) {
  const id = coreWebFieldId(attributes, "core-file");
  const accept = attributes.accept == null ? undefined : String(attributes.accept);
  return htmlElement("div", { class: "core-field" }, [htmlElement("label", { for: id }, [htmlText(label)]), coreWebControl("file", label, { ...attributes, ...(accept == null ? {} : { accept }), id })]);
}
export function coreWebFormGroup(label, children, attributes = {}) {
  const content = coreWebChildren(children);
  return htmlElement("fieldset", attributes, [...(label == null ? [] : [htmlElement("legend", {}, [htmlText(label)])]), ...content]);
}
export function coreWebFormActions(actions, attributes = {}) {
  if (!Array.isArray(actions)) throw new TypeError("Form actions must be an array.");
  const nodes = actions.map(action => {
    if (!action || action.label == null) throw new TypeError("Each form action needs a label.");
    const kind = action.kind === "submit" ? "submit" : action.kind === "reset" ? "reset" : "button";
    return htmlElement("button", { type: kind, disabled: action.disabled === true, name: action.name, value: action.value, class: action.class }, [htmlText(action.label)]);
  });
  return htmlElement("div", { class: "core-form-actions", ...attributes }, nodes);
}
export function coreWebErrorMessage(message, attributes = {}) {
  return htmlElement("p", { role: "alert", "aria-live": "polite", class: "core-error", ...attributes }, [htmlText(message)]);
}
export function coreWebValidation(rules = {}) {
  const allowed = new Set(["required","minLength","maxLength","min","max","pattern","email","url"]);
  const result = {};
  for (const [key, value] of ownEntries(rules, "CORE validation rules")) {
    if (!allowed.has(key)) throw new CoreWebAuthoringError("Unsupported validation rule '" + key + "'.", "CORE_WEB_INVALID_VALIDATION_RULE");
    if (key === "required" || key === "email" || key === "url") {
      if (typeof value !== "boolean") throw new TypeError(key + " validation must be boolean.");
      if (value) result[key === "email" ? "type" : key === "url" ? "type" : key] = key === "email" || key === "url" ? key : true;
    } else if (key === "pattern") {
      const pattern = String(value);
      if (!pattern || pattern.length > 256 || /[\n\r]/.test(pattern)) throw new CoreWebAuthoringError("Invalid validation pattern.", "CORE_WEB_INVALID_PATTERN");
      result.pattern = pattern;
    } else {
      const n = Number(value);
      if (!Number.isInteger(n) || n < 0) throw new CoreWebAuthoringError("Validation bounds must be non-negative integers.", "CORE_WEB_INVALID_VALIDATION_BOUND");
      result[key] = n;
    }
  }
  if (result.minLength != null && result.maxLength != null && result.minLength > result.maxLength) throw new CoreWebAuthoringError("Minimum length cannot exceed maximum length.", "CORE_WEB_INVALID_VALIDATION_RANGE");
  if (result.min != null && result.max != null && result.min > result.max) throw new CoreWebAuthoringError("Minimum cannot exceed maximum.", "CORE_WEB_INVALID_VALIDATION_RANGE");
  return Object.freeze(result);
}
export function coreWebFormState(initial = {}) {
  const entries = ownEntries(initial, "CORE form state");
  const values = {};
  for (const [key, value] of entries) {
    if (!/^[A-Za-z_][A-Za-z0-9_-]*$/.test(key)) throw new CoreWebAuthoringError("Invalid form state field name.", "CORE_WEB_INVALID_STATE_KEY");
    if (typeof value === "function" || typeof value === "symbol") throw new TypeError("Form state values must be serializable primitives or structures.");
    values[key] = value;
  }
  return Object.freeze({ kind: "CORE_FORM_STATE", values: Object.freeze(values), valid: null, dirty: false, submitted: false });
}
export function corePaintBreakpoint(name, minimum, maximum) {
  if (!/^[A-Za-z][A-Za-z0-9_-]*$/.test(String(name))) throw new CoreWebAuthoringError("Invalid breakpoint name.", "CORE_WEB_INVALID_BREAKPOINT");
  const min = minimum == null ? null : cssValue(minimum, "min-width");
  const max = maximum == null ? null : cssValue(maximum, "max-width");
  if (min == null && max == null) throw new CoreWebAuthoringError("A breakpoint needs a minimum or maximum width.", "CORE_WEB_INVALID_BREAKPOINT");
  return Object.freeze({ name: String(name), query: "(" + [min == null ? null : "min-width: " + min, max == null ? null : "max-width: " + max].filter(Boolean).join(") and (") + ")" });
}
export function corePaintFluidType(minimum, preferred, maximum) {
  return Object.freeze({ fontSize: corePaintClamp(minimum, preferred, maximum) });
}
export function corePaintContainer(name = "core-layout", type = "inline-size") {
  if (!/^[A-Za-z_][A-Za-z0-9_-]*$/.test(name) || !["normal","size","inline-size","block-size","style"].includes(type)) throw new CoreWebAuthoringError("Invalid container configuration.", "CORE_WEB_INVALID_CONTAINER");
  return Object.freeze({ containerName: name, containerType: type });
}
export function corePaintTheme(name, tokens) {
  if (!/^[A-Za-z][A-Za-z0-9_-]*$/.test(String(name))) throw new CoreWebAuthoringError("Invalid theme name.", "CORE_WEB_INVALID_THEME");
  const entries = ownEntries(tokens, "CORE theme tokens");
  if (!entries.length) throw new CoreWebAuthoringError("A theme needs at least one token.", "CORE_WEB_EMPTY_THEME");
  const result = {};
  for (const [key, value] of entries) {
    if (!/^[A-Za-z][A-Za-z0-9_-]*$/.test(key)) throw new CoreWebAuthoringError("Invalid theme token name.", "CORE_WEB_INVALID_THEME_TOKEN");
    result["--core-" + key] = cssValue(value, key);
  }
  return Object.freeze({ name: String(name), variables: Object.freeze(result) });
}
export function corePaintThemeTokens(tokens) {
  const theme = corePaintTheme("custom", tokens);
  return theme.variables;
}
export function corePaintPalette(colors) {
  const entries = ownEntries(colors, "CORE palette");
  if (!entries.length) throw new CoreWebAuthoringError("A palette needs at least one color.", "CORE_WEB_EMPTY_PALETTE");
  const palette = {};
  for (const [name, value] of entries) {
    if (!/^[A-Za-z][A-Za-z0-9_-]*$/.test(name)) throw new CoreWebAuthoringError("Invalid palette color name.", "CORE_WEB_INVALID_PALETTE");
    palette[name] = cssValue(value, "color");
  }
  return Object.freeze(palette);
}
export function corePaintSpacingScale(base = 4, steps = [0,1,2,3,4,6,8,12,16]) {
  const unit = Number(base);
  if (!Number.isFinite(unit) || unit <= 0 || !Array.isArray(steps) || !steps.length) throw new CoreWebAuthoringError("Invalid spacing scale.", "CORE_WEB_INVALID_SPACING_SCALE");
  const scale = {};
  for (const step of steps) {
    const n = Number(step);
    if (!Number.isFinite(n) || n < 0) throw new CoreWebAuthoringError("Spacing steps must be non-negative.", "CORE_WEB_INVALID_SPACING_SCALE");
    scale["--core-space-" + String(step).replace(/[^A-Za-z0-9_-]/g, "-")] = (unit * n) + "px";
  }
  return Object.freeze(scale);
}
export function corePaintTypeScale(base = "1rem", ratio = 1.25, steps = [-2,-1,0,1,2,3]) {
  const factor = Number(ratio);
  if (!Number.isFinite(factor) || factor <= 1 || !Array.isArray(steps) || !steps.length) throw new CoreWebAuthoringError("Type scale ratio must exceed one.", "CORE_WEB_INVALID_TYPE_SCALE");
  const scale = {};
  for (const step of steps) {
    const n = Number(step);
    if (!Number.isInteger(n) || n < -8 || n > 12) throw new CoreWebAuthoringError("Type scale steps must be integers from -8 to 12.", "CORE_WEB_INVALID_TYPE_SCALE");
    const multiplier = factor ** n;
    scale["--core-type-" + (n < 0 ? "minus-" + Math.abs(n) : n)] = n === 0 ? cssValue(base, "font-size") : "calc(" + cssValue(base, "font-size") + " * " + Number(multiplier.toFixed(8)) + ")";
  }
  return Object.freeze(scale);
}
export function corePaintFocusRing(color = "#08FFC8", width = "3px", offset = "2px") {
  return Object.freeze({ outline: cssValue(width, "outline-width") + " solid " + cssValue(color, "outline-color"), outlineOffset: cssValue(offset, "outline-offset") });
}
export function corePaintElevation(level = 1, color = "#000000") {
  const n = Number(level);
  if (!Number.isInteger(n) || n < 0 || n > 5) throw new CoreWebAuthoringError("Elevation level must be from zero to five.", "CORE_WEB_INVALID_ELEVATION");
  const shadows = ["none", "0 1px 2px ", "0 2px 6px ", "0 4px 12px ", "0 8px 24px ", "0 16px 40px "];
  return Object.freeze({ boxShadow: n === 0 ? "none" : shadows[n] + cssValue(color, "shadow-color") });
}


const CORE_WEB_EVENTS = new Set(["click","input","change","submit","focus","blur","keydown","keyup"]);
const CORE_WEB_ACTIONS = new Set(["set","toggle","increment","decrement","submit","reset","navigate","show","hide"]);
export function coreWebAction(name, payload = {}) {
  const action = String(name);
  if (!CORE_WEB_ACTIONS.has(action)) throw new CoreWebAuthoringError("Unsupported CORE UI action.", "CORE_WEB_INVALID_ACTION");
  return Object.freeze({ kind:"CORE_ACTION", action, payload:Object.freeze(Object.fromEntries(ownEntries(payload,"CORE action payload"))) });
}
export function coreWebEvent(event, action, options = {}) {
  const type = String(event).toLowerCase();
  if (!CORE_WEB_EVENTS.has(type)) throw new CoreWebAuthoringError("Unsupported CORE UI event.", "CORE_WEB_INVALID_EVENT");
  if (!action || action.kind !== "CORE_ACTION") throw new TypeError("Events require a coreWebAction descriptor.");
  const flags = { preventDefault:options.preventDefault === true, stopPropagation:options.stopPropagation === true, once:options.once === true };
  return Object.freeze({ kind:"CORE_EVENT", event:type, action, options:Object.freeze(flags) });
}
export function coreWebState(name, initialValue) {
  const key=String(name);
  if (!/^[A-Za-z_][A-Za-z0-9_-]*$/.test(key)) throw new CoreWebAuthoringError("Invalid state name.","CORE_WEB_INVALID_STATE_NAME");
  if (typeof initialValue === "function" || typeof initialValue === "symbol") throw new TypeError("State must be serializable.");
  return Object.freeze({kind:"CORE_STATE",name:key,initialValue});
}
export function coreWebToggle(label, options = {}) {
  const {pressed=false,...attrs}=options;
  if(typeof pressed!=="boolean") throw new TypeError("pressed must be boolean.");
  return htmlElement("button",{type:"button","aria-pressed":String(pressed),...attrs},[htmlText(label)]);
}
export function coreWebTabs(tabs, options = {}) {
  if(!Array.isArray(tabs)||!tabs.length) throw new CoreWebAuthoringError("Tabs require items.","CORE_WEB_EMPTY_TABS");
  const selected=options.selected==null?0:Number(options.selected);
  if(!Number.isInteger(selected)||selected<0||selected>=tabs.length) throw new CoreWebAuthoringError("Invalid selected tab.","CORE_WEB_INVALID_TAB");
  const ids=tabs.map((tab,i)=>{if(!tab||tab.label==null||tab.content==null) throw new TypeError("Tabs need label and content.");return {id:String(tab.id||"core-tab-"+i),label:String(tab.label),content:tab.content};});
  const buttons=ids.map((tab,i)=>htmlElement("button",{type:"button",role:"tab",id:tab.id+"-button","aria-controls":tab.id,"aria-selected":String(i===selected),tabindex:i===selected?0:-1},[htmlText(tab.label)]));
  const panels=ids.map((tab,i)=>htmlElement("section",{role:"tabpanel",id:tab.id,"aria-labelledby":tab.id+"-button",...(i===selected?{}:{hidden:true})},coreWebChildren(tab.content)));
  return htmlElement("div",{class:"core-tabs"},[htmlElement("div",{role:"tablist","aria-label":String(options.label||"Sections")},buttons),...panels]);
}
export function coreWebAccordion(items) {
  if(!Array.isArray(items)||!items.length) throw new CoreWebAuthoringError("Accordion requires items.","CORE_WEB_EMPTY_ACCORDION");
  return htmlElement("div",{class:"core-accordion"},items.map(item=>{if(!item||item.title==null) throw new TypeError("Accordion item needs title.");return htmlElement("details",{open:item.open===true},[htmlElement("summary",{},[htmlText(item.title)]),htmlElement("div",{class:"core-accordion-content"},coreWebChildren(item.content==null?"":item.content))]);}));
}
export function coreWebToast(message, options = {}) {
  const tone=options.tone||"info";
  if(!["info","success","warning","error"].includes(tone)) throw new CoreWebAuthoringError("Invalid toast tone.","CORE_WEB_INVALID_TOAST");
  return htmlElement("div",{role:tone==="error"?"alert":"status","aria-live":tone==="error"?"assertive":"polite","data-tone":tone},coreWebChildren(message));
}
export function coreWebTooltip(label, content, attributes = {}) {
  return htmlElement("span",{title:String(content),"aria-label":String(label),...attributes},[htmlText(label)]);
}
export function coreWebMenu(label, items, options = {}) {
  if(!Array.isArray(items)) throw new TypeError("Menu items must be an array.");
  return htmlElement("details",{class:"core-menu",...(options.id==null?{}:{id:htmlId(options.id)})},[
    htmlElement("summary",{},[htmlText(label)]),
    htmlElement("ul",{role:"menu"},items.map(item=>{
      if(!item||item.label==null) throw new TypeError("Menu item needs a label.");
      const child=item.href==null?htmlElement("button",{type:"button",role:"menuitem",disabled:item.disabled===true},[htmlText(item.label)]):htmlElement("a",{role:"menuitem",href:validateUrl(item.href,"href"),"aria-disabled":String(item.disabled===true)},[htmlText(item.label)]);
      return htmlElement("li",{role:"none"},[child]);
    }))
  ]);
}
export function coreWebPopover(label, content, options = {}) {
  if(options.open!=null&&typeof options.open!=="boolean") throw new TypeError("Popover open must be boolean.");
  return htmlElement("details",{class:"core-popover",open:options.open===true,...(options.id==null?{}:{id:htmlId(options.id)})},[
    htmlElement("summary",{},[htmlText(label)]),
    htmlElement("div",{class:"core-popover-content"},coreWebChildren(content))
  ]);
}


export function corePaintStateRule(selector, state, declarations) {
  const allowed=new Set(["hover","focus","focus-visible","active","disabled","checked","visited","first-child","last-child"]);
  const key=String(state);
  if(!allowed.has(key)) throw new CoreWebAuthoringError("Unsupported CSS state selector.","CORE_WEB_INVALID_STATE_SELECTOR");
  return cssRule(String(selector)+":"+key,declarations);
}
export function corePaintPseudoRule(selector, pseudo, declarations) {
  const allowed=new Set(["before","after","marker","placeholder","selection","backdrop","file-selector-button"]);
  const key=String(pseudo);
  if(!allowed.has(key)) throw new CoreWebAuthoringError("Unsupported CSS pseudo-element.","CORE_WEB_INVALID_PSEUDO");
  return cssRule(String(selector)+"::"+key,declarations);
}
export function corePaintMediaQuery(condition, rules) {
  if(!Array.isArray(rules)||rules.some(rule=>!rule||typeof rule.selector!=="string")) throw new TypeError("Media query requires CORE CSS rules.");
  return cssMedia(condition,rules);
}
export function corePaintContainerQuery(condition, rules, name) {
  if(!Array.isArray(rules)||rules.some(rule=>!rule||typeof rule.selector!=="string")) throw new TypeError("Container query requires CORE CSS rules.");
  return cssContainer(condition,rules,name);
}
export function corePaintReducedMotion(rules) {
  if(!Array.isArray(rules)||rules.some(rule=>!rule||typeof rule.selector!=="string")) throw new TypeError("Reduced-motion rules must be CORE CSS rules.");
  return cssMedia("(prefers-reduced-motion: reduce)",rules);
}
export function corePaintKeyframes(name, frames) {
  return cssKeyframes(name,frames);
}
export function corePaintAnimationPreset(name, duration="500ms", easing="ease") {
  const presets={
    "fade-in":{from:{opacity:0},to:{opacity:1}},
    "slide-up":{from:{opacity:0,transform:"translateY(12px)"},to:{opacity:1,transform:"translateY(0)"}},
    "pulse":{from:{opacity:1},to:{opacity:0.55}},
    "spin":{from:{transform:"rotate(0deg)"},to:{transform:"rotate(360deg)"}}
  };
  const key=String(name);
  if(!Object.hasOwn(presets,key)) throw new CoreWebAuthoringError("Unknown animation preset.","CORE_WEB_INVALID_ANIMATION_PRESET");
  const frames=Object.entries(presets[key]).map(([at,declarations])=>({at,declarations}));
  const timing=cssValue(duration,"animation-duration"),curve=cssValue(easing,"animation-timing-function");
  return Object.freeze({name:"core-"+key,keyframes:cssKeyframes("core-"+key,frames),animation:"core-"+key+" "+timing+" "+curve+" both",reducedMotion:"none"});
}
export function corePaintTransitionPreset(name) {
  const presets={
    "interactive":["color","background-color","border-color","box-shadow","transform"],
    "fade":["opacity"],
    "transform":["transform"],
    "all":["all"]
  };
  const key=String(name);
  if(!Object.hasOwn(presets,key)) throw new CoreWebAuthoringError("Unknown transition preset.","CORE_WEB_INVALID_TRANSITION_PRESET");
  return Object.freeze({transition:cssTransition(presets[key],"180ms","ease"),reducedMotion:"none"});
}
export function corePaintScrollSnap(axis="y",strictness="mandatory") {
  if(!["x","y","both","block","inline"].includes(axis)||!["mandatory","proximity"].includes(strictness)) throw new CoreWebAuthoringError("Invalid scroll snap configuration.","CORE_WEB_INVALID_SCROLL_SNAP");
  return Object.freeze({scrollSnapType:axis+" "+strictness,scrollBehavior:"smooth"});
}
export function corePaintGridAutoFlow(direction="row",dense=false) {
  if(!["row","column","row dense","column dense"].includes(direction)||typeof dense!=="boolean") throw new CoreWebAuthoringError("Invalid grid auto-flow configuration.","CORE_WEB_INVALID_GRID_FLOW");
  return Object.freeze({gridAutoFlow:dense&&!direction.includes("dense")?direction+" dense":direction});
}
export function corePaintTextWrap(mode="wrap") {
  if(!["wrap","nowrap","balance","pretty"].includes(mode)) throw new CoreWebAuthoringError("Invalid text wrapping mode.","CORE_WEB_INVALID_TEXT_WRAP");
  return Object.freeze({textWrap:mode});
}
export function corePaintColorScheme(scheme="light dark") {
  if(!["normal","light","dark","light dark","dark light"].includes(scheme)) throw new CoreWebAuthoringError("Invalid color scheme.","CORE_WEB_INVALID_COLOR_SCHEME");
  return Object.freeze({colorScheme:scheme});
}


export function coreWebHeading(level, content, attributes = {}) {
  return htmlHeading(level, content, attributes);
}
export function coreWebButton(label, attributes = {}) {
  return htmlElement("button",{type:"button",...attributes},[htmlText(label)]);
}
export function coreWebImage(src, alt, attributes = {}) {
  return htmlImage(src,alt,attributes);
}
export function coreWebOrderedList(items, attributes = {}) {
  if(!Array.isArray(items)) throw new TypeError("Ordered-list items must be an array.");
  return htmlElement("ol",attributes,items.map(item=>coreWebListItem(item)));
}
export function coreWebUnorderedList(items, attributes = {}) {
  if(!Array.isArray(items)) throw new TypeError("Unordered-list items must be an array.");
  return htmlElement("ul",attributes,items.map(item=>coreWebListItem(item)));
}
export function coreWebBreadcrumbs(items, attributes = {}) {
  if(!Array.isArray(items)||!items.length) throw new CoreWebAuthoringError("Breadcrumbs require at least one item.","CORE_WEB_EMPTY_BREADCRUMBS");
  const nodes=items.map((item,index)=>{
    if(!item||item.label==null) throw new TypeError("Breadcrumb items need a label.");
    const current=index===items.length-1;
    const node=current
      ? htmlElement("span",{"aria-current":"page"},[htmlText(item.label)])
      : coreWebAnchor(item.label,item.href==null?"#":item.href);
    return htmlElement("li",{},[node]);
  });
  return htmlElement("nav",{"aria-label":"Breadcrumb",...attributes},[htmlElement("ol",{},nodes)]);
}
export function coreWebCard(content, attributes = {}) {
  const {class:customClass,...rest}=attributes;
  return htmlElement("article",{...rest,class:htmlClass("core-card",customClass)},coreWebChildren(content));
}
export function coreWebBadge(label, options = {}) {
  const tone=options.tone||"neutral";
  if(!["neutral","info","success","warning","error"].includes(tone)) throw new CoreWebAuthoringError("Invalid badge tone.","CORE_WEB_INVALID_BADGE_TONE");
  return htmlElement("span",{class:htmlClass("core-badge",options.class),"data-tone":tone},[htmlText(label)]);
}
export function coreWebCallout(content, options = {}) {
  const tone=options.tone||"info";
  if(!["info","success","warning","error"].includes(tone)) throw new CoreWebAuthoringError("Invalid callout tone.","CORE_WEB_INVALID_CALLOUT_TONE");
  return htmlElement("aside",{class:htmlClass("core-callout",options.class),"data-tone":tone,role:tone==="error"?"alert":"note"},coreWebChildren(content));
}
export function coreWebDivider(attributes = {}) {
  return htmlElement("hr",{"aria-hidden":"true",...attributes});
}
export function coreWebSkipLink(label="Skip to main content", href="#main-content", attributes = {}) {
  const {class:customClass,...rest}=attributes;
  return htmlElement("a",{...rest,class:htmlClass("core-skip-link",customClass),href:validateUrl(href,"href")},[htmlText(label)]);
}
export function coreWebVisuallyHidden(content, attributes = {}) {
  const {class:customClass,...rest}=attributes;
  return htmlElement("span",{...rest,class:htmlClass("core-visually-hidden",customClass)},coreWebChildren(content));
}
export function coreWebBlockquote(content, citation, attributes = {}) {
  const attrs=citation==null?attributes:{...attributes,cite:validateUrl(citation,"cite")};
  return htmlElement("blockquote",attrs,coreWebChildren(content));
}


const CORE_INPUT_TYPES = new Set(["text","password","search","tel","url","color","time","month","week","datetime-local"]);
export function coreWebInputField(type, label, attributes = {}) {
  const kind=String(type);
  if(!CORE_INPUT_TYPES.has(kind)) throw new CoreWebAuthoringError("Unsupported CORE input type.","CORE_WEB_INVALID_INPUT_TYPE");
  const id=coreWebFieldId(attributes,"core-"+kind);
  return htmlElement("div",{class:"core-field"},[
    htmlElement("label",{for:id},[htmlText(label)]),
    coreWebControl(kind,label,{...attributes,id})
  ]);
}
export function coreWebPasswordField(label, attributes = {}) { return coreWebInputField("password",label,{autocomplete:"current-password",...attributes}); }
export function coreWebSearchField(label, attributes = {}) { return coreWebInputField("search",label,{...attributes}); }
export function coreWebTelephoneField(label, attributes = {}) { return coreWebInputField("tel",label,{autocomplete:"tel",...attributes}); }
export function coreWebUrlField(label, attributes = {}) { return coreWebInputField("url",label,{autocomplete:"url",...attributes}); }
export function coreWebColorField(label, attributes = {}) { return coreWebInputField("color",label,{...attributes}); }
export function coreWebTimeField(label, attributes = {}) { return coreWebInputField("time",label,{...attributes}); }
export function coreWebMonthField(label, attributes = {}) { return coreWebInputField("month",label,{...attributes}); }
export function coreWebWeekField(label, attributes = {}) { return coreWebInputField("week",label,{...attributes}); }
export function coreWebDateTimeField(label, attributes = {}) { return coreWebInputField("datetime-local",label,{...attributes}); }
export function coreWebHiddenField(name, value, attributes = {}) {
  if(name==null) throw new TypeError("Hidden fields require a name.");
  return htmlElement("input",{...attributes,type:"hidden",name:String(name),value:String(value==null?"":value)});
}
export function coreWebSubmitButton(label="Submit", attributes = {}) {
  return htmlElement("button",{...attributes,type:"submit"},[htmlText(label)]);
}
export function coreWebResetButton(label="Reset", attributes = {}) {
  return htmlElement("button",{...attributes,type:"reset"},[htmlText(label)]);
}
export function coreWebRequiredMark(label="Required", attributes = {}) {
  return htmlElement("abbr",{...attributes,title:String(label)},[htmlText("*")]);
}


export function corePaintFontFamily(family) {
  const value=cssValue(family,"font-family");
  if(/[<>]/.test(value)) throw new CoreWebAuthoringError("Invalid font family.","CORE_WEB_INVALID_FONT_FAMILY");
  return Object.freeze({fontFamily:value});
}
export function corePaintFontWeight(weight="400") {
  const value=String(weight);
  if(!["normal","bold","bolder","lighter"].includes(value)&&!(Number.isInteger(Number(value))&&Number(value)>=100&&Number(value)<=900&&Number(value)%100===0)) throw new CoreWebAuthoringError("Font weight must be normal, bold, bolder, lighter, or 100-900.","CORE_WEB_INVALID_FONT_WEIGHT");
  return Object.freeze({fontWeight:value});
}
export function corePaintLineHeight(value=1.5) {
  const n=Number(value);
  const result=typeof value==="number"||/^\d+(?:\.\d+)?$/.test(String(value))?n:cssValue(value,"line-height");
  if(typeof result==="number"&&(!Number.isFinite(result)||result<=0)) throw new CoreWebAuthoringError("Line height must be positive.","CORE_WEB_INVALID_LINE_HEIGHT");
  return Object.freeze({lineHeight:result});
}
export function corePaintTextTransform(mode="none") {
  if(!["none","capitalize","uppercase","lowercase","full-width","full-size-kana"].includes(mode)) throw new CoreWebAuthoringError("Invalid text transform.","CORE_WEB_INVALID_TEXT_TRANSFORM");
  return Object.freeze({textTransform:mode});
}
export function corePaintTextIndent(value) { return Object.freeze({textIndent:cssValue(value,"text-indent")}); }
export function corePaintListStyle(type="disc",position="outside") {
  const types=["none","disc","circle","square","decimal","decimal-leading-zero","lower-roman","upper-roman","lower-alpha","upper-alpha"];
  if(!types.includes(type)||!["inside","outside"].includes(position)) throw new CoreWebAuthoringError("Invalid list style.","CORE_WEB_INVALID_LIST_STYLE");
  return Object.freeze({listStyleType:type,listStylePosition:position});
}
export function corePaintBorderStyle(style="solid") {
  if(!["none","hidden","dotted","dashed","solid","double","groove","ridge","inset","outset"].includes(style)) throw new CoreWebAuthoringError("Invalid border style.","CORE_WEB_INVALID_BORDER_STYLE");
  return Object.freeze({borderStyle:style});
}
export function corePaintBoxSizing(mode="border-box") {
  if(!["content-box","border-box"].includes(mode)) throw new CoreWebAuthoringError("Invalid box sizing mode.","CORE_WEB_INVALID_BOX_SIZING");
  return Object.freeze({boxSizing:mode});
}
export function corePaintObjectPosition(x="50%",y="50%") {
  return Object.freeze({objectPosition:cssValue(x,"object-position")+" "+cssValue(y,"object-position")});
}
export function corePaintScrollBehavior(mode="smooth") {
  if(!["auto","smooth"].includes(mode)) throw new CoreWebAuthoringError("Invalid scroll behavior.","CORE_WEB_INVALID_SCROLL_BEHAVIOR");
  return Object.freeze({scrollBehavior:mode});
}
export function corePaintPointerEvents(mode="auto") {
  if(!["auto","none"].includes(mode)) throw new CoreWebAuthoringError("Invalid pointer events mode.","CORE_WEB_INVALID_POINTER_EVENTS");
  return Object.freeze({pointerEvents:mode});
}
export function corePaintUserSelect(mode="none") {
  if(!["auto","text","none","contain","all"].includes(mode)) throw new CoreWebAuthoringError("Invalid user selection mode.","CORE_WEB_INVALID_USER_SELECT");
  return Object.freeze({userSelect:mode});
}
export function corePaintVisibility(mode="visible") {
  if(!["visible","hidden","collapse"].includes(mode)) throw new CoreWebAuthoringError("Invalid visibility mode.","CORE_WEB_INVALID_VISIBILITY");
  return Object.freeze({visibility:mode});
}
export function corePaintZIndex(value) {
  const n=Number(value);
  if(value!=="auto"&&(!Number.isInteger(n)||!Number.isSafeInteger(n))) throw new CoreWebAuthoringError("Z-index must be auto or a safe integer.","CORE_WEB_INVALID_Z_INDEX");
  return Object.freeze({zIndex:value==="auto"?"auto":n});
}
export function corePaintOutlineOffset(value="2px") {
  return Object.freeze({outlineOffset:cssValue(value,"outline-offset")});
}


export function coreWebTableCell(content, attributes = {}) {
  return htmlElement("td",attributes,coreWebChildren(content));
}
export function coreWebTableHeaderCell(content, attributes = {}) {
  const attrs={scope:"col",...attributes};
  if(!["row","col","rowgroup","colgroup"].includes(attrs.scope)) throw new CoreWebAuthoringError("Invalid table header scope.","CORE_WEB_INVALID_TABLE_SCOPE");
  return htmlElement("th",attrs,coreWebChildren(content));
}
export function coreWebTableCaption(content, attributes = {}) {
  return htmlElement("caption",attributes,coreWebChildren(content));
}
export function coreWebTableHead(rows, attributes = {}) { return coreWebTableSection("thead",rows,attributes); }
export function coreWebTableBody(rows, attributes = {}) { return coreWebTableSection("tbody",rows,attributes); }
export function coreWebTableFoot(rows, attributes = {}) { return coreWebTableSection("tfoot",rows,attributes); }
export function coreWebDataTable(caption, sections, attributes = {}) {
  if(!Array.isArray(sections)||sections.some(section=>!section||section.type!=="element"||!["thead","tbody","tfoot"].includes(section.tag))) throw new TypeError("Data tables require structured CORE table sections.");
  const title=caption==null?[]:[coreWebTableCaption(caption)];
  return htmlElement("table",attributes,[...title,...sections]);
}
export function coreWebAbbreviation(content, title, attributes = {}) {
  if(title==null||!String(title).trim()) throw new TypeError("Abbreviations require an expanded title.");
  return htmlElement("abbr",{title:String(title),...attributes},coreWebChildren(content));
}
export function coreWebKeyboard(content, attributes = {}) { return coreWebElement("kbd",content,attributes); }
export function coreWebSample(content, attributes = {}) { return coreWebElement("samp",content,attributes); }
export function coreWebVariable(content, attributes = {}) { return coreWebElement("var",content,attributes); }
export function coreWebRuby(base, annotation, attributes = {}) {
  return htmlElement("ruby",attributes,[...coreWebChildren(base),htmlElement("rt",{},coreWebChildren(annotation))]);
}
export function coreWebWordBreak() { return htmlElement("wbr"); }
export function coreWebLineBreak(attributes = {}) { return htmlElement("br",attributes); }


export function corePaintFlexBasis(value="auto") { return Object.freeze({flexBasis:cssValue(value,"flex-basis")}); }
export function corePaintFlexGrow(value=1) {
  const n=Number(value); if(!Number.isFinite(n)||n<0) throw new CoreWebAuthoringError("Flex grow must be a non-negative number.","CORE_WEB_INVALID_FLEX_GROW");
  return Object.freeze({flexGrow:n});
}
export function corePaintFlexShrink(value=1) {
  const n=Number(value); if(!Number.isFinite(n)||n<0) throw new CoreWebAuthoringError("Flex shrink must be a non-negative number.","CORE_WEB_INVALID_FLEX_SHRINK");
  return Object.freeze({flexShrink:n});
}
export function corePaintFlexOrder(value=0) {
  const n=Number(value); if(!Number.isInteger(n)) throw new CoreWebAuthoringError("Flex order must be an integer.","CORE_WEB_INVALID_FLEX_ORDER");
  return Object.freeze({order:n});
}
export function corePaintAlignSelf(value="auto") {
  if(!["auto","normal","start","end","center","stretch","self-start","self-end","flex-start","flex-end","baseline"].includes(value)) throw new CoreWebAuthoringError("Invalid align-self value.","CORE_WEB_INVALID_ALIGN_SELF");
  return Object.freeze({alignSelf:value});
}
export function corePaintJustifySelf(value="auto") {
  if(!["auto","normal","start","end","center","stretch","self-start","self-end","baseline"].includes(value)) throw new CoreWebAuthoringError("Invalid justify-self value.","CORE_WEB_INVALID_JUSTIFY_SELF");
  return Object.freeze({justifySelf:value});
}
export function corePaintPlaceItems(align="stretch",justify=align) {
  const allowed=["normal","start","end","center","stretch","baseline","self-start","self-end"];
  if(!allowed.includes(align)||!allowed.includes(justify)) throw new CoreWebAuthoringError("Invalid place-items values.","CORE_WEB_INVALID_PLACE_ITEMS");
  return Object.freeze({placeItems:align+" "+justify});
}
export function corePaintGridAutoRows(value="auto") { return Object.freeze({gridAutoRows:cssValue(value,"grid-auto-rows")}); }
export function corePaintGridAutoColumns(value="auto") { return Object.freeze({gridAutoColumns:cssValue(value,"grid-auto-columns")}); }
export function corePaintGridTemplateAreas(rows) {
  if(!Array.isArray(rows)||!rows.length) throw new CoreWebAuthoringError("Grid template areas require row strings.","CORE_WEB_INVALID_GRID_AREAS");
  const parsed=rows.map(row=>{
    const tokens=String(row).trim().split(/\s+/);
    if(!tokens.length||tokens.some(token=>token!=="."&&!/^[A-Za-z_][A-Za-z0-9_-]*$/.test(token))) throw new CoreWebAuthoringError("Invalid grid area name.","CORE_WEB_INVALID_GRID_AREAS");
    return tokens;
  });
  const width=parsed[0].length;
  if(parsed.some(row=>row.length!==width)) throw new CoreWebAuthoringError("Grid template rows must have equal column counts.","CORE_WEB_INVALID_GRID_AREAS");
  return Object.freeze({gridTemplateAreas:parsed.map(row=>'"'+row.join(" ")+'"').join(" ")});
}
export function corePaintPlaceContent(align="normal",justify=align) {
  const allowed=["normal","start","end","center","stretch","space-between","space-around","space-evenly","baseline"];
  if(!allowed.includes(align)||!allowed.includes(justify)) throw new CoreWebAuthoringError("Invalid place-content values.","CORE_WEB_INVALID_PLACE_CONTENT");
  return Object.freeze({placeContent:align+" "+justify});
}


/** Register a typed CSS custom property using the CSS Properties and Values API. */
export function corePaintProperty(name, syntax, inherits, initialValue) {
  const key = String(name);
  if (!/^--[A-Za-z_][A-Za-z0-9_-]*$/.test(key)) throw new CoreWebAuthoringError("Registered custom properties must use a valid --name.", "CORE_WEB_INVALID_PROPERTY_NAME");
  const supported = new Set(["*", "<length>", "<number>", "<integer>", "<percentage>", "<length-percentage>", "<color>", "<image>", "<url>", "<angle>", "<time>", "<resolution>", "<transform-function>", "<transform-list>"]);
  const grammar = String(syntax);
  if (!supported.has(grammar)) throw new CoreWebAuthoringError("Unsupported registered-property syntax.", "CORE_WEB_INVALID_PROPERTY_SYNTAX");
  if (typeof inherits !== "boolean") throw new TypeError("Registered property inherits must be a boolean.");
  if (initialValue == null || String(initialValue).trim() === "") throw new CoreWebAuthoringError("Registered properties require an initial value.", "CORE_WEB_MISSING_PROPERTY_INITIAL");
  const value = cssValue(initialValue, key);
  if (grammar !== "*" && /var\s*\(/i.test(value)) throw new CoreWebAuthoringError("Typed registered properties cannot use var() as their initial value.", "CORE_WEB_INVALID_PROPERTY_INITIAL");
  return "@property " + key + " {\n  syntax: " + JSON.stringify(grammar) + ";\n  inherits: " + String(inherits) + ";\n  initial-value: " + value + ";\n}";
}

/** Build a scoped CSS rule block from validated rules. */
export function corePaintScope(startSelector, endSelector, rules) {
  const start = cssBlockHeader("scope start", String(startSelector));
  const end = endSelector == null ? "" : " to (" + cssBlockHeader("scope end", String(endSelector)) + ")";
  if (!Array.isArray(rules) || rules.some(rule => !rule || typeof rule.selector !== "string" || !Array.isArray(rule.declarations))) throw new TypeError("CSS scope expects validated cssRule results.");
  const safeRules = rules.map(rule => cssRule(rule.selector, Object.fromEntries(rule.declarations)));
  return "@scope (" + start + ")" + end + " {\n" + cssRender(safeRules) + "\n}";
}

/** Emit CSS rules for the initial style of an entering element. */
export function corePaintStartingStyle(rules) {
  if (!Array.isArray(rules) || !rules.length || rules.some(rule => !rule || typeof rule.selector !== "string" || !Array.isArray(rule.declarations))) throw new TypeError("Starting-style requires validated CSS rules.");
  const safeRules = rules.map(rule => cssRule(rule.selector, Object.fromEntries(rule.declarations)));
  return "@starting-style {\n" + cssRender(safeRules) + "\n}";
}


const CORE_PAGE_DESCRIPTORS = new Set(["size","marks","bleed","page-orientation","margin","margin-top","margin-right","margin-bottom","margin-left","margin-block","margin-inline","margin-header","margin-footer"]);
export function corePaintPage(name, descriptors) {
  const pageName = name == null || name === "" ? "" : " " + cssBlockHeader("page name", String(name));
  const entries = ownEntries(descriptors, "Page descriptors");
  if (!entries.length) throw new CoreWebAuthoringError("A page rule needs at least one descriptor.", "CORE_WEB_EMPTY_PAGE");
  const lines = entries.map(([key,value]) => {
    const prop = key.replace(/[A-Z]/g,c=>"-"+c.toLowerCase()).toLowerCase();
    if (!CORE_PAGE_DESCRIPTORS.has(prop)) throw new CoreWebAuthoringError("Unsupported page descriptor: "+prop, "CORE_WEB_INVALID_PAGE_DESCRIPTOR");
    return "  "+prop+": "+cssValue(value,prop)+";";
  });
  return "@page"+pageName+" {\\n"+lines.join("\\n")+"\\n}";
}
const CORE_COUNTER_DESCRIPTORS = new Set(["system","symbols","additive-symbols","negative","prefix","suffix","range","pad","fallback","speak-as"]);
export function corePaintCounterStyle(name, descriptors) {
  const key=String(name);
  if (!/^[-_A-Za-z][-_A-Za-z0-9]*$/.test(key) || key.startsWith("--")) throw new CoreWebAuthoringError("Invalid counter-style name.","CORE_WEB_INVALID_COUNTER_NAME");
  const entries=ownEntries(descriptors,"Counter-style descriptors");
  if (!entries.some(([k])=>k==="system")) throw new CoreWebAuthoringError("Counter styles require a system descriptor.","CORE_WEB_MISSING_COUNTER_SYSTEM");
  const lines=entries.map(([raw,value])=>{
    const prop=raw.replace(/[A-Z]/g,c=>"-"+c.toLowerCase()).toLowerCase();
    if (!CORE_COUNTER_DESCRIPTORS.has(prop)) throw new CoreWebAuthoringError("Unsupported counter descriptor: "+prop,"CORE_WEB_INVALID_COUNTER_DESCRIPTOR");
    return "  "+prop+": "+cssValue(value,prop)+";";
  });
  return "@counter-style "+key+" {\\n"+lines.join("\\n")+"\\n}";
}
export function corePaintScrollTimeline(name, options={}) {
  const key=String(name);
  if (!/^[-_A-Za-z][-_A-Za-z0-9]*$/.test(key)) throw new CoreWebAuthoringError("Invalid scroll timeline name.","CORE_WEB_INVALID_TIMELINE_NAME");
  const axis=options.axis ?? "block", source=options.source ?? "nearest";
  if (!["block","inline","x","y"].includes(axis)) throw new CoreWebAuthoringError("Invalid scroll timeline axis.","CORE_WEB_INVALID_TIMELINE_AXIS");
  if (!["nearest","root","self"].includes(source)) throw new CoreWebAuthoringError("Invalid scroll timeline source.","CORE_WEB_INVALID_TIMELINE_SOURCE");
  const range=options.range == null ? null : cssValue(options.range,"animation-range");
  return Object.freeze({"scroll-timeline-name":key,"scroll-timeline-axis":axis,...(range?{"animation-range":range}:{})});
}
export function corePaintTimelineScope(names) {
  const list=(Array.isArray(names)?names:[names]).map(String);
  if (!list.length || list.some(x=>!/^[-_A-Za-z][-_A-Za-z0-9]*$/.test(x))) throw new CoreWebAuthoringError("Invalid timeline scope names.","CORE_WEB_INVALID_TIMELINE_SCOPE");
  return Object.freeze({timelineScope:list.join(" ")});
}
export function corePaintViewTransition(name) {
  const value=String(name);
  if (!/^[-_A-Za-z][-_A-Za-z0-9]*$/.test(value) || value==="none") throw new CoreWebAuthoringError("Invalid view-transition name.","CORE_WEB_INVALID_VIEW_TRANSITION");
  return Object.freeze({viewTransitionName:value});
}
export function corePaintAnchorName(names) {
  const list=(Array.isArray(names)?names:[names]).map(String);
  if (!list.length || list.some(x=>!/^[-_A-Za-z][-_A-Za-z0-9]*$/.test(x))) throw new CoreWebAuthoringError("Invalid anchor names.","CORE_WEB_INVALID_ANCHOR_NAME");
  return Object.freeze({anchorName:list.join(" ")});
}
export function corePaintPositionAnchor(name) {
  const value=String(name);
  if (!/^[-_A-Za-z][-_A-Za-z0-9]*$/.test(value)) throw new CoreWebAuthoringError("Invalid position anchor name.","CORE_WEB_INVALID_POSITION_ANCHOR");
  return Object.freeze({positionAnchor:value});
}
export function corePaintPositionArea(area) {
  const value=String(area);
  const allowed=new Set(["center","top","top left","top center","top right","left","left center","right","right center","bottom","bottom left","bottom center","bottom right","span-all","span-top","span-bottom","span-left","span-right"]);
  if (!allowed.has(value)) throw new CoreWebAuthoringError("Unsupported position-area value.","CORE_WEB_INVALID_POSITION_AREA");
  return Object.freeze({positionArea:value});
}
export function corePaintPositionTry(name, declarations) {
  const key=String(name);
  if (!/^--[-_A-Za-z][-_A-Za-z0-9]*$/.test(key)) throw new CoreWebAuthoringError("Position-try names must begin with --.","CORE_WEB_INVALID_POSITION_TRY");
  const entries=ownEntries(declarations,"Position-try declarations");
  if (!entries.length) throw new CoreWebAuthoringError("Position-try requires declarations.","CORE_WEB_EMPTY_POSITION_TRY");
  const safe=cssRule(".core-position-try",Object.fromEntries(entries));
  return "@position-try "+key+" {\\n"+safe.declarations.map(([k,v])=>"  "+k+": "+v+";").join("\\n")+"\\n}";
}

export function coreWebSource(attributes={}) {
  const attrs={...attributes};
  if (attrs.src != null) attrs.src=validateUrl(attrs.src,"src");
  if (attrs.srcset != null && /(?:javascript|vbscript|data):/i.test(String(attrs.srcset))) throw new CoreWebAuthoringError("Unsafe source set URL.","CORE_WEB_UNSAFE_URL");
  return htmlElement("source",attrs);
}
export function coreWebCanvas(width,height,fallback="",attributes={}) {
  const w=Number(width),h=Number(height);
  if (!Number.isInteger(w)||w<=0||!Number.isInteger(h)||h<=0) throw new CoreWebAuthoringError("Canvas dimensions must be positive integers.","CORE_WEB_INVALID_CANVAS_SIZE");
  return coreWebElement("canvas",fallback,{...attributes,width:w,height:h});
}
export function coreWebMap(name,areas=[],attributes={}) {
  const key=htmlId(name);
  if (!Array.isArray(areas)||areas.some(area=>!area||area.type!=="element"||area.tag!=="area")) throw new TypeError("Image maps accept CORE area nodes only.");
  return htmlElement("map",{...attributes,name:key},areas);
}
export function coreWebArea(shape,coords,href,alt,attributes={}) {
  const normalized=String(shape).toLowerCase(), allowed=new Set(["rect","circle","poly","default"]);
  if (!allowed.has(normalized)) throw new CoreWebAuthoringError("Invalid image-map shape.","CORE_WEB_INVALID_AREA_SHAPE");
  const numbers=Array.isArray(coords)?coords.map(Number):String(coords??"").split(",").map(Number);
  if (normalized!=="default" && (!numbers.length||numbers.some(n=>!Number.isFinite(n)))) throw new CoreWebAuthoringError("Image-map coordinates must be finite numbers.","CORE_WEB_INVALID_AREA_COORDS");
  if (normalized==="rect"&&numbers.length!==4 || normalized==="circle"&&numbers.length!==3 || normalized==="poly"&&(numbers.length<6||numbers.length%2!==0)) throw new CoreWebAuthoringError("Image-map coordinate count does not match its shape.","CORE_WEB_INVALID_AREA_COORDS");
  const attrs={...attributes,shape:normalized,...(normalized==="default"?{}:{coords:numbers.join(",")}),alt:String(alt??"")};
  if (href!=null) attrs.href=validateUrl(href,"href");
  return htmlElement("area",attrs);
}
export function coreWebData(value,content,attributes={}) {
  return coreWebElement("data",content,{...attributes,value:String(value)});
}
export function coreWebSlot(name="",fallback="",attributes={}) {
  const slotName=String(name);
  if (slotName && !/^[A-Za-z0-9_-]+$/.test(slotName)) throw new CoreWebAuthoringError("Invalid slot name.","CORE_WEB_INVALID_SLOT_NAME");
  return coreWebElement("slot",fallback,{...attributes,...(slotName?{name:slotName}:{})});
}
export function coreWebTemplate(content,attributes={}) {
  return coreWebElement("template",content,attributes);
}


const CORE_CONTAIN_VALUES = new Set(["none","strict","content","size","inline-size","layout","style","paint"]);
export function corePaintContain(value="none") {
  const tokens=String(value).trim().split(/\s+/);
  if (!tokens.length || tokens.some(x=>!CORE_CONTAIN_VALUES.has(x)) || new Set(tokens).size!==tokens.length) throw new CoreWebAuthoringError("Invalid contain value.","CORE_WEB_INVALID_CONTAIN");
  if (tokens.includes("strict") || tokens.includes("content")) { if(tokens.length!==1) throw new CoreWebAuthoringError("strict and content cannot be combined with other contain values.","CORE_WEB_INVALID_CONTAIN"); }
  return Object.freeze({contain:tokens.join(" ")});
}
export function corePaintContentVisibility(value="auto") {
  const mode=String(value);
  if (!["visible","auto","hidden"].includes(mode)) throw new CoreWebAuthoringError("Invalid content-visibility value.","CORE_WEB_INVALID_CONTENT_VISIBILITY");
  return Object.freeze({contentVisibility:mode});
}
export function corePaintOverscroll(x="auto",y=x) {
  const allowed=new Set(["auto","contain","none"]);
  if(!allowed.has(String(x))||!allowed.has(String(y))) throw new CoreWebAuthoringError("Invalid overscroll behavior.","CORE_WEB_INVALID_OVERSCROLL");
  return Object.freeze({overscrollBehaviorX:String(x),overscrollBehaviorY:String(y)});
}
export function corePaintScrollMargin(value) { return Object.freeze({scrollMargin:cssValue(value,"scroll-margin")}); }
export function corePaintScrollPadding(value) { return Object.freeze({scrollPadding:cssValue(value,"scroll-padding")}); }
export function corePaintColumnRule(width="1px",style="solid",color="currentColor") {
  const styles=new Set(["none","hidden","dotted","dashed","solid","double","groove","ridge","inset","outset"]);
  if(!styles.has(String(style))) throw new CoreWebAuthoringError("Invalid column-rule style.","CORE_WEB_INVALID_COLUMN_RULE");
  return Object.freeze({columnRuleWidth:cssValue(width,"column-rule-width"),columnRuleStyle:String(style),columnRuleColor:cssValue(color,"column-rule-color")});
}
export function corePaintHyphens(mode="manual") {
  const value=String(mode);
  if(!["none","manual","auto"].includes(value)) throw new CoreWebAuthoringError("Invalid hyphens mode.","CORE_WEB_INVALID_HYPHENS");
  return Object.freeze({hyphens:value});
}
export function corePaintFontFeatureSettings(settings) {
  const value=cssValue(settings,"font-feature-settings");
  if(/[{};]/.test(value)) throw new CoreWebAuthoringError("Invalid font feature settings.","CORE_WEB_INVALID_FONT_FEATURES");
  return Object.freeze({fontFeatureSettings:value});
}
export function corePaintFontVariationSettings(axes) {
  if(!Array.isArray(axes)||!axes.length) throw new CoreWebAuthoringError("Font variation axes must be a non-empty array.","CORE_WEB_INVALID_FONT_VARIATIONS");
  const parts=axes.map(axis=>{
    if(!Array.isArray(axis)||axis.length!==2||typeof axis[0]!=="string"||!/^[\x20-\x7e]{4}$/.test(axis[0])||!Number.isFinite(Number(axis[1]))) throw new CoreWebAuthoringError("Each font variation axis needs a four-character tag and finite value.","CORE_WEB_INVALID_FONT_VARIATIONS");
    return JSON.stringify(axis[0])+" "+Number(axis[1]);
  });
  return Object.freeze({fontVariationSettings:parts.join(", ")});
}
export function corePaintTextEmphasis(style="filled",color="currentColor",position="over") {
  const styles=new Set(["none","filled","open","dot","circle","double-circle","triangle","sesame"]);
  if(!styles.has(String(style))||!["over","under"].includes(String(position))) throw new CoreWebAuthoringError("Invalid text emphasis settings.","CORE_WEB_INVALID_TEXT_EMPHASIS");
  return Object.freeze({textEmphasisStyle:String(style),textEmphasisColor:cssValue(color,"text-emphasis-color"),textEmphasisPosition:position});
}
export function corePaintMask(value) { return Object.freeze({mask:cssValue(value,"mask")}); }
export function corePaintClipPath(value) {
  const v=cssValue(value,"clip-path");
  if(!/^(?:none|inset\(|circle\(|ellipse\(|polygon\(|path\(|url\(|xywh\()/i.test(v)) throw new CoreWebAuthoringError("Unsupported clip-path form.","CORE_WEB_INVALID_CLIP_PATH");
  return Object.freeze({clipPath:v});
}

export function coreWebHgroup(content,attributes={}) { return coreWebElement("hgroup",content,attributes); }
export function coreWebBdi(content,attributes={}) { return coreWebElement("bdi",content,attributes); }
export function coreWebBdo(direction,content,attributes={}) {
  const dir=String(direction).toLowerCase();
  if(!["ltr","rtl"].includes(dir)) throw new CoreWebAuthoringError("Bdo direction must be ltr or rtl.","CORE_WEB_INVALID_BDO_DIRECTION");
  return coreWebElement("bdo",content,{...attributes,dir});
}
export function coreWebCite(content,attributes={}) { return coreWebElement("cite",content,attributes); }
export function coreWebDeleted(content,attributes={}) { return coreWebElement("del",content,attributes); }
export function coreWebInserted(content,attributes={}) { return coreWebElement("ins",content,attributes); }
export function coreWebSummary(content,attributes={}) { return coreWebElement("summary",content,attributes); }
export function coreWebOption(value,label,attributes={}) { return coreWebElement("option",label,{...attributes,value:String(value)}); }
export function coreWebOptGroup(label,options,attributes={}) {
  if(!Array.isArray(options)||options.some(option=>!option||option.type!=="element"||option.tag!=="option")) throw new TypeError("Option groups accept CORE option nodes only.");
  return htmlElement("optgroup",{...attributes,label:String(label)},options);
}
export function coreWebRubyText(content,attributes={}) { return coreWebElement("rt",content,attributes); }



const CORE_RESIZE_VALUES = new Set(["none","both","horizontal","vertical","block","inline"]);
const CORE_APPEARANCE_VALUES = new Set(["none","auto","textfield","menulist","menulist-button","button","checkbox","radio","searchfield","textarea","listbox","meter","progress-bar","slider-horizontal"]);
const CORE_SNAP_AXES = new Set(["none","x","y","block","inline","both"]);
const CORE_SNAP_ALIGN = new Set(["none","start","end","center"]);
const CORE_BREAK_VALUES = new Set(["auto","avoid","always","avoid-page","page","left","right","recto","verso","column","avoid-column"]);
function coreEnum(value, allowed, label, code) {
  const result=String(value);
  if(!allowed.has(result)) throw new CoreWebAuthoringError("Invalid "+label+".",code);
  return result;
}
export function corePaintCaretColor(value="auto") { return Object.freeze({caretColor:cssValue(value,"caret-color")}); }
export function corePaintAccentColor(value="auto") { return Object.freeze({accentColor:cssValue(value,"accent-color")}); }
export function corePaintAppearance(value="auto") { return Object.freeze({appearance:coreEnum(value,CORE_APPEARANCE_VALUES,"appearance","CORE_WEB_INVALID_APPEARANCE")}); }
export function corePaintResize(value="both") { return Object.freeze({resize:coreEnum(value,CORE_RESIZE_VALUES,"resize","CORE_WEB_INVALID_RESIZE")}); }
export function corePaintScrollSnapType(axis="both",strictness="mandatory") {
  const a=coreEnum(axis,CORE_SNAP_AXES,"scroll snap axis","CORE_WEB_INVALID_SCROLL_SNAP");
  if(a==="none") return Object.freeze({scrollSnapType:"none"});
  const s=coreEnum(strictness,new Set(["mandatory","proximity"]),"scroll snap strictness","CORE_WEB_INVALID_SCROLL_SNAP");
  return Object.freeze({scrollSnapType:a+" "+s});
}
export function corePaintScrollSnapAlign(block="start",inline=block) {
  const b=coreEnum(block,CORE_SNAP_ALIGN,"scroll snap alignment","CORE_WEB_INVALID_SCROLL_SNAP_ALIGN");
  const i=coreEnum(inline,CORE_SNAP_ALIGN,"scroll snap alignment","CORE_WEB_INVALID_SCROLL_SNAP_ALIGN");
  return Object.freeze({scrollSnapAlign:b+(i===b?"":" "+i)});
}
export function corePaintScrollSnapStop(value="normal") {
  return Object.freeze({scrollSnapStop:coreEnum(value,new Set(["normal","always"]),"scroll snap stop","CORE_WEB_INVALID_SCROLL_SNAP_STOP")});
}
export function corePaintTextDecorationThickness(value="auto") { return Object.freeze({textDecorationThickness:cssValue(value,"text-decoration-thickness")}); }
export function corePaintTextUnderlineOffset(value="auto") { return Object.freeze({textUnderlineOffset:cssValue(value,"text-underline-offset")}); }
export function corePaintShapeOutside(value="none") {
  const v=cssValue(value,"shape-outside");
  if(!/^(?:none|margin-box|border-box|padding-box|content-box|circle\(|ellipse\(|inset\(|polygon\(|url\()/i.test(v)) throw new CoreWebAuthoringError("Unsupported shape-outside value.","CORE_WEB_INVALID_SHAPE_OUTSIDE");
  return Object.freeze({shapeOutside:v});
}
export function corePaintMaskMode(value="match-source") {
  return Object.freeze({maskMode:coreEnum(value,new Set(["match-source","alpha","luminance"]),"mask mode","CORE_WEB_INVALID_MASK_MODE")});
}
export function corePaintMaskComposite(value="add") {
  return Object.freeze({maskComposite:coreEnum(value,new Set(["add","subtract","intersect","exclude"]),"mask composite","CORE_WEB_INVALID_MASK_COMPOSITE")});
}
export function corePaintColumnFill(value="balance") {
  return Object.freeze({columnFill:coreEnum(value,new Set(["auto","balance","balance-all"]),"column fill","CORE_WEB_INVALID_COLUMN_FILL")});
}
export function corePaintBreakInside(value="auto") { return Object.freeze({breakInside:coreEnum(value,CORE_BREAK_VALUES,"break-inside","CORE_WEB_INVALID_BREAK_VALUE")}); }
export function corePaintBreakBefore(value="auto") { return Object.freeze({breakBefore:coreEnum(value,CORE_BREAK_VALUES,"break-before","CORE_WEB_INVALID_BREAK_VALUE")}); }
export function corePaintBreakAfter(value="auto") { return Object.freeze({breakAfter:coreEnum(value,CORE_BREAK_VALUES,"break-after","CORE_WEB_INVALID_BREAK_VALUE")}); }
export function corePaintScrollbarGutter(value="auto") {
  return Object.freeze({scrollbarGutter:coreEnum(value,new Set(["auto","stable","stable both-edges"]),"scrollbar gutter","CORE_WEB_INVALID_SCROLLBAR_GUTTER")});
}
export function corePaintScrollbarWidth(value="auto") {
  return Object.freeze({scrollbarWidth:coreEnum(value,new Set(["auto","thin","none"]),"scrollbar width","CORE_WEB_INVALID_SCROLLBAR_WIDTH")});
}
export function corePaintScrollbarColor(thumb="auto",track="auto") {
  return Object.freeze({scrollbarColor:cssValue(thumb,"scrollbar-color")+" "+cssValue(track,"scrollbar-color")});
}
export function corePaintWritingMode(value="horizontal-tb") {
  return Object.freeze({writingMode:coreEnum(value,new Set(["horizontal-tb","vertical-rl","vertical-lr","sideways-rl","sideways-lr"]),"writing mode","CORE_WEB_INVALID_WRITING_MODE")});
}
export function corePaintTextOrientation(value="mixed") {
  return Object.freeze({textOrientation:coreEnum(value,new Set(["mixed","upright","sideways"]),"text orientation","CORE_WEB_INVALID_TEXT_ORIENTATION")});
}
export function corePaintTabSize(value=4) {
  const n=Number(value);
  if(!Number.isFinite(n)||n<0) throw new CoreWebAuthoringError("Tab size must be a non-negative number.","CORE_WEB_INVALID_TAB_SIZE");
  return Object.freeze({tabSize:n});
}
export function corePaintLineBreak(value="auto") {
  return Object.freeze({lineBreak:coreEnum(value,new Set(["auto","loose","normal","strict","anywhere"]),"line break","CORE_WEB_INVALID_LINE_BREAK")});
}
export function corePaintTextRendering(value="auto") {
  return Object.freeze({textRendering:coreEnum(value,new Set(["auto","optimizeSpeed","optimizeLegibility","geometricPrecision"]),"text rendering","CORE_WEB_INVALID_TEXT_RENDERING")});
}
export function coreWebSpan(content="",attributes={}) { return coreWebElement("span",content,attributes); }
export function coreWebDfn(content,attributes={}) { return coreWebElement("dfn",content,attributes); }
export function coreWebNoScript(content,attributes={}) { return coreWebElement("noscript",content,attributes); }
export function coreWebHorizontalRule(attributes={}) { return htmlElement("hr",attributes); }
export function coreWebBreak(attributes={}) { return htmlElement("br",attributes); }
export function coreWebWordBreakOpportunity(attributes={}) { return htmlElement("wbr",attributes); }



// CORE 0.59: precise text composition, font behavior, and advanced columns.
export function corePaintTextDecorationColor(value="currentColor") { return Object.freeze({textDecorationColor:cssValue(value,"text-decoration-color")}); }
export function corePaintTextDecorationStyle(value="solid") {
  return Object.freeze({textDecorationStyle:coreEnum(value,new Set(["solid","double","dotted","dashed","wavy"]),"text decoration style","CORE_WEB_INVALID_TEXT_DECORATION_STYLE")});
}
export function corePaintTextDecorationSkipInk(value="auto") {
  return Object.freeze({textDecorationSkipInk:coreEnum(value,new Set(["auto","none","all"]),"text decoration skip ink","CORE_WEB_INVALID_TEXT_DECORATION_SKIP_INK")});
}
export function corePaintTextUnderlinePosition(value="auto") {
  return Object.freeze({textUnderlinePosition:coreEnum(value,new Set(["auto","from-font","under","left","right","under left","under right"]),"text underline position","CORE_WEB_INVALID_UNDERLINE_POSITION")});
}
export function corePaintTextAlignLast(value="auto") {
  return Object.freeze({textAlignLast:coreEnum(value,new Set(["auto","start","end","left","right","center","justify"]),"text align last","CORE_WEB_INVALID_TEXT_ALIGN_LAST")});
}
export function corePaintTextJustify(value="auto") {
  return Object.freeze({textJustify:coreEnum(value,new Set(["auto","none","inter-word","inter-character"]),"text justify","CORE_WEB_INVALID_TEXT_JUSTIFY")});
}
export function corePaintWordBreakMode(value="normal") {
  return Object.freeze({wordBreak:coreEnum(value,new Set(["normal","break-all","keep-all","break-word"]),"word break","CORE_WEB_INVALID_WORD_BREAK")});
}
export function corePaintOverflowWrap(value="normal") {
  return Object.freeze({overflowWrap:coreEnum(value,new Set(["normal","break-word","anywhere"]),"overflow wrap","CORE_WEB_INVALID_OVERFLOW_WRAP")});
}
export function corePaintDirection(value="ltr") {
  return Object.freeze({direction:coreEnum(value,new Set(["ltr","rtl"]),"text direction","CORE_WEB_INVALID_DIRECTION")});
}
export function corePaintUnicodeBidi(value="normal") {
  return Object.freeze({unicodeBidi:coreEnum(value,new Set(["normal","embed","isolate","bidi-override","isolate-override","plaintext"]),"unicode bidi","CORE_WEB_INVALID_UNICODE_BIDI")});
}
export function corePaintFontKerning(value="auto") {
  return Object.freeze({fontKerning:coreEnum(value,new Set(["auto","normal","none"]),"font kerning","CORE_WEB_INVALID_FONT_KERNING")});
}
export function corePaintFontOpticalSizing(value="auto") {
  return Object.freeze({fontOpticalSizing:coreEnum(value,new Set(["auto","none"]),"font optical sizing","CORE_WEB_INVALID_FONT_OPTICAL_SIZING")});
}
export function corePaintFontSynthesis(value="weight style small-caps position") {
  const tokens=String(value).trim().split(/\s+/);
  const allowed=new Set(["none","weight","style","small-caps","position"]);
  if(tokens.length===0||tokens.some(x=>!allowed.has(x))||(tokens.includes("none")&&tokens.length>1)||new Set(tokens).size!==tokens.length) throw new CoreWebAuthoringError("Invalid font synthesis options.","CORE_WEB_INVALID_FONT_SYNTHESIS");
  return Object.freeze({fontSynthesis:tokens.join(" ")});
}
export function corePaintFontVariantLigatures(value="normal") {
  const allowed=new Set(["normal","none","common-ligatures","no-common-ligatures","discretionary-ligatures","no-discretionary-ligatures","historical-ligatures","no-historical-ligatures","contextual","no-contextual"]);
  return Object.freeze({fontVariantLigatures:coreEnum(value,allowed,"font variant ligatures","CORE_WEB_INVALID_FONT_VARIANT")});
}
export function corePaintFontVariantCaps(value="normal") {
  return Object.freeze({fontVariantCaps:coreEnum(value,new Set(["normal","small-caps","all-small-caps","petite-caps","all-petite-caps","unicase","titling-caps"]),"font variant caps","CORE_WEB_INVALID_FONT_VARIANT")});
}
export function corePaintFontVariantNumeric(value="normal") {
  const allowed=new Set(["normal","ordinal","slashed-zero","lining-nums","oldstyle-nums","proportional-nums","tabular-nums","diagonal-fractions","stacked-fractions"]);
  const tokens=String(value).trim().split(/\s+/);
  if(!tokens.length||tokens.some(x=>!allowed.has(x))||new Set(tokens).size!==tokens.length) throw new CoreWebAuthoringError("Invalid font variant numeric options.","CORE_WEB_INVALID_FONT_VARIANT");
  return Object.freeze({fontVariantNumeric:tokens.join(" ")});
}
export function corePaintFontVariantEastAsian(value="normal") {
  const allowed=new Set(["normal","jis78","jis83","jis90","jis04","simplified","traditional","full-width","proportional-width","ruby"]);
  const tokens=String(value).trim().split(/\s+/);
  if(!tokens.length||tokens.some(x=>!allowed.has(x))||new Set(tokens).size!==tokens.length) throw new CoreWebAuthoringError("Invalid East Asian font variant options.","CORE_WEB_INVALID_FONT_VARIANT");
  return Object.freeze({fontVariantEastAsian:tokens.join(" ")});
}
export function corePaintTextCombineUpright(value="none") {
  const v=String(value);
  if(v!=="none"&&v!=="all"&&!/^digits [2-4]$/.test(v)) throw new CoreWebAuthoringError("Text combine upright must be none, all, or digits 2-4.","CORE_WEB_INVALID_TEXT_COMBINE");
  return Object.freeze({textCombineUpright:v});
}
export function corePaintColumnSpan(value="none") {
  return Object.freeze({columnSpan:coreEnum(value,new Set(["none","all"]),"column span","CORE_WEB_INVALID_COLUMN_SPAN")});
}
export function corePaintColumnWidth(value="auto") { return Object.freeze({columnWidth:cssValue(value,"column-width")}); }
export function corePaintColumnCount(value="auto") {
  const n=Number(value);
  if(value!=="auto"&&(!Number.isInteger(n)||n<1)) throw new CoreWebAuthoringError("Column count must be auto or a positive integer.","CORE_WEB_INVALID_COLUMN_COUNT");
  return Object.freeze({columnCount:value==="auto"?"auto":n});
}
export function corePaintColumnGap(value="normal") { return Object.freeze({columnGap:cssValue(value,"column-gap")}); }
export function corePaintBoxDecorationBreak(value="slice") {
  return Object.freeze({boxDecorationBreak:coreEnum(value,new Set(["slice","clone"]),"box decoration break","CORE_WEB_INVALID_BOX_DECORATION_BREAK")});
}
export function corePaintHyphenateCharacter(value="auto") { return Object.freeze({hyphenateCharacter:cssValue(value,"hyphenate-character")}); }
export function corePaintHyphenateLimitChars(value="auto") {
  const v=String(value);
  if(v!=="auto"&&!/^\d{1,2}(?:\s+\d{1,2}){0,2}$/.test(v)) throw new CoreWebAuthoringError("Hyphenation limits must be auto or one to three small integers.","CORE_WEB_INVALID_HYPHENATE_LIMITS");
  return Object.freeze({hyphenateLimitChars:v});
}
export function corePaintInitialLetter(value="normal") {
  if(value==="normal") return Object.freeze({initialLetter:"normal"});
  const n=Number(value);
  if(!Number.isFinite(n)||n<=0||n>20) throw new CoreWebAuthoringError("Initial letter size must be normal or a positive number up to 20.","CORE_WEB_INVALID_INITIAL_LETTER");
  return Object.freeze({initialLetter:n});
}

// Semantic HTML additions. All text is escaped and attributes use the shared validator.
export function coreWebDataTerm(content,attributes={}) { return coreWebElement("dt",content,attributes); }
export function coreWebDataDescription(content,attributes={}) { return coreWebElement("dd",content,attributes); }
export function coreWebFigureCaption(content,attributes={}) { return coreWebElement("figcaption",content,attributes); }
export function coreWebIframe(source,title,attributes={}) {
  if(title==null||!String(title).trim()) throw new CoreWebAuthoringError("Embedded frames require an accessible title.","CORE_WEB_MISSING_IFRAME_TITLE");
  return htmlElement("iframe",{...attributes,src:validateUrl(source,"src"),title:String(title)});
}
export function coreWebEmbed(source,type,attributes={}) {
  return htmlElement("embed",{...attributes,src:validateUrl(source,"src"),type:String(type)});
}
export function coreWebObject(source,content="",attributes={}) {
  return htmlElement("object",{...attributes,data:validateUrl(source,"data")},coreWebChildren(content));
}
export function coreWebParameter(name,value,attributes={}) {
  if(!String(name).trim()) throw new CoreWebAuthoringError("Object parameters require a name.","CORE_WEB_INVALID_PARAMETER");
  return htmlElement("param",{...attributes,name:String(name),value:String(value)});
}
export function coreWebH1(content,attributes={}) { return coreWebElement("h1",content,attributes); }
export function coreWebH2(content,attributes={}) { return coreWebElement("h2",content,attributes); }
export function coreWebH3(content,attributes={}) { return coreWebElement("h3",content,attributes); }
export function coreWebH4(content,attributes={}) { return coreWebElement("h4",content,attributes); }
export function coreWebH5(content,attributes={}) { return coreWebElement("h5",content,attributes); }
export function coreWebH6(content,attributes={}) { return coreWebElement("h6",content,attributes); }


// CORE 0.60: advanced typography and SVG presentation controls.
export function corePaintTextStroke(value) { return Object.freeze({textStroke:cssValue(value,"text-stroke")}); }
export function corePaintTextStrokeColor(value="currentColor") { return Object.freeze({textStrokeColor:cssValue(value,"text-stroke-color")}); }
export function corePaintTextStrokeWidth(value="1px") { return Object.freeze({textStrokeWidth:cssValue(value,"text-stroke-width")}); }
export function corePaintFontStretch(value="normal") { return Object.freeze({fontStretch:cssValue(value,"font-stretch")}); }
export function corePaintFontSizeAdjust(value="none") { return Object.freeze({fontSizeAdjust:cssValue(value,"font-size-adjust")}); }
export function corePaintFontVariantPosition(value="normal") {
  return Object.freeze({fontVariantPosition:coreEnum(value,new Set(["normal","sub","super"]),"font variant position","CORE_WEB_INVALID_FONT_VARIANT_POSITION")});
}
export function corePaintFontVariantAlternates(value="normal") { return Object.freeze({fontVariantAlternates:cssValue(value,"font-variant-alternates")}); }
export function corePaintFontPalette(value="normal") {
  const v=String(value);
  if(!["normal","light","dark"].includes(v)&&!/^--[A-Za-z_][A-Za-z0-9_-]*$/.test(v)) throw new CoreWebAuthoringError("Font palette must be normal, light, dark, or a named palette.","CORE_WEB_INVALID_FONT_PALETTE");
  return Object.freeze({fontPalette:v});
}
export function corePaintFontLanguageOverride(value="normal") {
  const v=String(value);
  if(v!=="normal"&&!/^"[A-Za-z]{3}"$/.test(v)) throw new CoreWebAuthoringError("Font language override must be normal or a quoted three-letter language tag.","CORE_WEB_INVALID_FONT_LANGUAGE");
  return Object.freeze({fontLanguageOverride:v});
}
export function corePaintWhiteSpaceCollapse(value="collapse") {
  return Object.freeze({whiteSpaceCollapse:coreEnum(value,new Set(["collapse","preserve","preserve-breaks","preserve-spaces","break-spaces"]),"white-space collapse","CORE_WEB_INVALID_WHITE_SPACE_COLLAPSE")});
}
export function corePaintTextWrapMode(value="wrap") {
  return Object.freeze({textWrapMode:coreEnum(value,new Set(["wrap","nowrap"]),"text wrap mode","CORE_WEB_INVALID_TEXT_WRAP_MODE")});
}
export function corePaintTextWrapStyle(value="auto") {
  return Object.freeze({textWrapStyle:coreEnum(value,new Set(["auto","balance","stable","pretty"]),"text wrap style","CORE_WEB_INVALID_TEXT_WRAP_STYLE")});
}
export function corePaintVerticalAlign(value="baseline") { return Object.freeze({verticalAlign:cssValue(value,"vertical-align")}); }
export function corePaintFillRule(value="nonzero") {
  return Object.freeze({fillRule:coreEnum(value,new Set(["nonzero","evenodd"]),"SVG fill rule","CORE_WEB_INVALID_FILL_RULE")});
}
function coreOpacity(value,label,code) {
  const n=Number(value);
  if(!Number.isFinite(n)||n<0||n>1) throw new CoreWebAuthoringError(label+" must be between 0 and 1.",code);
  return n;
}
export function corePaintFillOpacity(value=1) { return Object.freeze({fillOpacity:coreOpacity(value,"Fill opacity","CORE_WEB_INVALID_FILL_OPACITY")}); }
export function corePaintStroke(value="none") { return Object.freeze({stroke:cssValue(value,"stroke")}); }
export function corePaintStrokeWidth(value=1) { return Object.freeze({strokeWidth:cssValue(value,"stroke-width")}); }
export function corePaintStrokeLinecap(value="butt") {
  return Object.freeze({strokeLinecap:coreEnum(value,new Set(["butt","round","square"]),"stroke line cap","CORE_WEB_INVALID_STROKE_LINECAP")});
}
export function corePaintStrokeLinejoin(value="miter") {
  return Object.freeze({strokeLinejoin:coreEnum(value,new Set(["arcs","bevel","miter","miter-clip","round"]),"stroke line join","CORE_WEB_INVALID_STROKE_LINEJOIN")});
}
export function corePaintStrokeDasharray(value="none") { return Object.freeze({strokeDasharray:cssValue(value,"stroke-dasharray")}); }
export function corePaintStrokeDashoffset(value=0) { return Object.freeze({strokeDashoffset:cssValue(value,"stroke-dashoffset")}); }
export function corePaintStrokeOpacity(value=1) { return Object.freeze({strokeOpacity:coreOpacity(value,"Stroke opacity","CORE_WEB_INVALID_STROKE_OPACITY")}); }
export function corePaintVectorEffect(value="none") {
  return Object.freeze({vectorEffect:coreEnum(value,new Set(["none","non-scaling-stroke","non-scaling-size","non-rotation"]),"vector effect","CORE_WEB_INVALID_VECTOR_EFFECT")});
}
export function corePaintShapeRendering(value="auto") {
  return Object.freeze({shapeRendering:coreEnum(value,new Set(["auto","optimizeSpeed","crispEdges","geometricPrecision"]),"shape rendering","CORE_WEB_INVALID_SHAPE_RENDERING")});
}
export function corePaintDominantBaseline(value="auto") {
  return Object.freeze({dominantBaseline:coreEnum(value,new Set(["auto","text-bottom","alphabetic","ideographic","middle","central","mathematical","hanging","text-top"]),"dominant baseline","CORE_WEB_INVALID_DOMINANT_BASELINE")});
}
export function corePaintAlignmentBaseline(value="baseline") {
  return Object.freeze({alignmentBaseline:coreEnum(value,new Set(["auto","baseline","before-edge","text-before-edge","middle","central","after-edge","text-after-edge","ideographic","alphabetic","hanging","mathematical"]),"alignment baseline","CORE_WEB_INVALID_ALIGNMENT_BASELINE")});
}
export function corePaintPaintOrder(value="normal") {
  const tokens=String(value).trim().split(/\s+/), allowed=new Set(["normal","fill","stroke","markers"]);
  if(tokens.length===0||tokens.some(x=>!allowed.has(x))||new Set(tokens).size!==tokens.length||(tokens.includes("normal")&&tokens.length>1)) throw new CoreWebAuthoringError("Invalid SVG paint order.","CORE_WEB_INVALID_PAINT_ORDER");
  return Object.freeze({paintOrder:tokens.join(" ")});
}
export function corePaintStopColor(value="black") { return Object.freeze({stopColor:cssValue(value,"stop-color")}); }
export function corePaintStopOpacity(value=1) { return Object.freeze({stopOpacity:coreOpacity(value,"Stop opacity","CORE_WEB_INVALID_STOP_OPACITY")}); }
export function corePaintStrokeMiterlimit(value=4) {
  const n=Number(value);
  if(!Number.isFinite(n)||n<1) throw new CoreWebAuthoringError("Stroke miter limit must be at least 1.","CORE_WEB_INVALID_STROKE_MITERLIMIT");
  return Object.freeze({strokeMiterlimit:n});
}

// Additional semantic ruby and quotation elements.
export function coreWebRubyParenthesis(content,attributes={}) { return coreWebElement("rp",content,attributes); }
export function coreWebQuotation(content,attributes={}) { return coreWebElement("q",content,attributes); }


// CORE 0.61: transition, animation, transform, and text-emphasis controls.
export function corePaintTransitionProperty(value="all") { return Object.freeze({transitionProperty:cssValue(value,"transition-property")}); }
export function corePaintTransitionDuration(value="0s") { return Object.freeze({transitionDuration:cssValue(value,"transition-duration")}); }
export function corePaintTransitionTimingFunction(value="ease") { return Object.freeze({transitionTimingFunction:cssValue(value,"transition-timing-function")}); }
export function corePaintTransitionDelay(value="0s") { return Object.freeze({transitionDelay:cssValue(value,"transition-delay")}); }
export function corePaintTransitionBehavior(value="normal") {
  return Object.freeze({transitionBehavior:coreEnum(value,new Set(["normal","allow-discrete"]),"transition behavior","CORE_WEB_INVALID_TRANSITION_BEHAVIOR")});
}
export function corePaintAnimationName(value="none") { return Object.freeze({animationName:cssValue(value,"animation-name")}); }
export function corePaintAnimationDuration(value="0s") { return Object.freeze({animationDuration:cssValue(value,"animation-duration")}); }
export function corePaintAnimationTimingFunction(value="ease") { return Object.freeze({animationTimingFunction:cssValue(value,"animation-timing-function")}); }
export function corePaintAnimationDelay(value="0s") { return Object.freeze({animationDelay:cssValue(value,"animation-delay")}); }
export function corePaintAnimationIterationCount(value=1) {
  const v=String(value);
  if(v!=="infinite"&&(!Number.isFinite(Number(value))||Number(value)<0)) throw new CoreWebAuthoringError("Animation iteration count must be non-negative or infinite.","CORE_WEB_INVALID_ANIMATION_ITERATIONS");
  return Object.freeze({animationIterationCount:v});
}
export function corePaintAnimationDirection(value="normal") {
  return Object.freeze({animationDirection:coreEnum(value,new Set(["normal","reverse","alternate","alternate-reverse"]),"animation direction","CORE_WEB_INVALID_ANIMATION_DIRECTION")});
}
export function corePaintAnimationFillMode(value="none") {
  return Object.freeze({animationFillMode:coreEnum(value,new Set(["none","forwards","backwards","both"]),"animation fill mode","CORE_WEB_INVALID_ANIMATION_FILL_MODE")});
}
export function corePaintAnimationPlayState(value="running") {
  return Object.freeze({animationPlayState:coreEnum(value,new Set(["running","paused"]),"animation play state","CORE_WEB_INVALID_ANIMATION_PLAY_STATE")});
}
export function corePaintAnimationComposition(value="replace") {
  return Object.freeze({animationComposition:coreEnum(value,new Set(["replace","add","accumulate"]),"animation composition","CORE_WEB_INVALID_ANIMATION_COMPOSITION")});
}
export function corePaintTransformStyle(value="flat") {
  return Object.freeze({transformStyle:coreEnum(value,new Set(["flat","preserve-3d"]),"transform style","CORE_WEB_INVALID_TRANSFORM_STYLE")});
}
export function corePaintPerspective(value="none") { return Object.freeze({perspective:cssValue(value,"perspective")}); }
export function corePaintPerspectiveOrigin(value="50% 50%") { return Object.freeze({perspectiveOrigin:cssValue(value,"perspective-origin")}); }
export function corePaintBackfaceVisibility(value="visible") {
  return Object.freeze({backfaceVisibility:coreEnum(value,new Set(["visible","hidden"]),"backface visibility","CORE_WEB_INVALID_BACKFACE_VISIBILITY")});
}
export function corePaintTranslate(value="none") { return Object.freeze({translate:cssValue(value,"translate")}); }
export function corePaintRotate(value="none") { return Object.freeze({rotate:cssValue(value,"rotate")}); }
export function corePaintScale(value="none") { return Object.freeze({scale:cssValue(value,"scale")}); }
export function corePaintTransformBox(value="view-box") {
  return Object.freeze({transformBox:coreEnum(value,new Set(["border-box","content-box","fill-box","stroke-box","view-box"]),"transform box","CORE_WEB_INVALID_TRANSFORM_BOX")});
}
export function corePaintTextEmphasisStyle(value="none") { return Object.freeze({textEmphasisStyle:cssValue(value,"text-emphasis-style")}); }
export function corePaintTextEmphasisPosition(value="over right") {
  const tokens=String(value).trim().split(/\s+/);
  if(tokens.length!==2||!tokens.includes("over")&&!tokens.includes("under")||!tokens.includes("right")&&!tokens.includes("left")) throw new CoreWebAuthoringError("Text emphasis position needs one vertical and one horizontal value.","CORE_WEB_INVALID_TEXT_EMPHASIS_POSITION");
  return Object.freeze({textEmphasisPosition:tokens.join(" ")});
}
export function corePaintTextEmphasisColor(value="currentColor") { return Object.freeze({textEmphasisColor:cssValue(value,"text-emphasis-color")}); }

// Semantic HTML aliases for frequently authored content structures.
export function coreWebSearchRegion(content,attributes={}) { return coreWebElement("search",content,attributes); }
export function coreWebDetails(content,attributes={}) { return coreWebElement("details",content,attributes); }
export function coreWebRubyAnnotation(content,attributes={}) { return coreWebElement("rt",content,attributes); }
export function coreWebDescriptionList(content,attributes={}) { return coreWebElement("dl",content,attributes); }
export function coreWebDefinitionTerm(content,attributes={}) { return coreWebElement("dt",content,attributes); }
export function coreWebDefinitionDescription(content,attributes={}) { return coreWebElement("dd",content,attributes); }
export function coreWebInlineQuote(content,attributes={}) { return coreWebElement("q",content,attributes); }
export function coreWebPreformattedText(content,attributes={}) { return coreWebElement("pre",content,attributes); }
export function coreWebCodeSpan(content,attributes={}) { return coreWebElement("code",content,attributes); }
export function coreWebKeyboardInput(content,attributes={}) { return coreWebElement("kbd",content,attributes); }
export function coreWebSampleOutput(content,attributes={}) { return coreWebElement("samp",content,attributes); }
export function coreWebVariableName(content,attributes={}) { return coreWebElement("var",content,attributes); }
export function coreWebAbbreviationText(content,attributes={}) { return coreWebElement("abbr",content,attributes); }
export function coreWebDeletedText(content,attributes={}) { return coreWebElement("del",content,attributes); }
export function coreWebInsertedText(content,attributes={}) { return coreWebElement("ins",content,attributes); }
export function coreWebTimeElement(content,attributes={}) { return coreWebElement("time",content,attributes); }
