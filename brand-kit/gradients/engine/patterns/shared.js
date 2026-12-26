// Small pieces the five patterns share.
import { clamp } from '../maths.js';

/** Soft step from 0 to 1 as `x` goes from `a` to `b`. */
export function ease(a, b, x) {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

/**
 * Measurements of the picture, in lengths of its short side, with 0,0 in the
 * middle. `pixel` is one pixel of the size the drawing was designed at, so thin
 * lines keep their weight at any size.
 */
export function shapeOf(width, height) {
  const short = Math.min(width, height);
  const wide = width / height > 1.1;
  return {
    wide,
    across: width / short,
    down: height / short,
    pixel: 1 / (wide ? 1600 : 1080),
  };
}

function mix(colours, stops, t, out) {
  let i = 0;
  while (i < stops.length - 2 && t > stops[i + 1]) i += 1;
  const f = clamp((t - stops[i]) / (stops[i + 1] - stops[i]));
  for (let c = 0; c < 3; c += 1) out[c] = colours[i][c] + (colours[i + 1][c] - colours[i][c]) * f;
}

/** Colour along an evenly spaced ramp, dark at 0 and light at 1. */
export function evenRamp(colours) {
  const stops = colours.map((_, i) => i / (colours.length - 1));
  return (t, out) => mix(colours, stops, clamp(t), out);
}

/** The same with chosen stops, smoothed so no edge shows where colours meet. */
export function smoothRamp(colours, stops) {
  const [from, to, steps, blur] = [-0.3, 1.3, 3200, 0.055];
  const at = (i) => from + ((to - from) * i) / (steps - 1);
  const raw = Array.from({ length: steps }, (_, i) => {
    const out = [0, 0, 0];
    mix(colours, stops, at(i), out);
    return out;
  });
  const sigma = (blur / (to - from)) * (steps - 1);
  const reach = Math.ceil(sigma * 3);
  const weights = Array.from({ length: reach * 2 + 1 }, (_, i) =>
    Math.exp(-(((i - reach) / sigma) ** 2) / 2),
  );
  const total = weights.reduce((sum, w) => sum + w, 0);
  const table = new Float64Array(steps * 3);
  for (let i = 0; i < steps; i += 1) {
    for (let k = -reach; k <= reach; k += 1) {
      const from3 = raw[clamp(i + k, 0, steps - 1)];
      const w = weights[k + reach] / total;
      for (let c = 0; c < 3; c += 1) table[i * 3 + c] += from3[c] * w;
    }
  }
  return (t, out) => {
    const spot = clamp((t - from) / (to - from)) * (steps - 1);
    const i = Math.min(steps - 2, Math.floor(spot));
    const f = spot - i;
    for (let c = 0; c < 3; c += 1) {
      out[c] = table[i * 3 + c] * (1 - f) + table[i * 3 + 3 + c] * f;
    }
  };
}

/** Lay light of colour `tint` over an sRGB colour without washing it out. */
export function addLight(rgb, amount, tint) {
  for (let c = 0; c < 3; c += 1) rgb[c] = 1 - (1 - rgb[c]) * (1 - amount * tint[c]);
}
