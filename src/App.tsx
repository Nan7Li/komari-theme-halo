import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { domMax, LazyMotion, MotionConfig } from 'motion/react';
import { IconContext } from '@phosphor-icons/react';
import { GlassFilters } from './components/glass/GlassFilters.tsx';
import { AppShell } from './components/shell/AppShell.tsx';
import { useMotionMode } from './lib/motionMode.ts';
import { MonitorProvider } from './store/MonitorStore.tsx';
import { OverviewPage } from './pages/OverviewPage.tsx';
import { NodesPage } from './pages/NodesPage.tsx';
import { NodePage } from './pages/NodePage.tsx';
import { SettingsPage } from './pages/SettingsPage.tsx';

const ICON_DEFAULTS = { weight: 'regular' as const, size: 24 };

function Root() {
  const motionMode = useMotionMode();
  return (
    <MotionConfig skipAnimations={motionMode === 'off'} reducedMotion={motionMode !== 'full' ? 'always' : 'never'}>
      <GlassFilters />
      <HashRouter>
        <AppShell>
          <Routes>
            <Route path="/" element={<OverviewPage />} />
            <Route path="/nodes" element={<NodesPage />} />
            <Route path="/node/:uuid" element={<NodePage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppShell>
      </HashRouter>
    </MotionConfig>
  );
}

export function App() {
  return (
    <LazyMotion features={domMax}>
      <IconContext.Provider value={ICON_DEFAULTS}>
        <MonitorProvider>
          <Root />
        </MonitorProvider>
      </IconContext.Provider>
    </LazyMotion>
  );
}
