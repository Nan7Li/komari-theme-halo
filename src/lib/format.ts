// Pure formatting helpers. No DOM access, so they run under `node --test`.

const UNITS = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];

export function formatBytes(bytes: unknown, digits = 1): string {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return '0 B';
  const i = Math.max(0, Math.min(Math.floor(Math.log(n) / Math.log(1024)), UNITS.length - 1));
  const v = n / 1024 ** i;
  return `${v.toFixed(i === 0 ? 0 : digits)} ${UNITS[i]}`;
}

export const formatSpeed = (bytesPerSec: unknown) => `${formatBytes(bytesPerSec)}/s`;

export function percent(used: unknown, total: unknown): number {
  const u = Number(used);
  const t = Number(total);
  if (!Number.isFinite(u) || !Number.isFinite(t) || t <= 0) return 0;
  return Math.max(0, Math.min(100, (u / t) * 100));
}

export function formatUptime(seconds: unknown): string {
  const value = Number(seconds);
  const s = Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export type Level = 'low' | 'mid' | 'high';
/** Usage level drives the meter colour: calm / busy / overloaded. */
export function level(pct: number): Level {
  if (pct >= 90) return 'high';
  if (pct >= 70) return 'mid';
  return 'low';
}

export function splitTags(tags: unknown): string[] {
  return String(tags ?? '')
    .split(';')
    .map((t) => t.trim())
    .filter(Boolean);
}

/** Days until expiry; null when the node has no (or a far-future) expiry date. */
export function daysLeft(expiredAt: unknown, now = Date.now()): number | null {
  if (!expiredAt) return null;
  const t = Date.parse(String(expiredAt));
  if (!Number.isFinite(t)) return null;
  const days = t < now ? Math.floor((t - now) / 86400000) : Math.ceil((t - now) / 86400000);
  if (days > 365 * 50) return null;
  return days;
}

/** "2.6 MB/s" → { num: "2.6", unit: "MB/s" } so the unit can be set smaller than the number. */
export function splitUnit(text: unknown): { num: string; unit: string } {
  const m = /^(-?[\d.,]+)\s*(.*)$/.exec(String(text ?? ''));
  return m ? { num: m[1], unit: m[2] } : { num: String(text ?? ''), unit: '' };
}

/** Traffic counted against the limit, per Komari's traffic_limit_type (sum | max | min | up | down). */
export function trafficUsed(type: unknown, up: unknown, down: unknown): number {
  const u = Number(up) || 0;
  const d = Number(down) || 0;
  switch (type) {
    case 'sum': return u + d;
    case 'min': return Math.min(u, d);
    case 'up': return u;
    case 'down': return d;
    default: return Math.max(u, d); // Komari's default is 'max'
  }
}

export type BillingCycle = 'month' | 'quarter' | 'half' | 'year';
const CYCLES: Record<number, BillingCycle> = { 30: 'month', 31: 'month', 90: 'quarter', 92: 'quarter', 180: 'half', 182: 'half', 365: 'year', 366: 'year' };

/**
 * Komari: price -1 means free, 0 means not set; billing_cycle is in days.
 * → null (no price), { free: true }, or { amount, cycle?, days? } for the caller to word.
 */
export function billing(price: unknown, cycleDays: unknown, currency = '$'):
  | null
  | { free: true }
  | { free: false; amount: string; cycle: BillingCycle | null; days: number | null } {
  const p = Number(price);
  if (p === -1) return { free: true };
  if (!Number.isFinite(p) || p <= 0) return null;
  const amount = `${currency || '$'}${Number.isInteger(p) ? p : p.toFixed(2)}`;
  const days = Number(cycleDays);
  if (!Number.isFinite(days) || days <= 0) return { free: false, amount, cycle: null, days: null };
  return { free: false, amount, cycle: CYCLES[days] ?? null, days };
}

export type LatencyLevel = 'good' | 'fair' | 'slow' | 'bad' | 'lost';
/** Latency band, matching what people expect from China-route probes. */
export function latencyLevel(ms: number | null): LatencyLevel {
  if (ms === null || !Number.isFinite(Number(ms)) || ms < 0) return 'lost';
  if (ms < 100) return 'good';
  if (ms < 200) return 'fair';
  if (ms < 300) return 'slow';
  return 'bad';
}

/** A probe value from the API; anything missing or malformed is a lost probe (-1), never 0 ms. */
export function probeValue(value: unknown): number {
  if (value === null || value === undefined || typeof value === 'boolean' ||
      (typeof value === 'string' && !value.trim())) return -1;
  const n = Number(value);
  return Number.isFinite(n) ? n : -1;
}

export type Bucket = { latency: number | null; loss: number };
/** Splits a time-ordered probe series into `count` buckets: mean latency of answered probes and share lost (%). */
export function pingBuckets(series: unknown[], count = 24): Bucket[] {
  const n = Math.min(count, series.length);
  const buckets: Bucket[] = [];
  for (let i = 0; i < n; i++) {
    const slice = series.slice(Math.floor((i * series.length) / n), Math.floor(((i + 1) * series.length) / n));
    const ok = slice.map(probeValue).filter((v) => v >= 0);
    buckets.push({
      latency: ok.length ? Math.round(ok.reduce((a, b) => a + b, 0) / ok.length) : null,
      loss: ((slice.length - ok.length) / slice.length) * 100,
    });
  }
  return buckets;
}

export type PingTask = { id: number; name?: string; avg?: number; loss?: number };
export type PingRecord = { task_id: number; time: string | number; value: unknown };
export type PingData = { tasks?: PingTask[]; records?: PingRecord[] };
export type PingSeries = { id: number; name: string; latest: number | null; avg: number | null; loss: number; points: { t: number; v: number }[] };

/** Per ping task: latest latency, loss over the window, and the raw time series (lost = -1). */
export function pingSeries(data: PingData | null | undefined): PingSeries[] {
  const tasks = Array.isArray(data?.tasks) ? data!.tasks! : [];
  const records = Array.isArray(data?.records) ? data!.records! : [];
  return tasks.map((t) => {
    const points = records
      .filter((r) => r.task_id === t.id)
      .map((r) => ({ t: typeof r.time === 'number' ? r.time : Date.parse(r.time), v: probeValue(r.value) }))
      .sort((a, b) => a.t - b.t);
    const last = points.length ? points[points.length - 1].v : null;
    const lost = points.filter((p) => p.v < 0).length;
    const ok = points.filter((p) => p.v >= 0).map((p) => p.v);
    return {
      id: t.id,
      name: String(t.name ?? ''),
      latest: last === null || last < 0 ? null : last,
      avg: ok.length ? Math.round(ok.reduce((a, b) => a + b, 0) / ok.length) : Number.isFinite(t.avg) ? t.avg! : null,
      loss: points.length ? (lost / points.length) * 100 : Number.isFinite(t.loss) ? t.loss! : 0,
      points,
    };
  });
}

/** "Debian GNU/Linux 12 (bookworm)" → "Debian 12". */
export function shortOS(os: unknown): string {
  return String(os ?? '')
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s*GNU\/Linux\s*/i, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
