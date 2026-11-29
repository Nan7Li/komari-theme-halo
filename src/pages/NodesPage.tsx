import { useMemo, useState } from 'react';
import { MagnifyingGlass, Rows, SquaresFour } from '@phosphor-icons/react';
import { useI18n } from '../lib/i18n.tsx';
import { matches, sortViews, type SortKey } from '../lib/view.ts';
import { useMonitor } from '../store/MonitorStore.tsx';
import { useViews } from '../store/useViews.ts';
import { Page, ScrollHeader, SegmentedControl } from '../components/ios/primitives.tsx';
import { NodeCard, NodeRow, useOpenNode } from '../components/NodeRow.tsx';
import { LoadState } from '../components/LoadState.tsx';
import type { View } from '../lib/config.ts';

const SORTS: { value: SortKey; label: string }[] = [
  { value: 'default', label: '默认' },
  { value: 'name', label: '名称' },
  { value: 'cpu', label: 'CPU 占用' },
  { value: 'traffic', label: '流量' },
];

export function NodesPage() {
  const { t } = useI18n();
  const { config, prefs, setPrefs, sparks } = useMonitor();
  const views = useViews();
  const open = useOpenNode();
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<string | null>(null);
  const [sort, setSort] = useState<SortKey>('default');
  const view: View = prefs.view ?? config.defaultView;

  const groups = useMemo(() => {
    const count = new Map<string, number>();
    for (const v of views) if (v.node.group) count.set(v.node.group, (count.get(v.node.group) ?? 0) + 1);
    return [...count.entries()];
  }, [views]);
  const shown = useMemo(
    () => sortViews(views.filter((v) => (!group || v.node.group === group) && matches(v, query)), sort),
    [views, group, query, sort],
  );
  const online = views.filter((v) => v.online).length;

  return (
    <Page header={(scrolled) => (
      <ScrollHeader scrolled={scrolled} title={t('节点')} subtitle={`${t('在线')} ${online} / ${views.length}`}
        trailing={<SegmentedControl label={t('节点视图')} value={view} onChange={(v) => setPrefs({ view: v })} className="w-[92px]"
          options={[{ value: 'list', label: <Rows className="h-4 w-4" aria-label={t('列表')} /> }, { value: 'grid', label: <SquaresFour className="h-4 w-4" aria-label={t('卡片')} /> }]} />} />
    )}>
      <LoadState>
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <label className="search-field min-w-[200px]">
              <MagnifyingGlass />
              <input className="ios-input" type="search" placeholder={t('搜索节点')} value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
            <SegmentedControl label={t('排序')} value={sort} onChange={setSort} options={SORTS.map((s) => ({ value: s.value, label: t(s.label) }))} />
          </div>
          {groups.length > 1 && (
            <div className="chips-row" role="group" aria-label={t('分组')}>
              <button type="button" className="filter-chip ios-press" aria-pressed={group === null} onClick={() => setGroup(null)}>{t('全部')}<small>{views.length}</small></button>
              {groups.map(([g, n]) => (
                <button key={g} type="button" className="filter-chip ios-press" aria-pressed={group === g} onClick={() => setGroup(group === g ? null : g)}>{g}<small>{n}</small></button>
              ))}
            </div>
          )}
          {shown.length === 0 ? (
            <div className="surface-card overview-empty"><MagnifyingGlass />{t('没有匹配的节点')}</div>
          ) : view === 'grid' ? (
            <div className="node-grid halo-stagger">{shown.map((v) => <NodeCard key={v.node.uuid} v={v} spark={sparks[v.node.uuid]?.cpu} onOpen={open} />)}</div>
          ) : (
            <div className="surface-card node-list halo-stagger is-rows overflow-hidden">{shown.map((v) => <NodeRow key={v.node.uuid} v={v} onOpen={open} />)}</div>
          )}
        </div>
      </LoadState>
    </Page>
  );
}
