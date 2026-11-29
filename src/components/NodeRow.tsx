import { memo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowUp, CaretRight } from '@phosphor-icons/react';
import { formatSpeed, formatUptime, shortOS } from '../lib/format.ts';
import { useI18n } from '../lib/i18n.tsx';
import { runNavTransition } from '../lib/motion.ts';
import type { NodeView } from '../lib/view.ts';
import { Flag, Meter, RouteChips, Sparkline, StatusDot } from './bits.tsx';

export function useOpenNode() {
  const navigate = useNavigate();
  return (uuid: string) => runNavTransition('push', () => navigate(`/node/${uuid}`));
}

function Sub({ v }: { v: NodeView }) {
  const { t } = useI18n();
  const parts = [shortOS(v.node.os), v.online && v.report?.uptime ? `${t('运行')} ${formatUptime(v.report.uptime)}` : !v.online ? t('离线') : ''].filter(Boolean);
  return <>{parts.join(' · ')}</>;
}

export const NodeRow = memo(function NodeRow({ v, onOpen }: { v: NodeView; onOpen: (uuid: string) => void }) {
  const { t } = useI18n();
  return (
    <button type="button" className="node-row ios-press" data-online={v.online} onClick={() => onOpen(v.node.uuid)}>
      <div className="node-row-head">
        <Flag code={v.country} />
        <div className="node-row-titles">
          <div className="node-row-name"><span>{v.node.name}</span><StatusDot online={v.online} /></div>
          <div className="node-row-sub"><RouteChips routes={v.routes} /><span className="truncate"><Sub v={v} /></span></div>
        </div>
      </div>
      <div className="node-row-meters">
        <Meter label="CPU" value={v.cpu} />
        <Meter label={t('内存')} value={v.mem} />
        <Meter label={t('磁盘')} value={v.disk} />
      </div>
      <div className="node-row-net readout">
        <span><ArrowUp weight="bold" /><b>{formatSpeed(v.up)}</b></span>
        <span><ArrowDown weight="bold" /><b>{formatSpeed(v.down)}</b></span>
      </div>
      <CaretRight className="node-row-chev h-4 w-4" aria-hidden="true" />
    </button>
  );
});

export const NodeCard = memo(function NodeCard({ v, spark, onOpen }: { v: NodeView; spark?: number[]; onOpen: (uuid: string) => void }) {
  const { t } = useI18n();
  return (
    <button type="button" className="node-card ios-press" data-online={v.online} onClick={() => onOpen(v.node.uuid)}>
      <div className="flex min-w-0 items-center gap-2.5">
        <Flag code={v.country} />
        <div className="min-w-0 flex-1">
          <div className="node-row-name"><span>{v.node.name}</span><StatusDot online={v.online} /></div>
          <div className="node-row-sub"><span className="truncate"><Sub v={v} /></span></div>
        </div>
      </div>
      {v.routes.length > 0 && <div className="-mt-1 flex flex-wrap gap-1.5"><RouteChips routes={v.routes} /></div>}
      <div className="node-card-body">
        <Meter label="CPU" value={v.cpu} />
        <Meter label={t('内存')} value={v.mem} />
        <Meter label={t('磁盘')} value={v.disk} />
        <Sparkline className="node-card-spark" values={spark ?? []} floor={10} height={34} />
      </div>
      <div className="node-card-foot readout">
        <span>↑ <b>{formatSpeed(v.up)}</b></span>
        <span>↓ <b>{formatSpeed(v.down)}</b></span>
      </div>
    </button>
  );
});
