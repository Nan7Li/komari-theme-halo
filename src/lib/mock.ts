// Demo data source (open the site with ?demo). Same interface as the server,
// so the theme can be previewed without a running Komari. ?demo&admin also
// signs in as a demo admin so the route check can be tried.
import type { KomariNode, Report, Source, TaskResult } from './komari.ts';
import type { PingRecord } from './format.ts';

const G = 1024 ** 3;
const DAY = 86400000;
const NODES: KomariNode[] = [
  { uuid: 'a1', name: 'Tokyo-Haneda', region: '🇯🇵', group: 'Asia', os: 'Debian GNU/Linux 12 (bookworm)', arch: 'amd64', cpu_cores: 4, cpu_name: 'AMD EPYC 7B13', mem_total: 8 * G, disk_total: 80 * G, swap_total: 1 * G, tags: 'Main;回程電信:CN2 GIA;回程聯通:9929;回程移動:CMIN2', virtualization: 'kvm', kernel_version: '6.1.0-28', weight: 1, price: 265, billing_cycle: 365, currency: '¥', traffic_limit: 1024 * G, traffic_limit_type: 'sum', expired_at: new Date(Date.now() + 5 * DAY).toISOString() },
  { uuid: 'b2', name: 'Osaka-Lab', region: '🇯🇵', group: 'Asia', os: 'Ubuntu 24.04 LTS', arch: 'arm64', cpu_cores: 2, cpu_name: 'Ampere Altra', mem_total: 4 * G, disk_total: 40 * G, tags: 'ARM', virtualization: 'kvm', weight: 2, price: -1, expired_at: new Date(Date.now() + 120 * DAY).toISOString() },
  { uuid: 'c3', name: 'Taipei-Home', region: '🇹🇼', group: 'Asia', os: 'Proxmox VE 8', arch: 'amd64', cpu_cores: 8, cpu_name: 'Intel N100', mem_total: 16 * G, disk_total: 512 * G, tags: 'NAS', virtualization: 'none', weight: 3 },
  { uuid: 'd4', name: 'Frankfurt-Edge', region: '🇩🇪', group: 'Europe', os: 'Alpine 3.20', arch: 'amd64', cpu_cores: 1, cpu_name: 'Intel Xeon', mem_total: 1 * G, disk_total: 20 * G, tags: '', virtualization: 'lxc', weight: 4, price: 3.5, billing_cycle: 30, currency: '€', expired_at: new Date(Date.now() + 18 * DAY).toISOString(), traffic_limit: 2048 * G, traffic_limit_type: 'max' },
  { uuid: 'e5', name: 'LosAngeles-9929', region: '🇺🇸', group: 'America', os: 'Debian GNU/Linux 12 (bookworm)', arch: 'amd64', cpu_cores: 2, cpu_name: 'AMD EPYC 9654', mem_total: 2 * G, disk_total: 40 * G, tags: '9929;Backup', virtualization: 'kvm', weight: 5, price: 40, billing_cycle: 365, currency: '$', expired_at: new Date(Date.now() + 262 * DAY).toISOString(), traffic_limit: 600 * G, traffic_limit_type: 'sum' },
  { uuid: 'f6', name: 'Singapore-Old', region: '🇸🇬', group: 'Asia', os: 'CentOS 7', arch: 'amd64', cpu_cores: 1, cpu_name: 'Intel Xeon E5', mem_total: 1 * G, disk_total: 25 * G, tags: 'Legacy', virtualization: 'kvm', weight: 6 },
];
const OFFLINE = new Set(['f6']);

const wobble = (base: number, spread: number) => Math.max(0, base + (Math.random() - 0.5) * spread);
const totals = Object.fromEntries(NODES.map((n, i) => [n.uuid, { up: (i + 1) * 37 * G, down: (i + 2) * 91 * G }]));

function report(n: KomariNode, i: number): Report {
  const t = totals[n.uuid];
  const up = wobble(200_000 * (i + 1), 300_000);
  const down = wobble(900_000 * (i + 1), 1_200_000);
  t.up += up * 2;
  t.down += down * 2;
  return {
    cpu: { usage: wobble([12, 48, 7, 92, 30, 0][i], 10) },
    ram: { used: n.mem_total! * [0.42, 0.66, 0.31, 0.93, 0.55, 0.2][i], total: n.mem_total },
    swap: { used: 0, total: n.swap_total || 0 },
    disk: { used: n.disk_total! * [0.35, 0.72, 0.81, 0.5, 0.18, 0.6][i], total: n.disk_total },
    load: { load1: wobble(0.4 * (i + 1), 0.3), load5: 0.35 * (i + 1), load15: 0.3 * (i + 1) },
    network: { up, down, totalUp: t.up, totalDown: t.down },
    connections: { tcp: 40 + i * 13, udp: 6 + i },
    uptime: 86400 * (i * 7 + 3) + 3600 * i,
    process: 120 + i * 9,
  };
}

const SETTING_KEYS = ['language', 'palette', 'accent', 'motion', 'default_view', 'header_style', 'site_title', 'site_subtitle', 'logo', 'header_links', 'announcement', 'greeting'];

const PING_TASKS = [
  { id: 7, name: '福建电信', base: [140, 190, 60, 230, 160, 0] },
  { id: 8, name: '福建联通', base: [70, 110, 55, 260, 150, 0] },
  { id: 9, name: '福建移动', base: [65, 95, 50, 310, 170, 0] },
];

