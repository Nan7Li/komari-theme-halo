import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CaretLeft, HardDrives } from '@phosphor-icons/react';
import { billing, formatBytes, formatSpeed, formatUptime, pingSeries, shortOS, splitUnit, type PingSeries } from '../lib/format.ts';
import { useI18n, type T } from '../lib/i18n.tsx';
import { runNavTransition, cx } from '../lib/motion.ts';
import type { LoadRecord } from '../lib/komari.ts';
import { viewOf, type NodeView } from '../lib/view.ts';
import { useMonitor } from '../store/MonitorStore.tsx';
import { Page, ScrollHeader, SegmentedControl } from '../components/ios/primitives.tsx';
import { Flag, Meter, RouteChips, StatusDot } from '../components/bits.tsx';
import { downsample, LineChart, type Series } from '../components/charts/LineChart.tsx';
import { LoadState } from '../components/LoadState.tsx';

const RANGES = [1, 6, 24, 168, 720] as const;
type Range = (typeof RANGES)[number];
const rangeLabel = (h: number, t: T) => (h < 24 ? `${h}${t('小时')}` : `${h / 24}${t('天')}`);

const C = { a: 'var(--color-primary-rgb)', b: 'var(--ios-clay)', c: 'var(--ios-olive)', d: 'var(--ios-plum)', e: 'var(--ios-sand)' };
const PING_COLORS = [C.b, C.c, C.d, C.e, C.a];

function Readout({ label, value, children }: { label: string; value: string; children?: ReactNode }) {
  const { num, unit } = splitUnit(value);
  return (
    <div className="readout-cell">
      <dt>{label}</dt>
      <dd className="readout">{num}{unit && <small>{unit}</small>}</dd>
      {children}
    </div>
  );
}

function LiveGrid({ v }: { v: NodeView }) {
  const { t } = useI18n();
  const r = v.report;
  const bar = (pct: number) => <div className="meter" data-level={pct >= 90 ? 'high' : pct >= 70 ? 'mid' : 'low'}><div className="meter-track"><span style={{ width: `${pct}%` }} /></div></div>;
  return (
    <dl className="surface-card readout-grid overflow-hidden">
      <Readout label="CPU" value={`${v.cpu.toFixed(1)} %`}>{bar(v.cpu)}</Readout>
      <Readout label={t('内存')} value={formatBytes(r?.ram?.used)}>{bar(v.mem)}</Readout>
      <Readout label={t('磁盘')} value={formatBytes(r?.disk?.used)}>{bar(v.disk)}</Readout>
      <Readout label={t('负载')} value={(r?.load?.load1 ?? 0).toFixed(2)} />
      <Readout label={`↑ ${t('上传')}`} value={formatSpeed(v.up)} />
      <Readout label={`↓ ${t('下载')}`} value={formatSpeed(v.down)} />
      <Readout label={t('连接')} value={`${r?.connections?.tcp ?? 0} / ${r?.connections?.udp ?? 0}`} />
      <Readout label={t('运行时间')} value={formatUptime(r?.uptime)} />
    </dl>
  );
}

function Card({ title, legend, children }: { title: string; legend?: ReactNode; children: ReactNode }) {
  return (
    <section className="surface-card chart-card">
      <div className="chart-head"><h3>{title}</h3>{legend && <div className="chart-legend">{legend}</div>}</div>
      {children}
    </section>
  );
}
const Key = ({ color, name, value }: { color: string; name: string; value?: string }) => (
  <span><i style={{ '--c': `rgb(${color})` } as CSSProperties} />{name}{value && <b className="readout">{value}</b>}</span>
);

