import { ArrowSquareOut, Info, LockKey, Monitor, Moon, Sun, Translate, Rows, PaintBrush, Flask } from '@phosphor-icons/react';
import { LANGS, useI18n } from '../lib/i18n.tsx';
import type { ThemeMode, View } from '../lib/config.ts';
import { useMonitor } from '../store/MonitorStore.tsx';
import { InsetGroup, ListRow, Page, ScrollHeader, SegmentedControl } from '../components/ios/primitives.tsx';
import { RouteCheck } from '../components/RouteCheck.tsx';

export function SettingsPage() {
  const { t } = useI18n();
  const { prefs, setPrefs, config, lang, me, demo } = useMonitor();
  const view: View = prefs.view ?? config.defaultView;
  const control = 'w-full sm:w-auto sm:min-w-[260px]';

  return (
    <Page header={(scrolled) => <ScrollHeader scrolled={scrolled} title={t('设置')} />}>
      <div className="mx-auto max-w-[720px] space-y-7 halo-stagger">
        <InsetGroup title={t('外观')}>
          <div className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="inline-flex items-center gap-3 text-[15px] text-label"><span className="list-row-icon flex items-center justify-center bg-tint"><Monitor weight="fill" /></span>{t('深浅色')}</span>
            <SegmentedControl className={control} label={t('深浅色')} value={prefs.mode} onChange={(mode: ThemeMode) => setPrefs({ mode })} options={[
              { value: 'system', label: t('跟随系统') },
              { value: 'light', label: <><Sun className="h-3.5 w-3.5" weight="bold" />{t('浅色')}</> },
              { value: 'dark', label: <><Moon className="h-3.5 w-3.5" weight="bold" />{t('深色')}</> },
            ]} />
          </div>
          <div className="ios-divider ml-[58px]" />
          <div className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="inline-flex items-center gap-3 text-[15px] text-label"><span className="list-row-icon flex items-center justify-center bg-[rgb(var(--ios-olive))] text-white"><Translate weight="fill" /></span>{t('语言')}</span>
            <SegmentedControl className={control} label={t('语言')} value={lang} onChange={(l) => setPrefs({ lang: l })}
              options={LANGS.map((l) => ({ value: l.id, label: l.label }))} />
          </div>
          <div className="ios-divider ml-[58px]" />
          <div className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="inline-flex items-center gap-3 text-[15px] text-label"><span className="list-row-icon flex items-center justify-center bg-[rgb(var(--ios-sand))] text-white"><Rows weight="fill" /></span>{t('节点视图')}</span>
            <SegmentedControl className={control} label={t('节点视图')} value={view} onChange={(v) => setPrefs({ view: v })}
              options={[{ value: 'list', label: t('列表') }, { value: 'grid', label: t('卡片') }]} />
          </div>
        </InsetGroup>

        <InsetGroup title={t('回程检测')} footer={me?.logged_in ? undefined : t('登录 Komari 后台后可用。')}>
          {me?.logged_in ? <RouteCheck /> : (
            <ListRow icon={<LockKey />} iconBg="bg-[rgb(var(--ios-gray))]" title={t('管理')} subtitle={t('登录 Komari 后台后可用。')} divider={false}
              trailing={<a href="./admin" className="inline-flex items-center gap-1 text-tint">{t('登录')}<ArrowSquareOut className="h-3.5 w-3.5" /></a>} />
          )}
        </InsetGroup>

        <InsetGroup title={t('关于')}>
          <ListRow icon={<PaintBrush />} iconBg="bg-[rgb(var(--ios-plum))]" title={t('主题')} trailing={<span>Halo · {t(config.palette === 'paper' ? '暖纸' : '水墨')}</span>} />
          <ListRow icon={<Info />} title={t('版本')} trailing={<span className="readout">{__APP_VERSION__}</span>} divider={demo} />
          {demo && <ListRow icon={<Flask />} iconBg="bg-[rgb(var(--ios-orange))]" title={t('演示数据')} subtitle="?demo" divider={false} />}
        </InsetGroup>
        <p className="text-center text-[12px] text-label-3">
          Powered by <a className="hover:text-tint" href="https://github.com/komari-monitor/komari" target="_blank" rel="noopener noreferrer">Komari Monitor</a>
        </p>
      </div>
    </Page>
  );
}
