import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { describe, it } from "node:test";

const load = createRequire(import.meta.url);
const { cn } = load("./utils.ts") as typeof import("./utils");

describe("website typography", () => {
  it("keeps the type style and foreground color in either order", () => {
    assert.equal(cn("text-section-title", "text-fg"), "text-section-title text-fg");
    assert.equal(cn("text-fg-muted", "text-card-title"), "text-fg-muted text-card-title");
    assert.equal(cn("text-kicker", "text-gold"), "text-kicker text-gold");
  });

  it("overrides sizes and colors independently at each breakpoint", () => {
    assert.equal(
      cn("text-sm text-fg-muted desk:text-title", "text-body text-fg desk:text-display"),
      "text-body text-fg desk:text-display",
    );
    assert.equal(cn("text-title text-fg", "text-xl"), "text-fg text-xl");
  });
});
