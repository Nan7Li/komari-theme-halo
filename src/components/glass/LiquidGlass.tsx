import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { generateLiquidGlassMaps, isChromiumEngine } from "../../lib/liquidGlassPhysics";
import { cx } from "../../lib/motion";
const DEFAULT_CLARITY = 0.14;
/** The OS "increase contrast" setting turns the glass into a near-solid surface. */
const highContrast = () => typeof window !== "undefined" && window.matchMedia("(prefers-contrast: more)").matches;

export type LiquidGlassVariant = "bubble" | "dock" | "pill" | "thick";

export interface LiquidGlassProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  variant?: LiquidGlassVariant;
  /** Curved glass bevel thickness in CSS px (controls width of optical edge refraction). */
  bezel?: number;
  /** Refraction strength multiplier for compact lenses. */
  refraction?: number;
  /** Chromatic RGB prism dispersion along the curved glass rim. */
  chromatic?: boolean;
  /** Override corner radius in px (auto-read from computed border-radius when omitted). */
  radius?: number;
  /** Enable hover/touch pointer highlight & jelly micro-bounce. */
  interactive?: boolean;
  /** Force dark-backdrop contrast styling (e.g. glass floating over dark wallpaper). */
  overDark?: boolean;
  /** Optional explicit clarity override (0..1) for live previews. */
  clarityOverride?: number;
}

const DEFAULT_BEZEL: Record<LiquidGlassVariant, number> = {
  bubble: 18,
  dock: 20,
  pill: 13,
  thick: 20,
};

/**
 * Web material inspired by Liquid Glass, not a native system component.
 *
 * - On Chromium: generates an exact per-element 2D Rounded-Rect SDF Snell's Law
 *   displacement map and applies `backdrop-filter: url(#filter)` with 3-channel RGB
 *   chromatic dispersion so lines, icons, and text bend around the curved glass rim
 *   while staying crystal-clear in the center.
 * - On Safari/Firefox: automatically falls back to low-blur optical glass plus our
 *   exact canvas-computed 135°/315° Fresnel specular rim highlight.
 */
/** Current devicePixelRatio, updated when it changes (zoom, another display). */
function usePixelRatio(): number {
  const [ratio, setRatio] = useState(() => (typeof window === "undefined" ? 1 : window.devicePixelRatio || 1));
  useEffect(() => {
    let mq: MediaQueryList | null = null;
    const watch = () => {
      const next = window.devicePixelRatio || 1;
      setRatio(next);
      mq?.removeEventListener("change", watch);
      mq = window.matchMedia(`(resolution: ${next}dppx)`);
      mq.addEventListener("change", watch);
    };
    watch();
    return () => mq?.removeEventListener("change", watch);
  }, []);
  return ratio;
}

