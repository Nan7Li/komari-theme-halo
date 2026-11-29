// One-click return-route check (admin only).
// Flow: exec BACKTRACE_CMD on the online servers → poll results → parse → merge into each
// server's tags. State lives at module level so closing and reopening the sheet keeps progress.

import { BACKTRACE_CMD, mergeRouteTags, parseBacktrace, type Routes } from './routes.ts';
import type { Source, TaskResult } from './komari.ts';

export type RunStatus =
  | { state: 'pending' }
  | { state: 'saving'; routes: Routes }
  | { state: 'done'; routes: Routes }
  | { state: 'failed'; reason: string; msg?: string; routes?: Routes }
  | { state: 'offline' }
  | { state: 'timeout' };

export type RunState = { running: boolean; finished: boolean; error: string; statuses: Record<string, RunStatus> };

const POLL_MS = 3000;
const LIMIT_MS = 4 * 60 * 1000; // backtrace's own timeout is 120 s, plus download time

let run: RunState = { running: false, finished: false, error: '', statuses: {} };
const listeners = new Set<() => void>();
const set = (next: Partial<RunState>) => {
  run = { ...run, ...next };
  listeners.forEach((cb) => cb());
};
const setStatus = (uuid: string, status: RunStatus) => set({ statuses: { ...run.statuses, [uuid]: status } });

export const getRun = () => run;
export function subscribeRun(cb: () => void) {
  listeners.add(cb);
  return () => { listeners.delete(cb); };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function startRouteCheck(source: Source, uuids: string[], code: string, onDone: () => void, poll = POLL_MS) {
  if (run.running || uuids.length === 0) return;
  set({ running: true, finished: false, error: '', statuses: Object.fromEntries(uuids.map((u) => [u, { state: 'pending' } as RunStatus])) });

  let taskId: string;
  try {
    ({ task_id: taskId } = await source.execCommand(BACKTRACE_CMD, uuids, code || undefined));
  } catch (err) {
    set({ running: false, error: err instanceof Error ? err.message : String(err), statuses: {} });
    return;
  }

  const deadline = Date.now() + LIMIT_MS;
  const handled = new Set<string>();
  while (handled.size < uuids.length && Date.now() < deadline) {
    await sleep(poll);
    let results: TaskResult[];
    try {
      results = await source.taskResults(taskId);
    } catch (err) {
      console.warn('[halo] polling route check results failed, retrying', err);
      continue;
    }
    for (const r of results) {
      if (handled.has(r.client) || !run.statuses[r.client]) continue;
      handled.add(r.client);
      await finish(source, r);
    }
  }
  const statuses = { ...run.statuses };
  for (const u of uuids) if (!handled.has(u)) statuses[u] = { state: 'timeout' };
  set({ statuses, running: false, finished: true });
  onDone();
}

async function finish(source: Source, result: TaskResult) {
  const uuid = result.client;
  if (result.exit_code === -1 && /Client offline/i.test(result.result)) {
    setStatus(uuid, { state: 'offline' });
    return;
  }
  const parsed = parseBacktrace(result.result);
  if (!parsed.ok) {
    console.warn(`[halo] route check on ${uuid}: ${parsed.reason}`);
    setStatus(uuid, { state: 'failed', reason: parsed.reason });
    return;
  }
  setStatus(uuid, { state: 'saving', routes: parsed.routes });
  try {
    const client = await source.fetchClient(uuid);
    await source.setClientTags(uuid, mergeRouteTags(client?.tags, parsed.routes));
    setStatus(uuid, { state: 'done', routes: parsed.routes });
  } catch (err) {
    setStatus(uuid, { state: 'failed', reason: 'save', msg: err instanceof Error ? err.message : String(err), routes: parsed.routes });
  }
}
