import type { Rule } from "eslint";

import { hasTypeImportKind } from "./ast.ts";

/**
 * Default guidance shown when application code calls React useEffect.
 */
const defaultUseEffectMessage =
  "Avoid useEffect. Application logic belongs in state machines and UI components should stay purely UI. Prefer @xstate/react useActor, useMachine, useActorRef, or useSelector for state-machine integration, and TanStack Query for data-layer effects. useEffect is only acceptable for UI-specific imperative DOM work, such as video.play(), observing DOM changes or size, or UI event listeners. Prefer HTML browser features where possible, such as <input autoFocus />, and prefer callback refs when work is tied to a node being attached, such as node.focus(). For acceptable cases, suppress this rule and describe why useEffect is necessary.";

/**
 * Rule options for no-application-use-effect.
 */
interface NoApplicationUseEffectOptions {
  readonly message?: string;
}

/**
 * Returns true for a plain object suitable for rule options.
 */
const isRuleOptions = (value: unknown): value is NoApplicationUseEffectOptions => {
  return typeof value === "object" && value !== null;
};

/**
 * Reads the configured message override, if present.
 */
const readMessage = (options: readonly unknown[]): string => {
  const [option] = options;

  if (isRuleOptions(option) && typeof option.message === "string") {
    return option.message;
  }

  return defaultUseEffectMessage;
};

/**
 * Reports useEffect call sites so application logic stays outside UI components.
 */
export const noApplicationUseEffect: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    docs: {
      description: "Disallow application useEffect calls in UI components.",
    },
    messages: {
      avoidUseEffect: "{{ message }}",
    },
    schema: [
      {
        type: "object",
        additionalProperties: false,
        properties: {
          message: {
            type: "string",
          },
        },
      },
    ],
  },
  create(context) {
    const message = readMessage(context.options);
    const reactNamespaceIdentifiers = new Set<string>();
    const useEffectIdentifiers = new Set<string>();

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
            specifier.imported.name === "useEffect"
          ) {
            useEffectIdentifiers.add(specifier.local.name);
          }
        }
      },
      CallExpression(node) {
        if (node.callee.type === "Identifier" && useEffectIdentifiers.has(node.callee.name)) {
          context.report({
            node: node.callee,
            messageId: "avoidUseEffect",
            data: { message },
          });
          return;
        }

        if (
          node.callee.type === "MemberExpression" &&
          node.callee.object.type === "Identifier" &&
          reactNamespaceIdentifiers.has(node.callee.object.name) &&
          node.callee.property.type === "Identifier" &&
          node.callee.property.name === "useEffect"
        ) {
          context.report({
            node: node.callee,
            messageId: "avoidUseEffect",
            data: { message },
          });
        }
      },
    };
  },
};
