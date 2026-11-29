/**
 * Press feedback driven by pointer events instead of CSS :active.
 *
 * On touch screens :active is unreliable: Chrome delays it to tell taps from
 * scrolls (a quick tap often never shows it), and iOS Safari skips it unless
 * the page listens for touches. pointerdown fires immediately on every input,
 * so the pressed state shows the moment a finger lands, and pointercancel
 * (fired when the browser takes the gesture for a scroll) releases it.
 *
 * Two tiers:
 *  - Designed controls (.ios-press, .ios-key, .ios-call-btn) get data-pressed;
 *    motion.css gives them their tuned sink and spring-back.
 *  - Every other clickable element (nav links, text buttons, rows, options,
 *    disclosure summaries…) gets a generic press so nothing in the app is
 *    dead to the touch. It animates the independent `scale` property through
 *    the Web Animations API, so it never fights an element's own transform or
 *    transition. Wide rows sink less than small buttons. Reduced motion dims
 *    instead of moving; Off does nothing.
 */
const PRESSABLE = ".ios-press, .ios-key, .ios-call-btn";
const CLICKABLE = 'button, a[href], [role="button"], [role="option"], [role="tab"], [role="radio"], [role="switch"], [role="menuitem"], summary, label[for], label:has(> input)';
const SLOP_PX = 10;

type Tier = "designed" | "generic";

function motionMode(): string {
  const m = document.documentElement.dataset.motion;
  if (m) return m;
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "reduced" : "full";
}

/** The spring-back curve (linear() where supported), shared with CSS. */
function springEase(): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue("--spring-pop").trim();
  return v || "cubic-bezier(0.34, 1.8, 0.5, 1)";
}

export function installPressFeedback(): () => void {
  if (typeof document === "undefined") return () => {};
  let pressed: HTMLElement | null = null;
  let tier: Tier = "designed";
  let anim: Animation | null = null;
  let startX = 0;
  let startY = 0;

  const genericDown = (el: HTMLElement) => {
    const mode = motionMode();
    if (mode === "off") return;
    anim?.cancel();
    if (mode === "reduced") {
      anim = el.animate([{ opacity: 1 }, { opacity: 0.65 }], { duration: 80, fill: "forwards", easing: "ease-out" });
      return;
    }
    const w = el.getBoundingClientRect().width;
    const to = w > 360 ? 0.985 : w > 160 ? 0.97 : 0.94;
    anim = el.animate([{ scale: "1" }, { scale: String(to) }], { duration: 90, fill: "forwards", easing: "cubic-bezier(0.2, 0, 0, 1)" });
  };
  const genericUp = (el: HTMLElement) => {
    const mode = motionMode();
    const prev = anim;
    if (mode === "off" || !prev) return;
    const from = getComputedStyle(el);
    const back = mode === "reduced"
      ? el.animate([{ opacity: from.opacity }, { opacity: 1 }], { duration: 140, easing: "ease-out" })
      : el.animate([{ scale: from.scale === "none" ? "1" : from.scale }, { scale: "1" }], { duration: 420, easing: springEase() });
    prev.cancel();
    anim = back;
    back.onfinish = () => { if (anim === back) anim = null; };
  };

  const release = () => {
    if (!pressed) return;
    if (tier === "designed") delete pressed.dataset.pressed;
    else genericUp(pressed);
    pressed = null;
  };
  const onDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    const target = e.target as Element | null;
    const designed = target?.closest<HTMLElement>(PRESSABLE);
    const el = designed ?? target?.closest<HTMLElement>(CLICKABLE);
    if (!el || (el as HTMLButtonElement).disabled || el.getAttribute("aria-disabled") === "true") return;
    // Text inputs inside a label shouldn't make the whole label sink while typing.
    if (!designed && target?.closest("input:not([type=checkbox]):not([type=radio]), textarea, [contenteditable]")) return;
    release();
    pressed = el;
    tier = designed ? "designed" : "generic";
    startX = e.clientX;
    startY = e.clientY;
    if (tier === "designed") el.dataset.pressed = "";
    else genericDown(el);
  };
  const onMove = (e: PointerEvent) => {
    if (pressed && Math.hypot(e.clientX - startX, e.clientY - startY) > SLOP_PX) release();
  };

  document.addEventListener("pointerdown", onDown, { passive: true });
  document.addEventListener("pointermove", onMove, { passive: true });
  document.addEventListener("pointerup", release, { passive: true });
  document.addEventListener("pointercancel", release, { passive: true });
  window.addEventListener("blur", release);
  // An (empty) touch listener is what makes iOS Safari apply :active at all.
  document.addEventListener("touchstart", () => {}, { passive: true });

  return () => {
    release();
    anim?.cancel();
    document.removeEventListener("pointerdown", onDown);
    document.removeEventListener("pointermove", onMove);
    document.removeEventListener("pointerup", release);
    document.removeEventListener("pointercancel", release);
    window.removeEventListener("blur", release);
  };
}
