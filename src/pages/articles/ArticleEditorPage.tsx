import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, PackagePlus } from "lucide-react";
import { Link, useParams, useSearchParams } from "react-router";
import { get } from "../../api/client";
import type { ArticleDetail } from "../../api/types";
import { MovementList } from "../../components/Movements";
import { ShoeThumb } from "../../components/shoe";
import { Card, ErrorState, PageHeader, Skeleton, Tabs } from "../../components/ui";
import { rs } from "../../lib/format";
import { STATUS_LABEL } from "../../lib/labels";
import { ColoursTab } from "./editor/ColoursTab";
import { DetailsForm } from "./editor/DetailsForm";
import { SizesTab } from "./editor/SizesTab";
import { WebsiteTab } from "./editor/WebsiteTab";

export type Tab = "details" | "colours" | "sizes" | "website" | "history";

export function ArticleEditorPage() {
  const { id } = useParams();
  const isNew = !id || id === "new";
  const [sp, setSp] = useSearchParams();
  const tab = (sp.get("tab") as Tab) || "details";
  const q = useQuery({
    queryKey: ["article", Number(id)],
    queryFn: () => get<ArticleDetail>(`/articles/${id}/`),
    enabled: !isNew,
  });

  if (isNew) {
    return (
      <div className="page page--narrow">
        <Link to="/articles" className="link back-link">
          <ArrowLeft size={16} aria-hidden /> Articles
        </Link>
        <PageHeader title="New article" />
        <Card>
          <DetailsForm />
        </Card>
      </div>
    );
  }
  if (q.isPending)
    return (
      <div className="page">
        <Skeleton rows={4} height={90} />
      </div>
    );
  if (q.isError)
    return (
      <div className="page">
        <ErrorState error={q.error} retry={() => q.refetch()} />
      </div>
    );
  const a = q.data;
  const main = a.images.find((i) => i.is_main) ?? a.images[0];
  const sizes = a.colourways.reduce((n, c) => n + c.variants.length, 0);
  const pairs = a.colourways.reduce((n, c) => n + c.variants.reduce((m, v) => m + v.quantity_on_hand, 0), 0);

  return (
    <div className="page">
      <Link to="/articles" className="link back-link">
        <ArrowLeft size={16} aria-hidden /> Articles
      </Link>
      <div className="editor-head">
        <ShoeThumb image={main?.urls} alt={a.name} size="md" />
        <div className="grow">
          <h1 className="ps-display page-title">{a.name}</h1>
          <p className="muted small">
            {a.brand_name} · {a.category_name} · {STATUS_LABEL[a.status]} · {rs(a.price_paisa)} · {a.colourways.length}{" "}
            colours · {sizes} sizes · {pairs} pairs in stock
          </p>
        </div>
        <Link to={`/stock/receive?article=${a.id}`} className="ps-btn ps-btn--ghost">
          <PackagePlus size={18} aria-hidden /> Receive
        </Link>
      </div>
      <Tabs
        label="Article sections"
        value={tab}
        onChange={(t) => setSp({ tab: t }, { replace: true })}
        tabs={[
          { id: "details", label: "Details" },
          { id: "colours", label: "Colourways & photos", count: a.colourways.length },
          { id: "sizes", label: "Sizes & stock", count: sizes },
          { id: "website", label: "Website" },
          { id: "history", label: "History" },
        ]}
      />
      <div className="tab-panel" role="tabpanel">
        {tab === "details" && (
          <Card>
            <DetailsForm article={a} />
          </Card>
        )}
        {tab === "colours" && <ColoursTab article={a} />}
        {tab === "sizes" && <SizesTab article={a} />}
        {tab === "website" && <WebsiteTab article={a} />}
        {tab === "history" && (
          <Card title="Every stock movement for this article">
            <MovementList filters={{ article: a.id }} />
          </Card>
        )}
      </div>
    </div>
  );
}
