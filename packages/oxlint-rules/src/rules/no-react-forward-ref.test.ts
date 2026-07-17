import { RuleTester } from "eslint";
import { describe, it } from "vitest";

import { oxcEslintParser } from "../testing/oxc-eslint-parser.ts";
import { noReactForwardRef } from "./no-react-forward-ref.ts";

RuleTester.describe = describe;
RuleTester.it = it;

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: "latest",
    parser: oxcEslintParser,
    sourceType: "module",
    parserOptions: {
      ecmaFeatures: {
        jsx: true,
      },
    },
  },
});

ruleTester.run("no-react-forward-ref", noReactForwardRef, {
  valid: [
    'import type { ComponentProps } from "react";\ntype Props = ComponentProps<"button">;',
    'import { useRef } from "react";\nconst value = useRef;',
    'import * as React from "react";\nconst value = React.StrictMode;',
    'import React from "react";\nconst value = React.StrictMode;',
  ],
  invalid: [
    {
      code: 'import { forwardRef } from "react";\nconst Input = forwardRef(function Input(props, ref) {\n  return <input ref={ref} />;\n});',
      errors: [{ messageId: "avoidForwardRef", line: 2, column: 15 }],
    },
    {
      code: 'import { forwardRef as forwardReactRef } from "react";\nconst Input = forwardReactRef(function Input(props, ref) {\n  return <input ref={ref} />;\n});',
      errors: [{ messageId: "avoidForwardRef", line: 2, column: 15 }],
    },
    {
      code: 'import * as React from "react";\nconst Input = React.forwardRef(function Input(props, ref) {\n  return <input ref={ref} />;\n});',
      errors: [{ messageId: "avoidForwardRef", line: 2, column: 15 }],
    },
    {
      code: 'import React from "react";\nconst Input = React.forwardRef(function Input(props, ref) {\n  return <input ref={ref} />;\n});',
      errors: [{ messageId: "avoidForwardRef", line: 2, column: 15 }],
    },
  ],
});
