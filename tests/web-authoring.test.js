import test from "node:test";
import { coreWebTextField, coreWebEmailField, coreWebNumberField, coreWebCheckbox, coreWebRadio, coreWebChoiceGroup, coreWebRange, coreWebDateField, coreWebFileField, coreWebFormGroup, coreWebFormActions, coreWebErrorMessage, coreWebValidation, coreWebFormState, corePaintBreakpoint, corePaintFluidType, corePaintContainer, corePaintTheme, corePaintThemeTokens, corePaintPalette, corePaintSpacingScale, corePaintTypeScale, corePaintFocusRing, corePaintElevation } from "../src/web-authoring.js";
import assert from "node:assert/strict";
import { htmlText, htmlElement, htmlRender, htmlDocument, cssRule, cssRender } from "../src/web-authoring.js";
import {
  coreWebVideo, coreWebAudio, coreWebDialog, coreWebSearch, coreWebDataList, coreWebOutput,
  coreWebFieldset, coreWebLegend, coreWebOptionGroup, coreWebTableRow, coreWebTableSection,
  coreWebTable, coreWebColumnGroup, coreWebSvgShape, coreWebSvg,
  corePaintColor, corePaintBackground, corePaintGap, corePaintGridTemplate, corePaintGridPlacement,
  corePaintFlexFlow, corePaintAlign, corePaintJustify, corePaintObjectFit, corePaintAspectRatio,
  corePaintTextAlign, corePaintTextDecoration, corePaintLetterSpacing, corePaintWordSpacing,
  corePaintWhiteSpace, corePaintTextOverflow, corePaintTransformOrigin, corePaintMotion
} from "../src/web-authoring.js";

test("renders nested HTML elements and escapes text and attributes", () => {
  const tree = htmlElement("main", { id: "app", "data-label": '"<&' }, [htmlElement("h1", {}, [htmlText("A < B & C")])]);
  assert.equal(htmlRender(tree), '<main id="app" data-label="&quot;&lt;&amp;"><h1>A &lt; B &amp; C</h1></main>');
});
test("renders boolean and omitted attributes", () => {
  assert.equal(htmlRender(htmlElement("input", { disabled: true, required: false, value: 0 })), '<input disabled value="0">');
});
test("supports void elements and rejects their children", () => {
  assert.equal(htmlRender(htmlElement("img", { src: "/logo.png", alt: "Logo" })), '<img src="/logo.png" alt="Logo">');
  assert.throws(() => htmlElement("br", {}, [htmlText("no")]), e => e.code === "CORE_WEB_VOID_CHILDREN");
});
test("rejects event attributes and dangerous URL schemes", () => {
  assert.throws(() => htmlElement("button", { onclick: "alert(1)" }), e => e.code === "CORE_WEB_INVALID_ATTRIBUTE");
  assert.throws(() => htmlElement("a", { href: "javascript:alert(1)" }), e => e.code === "CORE_WEB_UNSAFE_URL");
});
test("rejects accessor attributes", () => {
  const attrs = {}; Object.defineProperty(attrs, "title", { enumerable: true, get() { return "unsafe"; } });
  assert.throws(() => htmlElement("div", attrs), e => e.code === "CORE_WEB_UNSAFE_VALUE");
});
test("builds a complete escaped HTML document", () => {
  const doc = htmlDocument({ lang: "en", title: "A & B", body: [htmlElement("h1", {}, [htmlText("Hello")])] });
  assert.match(doc, /^<!doctype html><html lang="en">/);
  assert.match(doc, /<title>A &amp; B<\/title>/);
  assert.match(doc, /<body><h1>Hello<\/h1><\/body>/);
});
test("renders structured CSS rules and camelCase property names", () => {
  const css = cssRender([cssRule(".card", { backgroundColor: "white", "border-radius": "12px", opacity: 0.9 })]);
  assert.match(css, /background-color: white;/);
  assert.match(css, /border-radius: 12px;/);
  assert.match(css, /opacity: 0.9;/);
});
test("supports minified CSS output", () => {
  assert.equal(cssRender([cssRule("h1", { color: "red" })], { minify: true }), "h1{color:red;}");
});
test("rejects CSS injection and malformed selectors", () => {
  assert.throws(() => cssRule("h1", { color: "red; } body { display:none" }), e => e.code === "CORE_WEB_UNSAFE_CSS");
  assert.throws(() => cssRule("h1{body", { color: "red" }), e => e.code === "CORE_WEB_INVALID_SELECTOR");
});

import { CoreRuntime } from "../src/runtime.js";
import { parseExpression, evaluateExpression } from "../src/expression.js";

test("HTML and CSS authoring functions are available to CORE expressions", () => {
  const runtime = new CoreRuntime();
  const context = runtime.context({ values: () => ({}), bindings: new Map(), parent: null });
  const result = evaluateExpression(
    parseExpression('htmlRender(htmlElement("p"))'),
    { variables: {}, functions: context.functions }
  );
  assert.equal(result, "<p></p>");
});


import {
  htmlFragment, htmlClass, htmlId, htmlMeta, htmlLink, htmlImage, htmlInput,
  htmlButton, htmlHeading, htmlList, htmlTable, cssImportant, cssVariable,
  cssCalc, cssMedia, cssSupports, cssContainer, cssKeyframes, cssFontFace,
  cssLayer, cssRuleGroup, cssRenderAdvanced, cssTransition, cssGradient, cssGrid, cssFlex,
  CORE_WEB_AUTHORING_FUNCTIONS
} from "../src/web-authoring.js";

test("HTML fragments, classes and IDs are safe and composable", () => {
  assert.equal(htmlRender(htmlFragment([htmlHeading(2, "Welcome"), htmlButton("Go")])), "<h2>Welcome</h2><button>Go</button>");
  assert.equal(htmlClass("card", ["wide", "active"], "card"), "card wide active");
  assert.equal(htmlId("main-panel"), "main-panel");
  assert.throws(() => htmlId("bad id"), /Invalid HTML id/);
});
test("semantic HTML helpers generate common elements", () => {
  assert.equal(htmlRender(htmlMeta("description", "A & B")), '<meta name="description" content="A &amp; B">');
  assert.equal(htmlRender(htmlLink("/site.css")), '<link rel="stylesheet" href="/site.css">');
  assert.equal(htmlRender(htmlImage("/a.png", "A")), '<img src="/a.png" alt="A">');
  assert.equal(htmlRender(htmlInput("email", { required: true })), '<input required type="email">');
  assert.equal(htmlRender(htmlList(["one", "two"])), "<ul><li>one</li><li>two</li></ul>");
  assert.equal(htmlRender(htmlTable([["A","B"],["1","2"]])), "<table><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr></table>");
});
test("CSS variables, calc, important and gradients are structured helpers", () => {
  assert.equal(cssVariable("--brand", "teal"), "var(--brand, teal)");
  assert.equal(cssCalc("100% - 2rem"), "calc(100% - 2rem)");
  assert.equal(cssImportant("red"), "red !important");
  assert.equal(cssGradient("linear", ["red", "blue"]), "linear-gradient(90deg, red, blue)");
  assert.throws(() => cssVariable("brand"), /start with --/);
});
test("CSS responsive at-rules serialize nested rules", () => {
  const rules = [cssRule(".card", { display: "grid" })];
  assert.match(cssMedia("(min-width: 700px)", rules), /@media \(min-width: 700px\)/);
  assert.match(cssSupports("(display: grid)", rules), /@supports/);
  assert.match(cssContainer("(width > 30rem)", rules, "cards"), /@container cards/);
  assert.match(cssLayer("components", rules), /@layer components/);
});
test("CSS keyframes and font-face validate required descriptors", () => {
  assert.match(cssKeyframes("fade", [{ at: "from", declarations: { opacity: 0 } }, { at: "to", declarations: { opacity: 1 } }]), /@keyframes fade/);
  assert.match(cssFontFace({ fontFamily: "Core Sans", src: "url(core.woff2)", fontWeight: 700 }), /@font-face/);
  assert.throws(() => cssFontFace({ fontFamily: "Missing source" }), e => e.code === "CORE_WEB_INCOMPLETE_FONT_FACE");
});
test("CSS nested rules, transitions and layout presets work", () => {
  const group = cssRuleGroup(".panel", { color: "black" }, [cssRule(".panel h2", { margin: 0 })]);
  assert.match(cssRenderAdvanced([group]), /\.panel h2/);
  assert.equal(cssTransition(["opacity", "transform"], "150ms"), "opacity 150ms ease 0ms, transform 150ms ease 0ms");
  assert.deepEqual(cssGrid("1fr 2fr", "auto", "1rem"), { display: "grid", gridTemplateColumns: "1fr 2fr", gridTemplateRows: "auto", gap: "1rem" });
  assert.deepEqual(cssFlex("row", "between", "center", "1rem"), { display: "flex", flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: "1rem" });
});
test("all expanded HTML and CSS helpers are registered as CORE built-ins", () => {
  for (const name of ["htmlFragment","htmlClass","htmlHeading","htmlTable","cssMedia","cssKeyframes","cssGrid","cssFlex"]) {
    assert.equal(typeof CORE_WEB_AUTHORING_FUNCTIONS[name], "function");
  }
});

