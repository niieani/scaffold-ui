import type { Rule } from "eslint";

import { hasTypeImportKind } from "./ast.ts";

/**
 * React API that is no longer necessary in React 19.
 */
const restrictedForwardRefImport = "forwardRef";

/**
 * Guidance shown when code calls React forwardRef.
 */
const reportMessage =
  "Do not use forwardRef. In React 19, forwardRef is no longer necessary and will be deprecated; pass ref as a regular prop instead.";

/**
 * Reports React forwardRef call sites so components can receive ref as a plain prop.
 */
export const noReactForwardRef: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    docs: {
      description: "Disallow React forwardRef.",
    },
    messages: {
      avoidForwardRef: reportMessage,
    },
    schema: [],
  },
  create(context) {
    const reactNamespaceIdentifiers = new Set<string>();
    const forwardRefIdentifiers = new Set<string>();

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
            specifier.imported.name === restrictedForwardRefImport
          ) {
            forwardRefIdentifiers.add(specifier.local.name);
          }
        }
      },
      CallExpression(node) {
        if (node.callee.type === "Identifier" && forwardRefIdentifiers.has(node.callee.name)) {
          context.report({
            node: node.callee,
            messageId: "avoidForwardRef",
          });
          return;
        }

        if (
          node.callee.type === "MemberExpression" &&
          node.callee.object.type === "Identifier" &&
          reactNamespaceIdentifiers.has(node.callee.object.name) &&
          node.callee.property.type === "Identifier" &&
          node.callee.property.name === restrictedForwardRefImport
        ) {
          context.report({
            node: node.callee,
            messageId: "avoidForwardRef",
          });
        }
      },
    };
  },
};
