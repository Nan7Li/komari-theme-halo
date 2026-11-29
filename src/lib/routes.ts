// Return-route (回程) detection and display. Pure functions, unit-tested in Node.
//
// Detection runs oneclickvirt/backtrace (v0.0.21, `-route-json`) on each server through Komari's
// admin remote exec (see routecheck.js). Its JSON report has one entry per target city/carrier:
//   { target: { name, carrier: "CT"|"CU"|"CM" }, status, classification: { code, confidence, rank } }
// Results are stored on the server as plain, human-readable tags, e.g. "回程電信:CN2 GIA", so they
// survive theme switches and can be corrected by hand in the admin panel.

export const BACKTRACE_VERSION = 'v0.0.21';

// Runs in the agent's `sh -s`. Downloads a pinned release straight from GitHub into a temp dir,
// runs it, and removes it again. No input is interpolated; the command is fixed.
export const BACKTRACE_CMD = [
  'set -u',
  'case "$(uname -m)" in x86_64|amd64) a=amd64;; aarch64|arm64) a=arm64;; armv7*|armv6*) a=arm;; i?86) a=386;; *) echo "HALO_ERR arch $(uname -m)"; exit 3;; esac',
  'd=$(mktemp -d) || exit 4',
  `u=https://github.com/oneclickvirt/backtrace/releases/download/${BACKTRACE_VERSION}/backtrace-linux-$a`,
  'if command -v curl >/dev/null 2>&1; then curl -fsSL --max-time 60 -o "$d/bt" "$u"; else wget -q -T 60 -O "$d/bt" "$u"; fi || { echo "HALO_ERR download"; rm -rf "$d"; exit 5; }',
  'chmod +x "$d/bt"',
  '"$d/bt" -route-json -route-attempts 2 -timeout 120s',
  'rc=$?',
  'rm -rf "$d"',
  'exit $rc',
].join('\n');

export type Carrier = 'ct' | 'cu' | 'cm';
export type RouteLevel = 'premium' | 'good' | 'normal';
export type Routes = Partial<Record<Carrier, string>>;
export type ParseResult = { ok: true; routes: Routes } | { ok: false; reason: string };

export const CARRIERS: Carrier[] = ['ct', 'cu', 'cm'];

// Tag prefix per carrier. Traditional and Simplified spellings are both accepted when reading.
const TAG_PREFIX: Record<Carrier, string> = { ct: '回程電信:', cu: '回程聯通:', cm: '回程移動:' };
const TAG_RE = /^\s*回程(電信|电信|聯通|联通|移動|移动)\s*[:：]\s*(.+?)\s*$/;
const TAG_CARRIER: Record<string, Carrier> = { 電信: 'ct', 电信: 'ct', 聯通: 'cu', 联通: 'cu', 移動: 'cm', 移动: 'cm' };

// backtrace classification code → short route name stored in the tag.
const CODE_ROUTE: Record<string, string> = {
  ct_cn2_gia: 'CN2 GIA',
  ct_cn2_gt: 'CN2 GT',
  ct_cn2_mixed: 'CN2 Mix',
  ct_ctgnet: 'CTGNet',
  ct_163: '163',
  ct_dynamic_mixed: 'Mix',
  cu_9929: '9929',
  cu_9929_mixed: '9929 Mix',
  cu_cug: 'CUG',
  cu_4837: '4837',
  cu_dynamic_mixed: 'Mix',
  cm_cmin2: 'CMIN2',
  cm_cmin2_mixed: 'CMIN2 Mix',
  cm_cmi: 'CMI',
  cm_cmnet: 'CMNET',
  cm_dynamic_mixed: 'Mix',
};

// Tiers follow backtrace's own wording: 精品 premium, 优质 good, 普通 normal.
const LEVEL: Record<string, RouteLevel> = {
  'CN2 GIA': 'premium',
  CTGNet: 'premium',
  CMIN2: 'premium',
  'CN2 GT': 'good',
  'CN2 Mix': 'good',
  CN2: 'good',
  9929: 'good',
  '9929 Mix': 'good',
  CUG: 'good',
  'CMIN2 Mix': 'good',
  Mix: 'good',
  163: 'normal',
  4837: 'normal',
  CMI: 'normal',
  CMNET: 'normal',
};

export function routeLevel(route: string): RouteLevel {
  return LEVEL[route] || 'normal';
}

const ROUTE_RANK: Record<string, number> = Object.fromEntries(
  ['163', '4837', 'CMNET', 'CMI', 'Mix', 'CN2', 'CN2 Mix', '9929 Mix', 'CMIN2 Mix', 'CUG', '9929', 'CN2 GT', 'CTGNet', 'CMIN2', 'CN2 GIA'].map((r, i) => [r, i]),
);

