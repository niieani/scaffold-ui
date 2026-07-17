import type { Rule } from "eslint";

import { hasTypeImportKind } from "./ast.ts";

/**
 * React context hook superseded by the more flexible use API.
 */
const restrictedUseContextImport = "useContext";

/**
 * Guidance shown when code calls React useContext.
 */
const reportMessage =
  "Use use(context) instead of useContext(context). Unlike React Hooks, use can be called within loops and conditional statements like if. use is preferred over useContext because it is more flexible.";

/**
 * Reports React useContext call sites so context reads use React's flexible use API.
 */
export const noReactUseContext: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    docs: {
      description: "Disallow React useContext in favor of use.",
    },
    messages: {
      preferUse: reportMessage,
    },
    schema: [],
  },
  create(context) {
    const reactNamespaceIdentifiers = new Set<string>();
    const useContextIdentifiers = new Set<string>();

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
            specifier.imported.name === restrictedUseContextImport
          ) {
            useContextIdentifiers.add(specifier.local.name);
          }
        }
      },
      CallExpression(node) {
        if (node.callee.type === "Identifier" && useContextIdentifiers.has(node.callee.name)) {
          context.report({
            node: node.callee,
            messageId: "preferUse",
          });
          return;
        }

        if (
          node.callee.type === "MemberExpression" &&
          node.callee.object.type === "Identifier" &&
          reactNamespaceIdentifiers.has(node.callee.object.name) &&
          node.callee.property.type === "Identifier" &&
          node.callee.property.name === restrictedUseContextImport
        ) {
          context.report({
            node: node.callee,
            messageId: "preferUse",
          });
        }
      },
    };
  },
};
