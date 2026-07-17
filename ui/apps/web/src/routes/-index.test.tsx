import { RouterProvider } from "@tanstack/react-router";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it } from "vitest";

import { router } from "../router.tsx";

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
}

describe("home page", () => {
  it("shows the starter content", async () => {
    expect.hasAssertions();
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    try {
      await act(async () => {
        root.render(<RouterProvider router={router} />);
      });
      expect(container.querySelector("h1")?.textContent).toBe("Start building.");
    } finally {
      await act(async () => {
        root.unmount();
      });
      container.remove();
    }
  });
});
