import type { ArticleDetail, ArticleStatus } from "../../../api/types";
import { Card, errorText, TextInput, Toggle, useToast } from "../../../components/ui";
import { STATUS_LABEL } from "../../../lib/labels";
import { useSaveArticle } from "./useSaveArticle";

export function WebsiteTab({ article }: { article: ArticleDetail }) {
  const save = useSaveArticle(article.id);
  const toast = useToast();
  const set = async (body: Partial<ArticleDetail>) => {
    try {
      await save.mutateAsync(body);
      toast({ text: "Saved", tone: "ok" });
    } catch (e) {
      toast({ text: errorText(e), tone: "error" });
    }
  };
  const hasPhoto = article.images.length > 0;
  const hasStock = article.colourways.some((c) => c.variants.some((v) => v.quantity_on_hand > 0));
  return (
    <Card title="On the website">
      <div className="stack-sm">
        <Toggle
          label="Show on website"
          checked={article.show_on_website}
          onChange={(v) => set({ show_on_website: v })}
          hint={
            article.status === "draft"
              ? "It stays hidden while the status is Draft."
              : "Customers see sizes as In stock / Low / Sold out, never exact counts."
          }
        />
        <Toggle
          label="Featured"
          checked={article.is_featured}
          onChange={(v) => set({ is_featured: v })}
          hint="Shown on the home page."
        />
        <Toggle label="New arrival" checked={article.is_new_arrival} onChange={(v) => set({ is_new_arrival: v })} />
        <fieldset className="radio-row">
          <legend>Status</legend>
          {(["draft", "live", "coming_soon", "archived"] as ArticleStatus[]).map((s) => (
            <label key={s} className="ps-chip" data-checked={article.status === s}>
              <input
                type="radio"
                name="status"
                checked={article.status === s}
                onChange={() => set({ status: s })}
                className="sr-only"
              />
              {STATUS_LABEL[s]}
            </label>
          ))}
        </fieldset>
        {article.status === "coming_soon" && (
          <TextInput
            label="Release date"
            type="date"
            defaultValue={article.release_date ?? ""}
            hint="Shown with a countdown on the Pre-order page. Customers can ask to reserve a size."
            onBlur={(e) => {
              const v = e.currentTarget.value || null;
              if (v !== article.release_date) set({ release_date: v });
            }}
          />
        )}
        {(!hasPhoto || !hasStock) && (
          <p className="form-alert form-alert--warn">
            {!hasPhoto && "Add at least one photo before showing this on the website. "}
            {!hasStock && "No sizes are in stock yet."}
          </p>
        )}
      </div>
    </Card>
  );
}
