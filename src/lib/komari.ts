// Komari public and admin API. Endpoints mirror komari-monitor/komari web/router.

export type KomariNode = {
  uuid: string;
  name: string;
  region?: string;
  group?: string;
  os?: string;
  arch?: string;
  cpu_name?: string;
  cpu_cores?: number;
  gpu_name?: string;
  virtualization?: string;
  kernel_version?: string;
  mem_total?: number;
  swap_total?: number;
  disk_total?: number;
  tags?: string;
  public_remark?: string;
  weight?: number;
  price?: number;
  billing_cycle?: number;
  currency?: string;
  expired_at?: string;
  traffic_limit?: number;
  traffic_limit_type?: string;
  hidden?: boolean;
};

export type Report = {
  cpu?: { usage?: number };
  ram?: { used?: number; total?: number };
  swap?: { used?: number; total?: number };
  disk?: { used?: number; total?: number };
  load?: { load1?: number; load5?: number; load15?: number };
  network?: { up?: number; down?: number; totalUp?: number; totalDown?: number };
  connections?: { tcp?: number; udp?: number };
  uptime?: number;
  process?: number;
  updated_at?: string;
};

export type Live = { online: string[]; data: Record<string, Report> };
export type LiveState = 'connecting' | 'live' | 'offline';

export type PublicInfo = {
  sitename?: string;
  description?: string;
  theme?: string;
  theme_settings?: Record<string, unknown> | null;
};

export type LoadRecord = {
  time: string;
  cpu?: number;
  ram?: number;
  ram_total?: number;
  disk?: number;
  disk_total?: number;
  net_in?: number;
  net_out?: number;
  load?: number;
  process?: number;
  connections?: number;
  connections_udp?: number;
};

export type Me = { logged_in: boolean; '2fa_enabled'?: boolean; username?: string };
export type TaskResult = { client: string; result: string; exit_code: number; finished_at?: string };

/** Everything the UI reads. The live server and the ?demo source both implement it. */
export interface Source {
  fetchPublic(): Promise<PublicInfo>;
  fetchNodes(): Promise<KomariNode[]>;
  fetchLoadRecords(uuid: string, hours: number): Promise<LoadRecord[]>;
  fetchPingRecords(uuid: string, hours: number): Promise<import('./format.ts').PingData>;
  connectLive(opts: { onData: (live: Live) => void; onState: (s: LiveState) => void; intervalMs?: number }): () => void;
  fetchMe(): Promise<Me>;
  execCommand(command: string, uuids: string[], code?: string): Promise<{ task_id: string }>;
  taskResults(taskId: string): Promise<TaskResult[]>;
  fetchClient(uuid: string): Promise<{ tags?: string } | null>;
  setClientTags(uuid: string, tags: string): Promise<void>;
}

/** Komari answers either { status, message, data } or, for "raw" routes, the bare object. */
export async function request<T>(url: string, { method = 'GET', body, headers = {} }: { method?: string; body?: unknown; headers?: Record<string, string> } = {}): Promise<T> {
  const res = await fetch(url, {
    method,
    credentials: 'same-origin',
    headers: body === undefined ? headers : { 'Content-Type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data || data.status === 'error') {
    throw new Error(data?.message || `${url} → HTTP ${res.status}`);
  }
  return ('status' in data && 'data' in data ? data.data : data) as T;
}

/** Validates one /api/clients answer; anything malformed is dropped rather than drawn. */
export function normalizeLive(payload: unknown): Live | null {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  const p = payload as { online?: unknown; data?: unknown };
  if (!Array.isArray(p.online) || !p.data || typeof p.data !== 'object' || Array.isArray(p.data)) return null;
  return {
    online: p.online.filter((id): id is string => typeof id === 'string'),
    data: Object.fromEntries(Object.entries(p.data as Record<string, unknown>)
      .filter(([, r]) => r && typeof r === 'object' && !Array.isArray(r))) as Record<string, Report>,
  };
}

/** Live status over the /api/clients WebSocket, with exponential reconnect. Returns a disposer. */
export function connectLive({ onData, onState, intervalMs = 2000 }: Parameters<Source['connectLive']>[0]): () => void {
  let ws: WebSocket | undefined;
  let timer: ReturnType<typeof setInterval> | undefined;
  let reconnect: ReturnType<typeof setTimeout> | undefined;
  let retry = 0;
  let closed = false;

  const open = () => {
    if (closed) return;
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    const sock = new WebSocket(`${proto}://${location.host}/api/clients`);
    ws = sock;
    onState('connecting');
    sock.onopen = () => {
      if (closed) { sock.close(); return; }
      retry = 0;
      onState('live');
      sock.send('get');
      timer = setInterval(() => sock.readyState === WebSocket.OPEN && sock.send('get'), intervalMs);
    };
    sock.onmessage = (ev) => {
      if (closed) return;
      let msg: { status?: string; data?: unknown } | null = null;
      try { msg = JSON.parse(String(ev.data)); } catch { console.warn('[halo] bad websocket payload'); return; }
      const live = msg?.status === 'success' ? normalizeLive(msg.data) : null;
      if (live) onData(live);
    };
    sock.onclose = () => {
      clearInterval(timer);
      if (closed) return;
      onState('offline');
      reconnect = setTimeout(open, Math.min(30000, 1000 * 2 ** retry++));
    };
  };

  open();
  return () => {
    closed = true;
    clearInterval(timer);
    clearTimeout(reconnect);
    ws?.close();
  };
}

const q = (o: Record<string, string>) => new URLSearchParams(o).toString();
const enc = encodeURIComponent;

export const server: Source = {
  fetchPublic: () => request<PublicInfo>('/api/public'),
  fetchNodes: async () => ((await request<KomariNode[]>('/api/nodes')) || []).slice().sort((a, b) => (a.weight ?? 0) - (b.weight ?? 0)),
  fetchLoadRecords: async (uuid, hours) => (await request<{ records?: LoadRecord[] }>(`/api/records/load?${q({ uuid, hours: String(hours) })}`))?.records || [],
  fetchPingRecords: async (uuid, hours) => (await request(`/api/records/ping?${q({ uuid, hours: String(hours) })}`)) || { tasks: [], records: [] },
  connectLive,
  fetchMe: () => request<Me>('/api/me'),
  execCommand: (command, uuids, code) => request('/api/admin/task/exec', {
    method: 'POST',
    body: { command, clients: uuids },
    headers: code ? { 'X-2FA-Code': code } : {},
  }),
  taskResults: async (taskId) => (await request<TaskResult[]>(`/api/admin/task/${enc(taskId)}/result`)) || [],
  fetchClient: (uuid) => request(`/api/admin/client/${enc(uuid)}`),
  setClientTags: async (uuid, tags) => { await request(`/api/admin/client/${enc(uuid)}/edit`, { method: 'POST', body: { tags } }); },
};

export const isDemo = () => typeof location !== 'undefined' && new URLSearchParams(location.search).has('demo');
