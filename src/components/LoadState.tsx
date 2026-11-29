import type { ReactNode } from 'react';
import { ArrowClockwise, WarningCircle } from '@phosphor-icons/react';
import { useI18n } from '../lib/i18n.tsx';
import { useMonitor } from '../store/MonitorStore.tsx';

/** Error with retry, or a quiet skeleton, until the first node list arrives. */
export function LoadState({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const { loaded, error, retry } = useMonitor();
  if (error && !loaded) {
    return (
      <div className="surface-card flex flex-col items-center gap-3 px-6 py-10 text-center">
        <WarningCircle className="h-8 w-8 text-[rgb(var(--ios-red))]" weight="fill" />
        <div className="text-[15px] font-semibold text-label">{t('加载失败')}</div>
        <p className="max-w-sm text-[13px] text-label-2 break-all">{error}</p>
        <button type="button" className="primary-action mt-1" onClick={retry}><ArrowClockwise className="h-4 w-4" weight="bold" />{t('重试')}</button>
      </div>
    );
  }
  if (!loaded) {
    return (
      <div className="space-y-7" aria-busy="true">
        <div className="halo-widgets">{[0, 1, 2, 3].map((i) => <div key={i} className="halo-widget animate-pulse" />)}</div>
        <div className="surface-card h-64 animate-pulse" />
      </div>
    );
  }
  return <>{children}</>;
}
