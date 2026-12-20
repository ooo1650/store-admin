import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Download, Upload } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { ApiError, download, upload } from "../../api/client";
import { Button, Card, cx, errorText, PageHeader, useToast } from "../../components/ui";
import { useAuth } from "../../lib/auth";
import { plural } from "../../lib/format";

export type ImportResult = {
  ok: boolean;
  dry_run: boolean;
  error?: string;
  summary: {
    rows: number;
    brands_new: number;
    articles_new: number;
    colourways_new: number;
    sizes_new: number;
    skipped: number;
    errors: number;
    opening_pairs: number;
  };
  rows: {
    row: number;
    sku: string;
    article: string;
    brand: string;
    colour: string;
    size: string;
    status: "new" | "skip" | "error";
    message: string;
  }[];
};

export function ImportPage() {
  const { isOwner } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = async (dry: boolean) => {
    if (!file) return;
    setBusy(true);
    setError("");
    const fd = new FormData();
    fd.append("file", file);
    fd.append("dry_run", dry ? "true" : "false");
    try {
      const r = await upload<ImportResult>("/import/articles/", fd);
      setResult(r);
      if (!dry && r.ok) {
        toast({ text: `Imported ${r.summary.sizes_new} sizes and ${r.summary.opening_pairs} pairs`, tone: "ok" });
        ["articles", "stock-low", "stock-summary", "brands", "dashboard"].forEach((k) =>
          qc.invalidateQueries({ queryKey: [k] }),
        );
      }
    } catch (e) {
      if (e instanceof ApiError && e.data.rows) setResult(e.data as unknown as ImportResult);
      else setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page">
      <Link to="/stock" className="link back-link">
        <ArrowLeft size={16} aria-hidden /> Stock
      </Link>
      <PageHeader title="Import from Excel" />
      <div className="stack">
        <Card title="1 · Fill the template">
          <p className="muted">
            One row per size: brand, article, category, gender, colour, size system, size, SKU, barcode, price, cost,
            opening qty. Existing SKUs are skipped, so re-importing a file is safe.
          </p>
          <Button
            variant="ghost"
            icon={<Download size={18} aria-hidden />}
            onClick={() =>
              download("/import/template/", "premium-shoe-import-template.xlsx").catch((e) =>
                toast({ text: errorText(e), tone: "error" }),
              )
            }
          >
            Download template
          </Button>
        </Card>
        <Card title="2 · Preview, then import">
          {!isOwner ? (
            <p className="form-alert form-alert--warn">
              Only the owner can import (it sets cost prices and opening stock).
            </p>
          ) : (
            <>
              <label className="dropzone">
                <Upload size={24} aria-hidden />
                <span>
                  {file ? (
                    <b>{file.name}</b>
                  ) : (
                    <>
                      <b>Choose an .xlsx file</b> · up to 5 MB
                    </>
                  )}
                </span>
                <input
                  type="file"
                  accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  className="sr-only"
                  onChange={(e) => {
                    setFile(e.target.files?.[0] ?? null);
                    setResult(null);
                  }}
                />
              </label>
              <div className="form-actions">
                <Button variant="ghost" disabled={!file} loading={busy && !result} onClick={() => run(true)}>
                  Preview
                </Button>
                <Button
                  variant="accent"
                  disabled={!result?.dry_run || !result.ok || result.summary.sizes_new === 0}
                  loading={busy && !!result}
                  onClick={() => run(false)}
                >
                  Import {result?.summary.sizes_new ?? ""} sizes
                </Button>
              </div>
            </>
          )}
          {error && (
            <div className="form-alert" role="alert">
              {error}
            </div>
          )}
          {result?.error && (
            <div className="form-alert" role="alert">
              {result.error}
            </div>
          )}
          {result && !result.error && (
            <>
              <p className={cx("form-alert", result.ok ? "form-alert--ok" : "")} role="status">
                {result.dry_run ? "Preview (nothing saved yet): " : result.ok ? "Imported: " : "Nothing imported: "}
                {result.summary.articles_new} new articles, {result.summary.colourways_new} colours,{" "}
                {result.summary.sizes_new} sizes, {result.summary.opening_pairs} opening pairs
                {result.summary.skipped > 0 && `, ${result.summary.skipped} skipped`}
                {result.summary.errors > 0 &&
                  `, ${plural(result.summary.errors, "row")} with errors. Fix them and preview again`}
                .
              </p>
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Row</th>
                      <th>Shoe</th>
                      <th>Colour</th>
                      <th>Size</th>
                      <th>SKU</th>
                      <th>Result</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.rows.map((r) => (
                      <tr key={r.row} className={cx(r.status === "error" && "row-error")}>
                        <td className="num">{r.row}</td>
                        <td>
                          {r.brand} {r.article}
                        </td>
                        <td>{r.colour}</td>
                        <td>{r.size}</td>
                        <td className="mono">{r.sku}</td>
                        <td>
                          <span
                            className={cx(
                              "ps-badge",
                              r.status === "new"
                                ? "ps-badge--in"
                                : r.status === "skip"
                                  ? "ps-badge--out"
                                  : "ps-badge--danger",
                            )}
                          >
                            {r.status}
                          </span>{" "}
                          <span className="small">{r.message}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
