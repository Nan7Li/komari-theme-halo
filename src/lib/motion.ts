import type { Transition } from "motion/react";
import { flushSync } from "react-dom";
import springs from "./springs.json";

/**
 * Spring presets for motion/react. The physics live in springs.json, which
 * scripts/gen-springs.mjs also samples into the CSS --spring-* curves, so a
 * JS-driven and a CSS-driven animation with the same name move identically.
 */
type SpringName = Exclude<keyof typeof springs, "$comment">;

function spring(name: SpringName): Transition {
  const { stiffness, damping, mass } = springs[name];
  return { type: "spring", stiffness, damping, mass };
}

export const SPRING_SMOOTH = spring("smooth");
export const SPRING_SNAPPY = spring("snappy");
export const SPRING_BOUNCY = spring("bouncy");
export const SPRING_JELLY = spring("jelly");
export const SPRING_TAB_LENS = spring("tabLens");
export const SPRING_SHEET = spring("sheet");
export const SPRING_PAGE = spring("page");
export const SPRING_DROPLET = spring("droplet");
export const SPRING_ENTER = spring("enter");
export const SPRING_POP = spring("pop");

/**
 * Animation roles. Components pick a role; the role picks the spring.
 *
 * Halo runs an expressive motion profile: anything that arrives (a page, a
 * card, a number, the selected-tab droplet) overshoots and settles, so the
 * interface visibly reacts. Values that report state (progress, layout of
 * live data) stay critically damped so they never show a false reading.
 */
export const MOTION = {
  layout: SPRING_SMOOTH,
  progress: SPRING_SMOOTH,
  attention: SPRING_POP,
  sheet: SPRING_ENTER,
  tab: SPRING_DROPLET,
  page: SPRING_PAGE,
  enter: SPRING_ENTER,
  pop: SPRING_POP,
  fail: SPRING_SNAPPY,
  /** Gesture releases that carried momentum (a flick). */
  fling: SPRING_BOUNCY,
} as const;

/** push/pop: drill in and out. forward/back: sideways between sibling tabs. */
export type NavDirection = "push" | "pop" | "forward" | "back";

type NavViewTransition = {
  finished: Promise<void>;
  ready: Promise<void>;
  skipTransition: () => void;
};

let activeNav: NavViewTransition | null = null;

/**
 * Run a route/state change inside a View Transition keyed by html[data-nav].
 *
 * - `update` runs under flushSync so React commits the new route before the
 *   browser captures the "new" snapshot (startViewTransition only waits for
 *   the callback, not for React's scheduler). Router state must therefore not
 *   be deferred with startTransition: App mounts BrowserRouter with
 *   useTransitions={false}.
 * - `changed === false` (the update leaves the route as it is) runs the
 *   update without a transition.
 * - A transition still in flight is skipped (jumps to its end state) before
 *   the next one starts, so rapid taps never stack animations.
 * - data-nav is removed when the transition finishes, is skipped or rejects,
 *   and only by the transition that still owns it.
 */
export function runNavTransition(dir: NavDirection, update: () => void, changed = true) {
  const root = document.documentElement;
  const mode = root.dataset.motion;
  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => NavViewTransition;
  };
  if (
    !changed ||
    mode === "off" ||
    mode === "reduced" ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    typeof doc.startViewTransition !== "function"
  ) {
    update();
    return;
  }
  activeNav?.skipTransition();
  root.dataset.nav = dir;
  const vt = doc.startViewTransition(() => {
    flushSync(update);
  });
  activeNav = vt;
  const cleanup = () => {
    if (activeNav !== vt) return;
    activeNav = null;
    delete root.dataset.nav;
  };
  // ready rejects when a transition is skipped; that is expected, not an error.
  vt.ready.catch(() => undefined);
  void vt.finished.then(cleanup, cleanup);
}

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}