function LoadCharts({ records, v }: { records: LoadRecord[]; v: NodeView }) {
  const { t } = useI18n();
  const data = useMemo(() => {
    const times = records.map((r) => Date.parse(r.time));
    const pct = (u?: number, total?: number) => (u !== undefined && total ? (u / total) * 100 : null);
    const cols = [
      records.map((r) => r.cpu ?? null),
      records.map((r) => r.load ?? null),
      records.map((r) => pct(r.ram, r.ram_total || v.node.mem_total)),
      records.map((r) => pct(r.disk, r.disk_total || v.node.disk_total)),
      records.map((r) => r.net_in ?? null),
      records.map((r) => r.net_out ?? null),
      records.map((r) => r.connections ?? null),
      records.map((r) => r.connections_udp ?? null),
    ];
    return downsample(times, cols, 240);
  }, [records, v.node.mem_total, v.node.disk_total]);
  const [cpu, load, ram, disk, netIn, netOut, tcp, udp] = data.values;
  const s = (name: string, color: string, values: (number | null)[], area = false): Series => ({ name, color, values, area });
  const loadMax = Math.max(1, ...load.map((x) => x ?? 0));
  // Load sits on the CPU chart scaled into percent of the busiest value, so both read on one axis.
  const loadPct = load.map((x) => (x === null ? null : (x / loadMax) * 100));
  const pctFmt = (x: number) => `${Math.round(x)}%`;
  const intFmt = (x: number) => String(Math.round(x));

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title={t('CPU 与负载')} legend={<><Key color={C.a} name="CPU" /><Key color={C.b} name={`${t('负载')} (max ${loadMax.toFixed(2)})`} /></>}>
        <LineChart times={data.times} max={100} format={pctFmt} series={[s('CPU', C.a, cpu, true), s(t('负载'), C.b, loadPct)]} />
      </Card>
      <Card title={`${t('内存')} · ${t('磁盘')}`} legend={<><Key color={C.c} name={t('内存')} /><Key color={C.d} name={t('磁盘')} /></>}>
        <LineChart times={data.times} max={100} format={pctFmt} series={[s(t('内存'), C.c, ram, true), s(t('磁盘'), C.d, disk)]} />
      </Card>
      <Card title={t('网络')} legend={<><Key color={C.a} name={`↓ ${t('下载')}`} /><Key color={C.b} name={`↑ ${t('上传')}`} /></>}>
        <LineChart times={data.times} format={(x) => formatBytes(x, 0)} series={[s(`↓ ${t('下载')}`, C.a, netIn, true), s(`↑ ${t('上传')}`, C.b, netOut)]} />
      </Card>
      <Card title={t('连接数')} legend={<><Key color={C.e} name="TCP" /><Key color={C.d} name="UDP" /></>}>
        <LineChart times={data.times} format={intFmt} series={[s('TCP', C.e, tcp, true), s('UDP', C.d, udp)]} />
      </Card>
    </div>
  );
}

function PingChart({ series }: { series: PingSeries[] }) {
  const { t } = useI18n();
  const data = useMemo(() => {
    // Tasks probe at their own times; put every probe on one time axis, minute buckets.
    const stamps = [...new Set(series.flatMap((s) => s.points.map((p) => Math.round(p.t / 60000) * 60000)))].sort((a, b) => a - b);
    const index = new Map(stamps.map((t, i) => [t, i]));
    const cols = series.map((s) => {
      const col: (number | null)[] = new Array(stamps.length).fill(null);
      for (const p of s.points) { const i = index.get(Math.round(p.t / 60000) * 60000)!; col[i] = p.v >= 0 ? p.v : null; }
      return col;
    });
    return downsample(stamps, cols, 240);
  }, [series]);
  if (!series.length) return null;
  return (
    <Card title={t('延迟')} legend={series.map((s, i) => (
      <Key key={s.id} color={PING_COLORS[i % PING_COLORS.length]} name={s.name} value={s.avg === null ? '—' : `${s.avg} ms`} />
    ))}>
      <LineChart times={data.times} height={180} format={(x) => `${Math.round(x)} ms`}
        series={series.map((s, i) => ({ name: s.name, color: PING_COLORS[i % PING_COLORS.length], values: data.values[i] }))} />
      <div className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-3">
        {series.map((s) => <LossStrip key={s.id} s={s} />)}
      </div>
    </Card>
  );
}

