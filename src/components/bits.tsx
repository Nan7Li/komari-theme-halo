// Small display pieces shared by rows, cards and the detail page.
import { useId } from 'react';
import { Globe } from '@phosphor-icons/react';
import { level } from '../lib/format.ts';
import { useI18n } from '../lib/i18n.tsx';
import type { RouteInfo } from '../lib/routes.ts';
import { cx } from '../lib/motion.ts';

const FLAG_STYLE = { width: 22, height: 16 } as const;
// flag-icons 4x3 SVGs as separate files (never inlined, see vite.config.ts): a page only downloads the flags it shows.
const FLAGS = import.meta.glob<string>('../../node_modules/flag-icons/flags/4x3/*.svg', { eager: true, query: '?url', import: 'default' });
const flagUrl = (code: string) => FLAGS[`../../node_modules/flag-icons/flags/4x3/${code}.svg`];

export function Flag({ code, className }: { code: string | null; className?: string }) {
  const url = code ? flagUrl(code) : undefined;
  if (!code || !url) return <span className={cx('flag flag-none', className)} style={FLAG_STYLE} aria-hidden="true"><Globe weight="bold" /></span>;
  return <img className={cx('flag object-cover', className)} style={FLAG_STYLE} src={url} alt={code.toUpperCase()} loading="lazy" decoding="async" />;
}

export function StatusDot({ online, live = false }: { online: boolean; live?: boolean }) {
  return <span className={cx('live-dot', online ? 'status-ok' : 'status-fail', online && live && 'is-live')} aria-hidden="true" />;
}

export function Meter({ label, value, detail }: { label: string; value: number; detail?: string }) {
  const pct = Math.round(value);
  return (
    <div className="meter" data-level={level(value)}>
      <div className="meter-head"><span>{label}</span><b className="readout">{detail ?? `${pct}%`}</b></div>
      <div className="meter-track" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <span style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
      </div>
    </div>
  );
}

const CARRIER: Record<RouteInfo['carrier'], string> = { ct: '电信', cu: '联通', cm: '移动' };

export function RouteChips({ routes, max = 3 }: { routes: RouteInfo[]; max?: number }) {
  const { t } = useI18n();
  if (!routes.length) return null;
  return <>{routes.slice(0, max).map((r) => (
    <span key={r.carrier} className="chip" data-level={r.level} title={`${t('回程')} ${t(CARRIER[r.carrier])} · ${r.route}`}>
      <b>{t(CARRIER[r.carrier])}</b>{r.route}
    </span>
  ))}</>;
}

/**
 * Sparkline: a smoothed line with a soft fill under it. Values are scaled to
 * their own max (with a floor so idle noise stays flat).
 */
export function Sparkline({ values, floor = 1, color = 'var(--color-primary-rgb)', className, height = 46, second }: {
  values: number[]; floor?: number; color?: string; className?: string; height?: number;
  /** A second, fainter series on the same scale (e.g. upload under download). */
  second?: number[];
}) {
  const id = useId().replace(/:/g, '');
  const W = 100;
  const H = height;
  const all = second ? [...values, ...second] : values;
  const max = Math.max(floor, ...all);
  const path = (vals: number[]) => {
    if (vals.length < 2) return '';
    const pts = vals.map((v, i) => [(i / (vals.length - 1)) * W, H - 2 - (v / max) * (H - 6)] as const);
    let d = `M${pts[0][0].toFixed(2)},${pts[0][1].toFixed(2)}`;
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1];
      const [x1, y1] = pts[i];
      const cx1 = x0 + (x1 - x0) / 2;
      d += ` C${cx1.toFixed(2)},${y0.toFixed(2)} ${cx1.toFixed(2)},${y1.toFixed(2)} ${x1.toFixed(2)},${y1.toFixed(2)}`;
    }
    return d;
  };
  const line = path(values);
  if (!line) return <div className={className} style={{ height }} />;
  return (
    <svg className={className} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ height, width: '100%' }} aria-hidden="true">
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" style={{ stopColor: `rgb(${color} / 0.14)` }} />
          <stop offset="100%" style={{ stopColor: `rgb(${color} / 0)` }} />
        </linearGradient>
      </defs>
      <path d={`${line} L${W},${H} L0,${H} Z`} fill={`url(#g${id})`} />
      {second && second.length > 1 && <path d={path(second)} fill="none" style={{ stroke: `rgb(${color} / 0.4)` }} strokeWidth={1.2} strokeDasharray="2 2" vectorEffect="non-scaling-stroke" />}
      <path d={line} fill="none" style={{ stroke: `rgb(${color})` }} strokeWidth={1.6} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
