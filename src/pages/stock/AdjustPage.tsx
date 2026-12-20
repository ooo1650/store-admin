import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { post } from "../../api/client";
import type { MovementType } from "../../api/types";
import { ShoeThumb, Swatch } from "../../components/shoe";
import { Button, Card, cx, errorText, PageHeader, TextInput, useToast } from "../../components/ui";
import { VariantPicker, type Picked } from "../../components/VariantPicker";
import { sizeLabel } from "../../lib/format";

export const ADJ: { id: MovementType; label: string; hint: string }[] = [
  { id: "damaged", label: "Damaged / lost", hint: "Takes pairs out" },
  { id: "customer_return", label: "Customer return", hint: "Puts pairs back" },
  { id: "count_correction", label: "Correction", hint: "+ or − to match the shelf" },
];

export function AdjustPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const [picked, setPicked] = useState<Picked | null>(null);
  const [type, setType] = useState<MovementType>("damaged");
  const [qty, setQty] = useState("1");
  const [sign, setSign] = useState<1 | -1>(-1);
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const n = Number(qty);
    const errs: Record<string, string> = {};
    if (!picked) errs.form = "Pick the shoe size first.";
    if (!Number.isInteger(n) || n <= 0) errs.qty = "Enter a whole number of pairs.";
    if (!reason.trim()) errs.reason = "A reason is required for every adjustment.";
    setErrors(errs);
    if (Object.keys(errs).length || !picked) return;
    setBusy(true);
    try {
      await post("/stock/adjust/", {
        variant: picked.variant.id,
        type,
        qty: type === "count_correction" ? sign * n : n,
        reason: reason.trim(),
      });
      ["stock-low", "stock-summary", "stock-variants", "movements", "dashboard", "articles", "article"].forEach((k) =>
        qc.invalidateQueries({ queryKey: [k] }),
      );
      toast({ text: "Stock adjusted", tone: "ok" });
      setPicked(null);
      setQty("1");
      setReason("");
    } catch (e) {
      setErrors({ form: errorText(e) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page">
      <Link to="/stock" className="link back-link">
        <ArrowLeft size={16} aria-hidden /> Stock
      </Link>
      <PageHeader title="Adjust stock" />
      <div className="sell-grid">
        <Card className="sell-pick">
          {picked ? (
            <div className="picked">
              <ShoeThumb image={picked.image} alt={picked.article.name} size="lg" />
              <p className="strong">{picked.article.name}</p>
              <p className="muted">
                <Swatch hexes={picked.colourway.swatch_hexes} /> {picked.colourway.name} ·{" "}
                {sizeLabel(picked.variant.size_system, picked.variant.size_label)} · {picked.variant.quantity_on_hand}{" "}
                in stock
              </p>
              <Button variant="ghost" size="sm" onClick={() => setPicked(null)}>
                Choose another
              </Button>
            </div>
          ) : (
            <VariantPicker onPick={setPicked} />
          )}
        </Card>
        <Card className="sell-cart" title="Adjustment">
          <div className="radio-cards" role="radiogroup" aria-label="Kind of adjustment">
            {ADJ.map((a) => (
              <button
                key={a.id}
                type="button"
                role="radio"
                aria-checked={type === a.id}
                className={cx("radio-card", type === a.id && "active")}
                onClick={() => setType(a.id)}
              >
                <b>{a.label}</b>
                <span className="muted small">{a.hint}</span>
              </button>
            ))}
          </div>
          <div className="form-grid">
            {type === "count_correction" && (
              <div className="chip-row" role="radiogroup" aria-label="Direction">
                <button
                  type="button"
                  className="ps-chip chip-lg"
                  aria-pressed={sign === -1}
                  onClick={() => setSign(-1)}
                >
                  − Fewer on shelf
                </button>
                <button type="button" className="ps-chip chip-lg" aria-pressed={sign === 1} onClick={() => setSign(1)}>
                  + More on shelf
                </button>
              </div>
            )}
            <TextInput
              label="Pairs"
              inputMode="numeric"
              value={qty}
              onChange={(e) => setQty(e.target.value.replace(/\D/g, ""))}
              error={errors.qty}
            />
            <TextInput
              label="Reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              error={errors.reason}
              placeholder={
                type === "damaged"
                  ? "Sole separated"
                  : type === "customer_return"
                    ? "Wrong size, unworn"
                    : "Found in back room"
              }
              className="span-all"
            />
          </div>
          {errors.form && (
            <div className="form-alert" role="alert">
              {errors.form}
            </div>
          )}
          <Button variant="accent" className="sell-confirm" loading={busy} onClick={submit}>
            Save adjustment
          </Button>
          <p className="muted small">
            Adjustments never edit stock directly: each one is a ledger entry with your name, the time and the reason.
          </p>
        </Card>
      </div>
    </div>
  );
}
