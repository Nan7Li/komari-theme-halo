/**
 * Physics-based Apple iOS 26/27 Liquid Glass Optical Engine.
 *
 * Implements the exact convex squircle height profile + Snell's Law ray refraction
 * across a 2D rounded-rectangle Signed Distance Field (SDF), producing:
 *   1. `dispUrl`: pixel-exact RGBA displacement map (R = dX, G = dY, neutral = 128)
 *      for Chromium's SVG `feDisplacementMap` + RGB chromatic dispersion.
 *   2. `specUrl`: crisp 135° / 315° Fresnel specular rim + inner caustic highlight
 *      matching genuine iOS 27 Dock, Search capsule, and Folder glass bubbles.
 */

export interface LiquidGlassSpec {
  width: number;
  height: number;
  radius: number;
  bezel: number;
  thickness?: number;
  ior?: number;
  dark?: boolean;
  /** Device pixels per CSS pixel to render at (defaults to window.devicePixelRatio, max 3). */
  pixelRatio?: number;
}

export interface LiquidGlassMaps {
  width: number;
  height: number;
  dispUrl: string;
  specUrl: string;
  maxDisp: number;
}

const CACHE_LIMIT = 72;
const mapCache = new Map<string, LiquidGlassMaps>();

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Apple convex squircle surface profile: h(t) = (1 - (1 - t)^4)^(1/4)
 * Returns a 1D lookup table of refracted pixel displacement magnitudes
 * for normalized bezel depth t in [0, 1].
 */
function buildSnellProfileLUT(bezel: number, thickness: number, ior: number, steps = 128): {
  lut: Float32Array;
  maxMag: number;
} {
  const lut = new Float32Array(steps);
  let maxMag = 0.001;

  for (let i = 0; i < steps; i++) {
    // Avoid exact 0 singularity where derivative -> infinity
    const t = Math.max(0.018, i / (steps - 1));
    const u = 1 - t;
    const u4 = u * u * u * u;
    const oneMinusU4 = Math.max(1e-6, 1 - u4);

    // Height h(t) in [0, 1] and slope dh/dt
    const h = Math.pow(oneMinusU4, 0.25);
    const slope = (u * u * u) / Math.pow(oneMinusU4, 0.75);

    // Incident angle from glass surface normal -> Snell's Law refraction
    const theta1 = Math.atan(slope);
    const sinTheta2 = clamp(Math.sin(theta1) / ior, -0.999, 0.999);
    const theta2 = Math.asin(sinTheta2);
    const deflection = Math.max(0, theta1 - theta2);

    // Smooth fade to 0 at t -> 1 so flat interior has strictly zero distortion
    const interiorFade = 1 - t * t * (3 - 2 * t);
    const mag = (thickness + bezel * h) * Math.tan(deflection) * interiorFade;
    lut[i] = mag;
    if (mag > maxMag) maxMag = mag;
  }
  lut[steps - 1] = 0;
  return { lut, maxMag };
}

export function isChromiumEngine(): boolean {
  if (typeof document === "undefined") return false;
  return document.documentElement.dataset.engine === "chromium";
}

