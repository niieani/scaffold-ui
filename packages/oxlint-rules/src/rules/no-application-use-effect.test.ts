import { RuleTester } from "eslint";
import { describe, it } from "vitest";

import { oxcEslintParser } from "../testing/oxc-eslint-parser.ts";
import { noApplicationUseEffect } from "./no-application-use-effect.ts";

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

ruleTester.run("no-application-use-effect", noApplicationUseEffect, {
  valid: [
    'import type { useEffect } from "react";\ntype Effect = typeof useEffect;',
    'import { useState } from "react";\nconst value = useState;',
    'import { useEffect } from "react";\nconst value = useEffect;',
    'import * as React from "react";\nconst value = React.StrictMode;',
  ],
  invalid: [
    {
      code: 'import { useEffect } from "react";\nuseEffect(() => undefined, []);',
      errors: [{ messageId: "avoidUseEffect", line: 2, column: 1 }],
    },
    {
      code: 'import { useEffect as useReactEffect } from "react";\nuseReactEffect(() => undefined, []);',
      errors: [{ messageId: "avoidUseEffect", line: 2, column: 1 }],
    },
    {
      code: 'import * as React from "react";\nReact.useEffect(() => undefined, []);',
      errors: [{ messageId: "avoidUseEffect", line: 2, column: 1 }],
    },
    {
      code: 'import React from "react";\nReact.useEffect(() => undefined, []);',
      errors: [{ messageId: "avoidUseEffect", line: 2, column: 1 }],
    },
    {
      code: 'import { useEffect } from "react";\nuseEffect(() => undefined, []);',
      options: [{ message: "Custom useEffect guidance." }],
      errors: [{ message: "Custom useEffect guidance.", line: 2, column: 1 }],
    },
  ],
});
