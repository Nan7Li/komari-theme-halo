import { useState, type MouseEvent, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { m } from 'motion/react';
import { GearSix, HardDrives, SidebarSimple, SquaresFour, WifiSlash, type Icon as PhosphorIcon } from '@phosphor-icons/react';
import { cx, MOTION, runNavTransition } from '../../lib/motion.ts';
import { useI18n } from '../../lib/i18n.tsx';
import { useMonitor } from '../../store/MonitorStore.tsx';
import { useViews } from '../../store/useViews.ts';
import { sortViews } from '../../lib/view.ts';
import { ToastHost } from '../ios/primitives.tsx';
import { LiquidGlass } from '../glass/LiquidGlass.tsx';
import { Flag, StatusDot } from '../bits.tsx';

type NavItem = { to: string; label: string; icon: PhosphorIcon };
const NAV: NavItem[] = [
  { to: '/', label: '概览', icon: SquaresFour },
  { to: '/nodes', label: '节点', icon: HardDrives },
  { to: '/settings', label: '设置', icon: GearSix },
];

/** Left-to-right tab position, so a tab switch knows which way to slide. A server page sits under "节点". */
export function tabIndex(pathname: string): number {
  if (pathname === '/') return 0;
  if (pathname.startsWith('/nodes') || pathname.startsWith('/node/')) return 1;
  if (pathname.startsWith('/settings')) return 2;
  return 3;
}
const isActive = (to: string, pathname: string) => (to === '/' ? pathname === '/' : tabIndex(pathname) === tabIndex(to));
const isPlainClick = (e: MouseEvent<HTMLElement>) => !e.defaultPrevented && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

export function BrandMark({ className }: { className?: string }) {
  const { config } = useMonitor();
  return (
    <span className={cx('brand-mark', className)} aria-hidden="true">
      {config.logo ? <img src={config.logo} alt="" /> : (config.title.trim()[0] ?? 'K').toUpperCase()}
    </span>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { config, liveState, loaded } = useMonitor();
  const views = useViews();
  const [collapsed, setCollapsed] = useState(false);

  const go = (to: string) => (e: MouseEvent<HTMLAnchorElement>) => {
    if (!isPlainClick(e)) return;
    e.preventDefault();
    if (pathname === to) return;
    const from = tabIndex(pathname);
    const next = tabIndex(to);
    // Leaving a server page for its own tab drills back out; other switches slide sideways.
    const dir = from === next ? 'pop' : next > from ? 'forward' : 'back';
    runNavTransition(dir, () => navigate(to));
  };
  const openNode = (uuid: string) => {
    const to = `/node/${uuid}`;
    if (pathname !== to) runNavTransition(pathname.startsWith('/node/') ? 'forward' : 'push', () => navigate(to));
  };

  const onlineCount = views.filter((v) => v.online).length;
  const sidebarNodes = sortViews(views, 'default');

  return (
    <div className="halo-wallpaper relative flex h-dvh w-full overflow-hidden">
      <ToastHost />
      <aside className="workspace-sidebar hidden flex-col lg:flex" data-collapsed={collapsed}>
        <div className="workspace-brand">
          <BrandMark />
          <div className="sidebar-detail min-w-0"><strong>{config.title}</strong><small>{config.subtitle || 'Komari Monitor'}</small></div>
        </div>
        <nav aria-label={t('主导航')} className="space-y-1">
          {NAV.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.to, pathname);
            return (
              <NavLink key={item.to} to={item.to} end={item.to === '/'} onClick={go(item.to)} title={collapsed ? t(item.label) : undefined}
                aria-label={t(item.label)} aria-current={active ? 'page' : undefined} className="workspace-nav-link">
                {active && <m.span layoutId="nav-selection" transition={MOTION.tab} aria-hidden="true" className="workspace-nav-selection absolute inset-0 -z-10 rounded-[inherit]" />}
                <Icon className={cx('nav-icon h-[18px] w-[18px] shrink-0', active && 'is-active')} weight={active ? 'fill' : 'regular'} />
                <span className="sidebar-detail min-w-0 flex-1 truncate">{t(item.label)}</span>
                {item.to === '/nodes' && loaded && <span className="sidebar-detail readout text-[11px] text-label-3">{onlineCount}/{views.length}</span>}
              </NavLink>
            );
          })}
        </nav>
        {!collapsed && sidebarNodes.length > 0 && (
          <div className="ios-scroll -mx-1 mt-1 min-h-0 flex-1 px-1">
            <div className="workspace-nav-caption">{t('节点')}</div>
            {sidebarNodes.map((v) => (
              <button key={v.node.uuid} type="button" className="sidebar-node" onClick={() => openNode(v.node.uuid)}
                aria-current={pathname === `/node/${v.node.uuid}` ? 'page' : undefined}>
                <Flag code={v.country} className="!h-3 !w-4 rounded-[3px]" />
                <span className="min-w-0 flex-1 truncate">{v.node.name}</span>
                {v.online ? <small className="readout">{Math.round(v.cpu)}%</small> : <StatusDot online={false} />}
              </button>
            ))}
          </div>
        )}
        <div className="mt-auto space-y-2 pt-4">
          {!collapsed && (
            <div className={cx('flex items-center gap-2 px-3 text-[11px] text-label-2', liveState === 'live' ? 'status-ok' : 'status-progress')}>
              <span className={cx('live-dot', liveState === 'live' && 'is-live')} />
              {t(liveState === 'live' ? '实时同步中' : liveState === 'connecting' ? '连接中' : '正在重新连接')}
            </div>
          )}
          <button type="button" onClick={() => setCollapsed(!collapsed)} aria-label={t(collapsed ? '显示侧栏' : '收起侧栏')} className="workspace-nav-link w-full">
            <SidebarSimple className="h-[18px] w-[18px]" /><span className="sidebar-detail text-[11px]">{t('收起侧栏')}</span>
          </button>
        </div>
      </aside>

      <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
        {liveState === 'offline' && (
          <div role="status" className="status-progress flex items-center justify-center gap-2 bg-[rgb(var(--status)/0.1)] px-3 py-2 text-[12px] text-[rgb(var(--status-ink))]">
            <WifiSlash className="h-3.5 w-3.5" weight="bold" />{t('连接已断开，正在重连…')}
          </div>
        )}
        <div key={pathname} className="ios-page-frame flex min-h-0 flex-1 flex-col">{children}</div>
      </main>

      <div className="ios-floating-nav pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-[max(12px,env(safe-area-inset-bottom))] lg:hidden">
        <LiquidGlass variant="dock" bezel={14} refraction={0.45} chromatic={false} radius={30} className="pointer-events-auto w-full max-w-[360px] rounded-full p-1.5">
          <nav aria-label={t('主导航')} className="relative flex min-h-[54px] w-full items-stretch">
            {NAV.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.to, pathname);
              return (
                <NavLink key={item.to} to={item.to} end={item.to === '/'} onClick={go(item.to)} aria-label={t(item.label)} aria-current={active ? 'page' : undefined}
                  className={cx('relative isolate flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-full text-[11px] font-semibold transition-colors duration-150', active ? 'text-label' : 'text-label-2')}>
                  {active && <m.span layoutId="tab-droplet" transition={MOTION.tab} aria-hidden="true" className="ios-tab-droplet absolute inset-0 -z-10 rounded-full" />}
                  <Icon className={cx('nav-icon h-[24px] w-[24px]', active && 'is-active text-tint')} weight={active ? 'fill' : 'regular'} />
                  <span>{t(item.label)}</span>
                </NavLink>
              );
            })}
          </nav>
        </LiquidGlass>
      </div>
    </div>
  );
}
