import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Banknote, CreditCard, Minus, Plus, QrCode, Receipt, Trash2, UserRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { ApiError, post } from "../../api/client";
import { useShopSettings } from "../../api/queries";
import type { PaymentMethod, Sale } from "../../api/types";
import { ShoeThumb, Swatch } from "../../components/shoe";
import { Button, Card, cx, Empty, errorText, IconButton, PageHeader, TextInput, useToast } from "../../components/ui";
import { VariantPicker, type Picked } from "../../components/VariantPicker";
import { useAuth } from "../../lib/auth";
import { plural, rs, sizeLabel, toPaisa, toRupeeInput } from "../../lib/format";

export type Line = Picked & { qty: number; price: string; reason: string };

export const PAY: { id: PaymentMethod; label: string; icon: typeof Banknote }[] = [
  { id: "cash", label: "Cash", icon: Banknote },
  { id: "qr", label: "QR", icon: QrCode },
  { id: "card", label: "Card", icon: CreditCard },
];

export function QuickSalePage() {
  const qc = useQueryClient();
  const toast = useToast();
  const { isOwner } = useAuth();
  const settings = useShopSettings();
  const canDiscount = isOwner || settings.data?.staff_can_discount !== false;
  const [lines, setLines] = useState<Line[]>([]);
  const [pay, setPay] = useState<PaymentMethod>(() => (localStorage.getItem("ps-pay") as PaymentMethod) || "cash");
  const [showCustomer, setShowCustomer] = useState(false);
  const [customer, setCustomer] = useState({ name: "", phone: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [flash, setFlash] = useState<number | null>(null); // the pair just added: highlighted for a moment
  const confirmRef = useRef<HTMLDivElement>(null);
  const [confirmInView, setConfirmInView] = useState(false);
  useEffect(() => {
    const el = confirmRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setConfirmInView(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, [lines.length > 0]);
  useEffect(() => {
    if (flash === null) return;
    const t = setTimeout(() => setFlash(null), 1400);
    return () => clearTimeout(t);
  }, [flash]);

  const add = (p: Picked) => {
    setErrors({});
    setFlash(p.variant.id);
    setLines((ls) => {
      const i = ls.findIndex((l) => l.variant.id === p.variant.id);
      if (i >= 0)
        return ls.map((l, j) => (j === i ? { ...l, qty: Math.min(l.qty + 1, p.variant.quantity_on_hand) } : l));
      return [...ls, { ...p, qty: 1, price: toRupeeInput(p.colourway.price_paisa), reason: "" }];
    });
  };
  const upd = (i: number, patch: Partial<Line>) =>
    setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const total = lines.reduce((s, l) => s + (toPaisa(l.price) ?? 0) * l.qty, 0);

  const undo = useMutation({
    mutationFn: (id: number) => post<Sale>(`/sales/${id}/undo/`, { reason: "Undone from quick sale" }),
    onSuccess: (s) => {
      toast({ text: `Sale ${s.number} undone. Stock put back.`, tone: "ok" });
      refreshAll();
    },
    onError: (e) => toast({ text: errorText(e), tone: "error" }),
  });
  const refreshAll = () =>
    ["sales", "dashboard", "stock-summary", "articles", "article", "picker-search"].forEach((k) =>
      qc.invalidateQueries({ queryKey: [k] }),
    );

  const sell = useMutation({
    mutationFn: () =>
      post<Sale>("/sales/", {
        payment_method: pay,
        customer_name: customer.name.trim(),
        customer_phone: customer.phone.trim(),
        lines: lines.map((l) => ({
          variant: l.variant.id,
          qty: l.qty,
          unit_price_paisa: toPaisa(l.price),
          price_reason: l.reason.trim(),
        })),
      }),
    onSuccess: (s) => {
      localStorage.setItem("ps-pay", pay);
      setLines([]);
      setCustomer({ name: "", phone: "" });
      setShowCustomer(false);
      refreshAll();
      toast({
        text: `Sold ${plural(s.pairs, "pair")} · ${rs(s.total_paisa)}`,
        tone: "ok",
        action: isOwner ? { label: "Undo", run: () => undo.mutate(s.id) } : undefined,
      });
    },
    onError: (e) => {
      if (e instanceof ApiError) {
        const vid = e.data.variant_id as number | undefined;
        setErrors({
          form: e.message,
          ...(vid ? { [`v${vid}`]: e.message } : {}),
          ...(e.data.customer_phone ? { phone: e.fields.customer_phone } : {}),
        });
      } else setErrors({ form: "Sale failed. Check your connection." });
    },
  });

  const confirm = () => {
    const errs: Record<string, string> = {};
    for (const l of lines) {
      const p = toPaisa(l.price);
      if (p === null) errs[`v${l.variant.id}`] = "Enter a price.";
      else if (p < l.colourway.price_paisa && !canDiscount)
        errs[`v${l.variant.id}`] = `Only the owner can sell below the list price (${rs(l.colourway.price_paisa)}).`;
      else if (p < l.colourway.price_paisa && !l.reason.trim())
        errs[`r${l.variant.id}`] = "Below list price: give a reason.";
    }
    if (customer.phone && !/^(\+?977[-\s]?)?9[78]\d{8}$/.test(customer.phone.replace(/[\s-]/g, "")))
      errs.phone = "10-digit mobile starting 98 or 97.";
    setErrors(errs);
    if (!Object.keys(errs).length) sell.mutate();
  };

  return (
    <div className="page sell-page">
      <PageHeader
        title="Quick sale"
        actions={
          <Link to="/sales" className="ps-btn ps-btn--ghost">
            <Receipt size={18} aria-hidden /> Today's sales
          </Link>
        }
      />
      <div className="sell-grid">
        <Card className="sell-pick">
          <VariantPicker onPick={add} allowOut={false} collapsed={lines.length > 0} />
        </Card>

        <Card
          className="sell-cart"
          title={
            lines.length
              ? `Sale · ${plural(
                  lines.reduce((n, l) => n + l.qty, 0),
                  "pair",
                )}`
              : "Sale"
          }
        >
          {lines.length === 0 ? (
            <Empty title="Pick a shoe to start" hint="Search or scan, choose the colour, then tap the size." />
          ) : (
            <>
              <ul className="cart">
                {lines.map((l, i) => {
                  const p = toPaisa(l.price);
                  const below = p !== null && p < l.colourway.price_paisa;
                  return (
                    <li key={l.variant.id} className={cx("cart-line", flash === l.variant.id && "cart-line--flash")}>
                      <ShoeThumb image={l.image} alt={l.article.name} size="sm" />
                      <div className="grow">
                        <p className="strong">{l.article.name}</p>
                        <p className="muted small">
                          <Swatch hexes={l.colourway.swatch_hexes} size={10} /> {l.colourway.name} ·{" "}
                          <b>{sizeLabel(l.variant.size_system, l.variant.size_label)}</b> · {l.variant.quantity_on_hand}{" "}
                          in stock
                        </p>
                      </div>
                      <div className="cart-line-body">
                        <div className="cart-controls">
                          <div className="stepper" role="group" aria-label="Quantity">
                            <IconButton
                              label="One less"
                              disabled={l.qty <= 1}
                              onClick={() => upd(i, { qty: l.qty - 1 })}
                            >
                              <Minus size={16} />
                            </IconButton>
                            <span className="ps-num" aria-live="polite">
                              {l.qty}
                            </span>
                            <IconButton
                              label="One more"
                              disabled={l.qty >= l.variant.quantity_on_hand}
                              onClick={() => upd(i, { qty: l.qty + 1 })}
                            >
                              <Plus size={16} />
                            </IconButton>
                          </div>
                          <label className="price-input">
                            <span>Rs</span>
                            <input
                              className="ps-input"
                              inputMode="decimal"
                              value={l.price}
                              aria-label="Selling price in rupees"
                              onChange={(e) => upd(i, { price: e.target.value })}
                              aria-invalid={!!errors[`v${l.variant.id}`] || undefined}
                            />
                          </label>
                          <IconButton label="Remove" onClick={() => setLines(lines.filter((_, j) => j !== i))}>
                            <Trash2 size={16} />
                          </IconButton>
                        </div>
                        {below && canDiscount && (
                          <TextInput
                            label={`Reason for ${rs(l.colourway.price_paisa - p!)} off`}
                            value={l.reason}
                            placeholder="e.g. Regular customer"
                            onChange={(e) => upd(i, { reason: e.target.value })}
                            error={errors[`r${l.variant.id}`]}
                          />
                        )}
                        {errors[`v${l.variant.id}`] && (
                          <p className="field-error" role="alert">
                            {errors[`v${l.variant.id}`]}
                          </p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div ref={confirmRef} className="sell-anchor" aria-hidden />
              <div className="pay-row" role="radiogroup" aria-label="Payment method">
                {PAY.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    role="radio"
                    aria-checked={pay === p.id}
                    className={cx("pay-btn", pay === p.id && "active")}
                    onClick={() => setPay(p.id)}
                  >
                    <p.icon size={20} aria-hidden />
                    {p.label}
                  </button>
                ))}
              </div>

              {showCustomer ? (
                <div className="form-grid">
                  <TextInput
                    label="Customer name"
                    value={customer.name}
                    onChange={(e) => setCustomer({ ...customer, name: e.target.value })}
                    autoComplete="off"
                  />
                  <TextInput
                    label="Mobile"
                    inputMode="tel"
                    value={customer.phone}
                    placeholder="98XXXXXXXX"
                    error={errors.phone}
                    onChange={(e) => setCustomer({ ...customer, phone: e.target.value })}
                    autoComplete="off"
                  />
                </div>
              ) : (
                <button type="button" className="link small add-customer" onClick={() => setShowCustomer(true)}>
                  <UserRound size={14} aria-hidden /> Add customer (optional)
                </button>
              )}

              {errors.form && (
                <div className="form-alert" role="alert">
                  {errors.form}
                </div>
              )}
              <Button variant="accent" className="sell-confirm" loading={sell.isPending} onClick={confirm}>
                Confirm sale · {rs(total)}
              </Button>
            </>
          )}
        </Card>
      </div>
      {lines.length > 0 && !confirmInView && (
        <div className="sell-bar" role="region" aria-label="Sale total">
          <span className="grow">
            <span className="muted small block">
              {plural(
                lines.reduce((n, l) => n + l.qty, 0),
                "pair",
              )}
            </span>
            <b className="ps-num">{rs(total)}</b>
          </span>
          <Button
            variant="accent"
            onClick={() => confirmRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
          >
            Checkout
          </Button>
        </div>
      )}
    </div>
  );
}
