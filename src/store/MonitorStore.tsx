import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { isDemo, server, type KomariNode, type Live, type LiveState, type Me, type PublicInfo, type Report, type Source } from '../lib/komari.ts';
import { mock } from '../lib/mock.ts';
import { loadPrefs, readConfig, savePrefs, type Config, type Prefs } from '../lib/config.ts';
import { detectLang, I18nProvider, type Lang } from '../lib/i18n.tsx';
import { applyTheme, watchEnvironment } from '../lib/theme.ts';

/** Samples kept per server for the row sparklines (one per live tick, ~2 s). */
const SPARK = 40;

export type Spark = { cpu: number[]; up: number[]; down: number[] };

type Store = {
  source: Source;
  demo: boolean;
  info: PublicInfo | null;
  config: Config;
  nodes: KomariNode[];
  loaded: boolean;
  error: string;
  online: Set<string>;
  reports: Record<string, Report>;
  sparks: Record<string, Spark>;
  totals: { up: number[]; down: number[] };
  liveState: LiveState;
  me: Me | null;
  prefs: Prefs;
  lang: Lang;
  setPrefs: (patch: Partial<Prefs>) => void;
  reloadNodes: () => Promise<void>;
  retry: () => void;
};

const Ctx = createContext<Store | null>(null);

export function useMonitor() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useMonitor outside MonitorProvider');
  return s;
}

const push = (arr: number[], v: number) => (arr.length >= SPARK ? [...arr.slice(1 - SPARK), v] : [...arr, v]);

export function MonitorProvider({ children }: { children: ReactNode }) {
  const demo = useMemo(isDemo, []);
  const source = demo ? mock : server;
  const [info, setInfo] = useState<PublicInfo | null>(null);
  const [nodes, setNodes] = useState<KomariNode[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [live, setLive] = useState<Live>({ online: [], data: {} });
  const [sparks, setSparks] = useState<Record<string, Spark>>({});
  const [totals, setTotals] = useState<{ up: number[]; down: number[] }>({ up: [], down: [] });
  const [liveState, setLiveState] = useState<LiveState>('connecting');
  const [me, setMe] = useState<Me | null>(null);
  const [prefs, setPrefsState] = useState<Prefs>(loadPrefs);
  const [attempt, setAttempt] = useState(0);
  const [systemTick, setSystemTick] = useState(0);

  const config = useMemo(() => readConfig(info?.theme_settings, info ?? {}), [info]);
  const lang: Lang = prefs.lang ?? (config.language === 'auto' ? detectLang() : config.language);

  const setPrefs = useCallback((patch: Partial<Prefs>) => {
    setPrefsState((p) => {
      const next = { ...p, ...patch };
      savePrefs(next);
      return next;
    });
  }, []);

  // Theme: palette and accent come from the admin's settings, light/dark from the visitor.
  useEffect(() => {
    applyTheme({ mode: prefs.mode, palette: config.palette, accent: config.accent, motion: config.motion });
  }, [prefs.mode, config.palette, config.accent, config.motion, systemTick]);
  useEffect(() => watchEnvironment(() => setSystemTick((n) => n + 1)), []);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  useEffect(() => { if (info) document.title = config.title; }, [info, config.title]);

  const reloadNodes = useCallback(async () => {
    const list = await source.fetchNodes();
    setNodes(list.filter((n) => !n.hidden));
  }, [source]);

  useEffect(() => {
    let cancelled = false;
    setError('');
    Promise.all([source.fetchPublic(), source.fetchNodes()])
      .then(([pub, list]) => {
        if (cancelled) return;
        setInfo(pub);
        setNodes(list.filter((n) => !n.hidden));
        setLoaded(true);
      })
      .catch((err) => { if (!cancelled) setError(err instanceof Error ? err.message : String(err)); });
    source.fetchMe().then((m) => { if (!cancelled) setMe(m); }).catch(() => { if (!cancelled) setMe({ logged_in: false }); });
    return () => { cancelled = true; };
  }, [source, attempt]);

  useEffect(() => source.connectLive({
    onState: setLiveState,
    onData: (next) => {
      setLive(next);
      const on = new Set(next.online);
      setSparks((prev) => {
        const out: Record<string, Spark> = {};
        for (const [uuid, r] of Object.entries(next.data)) {
          if (!on.has(uuid)) continue;
          const p = prev[uuid] ?? { cpu: [], up: [], down: [] };
          out[uuid] = { cpu: push(p.cpu, r.cpu?.usage ?? 0), up: push(p.up, r.network?.up ?? 0), down: push(p.down, r.network?.down ?? 0) };
        }
        return out;
      });
      let up = 0, down = 0;
      for (const [uuid, r] of Object.entries(next.data)) if (on.has(uuid)) { up += r.network?.up ?? 0; down += r.network?.down ?? 0; }
      setTotals((t) => ({ up: push(t.up, up), down: push(t.down, down) }));
    },
  }), [source]);

  const online = useMemo(() => new Set(live.online), [live.online]);

  const value: Store = {
    source, demo, info, config, nodes, loaded, error, online, reports: live.data, sparks, totals, liveState, me, prefs, lang,
    setPrefs, reloadNodes, retry: () => setAttempt((n) => n + 1),
  };
  return <Ctx.Provider value={value}><I18nProvider lang={lang}>{children}</I18nProvider></Ctx.Provider>;
}
