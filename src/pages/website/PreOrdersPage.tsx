import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, PackageCheck, Phone, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { ApiError, get, post } from "../../api/client";
import type { PreOrder, PreOrderSummary } from "../../api/website";
import {
  Button,
  Card,
  Empty,
  ErrorState,
  PageHeader,
  QueryState,
  Select,
  Sheet,
  Skeleton,
  Tabs,
  TextInput,
  cx,
  errorText,
  useToast,
} from "../../components/ui";
import { ago, dateOnly } from "../../lib/format";
import { WebsiteTabs } from "./shared";

const PROVINCES = [
  ["koshi", "Koshi"],
  ["madhesh", "Madhesh"],
  ["bagmati", "Bagmati"],
  ["gandaki", "Gandaki"],
  ["lumbini", "Lumbini"],
  ["karnali", "Karnali"],
  ["sudurpashchim", "Sudurpashchim"],
];
const VALLEY = new Set(["Kathmandu", "Lalitpur", "Bhaktapur"]);

export function PreOrdersPage() {
  const summary = useQuery({
    queryKey: ["website", "preorders", "summary"],
    queryFn: () => get<PreOrderSummary>("/website/preorders/summary/"),
  });
  const [status, setStatus] = useState<"open" | "converted" | "cancelled">("open");
  const [article, setArticle] = useState<number | null>(null);
  const list = useQuery({
    queryKey: ["website", "preorders", status, article],
    queryFn: () => get<PreOrder[]>(`/website/preorders/?status=${status}${article ? `&article=${article}` : ""}`),
  });
  const [converting, setConverting] = useState<PreOrder | null>(null);
  const [cancelling, setCancelling] = useState<PreOrder | null>(null);

  return (
    <div className="page">
      <PageHeader title="Website" />
      <WebsiteTabs />
      <p className="muted small" style={{ marginBottom: 16 }}>
        Customers reserve sizes of “Coming soon” shoes on the website. The counts below are what to order from the
        supplier. When the pairs arrive, receive them into stock, then convert each request into a normal order (it
        holds the pair, like a web order).
      </p>
      <QueryState
        q={summary}
        loading={<Skeleton rows={2} height={120} />}
        empty={(d) =>
          d.articles.length === 0 &&
          status === "open" &&
          !article && (
            <Empty
              icon={<CalendarClock size={22} aria-hidden />}
              title="No pre-order requests waiting"
              hint="Set a shoe to “Coming soon” with a release date: it appears on the website's Pre-order page with a countdown."
            />
          )
        }
      >
        {(d) => (
          <div className="preorder-grid">
            {d.articles.map((a) => (
              <Card
                key={a.article_id}
                className={cx(article === a.article_id && "card--picked")}
                title={
                  <>
                    {a.brand} {a.name}
                  </>
                }
                action={
                  <button
                    type="button"
                    className="link small"
                    onClick={() => setArticle(article === a.article_id ? null : a.article_id)}
                  >
                    {article === a.article_id ? "Show all" : "Show requests"}
                  </button>
                }
              >
                <p className="small muted">
                  {a.open} waiting{a.release_date ? ` · arriving ${dateOnly(a.release_date)}` : ""}
                  {a.status !== "coming_soon" ? " · now in the shop" : ""}
                </p>
                <table className="table" style={{ marginTop: 8 }}>
                  <thead>
                    <tr>
                      <th>Colour</th>
                      <th>Size</th>
                      <th className="text-right">To buy</th>
                      <th className="text-right">In stock</th>
                    </tr>
                  </thead>
                  <tbody>
                    {a.sizes.map((s) => (
                      <tr key={s.variant_id}>
                        <td>{s.colour}</td>
                        <td>{s.size}</td>
                        <td className="text-right strong">{s.requests}</td>
                        <td className={cx("text-right", s.available >= s.requests ? "pos" : "muted")}>{s.available}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            ))}
          </div>
        )}
      </QueryState>
      <div style={{ height: 24 }} />
      <Tabs
        label="Pre-order requests"
        value={status}
        onChange={setStatus}
        tabs={[
          { id: "open", label: "Waiting", count: summary.data?.open },
          { id: "converted", label: "Converted", count: summary.data?.converted },
          { id: "cancelled", label: "Cancelled" },
        ]}
      />
      <QueryState
        q={list}
        loading={<Skeleton rows={3} height={64} />}
        empty={(d) => d.length === 0 && <Empty title={status === "open" ? "Nobody waiting" : "Nothing here yet"} />}
      >
        {(d) => (
          <ul className="simple-list">
            {d.map((r) => (
              <li key={r.id} className="promo-row">
                <div className="grow" style={{ minWidth: 0 }}>
                  <b>{r.full_name}</b> ·{" "}
                  <a className="link" href={`tel:${r.phone}`}>
                    <Phone size={14} aria-hidden /> {r.phone}
                  </a>
                  <p className="small">
                    {r.article_name} · {r.colour} · <b>{r.size}</b>
                  </p>
                  <p className="small muted">
                    PR-{String(r.id).padStart(5, "0")} · {ago(r.created_at)}
                    {r.note ? ` · “${r.note}”` : ""}
                    {r.status === "converted" && r.order_id && (
                      <>
                        {" "}
                        ·{" "}
                        <Link className="link" to={`/orders/${r.order_id}`}>
                          Order {r.order_number}
                        </Link>
                      </>
                    )}
                    {r.status === "cancelled" && ` · ${r.cancel_reason}`}
                    {r.handled_by_name ? ` · ${r.handled_by_name}` : ""}
                  </p>
                </div>
                {r.status === "open" && (
                  <div className="form-actions">
                    <Button
                      size="sm"
                      variant="accent"
                      icon={<PackageCheck size={16} aria-hidden />}
                      onClick={() => setConverting(r)}
                      title={r.available > 0 ? "" : "No pair available yet"}
                    >
                      Convert to order
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={<X size={16} aria-hidden />}
                      onClick={() => setCancelling(r)}
                    >
                      Cancel
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </QueryState>
      {converting && <ConvertSheet req={converting} onClose={() => setConverting(null)} />}
      {cancelling && <CancelSheet req={cancelling} onClose={() => setCancelling(null)} />}
    </div>
  );
}

function ConvertSheet({ req, onClose }: { req: PreOrder; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const prefill = useQuery({
    queryKey: ["preorder-prefill", req.id],
    queryFn: () => get<Record<string, string>>(`/website/preorders/${req.id}/prefill/`),
  });
  const [f, setF] = useState({
    province: "bagmati",
    district: "",
    city: "",
    ward: "",
    street: "",
    zone: "inside_valley",
    payment_method: "cod",
    delivery_note: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ order_id: number; order_number: string } | null>(null);
  useEffect(() => {
    if (prefill.data) setF((x) => ({ ...x, ...Object.fromEntries(Object.entries(prefill.data).filter(([, v]) => v)) }));
  }, [prefill.data]);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) =>
    setF((x) => {
      const n = { ...x, [k]: e.target.value };
      if (k === "district") n.zone = VALLEY.has(e.target.value.trim()) ? "inside_valley" : "outside_valley";
      return n;
    });
  const go = async () => {
    setBusy(true);
    setErrors({});
    try {
      const r = await post<{ order_id: number; order_number: string }>(`/website/preorders/${req.id}/convert/`, f);
      setDone(r);
      qc.invalidateQueries({ queryKey: ["website", "preorders"] });
      qc.invalidateQueries({ queryKey: ["orders"] });
    } catch (e) {
      if (e instanceof ApiError) setErrors(e.fields);
      toast({ text: errorText(e), tone: "error" });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet
      open
      onClose={onClose}
      title="Convert to order"
      footer={
        done ? (
          <div className="form-actions">
            <Link className="ps-btn ps-btn--accent" to={`/orders/${done.order_id}`}>
              Open order {done.order_number}
            </Link>
            <Button variant="ghost" onClick={onClose}>
              Close
            </Button>
          </div>
        ) : (
          <div className="form-actions">
            <Button variant="accent" loading={busy} onClick={go}>
              Create order and hold the pair
            </Button>
          </div>
        )
      }
    >
      {done ? (
        <p className="form-alert form-alert--ok">
          Order <b>{done.order_number}</b> created for {req.full_name}. One pair of {req.size} is held. Confirm it from
          Orders as usual.
        </p>
      ) : (
        <div className="stack">
          <p>
            <b>{req.full_name}</b> · {req.phone}
            <br />
            <span className="small">
              {req.article_name} · {req.colour} · {req.size}
            </span>
          </p>
          {req.available < 1 && (
            <p className="form-alert form-alert--warn">
              No pair of this size is available yet. Receive the stock first (Stock → Receive).
            </p>
          )}
          {prefill.isError && <ErrorState compact error={prefill.error} />}
          <p className="small muted">
            Confirm the delivery address on the phone.{" "}
            {prefill.data && Object.keys(prefill.data).length ? "Filled in from their last order." : ""}
          </p>
          <div className="form-grid">
            <Select label="Province" value={f.province} error={errors.province} onChange={set("province")}>
              {PROVINCES.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </Select>
            <TextInput label="District" value={f.district} error={errors.district} onChange={set("district")} />
            <TextInput label="City / municipality" value={f.city} error={errors.city} onChange={set("city")} />
            <TextInput label="Ward / area" value={f.ward} onChange={set("ward")} />
            <TextInput
              label="Street / landmark"
              className="span-all"
              value={f.street}
              error={errors.street}
              onChange={set("street")}
            />
            <Select label="Delivery" value={f.zone} onChange={set("zone")}>
              <option value="inside_valley">Inside the valley</option>
              <option value="outside_valley">Outside the valley</option>
            </Select>
            <Select label="Payment" value={f.payment_method} onChange={set("payment_method")}>
              <option value="cod">Cash on delivery</option>
              <option value="esewa">eSewa</option>
              <option value="khalti">Khalti</option>
              <option value="bank">Bank / QR</option>
            </Select>
          </div>
          <TextInput label="Note" value={f.delivery_note} onChange={set("delivery_note")} placeholder={req.note} />
        </div>
      )}
    </Sheet>
  );
}

function CancelSheet({ req, onClose }: { req: PreOrder; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try {
      await post(`/website/preorders/${req.id}/cancel/`, { reason });
      qc.invalidateQueries({ queryKey: ["website", "preorders"] });
      onClose();
    } catch (e) {
      toast({ text: errorText(e), tone: "error" });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet
      open
      onClose={onClose}
      title="Cancel pre-order request"
      footer={
        <Button variant="danger" loading={busy} disabled={!reason.trim()} onClick={go}>
          Cancel request
        </Button>
      }
    >
      <div className="stack">
        <p>
          {req.full_name} · {req.article_name} · {req.size}
        </p>
        <TextInput
          label="Reason"
          required
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Customer no longer wants it"
        />
      </div>
    </Sheet>
  );
}
