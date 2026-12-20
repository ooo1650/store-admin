import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ArrowLeft, Search, ShieldBan, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { get, type Page, qs } from "../../api/client";
import type { CustomerBrief } from "../../api/types";
import { Button, Card, cx, Empty, PageHeader, QueryState, Skeleton } from "../../components/ui";
import { plural, rs } from "../../lib/format";

export function CustomersPage() {
  const [sp, setSp] = useSearchParams();
  const [term, setTerm] = useState(sp.get("q") ?? "");
  const blocked = sp.get("blocked") === "1";
  const page = sp.get("page") ?? "1";
  useEffect(() => {
    const t = setTimeout(() => {
      const next = new URLSearchParams(sp);
      if (term.trim()) next.set("q", term.trim());
      else next.delete("q");
      if (next.toString() !== sp.toString()) {
        next.delete("page");
        setSp(next, { replace: true });
      }
    }, 300);
    return () => clearTimeout(t);
  }, [term]); // eslint-disable-line react-hooks/exhaustive-deps
  const params = { q: sp.get("q") ?? "", blocked: blocked ? "1" : "", page };
  const q = useQuery({
    queryKey: ["customers", params],
    queryFn: () => get<Page<CustomerBrief>>(`/customers/${qs({ ...params, page_size: 40 })}`),
    placeholderData: keepPreviousData,
  });
  const setPage = (n: number) => {
    const next = new URLSearchParams(sp);
    next.set("page", String(n));
    setSp(next);
  };
  return (
    <div className="page page--narrow">
      <Link to="/orders" className="back-link">
        <ArrowLeft size={16} aria-hidden /> Orders
      </Link>
      <PageHeader title="Customers" meta="From website orders" />
      <div className="filters">
        <label className="search-box grow">
          <Search size={18} aria-hidden />
          <span className="sr-only">Search customers</span>
          <input
            className="ps-input search-input"
            type="search"
            placeholder="Name, phone or city"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
          />
        </label>
        <button
          type="button"
          className="ps-chip chip-lg"
          aria-pressed={blocked}
          onClick={() => {
            const next = new URLSearchParams(sp);
            if (blocked) next.delete("blocked");
            else next.set("blocked", "1");
            next.delete("page");
            setSp(next);
          }}
        >
          <ShieldBan size={16} aria-hidden /> Blocked only
        </button>
      </div>
      <QueryState
        q={q}
        loading={<Skeleton rows={6} height={64} />}
        empty={(d) =>
          d.count === 0 && (
            <Empty
              icon={<Users size={22} aria-hidden />}
              title={params.q || blocked ? "No customers match" : "No customers yet"}
              hint="Customers are added automatically when they order on the website."
            />
          )
        }
      >
        {(d) => (
          <Card>
            <ul className="simple-list">
              {d.results.map((c) => (
                <li key={c.id}>
                  <Link to={`/customers/${c.id}`} className={cx("simple-row", c.is_blocked && "row-off")}>
                    <span className="avatar" aria-hidden>
                      {c.full_name.slice(0, 1)}
                    </span>
                    <span className="grow">
                      <b>{c.full_name}</b>
                      {c.is_blocked && (
                        <span className="status-chip status-chip--off" style={{ marginLeft: 8 }}>
                          Blocked
                        </span>
                      )}
                      <br />
                      <span className="muted small">
                        {c.phone} · {c.city || "–"}
                      </span>
                    </span>
                    <span className="text-right">
                      <b className="ps-num">{rs(c.spent_paisa ?? 0)}</b>
                      <br />
                      <span className="muted small">{plural(c.orders_count, "order")}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            {(d.next || d.previous) && (
              <div className="pager">
                <Button variant="ghost" size="sm" disabled={!d.previous} onClick={() => setPage(Number(page) - 1)}>
                  Previous
                </Button>
                <span className="muted small">
                  Page {page} of {Math.ceil(d.count / 40)}
                </span>
                <Button variant="ghost" size="sm" disabled={!d.next} onClick={() => setPage(Number(page) + 1)}>
                  Next
                </Button>
              </div>
            )}
          </Card>
        )}
      </QueryState>
    </div>
  );
}
