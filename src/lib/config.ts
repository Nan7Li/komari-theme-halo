// Theme settings (komari-theme.json "managed" configuration) and visitor preferences.
import { normalizeLang, type Lang } from './i18n.tsx';

export type HeaderLink = { name: string; url: string };
export type ThemeMode = 'system' | 'light' | 'dark';
export type View = 'list' | 'grid';
export type MotionSetting = 'full' | 'reduced' | 'off';

export type Config = {
  language: Lang | 'auto';
  palette: 'ink' | 'paper';
  accent: string;
  motion: MotionSetting;
  defaultView: View;
  headerStyle: 'large' | 'minimal';
  title: string;
  subtitle: string;
  logo: string;
  links: HeaderLink[];
  announcement: string;
  greeting: boolean;
};

const pick = <V extends string>(v: unknown, allowed: readonly V[], fallback: V): V =>
  allowed.includes(v as V) ? (v as V) : fallback;
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** Only http(s) or same-site paths; anything else (javascript:, data:) is dropped. */
export function safeUrl(v: unknown): string {
  const s = str(v);
  if (/^https?:\/\/[^\s"'<>]+$/i.test(s)) return s;
  if (/^\/(?!\/)[^\s"'<>]*$/.test(s)) return s;
  return '';
}

/** "名称|网址;名称|网址" → up to 6 links with safe URLs. */
export function parseLinks(v: unknown): HeaderLink[] {
  return str(v)
    .split(';')
    .map((part) => {
      const i = part.indexOf('|');
      if (i < 0) return null;
      const name = part.slice(0, i).trim();
      const url = safeUrl(part.slice(i + 1));
      return name && url ? { name, url } : null;
    })
    .filter((l): l is HeaderLink => l !== null)
    .slice(0, 6);
}

export const ACCENT_IDS = ['ink', 'cinnabar', 'dai', 'clay', 'olive', 'wine', 'blue'] as const;

export function readConfig(settings: Record<string, unknown> | null | undefined, site: { sitename?: string; description?: string }): Config {
  const s = settings ?? {};
  const lang = normalizeLang(s.language);
  return {
    language: lang ?? 'auto',
    palette: pick(s.palette, ['ink', 'paper'] as const, 'ink'),
    accent: pick(s.accent, ACCENT_IDS, 'ink'),
    motion: pick(s.motion, ['full', 'reduced', 'off'] as const, 'full'),
    defaultView: pick(s.default_view, ['list', 'grid'] as const, 'list'),
    headerStyle: pick(s.header_style, ['large', 'minimal'] as const, 'large'),
    title: str(s.site_title) || str(site.sitename) || 'Komari Monitor',
    subtitle: str(s.site_subtitle) || str(site.description),
    logo: safeUrl(s.logo),
    links: parseLinks(s.header_links),
    announcement: str(s.announcement),
    greeting: s.greeting === 'on' || s.greeting === true,
  };
}

/* ------------------------------------------------------------ visitor prefs */

export type Prefs = { mode: ThemeMode; lang: Lang | null; view: View | null; dismissed: string };

const PREFS_KEY = 'komari-halo:prefs';
// "appearance" is the light/dark key Komari's own themes share, so the choice follows across themes.
const APPEARANCE_KEY = 'appearance';

export function loadPrefs(): Prefs {
  let raw: Partial<Prefs> = {};
  let appearance: string | null = null;
  try {
    raw = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') ?? {};
    appearance = localStorage.getItem(APPEARANCE_KEY);
  } catch { /* private mode */ }
  return {
    mode: appearance === 'light' || appearance === 'dark' ? appearance : 'system',
    lang: normalizeLang(raw.lang),
    view: raw.view === 'list' || raw.view === 'grid' ? raw.view : null,
    dismissed: typeof raw.dismissed === 'string' ? raw.dismissed : '',
  };
}

export function savePrefs(p: Prefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ lang: p.lang, view: p.view, dismissed: p.dismissed }));
    if (p.mode === 'system') localStorage.removeItem(APPEARANCE_KEY);
    else localStorage.setItem(APPEARANCE_KEY, p.mode);
  } catch { /* private mode */ }
}
