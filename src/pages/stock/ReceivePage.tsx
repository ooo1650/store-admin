import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, PackageCheck, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { ApiError, get, post } from "../../api/client";
import type { ArticleDetail, ImageUrls, Receipt, Supplier, VariantBrief } from "../../api/types";
import { ShoeThumb, Swatch } from "../../components/shoe";
import {
  Button,
  Card,
  cx,
  Empty,
  errorText,
  IconButton,
  PageHeader,
  Select,
  TextInput,
  useToast,
} from "../../components/ui";
import { VariantPicker, type Picked } from "../../components/VariantPicker";
import { useAuth } from "../../lib/auth";
import { plural, rs, sizeLabel, toPaisa, toRupeeInput } from "../../lib/format";

export type Line = {
  variantId: number;
  article: string;
  brand: string;
  colour: string;
  hexes: string[];
  size: string;
  onHand: number;
  image: ImageUrls | null;
  qty: string;
  cost: string;
};

export function fromPicked(p: Picked): Line {
  return {
    variantId: p.variant.id,
    article: p.article.name,
    brand: "brand_name" in p.article ? p.article.brand_name : "",
    colour: p.colourway.name,
    hexes: p.colourway.swatch_hexes,
    size: sizeLabel(p.variant.size_system, p.variant.size_label),
    onHand: p.variant.quantity_on_hand,
    image: p.image,
    qty: "1",
    cost: toRupeeInput(
      p.variant.avg_cost_paisa || ("cost_price_paisa" in p.article ? p.article.cost_price_paisa : undefined),
    ),
  };
}

export function fromArticle(a: ArticleDetail, colourwayId?: number): Line[] {
  return a.colourways
    .filter((c) => c.is_active && (!colourwayId || c.id === colourwayId))
    .flatMap((c) =>
      c.variants
        .filter((v) => v.is_active)
        .map((v) => ({
          variantId: v.id,
          article: a.name,
          brand: a.brand_name,
          colour: c.name,
          hexes: c.swatch_hexes,
          size: sizeLabel(v.size_system, v.size_label),
          onHand: v.quantity_on_hand,
          image: (c.images[0] ?? a.images.find((i) => i.is_main) ?? a.images[0])?.urls ?? null,
          qty: "",
          cost: toRupeeInput(v.avg_cost_paisa || a.cost_price_paisa),
        })),
    );
}

