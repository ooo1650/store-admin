/** Snapping while dragging on the poster canvas: pull an edge or centre onto the nearest guide line. Pure maths. */

export type Rect = { x: number; y: number; width: number; height: number };
export type Guide = { vertical: boolean; at: number };

/** Left, centre and right (or top, middle, bottom) of a rectangle. */
const xs = (r: Rect) => [r.x, r.x + r.width / 2, r.x + r.width];
const ys = (r: Rect) => [r.y, r.y + r.height / 2, r.y + r.height];

function nearest(edges: number[], lines: number[], tolerance: number) {
  let hit: { diff: number; at: number } | null = null;
  for (const e of edges)
    for (const l of lines) {
      const diff = l - e;
      if (Math.abs(diff) <= tolerance && (!hit || Math.abs(diff) < Math.abs(hit.diff))) hit = { diff, at: l };
    }
  return hit;
}

/**
 * How far to move `moving` so it lines up with the canvas edges/centre or another layer, within `tolerance`
 * (canvas units). Returns the offset and the guide lines to draw.
 */
export function snap(moving: Rect, others: Rect[], canvas: { width: number; height: number }, tolerance: number) {
  const vLines = [0, canvas.width / 2, canvas.width, ...others.flatMap(xs)];
  const hLines = [0, canvas.height / 2, canvas.height, ...others.flatMap(ys)];
  const vx = nearest(xs(moving), vLines, tolerance);
  const hy = nearest(ys(moving), hLines, tolerance);
  const guides: Guide[] = [];
  if (vx) guides.push({ vertical: true, at: vx.at });
  if (hy) guides.push({ vertical: false, at: hy.at });
  return { dx: vx?.diff ?? 0, dy: hy?.diff ?? 0, guides };
}
