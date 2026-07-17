import { noApplicationUseEffect } from "./rules/no-application-use-effect.ts";
import { noManualReactMemoization } from "./rules/no-manual-react-memoization.ts";
import { noReactForwardRef } from "./rules/no-react-forward-ref.ts";
import { noReactUseContext } from "./rules/no-react-use-context.ts";

export const oxlintRulesPlugin = {
  rules: {
    "no-application-use-effect": noApplicationUseEffect,
    "no-manual-react-memoization": noManualReactMemoization,
    "no-react-forward-ref": noReactForwardRef,
    "no-react-use-context": noReactUseContext,
  },
};
