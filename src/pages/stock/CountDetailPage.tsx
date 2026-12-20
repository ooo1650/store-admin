import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle2, Download, FileSpreadsheet, Printer } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { download, get, post } from "../../api/client";
import { useShopSettings } from "../../api/queries";
import { useAuth } from "../../lib/auth";
import type { CountLine, StockCount } from "../../api/types";
import { ShoeThumb, Swatch } from "../../components/shoe";
import { Button, Card, cx, Empty, ErrorState, errorText, PageHeader, Skeleton, useToast } from "../../components/ui";
import { dateAdBs, plural, sizeLabel } from "../../lib/format";
import { STATUS } from "./CountsList";

export type Detail = StockCount & { lines: CountLine[] };

export function CountDetailPage() {
  const { id } = useParams();
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ["count", id], queryFn: () => get<Detail>(`/stock/counts/${id}/`) });
  const [values, setValues] = useState<Record<number, string>>({});
  const [saving, setSaving] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const { isOwner } = useAuth();
  const settings = useShopSettings();
  const canFinish = isOwner || settings.data?.staff_can_finish_counts !== false;
  const [finishing, setFinishing] = useState(false);
  const pending = useRef<Record<number, number | null>>({});
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    if (q.data)
      setValues(
        Object.fromEntries(
          q.data.lines.map((l) => [l.variant.id, l.counted_qty === null ? "" : String(l.counted_qty)]),
        ),
      );
  }, [q.data]);

  const flush = async () => {
    const batch = pending.current;
    pending.current = {};
    if (!Object.keys(batch).length) return;
    setSaving("saving");
    try {
      await post(`/stock/counts/${id}/record/`, { counts: batch });
      setSaving("saved");
    } catch {
      pending.current = { ...batch, ...pending.current };
      setSaving("error");
    }
  };
  const setCount = (vid: number, v: string) => {
    const clean = v.replace(/\D/g, "");
    setValues((s) => ({ ...s, [vid]: clean }));
    pending.current[vid] = clean === "" ? null : Number(clean);
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 600);
  };

  const groups = useMemo(() => {
    const g = new Map<
      string,
      { title: string; brand: string; image: CountLine["variant"]["image"]; hexes: string[]; lines: CountLine[] }
    >();
    for (const l of q.data?.lines ?? []) {
      const key = `${l.variant.article.id}-${l.variant.colourway.id}`;
      if (!g.has(key))
        g.set(key, {
          title: `${l.variant.article.name} · ${l.variant.colourway.name}`,
          brand: l.variant.article.brand,
          image: l.variant.image,
          hexes: l.variant.colourway.hexes,
          lines: [],
        });
      g.get(key)!.lines.push(l);
    }
    return [...g.values()];
  }, [q.data]);

  if (q.isPending)
    return (
      <div className="page">
        <Skeleton rows={5} height={80} />
      </div>
    );
  if (q.isError)
    return (
      <div className="page">
        <ErrorState error={q.error} retry={() => q.refetch()} />
      </div>
    );
  const c = q.data;
  const open = c.status === "open";
  const counted = Object.values(values).filter((v) => v !== "").length;
  const diffs = c.lines.filter(
    (l) =>
      values[l.variant.id] !== "" &&
      values[l.variant.id] !== undefined &&
      Number(values[l.variant.id]) !== l.expected_qty,
  );

  const finish = async () => {
    if (
      !confirm(
        `Finish count? ${plural(diffs.length, "size")} will be corrected to what you counted. Sizes left blank are not changed.`,
      )
    )
      return;
    setFinishing(true);
    clearTimeout(timer.current);
    await flush();
    try {
      const done = await post<Detail>(`/stock/counts/${id}/finish/`);
      qc.setQueryData(["count", id], done);
      ["counts", "stock-low", "stock-summary", "stock-variants", "movements", "dashboard", "articles"].forEach((k) =>
        qc.invalidateQueries({ queryKey: [k] }),
      );
      toast({ text: `Count finished: ${plural(done.progress.differences, "correction")}`, tone: "ok" });
    } catch (e) {
      toast({ text: errorText(e), tone: "error" });
    } finally {
      setFinishing(false);
    }
  };
  const cancel = async () => {
    if (!confirm("Cancel this count? Nothing will be changed.")) return;
    await post(`/stock/counts/${id}/cancel/`);
    q.refetch();
  };
  const exportAs = (fmt: "pdf" | "xlsx") =>
    download(`/stock/counts/${id}/?export=${fmt}`, `stock-count.${fmt}`).catch((e) =>
      toast({ text: errorText(e), tone: "error" }),
    );

  return (
    <div className="page count-page">
      <Link to="/stock?view=counts" className="link back-link no-print">
        <ArrowLeft size={16} aria-hidden /> Stock counts
      </Link>
      <PageHeader
        title={`Count C${String(c.id).padStart(4, "0")}`}
        meta={`${c.scope_label} · ${STATUS[c.status]}`}
        actions={
          <div className="no-print row-center">
            <Button variant="ghost" size="sm" icon={<Printer size={16} aria-hidden />} onClick={() => window.print()}>
              Print
            </Button>
            <Button variant="ghost" size="sm" icon={<Download size={16} aria-hidden />} onClick={() => exportAs("pdf")}>
              PDF
            </Button>
            <Button
              variant="ghost"
              size="sm"
              icon={<FileSpreadsheet size={16} aria-hidden />}
              onClick={() => exportAs("xlsx")}
            >
              Excel
            </Button>
          </div>
        }
      >
        <p className="muted small">
          Started {dateAdBs(c.started_at, c.started_at_bs)} by {c.started_by_name}
          {c.finished_at && ` · finished by ${c.finished_by_name}`}
        </p>
      </PageHeader>

      {open && (
        <div className="count-bar ps-card no-print">
          <span>
            <b>{counted}</b>/{c.lines.length} sizes counted · <b>{diffs.length}</b> differ
          </span>
          <span className="muted small" aria-live="polite">
            {saving === "saving"
              ? "Saving…"
              : saving === "saved"
                ? "Saved"
                : saving === "error"
                  ? "Not saved – check connection"
                  : ""}
          </span>
          <span className="grow" />
          <Button variant="ghost" size="sm" onClick={cancel}>
            Cancel count
          </Button>
          {canFinish ? (
            <Button variant="accent" loading={finishing} onClick={finish} icon={<CheckCircle2 size={18} aria-hidden />}>
              Finish count
            </Button>
          ) : (
            <span className="muted small">Counts are saved. The owner finishes the count.</span>
          )}
        </div>
      )}

      {c.status === "finished" ? (
        <Card title={`Difference report · ${plural(c.progress.differences, "size")}`}>
          {c.lines.filter((l) => l.difference).length === 0 ? (
            <Empty title="No differences" hint="The shelf matched the system for every counted size." />
          ) : (
            <div className="table-wrap">
              <table className="table print-table">
                <thead>
                  <tr>
                    <th>Shoe</th>
                    <th>Colour</th>
                    <th>Size</th>
                    <th>SKU</th>
                    <th className="num">System</th>
                    <th className="num">Counted</th>
                    <th className="num">Difference</th>
                  </tr>
                </thead>
                <tbody>
                  {c.lines
                    .filter((l) => l.difference)
                    .map((l) => (
                      <tr key={l.id}>
                        <td>
                          <span className="row-center">
                            <ShoeThumb image={l.variant.image} alt="" size="xs" />
                            {l.variant.article.brand} {l.variant.article.name}
                          </span>
                        </td>
                        <td>{l.variant.colourway.name}</td>
                        <td>{sizeLabel(l.variant.size_system, l.variant.size_label)}</td>
                        <td className="mono">{l.variant.sku}</td>
                        <td className="num">{l.expected_qty}</td>
                        <td className="num">{l.counted_qty}</td>
                        <td className={cx("num strong", (l.difference ?? 0) < 0 ? "neg" : "pos")}>
                          {(l.difference ?? 0) > 0 ? `+${l.difference}` : l.difference}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : (
        <ul className="count-groups">
          {groups.map((g) => (
            <li key={g.title} className="ps-card count-group">
              <div className="count-group-head">
                <ShoeThumb image={g.image} alt={g.title} size="sm" />
                <div>
                  <p className="muted small">{g.brand}</p>
                  <p className="strong">
                    <Swatch hexes={g.hexes} size={12} /> {g.title}
                  </p>
                </div>
              </div>
              <div className="count-sizes">
                {g.lines.map((l) => {
                  const v = values[l.variant.id] ?? "";
                  const diff = v === "" ? null : Number(v) - l.expected_qty;
                  return (
                    <label
                      key={l.id}
                      className={cx(
                        "count-cell",
                        diff !== null && (diff === 0 ? "count-cell--ok" : "count-cell--diff"),
                      )}
                    >
                      <span className="count-size">{l.variant.size_label}</span>
                      <span className="muted small">expect {l.expected_qty}</span>
                      <input
                        className="ps-input"
                        inputMode="numeric"
                        value={v}
                        disabled={!open}
                        placeholder="–"
                        aria-label={`Counted pairs for ${g.title} size ${l.variant.size_label}, expected ${l.expected_qty}`}
                        onChange={(e) => setCount(l.variant.id, e.target.value)}
                      />
                      {diff !== null && diff !== 0 && (
                        <span className="count-diff">{diff > 0 ? `+${diff}` : diff}</span>
                      )}
                    </label>
                  );
                })}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
