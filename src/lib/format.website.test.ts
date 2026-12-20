import { describe, expect, it } from "vitest";

import { fromKtmInput, toKtmInput } from "../api/website";

describe("schedule inputs are Kathmandu time", () => {
  it("round-trips", () => {
    expect(toKtmInput("2026-10-01T04:15:00Z")).toBe("2026-10-01T10:00");
    expect(fromKtmInput("2026-10-01T10:00")).toBe("2026-10-01T10:00:00+05:45");
    expect(Date.parse(fromKtmInput("2026-10-01T10:00")!)).toBe(Date.parse("2026-10-01T04:15:00Z"));
    expect(toKtmInput(null)).toBe("");
    expect(fromKtmInput("")).toBeNull();
  });
});
