// Closed-form damped harmonic oscillator, released from rest at 0 toward 1.
// Shared by gen-springs.mjs and its test so both read the same physics.

export const SETTLE_EPSILON = 0.001;

/** Position at time t (seconds) for a spring with zero initial velocity. */
export function springAt({ stiffness, damping, mass }, t) {
  const w0 = Math.sqrt(stiffness / mass);
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));
  if (zeta < 1) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    const env = Math.exp(-zeta * w0 * t);
    return 1 - env * (Math.cos(wd * t) + ((zeta * w0) / wd) * Math.sin(wd * t));
  }
  if (zeta === 1) {
    return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
  }
  const s = w0 * Math.sqrt(zeta * zeta - 1);
  const r1 = -zeta * w0 + s;
  const r2 = -zeta * w0 - s;
  // x(0)=0, x'(0)=0  =>  1 - (r2 e^{r1 t} - r1 e^{r2 t}) / (r2 - r1)
  return 1 - (r2 * Math.exp(r1 * t) - r1 * Math.exp(r2 * t)) / (r2 - r1);
}

/** Seconds until the spring stays within SETTLE_EPSILON of 1. */
export function settleTime(spring, step = 0.001, limit = 5) {
  let last = 0;
  for (let t = 0; t <= limit; t += step) {
    if (Math.abs(springAt(spring, t) - 1) >= SETTLE_EPSILON) last = t;
  }
  return last + step;
}

/** Ramer–Douglas–Peucker: keep only the points needed to stay within tolerance. */
function simplify(points, tolerance) {
  if (points.length < 3) return points;
  const [a, b] = [points[0], points[points.length - 1]];
  let worst = -1;
  let worstErr = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i];
    const k = (p[0] - a[0]) / (b[0] - a[0]);
    const err = Math.abs(p[1] - (a[1] + k * (b[1] - a[1])));
    if (err > worstErr) {
      worstErr = err;
      worst = i;
    }
  }
  if (worstErr <= tolerance) return [a, b];
  const left = simplify(points.slice(0, worst + 1), tolerance);
  const right = simplify(points.slice(worst), tolerance);
  return [...left.slice(0, -1), ...right];
}

/**
 * Sample a spring into [progress(0..1), value] stops for CSS linear().
 * The curve is pinned to exactly 0 at the start and 1 at the end.
 */
export function sampleSpring(spring, { samples = 400, tolerance = 0.0015 } = {}) {
  const duration = settleTime(spring);
  const raw = [];
  for (let i = 0; i <= samples; i++) {
    const p = i / samples;
    raw.push([p, i === 0 ? 0 : i === samples ? 1 : springAt(spring, p * duration)]);
  }
  return { duration, stops: simplify(raw, tolerance) };
}

/** Format stops as a CSS linear() function. */
export function toLinear(stops) {
  const parts = stops.map(([p, v], i) => {
    const value = +v.toFixed(4);
    if (i === 0 || i === stops.length - 1) return String(value);
    return `${value} ${+(p * 100).toFixed(2)}%`;
  });
  return `linear(${parts.join(", ")})`;
}
