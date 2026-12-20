/** Money arrives in paisa. Display as "Rs 12,500". */
const nf = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

export function rs(paisa: number | null | undefined): string {
  if (paisa === null || paisa === undefined) return "–";
  const neg = paisa < 0;
  const r = Math.abs(paisa) / 100;
  const body = Number.isInteger(r)
    ? nf.format(r)
    : r.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${neg ? "−" : ""}Rs ${body}`;
}

/** Compact for chart axes: Rs 12.5k, Rs 1.2L (lakh). */
export function rsShort(paisa: number): string {
  const r = paisa / 100;
  const trim = (n: number) => (n >= 100 ? String(Math.round(n)) : String(Number(n.toFixed(1))));
  if (r >= 100000) return `Rs ${trim(r / 100000)}L`;
  if (r >= 1000) return `Rs ${trim(r / 1000)}k`;
  return `Rs ${Math.round(r)}`;
}

/** Rupee input string -> paisa (null if blank/invalid). */
export function toPaisa(input: string): number | null {
  const clean = input.replace(/[,\s]/g, "").replace(/^Rs\.?/i, "");
  if (!clean) return null;
  const n = Number(clean);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100);
}
export const toRupeeInput = (paisa: number | null | undefined) =>
  paisa === null || paisa === undefined ? "" : String(paisa / 100);

const KTM = "Asia/Kathmandu";
const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: KTM });
const timeFmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: KTM });

/** "9 Dec 2026 · 2083-08-23 BS" (Kathmandu time) */
export function dateAdBs(iso: string | null | undefined, bs?: string | null): string {
  if (!iso) return "–";
  const d = dateFmt.format(new Date(iso));
  return bs ? `${d} · ${bs} BS` : d;
}
export const time = (iso: string) => timeFmt.format(new Date(iso));
export const dateOnly = (iso: string) => dateFmt.format(new Date(iso));

export function ago(iso: string): string {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return dateOnly(iso);
}

export function pct(n: number | null | undefined): string {
  if (n === null || n === undefined) return "–";
  return `${n > 0 ? "+" : ""}${n.toFixed(Math.abs(n) < 10 ? 1 : 0)}%`;
}

/** Today's date in Kathmandu as YYYY-MM-DD */
export function ktmToday(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: KTM }).format(d);
}

export const sizeLabel = (system: string, label: string) => `${system.replace("_", "-")} ${label}`;
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
