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
