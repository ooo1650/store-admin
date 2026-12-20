import { ClipboardList, Globe } from "lucide-react";
import { Empty, PageHeader } from "../components/ui";

export function ComingSoonPage({ title, phase, kind }: { title: string; phase: string; kind: "orders" | "website" }) {
  return (
    <div className="page">
      <PageHeader title={title} meta={phase} />
      <Empty
        icon={kind === "orders" ? <ClipboardList size={22} aria-hidden /> : <Globe size={22} aria-hidden />}
        title={kind === "orders" ? "Website orders arrive in Phase 2" : "The public website arrives in Phases 3–4"}
        hint={
          kind === "orders"
            ? "You'll call each customer, confirm payment and approve; stock updates automatically."
            : "Articles marked 'Show on website' will appear there with In stock / Low / Sold out per size."
        }
      />
    </div>
  );
}