// The agent appends stderr after stdout, so take the top-level JSON object printed by
// encoder.SetIndent("", "  "): from a line that is exactly "{" to the next line that is exactly "}".
function extractReport(output: unknown): { targets?: unknown } | null {
  const lines = String(output ?? '').split('\n');
  const start = lines.findIndex((l) => l.trim() === '{');
  if (start < 0) return null;
  const end = lines.findIndex((l, i) => i > start && l === '}');
  if (end < 0) return null;
  try {
    return JSON.parse(lines.slice(start, end + 1).join('\n'));
  } catch {
    return null;
  }
}

// Agent output → { ok: true, routes: { ct?, cu?, cm? } } or { ok: false, reason }.
// Per carrier, the route seen in most cities wins; ties go to the better route.
export function parseBacktrace(output: unknown): ParseResult {
  const text = String(output ?? '');
  if (/Remote control is disabled/i.test(text)) return { ok: false, reason: 'disabled' };
  const err = text.match(/HALO_ERR (\w+)/);
  if (err) return { ok: false, reason: err[1] === 'arch' ? 'arch' : 'download' };
  const report = extractReport(text);
  if (!report || !Array.isArray(report.targets)) return { ok: false, reason: 'output' };

  const votes: Record<Carrier, Record<string, number>> = { ct: {}, cu: {}, cm: {} };
  for (const t of report.targets as Array<{ target?: { carrier?: string }; classification?: { code?: string; confidence?: string } }>) {
    const carrier = String(t?.target?.carrier ?? '').toLowerCase() as Carrier;
    const route = CODE_ROUTE[t?.classification?.code ?? ''];
    if (!votes[carrier] || !route || t?.classification?.confidence === 'inconclusive') continue;
    votes[carrier][route] = (votes[carrier][route] || 0) + 1;
  }
  const routes: Routes = {};
  for (const c of CARRIERS) {
    const best = Object.entries(votes[c]).sort((a, b) => b[1] - a[1] || ROUTE_RANK[b[0]] - ROUTE_RANK[a[0]])[0];
    if (best) routes[c] = best[0];
  }
  if (Object.keys(routes).length === 0) return { ok: false, reason: 'empty' };
  return { ok: true, routes };
}

const splitTags = (tags: unknown) =>
  String(tags ?? '')
    .split(';')
    .map((t) => t.trim())
    .filter(Boolean);

export function isRouteTag(tag: unknown): boolean {
  return TAG_RE.test(String(tag ?? ''));
}

// Keeps the user's own tags and replaces only earlier route tags.
export function mergeRouteTags(tags: unknown, routes: Routes): string {
  const kept = splitTags(tags).filter((t) => !isRouteTag(t));
  const added = CARRIERS.filter((c) => routes[c]).map((c) => `${TAG_PREFIX[c]}${routes[c]}`);
  return [...kept, ...added].join(';');
}

// Hand-written route words in the name, tags or public remark, used when no route tags exist.
const KEYWORDS: Array<[Carrier, RegExp, string]> = [
  ['ct', /CN2\s*GIA|\bGIA\b/i, 'CN2 GIA'],
  ['ct', /CN2\s*GT/i, 'CN2 GT'],
  ['ct', /CTG(?:NET)?\b/i, 'CTGNet'],
  ['ct', /\bCN2\b/i, 'CN2'],
  ['cu', /9929|CUII/i, '9929'],
  ['cu', /\bCUG\b/i, 'CUG'],
  ['cu', /4837/, '4837'],
  ['cm', /CMIN2/i, 'CMIN2'],
  ['cm', /\bCMI\b/i, 'CMI'],
];

// → [{ carrier: 'ct'|'cu'|'cm', route, level }] in carrier order; empty when nothing is known.
export type RouteInfo = { carrier: Carrier; route: string; level: RouteLevel };
export type RouteSource = { name?: string; tags?: string; public_remark?: string } | null | undefined;

export function readRoutes(node: RouteSource): RouteInfo[] {
  const found: Routes = {};
  for (const tag of splitTags(node?.tags)) {
    const m = tag.match(TAG_RE);
    if (m) found[TAG_CARRIER[m[1]]] = m[2];
  }
  if (Object.keys(found).length === 0) {
    const text = [node?.name, ...splitTags(node?.tags), node?.public_remark].filter(Boolean).join(' ');
    for (const [carrier, re, route] of KEYWORDS) if (!found[carrier] && re.test(text)) found[carrier] = route;
  }
  return CARRIERS.filter((c) => found[c]).map((c) => ({ carrier: c, route: found[c]!, level: routeLevel(found[c]!) }));
}
