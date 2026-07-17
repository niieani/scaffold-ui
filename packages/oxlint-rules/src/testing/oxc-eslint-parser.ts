import type { Linter } from "eslint";
import { parseSync, visitorKeys } from "oxc-parser";

interface PositionedNode {
  [key: string]: unknown;
  end: number;
  loc?: SourceLocation;
  start: number;
  type: string;
}

interface SourceLocation {
  end: SourcePosition;
  start: SourcePosition;
}

interface SourcePosition {
  column: number;
  line: number;
}

const isPositionedNode = (value: unknown): value is PositionedNode => {
  return (
    typeof value === "object" &&
    value !== null &&
    "type" in value &&
    typeof value.type === "string" &&
    "start" in value &&
    typeof value.start === "number" &&
    "end" in value &&
    typeof value.end === "number"
  );
};

const getLineStarts = (source: string): number[] => {
  const starts = [0];

  for (let index = 0; index < source.length; index += 1) {
    if (source[index] === "\n") {
      starts.push(index + 1);
    }
  }

  return starts;
};

const getPosition = (offset: number, lineStarts: number[]): SourcePosition => {
  let low = 0;
  let high = lineStarts.length - 1;

  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    const lineStart = lineStarts[middle];

    if (lineStart === undefined || lineStart > offset) {
      high = middle - 1;
    } else {
      low = middle + 1;
    }
  }

  const lineIndex = Math.max(high, 0);
  const lineStart = lineStarts[lineIndex] ?? 0;

  return { column: offset - lineStart, line: lineIndex + 1 };
};

const addLocations = (value: unknown, lineStarts: number[]): void => {
  if (!isPositionedNode(value)) {
    return;
  }

  value.loc = {
    end: getPosition(value.end, lineStarts),
    start: getPosition(value.start, lineStarts),
  };

  for (const key of visitorKeys[value.type] ?? []) {
    const child = value[key];

    if (Array.isArray(child)) {
      for (const item of child) {
        addLocations(item, lineStarts);
      }
    } else {
      addLocations(child, lineStarts);
    }
  }
};

const parseForESLint = (source: string) => {
  const result = parseSync("rule-test.tsx", source, {
    astType: "ts",
    lang: "tsx",
    preserveParens: false,
    range: true,
    sourceType: "module",
  });
  const [error] = result.errors;

  if (error !== undefined) {
    throw new SyntaxError(error.message);
  }

  addLocations(result.program, getLineStarts(source));

  const ast = Object.assign(result.program, {
    comments: [],
    tokens: [],
  });

  return {
    ast,
    visitorKeys,
  };
};

export const oxcEslintParser: Linter.Parser = {
  meta: {
    name: "scaffold-oxc-eslint-parser",
    version: "1",
  },
  parseForESLint,
};
