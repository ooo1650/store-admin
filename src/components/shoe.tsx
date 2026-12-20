import { Footprints } from "lucide-react";
import type { ImageUrls, SizeChip } from "../api/types";
import { cx } from "./ui";

/** Product photo on a stone tile; falls back to an icon. Owners recognise shoes by picture, not SKU. */
export function ShoeThumb({
  image,
  alt,
  size = "md",
  className,
}: {
  image: ImageUrls | null | undefined;
  alt: string;
  size?: "xs" | "sm" | "md" | "lg" | "fill";
  className?: string;
}) {
  // The admin never needs website quality: small tiles (≤ 88 px) use the 200 px thumbnail, big ones the 400.
  const big = size === "lg" || size === "fill";
  const src = big ? (image?.w400 ?? image?.w800) : (image?.thumb ?? image?.w400);
  return (
    <div className={cx("thumb", `thumb--${size}`, className)}>
      {src ? (
        <img src={src} alt={image?.alt || alt} loading="lazy" decoding="async" />
      ) : (
        <Footprints aria-hidden size={size === "xs" ? 16 : 28} />
      )}
    </div>
  );
}

export function Swatch({ hexes, size = 14, title }: { hexes: string[]; size?: number; title?: string }) {
  const [a, b] = [hexes[0] ?? "#ccc", hexes[1] ?? hexes[0] ?? "#ccc"];
  return (
    <span
      className="swatch"
      title={title}
      style={{ width: size, height: size, background: `linear-gradient(135deg, ${a} 50%, ${b} 50%)` }}
      aria-hidden
    />
  );
}

export function SizeStrip({ sizes, max = 14 }: { sizes: SizeChip[]; max?: number }) {
  if (!sizes.length) return <p className="muted small">No sizes yet</p>;
  const shown = sizes.slice(0, max);
  return (
    <ul className="size-strip" aria-label="Stock by size">
      {shown.map((s) => (
        <li
          key={`${s.size_system}${s.size_label}`}
          className={cx("size-chip", `size-chip--${s.status}`)}
          title={`${s.size_system} ${s.size_label}: ${s.qty} in stock`}
        >
          {s.size_label}
          <span className="sr-only">
            : {s.status === "out" ? "sold out" : `${s.qty}${s.status === "low" ? ", low" : ""}`}
          </span>
        </li>
      ))}
      {sizes.length > max && <li className="size-chip size-chip--more">+{sizes.length - max}</li>}
    </ul>
  );
}