function LossStrip({ s }: { s: PingSeries }) {
  const { t } = useI18n();
  const buckets = 36;
  const cells = Array.from({ length: buckets }, (_, b) => {
    const slice = s.points.slice(Math.floor((b * s.points.length) / buckets), Math.floor(((b + 1) * s.points.length) / buckets));
    const loss = slice.length ? slice.filter((p) => p.v < 0).length / slice.length : 0;
    return loss === 0 ? undefined : loss < 0.2 ? 'low' : 'high';
  });
  return (
    <div className="min-w-0 text-[12px] text-label-2">
      <div className="flex justify-between gap-2"><span className="truncate">{s.name}</span><span className="readout">{t('丢包')} {s.loss.toFixed(1)}%</span></div>
      <div className="loss-strip">{cells.map((c, i) => <span key={i} data-loss={c} />)}</div>
    </div>
  );
}

function Specs({ v }: { v: NodeView }) {
  const { t } = useI18n();
  const n = v.node;
  const rows: [string, ReactNode][] = [
    [t('系统'), shortOS(n.os)],
    [t('架构'), n.arch],
    [t('虚拟化'), n.virtualization],
    [t('内核'), n.kernel_version],
    [t('处理器'), n.cpu_name ? `${n.cpu_name}${n.cpu_cores ? ` · ${n.cpu_cores} ${t('核')}` : ''}` : ''],
    [t('显卡'), n.gpu_name],
    [t('内存'), n.mem_total ? formatBytes(n.mem_total) : ''],
    [t('交换'), n.swap_total ? formatBytes(n.swap_total) : ''],
    [t('磁盘'), n.disk_total ? formatBytes(n.disk_total) : ''],
  ];
  return (
    <section>
      <div className="group-heading"><h2>{t('规格')}</h2></div>
      <dl className="surface-card overflow-hidden">
        {rows.filter(([, val]) => val).map(([k, val]) => <div key={k} className="kv-row"><dt>{k}</dt><dd>{val}</dd></div>)}
      </dl>
    </section>
  );
}

function Billing({ v }: { v: NodeView }) {
  const { t, lang } = useI18n();
  const n = v.node;
  const price = billing(n.price, n.billing_cycle, n.currency);
  const cycleWord: Record<string, string> = { month: '月', quarter: '季', half: '半年', year: '年' };
  const priceText = !price ? '' : price.free ? t('免费') : `${price.amount}${price.cycle ? ` / ${t(cycleWord[price.cycle])}` : price.days ? ` / ${t('{0} 天', { 0: price.days })}` : ''}`;
  const expiry = v.days === null ? '' : `${new Date(n.expired_at!).toLocaleDateString(lang)} · ${v.days < 0 ? t('已过期 {0} 天', { 0: -v.days }) : t('{0} 天后到期', { 0: v.days })}`;
  if (!priceText && !expiry && !v.traffic && !v.routes.length && !v.tags.length) return null;
  return (
    <section>
      <div className="group-heading"><h2>{t('计费')}</h2></div>
      <dl className="surface-card overflow-hidden">
        {priceText && <div className="kv-row"><dt>{t('价格')}</dt><dd>{priceText}</dd></div>}
        {expiry && <div className="kv-row"><dt>{t('到期')}</dt><dd className={cx(v.days !== null && v.days <= 7 && 'text-[rgb(var(--status-fail-ink))]')}>{expiry}</dd></div>}
        {v.traffic && (
          <div className="kv-row !block">
            <Meter label={t('流量配额')} value={v.traffic.pct} detail={`${formatBytes(v.traffic.used)} / ${formatBytes(v.traffic.limit)}`} />
          </div>
        )}
        {v.routes.length > 0 && <div className="kv-row"><dt>{t('回程')}</dt><dd className="flex flex-wrap justify-end gap-1.5"><RouteChips routes={v.routes} /></dd></div>}
        {v.tags.length > 0 && <div className="kv-row"><dt>{t('标签')}</dt><dd className="flex flex-wrap justify-end gap-1.5">{v.tags.map((tag) => <span key={tag} className="chip">{tag}</span>)}</dd></div>}
      </dl>
    </section>
  );
}

