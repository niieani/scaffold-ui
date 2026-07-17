/**
 * Checks parser-specific type-only imports without requiring parser-specific AST types.
 */
export const hasTypeImportKind = (node: object): boolean => {
  return "importKind" in node && node.importKind === "type";
};
