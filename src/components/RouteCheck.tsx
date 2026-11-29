// Admin-only return-route check: runs backtrace on every online server and writes
// the result into the server's tags. Progress lives in lib/routecheck (module state),
// so leaving the page and coming back keeps it.
import { useState, useSyncExternalStore } from 'react';
import { CheckCircle, CircleNotch, Path, WarningCircle, WifiSlash, Clock } from '@phosphor-icons/react';
import { useI18n, type T } from '../lib/i18n.tsx';
import { getRun, startRouteCheck, subscribeRun, type RunStatus } from '../lib/routecheck.ts';
import { BACKTRACE_CMD, CARRIERS, routeLevel, type RouteInfo, type Routes } from '../lib/routes.ts';
import { useMonitor } from '../store/MonitorStore.tsx';
import { Flag, RouteChips } from './bits.tsx';
import { toast } from './ios/primitives.tsx';
import { countryOf } from '../lib/flags.ts';

const REASON: Record<string, string> = {
  disabled: '未开启远程执行', arch: '不支持的架构', download: '下载失败', output: '无法解析输出', empty: '未识别到线路', save: '保存失败',
};

const routesAsInfo = (routes: Routes): RouteInfo[] =>
  CARRIERS.filter((c) => routes[c]).map((c) => ({ carrier: c, route: routes[c]!, level: routeLevel(routes[c]!) }));

function StatusCell({ s, t }: { s: RunStatus | undefined; t: T }) {
  if (!s) return null;
  switch (s.state) {
    case 'pending': return <span className="inline-flex items-center gap-1.5 text-label-2"><CircleNotch className="h-4 w-4 animate-spin" />{t('检测中')}</span>;
    case 'saving': return <span className="inline-flex items-center gap-1.5 text-label-2"><CircleNotch className="h-4 w-4 animate-spin" />{t('保存中')}</span>;
    case 'done': return <span className="inline-flex flex-wrap items-center justify-end gap-1.5"><RouteChips routes={routesAsInfo(s.routes)} /><CheckCircle className="h-4 w-4 text-[rgb(var(--ios-green))]" weight="fill" /></span>;
    case 'offline': return <span className="inline-flex items-center gap-1.5 text-label-3"><WifiSlash className="h-4 w-4" />{t('离线')}</span>;
    case 'timeout': return <span className="chip" data-tone="warn"><Clock className="h-3 w-3" />{t('超时')}</span>;
    case 'failed': return <span className="chip" data-tone="fail" title={s.msg}><WarningCircle className="h-3 w-3" weight="fill" />{t(REASON[s.reason] ?? '失败')}</span>;
  }
}

export function RouteCheck() {
  const { t } = useI18n();
  const { me, nodes, online, source, reloadNodes } = useMonitor();
  const run = useSyncExternalStore(subscribeRun, getRun);
  const [code, setCode] = useState('');
  const needCode = Boolean(me?.['2fa_enabled']);
  const targets = nodes.filter((n) => online.has(n.uuid));
  const shown = Object.keys(run.statuses).length ? nodes.filter((n) => run.statuses[n.uuid]) : [];

  const start = () => {
    void startRouteCheck(source, targets.map((n) => n.uuid), code.trim(), () => {
      void reloadNodes();
      toast(t('检测完成，标签已更新。'), 'success');
    });
  };

  return (
    <div>
      <div className="flex flex-col gap-3 px-4 py-4">
        <div className="flex items-start gap-3">
          <span className="list-row-icon flex flex-none items-center justify-center bg-[rgb(var(--ios-clay))] text-white"><Path weight="fill" /></span>
          <p className="text-[13px] leading-relaxed text-label-2">{t('在全部在线节点上运行 backtrace，结果写入节点标签（例如 回程電信:CN2 GIA），访客也能看到。')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {needCode && (
            <input className="ios-input !w-[140px] readout" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder={t('两步验证码')}
              value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} aria-label={t('两步验证码')} />
          )}
          <button type="button" className="primary-action" disabled={run.running || targets.length === 0 || (needCode && code.length < 6)} onClick={start}>
            {run.running ? <CircleNotch className="h-4 w-4 animate-spin" weight="bold" /> : <Path className="h-4 w-4" weight="bold" />}
            {t(run.running ? '检测中' : '开始检测')}
          </button>
          {targets.length === 0 && <span className="text-[12px] text-label-2">{t('没有在线节点。')}</span>}
        </div>
        {run.error && <p className="text-[12px] text-[rgb(var(--status-fail-ink))] break-all">{t('失败')}: {run.error}</p>}
      </div>
      {shown.map((n) => (
        <div key={n.uuid} className="rc-row">
          <Flag code={countryOf(n)} />
          <span className="min-w-0 flex-1 truncate">{n.name}</span>
          <StatusCell s={run.statuses[n.uuid]} t={t} />
        </div>
      ))}
      <details className="px-4 pb-4 text-[12px] text-label-2">
        <summary className="cursor-pointer py-1 select-none">{t('查看命令')}</summary>
        <pre className="code-block mt-2">{BACKTRACE_CMD}</pre>
      </details>
    </div>
  );
}
