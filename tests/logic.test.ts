import { test } from 'node:test';
import assert from 'node:assert/strict';
import { daysLeft, formatBytes, formatUptime, pingBuckets, pingSeries, shortOS, trafficUsed, billing } from '../src/lib/format.ts';
import { mergeRouteTags, parseBacktrace, readRoutes } from '../src/lib/routes.ts';
import { countryOf } from '../src/lib/flags.ts';
import { normalizeLive, type Source } from '../src/lib/komari.ts';
import { getRun, startRouteCheck } from '../src/lib/routecheck.ts';

test('formatters handle fractional bytes, non-finite uptime and recent expiry', () => {
  assert.equal(formatBytes(0.5), '1 B');
  assert.equal(formatBytes(1536), '1.5 KB');
  assert.equal(formatUptime(Infinity), '0m');
  assert.equal(formatUptime(90061), '1d 1h');
  const now = Date.parse('2026-11-21T12:00:00Z');
  assert.equal(daysLeft('2026-11-21T11:00:00Z', now), -1);
  assert.equal(daysLeft('2026-11-21T13:00:00Z', now), 1);
  assert.equal(daysLeft('2200-01-01T00:00:00Z', now), null);
});

test('traffic, billing and OS names follow Komari conventions', () => {
  assert.equal(trafficUsed('sum', 2, 3), 5);
  assert.equal(trafficUsed(undefined, 2, 3), 3);
  assert.deepEqual(billing(-1, 30), { free: true });
  assert.equal(billing(0, 30), null);
  assert.deepEqual(billing(3.5, 30, '€'), { free: false, amount: '€3.50', cycle: 'month', days: 30 });
  assert.equal(shortOS('Debian GNU/Linux 12 (bookworm)'), 'Debian 12');
});

test('missing and malformed probes count as loss, never as zero latency', () => {
  const [s] = pingSeries({
    tasks: [{ id: 1, name: 'Probe' }],
    records: [100, null, '', Infinity, 0].map((value, i) => ({ task_id: 1, time: i, value })),
  });
  assert.equal(s.loss, 60);
  assert.equal(s.latest, 0);
  assert.equal(s.avg, 50);
  assert.deepEqual(pingBuckets([null, 100], 1), [{ latency: 100, loss: 50 }]);
});

test('live validation rejects nulls and invalid shapes', () => {
  for (const value of [null, {}, [], { online: [], data: null }, { online: 'x', data: {} }]) {
    assert.equal(normalizeLive(value), null);
  }
  assert.deepEqual(normalizeLive({ online: ['a', null], data: { a: {}, b: null, c: [] } }), { online: ['a'], data: { a: {} } });
});

test('countries come from the region, then group, name and tags', () => {
  assert.equal(countryOf({ region: '🇯🇵' }), 'jp');
  assert.equal(countryOf({ region: 'UK' }), 'gb');
  assert.equal(countryOf({ name: 'LosAngeles-9929', group: '' }), 'us');
  assert.equal(countryOf({ name: 'Los Angeles 01' }), 'us');
  assert.equal(countryOf({ name: 'Busan' }), null);
  assert.equal(countryOf({ name: 'x', tags: 'NAS;香港' }), 'hk');
});

const report = (codes: string[]) => `noise\n${JSON.stringify({
  targets: codes.map((code) => ({ target: { carrier: code.slice(0, 2).toUpperCase() }, classification: { code, confidence: 'confirmed' } })),
}, null, 2)}\nstderr tail`;

test('backtrace output becomes per-carrier routes, keeping user tags', () => {
  assert.deepEqual(parseBacktrace(report(['ct_cn2_gia', 'cu_9929', 'cu_4837', 'cm_cmi'])), { ok: true, routes: { ct: 'CN2 GIA', cu: '9929', cm: 'CMI' } });
  assert.deepEqual(parseBacktrace('Remote control is disabled.'), { ok: false, reason: 'disabled' });
  assert.deepEqual(parseBacktrace('HALO_ERR arch mips'), { ok: false, reason: 'arch' });
  assert.equal(mergeRouteTags('Main;回程电信:163', { ct: 'CN2 GIA', cm: 'CMIN2' }), 'Main;回程電信:CN2 GIA;回程移動:CMIN2');
  assert.deepEqual(readRoutes({ tags: '回程聯通:9929' }), [{ carrier: 'cu', route: '9929', level: 'good' }]);
  assert.deepEqual(readRoutes({ name: 'HK CN2 GIA' }).map((r) => r.route), ['CN2 GIA']);
});

test('route check runs, saves tags and reports offline servers', async () => {
  const tags: Record<string, string> = { a: 'Main' };
  const source = {
    execCommand: async () => ({ task_id: 't1' }),
    taskResults: async () => [
      { client: 'a', result: report(['ct_cn2_gt']), exit_code: 0 },
      { client: 'b', result: 'Client offline', exit_code: -1 },
    ],
    fetchClient: async (u: string) => ({ tags: tags[u] }),
    setClientTags: async (u: string, t: string) => { tags[u] = t; },
  } as unknown as Source;
  let done = false;
  await startRouteCheck(source, ['a', 'b'], '', () => { done = true; }, 1);
  assert.equal(done, true);
  assert.equal(tags.a, 'Main;回程電信:CN2 GT');
  assert.equal(getRun().statuses.a.state, 'done');
  assert.equal(getRun().statuses.b.state, 'offline');
});