import {
  coreWebParagraph, coreWebSection, coreWebAnchor, coreWebSelect, coreWebDisclosure,
  coreWebProgress, coreWebMedia, corePaintClamp, corePaintMin, corePaintShadow,
  corePaintBorder, corePaintSpace, corePaintAnimation, corePaintColumns, corePaintRatio,
  corePaintOutline, corePaintSize
} from "../src/web-authoring.js";

test("CORE semantic web vocabulary builds safe structures", () => {
  assert.equal(htmlRender(coreWebParagraph("Hello")), "<p>Hello</p>");
  assert.equal(htmlRender(coreWebSection([coreWebParagraph("Inside")])), "<section><p>Inside</p></section>");
  assert.equal(htmlRender(coreWebAnchor("Home", "/home")), '<a href="/home">Home</a>');
  assert.equal(htmlRender(coreWebSelect([{value:"a",label:"Alpha"},{value:"b",selected:true}])), '<select><option value="a">Alpha</option><option value="b" selected> b</option></select>'.replace("> b<", ">b<"));
  assert.equal(htmlRender(coreWebDisclosure("More", "Details")), "<details><summary>More</summary>Details</details>");
  assert.equal(htmlRender(coreWebProgress(25)), '<progress max="100" value="25"></progress>');
  assert.match(htmlRender(coreWebMedia("video", "/clip.mp4")), /<video controls><source src="\/clip.mp4"><\/video>/);
  assert.throws(() => coreWebMedia("video", "javascript:alert(1)"), e => e.code === "CORE_WEB_UNSAFE_URL");
});

test("CORE visual vocabulary validates and composes CSS values", () => {
  assert.equal(corePaintClamp("1rem","3vw","4rem"), "clamp(1rem, 3vw, 4rem)");
  assert.equal(corePaintMin("20rem","100%"), "min(20rem, 100%)");
  assert.equal(corePaintShadow("0","2px","8px","#000"), "0 2px 8px 0 #000");
  assert.equal(corePaintBorder("2px","dashed","teal"), "2px dashed teal");
  assert.equal(corePaintSpace("1rem","2rem"), "1rem 2rem 1rem 2rem");
  assert.equal(corePaintAnimation("enter","300ms","ease-out",2), "enter 300ms ease-out 2 normal");
  assert.deepEqual(corePaintColumns(3), {columnCount:3,columnGap:"1rem",columnWidth:"auto"});
  assert.equal(corePaintRatio(16,9), "16 / 9");
  assert.deepEqual(corePaintOutline(), {outline:"2px solid currentColor",outlineOffset:"2px"});
  assert.deepEqual(corePaintSize("100%","auto",{maxWidth:"70rem"}), {width:"100%",height:"auto",maxWidth:"70rem"});
  assert.throws(() => corePaintRatio(0,9), e => e.code === "CORE_WEB_INVALID_RATIO");
});

test("CORE-native web and paint vocabulary is registered", () => {
  for (const name of ["coreWebParagraph","coreWebSelect","coreWebMedia","corePaintClamp","corePaintAnimation","corePaintSize"]) {
    assert.equal(typeof CORE_WEB_AUTHORING_FUNCTIONS[name], "function");
  }
});

import {
  coreWebPicture, coreWebTrack, coreWebMeter, coreWebTime, coreWebMark,
  coreWebDefinitionList, corePaintPosition, corePaintDisplay, corePaintRadius,
  corePaintOpacity, corePaintDepth, corePaintOverflow, corePaintCursor,
  corePaintTypography, corePaintLineClamp, corePaintGridArea, corePaintFlexItem,
  corePaintBackdrop, corePaintResponsive, corePaintTransition, corePaintLayer
} from "../src/web-authoring.js";

test("CORE semantic media, time, meter, and definition content work", () => {
  const picture=coreWebPicture([{srcset:"/wide.webp",media:"(min-width: 700px)"}],htmlImage("/small.webp","sample"));
  assert.equal(htmlRender(picture), '<picture><source srcset="/wide.webp" media="(min-width: 700px)"><img src="/small.webp" alt="sample"></picture>');
  assert.equal(htmlRender(coreWebTrack("/captions.vtt")), '<track src="/captions.vtt" kind="captions" srclang="en" label="">');
  assert.equal(htmlRender(coreWebMeter(0.7)), '<meter min="0" max="1" value="0.7"></meter>');
  assert.equal(htmlRender(coreWebTime("2026-12-25","Today")), '<time datetime="2026-12-25">Today</time>');
  assert.equal(htmlRender(coreWebMark("important")), "<mark>important</mark>");
  assert.equal(htmlRender(coreWebDefinitionList([{term:"CORE",definition:"A language"}])), "<dl><dt>CORE</dt><dd>A language</dd></dl>");
  assert.throws(() => coreWebMeter(2), e => e.code === "CORE_WEB_INVALID_METER");
});

test("CORE layout and typography presets validate their own domains", () => {
  assert.deepEqual(corePaintPosition("absolute",{top:"0",left:"1rem"}), {position:"absolute",top:"0",left:"1rem"});
  assert.deepEqual(corePaintDisplay("grid"), {display:"grid"});
  assert.deepEqual(corePaintRadius("12px"), {borderRadius:"12px"});
  assert.deepEqual(corePaintOpacity(0.5), {opacity:"0.5"});
  assert.deepEqual(corePaintDepth(4), {zIndex:"4"});
  assert.deepEqual(corePaintOverflow("hidden","auto"), {overflowX:"hidden",overflowY:"auto"});
  assert.deepEqual(corePaintCursor("grab"), {cursor:"grab"});
  assert.deepEqual(corePaintTypography("1.2rem",600,1.4,"Core Sans"), {fontSize:"1.2rem",fontWeight:"600",lineHeight:"1.4",fontFamily:"Core Sans"});
  assert.equal(corePaintLineClamp(2).WebkitLineClamp,"2");
  assert.deepEqual(corePaintGridArea("hero"), {gridArea:"hero"});
  assert.deepEqual(corePaintFlexItem(1,0,"12rem",2), {flexGrow:"1",flexShrink:"0",flexBasis:"12rem",order:"2"});
  assert.deepEqual(corePaintBackdrop("blur(12px)"), {backdropFilter:"blur(12px)",WebkitBackdropFilter:"blur(12px)"});
  assert.match(corePaintResponsive("(min-width: 40rem)",".card",{display:"grid"}), /@media/);
  assert.deepEqual(corePaintTransition("opacity"), {transition:"opacity 200ms ease 0ms"});
  assert.equal(corePaintLayer("overlay").isolation,"isolate");
  assert.throws(() => corePaintOpacity(2), e => e.code === "CORE_WEB_INVALID_OPACITY");
  assert.throws(() => corePaintPosition("diagonal"), e => e.code === "CORE_WEB_INVALID_POSITION");
});

test("new CORE web and paint capabilities are in the native registry", () => {
  for (const name of ["coreWebPicture","coreWebMeter","coreWebDefinitionList","corePaintPosition","corePaintTypography","corePaintResponsive","corePaintLayer"]) {
    assert.equal(typeof CORE_WEB_AUTHORING_FUNCTIONS[name], "function");
  }
});

test("builds accessible media, form controls, tables, and safe SVG", () => {
  const video = coreWebVideo("/movie.mp4", { controls: true, tracks: [coreWebTrack("/captions.vtt")] });
  assert.match(htmlRender(video), /<video controls playsinline><source src="\/movie.mp4"><track/);
  assert.match(htmlRender(coreWebAudio("/sound.mp3")), /<audio controls><source src="\/sound.mp3"><\/audio>/);
  assert.match(htmlRender(coreWebDialog([htmlHeading(2, "Confirm")], { open: true })), /<dialog open><h2>Confirm<\/h2><\/dialog>/);
  assert.match(htmlRender(coreWebSearch("Find a project")), /role="search"/);
  assert.match(htmlRender(coreWebDataList("projects", [{value:"CORE"}])), /<datalist id="projects"><option value="CORE">CORE<\/option><\/datalist>/);
  assert.match(htmlRender(coreWebOptionGroup("Tools", [{value:"XT"}])), /<optgroup label="Tools">/);
  const table = coreWebTable([
    coreWebTableSection("thead", [coreWebTableRow(["Name", "State"], {header:true})]),
    coreWebTableSection("tbody", [coreWebTableRow(["CORE", "Active"])])
  ]);
  assert.match(htmlRender(table), /<thead><tr><th>Name<\/th><th>State<\/th><\/tr><\/thead>/);
  assert.match(htmlRender(coreWebColumnGroup([1, 2])), /<colgroup><col span="1"><col span="2"><\/colgroup>/);
  const icon = coreWebSvg([coreWebSvgShape("circle", {cx:12, cy:12, r:8, stroke:"#08FFC8"})], { "aria-label":"Status" });
  assert.match(htmlRender(icon), /<svg xmlns="http:\/\/www.w3.org\/2000\/svg"/);
  assert.throws(() => coreWebSvgShape("script"), e => e.code === "CORE_WEB_INVALID_SVG_SHAPE");
  assert.throws(() => coreWebTableSection("tbody", [htmlElement("div")]), /coreWebTableRow/);
});

