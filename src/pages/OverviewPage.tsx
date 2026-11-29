import { useMemo, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowSquareOut, ChartLineUp, Cpu, Database, HardDrive, Hourglass, Megaphone, Memory, Pulse, WifiSlash, X, CheckCircle, Gauge } from '@phosphor-icons/react';
import { formatBytes, formatSpeed, splitUnit } from '../lib/format.ts';
import { useI18n, type T } from '../lib/i18n.tsx';
import { issuesOf, sortViews, type Issue, type NodeView } from '../lib/view.ts';
import { useMonitor } from '../store/MonitorStore.tsx';
import { useViews } from '../store/useViews.ts';
import { InsetGroup, ListRow, Page } from '../components/ios/primitives.tsx';
import { RollingValue } from '../components/ios/RollingValue.tsx';
import { Flag, Sparkline } from '../components/bits.tsx';
import { NodeRow, useOpenNode } from '../components/NodeRow.tsx';
import { BrandMark } from '../components/shell/AppShell.tsx';
import { LoadState } from '../components/LoadState.tsx';
import { cx } from '../lib/motion.ts';

function greetingKey(h = new Date().getHours()) {
  return h < 11 ? '早安' : h < 18 ? '午安' : '晚上好';
}

function SiteHeader() {
  const { t } = useI18n();
  const { config, prefs, setPrefs } = useMonitor();
  const showNotice = config.announcement && prefs.dismissed !== config.announcement;
  return (
    <div className="space-y-4 pt-2 pb-6 lg:pt-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="site-header" data-style={config.headerStyle}>
          <BrandMark />
          <div className="min-w-0">
            {config.greeting && <p className="!mt-0 mb-1 text-[13px] font-medium text-tint">{t(greetingKey())}</p>}
            <h1 className="truncate text-label">{config.title}</h1>
            {config.subtitle && config.headerStyle === 'large' && <p className="truncate">{config.subtitle}</p>}
          </div>
        </div>
        {config.links.length > 0 && (
          <nav className="site-links" aria-label="Links">
            {config.links.map((l) => (
              <a key={l.url + l.name} className="site-link ios-press" href={l.url} target={l.url.startsWith('/') ? undefined : '_blank'} rel="noopener noreferrer">
                {l.name}<ArrowSquareOut className="h-3.5 w-3.5 opacity-60" />
              </a>
            ))}
          </nav>
        )}
      </div>
      {showNotice && (
        <div className="announcement" role="note">
          <Megaphone className="h-4 w-4" weight="fill" />
          <p className="min-w-0 flex-1 whitespace-pre-line">{config.announcement}</p>
          <button type="button" className="-my-1 flex h-7 w-7 flex-none cursor-pointer items-center justify-center rounded-full text-label-2 hover:bg-[var(--ios-fill-3)]"
            aria-label={t('关闭公告')} onClick={() => setPrefs({ dismissed: config.announcement })}>
            <X className="h-3.5 w-3.5" weight="bold" />
          </button>
        </div>
      )}
    </div>
  );
}

function Value({ text }: { text: string }) {
  const { num, unit } = splitUnit(text);
  return <div className="halo-widget-value readout">{num}<small>{unit}</small></div>;
}

function Widgets({ views }: { views: NodeView[] }) {
  const { t } = useI18n();
  const { totals } = useMonitor();
  const online = views.filter((v) => v.online);
  const offline = views.length - online.length;
  const up = online.reduce((s, v) => s + v.up, 0);
  const down = online.reduce((s, v) => s + v.down, 0);
  const totalUp = online.reduce((s, v) => s + (Number(v.report?.network?.totalUp) || 0), 0);
  const totalDown = online.reduce((s, v) => s + (Number(v.report?.network?.totalDown) || 0), 0);
  const avg = (pick: (v: NodeView) => number) => (online.length ? online.reduce((s, v) => s + pick(v), 0) / online.length : 0);
  const cpu = avg((v) => v.cpu);
  const mem = avg((v) => v.mem);
  const disk = avg((v) => v.disk);
  const pct = views.length ? (online.length / views.length) * 100 : 0;

  return (
    <div className="halo-widgets halo-stagger">
      <section className="halo-widget" style={{ '--widget-tint': offline ? 'var(--ios-orange)' : 'var(--ios-green)' } as CSSProperties}>
        <div className="halo-widget-title"><Pulse weight="bold" />{t('在线')}</div>
        <div className="halo-widget-body">
          <div className="halo-widget-value readout"><RollingValue value={online.length} /><small>/ {views.length}</small></div>
          <div className="halo-widget-caption">{offline ? t('{0} 台离线', { 0: offline }) : t('全部在线')}</div>
          <div className={cx('halo-meter mt-auto', offline > 0 && 'has-fault')}><span style={{ width: `${pct}%` }} /></div>
        </div>
      </section>
      <section className="halo-widget" style={{ '--widget-tint': 'var(--color-primary-rgb)' } as CSSProperties}>
        <div className="halo-widget-title"><ChartLineUp weight="bold" />{t('实时流量')}</div>
        <div className="halo-widget-body">
          <Value text={formatSpeed(down)} />
          <div className="halo-widget-caption readout">↑ {formatSpeed(up)}</div>
        </div>
        <Sparkline className="halo-widget-spark" values={totals.down} second={totals.up} floor={1024} />
      </section>
      <section className="halo-widget" style={{ '--widget-tint': 'var(--ios-clay)' } as CSSProperties}>
        <div className="halo-widget-title"><Database weight="bold" />{t('总流量')}</div>
        <div className="halo-widget-body">
          <Value text={formatBytes(totalUp + totalDown)} />
          <div className="mt-auto pt-3">
            <div className="halo-stat-line"><span>{t('上传')}</span><strong className="readout">{formatBytes(totalUp)}</strong></div>
            <div className="halo-stat-line"><span>{t('下载')}</span><strong className="readout">{formatBytes(totalDown)}</strong></div>
          </div>
        </div>
      </section>
      <section className="halo-widget" style={{ '--widget-tint': 'var(--ios-plum)' } as CSSProperties}>
        <div className="halo-widget-title"><Gauge weight="bold" />{t('平均负载')}</div>
        <div className="halo-widget-body">
          <div className="halo-widget-value readout">{Math.round(cpu)}<small>% CPU</small></div>
          <div className="mt-auto pt-3">
            <div className="halo-stat-line"><span>{t('内存')}</span><strong className="readout">{Math.round(mem)}%</strong></div>
            <div className="halo-stat-line"><span>{t('磁盘')}</span><strong className="readout">{Math.round(disk)}%</strong></div>
          </div>
        </div>
      </section>
    </div>
  );
}

