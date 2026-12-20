/** Poster Studio: make advertising pictures in the browser (react-konva), then download them or put them straight on
 *  the website as a hero slide, pop-up or banner. Documents are plain JSON (api/website.ts Layer types). */
import "@fontsource/anton/400.css";
import "@fontsource/mukta/400.css";
import "@fontsource/mukta/700.css";

import {
  ArrowDown,
  ArrowUp,
  ChevronsDown,
  ChevronsUp,
  Copy,
  Eraser,
  ImagePlus,
  Lock,
  Trash2,
  Unlock,
} from "lucide-react";
import type { Layer, TextLayer } from "../../../api/website";
import { Button, IconButton, Select, TextArea, TextInput } from "../../../components/ui";
import { backgroundRemover } from "./background-removal";
import { ColourRow } from "./ColourRow";
import { FONTS, inkOn } from "./templates";

export function Inspector({
  l,
  colours,
  busy,
  onChange,
  onSwapUpload,
  onRemoveBg,
  onMove,
  onDuplicate,
  onDelete,
}: {
  l: Layer;
  colours: string[];
  busy: string | null;
  onChange: (p: Partial<Layer>, key?: string) => void;
  onSwapUpload: () => void;
  onRemoveBg: () => void;
  onMove: (how: "up" | "down" | "top" | "bottom") => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const remover = backgroundRemover();
  return (
    <section className="stack-sm">
      <h2 className="studio-h">
        {l.type === "text" ? "Text" : l.type === "image" ? "Photo" : l.type === "badge" ? "Badge" : "Shape"}
      </h2>
      {l.type === "text" && (
        <>
          <TextArea
            label="Words"
            rows={3}
            value={l.text}
            onChange={(e) => onChange({ text: e.target.value }, "text")}
          />
          <Select
            label="Font"
            value={l.fontFamily}
            onChange={(e) =>
              onChange({ fontFamily: e.target.value, fontStyle: e.target.value === "Anton" ? "normal" : l.fontStyle })
            }
          >
            {FONTS.map((f) => (
              <option key={f.family} value={f.family}>
                {f.label}
              </option>
            ))}
          </Select>
          <div className="form-grid">
            <TextInput
              label="Size"
              type="number"
              min={8}
              max={600}
              value={Math.round(l.fontSize)}
              onChange={(e) => onChange({ fontSize: Math.max(8, Number(e.target.value) || 8) }, "fs")}
            />
            <Select
              label="Align"
              value={l.align}
              onChange={(e) => onChange({ align: e.target.value as TextLayer["align"] })}
            >
              <option value="left">Left</option>
              <option value="center">Centre</option>
              <option value="right">Right</option>
            </Select>
          </div>
          <div className="chip-row">
            <button
              type="button"
              className="ps-chip"
              aria-pressed={l.fontStyle === "bold"}
              disabled={l.fontFamily === "Anton"}
              onClick={() => onChange({ fontStyle: l.fontStyle === "bold" ? "normal" : "bold" })}
            >
              <b>B</b> Bold
            </button>
            <button
              type="button"
              className="ps-chip"
              aria-pressed={!!l.uppercase}
              onClick={() => onChange({ uppercase: !l.uppercase })}
            >
              AA Capitals
            </button>
            <button
              type="button"
              className="ps-chip"
              aria-pressed={l.textDecoration === "line-through"}
              onClick={() => onChange({ textDecoration: l.textDecoration === "line-through" ? "" : "line-through" })}
            >
              <s>Strike</s>
            </button>
          </div>
          <span className="small strong">Colour</span>
          <ColourRow
            colours={colours}
            value={l.fill}
            onChange={(c) => onChange({ fill: c }, "fill")}
            label="Text colour"
          />
        </>
      )}
      {(l.type === "rect" || l.type === "circle") && (
        <>
          <span className="small strong">Fill</span>
          <ColourRow
            colours={colours}
            value={l.fill}
            onChange={(c) => onChange({ fill: c }, "fill")}
            label="Fill colour"
          />
          {l.type === "rect" && (
            <TextInput
              label="Corner roundness"
              type="number"
              min={0}
              max={500}
              value={l.cornerRadius}
              onChange={(e) => onChange({ cornerRadius: Math.max(0, Number(e.target.value) || 0) }, "cr")}
            />
          )}
        </>
      )}
      {l.type === "badge" && (
        <>
          <TextArea
            label="Badge words"
            rows={2}
            value={l.text}
            onChange={(e) => onChange({ text: e.target.value }, "text")}
          />
          <span className="small strong">Badge colour</span>
          <ColourRow
            colours={colours}
            value={l.fill}
            onChange={(c) => onChange({ fill: c, textFill: inkOn(c) }, "fill")}
            label="Badge colour"
          />
        </>
      )}
      {l.type === "image" && (
        <>
          <Button
            size="sm"
            variant="ghost"
            icon={<ImagePlus size={16} aria-hidden />}
            loading={busy === "photo"}
            onClick={onSwapUpload}
          >
            Swap photo (upload)
          </Button>
          <p className="small muted">Or pick one of the shoe&apos;s photos on the left.</p>
          <Button
            size="sm"
            variant="ghost"
            icon={<Eraser size={16} aria-hidden />}
            disabled={!remover}
            loading={busy === "bg"}
            onClick={onRemoveBg}
            title={remover ? `Uses ${remover.name}` : "Not set up: background removal is an optional add-on"}
          >
            Remove background
          </Button>
          {!remover && (
            <p className="small muted">
              Background removal is optional and switched off. Tip: photos on a plain light background look best.
            </p>
          )}
          <label className="toggle-row small">
            <span>Soft shadow</span>
            <input type="checkbox" checked={!!l.shadow} onChange={(e) => onChange({ shadow: e.target.checked })} />
          </label>
        </>
      )}
      <TextInput
        label="See-through (%)"
        type="number"
        min={0}
        max={100}
        value={Math.round((1 - (l.opacity ?? 1)) * 100)}
        onChange={(e) => onChange({ opacity: 1 - Math.min(100, Math.max(0, Number(e.target.value) || 0)) / 100 }, "op")}
      />
      <TextInput
        label="Rotation (°)"
        type="number"
        min={-180}
        max={180}
        value={Math.round(l.rotation)}
        onChange={(e) => onChange({ rotation: Number(e.target.value) || 0 }, "rot")}
      />
      <div className="chip-row" role="group" aria-label="Layer order">
        <IconButton label="Bring to front" onClick={() => onMove("top")}>
          <ChevronsUp size={18} />
        </IconButton>
        <IconButton label="Layer up" onClick={() => onMove("up")}>
          <ArrowUp size={18} />
        </IconButton>
        <IconButton label="Layer down" onClick={() => onMove("down")}>
          <ArrowDown size={18} />
        </IconButton>
        <IconButton label="Send to back" onClick={() => onMove("bottom")}>
          <ChevronsDown size={18} />
        </IconButton>
        <IconButton label={l.locked ? "Unlock" : "Lock in place"} onClick={() => onChange({ locked: !l.locked })}>
          {l.locked ? <Unlock size={18} /> : <Lock size={18} />}
        </IconButton>
        <IconButton label="Duplicate (Ctrl+D)" onClick={onDuplicate}>
          <Copy size={18} />
        </IconButton>
        <IconButton label="Delete (Del)" onClick={onDelete}>
          <Trash2 size={18} />
        </IconButton>
      </div>
    </section>
  );
}
