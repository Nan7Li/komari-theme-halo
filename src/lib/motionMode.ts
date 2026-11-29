import { useSyncExternalStore } from "react";

export type MotionMode = "full" | "reduced" | "off";

export function subscribeMotionMode(cb: () => void) {
  const obs = new MutationObserver(cb);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion"] });
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", cb);
  return () => {
    obs.disconnect();
    media.removeEventListener("change", cb);
  };
}

export function motionModeSnapshot(): MotionMode {
  const attr = document.documentElement.dataset.motion;
  if (attr === "off") return "off";
  if (attr === "reduced" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return "reduced";
  return "full";
}

/**
 * Effective motion mode: html[data-motion="off"] means no movement at all;
 * data-motion="reduced" or prefers-reduced-motion mean "reduced". Subscribe
 * directly to the media query: Motion's hook caches its value at mount time.
 */
export function useMotionMode(): MotionMode {
  return useSyncExternalStore(subscribeMotionMode, motionModeSnapshot, () => "full");
}

/** Replace {name} placeholders in a translated string. */
export function fill(text: string, vars: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}
