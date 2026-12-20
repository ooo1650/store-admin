import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Phone } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { get, patch } from "../../api/client";
import type { Customer } from "../../api/types";
import { OrderRow } from "../../components/OrderRow";
import {
  Button,
  Card,
  Empty,
  ErrorState,
  errorText,
  PageHeader,
  Skeleton,
  TextArea,
  TextInput,
  Toggle,
  useToast,
} from "../../components/ui";
import { dateAdBs, plural, rs } from "../../lib/format";
import { telHref } from "../../lib/orders";

export function CustomerDetailPage() {
  const { id } = useParams();
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ["customer", id], queryFn: () => get<Customer>(`/customers/${id}/`) });
  const [f, setF] = useState({ full_name: "", email: "", notes: "", is_blocked: false, blocked_reason: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (q.data)
      setF({
        full_name: q.data.full_name,
        email: q.data.email,
        notes: q.data.notes,
        is_blocked: q.data.is_blocked,
        blocked_reason: q.data.blocked_reason,
      });
  }, [q.data]);
  if (q.isPending)
    return (
      <div className="page page--narrow">
        <Skeleton rows={4} height={96} />
      </div>
    );
  if (q.isError)
    return (
      <div className="page page--narrow">
        <ErrorState error={q.error} retry={() => q.refetch()} />
      </div>
    );
  const c = q.data;
  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const d = await patch<Customer>(`/customers/${id}/`, f);
      qc.setQueryData(["customer", id], { ...c, ...d });
      void qc.invalidateQueries({ queryKey: ["customers"] });
      toast({
        text: f.is_blocked ? "Saved. The website will refuse new orders from this number." : "Customer saved",
        tone: "ok",
      });
      setErrors({});
    } catch (err) {
      setErrors({ form: errorText(err) });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="page page--narrow">
      <Link to="/customers" className="back-link">
        <ArrowLeft size={16} aria-hidden /> Customers
      </Link>
      <PageHeader
        title={c.full_name}
        meta={`First order ${dateAdBs(c.first_order_at ?? c.created_at)}`}
        actions={
          <a href={telHref(c.phone)} className="ps-btn ps-btn--accent">
            <Phone size={18} aria-hidden /> {c.phone}
          </a>
        }
      >
        <p className="muted" style={{ marginTop: 6 }}>
          {plural(c.orders_count, "order")} · {rs(c.spent_paisa ?? 0)} spent (confirmed and delivered orders)
        </p>
      </PageHeader>
      <div className="stack">
        <Card title="Notes and blocking">
          <form onSubmit={save} className="stack" noValidate>
            <div className="form-grid">
              <TextInput label="Name" value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} />
              <TextInput
                label="Email"
                type="email"
                value={f.email}
                onChange={(e) => setF({ ...f, email: e.target.value })}
              />
            </div>
            <p className="muted small">
              {[c.street, c.ward, c.city, c.district].filter(Boolean).join(", ") || "No address yet"}
              {c.alt_phone && ` · alt ${c.alt_phone}`}
            </p>
            <TextArea
              label="Internal notes"
              rows={3}
              value={f.notes}
              onChange={(e) => setF({ ...f, notes: e.target.value })}
              hint="Only your team sees this, e.g. “prefers evening delivery”."
            />
            <Toggle
              label="Block this number"
              checked={f.is_blocked}
              onChange={(v) => setF({ ...f, is_blocked: v })}
              hint="For fake or abusive orders. The website will ask them to call the shop instead."
            />
            {f.is_blocked && (
              <TextInput
                label="Why blocked"
                value={f.blocked_reason}
                onChange={(e) => setF({ ...f, blocked_reason: e.target.value })}
              />
            )}
            {errors.form && (
              <div className="form-alert" role="alert">
                {errors.form}
              </div>
            )}
            <div className="form-actions">
              <span className="grow" />
              <Button type="submit" variant="accent" loading={busy}>
                Save
              </Button>
            </div>
          </form>
        </Card>
        <Card title="Orders">
          {c.orders && c.orders.length ? (
            <ul className="order-list">
              {c.orders.map((o) => (
                <li key={o.id}>
                  <OrderRow o={o} />
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="No orders" />
          )}
        </Card>
      </div>
    </div>
  );
}