// Shape of backtrace -route-json; one CT/CU/CM target per server is enough for the demo.
const DEMO_ROUTES: Record<string, string[]> = {
  a1: ['ct_cn2_gia', 'cu_9929', 'cm_cmin2'],
  b2: ['ct_163', 'cu_4837', 'cm_cmi'],
  d4: ['ct_cn2_gt', 'cu_cug', 'cm_cmi'],
  e5: ['ct_cn2_mixed', 'cu_9929', 'cm_cmnet'],
};
const routeJSON = (codes: string[]) => JSON.stringify({
  schema_version: '1',
  targets: codes.map((code) => ({ target: { carrier: code.slice(0, 2).toUpperCase() }, classification: { code, confidence: 'confirmed' } })),
}, null, 2);

let task: { id: string; uuids: string[]; started: number } | null = null;

export const mock: Source = {
  // Theme settings can be overridden from the URL for previews, e.g. ?demo&accent=cinnabar&palette=paper.
  async fetchPublic() {
    const q = new URLSearchParams(location.search);
    const theme_settings: Record<string, string> = {
      announcement: '新節點 Tokyo-Haneda 已上線，回程三網 CN2 GIA / 9929 / CMIN2。',
      header_links: 'GitHub|https://github.com/komari-monitor/komari;Telegram|https://t.me/',
    };
    for (const k of SETTING_KEYS) if (q.has(k)) theme_settings[k] = q.get(k)!;
    return { sitename: 'Komari Monitor', description: 'A simple server monitor tool.', theme: 'halo', theme_settings };
  },
  async fetchNodes() {
    return NODES.map((n) => ({ ...n }));
  },
  async fetchLoadRecords(uuid, hours) {
    const points = 96;
    const step = (hours * 3600000) / (points - 1);
    const i = Math.max(0, NODES.findIndex((n) => n.uuid === uuid));
    const n = NODES[i];
    if (OFFLINE.has(uuid)) return [];
    return Array.from({ length: points }, (_, k) => ({
      time: new Date(Date.now() - (points - 1 - k) * step).toISOString(),
      cpu: wobble(20 + 15 * Math.sin(k / 6 + i), 12),
      ram: n.mem_total! * (0.4 + 0.1 * Math.sin(k / 9)),
      ram_total: n.mem_total,
      net_in: wobble(800_000 + 500_000 * Math.sin(k / 5), 400_000),
      net_out: wobble(300_000 + 200_000 * Math.cos(k / 7), 150_000),
      load: wobble(0.6 + 0.3 * Math.sin(k / 8), 0.2),
      disk: n.disk_total! * (0.4 + 0.002 * k),
      disk_total: n.disk_total,
      process: Math.round(wobble(120 + 10 * Math.sin(k / 4), 8)),
      connections: Math.round(wobble(40 + 12 * Math.sin(k / 6), 6)),
      connections_udp: Math.round(wobble(6, 3)),
    }));
  },
  async fetchPingRecords(uuid, hours) {
    const i = NODES.findIndex((n) => n.uuid === uuid);
    if (i < 0 || OFFLINE.has(uuid)) return { tasks: [], records: [] };
    const points = Math.max(30, Math.min(240, hours * 60));
    const step = (hours * 3600000) / points;
    const records: PingRecord[] = [];
    const tasks = PING_TASKS.map((t) => {
      for (let k = 0; k < points; k++) {
        const value = Math.random() < 0.02 * (t.id - 6) ? -1 : Math.round(wobble(t.base[i] + 15 * Math.sin(k / 5), t.base[i] * 0.25));
        records.push({ task_id: t.id, time: new Date(Date.now() - (points - 1 - k) * step).toISOString(), value });
      }
      return { id: t.id, name: t.name };
    });
    return { tasks, records };
  },
  connectLive({ onData, onState, intervalMs = 2000 }) {
    onState('live');
    const emit = () => onData({
      online: NODES.filter((n) => !OFFLINE.has(n.uuid)).map((n) => n.uuid),
      data: Object.fromEntries(NODES.filter((n) => !OFFLINE.has(n.uuid)).map((n) => [n.uuid, report(n, NODES.indexOf(n))])),
    });
    emit();
    const timer = setInterval(emit, intervalMs);
    return () => clearInterval(timer);
  },
  async fetchMe() {
    const admin = new URLSearchParams(location.search).has('admin');
    return { logged_in: admin, '2fa_enabled': false, username: admin ? 'demo' : 'Guest' };
  },
  async execCommand(_command, uuids) {
    task = { id: `demo${Date.now()}`, uuids, started: Date.now() };
    return { task_id: task.id };
  },
  // Servers answer one by one, roughly 2 s apart.
  async taskResults(taskId): Promise<TaskResult[]> {
    if (!task || task.id !== taskId) return [];
    const ready = Math.floor((Date.now() - task.started) / 2000);
    return task.uuids.slice(0, ready).map((client) => ({
      client,
      result: DEMO_ROUTES[client] ? routeJSON(DEMO_ROUTES[client]) : 'Remote control is disabled.',
      exit_code: DEMO_ROUTES[client] ? 0 : -1,
    }));
  },
  async fetchClient(uuid) {
    return NODES.find((n) => n.uuid === uuid) ?? null;
  },
  async setClientTags(uuid, tags) {
    const n = NODES.find((x) => x.uuid === uuid);
    if (n) n.tags = tags;
  },
};
