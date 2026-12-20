/** Touch gesture maths shared by the website and Studio (docs/BRAND.md, Motion). Pure functions: no DOM. */

/** Rubber band: how far something moves when dragged `drag` px past its edge. Starts near 1:1 and stiffens,
 *  never passing `size` (the iOS curve: offset = (1 - 1 / (drag * c / size + 1)) * size). Sign is kept. */
export function rubber(drag: number, size: number, c = 0.55): number {
  if (!drag || size <= 0) return 0;
  const d = Math.abs(drag);
  return Math.sign(drag) * (1 - 1 / ((d * c) / size + 1)) * size;
}

/** A swipe counts past this share of the panel or row… */
export const DISMISS_SHARE = 0.25;
/** …or when released faster than this (px per ms) in the same direction. */
export const FLING_SPEED = 0.4;
/** Movement before we decide whether a touch is a horizontal or vertical gesture. */
export const SLOP = 8;

/** Should a drag of `distance` px (positive = the dismiss direction) released at `velocity` px/ms finish? */
export function shouldFinish(distance: number, size: number, velocity: number, share = DISMISS_SHARE): boolean {
  if (velocity <= -FLING_SPEED) return false; // flicked back the other way
  return distance > size * share || (distance > SLOP && velocity >= FLING_SPEED);
}

/** "x" or "y" once the finger has moved past SLOP, null before then. */
export function axisOf(dx: number, dy: number): "x" | "y" | null {
  if (Math.abs(dx) < SLOP && Math.abs(dy) < SLOP) return null;
  return Math.abs(dx) > Math.abs(dy) ? "x" : "y";
}

/** Release velocity from the last ~80 ms of samples, so a finger that stopped before lifting reads as 0. */
export class Velocity {
  private pts: { t: number; v: number }[] = [];
  add(v: number, t = performance.now()) {
    this.pts.push({ t, v });
    while (this.pts.length > 2 && t - this.pts[0].t > 80) this.pts.shift();
  }
  /** px per ms (sign follows the axis) */
  get(now = performance.now()): number {
    const p = this.pts;
    if (p.length < 2 || now - p[p.length - 1].t > 80) return 0;
    const dt = p[p.length - 1].t - p[0].t;
    return dt > 0 ? (p[p.length - 1].v - p[0].v) / dt : 0;
  }
  reset() {
    this.pts = [];
  }
}

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
