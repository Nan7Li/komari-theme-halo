import { test } from 'node:test';
import assert from 'node:assert/strict';
import { issuesOf, matches, sortViews, viewOf } from '../src/lib/view.ts';
import type { KomariNode } from '../src/lib/komari.ts';

const G = 1024 ** 3;
const node = (over: Partial<KomariNode>): KomariNode => ({ uuid: 'x', name: 'x', mem_total: 4 * G, disk_total: 40 * G, ...over });

test('offline servers carry no live readings, but still show expiry', () => {
  const soon = new Date(Date.now() + 2 * 86400000).toISOString();
  const v = viewOf(node({ uuid: 'a', expired_at: soon }), { cpu: { usage: 99 } }, false);
  assert.equal(v.cpu, 0);
  assert.equal(v.report, null);
  assert.deepEqual(issuesOf([v]).map((i) => i.kind), ['offline', 'expiry']);
});

test('attention flags busy resources and traffic near the limit, severe first', () => {
  const v = viewOf(
    node({ uuid: 'b', traffic_limit: 100 * G, traffic_limit_type: 'sum' }),
    { cpu: { usage: 92 }, ram: { used: 3.9 * G, total: 4 * G }, network: { totalUp: 50 * G, totalDown: 49.5 * G } },
    true,
  );
  const kinds = issuesOf([v]).map((i) => `${i.kind}:${i.severe}`);
  assert.deepEqual(kinds, ['mem:true', 'traffic:true', 'cpu:false']);
  assert.deepEqual(issuesOf([viewOf(node({}), { cpu: { usage: 10 } }, true)]), []);
});

test('route tags are split from user tags; sort keeps online first; search covers tags', () => {
  const a = viewOf(node({ uuid: 'a', name: 'Beta', weight: 2, tags: 'NAS;回程電信:CN2 GIA' }), { cpu: { usage: 5 } }, true);
  const b = viewOf(node({ uuid: 'b', name: 'Alpha', weight: 1 }), undefined, false);
  const c = viewOf(node({ uuid: 'c', name: 'Gamma', weight: 3 }), { cpu: { usage: 50 } }, true);
  assert.deepEqual(a.tags, ['NAS']);
  assert.deepEqual(a.routes.map((r) => r.route), ['CN2 GIA']);
  assert.deepEqual(sortViews([a, b, c], 'default').map((v) => v.node.name), ['Beta', 'Gamma', 'Alpha']);
  assert.deepEqual(sortViews([a, b, c], 'cpu').map((v) => v.node.name), ['Gamma', 'Beta', 'Alpha']);
  assert.ok(matches(a, 'nas') && !matches(b, 'nas'));
});
