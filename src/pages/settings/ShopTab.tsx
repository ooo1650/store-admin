import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { patch } from "../../api/client";
import { useShopSettings } from "../../api/queries";
import type { ShopSettings } from "../../api/types";
import {
  Button,
  Card,
  cx,
  ErrorState,
  errorText,
  Skeleton,
  TextArea,
  TextInput,
  Toggle,
  useToast,
} from "../../components/ui";
import { rs, toPaisa, toRupeeInput } from "../../lib/format";
import { rememberAccent } from "../../lib/theme";

export const ACCENTS = ["#FF5A1F", "#E11D48", "#16A34A", "#7C3AED", "#0E7490", "#CA8A04"];

export function ShopTab({ readOnly }: { readOnly: boolean }) {
  const q = useShopSettings();
  const qc = useQueryClient();
  const toast = useToast();
  const [f, setF] = useState<Record<string, string>>({});
  const [digest, setDigest] = useState(true);
  const [orderEmail, setOrderEmail] = useState(true);
  const [staffDiscount, setStaffDiscount] = useState(true);
  const [staffCounts, setStaffCounts] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!q.data) return;
    const s = q.data;
    setF({
      shop_name: s.shop_name,
      shop_phone: s.shop_phone,
      shop_email: s.shop_email,
      shop_address: s.shop_address,
      accent_color: s.accent_color,
      low_stock_default: String(s.low_stock_default),
      inside: toRupeeInput(s.delivery_charge_inside_valley_paisa),
      outside: toRupeeInput(s.delivery_charge_outside_valley_paisa),
      hold: String(s.reservation_hold_hours),
      max_open: String(s.max_open_orders_per_phone),
      max_pairs: String(s.max_pairs_per_phone_per_day),
      free_over: s.free_delivery_over_paisa ? toRupeeInput(s.free_delivery_over_paisa) : "0",
      esewa: s.payment_esewa_id,
      khalti: s.payment_khalti_id,
      bank: s.payment_bank_details,
      shop_hours: s.shop_hours,
      shop_map_url: s.shop_map_url,
      social_instagram: s.social_instagram,
      social_facebook: s.social_facebook,
      social_tiktok: s.social_tiktok,
      call_hours: String(s.confirm_call_hours),
    });
    setDigest(s.digest_enabled);
    setOrderEmail(s.order_email_enabled);
    setStaffDiscount(s.staff_can_discount);
    setStaffCounts(s.staff_can_finish_counts);
  }, [q.data]);
  if (q.isPending) return <Skeleton rows={4} height={64} />;
  if (q.isError) return <ErrorState error={q.error} retry={() => q.refetch()} />;
  const set = (k: string) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const inside = toPaisa(f.inside),
      outside = toPaisa(f.outside),
      low = Number(f.low_stock_default);
    const errs: Record<string, string> = {};
    if (!f.shop_name.trim()) errs.shop_name = "Shop name can't be empty.";
    if (inside === null) errs.inside = "Enter a charge in rupees (0 for free).";
    if (outside === null) errs.outside = "Enter a charge in rupees (0 for free).";
    if (!Number.isInteger(low) || low < 0 || low > 50) errs.low_stock_default = "A whole number from 0 to 50.";
    if (!/^#[0-9a-fA-F]{6}$/.test(f.accent_color)) errs.accent_color = "Pick a colour like #FF5A1F.";
    const hold = Number(f.hold);
    if (!Number.isInteger(hold) || hold < 1 || hold > 168) errs.hold = "Between 1 and 168 hours.";
    const maxOpen = Number(f.max_open);
    if (!Number.isInteger(maxOpen) || maxOpen < 0 || maxOpen > 20)
      errs.max_open = "A whole number from 0 to 20 (0 = no limit).";
    const maxPairs = Number(f.max_pairs);
    if (!Number.isInteger(maxPairs) || maxPairs < 0 || maxPairs > 100)
      errs.max_pairs = "A whole number from 0 to 100 (0 = no limit).";
    const freeOver = toPaisa(f.free_over || "0");
    if (freeOver === null) errs.free_over = "Enter an amount in rupees (0 = always charge delivery).";
    const callHours = Number(f.call_hours);
    if (!Number.isInteger(callHours) || callHours < 1 || callHours > 72) errs.call_hours = "Between 1 and 72 hours.";
    for (const k of ["shop_map_url", "social_instagram", "social_facebook", "social_tiktok"]) {
      if (f[k]?.trim() && !f[k].trim().startsWith("https://")) errs[k] = "A full link starting with https://";
    }
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const s = await patch<ShopSettings>("/settings/", {
        shop_name: f.shop_name.trim(),
        shop_phone: f.shop_phone.trim(),
        shop_email: f.shop_email.trim(),
        shop_address: f.shop_address.trim(),
        accent_color: f.accent_color.toUpperCase(),
        low_stock_default: low,
        digest_enabled: digest,
        delivery_charge_inside_valley_paisa: inside,
        delivery_charge_outside_valley_paisa: outside,
        reservation_hold_hours: hold,
        max_open_orders_per_phone: maxOpen,
        max_pairs_per_phone_per_day: maxPairs,
        free_delivery_over_paisa: freeOver,
        staff_can_discount: staffDiscount,
        staff_can_finish_counts: staffCounts,
        order_email_enabled: orderEmail,
        payment_esewa_id: f.esewa.trim(),
        payment_khalti_id: f.khalti.trim(),
        payment_bank_details: f.bank.trim(),
        shop_hours: f.shop_hours.trim(),
        shop_map_url: f.shop_map_url.trim(),
        social_instagram: f.social_instagram.trim(),
        social_facebook: f.social_facebook.trim(),
        social_tiktok: f.social_tiktok.trim(),
        confirm_call_hours: callHours,
      });
      qc.setQueryData(["settings"], s);
      rememberAccent(s.accent_color);
      toast({ text: "Settings saved", tone: "ok" });
    } catch (err) {
      setErrors({ form: errorText(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="stack" noValidate>
      <fieldset disabled={readOnly} className="stack fieldset-plain">
        <Card title="Shop">
          <div className="form-grid">
            <TextInput
              label="Shop name"
              value={f.shop_name ?? ""}
              onChange={set("shop_name")}
              error={errors.shop_name}
            />
            <TextInput label="Phone" value={f.shop_phone ?? ""} onChange={set("shop_phone")} inputMode="tel" />
            <TextInput label="Email" value={f.shop_email ?? ""} onChange={set("shop_email")} type="email" />
            <TextInput
              label="Address"
              value={f.shop_address ?? ""}
              onChange={set("shop_address")}
              placeholder="Shop no., street, Kathmandu"
            />
          </div>
        </Card>
        <Card
          title="Website"
          action={<span className="muted small">Shown in the website footer and contact page</span>}
        >
          <div className="form-grid">
            <TextInput
              label="Opening hours"
              value={f.shop_hours ?? ""}
              onChange={set("shop_hours")}
              placeholder="Sun–Fri 10:00–19:00"
            />
            <TextInput
              label="Map link"
              value={f.shop_map_url ?? ""}
              onChange={set("shop_map_url")}
              error={errors.shop_map_url}
              placeholder="https://maps…"
            />
            <TextInput
              label="Instagram page"
              value={f.social_instagram ?? ""}
              onChange={set("social_instagram")}
              error={errors.social_instagram}
              placeholder="https://instagram.com/…"
            />
            <TextInput
              label="Facebook page"
              value={f.social_facebook ?? ""}
              onChange={set("social_facebook")}
              error={errors.social_facebook}
              placeholder="https://facebook.com/…"
            />
            <TextInput
              label="TikTok page"
              value={f.social_tiktok ?? ""}
              onChange={set("social_tiktok")}
              error={errors.social_tiktok}
              placeholder="https://tiktok.com/@…"
            />
            <TextInput
              label="We call to confirm within (hours)"
              inputMode="numeric"
              value={f.call_hours ?? ""}
              onChange={set("call_hours")}
              error={errors.call_hours}
              hint="Shown on the order confirmation page."
            />
          </div>
        </Card>
        <Card title="Delivery charges" action={<span className="muted small">Added to every website order</span>}>
          <div className="form-grid">
            <TextInput
              label="Inside Kathmandu Valley (Rs)"
              inputMode="decimal"
              value={f.inside ?? ""}
              onChange={set("inside")}
              error={errors.inside}
            />
            <TextInput
              label="Outside Valley (Rs)"
              inputMode="decimal"
              value={f.outside ?? ""}
              onChange={set("outside")}
              error={errors.outside}
            />
            <TextInput
              label="Free delivery when shoes cost at least (Rs)"
              inputMode="decimal"
              value={f.free_over ?? ""}
              onChange={set("free_over")}
              error={errors.free_over}
              hint="After any coupon. 0 = always charge delivery. Shown at checkout."
            />
          </div>
        </Card>
        <Card title="Website orders">
          <div className="form-grid">
            <TextInput
              label="Hold pairs for (hours)"
              inputMode="numeric"
              value={f.hold ?? ""}
              onChange={set("hold")}
              error={errors.hold}
              hint="New and contacted orders release their pairs after this. You can extend any order."
            />
            <TextInput
              label="Orders on hold per mobile number"
              inputMode="numeric"
              value={f.max_open ?? ""}
              onChange={set("max_open")}
              error={errors.max_open}
              hint="Stops one number from holding lots of pairs with orders nobody answers. 0 = no limit. Your own pre-order conversions don't count."
            />
            <TextInput
              label="Pairs per mobile number per day"
              inputMode="numeric"
              value={f.max_pairs ?? ""}
              onChange={set("max_pairs")}
              error={errors.max_pairs}
              hint="Most pairs one number may order on the website in 24 hours, cancelled orders included. 0 = no limit."
            />
            <TextInput
              label="eSewa ID (customers pay to)"
              value={f.esewa ?? ""}
              onChange={set("esewa")}
              inputMode="tel"
            />
            <TextInput
              label="Khalti ID (customers pay to)"
              value={f.khalti ?? ""}
              onChange={set("khalti")}
              inputMode="tel"
            />
            <TextArea
              label="Bank / QR details"
              rows={3}
              value={f.bank ?? ""}
              onChange={set("bank")}
              placeholder="Bank name, account name, account number"
            />
          </div>
          <Toggle
            label="Email the owner about every new order"
            checked={orderEmail}
            onChange={setOrderEmail}
            disabled={readOnly}
            hint="Customers who give an email also get an “order received” email."
          />
        </Card>
        <Card title="Stock alerts">
          <div className="form-grid">
            <TextInput
              label="Default low-stock level (pairs)"
              inputMode="numeric"
              value={f.low_stock_default ?? ""}
              onChange={set("low_stock_default")}
              error={errors.low_stock_default}
              hint="New sizes start with this. Each size can have its own level."
            />
          </div>
          <Toggle
            label="9:00 AM email digest"
            checked={digest}
            onChange={setDigest}
            disabled={readOnly}
            hint="Every morning (Kathmandu time) the owner gets the list of low and sold-out sizes."
          />
        </Card>
        <Card title="What staff may do" action={<span className="muted small">You can always do both</span>}>
          <Toggle
            label="Sell below the list price"
            checked={staffDiscount}
            onChange={setStaffDiscount}
            disabled={readOnly}
            hint="In a quick sale. A reason is always required. Off: only you can give a lower price."
          />
          <Toggle
            label="Finish stock counts"
            checked={staffCounts}
            onChange={setStaffCounts}
            disabled={readOnly}
            hint="Finishing corrects stock to what was counted. Off: staff count, you finish."
          />
        </Card>
        <Card title="Accent colour" action={<span className="muted small">Studio and website</span>}>
          <div className="accent-row">
            {ACCENTS.map((c) => (
              <button
                key={c}
                type="button"
                className={cx("accent-swatch", f.accent_color?.toUpperCase() === c && "active")}
                style={{ background: c }}
                aria-label={`Use ${c}`}
                aria-pressed={f.accent_color?.toUpperCase() === c}
                onClick={() => setF({ ...f, accent_color: c })}
              />
            ))}
            <label className="accent-custom">
              <input
                type="color"
                value={f.accent_color ?? "#FF5A1F"}
                onChange={set("accent_color")}
                aria-label="Custom accent colour"
              />{" "}
              Custom
            </label>
          </div>
          {errors.accent_color && <p className="field-error">{errors.accent_color}</p>}
          <div className="accent-preview" style={{ ["--ps-accent" as string]: f.accent_color }}>
            <span className="ps-btn ps-btn--accent ps-btn--sm">Confirm sale</span>
            <span className="sale">{rs(1450000)}</span>
          </div>
        </Card>
      </fieldset>
      {errors.form && (
        <div className="form-alert" role="alert">
          {errors.form}
        </div>
      )}
      {readOnly ? (
        <p className="muted small">Only the owner can change shop settings.</p>
      ) : (
        <div className="form-actions">
          <span className="grow" />
          <Button type="submit" variant="accent" loading={busy}>
            Save settings
          </Button>
        </div>
      )}
    </form>
  );
}
