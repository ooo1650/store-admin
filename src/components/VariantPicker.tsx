import { useQuery } from "@tanstack/react-query";
import { ScanLine, Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ApiError, get, qs, type Page } from "../api/client";
import type { ArticleDetail, ArticleListItem, Colourway, Variant, VariantBrief } from "../api/types";
import { rs } from "../lib/format";
import { BarcodeScanner, scannerSupported } from "./Scanner";
import { ShoeThumb, Swatch } from "./shoe";
import { cx, Empty, ErrorState, IconButton, Skeleton } from "./ui";

export type Picked = {
  variant: Variant;
  colourway: Colourway;
  article: ArticleDetail | ArticleListItem;
  image: ArticleListItem["main_image"];
};

function useDebounced<T>(v: T, ms = 200) {
  const [d, setD] = useState(v);
  useEffect(() => {
    const t = setTimeout(() => setD(v), ms);
    return () => clearTimeout(t);
  }, [v, ms]);
  return d;
}

/** Phones and tablets: focusing the search would pop the on-screen keyboard over the page. */
export const isTouch = () => typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches;

/**
 * Search or scan → pick colour → pick size (big chips). Used by Quick sale, Receive and Adjust.
 * `allowOut`: sizes at 0 are selectable (receiving) or disabled (selling).
 * `collapsed`: hide the shoe list until the user searches or taps the search box (Quick sale once the cart has
 * pairs, so the cart stays in view after each pick).
 */
