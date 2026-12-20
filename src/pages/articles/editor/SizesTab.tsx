import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { patch, post } from "../../../api/client";
import type { ArticleDetail, Colourway, Variant } from "../../../api/types";
import { Swatch } from "../../../components/shoe";
import { Button, Card, cx, Empty, errorText, StockBadge, useToast } from "../../../components/ui";
import { useAuth } from "../../../lib/auth";
import { rs } from "../../../lib/format";

export function SizesTab({ article }: { article: ArticleDetail }) {
  if (!article.colourways.length) {
    return (
      <Empty
        title="Add a colourway first"
        hint="Sizes belong to a colour."
        action={
          <Link className="ps-btn ps-btn--sm" to="?tab=colours">
            Add colourway
          </Link>
        }
      />
    );
  }
  return (
    <div className="stack">
      {article.colourways.map((c) => (
        <SizeGrid key={c.id} article={article} cw={c} />
      ))}
    </div>
  );
}

export function SizeGrid({ article, cw }: { article: ArticleDetail; cw: Colourway }) {
  const qc = useQueryClient();
  const toast = useToast();
  const { isOwner } = useAuth();
  const [custom, setCustom] = useState("");
  const [busy, setBusy] = useState(false);
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["article", article.id] });
    qc.invalidateQueries({ queryKey: ["articles"] });
  };

  const addRun = async (body: object) => {
    setBusy(true);
    try {
      const made = await post<Variant[]>(`/colourways/${cw.id}/add_sizes/`, body);
      toast({ text: made.length ? `Added ${made.length} sizes` : "Those sizes already exist", tone: "ok" });
      setCustom("");
      refresh();
    } catch (e) {
      toast({ text: errorText(e), tone: "error" });
    } finally {
      setBusy(false);
    }
  };

  const update = async (v: Variant, body: Partial<Variant>) => {
    try {
      await patch(`/variants/${v.id}/`, body);
      refresh();
    } catch (e) {
      toast({ text: errorText(e), tone: "error" });
      refresh();
    }
  };

  return (
    <Card
      title={
        <span className="row-center">
          <Swatch hexes={cw.swatch_hexes} size={18} /> {cw.name}
        </span>
      }
      action={
        <Link to={`/stock/receive?colourway=${cw.id}`} className="link small">
          Receive stock
        </Link>
      }
    >
      <div className="chip-row">
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => addRun({ run: "eu_36_46" })}>
          + EU 36–46
        </Button>
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => addRun({ run: "uk_3_12" })}>
          + UK 3–12
        </Button>
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => addRun({ run: "eu_kids_28_35" })}>
          + Kids EU 28–35
        </Button>
        <form
          className="inline-add"
          onSubmit={(e) => {
            e.preventDefault();
            const sizes = custom.split(/[\s,]+/).filter(Boolean);
            if (sizes.length) addRun({ size_system: "EU", sizes });
          }}
        >
          <input
            className="ps-input"
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            placeholder="Other EU sizes: 38.5, 47"
            aria-label="Add EU sizes"
          />
          <Button size="sm" type="submit" disabled={busy || !custom.trim()}>
            Add
          </Button>
        </form>
      </div>
      {cw.variants.length === 0 ? (
        <Empty title="No sizes yet" hint="Tap a size run above to add the whole range at once." />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Size</th>
                <th>In stock</th>
                <th>SKU</th>
                <th>Barcode</th>
                <th>Alert at</th>
                {isOwner && <th>Avg cost</th>}
                <th>Sell</th>
              </tr>
            </thead>
            <tbody>
              {cw.variants.map((v) => (
                <tr key={v.id} className={cx(!v.is_active && "row-off")}>
                  <th scope="row" className="size-cell">
                    {v.size_system.replace("_", "-")} {v.size_label}
                  </th>
                  <td>
                    <StockBadge status={v.stock_status} qty={v.quantity_on_hand} />
                  </td>
                  <td>
                    <InlineEdit
                      value={v.sku}
                      label={`SKU for size ${v.size_label}`}
                      onSave={(sku) => update(v, { sku })}
                      mono
                    />
                  </td>
                  <td>
                    <InlineEdit
                      value={v.barcode ?? ""}
                      label={`Barcode for size ${v.size_label}`}
                      placeholder="Scan / type"
                      onSave={(barcode) => update(v, { barcode: barcode || null })}
                      mono
                    />
                  </td>
                  <td>
                    <InlineEdit
                      value={String(v.low_stock_level)}
                      label={`Low-stock alert for size ${v.size_label}`}
                      type="number"
                      narrow
                      onSave={(x) => update(v, { low_stock_level: Math.max(0, Number(x) || 0) })}
                    />
                  </td>
                  {isOwner && <td className="ps-num muted">{v.avg_cost_paisa ? rs(v.avg_cost_paisa) : "–"}</td>}
                  <td>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={v.is_active}
                      aria-label={`Sell size ${v.size_label}`}
                      className="switch switch--sm"
                      onClick={() => update(v, { is_active: !v.is_active })}
                    >
                      <span />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="muted small">
        Stock is changed only by receiving, selling, adjusting or counting, so every pair has a history.
      </p>
    </Card>
  );
}

export function InlineEdit({
  value,
  onSave,
  label,
  placeholder,
  type = "text",
  mono,
  narrow,
}: {
  value: string;
  onSave: (v: string) => void;
  label: string;
  placeholder?: string;
  type?: string;
  mono?: boolean;
  narrow?: boolean;
}) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  return (
    <input
      className={cx("ps-input inline-input", mono && "mono", narrow && "narrow")}
      value={v}
      type={type}
      placeholder={placeholder}
      aria-label={label}
      min={type === "number" ? 0 : undefined}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => v.trim() !== value && onSave(v.trim())}
      onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
    />
  );
}
