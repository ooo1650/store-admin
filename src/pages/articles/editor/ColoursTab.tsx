import { useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { del, patch, post } from "../../../api/client";
import type { ArticleDetail, Colourway } from "../../../api/types";
import { Swatch } from "../../../components/shoe";
import { Button, Card, errorText, IconButton, TextInput, Toggle, useToast } from "../../../components/ui";
import { useAuth } from "../../../lib/auth";
import { rs, toPaisa, toRupeeInput } from "../../../lib/format";
import { PhotoManager } from "./PhotoManager";

export function ColoursTab({ article }: { article: ArticleDetail }) {
  const qc = useQueryClient();
  const toast = useToast();
  const refresh = () => qc.invalidateQueries({ queryKey: ["article", article.id] });
  const [adding, setAdding] = useState(article.colourways.length === 0);

  return (
    <div className="stack">
      <PhotoManager article={article} onChange={refresh} />
      {article.colourways.map((c) => (
        <ColourwayCard key={c.id} cw={c} onChange={refresh} />
      ))}
      {adding ? (
        <Card title="New colourway">
          <ColourwayForm
            onCancel={article.colourways.length ? () => setAdding(false) : undefined}
            onSave={async (body) => {
              await post("/colourways/", { ...body, article: article.id });
              toast({ text: "Colour added. Next: add sizes.", tone: "ok" });
              setAdding(false);
              refresh();
            }}
          />
        </Card>
      ) : (
        <Button variant="ghost" icon={<Plus size={18} aria-hidden />} onClick={() => setAdding(true)}>
          Add colourway
        </Button>
      )}
    </div>
  );
}

export type CwBody = { name: string; swatch_hexes: string[]; price_override_paisa: number | null };

export function ColourwayForm({
  cw,
  onSave,
  onCancel,
}: {
  cw?: Colourway;
  onSave: (b: CwBody) => Promise<void>;
  onCancel?: () => void;
}) {
  const [name, setName] = useState(cw?.name ?? "");
  const [hexes, setHexes] = useState<string[]>(cw?.swatch_hexes.length ? cw.swatch_hexes : ["#0E0E10"]);
  const [price, setPrice] = useState(toRupeeInput(cw?.price_override_paisa));
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setErr("Name the colour, e.g. Black/White.");
    setBusy(true);
    try {
      await onSave({
        name: name.trim(),
        swatch_hexes: hexes.map((h) => h.toUpperCase()),
        price_override_paisa: price ? toPaisa(price) : null,
      });
      setErr("");
    } catch (e2) {
      setErr(errorText(e2));
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="form-grid" noValidate>
      <TextInput
        label="Colour name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        error={err}
        placeholder="Black/White"
      />
      <TextInput
        label="Price for this colour (Rs)"
        inputMode="decimal"
        value={price}
        onChange={(e) => setPrice(e.target.value)}
        hint="Optional. Empty = article price."
      />
      <fieldset className="swatch-edit span-all">
        <legend>Swatch colours</legend>
        {hexes.map((h, i) => (
          <span key={i} className="swatch-input">
            <input
              type="color"
              value={h}
              onChange={(e) => setHexes(hexes.map((x, j) => (j === i ? e.target.value : x)))}
              aria-label={`Swatch colour ${i + 1}`}
            />
            {hexes.length > 1 && (
              <IconButton type="button" label="Remove colour" onClick={() => setHexes(hexes.filter((_, j) => j !== i))}>
                <Trash2 size={14} />
              </IconButton>
            )}
          </span>
        ))}
        {hexes.length < 3 && (
          <Button type="button" variant="ghost" size="sm" onClick={() => setHexes([...hexes, "#FFFFFF"])}>
            + colour
          </Button>
        )}
      </fieldset>
      <div className="form-actions span-all">
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" loading={busy}>
          {cw ? "Save colour" : "Add colour"}
        </Button>
      </div>
    </form>
  );
}

export function ColourwayCard({ cw, onChange }: { cw: Colourway; onChange: () => void }) {
  const [editing, setEditing] = useState(false);
  const toast = useToast();
  const { isOwner } = useAuth();
  const pairs = cw.variants.reduce((n, v) => n + v.quantity_on_hand, 0);
  return (
    <Card
      title={
        <span className="row-center">
          <Swatch hexes={cw.swatch_hexes} size={18} /> {cw.name}
          {!cw.is_active && <span className="ps-badge ps-badge--out">Off</span>}
        </span>
      }
      action={
        <div className="row-center">
          <span className="muted small">
            {cw.variants.length} sizes · {pairs} pairs · {rs(cw.price_paisa)}
          </span>
          <Button size="sm" variant="ghost" onClick={() => setEditing(!editing)}>
            {editing ? "Close" : "Edit"}
          </Button>
        </div>
      }
    >
      {editing && (
        <>
          <ColourwayForm
            cw={cw}
            onSave={async (b) => {
              await patch(`/colourways/${cw.id}/`, b);
              toast({ text: "Colour saved", tone: "ok" });
              setEditing(false);
              onChange();
            }}
          />
          <div className="form-actions">
            <Toggle
              label="Sell this colour"
              checked={cw.is_active}
              onChange={async (v) => {
                await patch(`/colourways/${cw.id}/`, { is_active: v });
                onChange();
              }}
            />
            {isOwner && (
              <Button
                size="sm"
                variant="ghost"
                icon={<Trash2 size={16} aria-hidden />}
                onClick={async () => {
                  if (!confirm(`Delete colour ${cw.name}?`)) return;
                  try {
                    await del(`/colourways/${cw.id}/`);
                    onChange();
                  } catch (e) {
                    toast({ text: errorText(e), tone: "error" });
                  }
                }}
              >
                Delete colour
              </Button>
            )}
          </div>
        </>
      )}
    </Card>
  );
}
