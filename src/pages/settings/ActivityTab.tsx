import { useQuery } from "@tanstack/react-query";
import { History } from "lucide-react";
import { useState } from "react";
import { get, qs, type Page } from "../../api/client";
import type { AuditEntry } from "../../api/types";
import { Button, Card, cx, Empty, ErrorState, Skeleton } from "../../components/ui";
import { dateAdBs, time } from "../../lib/format";

export function ActivityTab() {
  const [page, setPage] = useState(1);
  const q = useQuery({
    queryKey: ["audit", page],
    queryFn: () => get<Page<AuditEntry>>(`/audit/${qs({ page, page_size: 40 })}`),
    placeholderData: (p) => p,
  });
  const verb: Record<string, string> = { create: "created", update: "changed", delete: "deleted", action: "" };
  return (
    <Card title="Activity log" action={<span className="muted small">Every create, edit and delete</span>}>
      {q.isPending ? (
        <Skeleton rows={6} height={44} />
      ) : q.isError ? (
        <ErrorState error={q.error} retry={() => q.refetch()} />
      ) : q.data.results.length === 0 ? (
        <Empty icon={<History size={22} aria-hidden />} title="No activity yet" />
      ) : (
        <>
          <ul className="audit">
            {q.data.results.map((a) => (
              <li key={a.id}>
                <span className={cx("audit-dot", `audit-dot--${a.action}`)} aria-hidden />
                <span className="grow">
                  <b>{a.user_name}</b> {a.summary || `${verb[a.action]} ${a.model.split(".")[1]} ${a.object_repr}`}
                  {a.action === "update" && Object.keys(a.changes).length > 0 && (
                    <span className="block muted small">
                      {Object.entries(a.changes)
                        .slice(0, 4)
                        .map(([k, v]) => {
                          const [from, to] = v as [unknown, unknown];
                          return `${k.replace(/_/g, " ")}: ${String(from ?? "–")} → ${String(to ?? "–")}`;
                        })
                        .join(" · ")}
                    </span>
                  )}
                </span>
                <span className="muted small text-right">
                  {time(a.created_at)}
                  <span className="block">{dateAdBs(a.created_at, a.created_at_bs)}</span>
                </span>
              </li>
            ))}
          </ul>
          <div className="pager">
            <Button size="sm" variant="ghost" disabled={!q.data.previous} onClick={() => setPage(page - 1)}>
              Newer
            </Button>
            <Button size="sm" variant="ghost" disabled={!q.data.next} onClick={() => setPage(page + 1)}>
              Older
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}
