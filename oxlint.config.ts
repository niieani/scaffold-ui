import eslintPluginBetterTailwindcss from "eslint-plugin-better-tailwindcss";
import { defineConfig, type OxlintConfig } from "oxlint";

import {
  uiOverrideCategoryRules,
  vitestOverrideCategoryRules,
} from "./config/oxlint-override-category-rules.ts";
import { ignorePatterns } from "./config/paths.ts";

const sharedPlugins: OxlintConfig["plugins"] = [
  "eslint",
  "typescript",
  "unicorn",
  "oxc",
  "import",
  "jsdoc",
  "promise",
];

const betterTailwindcssPlugin = {
  name: "better-tailwindcss",
  specifier: "eslint-plugin-better-tailwindcss",
} as const;

const scaffoldOxlintRulesPlugin = {
  name: "scaffold",
  specifier: "./packages/oxlint-rules/src/plugin.config.ts",
} as const;

export default defineConfig({
  options: {
    typeAware: true,
    typeCheck: true,
    reportUnusedDisableDirectives: "error",
  },
  plugins: sharedPlugins,
  categories: {
    correctness: "error",
    suspicious: "error",
    perf: "error",
    style: "error",
    nursery: "error",
    restriction: "error",
  },
  settings: {
    "better-tailwindcss": {
      cwd: "./ui/apps/web",
      entryPoint: "src/index.css",
    },
    vitest: {
      typecheck: true,
    },
  },
  ignorePatterns,
  rules: {
    "sort-imports": "off",
    "no-magic-numbers": "off", // good rule, but too many false positives for obvious arbitrary numbers like a port number
    "unicorn/no-array-method-this-argument": "off", // false positives
    "typescript/consistent-type-assertions": [
      "error",
      {
        assertionStyle: "never",
        arrayLiteralTypeAssertions: "never",
        objectLiteralTypeAssertions: "allow-as-parameter",
      },
    ],
    "id-length": ["error", { exceptionPatterns: ["^_.*"], exceptions: ["a", "b", "x", "y", "z"] }],
    "unicorn/catch-error-name": "off",
    "max-statements": ["error", { max: 15 }],
    "import/no-unassigned-import": ["error", { allow: ["**/*.css"] }],
    "max-nested-callbacks": "error",
    "unicorn/new-for-builtins": "error",
    "no-array-constructor": "error",
    "typescript/no-confusing-void-expression": "error",
    "typescript/no-deprecated": "error",
    "eslint/no-else-return": "error",
    "unicorn/no-immediate-mutation": "error",
    "unicorn/no-instanceof-array": "error",
    "unicorn/no-lonely-if": "error",
    "typescript/no-misused-promises": "error",
    "unicorn/no-negation-in-equality-check": "error",
    "unicorn/no-new-buffer": "error",
    "no-new-wrappers": "error",
    "unicorn/no-object-as-default-parameter": "error",
    "no-object-constructor": "error",
    "no-promise-executor-return": ["error", { allowVoid: true }],
    "no-self-compare": "error",
    "unicorn/no-static-only-class": "error",
    "typescript/only-throw-error": "error",
    "typescript/no-unsafe-argument": "error",
    "typescript/no-unsafe-assignment": "error",
    "typescript/no-unsafe-call": "error",
    "typescript/no-unsafe-function-type": "error",
    "typescript/no-unsafe-member-access": "error",
    "typescript/no-unsafe-return": "error",
    "unicorn/no-useless-promise-resolve-reject": "error",
    "unicorn/prefer-array-flat": "error",
    "unicorn/prefer-array-some": "error",
    // maybe: unicorn/prefer-at
    "unicorn/prefer-blob-reading-methods": "error",
    "unicorn/prefer-code-point": "error",
    "unicorn/prefer-date-now": "error",
    "unicorn/prefer-dom-node-append": "error",
    "unicorn/prefer-dom-node-remove": "error",
    "unicorn/prefer-dom-node-dataset": "error",
    "unicorn/prefer-event-target": "error",
    "unicorn/prefer-import-meta-properties": "error",
    "typescript/prefer-includes": "error",
    "unicorn/prefer-math-min-max": "error",
    // maybe: unicorn/prefer-math-trunc
    // maybe: "unicorn/prefer-native-coercion-functions": "error",
    "typescript/prefer-nullish-coalescing": "error",
    "typescript/prefer-promise-reject-errors": "error",
    // maybe: typescript/prefer-readonly-parameter-types - might be too strict for some codebases
    // maybe: unicorn/prefer-regexp-test
    "unicorn/prefer-string-replace-all": "error",
    "unicorn/prefer-top-level-await": "error",
    "typescript/prefer-ts-expect-error": "error",
    "unicorn/prefer-type-error": "error",
    radix: "error",
    "typescript/related-getter-setter-pairs": "error", // check if behaves correctly, docs are confusing
    // maybe: typescript/require-await - but this might be on purpose sometimes
    "unicorn/require-number-to-fixed-digits-argument": "error",
    "typescript/restrict-plus-operands": [
      "error",
      {
        allowNullish: false,
        allowNumberAndString: false,
        allowRegExp: false,
      },
    ],
    "typescript/return-await": ["error", "in-try-catch"],

    // good
    "typescript/adjacent-overload-signatures": "error",
    "typescript/class-literal-property-style": "error",
    "unicorn/consistent-date-clone": "error",
    "unicorn/consistent-existence-index-check": "error",
    "import/no-nodejs-modules": "off", // enable only in web
    "typescript/strict-boolean-expressions": "error",
    "typescript/strict-void-return": "error",
    "typescript/switch-exhaustiveness-check": [
      "error",
      {
        defaultCaseCommentPattern: "@skip-exhaustive-check",
      },
    ],
    "symbol-description": "error",
    "import/export": "error",
    "getter-return": "error",
    "import/named": "error",
    "promise/no-return-in-finally": "error",
    // maybe: typescript/no-unnecessary-condition
    "no-useless-assignment": "error",
    "unicorn/no-useless-iterator-to-array": "error",
    "typescript/prefer-optional-chain": "error",
    "oxc/no-barrel-file": ["error", { threshold: 40 }], // lower threshold than default 100

    "typescript/ban-ts-comment": [
      "error",
      {
        "ts-expect-error": "allow-with-description",
        "ts-ignore": true,
        "ts-check": false,
        "ts-nocheck": true,
      },
    ],
    "oxc/no-const-enum": "error",
    "typescript/no-empty-object-type": [
      "error",
      {
        allowInterfaces: "with-single-extends",
      },
    ],

    "import/extensions": [
      "error",
      "always", // by default, require extensions for all imports
      {
        // js: "never", // override the global value and disallow extensions on imports for specific file types
        // jsx: "never", // override the global value and disallow extensions on imports for specific file types
        // ts: "never", // override the global value and disallow extensions on imports for specific file types
        // tsx: "never", // override the global value and disallow extensions on imports for specific file types
        checkTypeImports: true,
        ignorePackages: true,
        pathGroupOverrides: [
          {
            pattern: "#/{*,*/**}",
            action: "ignore",
          },
        ],
      },
    ],

    // style only, but keeping as error for now:
    "typescript/consistent-generic-constructors": "error",
    // "no-useless-return": "error" - can make code more confusing (if it's bound to be expanded); not a good rule

    // style only rules good for autoformatting afterwards - good for auto reformatting, but not wasting LLMs tokens as "errors":
    "typescript/array-type": "off",
    "arrow-body-style": "off",
    "typescript/consistent-indexed-object-style": "off",
    "unicorn/require-module-specifiers": "off",
    // "unicorn/prefer-string-slice": "off", (pedantic only so no need to remove)

    // style only, but no autofix yet:
    "func-style": "off",

    // harmful rules for LLMs:
    "promise/avoid-new": "off",
    "capitalized-comments": "off",
    "sort-keys": "off",
    "no-ternary": "off",
    "no-nested-ternary": "off",
    "unicorn/no-nested-ternary": "off", // conflicts with oxfmt
    curly: "off",
    "new-cap": "off",
    "unicorn/no-null": "off", // rule is good, but help says "Delete this code", which can be confusing to the LLM.
    "no-use-before-define": "off",
    "unicorn/no-array-reduce": "off",
    "no-bitwise": "off",
    "unicorn/no-length-as-slice-end": "off",
    "no-plusplus": "off",

    // harmful in general:
    "import/no-relative-parent-imports": "off", // intra-package `../` imports are fine here
    "import/exports-last": "off",
    "import/prefer-default-export": "off",
    "import/no-named-export": "off",
    "import/consistent-type-specifier-style": "off", // conflicts with rule that enforces merged imports
    "import/group-exports": "off",
    "import/no-namespace": "off",
    "no-undef": "off", // TS better for this
    "oxc/no-rest-spread-properties": "off",
    "oxc/no-optional-chaining": "off",
    "no-undefined": "off", // undefined should be preferred to null
    "default-case": "off", // we already have a typed version of this
    "oxc/no-async-await": "off",
    "no-void": "off",

    // not useful with correct external config:
    "import/unambiguous": "off",
    "typescript/explicit-function-return-type": "off", // good, but trade off is more tokens - explicit-module-boundary-types is gentler
  },
  overrides: [
    // tests:
    {
      files: ["**/*.test.{ts,tsx}"],
      plugins: [...sharedPlugins, "vitest"],
      rules: {
        ...vitestOverrideCategoryRules,
        "vitest/no-importing-vitest-globals": "off", // we want the opposite - enforcing test globals
        // "vitest/require-test-timeout": "off", // good, but without guidelines to agents it's maybe a bit useless?
        "jest/require-hook": "off",
        "vitest/require-hook": "off", // RuleTester-style tests call run() at module top-level, not in hooks
        "vitest/no-hooks": "off",
        "vitest/prefer-expect-assertions": "off",
        "vitest/prefer-strict-boolean-matchers": "off",
        "vitest/require-test-timeout": "off",
        "eslint/no-await-in-loop": "off",
        "oxc/no-map-spread": "off",
        "typescript/return-await": "off",
        "typescript/strict-void-return": "off",
        "unicorn/import-style": "off",
        "typescript/no-non-null-assertion": "off",
      },
    },
    // ui:
    {
      files: ["ui/{apps,packages}/*/src/**/*"],
      plugins: [...sharedPlugins, "react", "react-perf", "jsx-a11y"],
      jsPlugins: [betterTailwindcssPlugin, scaffoldOxlintRulesPlugin],
      rules: {
        ...uiOverrideCategoryRules,
        ...eslintPluginBetterTailwindcss.configs["recommended-error"].rules,
        "better-tailwindcss/enforce-consistent-line-wrapping": "off", // conflicts with oxfmt
        "better-tailwindcss/no-unknown-classes": ["error", { ignore: ["^nodrag$", "^nopan$"] }],
        "import/no-nodejs-modules": "error",
        "react/jsx-no-target-blank": "error",
        "react/jsx-no-useless-fragment": "error",
        "react/react-in-jsx-scope": "off", // not necessary on React 17+
        "react/forbid-component-props": "off", // doesn't make sense with tailwind to disable className/style
        "react/jsx-filename-extension": "off", // TSX is the project JSX source format
        "react/jsx-max-depth": ["error", { max: 4 }],
        "react/jsx-no-literals": "off", // application copy does not require expression wrappers
        "react/jsx-no-constructed-context-values": "off", // React Compiler owns memoization strategy
        "react/jsx-props-no-spreading": "off", // primitives and wrappers need passthrough props
        "react-perf/jsx-no-new-function-as-prop": "off", // harmful with react compiler enabled
        "react-perf/jsx-no-new-object-as-prop": "off", // harmful with react compiler enabled
        "react-perf/jsx-no-new-array-as-prop": "off", // harmful with react compiler enabled
        "typescript/only-throw-error": [
          "error",
          { allow: [{ from: "lib", name: ["Promise", "PromiseLike"] }] },
        ],
        "react/no-unescaped-entities": "error",
        "react/exhaustive-deps": "error",
        "react/rules-of-hooks": "error",
        "react/only-export-components": [
          "error",
          { allowConstantExport: true /* works with vite */ },
        ],
        "scaffold/no-application-use-effect": "error",
        "scaffold/no-manual-react-memoization": "error",
        "react/react-compiler": "error",
        "scaffold/no-react-forward-ref": "error",
        "scaffold/no-react-use-context": "error",

        // arguably harmful for llms, sometimes it's good to colocate multiple components in one file; better to guard by file length
        "react/no-multi-comp": "off",
      },
    },
    // Node-based package tooling:
    {
      files: ["packages/**/*"],
      plugins: [...sharedPlugins, "node"],
    },
    {
      files: ["**/*config.{ts,js,mts,cts,cjs,mjs"],
      rules: {
        // allow *config files to read process.env:
        "node/no-process-env": "off",
      },
    },
    // Imperative Git orchestration: sequential IO and CLI output are intentional.
    {
      files: ["scripts/**/*.ts"],
      rules: {
        "eslint/init-declarations": "off",
        "eslint/max-statements": "off",
        "eslint/no-await-in-loop": "off",
        "eslint/no-console": "off",
        "eslint/prefer-named-capture-group": "off",
        "typescript/no-confusing-void-expression": "off",
        "typescript/no-misused-spread": "off",
        "typescript/prefer-regexp-exec": "off",
        "typescript/promise-function-async": "off",
        "typescript/strict-boolean-expressions": "off",
        "unicorn/import-style": "off",
      },
    },
    {
      files: ["**/*.config.{ts,js,mts,cts,cjs,mjs}"],
      rules: {
        "import/no-default-export": "off",
        "import/no-relative-parent-imports": "off",
      },
    },
  ],
});
