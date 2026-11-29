// Applies halo-pro's look to the document: palette (ink / paper) × accent, light/dark,
// motion level and the mac/ios idiom. Accent values are halo-pro's built-ins.
import type { MotionSetting, ThemeMode } from './config.ts';

type RGB = [number, number, number];

const ACCENTS: Record<string, { light: string; dark: string }> = {
  ink: { light: '30 29 27', dark: '236 231 220' },
  cinnabar: { light: '170 52 38', dark: '236 120 100' },
  dai: { light: '46 78 88', dark: '140 176 184' },
  clay: { light: '169 80 42', dark: '214 124 84' },
  olive: { light: '107 103 56', dark: '168 176 112' },
  wine: { light: '122 58 75', dark: '190 132 150' },
  blue: { light: '0 122 255', dark: '10 132 255' },
};

const parse = (t: string) => t.split(' ').map(Number) as RGB;
function luminance([r, g, b]: RGB) {
  const lin = (c: number) => { const s = c / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}
const contrast = (a: RGB, b: RGB) => {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
};
/** White or ink text on the accent, whichever reads better. */
const onAccent = (rgb: RGB) => (contrast(rgb, [255, 255, 255]) >= contrast(rgb, [22, 21, 19]) ? '#ffffff' : 'rgb(22 21 19)');

export type ThemeInput = { mode: ThemeMode; palette: string; accent: string; motion: MotionSetting };

const darkMQ = () => window.matchMedia('(prefers-color-scheme: dark)');
export const resolveDark = (mode: ThemeMode) => mode === 'dark' || (mode === 'system' && darkMQ().matches);

export function applyTheme({ mode, palette, accent, motion }: ThemeInput) {
  const root = document.documentElement;
  const dark = resolveDark(mode);
  root.classList.toggle('dark', dark);
  root.dataset.theme = dark ? 'dark' : 'light';
  root.dataset.palette = palette;
  const a = ACCENTS[accent] ?? ACCENTS.ink;
  const tone = dark ? a.dark : a.light;
  root.style.setProperty('--color-primary-rgb', tone);
  root.style.setProperty('--color-on-primary', onAccent(parse(tone)));
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.dataset.motion = motion === 'off' ? 'off' : motion === 'reduced' || reduced ? 'reduced' : 'full';
  const meta = document.querySelector('meta[name="theme-color"]');
  const page = getComputedStyle(root).getPropertyValue('--ios-grouped').trim();
  if (meta && page) meta.setAttribute('content', `rgb(${page})`);
}

/** Keeps the idiom (desktop proportions vs touch) and system dark mode in sync. */
export function watchEnvironment(onSystemDark: () => void) {
  const root = document.documentElement;
  const macMQ = window.matchMedia('(pointer: fine) and (min-width: 1024px)');
  const syncIdiom = () => { root.dataset.idiom = macMQ.matches ? 'mac' : 'ios'; };
  syncIdiom();
  const mq = darkMQ();
  macMQ.addEventListener('change', syncIdiom);
  mq.addEventListener('change', onSystemDark);
  return () => {
    macMQ.removeEventListener('change', syncIdiom);
    mq.removeEventListener('change', onSystemDark);
  };
}
