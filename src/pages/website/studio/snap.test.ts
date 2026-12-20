import { describe, expect, it } from "vitest";
import { snap } from "./snap";

const canvas = { width: 1000, height: 500 };

describe("snap", () => {
  it("pulls a layer's left edge onto the canvas edge when close", () => {
    const r = snap({ x: 4, y: 200, width: 100, height: 50 }, [], canvas, 8);
    expect(r.dx).toBe(-4);
    expect(r.guides).toContainEqual({ vertical: true, at: 0 });
  });

  it("centres a layer on the canvas middle", () => {
    const r = snap({ x: 446, y: 300, width: 100, height: 40 }, [], canvas, 8);
    expect(r.dx).toBe(4); // centre 496 → 500
  });

  it("lines up with another layer and picks the closest line", () => {
    const other = { x: 300, y: 100, width: 200, height: 80 };
    const r = snap({ x: 600, y: 103, width: 50, height: 20 }, [other], canvas, 8);
    expect(r.dy).toBe(-3);
    expect(r.guides).toContainEqual({ vertical: false, at: 100 });
  });

  it("does nothing when nothing is within tolerance", () => {
    expect(snap({ x: 120, y: 120, width: 30, height: 30 }, [], canvas, 8)).toEqual({ dx: 0, dy: 0, guides: [] });
  });
});