export function NodePage() {
  const { uuid = '' } = useParams();
  const { t } = useI18n();
  const navigate = useNavigate();
  const { nodes, reports, online, source, loaded } = useMonitor();
  const node = nodes.find((n) => n.uuid === uuid);
  const v = node ? viewOf(node, reports[uuid], online.has(uuid)) : null;
  const [hours, setHours] = useState<Range>(24);
  const [records, setRecords] = useState<LoadRecord[] | null>(null);
  const [ping, setPing] = useState<PingSeries[]>([]);

  useEffect(() => {
    if (!node) return;
    let cancelled = false;
    const load = () => {
      source.fetchLoadRecords(uuid, hours).then((r) => { if (!cancelled) setRecords(r); }).catch(() => { if (!cancelled) setRecords([]); });
      source.fetchPingRecords(uuid, hours).then((p) => { if (!cancelled) setPing(pingSeries(p)); }).catch(() => { if (!cancelled) setPing([]); });
    };
    setRecords(null);
    load();
    const timer = setInterval(load, 60_000);
    return () => { cancelled = true; clearInterval(timer); };
  }, [uuid, hours, source, Boolean(node)]);

  const back = () => runNavTransition('pop', () => (history.length > 1 ? navigate(-1) : navigate('/nodes')));
  const backButton = (
    <button type="button" onClick={back} aria-label={t('返回')} className="toolbar-button -ml-2 text-tint hover:bg-[var(--ios-fill-4)]">
      <CaretLeft className="h-5 w-5" weight="bold" />
    </button>
  );

  return (
    <Page header={(scrolled) => (
      <ScrollHeader scrolled={scrolled} leading={backButton}
        title={<span className="inline-flex items-center gap-2.5">{v && <Flag code={v.country} />}{node?.name ?? t('节点')}</span>}
        subtitle={v ? <span className="inline-flex items-center gap-1.5"><StatusDot online={v.online} live />{[v.online ? t('在线') : t('离线'), node?.group, shortOS(node?.os)].filter(Boolean).join(' · ')}</span> : undefined} />
    )}>
      <LoadState>
        {!v ? (
          loaded && (
            <div className="surface-card overview-empty flex-col !gap-3 py-12">
              <HardDrives className="!h-8 !w-8" />
              {t('节点不存在或已隐藏。')}
              <button type="button" className="primary-action" onClick={() => navigate('/')}>{t('回到概览')}</button>
            </div>
          )
        ) : (
          <div className="space-y-7 halo-stagger">
            <LiveGrid v={v} />
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="group-heading !mb-0"><h2>{t('历史')}</h2></div>
                <SegmentedControl value={String(hours)} onChange={(h) => setHours(Number(h) as Range)}
                  options={RANGES.map((h) => ({ value: String(h), label: rangeLabel(h, t) }))} />
              </div>
              {records === null ? (
                <div className="grid gap-4 lg:grid-cols-2">{[0, 1, 2, 3].map((i) => <div key={i} className="surface-card h-[200px] animate-pulse" />)}</div>
              ) : records.length === 0 ? (
                <div className="surface-card overview-empty">{t('暂无数据')}</div>
              ) : (
                <LoadCharts records={records} v={v} />
              )}
              <PingChart series={ping} />
            </section>
            <div className="grid gap-7 lg:grid-cols-2">
              <Specs v={v} />
              <Billing v={v} />
            </div>
          </div>
        )}
      </LoadState>
    </Page>
  );
}
