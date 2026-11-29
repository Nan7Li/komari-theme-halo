// Hand-drawn SVG line chart: no chart library, sized to its container, with a
// shared hover cursor and tooltip. null values break the line (lost probes, gaps).
import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { useI18n } from '../../lib/i18n.tsx';

export type Series = { name: string; color: string; values: (number | null)[]; area?: boolean };

const PAD = { top: 8, right: 4, bottom: 18, left: 44 };

function niceMax(v: number) {
  if (!(v > 0)) return 1;
  const exp = 10 ** Math.floor(Math.log10(v));
  const f = v / exp;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * exp;
}

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

function timeLabel(t: number, spanMs: number, lang: string) {
  const d = new Date(t);
  return spanMs > 36 * 3600_000
    ? d.toLocaleDateString(lang, { month: 'numeric', day: 'numeric' })
    : d.toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit', hour12: false });
}

export function LineChart({ times, series, height = 150, format, max: fixedMax }: {
  times: number[]; series: Series[]; height?: number; format: (v: number) => string; max?: number;
}) {
  const { lang } = useI18n();
  const [ref, width] = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  const n = times.length;
  const innerW = Math.max(0, width - PAD.left - PAD.right);
  const innerH = height - PAD.top - PAD.bottom;

  const max = useMemo(() => {
    if (fixedMax) return fixedMax;
    let m = 0;
    for (const s of series) for (const v of s.values) if (v !== null && v > m) m = v;
    return niceMax(m * 1.08);
  }, [series, fixedMax]);

  const x = (i: number) => PAD.left + (n <= 1 ? innerW : (i / (n - 1)) * innerW);
  const y = (v: number) => PAD.top + innerH - (Math.min(v, max) / max) * innerH;

  const paths = useMemo(() => series.map((s) => {
    let line = '';
    let area = '';
    let runStart = -1;
    const close = (end: number) => {
      if (runStart >= 0 && s.area) area += ` L${x(end).toFixed(1)},${(PAD.top + innerH).toFixed(1)} L${x(runStart).toFixed(1)},${(PAD.top + innerH).toFixed(1)} Z`;
      runStart = -1;
    };
    s.values.forEach((v, i) => {
      if (v === null) { close(i - 1); return; }
      const pt = `${x(i).toFixed(1)},${y(v).toFixed(1)}`;
      if (runStart < 0) { runStart = i; line += ` M${pt}`; area += ` M${pt}`; }
      else { line += ` L${pt}`; area += ` L${pt}`; }
    });
    close(s.values.length - 1);
    return { line, area };
  }), [series, width, height, max, n]);

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (n === 0 || innerW <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const rel = (e.clientX - rect.left - PAD.left) / innerW;
    setHover(Math.max(0, Math.min(n - 1, Math.round(rel * (n - 1)))));
  };

  const span = n > 1 ? times[n - 1] - times[0] : 0;
  const ticks = [0, 0.5, 1];

  return (
    <div ref={ref} className="chart" style={{ height }} onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
      {width > 0 && (
        <svg width={width} height={height} role="img">
          {ticks.map((f) => {
            const yy = PAD.top + innerH - f * innerH;
            return (
              <g key={f}>
                <line className="chart-grid" x1={PAD.left} x2={width - PAD.right} y1={yy} y2={yy} />
                <text className="chart-axis" x={PAD.left - 6} y={yy + 3} textAnchor="end">{format(max * f)}</text>
              </g>
            );
          })}
          {n > 1 && [0, Math.floor((n - 1) / 2), n - 1].map((i, k) => (
            <text key={k} className="chart-axis" x={x(i)} y={height - 4} textAnchor={k === 0 ? 'start' : k === 2 ? 'end' : 'middle'}>{timeLabel(times[i], span, lang)}</text>
          ))}
          {paths.map((p, k) => (
            <g key={series[k].name}>
              {series[k].area && <path d={p.area} style={{ fill: `rgb(${series[k].color} / 0.12)` }} />}
              <path d={p.line} fill="none" strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round" style={{ stroke: `rgb(${series[k].color})` }} />
            </g>
          ))}
          {hover !== null && (
            <g>
              <line className="chart-cursor" x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + innerH} />
              {series.map((s) => s.values[hover] !== null && s.values[hover] !== undefined && (
                <circle key={s.name} cx={x(hover)} cy={y(s.values[hover]!)} r={3.5} strokeWidth={2}
                  style={{ fill: `rgb(${s.color})`, stroke: 'rgb(var(--ios-grouped-2))' }} />
              ))}
            </g>
          )}
        </svg>
      )}
      {hover !== null && width > 0 && (
        <div className="chart-tip" style={x(hover) > width / 2 ? { right: width - x(hover) + 10 } : { left: x(hover) + 10 }}>
          <time>{new Date(times[hover]).toLocaleString(lang, { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })}</time>
          {series.map((s) => (
            <div key={s.name}><i style={{ '--c': `rgb(${s.color})` } as CSSProperties} />{s.name}<b className="readout">{s.values[hover] === null ? '—' : format(s.values[hover]!)}</b></div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Averages a long series down to at most `max` points; a bucket with no values stays null. */
export function downsample(times: number[], values: (number | null)[][], max = 240) {
  const n = times.length;
  if (n <= max) return { times, values };
  const outT: number[] = [];
  const outV: (number | null)[][] = values.map(() => []);
  for (let b = 0; b < max; b++) {
    const from = Math.floor((b * n) / max);
    const to = Math.max(from + 1, Math.floor(((b + 1) * n) / max));
    outT.push(times[Math.floor((from + to - 1) / 2)]);
    values.forEach((vals, k) => {
      let sum = 0, c = 0;
      for (let i = from; i < to; i++) { const v = vals[i]; if (v !== null && v !== undefined) { sum += v; c++; } }
      outV[k].push(c ? sum / c : null);
    });
  }
  return { times: outT, values: outV };
}