export function VariantPicker({
  onPick,
  allowOut = true,
  autoFocus = true,
  compact,
  collapsed = false,
}: {
  onPick: (p: Picked) => void;
  allowOut?: boolean;
  autoFocus?: boolean;
  compact?: boolean;
  collapsed?: boolean;
}) {
  const [term, setTerm] = useState("");
  const [articleId, setArticleId] = useState<number | null>(null);
  const [cwId, setCwId] = useState<number | null>(null);
  const [scanErr, setScanErr] = useState("");
  const [scanning, setScanning] = useState(false);
  const [browsing, setBrowsing] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const q = useDebounced(term.trim());

  const results = useQuery({
    queryKey: ["picker-search", q],
    queryFn: () =>
      get<Page<ArticleListItem>>(`/articles/${qs({ q, page_size: 12, status: "live,coming_soon,draft" })}`),
    enabled: !articleId,
    placeholderData: (prev) => prev,
  });
  const article = useQuery({
    queryKey: ["article", articleId],
    queryFn: () => get<ArticleDetail>(`/articles/${articleId}/`),
    enabled: !!articleId,
  });

  // After a pick: back to search. Desktop keeps the cursor there (barcode scanners type into it); touch devices
  // don't, so no keyboard jumps up and the list stays folded away.
  const reset = () => {
    setArticleId(null);
    setCwId(null);
    setTerm("");
    setScanErr("");
    setBrowsing(false);
    if (!isTouch()) setTimeout(() => input.current?.focus(), 0);
  };

  const lookup = async (code: string) => {
    setScanErr("");
    try {
      const v = await get<VariantBrief>(`/variants/lookup/${qs({ code })}`);
      const a = await get<ArticleDetail>(`/articles/${v.article.id}/`);
      const cw = a.colourways.find((c) => c.id === v.colourway.id)!;
      const variant = cw.variants.find((x) => x.id === v.id)!;
      if (!allowOut && variant.quantity_on_hand <= 0) {
        setScanErr(`${a.name} ${cw.name} size ${variant.size_label} is sold out.`);
        return;
      }
      onPick({ variant, colourway: cw, article: a, image: v.image });
      reset();
    } catch (e) {
      setScanErr(
        e instanceof ApiError && e.status === 404
          ? `No shoe with code ${code}.`
          : "Lookup failed. Try searching by name.",
      );
    }
  };

  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    // USB/Bluetooth barcode scanners type the code and press Enter
    if (e.key === "Enter" && term.trim()) {
      e.preventDefault();
      const list = results.data?.results ?? [];
      if (list.length === 1) setArticleId(list[0].id);
      else lookup(term.trim());
    }
  };

  const a = article.data;
  const colourways = a?.colourways.filter((c) => c.is_active) ?? [];
  const cw = colourways.find((c) => c.id === cwId) ?? (colourways.length === 1 ? colourways[0] : undefined);
  const imgFor = (c: Colourway | undefined) =>
    (c && (c.images[0]?.urls ?? a?.images.find((i) => i.is_main)?.urls)) || a?.images[0]?.urls || null;

  if (articleId) {
    return (
      <div className={cx("picker", compact && "picker--compact")}>
        {article.isPending && <Skeleton rows={2} height={72} />}
        {article.isError && <ErrorState error={article.error} retry={() => article.refetch()} compact />}
        {a && (
          <>
            <div className="picker-head">
              <ShoeThumb image={imgFor(cw)} alt={a.name} size="sm" />
              <div className="grow">
                <p className="muted small">{a.brand_name}</p>
                <p className="strong">{a.name}</p>
              </div>
              <IconButton label="Change shoe" onClick={reset}>
                <X size={20} />
              </IconButton>
            </div>
            {colourways.length > 1 && (
              <div className="picker-step">
                <p className="step-label">Colour</p>
                <div className="chip-row">
                  {colourways.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className="ps-chip chip-lg"
                      aria-pressed={cw?.id === c.id}
                      onClick={() => setCwId(c.id)}
                    >
                      <Swatch hexes={c.swatch_hexes} /> {c.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {cw && (
              <div className="picker-step">
                <p className="step-label">
                  Size <span className="muted">· {rs(cw.price_paisa)}</span>
                </p>
                {cw.variants.filter((v) => v.is_active).length === 0 ? (
                  <Empty title="No sizes for this colour yet" hint="Add sizes in the article editor." />
                ) : (
                  <div className="size-grid">
                    {cw.variants
                      .filter((v) => v.is_active)
                      .map((v) => {
                        const disabled = !allowOut && v.quantity_on_hand <= 0;
                        return (
                          <button
                            key={v.id}
                            type="button"
                            disabled={disabled}
                            className={cx("size-btn", `size-btn--${v.stock_status}`)}
                            onClick={() => {
                              onPick({ variant: v, colourway: cw, article: a, image: imgFor(cw) });
                              reset();
                            }}
                          >
                            <span className="size-btn-label">{v.size_label}</span>
                            <span className="size-btn-qty">
                              {v.quantity_on_hand <= 0 ? "out" : `${v.quantity_on_hand} left`}
                            </span>
                            <span className="sr-only">{v.size_system}</span>
                          </button>
                        );
                      })}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  const list = results.data?.results ?? [];
  const showList = !collapsed || browsing || !!term.trim();
  const closeList = () => {
    setBrowsing(false);
    setTerm("");
    input.current?.blur();
  };
  return (
    <div className={cx("picker", compact && "picker--compact")}>
      <div className="search-box">
        <Search size={18} aria-hidden />
        <input
          ref={input}
          autoFocus={autoFocus && !isTouch()}
          className={cx("ps-input search-input", collapsed && showList && scannerSupported() && "search-input--2")}
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          onKeyDown={onKey}
          onFocus={() => setBrowsing(true)}
          placeholder={collapsed ? "Add another shoe…" : "Search shoe, brand, SKU or scan"}
          aria-label="Search shoes or scan a barcode"
          inputMode="search"
          autoComplete="off"
        />
        <span className="search-actions">
          {collapsed && showList && (
            <IconButton label="Hide shoe list" onClick={closeList}>
              <X size={20} />
            </IconButton>
          )}
          {scannerSupported() && (
            <IconButton label="Scan barcode with camera" onClick={() => setScanning(true)}>
              <ScanLine size={20} />
            </IconButton>
          )}
        </span>
      </div>
      {scanErr && (
        <p className="field-error" role="alert">
          {scanErr}
        </p>
      )}
      {scanning && (
        <BarcodeScanner
          onCode={(c) => {
            setScanning(false);
            lookup(c);
          }}
          onClose={() => setScanning(false)}
        />
      )}
      {!showList ? null : results.isPending ? (
        <Skeleton rows={3} height={64} />
      ) : results.isError ? (
        <ErrorState error={results.error} retry={() => results.refetch()} compact />
      ) : list.length === 0 ? (
        <Empty
          title={q ? `Nothing matches “${q}”` : "No shoes yet"}
          hint={q ? "Try the brand or model name." : "Add articles first."}
        />
      ) : (
        <ul className="pick-list">
          {list.map((r) => (
            <li key={r.id}>
              <button type="button" className="pick-row" onClick={() => setArticleId(r.id)}>
                <ShoeThumb image={r.main_image} alt={r.name} size="sm" />
                <span className="grow">
                  <span className="muted small block">{r.brand_name}</span>
                  <span className="strong block">{r.name}</span>
                  <span className="pick-meta">
                    {r.swatches.slice(0, 4).map((s) => (
                      <Swatch key={s.id} hexes={s.hexes} title={s.name} />
                    ))}
                    <span className="muted small">
                      {r.total_on_hand} in stock · {rs(r.price_paisa)}
                    </span>
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
