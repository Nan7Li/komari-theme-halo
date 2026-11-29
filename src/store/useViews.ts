import { useMemo } from 'react';
import { viewOf, type NodeView } from '../lib/view.ts';
import { useMonitor } from './MonitorStore.tsx';

/** Every visible server joined with its latest live report. */
export function useViews(): NodeView[] {
  const { nodes, reports, online } = useMonitor();
  return useMemo(() => nodes.map((n) => viewOf(n, reports[n.uuid], online.has(n.uuid))), [nodes, reports, online]);
}
