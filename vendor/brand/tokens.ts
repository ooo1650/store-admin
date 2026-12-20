/** JS mirror of tokens.css for places that need raw values (charts, canvas, meta theme-color). */
export const color = {
  ink: "#0E0E10",
  paper: "#F6F5F2",
  stone: "#E7E4DF",
  line: "#DCD8D1",
  accentDefault: "#FF5A1F",
  success: "#1F9D55",
  warning: "#C98A00",
  danger: "#D92D20",
} as const;

/** Apply the shop's accent colour from Settings. Rejects anything that is not #RRGGBB. */
export function applyAccent(hex: string, root: HTMLElement = document.documentElement): void {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return;
  root.style.setProperty("--ps-accent", hex);
}

export type StockLevel = "in_stock" | "low" | "sold_out";
