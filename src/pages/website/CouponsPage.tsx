import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, TicketPercent, Trash2 } from "lucide-react";
import { useState } from "react";
import { ApiError, del, get, patch, post } from "../../api/client";
import { useShopSettings } from "../../api/queries";
import type { ShopSettings } from "../../api/types";
import type { Coupon } from "../../api/website";
import {
  Button,
  Card,
  Empty,
  PageHeader,
  QueryState,
  Select,
  Sheet,
  Skeleton,
  TextInput,
  Toggle,
  errorText,
  useToast,
} from "../../components/ui";
import { useAuth } from "../../lib/auth";
import { rs, toPaisa, toRupeeInput } from "../../lib/format";
import { LiveChip, ScheduleFields, WebsiteTabs } from "./shared";

const KEY = ["website", "coupons"];

export function CouponsPage() {
  const { isOwner } = useAuth();
  const q = useQuery({ queryKey: KEY, queryFn: () => get<Coupon[]>("/website/coupons/") });
  const settings = useShopSettings();
  const qc = useQueryClient();
  const toast = useToast();
  const [editing, setEditing] = useState<Coupon | "new" | null>(null);
  const on = !!settings.data?.coupons_enabled;
  const toggle = async (v: boolean) => {
    try {
      const s = await patch<ShopSettings>("/settings/", { coupons_enabled: v });
      qc.setQueryData(["settings"], s);
      toast({ text: v ? "Coupon box is now on the checkout page." : "Coupons switched off.", tone: "ok" });
    } catch (e) {
      toast({ text: errorText(e), tone: "error" });
    }
  };
  return (
    <div className="page">
      <PageHeader
        title="Website"
        actions={
          isOwner && (
            <Button variant="accent" icon={<Plus size={18} aria-hidden />} onClick={() => setEditing("new")}>
              New coupon
            </Button>
          )
        }
      />
      <WebsiteTabs />
      <Card>
        <Toggle
          label="Coupons at checkout"
          checked={on}
          disabled={!isOwner || settings.isPending}
          onChange={toggle}
          hint={
            on
              ? "Customers see a coupon box at checkout. Every code is checked on the server when the order is placed."
              : "Off: no coupon box at checkout and no code works."
          }
        />
      </Card>
      <div style={{ height: 16 }} />
      <QueryState
        q={q}
        loading={<Skeleton rows={3} height={64} />}
        empty={(d) =>
          d.length === 0 && (
            <Empty
              icon={<TicketPercent size={22} aria-hidden />}
              title="No coupons yet"
              hint={
                isOwner
                  ? "e.g. DASHAIN10: 10% off orders over Rs 5,000, one per mobile number."
                  : "Only the Owner can create coupons."
              }
              action={
                isOwner ? (
                  <Button variant="accent" onClick={() => setEditing("new")}>
                    New coupon
                  </Button>
                ) : undefined
              }
            />
          )
        }
      >
        {(d) => (
          <div className="table-wrap">
            <table className="table table--stack">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Discount</th>
                  <th>Min. order</th>
                  <th>Used</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {d.map((c) => (
                  <tr key={c.id}>
                    <td>
                      {isOwner ? (
                        <button type="button" className="link strong mono" onClick={() => setEditing(c)}>
                          {c.code}
                        </button>
                      ) : (
                        <b className="mono">{c.code}</b>
                      )}
                      {c.note && <div className="small muted">{c.note}</div>}
                    </td>
                    <td data-label="Discount">
                      {c.kind === "percent" ? `${c.percent}% off` : `${rs(c.amount_paisa)} off`}
                    </td>
                    <td data-label="Min. order">{c.min_order_paisa ? rs(c.min_order_paisa) : "–"}</td>
                    <td data-label="Used">
                      {c.used}
                      {c.usage_limit !== null ? ` / ${c.usage_limit}` : ""}
                      {c.one_per_phone && <div className="small muted">1 per phone</div>}
                    </td>
                    <td data-label="Status">
                      <LiveChip state={c.live_state} starts={c.starts_at} ends={c.ends_at} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </QueryState>
      {editing && <CouponEditor item={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function CouponEditor({ item, onClose }: { item: Coupon | null; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [f, setF] = useState({
    code: item?.code ?? "",
    kind: item?.kind ?? ("percent" as Coupon["kind"]),
    percent: String(item?.percent ?? 10),
    amount: toRupeeInput(item?.amount_paisa ?? 50000),
    min: toRupeeInput(item?.min_order_paisa || null),
    limit: item?.usage_limit?.toString() ?? "",
    one_per_phone: item?.one_per_phone ?? true,
    note: item?.note ?? "",
    is_active: item?.is_active ?? true,
    starts_at: item?.starts_at ?? null,
    ends_at: item?.ends_at ?? null,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));
  const save = async () => {
    setBusy(true);
    setErrors({});
    const body = {
      code: f.code,
      kind: f.kind,
      percent: f.kind === "percent" ? Number(f.percent) : null,
      amount_paisa: f.kind === "fixed" ? toPaisa(f.amount) : null,
      min_order_paisa: toPaisa(f.min) ?? 0,
      usage_limit: f.limit ? Number(f.limit) : null,
      one_per_phone: f.one_per_phone,
      note: f.note,
      is_active: f.is_active,
      starts_at: f.starts_at,
      ends_at: f.ends_at,
    };
    try {
      if (item) await patch(`/website/coupons/${item.id}/`, body);
      else await post("/website/coupons/", body);
      qc.invalidateQueries({ queryKey: KEY });
      toast({ text: "Coupon saved", tone: "ok" });
      onClose();
    } catch (e) {
      if (e instanceof ApiError) setErrors(e.fields);
      toast({ text: errorText(e), tone: "error" });
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!item || !confirm(`Delete coupon ${item.code}?`)) return;
    try {
      await del(`/website/coupons/${item.id}/`);
      qc.invalidateQueries({ queryKey: KEY });
      onClose();
    } catch (e) {
      toast({ text: errorText(e), tone: "error" });
    }
  };
  return (
    <Sheet
      open
      onClose={onClose}
      title={item ? `Coupon ${item.code}` : "New coupon"}
      footer={
        <div className="form-actions">
          <Button variant="accent" loading={busy} onClick={save}>
            Save
          </Button>
          {item && (
            <Button variant="danger" icon={<Trash2 size={16} aria-hidden />} onClick={remove}>
              Delete
            </Button>
          )}
        </div>
      }
    >
      <div className="stack">
        <TextInput
          label="Code"
          required
          value={f.code}
          error={errors.code}
          onChange={(e) => set({ code: e.target.value.toUpperCase().replace(/\s/g, "") })}
          placeholder="DASHAIN10"
          hint="Letters and numbers. Customers can type it in any case."
          className="mono"
        />
        <div className="form-grid">
          <Select label="Type" value={f.kind} onChange={(e) => set({ kind: e.target.value as Coupon["kind"] })}>
            <option value="percent">% off</option>
            <option value="fixed">Fixed amount off</option>
          </Select>
          {f.kind === "percent" ? (
            <TextInput
              label="Percent off"
              type="number"
              min={1}
              max={90}
              value={f.percent}
              error={errors.percent}
              onChange={(e) => set({ percent: e.target.value })}
            />
          ) : (
            <TextInput
              label="Amount off (Rs)"
              inputMode="decimal"
              value={f.amount}
              error={errors.amount_paisa}
              onChange={(e) => set({ amount: e.target.value })}
            />
          )}
          <TextInput
            label="Minimum order (Rs)"
            inputMode="decimal"
            value={f.min}
            placeholder="No minimum"
            onChange={(e) => set({ min: e.target.value })}
            hint="Shoes only, before delivery"
          />
          <TextInput
            label="Total uses allowed"
            type="number"
            min={1}
            value={f.limit}
            placeholder="Unlimited"
            onChange={(e) => set({ limit: e.target.value })}
            hint="Cancelled orders give their use back"
          />
        </div>
        <Toggle
          label="One use per mobile number"
          checked={f.one_per_phone}
          onChange={(v) => set({ one_per_phone: v })}
        />
        <TextInput
          label="Note (staff only)"
          maxLength={200}
          value={f.note}
          onChange={(e) => set({ note: e.target.value })}
        />
        <ScheduleFields value={f} onChange={(v) => set(v)} errors={errors} />
        <p className="small muted">
          The discount comes off the shoes, never the delivery charge, and never below Rs 0.
        </p>
      </div>
    </Sheet>
  );
}
