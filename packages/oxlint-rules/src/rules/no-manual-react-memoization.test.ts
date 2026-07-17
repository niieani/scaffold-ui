import { RuleTester } from "eslint";
import { describe, it } from "vitest";

import { oxcEslintParser } from "../testing/oxc-eslint-parser.ts";
import { noManualReactMemoization } from "./no-manual-react-memoization.ts";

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

ruleTester.run("no-manual-react-memoization", noManualReactMemoization, {
  valid: [
    'import type { ComponentProps, ReactElement } from "react";\ntype Props = ComponentProps<"button">;\nconst value: ReactElement | undefined = undefined;',
    'import { useState } from "react";\nconst value = useState;',
    'import * as React from "react";\nconst value = React.StrictMode;',
    'import React from "react";\nconst value = React.StrictMode;',
    'import { useMemo } from "react";\nconst value = useMemo;',
  ],
  invalid: [
    {
      code: 'import { useMemo } from "react";\nconst value = useMemo(() => 1, []);',
      errors: [{ messageId: "automaticMemoization", line: 2, column: 15 }],
    },
    {
      code: 'import { useCallback as cacheCallback } from "react";\nconst value = cacheCallback(() => undefined, []);',
      errors: [{ messageId: "automaticMemoizationUseCallback", line: 2, column: 15 }],
    },
    {
      code: 'import { memo } from "react";\nconst value = memo(() => null);',
      errors: [{ messageId: "automaticMemoization", line: 2, column: 15 }],
    },
    {
      code: 'import * as React from "react";\nconst value = React.memo(() => null);',
      errors: [{ messageId: "automaticMemoization", line: 2, column: 15 }],
    },
    {
      code: 'import React from "react";\nconst value = React.useMemo(() => 1, []);',
      errors: [{ messageId: "automaticMemoization", line: 2, column: 15 }],
    },
    {
      code: 'import React from "react";\nconst value = React.useCallback(() => undefined, []);',
      errors: [{ messageId: "automaticMemoizationUseCallback", line: 2, column: 15 }],
    },
  ],
});