export function LiquidGlass({
  children,
  variant = "bubble",
  bezel,
  refraction = 1,
  chromatic = true,
  radius,
  interactive = false,
  overDark = false,
  clarityOverride,
  className,
  style,
  ...rest
}: LiquidGlassProps) {
  const regular = variant === "dock";
  const clarity = clarityOverride ?? DEFAULT_CLARITY;
  const hostRef = useRef<HTMLDivElement>(null);
  const rawId = useId();
  const filterId = `lg-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const [box, setBox] = useState<{ w: number; h: number; r: number }>({ w: 0, h: 0, r: 24 });
  const [isDarkTheme, setIsDarkTheme] = useState(() =>
    typeof document !== "undefined" ? document.documentElement.classList.contains("dark") : false
  );

  // Keep dark-mode flag in sync with html.dark class changes
  useEffect(() => {
    const sync = () => setIsDarkTheme(document.documentElement.classList.contains("dark"));
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => obs.disconnect();
  }, []);

  // Measure actual box size & computed border-radius (quantized to 2px to keep map cache warm)
  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      const w = Math.round(rect.width / 2) * 2;
      const h = Math.round(rect.height / 2) * 2;
      if (w < 12 || h < 12) return;
      let r = radius;
      if (r === undefined) {
        const cs = window.getComputedStyle(el);
        const parsed = parseFloat(cs.borderTopLeftRadius) || 0;
        r = Math.min(Math.round(parsed), Math.floor(Math.min(w, h) / 2));
      }
      setBox((prev) => (prev.w === w && prev.h === h && prev.r === r ? prev : { w, h, r }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [radius]);

  const pixelRatio = usePixelRatio();
  const effectiveBezel = bezel ?? DEFAULT_BEZEL[variant];
  const effectiveDark = overDark || isDarkTheme;

  const maps = useMemo(() => {
    // The tab bar is a regular material: blur only, no refraction map.
    if (regular || box.w < 16 || box.h < 16) return null;
    return generateLiquidGlassMaps({
      width: box.w,
      height: box.h,
      radius: box.r,
      bezel: effectiveBezel,
      dark: effectiveDark,
      pixelRatio,
    });
  }, [regular, box.w, box.h, box.r, effectiveBezel, effectiveDark, pixelRatio]);

  // Optical parameters smoothly driven by continuous clarity (0 = liquid clear, 1 = frosted tinted)
  const useSvgRefraction =
    isChromiumEngine() &&
    maps !== null &&
    !highContrast() &&
    clarity < 0.85;

  // Blur stays ultra-low (0.6..2.8px) in true Liquid Glass range so background details stay crisp like iOS 27.
  // The tab bar is the exception: it is clear, so it leans on a wide blur to keep its labels legible.
  const blurStdDev =
    variant === "thick"
      ? 6 + clarity * 14
      : regular
        ? 20 + clarity * 8
        : Math.max(0.4, clarity * clarity * 14 + clarity * 2.2);

  // Refraction weakens gently as the user dials toward frosted/opaque mode
  const refractionFade = Math.max(0.18, 1 - clarity * 0.72);
  const baseScale = maps ? maps.maxDisp * refraction * refractionFade : 0;
  const dispDelta = chromatic ? Math.max(0.8, baseScale * 0.085) : 0;
  // Clear glass needs more vibrancy to read as glass rather than as a grey veil.
  const saturateVal = (regular ? 1.85 - clarity * 0.3 : 1.42 - clarity * 0.25).toFixed(2);

  // Tint alpha: genuinely crystal-clear at default clarity (0.08..0.16), rises smoothly toward frosted/tinted
  const tintAlpha = (() => {
    if (highContrast()) return 0.86;
    // Dock: clear glass (iOS 27). The wide blur, not opacity, carries legibility,
    // so content keeps showing through instead of sitting under a white slab.
    // Clarity still raises it for anyone who wants a more frosted bar.
    if (regular) return effectiveDark ? 0.36 + clarity * 0.5 : 0.32 + clarity * 0.52;
    if (variant === "thick") {
      return effectiveDark ? 0.5 + clarity * 0.36 : 0.44 + clarity * 0.42;
    }
    if (overDark) {
      return 0.07 + clarity * clarity * 0.52 + clarity * 0.14;
    }
    return effectiveDark
      ? 0.16 + clarity * clarity * 0.46 + clarity * 0.18
      : 0.09 + clarity * clarity * 0.58 + clarity * 0.16;
  })();

  // The dock tints toward the warm paper so its clear glass never reads cold.
  const bgColor = overDark
    ? `rgb(255 255 255 / ${tintAlpha.toFixed(3)})`
    : effectiveDark
      ? `rgb(30 28 26 / ${tintAlpha.toFixed(3)})`
      : regular
        ? `rgb(253 251 248 / ${tintAlpha.toFixed(3)})`
        : `rgb(255 255 255 / ${tintAlpha.toFixed(3)})`;

  const backdropStyle: CSSProperties = useSvgRefraction
    ? {
        backdropFilter: `url(#${filterId})`,
        WebkitBackdropFilter: `url(#${filterId})`,
      }
    : {
        backdropFilter: `blur(${(blurStdDev * 1.45).toFixed(1)}px) saturate(${saturateVal}) brightness(${effectiveDark ? 1.02 : 1.02})`,
        WebkitBackdropFilter: `blur(${(blurStdDev * 1.45).toFixed(1)}px) saturate(${saturateVal}) brightness(${effectiveDark ? 1.02 : 1.02})`,
      };

  const outerShadow = overDark
    ? "0 14px 36px rgb(0 0 0 / 0.28), 0 2px 6px rgb(0 0 0 / 0.16), 0 0 0 0.5px rgb(0 0 0 / 0.22)"
    : effectiveDark
      ? "0 14px 36px rgb(0 0 0 / 0.46), 0 2px 6px rgb(0 0 0 / 0.3), 0 0 0 0.5px rgb(255 255 255 / 0.14)"
      : "0 12px 32px rgb(0 0 0 / 0.1), 0 2px 6px rgb(0 0 0 / 0.05), 0 0 0 0.5px rgb(0 0 0 / 0.1)";

  // Clear dock: a crisper rim and a lighter interior lift, no milky fill.
  const dockRim = regular
    ? effectiveDark
      ? "inset 0 1px 0 rgb(255 255 255 / 0.16), inset 0 -1px 0 rgb(255 255 255 / 0.06), inset 0 0 0 0.5px rgb(255 255 255 / 0.08)"
      : "inset 0 1px 0 rgb(255 255 255 / 0.9), inset 0 -1px 0 rgb(255 255 255 / 0.4), inset 0 0 0 0.5px rgb(255 255 255 / 0.5)"
    : null;
  const innerVolume = overDark
    ? "inset 0 1px 0 rgb(255 255 255 / 0.42), inset 0 -1px 0 rgb(255 255 255 / 0.16), inset 0 12px 24px -16px rgb(255 255 255 / 0.34), inset 0 -10px 20px -14px rgb(0 0 0 / 0.22)"
    : effectiveDark
      ? "inset 0 1px 0 rgb(255 255 255 / 0.22), inset 0 -1px 0 rgb(255 255 255 / 0.08), inset 0 10px 18px -14px rgb(255 255 255 / 0.16), inset 0 -10px 18px -14px rgb(0 0 0 / 0.36)"
      : "inset 0 1px 0 rgb(255 255 255 / 0.78), inset 0 -1px 0 rgb(255 255 255 / 0.28), inset 0 10px 20px -14px rgb(255 255 255 / 0.52), inset 0 -10px 18px -14px rgb(0 0 0 / 0.08)";

  return (
    <div
      ref={hostRef}
      className={cx(
        "liquid-glass relative isolate",
        interactive && "glass-interactive",
        className
      )}
      style={{
        backgroundColor: bgColor,
        boxShadow: dockRim ? `${dockRim}, ${outerShadow}` : `${innerVolume}, ${outerShadow}`,
        ...backdropStyle,
        ...style,
      }}
      {...rest}
    >
      {/* Hidden per-element SVG optical refraction shader (exact pixel-aligned Snell's Law + RGB dispersion) */}
      {useSvgRefraction && maps && (
        <svg
          aria-hidden="true"
          width="0"
          height="0"
          style={{ position: "absolute", width: 0, height: 0, overflow: "hidden", pointerEvents: "none" }}
        >
          <defs>
            <filter
              id={filterId}
              x="0"
              y="0"
              width={maps.width}
              height={maps.height}
              filterUnits="userSpaceOnUse"
              primitiveUnits="userSpaceOnUse"
              colorInterpolationFilters="sRGB"
            >
              <feGaussianBlur in="SourceGraphic" stdDeviation={blurStdDev.toFixed(2)} result="blurred" />
              <feImage
                href={maps.dispUrl}
                x="0"
                y="0"
                width={maps.width}
                height={maps.height}
                preserveAspectRatio="none"
                result="dispMap"
              />
              {chromatic && dispDelta > 0.5 ? (
                <>
                  <feDisplacementMap
                    in="blurred"
                    in2="dispMap"
                    scale={(baseScale + dispDelta).toFixed(2)}
                    xChannelSelector="R"
                    yChannelSelector="G"
                    result="dispR"
                  />
                  <feColorMatrix
                    in="dispR"
                    type="matrix"
                    values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"
                    result="chanR"
                  />
                  <feDisplacementMap
                    in="blurred"
                    in2="dispMap"
                    scale={baseScale.toFixed(2)}
                    xChannelSelector="R"
                    yChannelSelector="G"
                    result="dispG"
                  />
                  <feColorMatrix
                    in="dispG"
                    type="matrix"
                    values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"
                    result="chanG"
                  />
                  <feDisplacementMap
                    in="blurred"
                    in2="dispMap"
                    scale={Math.max(0, baseScale - dispDelta).toFixed(2)}
                    xChannelSelector="R"
                    yChannelSelector="G"
                    result="dispB"
                  />
                  <feColorMatrix
                    in="dispB"
                    type="matrix"
                    values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"
                    result="chanB"
                  />
                  <feBlend in="chanR" in2="chanG" mode="screen" result="rg" />
                  <feBlend in="rg" in2="chanB" mode="screen" result="refracted" />
                  <feColorMatrix in="refracted" type="saturate" values={saturateVal} />
                </>
              ) : (
                <>
                  <feDisplacementMap
                    in="blurred"
                    in2="dispMap"
                    scale={baseScale.toFixed(2)}
                    xChannelSelector="R"
                    yChannelSelector="G"
                    result="refracted"
                  />
                  <feColorMatrix in="refracted" type="saturate" values={saturateVal} />
                </>
              )}
            </filter>
          </defs>
        </svg>
      )}

      {/* Exact curved 135°/315° Fresnel specular rim PNG (visible on ALL browsers: Chromium, Safari, Firefox) */}
      {maps && (
        <img
          src={maps.specUrl}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 h-full w-full rounded-[inherit] select-none"
          style={{
            opacity: Math.max(0.32, 0.95 - clarity * 0.45),
            mixBlendMode: effectiveDark ? "screen" : "normal",
          }}
        />
      )}

      {children}
    </div>
  );
}