test("provides validated layout, typography, and accessible motion design presets", () => {
  assert.deepEqual(corePaintColor("#08FFC8"), {color:"#08FFC8"});
  assert.deepEqual(corePaintBackground("linear-gradient(90deg, #071C20, #123)"), {background:"linear-gradient(90deg, #071C20, #123)"});
  assert.deepEqual(corePaintGap("1rem", "2rem", "3rem"), {rowGap:"2rem",columnGap:"3rem",gap:"1rem"});
  assert.deepEqual(corePaintGridTemplate("1fr 2fr", "auto", ["main side"]), {gridTemplateColumns:"1fr 2fr",gridTemplateRows:"auto",gridTemplateAreas:'"main side"'});
  assert.deepEqual(corePaintGridPlacement(1,2,2,1), {gridRow:"1 / span 2",gridColumn:"2"});
  assert.deepEqual(corePaintFlexFlow("column","wrap"), {display:"flex",flexFlow:"column wrap"});
  assert.deepEqual(corePaintAlign("center"), {alignItems:"center"});
  assert.deepEqual(corePaintJustify("space-between"), {justifyContent:"space-between"});
  assert.deepEqual(corePaintObjectFit("cover"), {objectFit:"cover",objectPosition:"center"});
  assert.deepEqual(corePaintAspectRatio(16,9), {aspectRatio:"16 / 9"});
  assert.deepEqual(corePaintTextAlign("center"), {textAlign:"center"});
  assert.deepEqual(corePaintTextDecoration("underline"), {textDecorationLine:"underline",textDecorationStyle:"solid",textDecorationColor:"currentColor"});
  assert.deepEqual(corePaintLetterSpacing("0.04em"), {letterSpacing:"0.04em"});
  assert.deepEqual(corePaintWordSpacing("0.2em"), {wordSpacing:"0.2em"});
  assert.deepEqual(corePaintWhiteSpace("pre-wrap"), {whiteSpace:"pre-wrap"});
  assert.deepEqual(corePaintTextOverflow("ellipsis"), {overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"});
  assert.deepEqual(corePaintTransformOrigin("left","top"), {transformOrigin:"left top 0"});
  assert.equal(corePaintMotion("fade").reducedMotion.behavior, "minimize");
  assert.throws(() => corePaintTextAlign("diagonal"), e => e.code === "CORE_WEB_INVALID_TEXT_ALIGN");
  assert.throws(() => corePaintGridPlacement(0,1), e => e.code === "CORE_WEB_INVALID_GRID_PLACEMENT");
});

test("registers the 0.45 web and paint authoring vocabulary", () => {
  for (const name of ["coreWebVideo","coreWebDialog","coreWebTable","coreWebSvg","corePaintGridTemplate","corePaintMotion","corePaintTextDecoration"]) {
    assert.equal(typeof CORE_WEB_AUTHORING_FUNCTIONS[name], "function");
  }
});


test("CORE 0.46 builds accessible validated form controls and state descriptors", () => {
  assert.ok(htmlRender(coreWebTextField("Project name", {id:"project"})).includes('<label for="project">Project name</label><input type="text" id="project">'));
  assert.match(htmlRender(coreWebEmailField("Email")), /type="email"/);
  assert.match(htmlRender(coreWebNumberField("Age", {min:1,max:99})), /type="number"/);
  assert.match(htmlRender(coreWebCheckbox("Accept terms")), /type="checkbox"/);
  assert.match(htmlRender(coreWebRadio("plan","pro","Pro plan")), /type="radio"/);
  assert.match(htmlRender(coreWebChoiceGroup("plan", [{value:"free",label:"Free"},{value:"pro",label:"Pro"}], {legend:"Choose"})), /<fieldset/);
  assert.match(htmlRender(coreWebRange("Volume", {min:0,max:10})), /type="range"/);
  assert.match(htmlRender(coreWebDateField("Start date")), /type="date"/);
  assert.match(htmlRender(coreWebFileField("Upload", {accept:".png"})), /type="file"/);
  assert.ok(htmlRender(coreWebFormGroup("Account", [htmlText("Details")])).includes("<legend>Account</legend>"));
  assert.match(htmlRender(coreWebFormActions([{label:"Save",kind:"submit"},{label:"Cancel"}])), /type="submit"/);
  assert.match(htmlRender(coreWebErrorMessage("Required")), /role="alert"/);
  assert.deepEqual(coreWebValidation({required:true,minLength:3,maxLength:20}), {required:true,minLength:3,maxLength:20});
  assert.deepEqual(coreWebFormState({name:"CORE"}).values, {name:"CORE"});
  assert.throws(() => coreWebValidation({minLength:8,maxLength:2}), e => e.code === "CORE_WEB_INVALID_VALIDATION_RANGE");
  assert.throws(() => coreWebRange("Bad", {min:10,max:1}), e => e.code === "CORE_WEB_INVALID_RANGE");
});

test("CORE 0.46 design-system tokens and responsive primitives are validated", () => {
  assert.deepEqual(corePaintBreakpoint("tablet","48rem").query, "(min-width: 48rem)");
  assert.deepEqual(corePaintFluidType("1rem","3vw","2rem"), {fontSize:"clamp(1rem, 3vw, 2rem)"});
  assert.deepEqual(corePaintContainer("panel"), {containerName:"panel",containerType:"inline-size"});
  assert.deepEqual(corePaintTheme("night",{surface:"#101820"}).variables, {"--core-surface":"#101820"});
  assert.deepEqual(corePaintThemeTokens({accent:"#08FFC8"}), {"--core-accent":"#08FFC8"});
  assert.deepEqual(corePaintPalette({mint:"#08FFC8"}), {mint:"#08FFC8"});
  assert.equal(corePaintSpacingScale(4,[1,2])["--core-space-1"],"4px");
  assert.equal(corePaintTypeScale("1rem",1.2,[0,1])["--core-type-1"],"calc(1rem * 1.2)");
  assert.deepEqual(corePaintFocusRing(), {outline:"3px solid #08FFC8",outlineOffset:"2px"});
  assert.match(corePaintElevation(2).boxShadow,/2px 6px/);
  for (const name of ["coreWebTextField","coreWebEmailField","coreWebNumberField","coreWebCheckbox","coreWebRadio","coreWebChoiceGroup","coreWebRange","coreWebDateField","coreWebFileField","coreWebFormGroup","coreWebFormActions","coreWebErrorMessage","coreWebValidation","coreWebFormState","corePaintBreakpoint","corePaintFluidType","corePaintContainer","corePaintTheme","corePaintThemeTokens","corePaintPalette","corePaintSpacingScale","corePaintTypeScale","corePaintFocusRing","corePaintElevation"]) assert.equal(typeof CORE_WEB_AUTHORING_FUNCTIONS[name], "function");
});

import { coreWebAction, coreWebEvent, coreWebState, coreWebToggle, coreWebTabs, coreWebAccordion, coreWebToast, coreWebTooltip, coreWebMenu, coreWebPopover } from "../src/web-authoring.js";

test("CORE 0.47 adds validated UI descriptors and accessible interaction patterns", () => {
  const action=coreWebAction("toggle",{target:"menu"});
  assert.equal(coreWebEvent("click",action).kind,"CORE_EVENT");
  assert.equal(coreWebState("menuOpen",false).initialValue,false);
  assert.match(htmlRender(coreWebToggle("Menu",{pressed:true})),/aria-pressed="true"/);
  assert.match(htmlRender(coreWebTabs([{label:"A",content:"First"},{label:"B",content:"Second"}])),/role="tablist"/);
  assert.match(htmlRender(coreWebAccordion([{title:"Details",content:"More"}])),/<details/);
  assert.match(htmlRender(coreWebToast("Saved",{tone:"success"})),/data-tone="success"/);
  assert.match(htmlRender(coreWebTooltip("Help","More")),/title="More"/);
  assert.match(htmlRender(coreWebMenu("Options",[{label:"Open",href:"https://example.com"}])),/role="menu"/);
  assert.ok(htmlRender(coreWebPopover("More","Content")).includes("<summary>More</summary>"));
  assert.throws(()=>coreWebEvent("load",action),e=>e.code==="CORE_WEB_INVALID_EVENT");
  assert.throws(()=>coreWebAction("run-script"),e=>e.code==="CORE_WEB_INVALID_ACTION");
  assert.throws(()=>coreWebTabs([{label:"A",content:"x"}],{selected:4}),e=>e.code==="CORE_WEB_INVALID_TAB");
  for(const name of ["coreWebAction","coreWebEvent","coreWebState","coreWebToggle","coreWebTabs","coreWebAccordion","coreWebToast","coreWebTooltip","coreWebMenu","coreWebPopover"]) assert.equal(typeof CORE_WEB_AUTHORING_FUNCTIONS[name],"function");
});

import { corePaintStateRule, corePaintPseudoRule, corePaintMediaQuery, corePaintContainerQuery, corePaintReducedMotion, corePaintKeyframes, corePaintAnimationPreset, corePaintTransitionPreset, corePaintScrollSnap, corePaintGridAutoFlow, corePaintTextWrap, corePaintColorScheme } from "../src/web-authoring.js";

test("CORE 0.48 adds native CSS states, queries, animation and layout controls", () => {
  assert.equal(corePaintStateRule(".card","hover",{opacity:0.8}).selector,".card:hover");
  assert.equal(corePaintPseudoRule(".card","before",{content:'"★"'}).selector,".card::before");
  assert.match(corePaintMediaQuery("(min-width: 48rem)",[cssRule(".card",{display:"grid"})]),/@media/);
  assert.match(corePaintContainerQuery("(width > 30rem)",[cssRule(".card",{display:"grid"})],"panel"),/@container panel/);
  assert.match(corePaintReducedMotion([cssRule(".motion",{animation:"none"})]),/prefers-reduced-motion/);
  assert.match(corePaintKeyframes("fade",[{at:"from",declarations:{opacity:0}},{at:"to",declarations:{opacity:1}}]),/@keyframes fade/);
  assert.match(corePaintAnimationPreset("fade-in").keyframes,/@keyframes core-fade-in/);
  assert.equal(corePaintTransitionPreset("fade").reducedMotion,"none");
  assert.deepEqual(corePaintScrollSnap("x"),{scrollSnapType:"x mandatory",scrollBehavior:"smooth"});
  assert.deepEqual(corePaintGridAutoFlow("row",true),{gridAutoFlow:"row dense"});
  assert.deepEqual(corePaintTextWrap("balance"),{textWrap:"balance"});
  assert.deepEqual(corePaintColorScheme("dark"),{colorScheme:"dark"});
  assert.throws(()=>corePaintStateRule(".x","visited-ish",{color:"red"}),e=>e.code==="CORE_WEB_INVALID_STATE_SELECTOR");
  assert.throws(()=>corePaintAnimationPreset("explode"),e=>e.code==="CORE_WEB_INVALID_ANIMATION_PRESET");
  for(const name of ["corePaintStateRule","corePaintPseudoRule","corePaintMediaQuery","corePaintContainerQuery","corePaintReducedMotion","corePaintKeyframes","corePaintAnimationPreset","corePaintTransitionPreset","corePaintScrollSnap","corePaintGridAutoFlow","corePaintTextWrap","corePaintColorScheme"]) assert.equal(typeof CORE_WEB_AUTHORING_FUNCTIONS[name],"function");
});

import { coreWebHeading, coreWebButton, coreWebImage, coreWebOrderedList, coreWebUnorderedList, coreWebBreadcrumbs, coreWebCard, coreWebBadge, coreWebCallout, coreWebDivider, coreWebSkipLink, coreWebVisuallyHidden, coreWebBlockquote } from "../src/web-authoring.js";

test("CORE 0.49 expands semantic HTML, navigation, and accessibility primitives", () => {
  assert.ok(htmlRender(coreWebHeading(2,"Overview")).includes("<h2>Overview</h2>"));
  assert.ok(htmlRender(coreWebButton("Save")).includes("<button type=\"button\">Save</button>"));
  assert.ok(htmlRender(coreWebImage("/cover.png","Cover")).includes("<img src=\"/cover.png\" alt=\"Cover\">"));
  assert.ok(htmlRender(coreWebOrderedList(["One","Two"])).includes("<ol><li>One</li><li>Two</li></ol>"));
  assert.match(htmlRender(coreWebUnorderedList(["A"])),/<ul>/);
  assert.match(htmlRender(coreWebBreadcrumbs([{label:"Home",href:"/"},{label:"Current"}])),/aria-current="page"/);
  assert.match(htmlRender(coreWebCard("Content")),/<article class="core-card">/);
  assert.match(htmlRender(coreWebBadge("Ready",{tone:"success"})),/data-tone="success"/);
  assert.match(htmlRender(coreWebCallout("Warning",{tone:"warning"})),/role="note"/);
  assert.equal(htmlRender(coreWebDivider()),"<hr aria-hidden=\"true\">");
  assert.match(htmlRender(coreWebSkipLink()),/href="#main-content"/);
  assert.match(htmlRender(coreWebVisuallyHidden("Screen reader text")),/core-visually-hidden/);
  assert.ok(htmlRender(coreWebBlockquote("Quoted","https://example.com")).includes('cite="https://example.com"'));
  assert.throws(()=>coreWebBadge("Bad",{tone:"loud"}),e=>e.code==="CORE_WEB_INVALID_BADGE_TONE");
  for(const name of ["coreWebHeading","coreWebButton","coreWebImage","coreWebOrderedList","coreWebUnorderedList","coreWebBreadcrumbs","coreWebCard","coreWebBadge","coreWebCallout","coreWebDivider","coreWebSkipLink","coreWebVisuallyHidden","coreWebBlockquote"]) assert.equal(typeof CORE_WEB_AUTHORING_FUNCTIONS[name],"function");
});

import { coreWebInputField, coreWebPasswordField, coreWebSearchField, coreWebTelephoneField, coreWebUrlField, coreWebColorField, coreWebTimeField, coreWebMonthField, coreWebWeekField, coreWebDateTimeField, coreWebHiddenField, coreWebSubmitButton, coreWebResetButton, coreWebRequiredMark } from "../src/web-authoring.js";

test("CORE 0.50 completes common native form input types and actions", () => {
  assert.match(htmlRender(coreWebInputField("search","Find")),/type="search"/);
  assert.match(htmlRender(coreWebPasswordField("Password")),/type="password"/);
  assert.match(htmlRender(coreWebTelephoneField("Phone")),/type="tel"/);
  assert.match(htmlRender(coreWebUrlField("Website")),/type="url"/);
  assert.match(htmlRender(coreWebColorField("Brand color")),/type="color"/);
  assert.match(htmlRender(coreWebTimeField("Time")),/type="time"/);
  assert.match(htmlRender(coreWebMonthField("Month")),/type="month"/);
  assert.match(htmlRender(coreWebWeekField("Week")),/type="week"/);
  assert.match(htmlRender(coreWebDateTimeField("Appointment")),/type="datetime-local"/);
  assert.equal(htmlRender(coreWebHiddenField("token","abc")),'<input type="hidden" name="token" value="abc">');
  assert.match(htmlRender(coreWebSubmitButton()),/type="submit"/);
  assert.match(htmlRender(coreWebResetButton()),/type="reset"/);
  assert.equal(htmlRender(coreWebRequiredMark()),'<abbr title="Required">*</abbr>');
  assert.throws(()=>coreWebInputField("file","File"),e=>e.code==="CORE_WEB_INVALID_INPUT_TYPE");
  for(const name of ["coreWebInputField","coreWebPasswordField","coreWebSearchField","coreWebTelephoneField","coreWebUrlField","coreWebColorField","coreWebTimeField","coreWebMonthField","coreWebWeekField","coreWebDateTimeField","coreWebHiddenField","coreWebSubmitButton","coreWebResetButton","coreWebRequiredMark"]) assert.equal(typeof CORE_WEB_AUTHORING_FUNCTIONS[name],"function");
});

import { corePaintFontFamily, corePaintFontWeight, corePaintLineHeight, corePaintTextTransform, corePaintTextIndent, corePaintListStyle, corePaintBorderStyle, corePaintBoxSizing, corePaintObjectPosition, corePaintScrollBehavior, corePaintPointerEvents, corePaintUserSelect, corePaintVisibility, corePaintZIndex, corePaintOutlineOffset } from "../src/web-authoring.js";

test("CORE 0.51 expands validated CSS typography, borders, and interaction styles", () => {
  assert.deepEqual(corePaintFontFamily("Inter, sans-serif"),{fontFamily:"Inter, sans-serif"});
  assert.deepEqual(corePaintFontWeight(700),{fontWeight:"700"});
  assert.deepEqual(corePaintLineHeight(1.6),{lineHeight:1.6});
  assert.deepEqual(corePaintTextTransform("uppercase"),{textTransform:"uppercase"});
  assert.deepEqual(corePaintTextIndent("2em"),{textIndent:"2em"});
  assert.deepEqual(corePaintListStyle("decimal","inside"),{listStyleType:"decimal",listStylePosition:"inside"});
  assert.deepEqual(corePaintBorderStyle("dashed"),{borderStyle:"dashed"});
  assert.deepEqual(corePaintBoxSizing(),{boxSizing:"border-box"});
  assert.deepEqual(corePaintObjectPosition("left","top"),{objectPosition:"left top"});
  assert.deepEqual(corePaintScrollBehavior(),{scrollBehavior:"smooth"});
  assert.deepEqual(corePaintPointerEvents("none"),{pointerEvents:"none"});
  assert.deepEqual(corePaintUserSelect("text"),{userSelect:"text"});
  assert.deepEqual(corePaintVisibility("hidden"),{visibility:"hidden"});
  assert.deepEqual(corePaintZIndex(20),{zIndex:20});
  assert.deepEqual(corePaintOutlineOffset("4px"),{outlineOffset:"4px"});
  assert.throws(()=>corePaintFontWeight(950),e=>e.code==="CORE_WEB_INVALID_FONT_WEIGHT");
  assert.throws(()=>corePaintBoxSizing("outer-box"),e=>e.code==="CORE_WEB_INVALID_BOX_SIZING");
  for(const name of ["corePaintFontFamily","corePaintFontWeight","corePaintLineHeight","corePaintTextTransform","corePaintTextIndent","corePaintListStyle","corePaintBorderStyle","corePaintBoxSizing","corePaintObjectPosition","corePaintScrollBehavior","corePaintPointerEvents","corePaintUserSelect","corePaintVisibility","corePaintZIndex","corePaintOutlineOffset"]) assert.equal(typeof CORE_WEB_AUTHORING_FUNCTIONS[name],"function");
});

import { coreWebTableCell, coreWebTableHeaderCell, coreWebTableCaption, coreWebTableHead, coreWebTableBody, coreWebTableFoot, coreWebDataTable, coreWebAbbreviation, coreWebKeyboard, coreWebSample, coreWebVariable, coreWebRuby, coreWebWordBreak, coreWebLineBreak } from "../src/web-authoring.js";

test("CORE 0.52 adds structured accessible tables and semantic text elements", () => {
  const row=coreWebTableRow([coreWebTableHeaderCell("Name"),coreWebTableCell("CORE")]);
  const head=coreWebTableHead([row]);
  const body=coreWebTableBody([coreWebTableRow([coreWebTableCell("Version"),coreWebTableCell("0.52")])]);
  const table=htmlRender(coreWebDataTable("Release details",[head,body]));
  assert.ok(table.includes("<caption>Release details</caption>"));
  assert.ok(table.includes('<th scope="col">Name</th>'));
  assert.ok(table.includes("<tbody>"));
  assert.ok(htmlRender(coreWebTableFoot([coreWebTableRow([coreWebTableCell("End")])])).includes("<tfoot>"));
  assert.ok(htmlRender(coreWebAbbreviation("HTML","HyperText Markup Language")).includes('title="HyperText Markup Language"'));
  assert.ok(htmlRender(coreWebKeyboard("Ctrl")).includes("<kbd>Ctrl</kbd>"));
  assert.ok(htmlRender(coreWebSample("Output")).includes("<samp>Output</samp>"));
  assert.ok(htmlRender(coreWebVariable("count")).includes("<var>count</var>"));
  assert.ok(htmlRender(coreWebRuby("漢","かん")).includes("<rt>かん</rt>"));
  assert.equal(htmlRender(coreWebWordBreak()),"<wbr>");
  assert.equal(htmlRender(coreWebLineBreak()),"<br>");
  assert.throws(()=>coreWebTableHeaderCell("Bad",{scope:"diagonal"}),e=>e.code==="CORE_WEB_INVALID_TABLE_SCOPE");
  for(const name of ["coreWebTableCell","coreWebTableHeaderCell","coreWebTableCaption","coreWebTableHead","coreWebTableBody","coreWebTableFoot","coreWebDataTable","coreWebAbbreviation","coreWebKeyboard","coreWebSample","coreWebVariable","coreWebRuby","coreWebWordBreak","coreWebLineBreak"]) assert.equal(typeof CORE_WEB_AUTHORING_FUNCTIONS[name],"function");
});

import { corePaintFlexBasis, corePaintFlexGrow, corePaintFlexShrink, corePaintFlexOrder, corePaintAlignSelf, corePaintJustifySelf, corePaintPlaceItems, corePaintGridAutoRows, corePaintGridAutoColumns, corePaintGridTemplateAreas, corePaintPlaceContent } from "../src/web-authoring.js";

test("CORE 0.53 completes essential CSS grid and flex layout controls", () => {
  assert.deepEqual(corePaintFlexBasis("12rem"),{flexBasis:"12rem"});
  assert.deepEqual(corePaintFlexGrow(2),{flexGrow:2});
  assert.deepEqual(corePaintFlexShrink(0),{flexShrink:0});
  assert.deepEqual(corePaintFlexOrder(-1),{order:-1});
  assert.deepEqual(corePaintAlignSelf("center"),{alignSelf:"center"});
  assert.deepEqual(corePaintJustifySelf("end"),{justifySelf:"end"});
  assert.deepEqual(corePaintPlaceItems("center","start"),{placeItems:"center start"});
  assert.deepEqual(corePaintGridAutoRows("minmax(4rem, auto)"),{gridAutoRows:"minmax(4rem, auto)"});
  assert.deepEqual(corePaintGridAutoColumns("1fr"),{gridAutoColumns:"1fr"});
  assert.deepEqual(corePaintGridTemplateAreas(["head head","main side"]),{gridTemplateAreas:'"head head" "main side"'});
  assert.deepEqual(corePaintPlaceContent("space-between","center"),{placeContent:"space-between center"});
  assert.throws(()=>corePaintGridTemplateAreas(["a b","c"]),e=>e.code==="CORE_WEB_INVALID_GRID_AREAS");
  assert.throws(()=>corePaintFlexGrow(-1),e=>e.code==="CORE_WEB_INVALID_FLEX_GROW");
  for(const name of ["corePaintFlexBasis","corePaintFlexGrow","corePaintFlexShrink","corePaintFlexOrder","corePaintAlignSelf","corePaintJustifySelf","corePaintPlaceItems","corePaintGridAutoRows","corePaintGridAutoColumns","corePaintGridTemplateAreas","corePaintPlaceContent"]) assert.equal(typeof CORE_WEB_AUTHORING_FUNCTIONS[name],"function");
});

test("CORE 0.54 hardens component classes and fixed semantic input/button types", () => {
  assert.match(htmlRender(coreWebCard("Content",{class:"featured"})),/class="core-card featured"/);
  assert.match(htmlRender(coreWebVisuallyHidden("Hidden",{class:"extra"})),/class="core-visually-hidden extra"/);
  assert.match(htmlRender(coreWebSkipLink("Skip","#main",{class:"custom"})),/class="core-skip-link custom"/);
  assert.equal(htmlRender(coreWebHiddenField("secret","x",{type:"text"})),'<input type="hidden" name="secret" value="x">');
  assert.match(htmlRender(coreWebSubmitButton("Send",{type:"button"})),/type="submit"/);
  assert.match(htmlRender(coreWebResetButton("Clear",{type:"submit"})),/type="reset"/);
  assert.match(htmlRender(coreWebRequiredMark("Must fill",{title:"wrong"})),/title="Must fill"/);
});


import { corePaintProperty, corePaintScope, corePaintStartingStyle } from "../src/web-authoring.js";

test("CORE adds typed custom properties, scoped CSS, and starting-style rules", () => {
  const property = corePaintProperty("--progress", "<number>", false, 0);
  assert.match(property, /@property --progress/);
  assert.match(property, /syntax: "<number>"/);
  assert.match(property, /inherits: false/);
  assert.match(property, /initial-value: 0/);
  const rule = cssRule(".card", { opacity: 1, transform: "translateY(0)" });
  assert.ok(corePaintScope(".panel", ".panel-end", [rule]).includes("@scope (.panel) to (.panel-end)"));
  assert.match(corePaintStartingStyle([rule]), /@starting-style/);
  assert.throws(() => corePaintProperty("progress", "<number>", false, 0), e => e.code === "CORE_WEB_INVALID_PROPERTY_NAME");
  assert.throws(() => corePaintProperty("--bad", "<script>", false, "x"), e => e.code === "CORE_WEB_INVALID_PROPERTY_SYNTAX");
  assert.throws(() => corePaintProperty("--x", "<color>", "false", "red"), /inherits must be a boolean/);
  assert.throws(() => corePaintProperty("--x", "<number>", false, "var(--other)"), e => e.code === "CORE_WEB_INVALID_PROPERTY_INITIAL");
  assert.throws(() => corePaintScope(".x", null, ["raw"]), /validated cssRule/);
  assert.throws(() => corePaintScope(".x", null, [{selector:".x",declarations:[["color","red;} body { display:none"]]}]), e => e.code === "CORE_WEB_UNSAFE_CSS");
  assert.throws(() => corePaintStartingStyle([{selector:".x",declarations:[["color","red;} body { display:none"]]}]), e => e.code === "CORE_WEB_UNSAFE_CSS");
  for (const name of ["corePaintProperty", "corePaintScope", "corePaintStartingStyle"]) assert.equal(typeof CORE_WEB_AUTHORING_FUNCTIONS[name], "function");
});


import { corePaintPage, corePaintCounterStyle, corePaintScrollTimeline, corePaintTimelineScope, corePaintViewTransition, corePaintAnchorName, corePaintPositionAnchor, corePaintPositionArea, corePaintPositionTry, coreWebSource, coreWebCanvas, coreWebMap, coreWebArea, coreWebData, coreWebSlot, coreWebTemplate } from "../src/web-authoring.js";

test("CORE 0.55 scoped CSS uses valid scope boundary syntax", () => {
  const r=cssRule(".item",{opacity:1});
  assert.ok(corePaintScope(".root",".stop",[r]).includes("@scope (.root) to (.stop)"));
});

test("CORE 0.56 adds modern page, counter, timeline, anchor and transition CSS", () => {
  assert.match(corePaintPage("chapter",{size:"A4",marginTop:"2cm"}),/@page chapter/);
  assert.match(corePaintCounterStyle("stars",{system:"cyclic",symbols:"★ ☆"}),/@counter-style stars/);
  assert.deepEqual(corePaintScrollTimeline("reading",{axis:"block"}),{"scroll-timeline-name":"reading","scroll-timeline-axis":"block"});
  assert.deepEqual(corePaintTimelineScope(["reading","progress"]),{timelineScope:"reading progress"});
  assert.deepEqual(corePaintViewTransition("route"),{viewTransitionName:"route"});
  assert.deepEqual(corePaintAnchorName("tooltip"),{anchorName:"tooltip"});
  assert.deepEqual(corePaintPositionAnchor("tooltip"),{positionAnchor:"tooltip"});
  assert.deepEqual(corePaintPositionArea("top right"),{positionArea:"top right"});
  assert.match(corePaintPositionTry("--flip",{position:"absolute",inset:"auto"}),/@position-try --flip/);
  assert.throws(()=>corePaintPage(null,{unknown:"x"}),e=>e.code==="CORE_WEB_INVALID_PAGE_DESCRIPTOR");
  assert.throws(()=>corePaintCounterStyle("bad",{}),e=>e.code==="CORE_WEB_MISSING_COUNTER_SYSTEM");
  assert.throws(()=>corePaintPositionArea("somewhere"),e=>e.code==="CORE_WEB_INVALID_POSITION_AREA");
});

test("CORE 0.56 adds validated modern HTML media, map, data and web-component builders", () => {
  assert.equal(htmlRender(coreWebSource({src:"/movie.webm",type:"video/webm"})),'<source src="/movie.webm" type="video/webm">');
  assert.match(htmlRender(coreWebCanvas(640,480,"Fallback")),/canvas width="640" height="480"/);
  const area=coreWebArea("rect",[0,0,100,100],"/details","Details");
  assert.match(htmlRender(coreWebMap("hotspots",[area])),/<map name="hotspots">/);
  assert.ok(htmlRender(coreWebData("42","Answer")).includes('<data value="42">Answer</data>'));
  assert.ok(htmlRender(coreWebSlot("title","Fallback")).includes('<slot name="title">Fallback</slot>'));
  assert.ok(htmlRender(coreWebTemplate("Blueprint")).includes('<template>Blueprint</template>'));
  assert.throws(()=>coreWebCanvas(0,100),e=>e.code==="CORE_WEB_INVALID_CANVAS_SIZE");
  assert.throws(()=>coreWebArea("circle",[1,2],"/x","x"),e=>e.code==="CORE_WEB_INVALID_AREA_COORDS");
  assert.throws(()=>coreWebSource({src:"javascript:alert(1)"}),e=>e.code==="CORE_WEB_UNSAFE_URL");
});


import { corePaintContain, corePaintContentVisibility, corePaintOverscroll, corePaintScrollMargin, corePaintScrollPadding, corePaintColumnRule, corePaintHyphens, corePaintFontFeatureSettings, corePaintFontVariationSettings, corePaintTextEmphasis, corePaintMask, corePaintClipPath, coreWebHgroup, coreWebBdi, coreWebBdo, coreWebCite, coreWebDeleted, coreWebInserted, coreWebSummary, coreWebOption, coreWebOptGroup, coreWebRubyText } from "../src/web-authoring.js";

test("CORE 0.57 adds advanced containment, scrolling, typography, and visual CSS controls", () => {
  assert.deepEqual(corePaintContain("layout paint"),{contain:"layout paint"});
  assert.deepEqual(corePaintContentVisibility("auto"),{contentVisibility:"auto"});
  assert.deepEqual(corePaintOverscroll("contain","none"),{overscrollBehaviorX:"contain",overscrollBehaviorY:"none"});
  assert.deepEqual(corePaintScrollMargin("1rem"),{scrollMargin:"1rem"});
  assert.deepEqual(corePaintScrollPadding("2rem"),{scrollPadding:"2rem"});
  assert.deepEqual(corePaintColumnRule("2px","dashed","red"),{columnRuleWidth:"2px",columnRuleStyle:"dashed",columnRuleColor:"red"});
  assert.deepEqual(corePaintHyphens("auto"),{hyphens:"auto"});
  assert.deepEqual(corePaintFontFeatureSettings('"liga" 1'),{fontFeatureSettings:'"liga" 1'});
  assert.deepEqual(corePaintFontVariationSettings([["wght",650]]),{fontVariationSettings:'"wght" 650'});
  assert.deepEqual(corePaintTextEmphasis("dot","red","under"),{textEmphasisStyle:"dot",textEmphasisColor:"red",textEmphasisPosition:"under"});
  assert.deepEqual(corePaintMask("linear-gradient(black, transparent)"),{mask:"linear-gradient(black, transparent)"});
  assert.deepEqual(corePaintClipPath("circle(50%)"),{clipPath:"circle(50%)"});
  assert.throws(()=>corePaintContain("strict layout"),e=>e.code==="CORE_WEB_INVALID_CONTAIN");
  assert.throws(()=>corePaintFontVariationSettings([["bad",1]]),e=>e.code==="CORE_WEB_INVALID_FONT_VARIATIONS");
  assert.throws(()=>corePaintClipPath("expression(alert(1))"),e=>e.code==="CORE_WEB_UNSAFE_CSS");
});

test("CORE 0.57 adds international text, revision, disclosure, and select builders", () => {
  assert.ok(htmlRender(coreWebHgroup("Title")).includes("<hgroup>"));
  assert.ok(htmlRender(coreWebBdi("مرحبا")).includes("<bdi>"));
  assert.ok(htmlRender(coreWebBdo("rtl","مرحبا")).includes('dir="rtl"'));
  assert.ok(htmlRender(coreWebCite("Book")).includes("<cite>"));
  assert.ok(htmlRender(coreWebDeleted("old")).includes("<del>"));
  assert.ok(htmlRender(coreWebInserted("new")).includes("<ins>"));
  assert.ok(htmlRender(coreWebSummary("Details")).includes("<summary>"));
  const option=coreWebOption("a","Alpha");
  assert.ok(htmlRender(coreWebOptGroup("Group",[option])).includes('<optgroup label="Group">'));
  assert.ok(htmlRender(coreWebRubyText("annotation")).includes("<rt>"));
  assert.throws(()=>coreWebBdo("sideways","x"),e=>e.code==="CORE_WEB_INVALID_BDO_DIRECTION");
  assert.throws(()=>coreWebOptGroup("Group",["raw"]),/CORE option nodes/);
});


import { corePaintCaretColor, corePaintAccentColor, corePaintAppearance, corePaintResize, corePaintScrollSnapType, corePaintScrollSnapAlign, corePaintScrollSnapStop, corePaintTextDecorationThickness, corePaintTextUnderlineOffset, corePaintShapeOutside, corePaintMaskMode, corePaintMaskComposite, corePaintColumnFill, corePaintBreakInside, corePaintBreakBefore, corePaintBreakAfter, corePaintScrollbarGutter, corePaintScrollbarWidth, corePaintScrollbarColor, corePaintWritingMode, corePaintTextOrientation, corePaintTabSize, corePaintLineBreak, corePaintTextRendering, coreWebSpan, coreWebDfn, coreWebNoScript, coreWebHorizontalRule, coreWebBreak, coreWebWordBreakOpportunity } from "../src/web-authoring.js";
test("CORE 0.58 adds a broad validated CSS control set", () => {
  assert.deepEqual(corePaintCaretColor("red"),{caretColor:"red"});
  assert.deepEqual(corePaintAccentColor("#08ffc8"),{accentColor:"#08ffc8"});
  assert.deepEqual(corePaintAppearance("none"),{appearance:"none"});
  assert.deepEqual(corePaintResize("vertical"),{resize:"vertical"});
  assert.deepEqual(corePaintScrollSnapType("x","mandatory"),{scrollSnapType:"x mandatory"});
  assert.deepEqual(corePaintScrollSnapAlign("center","start"),{scrollSnapAlign:"center start"});
  assert.deepEqual(corePaintScrollSnapStop("always"),{scrollSnapStop:"always"});
  assert.deepEqual(corePaintTextDecorationThickness("2px"),{textDecorationThickness:"2px"});
  assert.deepEqual(corePaintTextUnderlineOffset("0.2em"),{textUnderlineOffset:"0.2em"});
  assert.deepEqual(corePaintShapeOutside("circle(50%)"),{shapeOutside:"circle(50%)"});
  assert.deepEqual(corePaintMaskMode("alpha"),{maskMode:"alpha"});
  assert.deepEqual(corePaintMaskComposite("intersect"),{maskComposite:"intersect"});
  assert.deepEqual(corePaintColumnFill("balance-all"),{columnFill:"balance-all"});
  assert.deepEqual(corePaintBreakInside("avoid-page"),{breakInside:"avoid-page"});
  assert.deepEqual(corePaintBreakBefore("page"),{breakBefore:"page"});
  assert.deepEqual(corePaintBreakAfter("avoid-column"),{breakAfter:"avoid-column"});
  assert.deepEqual(corePaintScrollbarGutter("stable both-edges"),{scrollbarGutter:"stable both-edges"});
  assert.deepEqual(corePaintScrollbarWidth("thin"),{scrollbarWidth:"thin"});
  assert.deepEqual(corePaintScrollbarColor("#222","#eee"),{scrollbarColor:"#222 #eee"});
  assert.deepEqual(corePaintWritingMode("vertical-rl"),{writingMode:"vertical-rl"});
  assert.deepEqual(corePaintTextOrientation("upright"),{textOrientation:"upright"});
  assert.deepEqual(corePaintTabSize(8),{tabSize:8});
  assert.deepEqual(corePaintLineBreak("strict"),{lineBreak:"strict"});
  assert.deepEqual(corePaintTextRendering("optimizeLegibility"),{textRendering:"optimizeLegibility"});
  assert.throws(()=>corePaintAppearance("magic"),e=>e.code==="CORE_WEB_INVALID_APPEARANCE");
  assert.throws(()=>corePaintScrollSnapType("diagonal"),e=>e.code==="CORE_WEB_INVALID_SCROLL_SNAP");
  assert.throws(()=>corePaintTabSize(-1),e=>e.code==="CORE_WEB_INVALID_TAB_SIZE");
  assert.throws(()=>corePaintShapeOutside("expression(alert(1))"),e=>e.code==="CORE_WEB_UNSAFE_CSS");
});
test("CORE 0.58 adds structural HTML containers and line-control elements", () => {
  assert.equal(htmlRender(coreWebSpan("inline")),"<span>inline</span>");
  assert.equal(htmlRender(coreWebDfn("term")),"<dfn>term</dfn>");
  assert.equal(htmlRender(coreWebNoScript("Enable scripts")),"<noscript>Enable scripts</noscript>");
  assert.equal(htmlRender(coreWebHorizontalRule()),"<hr>");
  assert.equal(htmlRender(coreWebBreak()),"<br>");
  assert.equal(htmlRender(coreWebWordBreakOpportunity()),"<wbr>");
});

import { corePaintTextDecorationColor, corePaintTextDecorationStyle, corePaintTextDecorationSkipInk, corePaintTextUnderlinePosition, corePaintTextAlignLast, corePaintTextJustify, corePaintWordBreakMode, corePaintOverflowWrap, corePaintDirection, corePaintUnicodeBidi, corePaintFontKerning, corePaintFontOpticalSizing, corePaintFontSynthesis, corePaintFontVariantLigatures, corePaintFontVariantCaps, corePaintFontVariantNumeric, corePaintFontVariantEastAsian, corePaintTextCombineUpright, corePaintColumnSpan, corePaintColumnWidth, corePaintColumnCount, corePaintColumnGap, corePaintBoxDecorationBreak, corePaintHyphenateCharacter, corePaintHyphenateLimitChars, corePaintInitialLetter, coreWebDataTerm, coreWebDataDescription, coreWebFigureCaption, coreWebIframe, coreWebEmbed, coreWebObject, coreWebParameter, coreWebH1, coreWebH2, coreWebH3, coreWebH4, coreWebH5, coreWebH6 } from "../src/web-authoring.js";

test("CORE 0.59 adds advanced text shaping and typography controls",()=>{
  assert.deepEqual(corePaintTextDecorationColor("#08ffc8"),{textDecorationColor:"#08ffc8"});
  assert.deepEqual(corePaintTextDecorationStyle("wavy"),{textDecorationStyle:"wavy"});
  assert.deepEqual(corePaintTextDecorationSkipInk("none"),{textDecorationSkipInk:"none"});
  assert.deepEqual(corePaintTextUnderlinePosition("under"),{textUnderlinePosition:"under"});
  assert.deepEqual(corePaintTextAlignLast("justify"),{textAlignLast:"justify"});
  assert.deepEqual(corePaintTextJustify("inter-character"),{textJustify:"inter-character"});
  assert.deepEqual(corePaintWordBreakMode("keep-all"),{wordBreak:"keep-all"});
  assert.deepEqual(corePaintOverflowWrap("anywhere"),{overflowWrap:"anywhere"});
  assert.deepEqual(corePaintDirection("rtl"),{direction:"rtl"});
  assert.deepEqual(corePaintUnicodeBidi("isolate"),{unicodeBidi:"isolate"});
  assert.deepEqual(corePaintFontKerning("normal"),{fontKerning:"normal"});
  assert.deepEqual(corePaintFontOpticalSizing("none"),{fontOpticalSizing:"none"});
  assert.deepEqual(corePaintFontSynthesis("weight style"),{fontSynthesis:"weight style"});
  assert.deepEqual(corePaintFontVariantLigatures("common-ligatures"),{fontVariantLigatures:"common-ligatures"});
  assert.deepEqual(corePaintFontVariantCaps("small-caps"),{fontVariantCaps:"small-caps"});
  assert.deepEqual(corePaintFontVariantNumeric("tabular-nums lining-nums"),{fontVariantNumeric:"tabular-nums lining-nums"});
  assert.deepEqual(corePaintFontVariantEastAsian("jis04 ruby"),{fontVariantEastAsian:"jis04 ruby"});
  assert.deepEqual(corePaintTextCombineUpright("digits 3"),{textCombineUpright:"digits 3"});
  assert.deepEqual(corePaintColumnSpan("all"),{columnSpan:"all"});
  assert.deepEqual(corePaintColumnWidth("18rem"),{columnWidth:"18rem"});
  assert.deepEqual(corePaintColumnCount(3),{columnCount:3});
  assert.deepEqual(corePaintColumnGap("2rem"),{columnGap:"2rem"});
  assert.deepEqual(corePaintBoxDecorationBreak("clone"),{boxDecorationBreak:"clone"});
  assert.deepEqual(corePaintHyphenateCharacter("•"),{hyphenateCharacter:"•"});
  assert.deepEqual(corePaintHyphenateLimitChars("6 3 3"),{hyphenateLimitChars:"6 3 3"});
  assert.deepEqual(corePaintInitialLetter(3),{initialLetter:3});
  assert.throws(()=>corePaintFontSynthesis("none weight"),e=>e.code==="CORE_WEB_INVALID_FONT_SYNTHESIS");
  assert.throws(()=>corePaintColumnCount(0),e=>e.code==="CORE_WEB_INVALID_COLUMN_COUNT");
  assert.throws(()=>corePaintTextCombineUpright("digits 8"),e=>e.code==="CORE_WEB_INVALID_TEXT_COMBINE");
});
test("CORE 0.59 adds semantic definition, figure, heading, and embedded-content HTML",()=>{
  assert.equal(htmlRender(coreWebDataTerm("Term")),"<dt>Term</dt>");
  assert.equal(htmlRender(coreWebDataDescription("Definition")),"<dd>Definition</dd>");
  assert.equal(htmlRender(coreWebFigureCaption("Caption")),"<figcaption>Caption</figcaption>");
  assert.equal(htmlRender(coreWebH1("Heading")),"<h1>Heading</h1>");
  assert.equal(htmlRender(coreWebH6("Smallest")),"<h6>Smallest</h6>");
  assert.ok(htmlRender(coreWebIframe("https://example.com","Example")).includes('title="Example"'));
  assert.equal(htmlRender(coreWebEmbed("https://example.com/embed","text/html")),'<embed src="https://example.com/embed" type="text/html">');
  assert.ok(htmlRender(coreWebObject("https://example.com/file","Fallback")).includes("<object"));
  assert.equal(htmlRender(coreWebParameter("mode","compact")),'<param name="mode" value="compact">');
  assert.throws(()=>coreWebIframe("https://example.com",""),e=>e.code==="CORE_WEB_MISSING_IFRAME_TITLE");
  assert.throws(()=>coreWebEmbed("javascript:alert(1)","text/html"),e=>e.code==="CORE_WEB_UNSAFE_URL");
});

import { corePaintTextStroke, corePaintTextStrokeColor, corePaintTextStrokeWidth, corePaintFontStretch, corePaintFontSizeAdjust, corePaintFontVariantPosition, corePaintFontVariantAlternates, corePaintFontPalette, corePaintFontLanguageOverride, corePaintWhiteSpaceCollapse, corePaintTextWrapMode, corePaintTextWrapStyle, corePaintVerticalAlign, corePaintFillRule, corePaintFillOpacity, corePaintStroke, corePaintStrokeWidth, corePaintStrokeLinecap, corePaintStrokeLinejoin, corePaintStrokeDasharray, corePaintStrokeDashoffset, corePaintStrokeOpacity, corePaintVectorEffect, corePaintShapeRendering, corePaintDominantBaseline, corePaintAlignmentBaseline, corePaintPaintOrder, corePaintStopColor, corePaintStopOpacity, corePaintStrokeMiterlimit, coreWebRubyParenthesis, coreWebQuotation } from "../src/web-authoring.js";

test("CORE 0.60 adds advanced typography and SVG paint controls",()=>{
  assert.deepEqual(corePaintTextStroke("2px #08ffc8"),{textStroke:"2px #08ffc8"});
  assert.deepEqual(corePaintTextStrokeColor("red"),{textStrokeColor:"red"});
  assert.deepEqual(corePaintTextStrokeWidth("3px"),{textStrokeWidth:"3px"});
  assert.deepEqual(corePaintFontStretch("condensed"),{fontStretch:"condensed"});
  assert.deepEqual(corePaintFontSizeAdjust("0.5"),{fontSizeAdjust:"0.5"});
  assert.deepEqual(corePaintFontVariantPosition("super"),{fontVariantPosition:"super"});
  assert.deepEqual(corePaintFontVariantAlternates("historical-forms"),{fontVariantAlternates:"historical-forms"});
  assert.deepEqual(corePaintFontPalette("--brand"),{fontPalette:"--brand"});
  assert.deepEqual(corePaintFontLanguageOverride('"TRK"'),{fontLanguageOverride:'"TRK"'});
  assert.deepEqual(corePaintWhiteSpaceCollapse("preserve-breaks"),{whiteSpaceCollapse:"preserve-breaks"});
  assert.deepEqual(corePaintTextWrapMode("nowrap"),{textWrapMode:"nowrap"});
  assert.deepEqual(corePaintTextWrapStyle("pretty"),{textWrapStyle:"pretty"});
  assert.deepEqual(corePaintVerticalAlign("middle"),{verticalAlign:"middle"});
  assert.deepEqual(corePaintFillRule("evenodd"),{fillRule:"evenodd"});
  assert.deepEqual(corePaintFillOpacity(0.5),{fillOpacity:0.5});
  assert.deepEqual(corePaintStroke("currentColor"),{stroke:"currentColor"});
  assert.deepEqual(corePaintStrokeWidth(2),{strokeWidth:"2"});
  assert.deepEqual(corePaintStrokeLinecap("round"),{strokeLinecap:"round"});
  assert.deepEqual(corePaintStrokeLinejoin("bevel"),{strokeLinejoin:"bevel"});
  assert.deepEqual(corePaintStrokeDasharray("4 2"),{strokeDasharray:"4 2"});
  assert.deepEqual(corePaintStrokeDashoffset(2),{strokeDashoffset:2});
  assert.deepEqual(corePaintStrokeOpacity(0.75),{strokeOpacity:0.75});
  assert.deepEqual(corePaintVectorEffect("non-scaling-stroke"),{vectorEffect:"non-scaling-stroke"});
  assert.deepEqual(corePaintShapeRendering("crispEdges"),{shapeRendering:"crispEdges"});
  assert.deepEqual(corePaintDominantBaseline("central"),{dominantBaseline:"central"});
  assert.deepEqual(corePaintAlignmentBaseline("middle"),{alignmentBaseline:"middle"});
  assert.deepEqual(corePaintPaintOrder("stroke fill markers"),{paintOrder:"stroke fill markers"});
  assert.deepEqual(corePaintStopColor("#08ffc8"),{stopColor:"#08ffc8"});
  assert.deepEqual(corePaintStopOpacity(0.4),{stopOpacity:0.4});
  assert.deepEqual(corePaintStrokeMiterlimit(6),{strokeMiterlimit:6});
  assert.throws(()=>corePaintFillOpacity(1.1),e=>e.code==="CORE_WEB_INVALID_FILL_OPACITY");
  assert.throws(()=>corePaintStrokeLinecap("diagonal"),e=>e.code==="CORE_WEB_INVALID_STROKE_LINECAP");
  assert.throws(()=>corePaintFontPalette("brand"),e=>e.code==="CORE_WEB_INVALID_FONT_PALETTE");
});
test("CORE 0.60 adds ruby parentheses and inline quotation builders",()=>{
  assert.equal(htmlRender(coreWebRubyParenthesis("(")),"<rp>(</rp>");
  assert.equal(htmlRender(coreWebQuotation("quoted text")),"<q>quoted text</q>");
});

import { corePaintTransitionProperty, corePaintTransitionDuration, corePaintTransitionTimingFunction, corePaintTransitionDelay, corePaintTransitionBehavior, corePaintAnimationName, corePaintAnimationDuration, corePaintAnimationTimingFunction, corePaintAnimationDelay, corePaintAnimationIterationCount, corePaintAnimationDirection, corePaintAnimationFillMode, corePaintAnimationPlayState, corePaintAnimationComposition, corePaintTransformStyle, corePaintPerspective, corePaintPerspectiveOrigin, corePaintBackfaceVisibility, corePaintTranslate, corePaintRotate, corePaintScale, corePaintTransformBox, corePaintTextEmphasisStyle, corePaintTextEmphasisPosition, corePaintTextEmphasisColor, coreWebSearchRegion, coreWebDetails, coreWebRubyAnnotation, coreWebDescriptionList, coreWebDefinitionTerm, coreWebDefinitionDescription, coreWebInlineQuote, coreWebPreformattedText, coreWebCodeSpan, coreWebKeyboardInput, coreWebSampleOutput, coreWebVariableName, coreWebAbbreviationText, coreWebDeletedText, coreWebInsertedText, coreWebTimeElement } from "../src/web-authoring.js";

test("CORE 0.61 adds transition, animation, transform, and emphasis APIs",()=>{
  assert.deepEqual(corePaintTransitionProperty("opacity, transform"),{transitionProperty:"opacity, transform"});
  assert.deepEqual(corePaintTransitionDuration("250ms"),{transitionDuration:"250ms"});
  assert.deepEqual(corePaintTransitionTimingFunction("ease-in-out"),{transitionTimingFunction:"ease-in-out"});
  assert.deepEqual(corePaintTransitionDelay("50ms"),{transitionDelay:"50ms"});
  assert.deepEqual(corePaintTransitionBehavior("allow-discrete"),{transitionBehavior:"allow-discrete"});
  assert.deepEqual(corePaintAnimationName("fade-in"),{animationName:"fade-in"});
  assert.deepEqual(corePaintAnimationDuration("1.2s"),{animationDuration:"1.2s"});
  assert.deepEqual(corePaintAnimationTimingFunction("linear"),{animationTimingFunction:"linear"});
  assert.deepEqual(corePaintAnimationDelay("100ms"),{animationDelay:"100ms"});
  assert.deepEqual(corePaintAnimationIterationCount("infinite"),{animationIterationCount:"infinite"});
  assert.deepEqual(corePaintAnimationDirection("alternate"),{animationDirection:"alternate"});
  assert.deepEqual(corePaintAnimationFillMode("forwards"),{animationFillMode:"forwards"});
  assert.deepEqual(corePaintAnimationPlayState("paused"),{animationPlayState:"paused"});
  assert.deepEqual(corePaintAnimationComposition("add"),{animationComposition:"add"});
  assert.deepEqual(corePaintTransformStyle("preserve-3d"),{transformStyle:"preserve-3d"});
  assert.deepEqual(corePaintPerspective("800px"),{perspective:"800px"});
  assert.deepEqual(corePaintPerspectiveOrigin("center"),{perspectiveOrigin:"center"});
  assert.deepEqual(corePaintBackfaceVisibility("hidden"),{backfaceVisibility:"hidden"});
  assert.deepEqual(corePaintTranslate("10px 20px"),{translate:"10px 20px"});
  assert.deepEqual(corePaintRotate("30deg"),{rotate:"30deg"});
  assert.deepEqual(corePaintScale("1.2"),{scale:"1.2"});
  assert.deepEqual(corePaintTransformBox("fill-box"),{transformBox:"fill-box"});
  assert.deepEqual(corePaintTextEmphasisStyle("filled circle"),{textEmphasisStyle:"filled circle"});
  assert.deepEqual(corePaintTextEmphasisPosition("under left"),{textEmphasisPosition:"under left"});
  assert.deepEqual(corePaintTextEmphasisColor("red"),{textEmphasisColor:"red"});
  assert.throws(()=>corePaintAnimationIterationCount(-1),e=>e.code==="CORE_WEB_INVALID_ANIMATION_ITERATIONS");
  assert.throws(()=>corePaintBackfaceVisibility("sideways"),e=>e.code==="CORE_WEB_INVALID_BACKFACE_VISIBILITY");
  assert.throws(()=>corePaintTextEmphasisPosition("over"),e=>e.code==="CORE_WEB_INVALID_TEXT_EMPHASIS_POSITION");
});
test("CORE 0.61 adds semantic search, ruby, definition, and inline-content builders",()=>{
  const cases=[
    [coreWebSearchRegion("Find"),"<search>Find</search>"],[coreWebDetails("More"),"<details>More</details>"],
    [coreWebRubyAnnotation("reading"),"<rt>reading</rt>"],[coreWebDescriptionList("Terms"),"<dl>Terms</dl>"],
    [coreWebDefinitionTerm("Term"),"<dt>Term</dt>"],[coreWebDefinitionDescription("Meaning"),"<dd>Meaning</dd>"],
    [coreWebInlineQuote("Words"),"<q>Words</q>"],[coreWebPreformattedText(" a "),"<pre> a </pre>"],
    [coreWebCodeSpan("x"),"<code>x</code>"],[coreWebKeyboardInput("Ctrl"),"<kbd>Ctrl</kbd>"],
    [coreWebSampleOutput("OK"),"<samp>OK</samp>"],[coreWebVariableName("count"),"<var>count</var>"],
    [coreWebAbbreviationText("HTML"),"<abbr>HTML</abbr>"],[coreWebDeletedText("old"),"<del>old</del>"],
    [coreWebInsertedText("new"),"<ins>new</ins>"],[coreWebTimeElement("Today"),"<time>Today</time>"]
  ];
  for(const [node,expected] of cases) assert.equal(htmlRender(node),expected);
});
