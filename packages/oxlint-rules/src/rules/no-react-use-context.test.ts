import { RuleTester } from "eslint";
import { describe, it } from "vitest";

import { oxcEslintParser } from "../testing/oxc-eslint-parser.ts";
import { noReactUseContext } from "./no-react-use-context.ts";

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

ruleTester.run("no-react-use-context", noReactUseContext, {
  valid: [
    'import type { useContext } from "react";\ntype UseContext = typeof useContext;',
    'import { use } from "react";\nconst theme = use(ThemeContext);',
    'import { useContext } from "react";\nconst value = useContext;',
    'import * as React from "react";\nconst value = React.StrictMode;',
  ],
  invalid: [
    {
      code: 'import { useContext } from "react";\nconst theme = useContext(ThemeContext);',
      errors: [{ messageId: "preferUse", line: 2, column: 15 }],
    },
    {
      code: 'import { useContext as useReactContext } from "react";\nconst theme = useReactContext(ThemeContext);',
      errors: [{ messageId: "preferUse", line: 2, column: 15 }],
    },
    {
      code: 'import * as React from "react";\nconst theme = React.useContext(ThemeContext);',
      errors: [{ messageId: "preferUse", line: 2, column: 15 }],
    },
    {
      code: 'import React from "react";\nconst theme = React.useContext(ThemeContext);',
      errors: [{ messageId: "preferUse", line: 2, column: 15 }],
    },
  ],
});
