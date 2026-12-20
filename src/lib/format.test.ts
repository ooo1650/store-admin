import { describe, expect, it } from "vitest";
import { pct, rs, rsShort, toPaisa, toRupeeInput } from "./format";

describe("money is paisa in, rupees out", () => {
  it("formats paisa as Nepali-grouped rupees", () => {
    expect(rs(1_850_000)).toBe("Rs 18,500");
    expect(rs(123_456_789)).toBe("Rs 12,34,567.89");
    expect(rs(0)).toBe("Rs 0");
    expect(rs(-50_000)).toBe("−Rs 500");
    expect(rs(null)).toBe("–");
  });
  it("parses rupee input to integer paisa without float drift", () => {
    expect(toPaisa("18,500")).toBe(1_850_000);
    expect(toPaisa("Rs 199.99")).toBe(19_999);
    expect(toPaisa("0.1")).toBe(10);
    expect(toPaisa("")).toBeNull();
    expect(toPaisa("-5")).toBeNull();
    expect(toPaisa("abc")).toBeNull();
  });
  it("round-trips paisa through the input", () => {
    for (const p of [0, 1, 99, 1_850_000, 19_999]) expect(toPaisa(toRupeeInput(p))).toBe(p);
  });
  it("short axis labels", () => {
    expect(rsShort(1_250_000)).toBe("Rs 12.5k");
    expect(rsShort(15_000_000)).toBe("Rs 1.5L");
  });
  it("percent change", () => {
    expect(pct(12.345)).toBe("+12%");
    expect(pct(-4.25)).toBe("−4.3%".replace("−", "-"));
    expect(pct(null)).toBe("–");
  });
});
