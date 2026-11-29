import { useEffect, useLayoutEffect, useRef } from "react";
import { useMotionValueEvent, useSpring } from "motion/react";
import { useMotionMode } from "../../lib/motionMode";

/**
 * A headline number that counts up from 0 when it first appears and rolls to
 * every new value after that, then pops (squash and overshoot) as it lands.
 *
 * The count itself rides a critically damped spring: an overshooting count
 * would briefly show a wrong reading (3 would flash 4). The bounce lives in
 * the pop, which is pure scale, so the number is always truthful.
 */
const COUNT_SPRING = { stiffness: 90, damping: 19, mass: 1 };

export function RollingValue({ value, className }: { value: number; className?: string }) {
  const mode = useMotionMode();
  const spring = useSpring(0, COUNT_SPRING);
  const textRef = useRef<HTMLSpanElement>(null);
  const boxRef = useRef<HTMLSpanElement>(null);
  const shown = useRef<number | null>(null);

  useEffect(() => {
    const previous = shown.current;
    shown.current = value;
    if (mode !== "full") {
      spring.jump(value);
      return;
    }
    spring.set(value);
    // Pop only when there is something to land: a first non-zero reading, or a real change.
    // (Store data arrives a beat after mount; a 0 placeholder should not pop and then pop again.)
    if (previous === value || (previous === null && value === 0)) return;
    const el = boxRef.current;
    if (!el) return;
    el.classList.remove("is-popping");
    void el.offsetWidth;
    // The first landing waits for its card to rise in; later changes pop immediately.
    el.style.setProperty("--pop-delay", previous === null || previous === 0 ? "380ms" : "0ms");
    el.classList.add("is-popping");
  }, [value, mode, spring]);

  useMotionValueEvent(spring, "change", (v) => {
    if (textRef.current) textRef.current.textContent = String(Math.round(v));
  });

  // The text node is owned here, not by React, so rolling frames never fight a re-render.
  useLayoutEffect(() => {
    if (textRef.current) textRef.current.textContent = String(Math.round(spring.get()));
  }, [spring]);

  return (
    <span ref={boxRef} className={["rolling-value", className].filter(Boolean).join(" ")} aria-label={String(value)}>
      <span ref={textRef} aria-hidden="true" />
    </span>
  );
}
