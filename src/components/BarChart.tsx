import { useId, useState } from "react";
import { rs, rsShort } from "../lib/format";

type Datum = { key: string; label: string; value: number; sub?: string };

/**
 * Single-series column chart (one hue = the accent, so no legend). Thin columns with 4px rounded tops
 * anchored to the baseline, 2px gaps, recessive grid, per-bar hover/focus tooltip, and an sr-only table.
 */
export function BarChart({
  data,
  height = 180,
  format = rs,
  title,
}: {
  data: Datum[];
  height?: number;
  format?: (v: number) => string;
  title: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const id = useId();
  const max = Math.max(1, ...data.map((d) => d.value));
  const nice = niceMax(max);
  const W = 600,
    H = height,
    padL = 44,
    padB = 22,
    padT = 8;
  const plotW = W - padL,
    plotH = H - padB - padT;
  const step = plotW / Math.max(1, data.length);
  const barW = Math.max(2, step - 2);
  const ticks = [0, nice / 2, nice];
  const h = hover !== null ? data[hover] : null;

  return (
    <figure className="chart" aria-labelledby={`${id}-t`}>
      <figcaption id={`${id}-t`} className="sr-only">
        {title}
      </figcaption>
      <div className="chart-wrap">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          role="img"
          aria-hidden
          className="chart-svg"
          onMouseLeave={() => setHover(null)}
        >
          {ticks.map((t) => {
            const y = padT + plotH - (t / nice) * plotH;
            return (
              <g key={t}>
                <line x1={padL} x2={W} y1={y} y2={y} className="chart-grid" />
                <text x={padL - 6} y={y + 4} textAnchor="end" className="chart-axis">
                  {t === 0 ? "0" : rsShort(t)}
                </text>
              </g>
            );
          })}
          {data.map((d, i) => {
            const bh = (d.value / nice) * plotH;
            const x = padL + i * step + 1;
            const y = padT + plotH - bh;
            const r = Math.min(4, barW / 2, bh);
            return (
              <g key={d.key} onMouseEnter={() => setHover(i)}>
                <rect x={padL + i * step} y={padT} width={step} height={plotH} fill="transparent" />
                {bh > 0 && (
                  <path
                    className={hover === i ? "chart-bar chart-bar--hover" : "chart-bar"}
                    d={`M${x},${padT + plotH} V${y + r} Q${x},${y} ${x + r},${y} H${x + barW - r} Q${x + barW},${y} ${x + barW},${y + r} V${padT + plotH} Z`}
                  />
                )}
              </g>
            );
          })}
          {[0, Math.floor(data.length / 2), data.length - 1]
            .filter((i, k, arr) => data[i] && arr.indexOf(i) === k)
            .map((i) => (
              <text key={i} x={padL + i * step + step / 2} y={H - 6} textAnchor="middle" className="chart-axis">
                {data[i].label}
              </text>
            ))}
        </svg>
        {h && hover !== null && (
          <div className="chart-tip" style={{ left: `${((padL + hover * step + step / 2) / W) * 100}%` }}>
            <b>{format(h.value)}</b>
            <span>
              {h.label}
              {h.sub ? ` · ${h.sub}` : ""}
            </span>
          </div>
        )}
        {/* keyboard access to each bar */}
        <div className="chart-keys">
          {data.map((d, i) => (
            <button
              key={d.key}
              type="button"
              className="sr-only"
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
            >
              {d.label}: {format(d.value)}
            </button>
          ))}
        </div>
      </div>
      <table className="sr-only">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th>Day</th>
            <th>Value</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.key}>
              <td>{d.label}</td>
              <td>{format(d.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

function niceMax(v: number): number {
  const exp = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / exp;
  const m = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return m * exp;
}

/** Two-part split (shop vs website): stacked bar with a 2px gap, legend + direct value labels. */
export function SplitBar({ parts }: { parts: { key: string; label: string; value: number; tone: 1 | 2 }[] }) {
  const total = parts.reduce((s, p) => s + p.value, 0);
  return (
    <div className="split">
      <div className="split-bar" role="img" aria-label={parts.map((p) => `${p.label} ${rs(p.value)}`).join(", ")}>
        {total === 0 ? (
          <span className="split-empty" />
        ) : (
          parts
            .filter((p) => p.value > 0)
            .map((p) => <span key={p.key} className={`split-seg split-seg--${p.tone}`} style={{ flexGrow: p.value }} />)
        )}
      </div>
      <ul className="split-legend">
        {parts.map((p) => (
          <li key={p.key}>
            <span className={`legend-dot split-seg--${p.tone}`} aria-hidden />
            <span>{p.label}</span>
            <b className="ps-num">{rs(p.value)}</b>
            <span className="muted small">{total ? Math.round((100 * p.value) / total) : 0}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
