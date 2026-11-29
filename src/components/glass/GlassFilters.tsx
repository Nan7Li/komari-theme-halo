import { useEffect, useState } from "react";
import { generateLiquidGlassMaps } from "../../lib/liquidGlassPhysics";

/**
 * Shared fallback SVG optical lens filter (`#halo-lens`) for compact square/circle
 * `.glass-lens` buttons (36px–48px) that use pure CSS classes instead of `<LiquidGlass>`.
 * Uses exact pixel-aligned Snell's Law convex squircle displacement map.
 */
export function GlassFilters() {
  const [dispUrl, setDispUrl] = useState<string>("");
  const [scale, setScale] = useState<number>(14);

  useEffect(() => {
    const maps = generateLiquidGlassMaps({
      width: 44,
      height: 44,
      radius: 22,
      bezel: 13,
    });
    if (maps) {
      setDispUrl(maps.dispUrl);
      setScale(maps.maxDisp);
    }
  }, []);

  if (!dispUrl) return null;

  return (
    <svg
      aria-hidden="true"
      width="0"
      height="0"
      style={{ position: "absolute", width: 0, height: 0, overflow: "hidden", pointerEvents: "none" }}
    >
      <defs>
        <filter
          id="halo-lens"
          x="0"
          y="0"
          width="44"
          height="44"
          filterUnits="userSpaceOnUse"
          primitiveUnits="userSpaceOnUse"
          colorInterpolationFilters="sRGB"
        >
          <feGaussianBlur in="SourceGraphic" stdDeviation="0.8" result="blurred" />
          <feImage href={dispUrl} x="0" y="0" width="44" height="44" preserveAspectRatio="none" result="map" />
          <feDisplacementMap
            in="blurred"
            in2="map"
            scale={scale.toFixed(1)}
            xChannelSelector="R"
            yChannelSelector="G"
            result="refracted"
          />
          <feColorMatrix in="refracted" type="saturate" values="1.4" />
        </filter>
      </defs>
    </svg>
  );
}
