// What the UI shows for one server, derived from its static record and latest report.
// Pure (no DOM), so attention rules and sorting are unit-tested.
import { daysLeft, percent, splitTags, trafficUsed } from './format.ts';
import { countryOf } from './flags.ts';
import { isRouteTag, readRoutes, type RouteInfo } from './routes.ts';
import type { KomariNode, Report } from './komari.ts';

export type NodeView = {
  node: KomariNode;
  online: boolean;
  report: Report | null;
  cpu: number;
  mem: number;
  disk: number;
  up: number;
  down: number;
  country: string | null;
  routes: RouteInfo[];
  tags: string[];
  days: number | null;
  traffic: { used: number; limit: number; pct: number } | null;
};

export function viewOf(node: KomariNode, report: Report | undefined, online: boolean): NodeView {
  const r = online ? report ?? null : null;
  const limit = Number(node.traffic_limit) || 0;
  const used = trafficUsed(node.traffic_limit_type, r?.network?.totalUp, r?.network?.totalDown);
  return {
    node,
    online,
    report: r,
    cpu: Math.max(0, Math.min(100, Number(r?.cpu?.usage) || 0)),
    mem: percent(r?.ram?.used, r?.ram?.total || node.mem_total),
    disk: percent(r?.disk?.used, r?.disk?.total || node.disk_total),
    up: Number(r?.network?.up) || 0,
    down: Number(r?.network?.down) || 0,
    country: countryOf(node),
    routes: readRoutes(node),
    tags: splitTags(node.tags).filter((t) => !isRouteTag(t)),
    days: daysLeft(node.expired_at),
    traffic: limit > 0 && r ? { used, limit, pct: percent(used, limit) } : null,
  };
}

export type Issue = { uuid: string; kind: 'offline' | 'cpu' | 'mem' | 'disk' | 'traffic' | 'expiry'; value: number; severe: boolean };

/** Things worth a look, most severe first. Thresholds follow the meter colours (90 %) and a 7-day expiry window. */
export function issuesOf(views: NodeView[]): Issue[] {
  const out: Issue[] = [];
  for (const v of views) {
    const uuid = v.node.uuid;
    if (!v.online) out.push({ uuid, kind: 'offline', value: 0, severe: true });
    else {
      if (v.cpu >= 90) out.push({ uuid, kind: 'cpu', value: v.cpu, severe: v.cpu >= 97 });
      if (v.mem >= 90) out.push({ uuid, kind: 'mem', value: v.mem, severe: v.mem >= 97 });
      if (v.disk >= 90) out.push({ uuid, kind: 'disk', value: v.disk, severe: v.disk >= 97 });
      if (v.traffic && v.traffic.pct >= 85) out.push({ uuid, kind: 'traffic', value: v.traffic.pct, severe: v.traffic.pct >= 98 });
    }
    if (v.days !== null && v.days <= 7) out.push({ uuid, kind: 'expiry', value: v.days, severe: v.days <= 1 });
  }
  return out.sort((a, b) => Number(b.severe) - Number(a.severe));
}

export type SortKey = 'default' | 'name' | 'cpu' | 'traffic';

export function sortViews(views: NodeView[], key: SortKey): NodeView[] {
  const byWeight = (a: NodeView, b: NodeView) => (Number(a.node.weight) || 0) - (Number(b.node.weight) || 0) || a.node.name.localeCompare(b.node.name);
  const list = [...views];
  switch (key) {
    case 'name': return list.sort((a, b) => a.node.name.localeCompare(b.node.name));
    case 'cpu': return list.sort((a, b) => Number(b.online) - Number(a.online) || b.cpu - a.cpu);
    case 'traffic': return list.sort((a, b) => Number(b.online) - Number(a.online) || b.up + b.down - (a.up + a.down));
    default: return list.sort((a, b) => Number(b.online) - Number(a.online) || byWeight(a, b));
  }
}

/** Case-insensitive match on name, group, region, OS and tags. */
export function matches(v: NodeView, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const n = v.node;
  return [n.name, n.group, n.region, n.os, n.tags, n.public_remark].some((s) => String(s ?? '').toLowerCase().includes(q));
}
