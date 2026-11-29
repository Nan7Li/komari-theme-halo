import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => observer.disconnect();
}

const snapshot = () => document.documentElement.classList.contains("dark");

/**
 * True while the app is in dark mode. The theme lives on html.dark (set by
 * lib/appearance.ts from the user's setting or the system preference), so
 * components from registries that expect a theme hook can read it here.
 */
export function useIsDark(): boolean {
  return useSyncExternalStore(subscribe, snapshot, () => false);
}