export function generateLiquidGlassMaps(spec: LiquidGlassSpec): LiquidGlassMaps | null {
  if (typeof document === "undefined") return null;

  const w = Math.max(16, Math.round(spec.width));
  const h = Math.max(16, Math.round(spec.height));
  const r = clamp(Math.round(spec.radius), 4, Math.floor(Math.min(w, h) / 2));
  const bezel = clamp(Math.round(spec.bezel), 6, Math.max(6, Math.floor(Math.min(w, h) * 0.44)));
  const thickness = spec.thickness ?? bezel * 1.45;
  const ior = spec.ior ?? 1.52;
  const dark = Boolean(spec.dark);

  // Render at the screen's real density: a 1x map on a 2x/3x screen is stretched and the
  // specular rim (about 1.4 CSS px wide) turns into a soft smear.
  const dpr = clamp(spec.pixelRatio ?? (typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1), 1, 3);
  const key = `${w}x${h}r${r}b${bezel}t${Math.round(thickness)}i${Math.round(ior * 100)}d${dark ? 1 : 0}p${dpr}`;
  const cached = mapCache.get(key);
  if (cached) return cached;

  // Raster scale = device pixels per CSS pixel, capped so a large panel still generates fast.
  // The cap is in device pixels; panels up to ~480 CSS px stay at full density on a 2x screen.
  const maxDim = 960;
  const scaleDown = Math.min(dpr, maxDim / Math.max(w, h));
  const cw = Math.max(16, Math.round(w * scaleDown));
  const ch = Math.max(16, Math.round(h * scaleDown));
  const cr = r * scaleDown;
  const cBezel = Math.max(4, bezel * scaleDown);

  const dispCanvas = document.createElement("canvas");
  dispCanvas.width = cw;
  dispCanvas.height = ch;
  const dispCtx = dispCanvas.getContext("2d");

  const specCanvas = document.createElement("canvas");
  specCanvas.width = cw;
  specCanvas.height = ch;
  const specCtx = specCanvas.getContext("2d");

  if (!dispCtx || !specCtx) return null;

  const dispImg = dispCtx.createImageData(cw, ch);
  const specImg = specCtx.createImageData(cw, ch);
  const dData = dispImg.data;
  const sData = specImg.data;

  const { lut, maxMag } = buildSnellProfileLUT(bezel, thickness, ior, 128);
  const invMaxMag = 127 / maxMag;

  const halfW = cw * 0.5;
  const halfH = ch * 0.5;
  const bx = Math.max(0, halfW - cr);
  const by = Math.max(0, halfH - cr);

  // Diagonal 135° primary light (top-left) and 315° secondary Fresnel bounce (bottom-right)
  const l1x = -0.70710678;
  const l1y = -0.70710678;
  const l2x = 0.70710678;
  const l2y = 0.70710678;

  const rimGain = dark ? 0.68 : 1.0;

  for (let y = 0; y < ch; y++) {
    const py = y + 0.5 - halfH;
    const ay = Math.abs(py);
    const sy = py < 0 ? -1 : 1;
    const qy = ay - by;

    for (let x = 0; x < cw; x++) {
      const idx = (y * cw + x) * 4;
      const px = x + 0.5 - halfW;
      const ax = Math.abs(px);
      const sx = px < 0 ? -1 : 1;
      const qx = ax - bx;

      // Exact 2D rounded-rect SDF (negative inside)
      const ox = qx > 0 ? qx : 0;
      const oy = qy > 0 ? qy : 0;
      const outLen = Math.hypot(ox, oy);
      const inDist = Math.min(Math.max(qx, qy), 0);
      const sdf = outLen + inDist - cr;
      const d = -sdf; // distance inward from edge

      if (d <= 0) {
        // Outside rounded mask: neutral displacement, transparent specular
        dData[idx] = 128;
        dData[idx + 1] = 128;
        dData[idx + 2] = 128;
        dData[idx + 3] = 255;
        sData[idx + 3] = 0;
        continue;
      }

      if (d >= cBezel) {
        // Crystal-clear flat optical interior: strictly neutral displacement (128, 128)
        dData[idx] = 128;
        dData[idx + 1] = 128;
        dData[idx + 2] = 128;
        dData[idx + 3] = 255;

        // Ultra-subtle interior top sheen
        const topWash = Math.max(0, 1 - y / (ch * 0.42));
        sData[idx] = 255;
        sData[idx + 1] = 255;
        sData[idx + 2] = 255;
        sData[idx + 3] = Math.round(topWash * topWash * (dark ? 10 : 20));
        continue;
      }

      // Exact outward unit normal (nx, ny) on the rounded-rect boundary
      let outNx = 0;
      let outNy = 0;
      if (qx > 0 && qy > 0) {
        const inv = 1 / Math.max(1e-6, outLen);
        outNx = sx * qx * inv;
        outNy = sy * qy * inv;
      } else if (qx >= qy) {
        outNx = sx;
        outNy = 0;
      } else {
        outNx = 0;
        outNy = sy;
      }

      // Inward normal for convex lens sampling (pulls perimeter pixels inward to bend/magnify rim)
      const inNx = -outNx;
      const inNy = -outNy;

      const t = d / cBezel;
      const lutPos = t * 127;
      const lutIdx = Math.min(126, Math.floor(lutPos));
      const frac = lutPos - lutIdx;
      const mag = lut[lutIdx] + (lut[lutIdx + 1] - lut[lutIdx]) * frac;

      dData[idx] = clamp(Math.round(128 + inNx * mag * invMaxMag), 0, 255);
      dData[idx + 1] = clamp(Math.round(128 + inNy * mag * invMaxMag), 0, 255);
      dData[idx + 2] = 128;
      dData[idx + 3] = 255;

      // Specular Fresnel rim highlight (matches real iOS 27 Dock / Folder / Search pill)
      const dot1 = Math.max(0, outNx * l1x + outNy * l1y);
      const dot2 = Math.max(0, outNx * l2x + outNy * l2y);
      const directional = Math.pow(dot1, 1.9) * 1.0 + Math.pow(dot2, 2.2) * 0.72 + 0.16;

      // Convert raster pixel distance back to CSS px for consistent 1.4px razor rim + soft inner caustic
      const dCss = d / scaleDown;
      const razorRim = Math.exp(-Math.pow((dCss - 0.85) / 1.15, 2));
      const innerCaustic = Math.exp(-dCss / 5.5) * 0.24;
      const specAlpha = clamp((razorRim * 0.96 + innerCaustic) * directional * rimGain, 0, 1);

      sData[idx] = 255;
      sData[idx + 1] = 255;
      sData[idx + 2] = 255;
      sData[idx + 3] = Math.round(specAlpha * 255);
    }
  }

  dispCtx.putImageData(dispImg, 0, 0);
  specCtx.putImageData(specImg, 0, 0);

  const result: LiquidGlassMaps = {
    width: w,
    height: h,
    dispUrl: dispCanvas.toDataURL("image/png"),
    specUrl: specCanvas.toDataURL("image/png"),
    maxDisp: maxMag,
  };

  if (mapCache.size >= CACHE_LIMIT) {
    const oldest = mapCache.keys().next().value;
    if (oldest !== undefined) mapCache.delete(oldest);
  }
  mapCache.set(key, result);
  return result;
}
