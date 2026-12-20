/** Poster Studio: make advertising pictures in the browser (react-konva), then download them or put them straight on
 *  the website as a hero slide, pop-up or banner. Documents are plain JSON (api/website.ts Layer types). */
import "@fontsource/anton/400.css";
import "@fontsource/mukta/400.css";
import "@fontsource/mukta/700.css";

export function ColourRow({
  colours,
  value,
  onChange,
  label,
}: {
  colours: string[];
  value: string;
  onChange: (c: string) => void;
  label: string;
}) {
  const hex = /^#[0-9a-f]{6}$/i.test(value) ? value : "#000000";
  return (
    <div className="colour-row" role="group" aria-label={label}>
      {colours.map((c, i) => (
        <button
          key={c}
          type="button"
          className="colour-dot"
          style={{ background: c }}
          aria-pressed={value.toLowerCase() === c.toLowerCase()}
          aria-label={i === 0 ? `Accent ${c}` : c}
          title={i === 0 ? "Accent (from Settings)" : c}
          onClick={() => onChange(c)}
        />
      ))}
      <label className="colour-dot colour-dot--custom" title="Any colour">
        <input
          type="color"
          value={hex}
          onChange={(e) => onChange(e.target.value)}
          aria-label={`${label}: pick any colour`}
        />
      </label>
    </div>
  );
}
