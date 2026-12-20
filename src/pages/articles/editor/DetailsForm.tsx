import { useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { del, post } from "../../../api/client";
import { useBrands, useCategories } from "../../../api/queries";
import type { ArticleDetail, Gender } from "../../../api/types";
import { Button, errorText, Select, TextArea, TextInput, useToast } from "../../../components/ui";
import { useAuth } from "../../../lib/auth";
import { toPaisa, toRupeeInput } from "../../../lib/format";
import { STATUS_LABEL } from "../../../lib/labels";
import { useSaveArticle } from "./useSaveArticle";

export function DetailsForm({ article }: { article?: ArticleDetail }) {
  const { isOwner } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const qc = useQueryClient();
  const brands = useBrands();
  const cats = useCategories();
  const save = useSaveArticle(article?.id);
  const [f, setF] = useState({
    name: article?.name ?? "",
    brand: String(article?.brand ?? ""),
    category: String(article?.category ?? ""),
    gender: article?.gender ?? "unisex",
    description: article?.description ?? "",
    tags: article?.tags.join(", ") ?? "",
    base: toRupeeInput(article?.base_price_paisa),
    sale: toRupeeInput(article?.sale_price_paisa),
    cost: toRupeeInput(article?.cost_price_paisa),
    status: article?.status ?? "draft",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [newBrand, setNewBrand] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  const addBrand = async () => {
    if (!newBrand?.trim()) return;
    try {
      const b = await post<{ id: number }>("/brands/", { name: newBrand.trim() });
      await qc.invalidateQueries({ queryKey: ["brands"] });
      setF({ ...f, brand: String(b.id) });
      setNewBrand(null);
    } catch (e) {
      toast({ text: errorText(e), tone: "error" });
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    const base = toPaisa(f.base),
      sale = toPaisa(f.sale),
      cost = toPaisa(f.cost);
    if (!f.name.trim()) errs.name = "Name is required.";
    if (!f.brand) errs.brand = "Choose a brand.";
    if (!f.category) errs.category = "Choose a category.";
    if (!base) errs.base = "Enter the price in rupees.";
    if (f.sale && (sale === null || (base !== null && sale >= base)))
      errs.sale = "Sale price must be lower than the price.";
    if (f.cost && cost === null) errs.cost = "Enter a number.";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const body: Record<string, unknown> = {
      name: f.name.trim(),
      brand: Number(f.brand),
      category: Number(f.category),
      gender: f.gender as Gender,
      description: f.description,
      tags: f.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      base_price_paisa: base,
      sale_price_paisa: sale,
      status: f.status,
    };
    if (isOwner) body.cost_price_paisa = cost ?? 0;
    try {
      const a = await save.mutateAsync(body as Partial<ArticleDetail>);
      toast({ text: article ? "Saved" : "Article created. Now add colours and sizes.", tone: "ok" });
      if (!article) nav(`/articles/${a.id}?tab=colours`, { replace: true });
    } catch (err) {
      const fe = (err as { fields?: Record<string, string> }).fields ?? {};
      setErrors({
        name: fe.name,
        brand: fe.brand,
        base: fe.base_price_paisa,
        sale: fe.sale_price_paisa,
        cost: fe.cost_price_paisa,
        form: errorText(err),
      });
    }
  };

  const remove = async () => {
    if (!article || !confirm(`Delete ${article.name}? This can't be undone.`)) return;
    try {
      await del(`/articles/${article.id}/`);
      qc.invalidateQueries({ queryKey: ["articles"] });
      toast({ text: "Article deleted", tone: "ok" });
      nav("/articles");
    } catch (e) {
      toast({ text: errorText(e), tone: "error" });
    }
  };

  return (
    <form onSubmit={submit} className="form-grid" noValidate>
      {errors.form && (
        <div className="form-alert span-all" role="alert">
          {errors.form}
        </div>
      )}
      <TextInput
        label="Name"
        value={f.name}
        onChange={set("name")}
        error={errors.name}
        placeholder="Gel-Kayano 31"
        className="span-all"
        required
      />
      <div>
        {newBrand === null ? (
          <Select
            label="Brand"
            value={f.brand}
            onChange={(e) => (e.target.value === "__new" ? setNewBrand("") : set("brand")(e))}
            error={errors.brand}
          >
            <option value="">Choose…</option>
            {brands.data?.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
            <option value="__new">+ Add a brand</option>
          </Select>
        ) : (
          <div className="inline-add">
            <TextInput
              label="New brand name"
              value={newBrand}
              onChange={(e) => setNewBrand(e.target.value)}
              autoFocus
            />
            <Button type="button" size="sm" onClick={addBrand}>
              Add
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setNewBrand(null)}>
              Cancel
            </Button>
          </div>
        )}
      </div>
      <Select label="Category" value={f.category} onChange={set("category")} error={errors.category}>
        <option value="">Choose…</option>
        {cats.data?.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </Select>
      <Select label="Gender" value={f.gender} onChange={set("gender")}>
        <option value="men">Men</option>
        <option value="women">Women</option>
        <option value="unisex">Unisex</option>
        <option value="kids">Kids</option>
      </Select>
      <Select label="Status" value={f.status} onChange={set("status")}>
        {Object.entries(STATUS_LABEL).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </Select>
      <TextInput
        label="Price (Rs)"
        inputMode="decimal"
        value={f.base}
        onChange={set("base")}
        error={errors.base}
        placeholder="18500"
      />
      <TextInput
        label="Sale price (Rs)"
        inputMode="decimal"
        value={f.sale}
        onChange={set("sale")}
        error={errors.sale}
        hint="Optional. Leave empty for no sale."
      />
      {isOwner && (
        <TextInput
          label="Cost price (Rs)"
          inputMode="decimal"
          value={f.cost}
          onChange={set("cost")}
          error={errors.cost}
          hint="Owner only. Used until the first priced receipt; then each size keeps its weighted average."
        />
      )}
      <TextInput label="Tags" value={f.tags} onChange={set("tags")} hint="Comma separated, e.g. stability, marathon" />
      <TextArea label="Description" value={f.description} onChange={set("description")} className="span-all" rows={4} />
      <div className="form-actions span-all">
        {article && isOwner && (
          <Button type="button" variant="ghost" icon={<Trash2 size={16} aria-hidden />} onClick={remove}>
            Delete
          </Button>
        )}
        <span className="grow" />
        <Button type="submit" variant="accent" loading={save.isPending}>
          {article ? "Save changes" : "Create article"}
        </Button>
      </div>
    </form>
  );
}