export function ReceivePage() {
  const { isOwner } = useAuth();
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const [lines, setLines] = useState<Line[]>([]);
  const [supplier, setSupplier] = useState("");
  const [newSupplier, setNewSupplier] = useState<string | null>(null);
  const [reference, setReference] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const suppliers = useQuery({ queryKey: ["suppliers"], queryFn: () => get<Supplier[]>("/suppliers/") });

  // Prefill from links: ?variant= (one size), ?colourway= or ?article= (a restock grid)
  useEffect(() => {
    const variant = sp.get("variant"),
      article = sp.get("article"),
      colourway = sp.get("colourway");
    (async () => {
      try {
        if (variant) {
          const v = await get<VariantBrief>(`/stock/variants/${variant}/`);
          const a = await get<ArticleDetail>(`/articles/${v.article.id}/`);
          const l = fromArticle(a, v.colourway.id).find((x) => x.variantId === v.id);
          if (l) setLines([{ ...l, qty: "1" }]);
        } else if (article) {
          setLines(fromArticle(await get<ArticleDetail>(`/articles/${article}/`)));
        } else if (colourway) {
          const cw = await get<{ article: number }>(`/colourways/${colourway}/`);
          setLines(fromArticle(await get<ArticleDetail>(`/articles/${cw.article}/`), Number(colourway)));
        }
      } catch (e) {
        setError(errorText(e));
      }
    })();
  }, [sp]);

  const add = (p: Picked) =>
    setLines((ls) => {
      const i = ls.findIndex((l) => l.variantId === p.variant.id);
      if (i >= 0) return ls.map((l, j) => (j === i ? { ...l, qty: String((Number(l.qty) || 0) + 1) } : l));
      return [fromPicked(p), ...ls];
    });
  const upd = (i: number, k: "qty" | "cost", v: string) =>
    setLines(lines.map((l, j) => (j === i ? { ...l, [k]: v } : l)));
  const filled = lines.filter((l) => Number(l.qty) > 0);
  const pairs = filled.reduce((n, l) => n + Number(l.qty), 0);
  const value = filled.reduce((n, l) => n + Number(l.qty) * (toPaisa(l.cost) ?? 0), 0);

  const submit = async () => {
    setError("");
    if (!filled.length) return setError("Enter how many pairs arrived for at least one size.");
    if (filled.some((l) => !Number.isInteger(Number(l.qty)))) return setError("Quantities must be whole pairs.");
    if (isOwner && filled.some((l) => toPaisa(l.cost) === null))
      return setError("Enter the unit cost for every line (it updates the average cost).");
    setBusy(true);
    try {
      let supplierId: number | null = supplier ? Number(supplier) : null;
      if (newSupplier?.trim()) supplierId = (await post<Supplier>("/suppliers/", { name: newSupplier.trim() })).id;
      const r = await post<Receipt>("/stock/receipts/", {
        supplier: supplierId,
        reference,
        lines: filled.map((l) => ({
          variant: l.variantId,
          qty: Number(l.qty),
          ...(isOwner ? { unit_cost_paisa: toPaisa(l.cost) } : {}),
        })),
      });
      ["stock-low", "stock-summary", "stock-variants", "movements", "dashboard", "articles", "article"].forEach((k) =>
        qc.invalidateQueries({ queryKey: [k] }),
      );
      toast({ text: `Received ${plural(r.total_qty, "pair")} (R${String(r.id).padStart(5, "0")})`, tone: "ok" });
      nav("/stock?view=movements");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't save the receipt.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page">
      <Link to="/stock" className="link back-link">
        <ArrowLeft size={16} aria-hidden /> Stock
      </Link>
      <PageHeader title="Receive stock" />
      <div className="sell-grid">
        <Card className="sell-pick" title="Add shoes">
          <VariantPicker onPick={add} autoFocus={!sp.toString()} />
        </Card>
        <Card
          className="sell-cart"
          title={pairs ? `${plural(pairs, "pair")}${isOwner ? ` · ${rs(value)} at cost` : ""}` : "Delivery"}
        >
          <div className="form-grid">
            {newSupplier === null ? (
              <Select
                label="Supplier"
                value={supplier}
                onChange={(e) => (e.target.value === "__new" ? setNewSupplier("") : setSupplier(e.target.value))}
              >
                <option value="">Not specified</option>
                {suppliers.data
                  ?.filter((s) => s.is_active)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                <option value="__new">+ New supplier</option>
              </Select>
            ) : (
              <div>
                <TextInput
                  label="New supplier name"
                  value={newSupplier}
                  onChange={(e) => setNewSupplier(e.target.value)}
                  autoFocus
                />
                <button type="button" className="link small" onClick={() => setNewSupplier(null)}>
                  Pick an existing supplier
                </button>
              </div>
            )}
            <TextInput
              label="Invoice / challan no."
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="Optional"
            />
          </div>
          {lines.length === 0 ? (
            <Empty
              icon={<PackageCheck size={22} aria-hidden />}
              title="No sizes yet"
              hint="Search or scan the shoes that arrived."
            />
          ) : (
            <ul className="cart">
              {lines.map((l, i) => (
                <li key={l.variantId} className={cx("cart-line receive-line", !Number(l.qty) && "receive-line--empty")}>
                  <ShoeThumb image={l.image} alt={l.article} size="xs" />
                  <div className="grow">
                    <p className="strong small">{l.article}</p>
                    <p className="muted small">
                      <Swatch hexes={l.hexes} size={10} /> {l.colour} · <b>{l.size}</b> · has {l.onHand}
                    </p>
                  </div>
                  <input
                    className="ps-input qty-input"
                    inputMode="numeric"
                    value={l.qty}
                    placeholder="0"
                    aria-label={`Pairs received, ${l.article} ${l.colour} ${l.size}`}
                    onChange={(e) => upd(i, "qty", e.target.value.replace(/\D/g, ""))}
                  />
                  {isOwner && (
                    <label className="price-input price-input--sm">
                      <span>Rs</span>
                      <input
                        className="ps-input"
                        inputMode="decimal"
                        value={l.cost}
                        aria-label="Unit cost in rupees"
                        onChange={(e) => upd(i, "cost", e.target.value)}
                      />
                    </label>
                  )}
                  <IconButton label="Remove line" onClick={() => setLines(lines.filter((_, j) => j !== i))}>
                    <Trash2 size={16} />
                  </IconButton>
                </li>
              ))}
            </ul>
          )}
          {!isOwner && lines.length > 0 && <p className="muted small">Cost prices are recorded by the owner.</p>}
          {error && (
            <div className="form-alert" role="alert">
              {error}
            </div>
          )}
          <Button variant="accent" className="sell-confirm" loading={busy} disabled={!filled.length} onClick={submit}>
            Add {plural(pairs, "pair")} to stock
          </Button>
        </Card>
      </div>
    </div>
  );
}
