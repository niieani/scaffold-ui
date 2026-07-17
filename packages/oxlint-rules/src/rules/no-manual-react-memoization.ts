import type { Rule } from "eslint";

import { hasTypeImportKind } from "./ast.ts";

/**
 * React memoization APIs covered by React Compiler by default.
 */
const restrictedReactMemoizationImports = new Set(["memo", "useCallback", "useMemo"]);

/**
 * Default guidance for manual memoization APIs other than useCallback.
 */
const reportMessage =
  "React Compiler memoizes automatically. Memoize manually only if you need a very specific custom memoization rule (use a suppression if needed).";

/**
 * Guidance for useCallback, including the callback-ref exception.
 */
const reportUseCallbackMessage =
  "React Compiler memoizes automatically. Avoid useCallback unless you need a very specific custom memoization rule. useCallback may be acceptable for UI-specific callback ref scenarios where work is tied to a node being attached, such as node.focus(); use a suppression and describe why it is necessary.";

/**
 * Reports React memoization APIs that should be delegated to React Compiler by default.
 */
export const noManualReactMemoization: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    docs: {
      description: "Disallow manual React memoization APIs covered by React Compiler.",
    },
    messages: {
      automaticMemoization: reportMessage,
      automaticMemoizationUseCallback: reportUseCallbackMessage,
    },
    schema: [],
  },
  create(context) {
    const reactNamespaceIdentifiers = new Set<string>();
    const reactMemoizationIdentifiers = new Map<string, string>();

    return {
      ImportDeclaration(node) {
        if (node.source.value !== "react") {
          return;
        }

        for (const specifier of node.specifiers) {
          if (
            specifier.type === "ImportNamespaceSpecifier" ||
            specifier.type === "ImportDefaultSpecifier"
          ) {
            reactNamespaceIdentifiers.add(specifier.local.name);
          } else if (
            !hasTypeImportKind(node) &&
            !hasTypeImportKind(specifier) &&
            specifier.imported.type === "Identifier" &&
            restrictedReactMemoizationImports.has(specifier.imported.name)
          ) {
            reactMemoizationIdentifiers.set(specifier.local.name, specifier.imported.name);
          }
        }
      },
      CallExpression(node) {
        if (
          node.callee.type === "Identifier" &&
          reactMemoizationIdentifiers.has(node.callee.name)
        ) {
          const importName = reactMemoizationIdentifiers.get(node.callee.name);

          context.report({
            node: node.callee,
            messageId:
              importName === "useCallback"
                ? "automaticMemoizationUseCallback"
                : "automaticMemoization",
          });
          return;
        }

        if (
          node.callee.type === "MemberExpression" &&
          node.callee.object.type === "Identifier" &&
          reactNamespaceIdentifiers.has(node.callee.object.name) &&
          node.callee.property.type === "Identifier" &&
          restrictedReactMemoizationImports.has(node.callee.property.name)
        ) {
          context.report({
            node: node.callee,
            messageId:
              node.callee.property.name === "useCallback"
                ? "automaticMemoizationUseCallback"
                : "automaticMemoization",
          });
        }
      },
    };
  },
};
