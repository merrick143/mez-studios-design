// Horizon: light coming up over an edge.
import { oklabToSrgb } from '../colour.js';
import { addLight, ease, evenRamp, smoothRamp } from './shared.js';

/** How the original spaced its colours. See ink.js. */
export const tones = { darkest: 0.32, places: [0, 0.15, 0.45, 0.8, 1], underWords: 2.37 };

const { exp, hypot, atan2, max, min, cos, abs } = Math;

export function card({ across, down, wide }, { colours }) {
  const colour = evenRamp(colours);
  const radius = wide ? 1.5 : 1.05;
  const centre = down / 2 + radius * (wide ? 0.72 : 0.5);
  const lab = [0, 0, 0];
  return (x, y, rgb) => {
    const d = hypot(x * 0.96 + 0.1, y - centre) - radius;
    const side = ease(-0.75 * across, 0.6 * across, x + 0.35 * y);
    const sky = 0.2 + 0.72 * exp(-max(d, 0) * 3.1) * (0.55 + 0.45 * side);
    const ground = exp(min(d, 0) * 9) * 0.62 * (0.35 + 0.65 * side) + 0.02;
    const k = ease(-0.006, 0.006, d);
    colour(sky * k + ground * (1 - k), lab);
    oklabToSrgb(lab[0], lab[1], lab[2], rgb);
  };
}

export function hero({ across, down, wide }, { colours, wash, rim }) {
  const colour = smoothRamp(colours, [0, 0.17, 0.4, 0.62, 0.82, 1.04]);
  const [radius, below, lightAt] = wide ? [1.62, 1.3, 0.16] : [1.3, 0.8877778, 0.17];
  const [W, H] = [across / 2, down / 2];
  const centre = H + below;
  const sky = [0, 0, 0];
  const ground = [0, 0, 0];
  return (x, y, rgb) => {
    const d = hypot(x, y - centre) - radius;
    const angle = atan2(x, centre - y) - lightAt;
    const lit = exp(-((angle / 0.62) ** 2));
    const bright = exp(-((angle / 0.24) ** 2));
    const up = max(d, 0);
    const air =
      0.62 * exp(-up * 2.1) * (0.42 + 0.58 * lit) +
      0.26 * exp(-up * 6.5) * (0.25 + 0.75 * lit) +
      0.2 * exp(-up * 22) * (0.2 + 0.8 * bright);
    const base = 0.055 + 0.1 * ease(-H, H * 0.8, y) + 0.05 * cos((x / W - 0.35) * 1.6);
    colour(min(1, max(0, base + air * 0.94)), sky);
    // A little of the second dark colour on the far side, so the dark is not flat.
    const far = 0.3 * exp(-(((x / W + 0.85) / 0.75) ** 2) - ((y + H * 0.55) / (H * 1.05)) ** 2);
    const under = min(d, 0);
    colour(
      exp(under * 7.5) * (0.16 + 0.5 * lit) + exp(under * 34) * (0.05 + 0.3 * bright) + 0.015,
      ground,
    );
    const k = ease(-0.0022, 0.0022, d);
    for (let c = 0; c < 3; c += 1) {
      sky[c] = (sky[c] * (1 - far) + wash[c] * far) * k + ground[c] * (1 - k);
    }
    oklabToSrgb(sky[0], sky[1], sky[2], rgb);
    const line = exp(-((d / 0.0045) ** 2)) * (0.1 + 0.75 * bright);
    addLight(rgb, line + exp(-abs(d) / 0.03) * 0.16 * lit, rim);
  };
}