const ISSUE: Record<Issue['kind'], { label: string; icon: ReactNode; bg: string }> = {
  offline: { label: '节点离线', icon: <WifiSlash />, bg: 'bg-[rgb(var(--ios-red))]' },
  cpu: { label: 'CPU 繁忙', icon: <Cpu />, bg: 'bg-[rgb(var(--ios-orange))]' },
  mem: { label: '内存不足', icon: <Memory />, bg: 'bg-[rgb(var(--ios-orange))]' },
  disk: { label: '磁盘将满', icon: <HardDrive />, bg: 'bg-[rgb(var(--ios-orange))]' },
  traffic: { label: '流量将尽', icon: <ChartLineUp />, bg: 'bg-[rgb(var(--ios-clay))]' },
  expiry: { label: '到期', icon: <Hourglass />, bg: 'bg-[rgb(var(--ios-plum))]' },
};

function issueDetail(i: Issue, t: T) {
  if (i.kind === 'expiry') return i.value < 0 ? t('已过期 {0} 天', { 0: -i.value }) : i.value === 0 ? t('今天到期') : t('{0} 天后到期', { 0: i.value });
  if (i.kind === 'offline') return t('离线');
  return `${Math.round(i.value)}%`;
}

function Attention({ views }: { views: NodeView[] }) {
  const { t } = useI18n();
  const open = useOpenNode();
  const issues = useMemo(() => issuesOf(views), [views]);
  const byId = useMemo(() => new Map(views.map((v) => [v.node.uuid, v])), [views]);
  return (
    <InsetGroup title={<>{t('需要关注')}{issues.length > 0 && <small>{issues.length}</small>}</>}>
      {issues.length === 0 ? (
        <div className="overview-empty"><CheckCircle weight="fill" className="!text-[rgb(var(--ios-green))]" />{t('所有节点运行正常。')}</div>
      ) : (
        <div className="halo-stagger is-rows is-late">
          {issues.slice(0, 6).map((i, k) => {
            const v = byId.get(i.uuid)!;
            const meta = ISSUE[i.kind];
            return (
              <ListRow key={`${i.uuid}-${i.kind}`} icon={meta.icon} iconBg={meta.bg} title={v.node.name}
                subtitle={<span className="inline-flex items-center gap-1.5"><Flag code={v.country} className="!h-2.5 !w-3.5 rounded-[2px]" />{i.kind === 'expiry' ? issueDetail(i, t) : t(meta.label)}</span>}
                trailing={i.kind === 'expiry' ? null : <span className={cx('readout', i.severe && 'text-[rgb(var(--status-fail-ink))]')}>{issueDetail(i, t)}</span>}
                chevron onClick={() => open(i.uuid)} divider={k < Math.min(issues.length, 6) - 1} />
            );
          })}
        </div>
      )}
    </InsetGroup>
  );
}

export function OverviewPage() {
  const { t } = useI18n();
  const { loaded } = useMonitor();
  const views = useViews();
  const open = useOpenNode();
  const top = useMemo(() => sortViews(views, 'default').slice(0, 8), [views]);

  return (
    <Page header={() => null}>
      <div className="lg:hidden" style={{ height: 'max(8px, env(safe-area-inset-top))' }} />
      <SiteHeader />
      <LoadState>
        <div className="space-y-7">
          <Widgets views={views} />
          <div className="grid gap-7 xl:grid-cols-[minmax(0,1fr)_340px]">
            <section className="min-w-0 xl:order-1">
              <div className="group-heading">
                <h2>{t('节点')}<small>{views.length}</small></h2>
                {views.length > top.length && <Link to="/nodes">{t('全部')}</Link>}
              </div>
              <div className="surface-card node-list halo-stagger is-rows is-late overflow-hidden">
                {top.map((v) => <NodeRow key={v.node.uuid} v={v} onOpen={open} />)}
              </div>
            </section>
            {loaded && <div className="xl:order-2"><Attention views={views} /></div>}
          </div>
        </div>
      </LoadState>
    </Page>
  );
}
