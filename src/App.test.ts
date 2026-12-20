import { describe, expect, it } from "vitest";
import { color } from "@premium-shoe/brand";

describe("brand tokens", () => {
  it("uses the electric orange default accent, never a default blue", () => {
    expect(color.accentDefault).toBe("#FF5A1F");
  });
});
