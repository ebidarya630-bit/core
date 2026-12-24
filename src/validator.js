/**
 * Structural validation for CORE 0.1.0.
 * Element-specific schemas will be introduced with the standard library.
 */
export function validate(ast) {
  const errors = [];
  const roots = ast.children.filter((node) => node.type === "Element");

  if (roots.length !== 1 || roots[0]?.name !== "core") {
    errors.push({
      code: "CORE001",
      message: 'A CORE document must contain exactly one <core> root element.',
      loc: ast.loc
    });
  }

  for (const node of ast.children) {
    if (node.type === "Text" && node.value.trim() !== "") {
      errors.push({
        code: "CORE002",
        message: "Non-whitespace content is not allowed outside the <core> root.",
        loc: node.loc
      });
    }
  }

  return {
    valid: errors.length === 0,
    errors
  };
}