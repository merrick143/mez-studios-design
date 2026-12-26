// Rings: layers around one centre.
import { oklabToSrgb } from '../colour.js';
import { clamp } from '../maths.js';
import { addLight, ease, evenRamp, smoothRamp } from './shared.js';

/** How the original spaced its colours. See ink.js. */
export const tones = { darkest: 0.36, places: [0, 0.06, 0.35, 0.77, 1], underWords: 2.07 };

const { exp, hypot, atan2, max, floor } = Math;

export function card({ down, wide }, { colours }) {
  const colour = evenRamp(colours);
  const count = wide ? 3.6 : 4.1;
  const fade = wide ? 0.14 : 0.17;
  const centre = down * 0.5 * 0.92;
  const lab = [0, 0, 0];
  return (x, y, rgb) => {
    const u = hypot(x, y - centre) * count + 0.45;
    const n = floor(u);
    const f = u - n;
    const fold = n === 0 ? 1 - 0.35 * f * f : (1 - f) * (1 - ease(0.965, 1, f));
    const tone = clamp(1.02 - n * fade, 0.12, 1);
    const top = wide ? 0.3 + 0.7 * ease(-0.36 * down, 0.16 * down, y) : 1;
    colour((0.1 + 0.88 * fold) * tone * top, lab);
    oklabToSrgb(lab[0], lab[1], lab[2], rgb);
  };
}

export function hero({ down, wide, pixel }, { colours, rim }) {
  const colour = smoothRamp(colours, [0, 0.2, 0.42, 0.62, 0.8, 1.04]);
  const [count, below, cool] = wide ? [3.3, 0.1, 1.55] : [2.7, 0.0877778, 1.3];
  const centre = down / 2 + below;
  const line = pixel * count;
  const lab = [0, 0, 0];
  return (x, y, rgb) => {
    const r = hypot(x, y - centre);
    const angle = atan2(x, centre - y) - 0.2;
    const lit = exp(-((angle / 0.75) ** 2));
    const bright = exp(-((angle / 0.3) ** 2));
    const u = r * count;
    const f = u - floor(u);
    const near = exp(-max(r - 0.16, 0) * cool); // warm centre, cooling outwards
    const fold = (1 - f) ** 1.35;
    const edge = ease(1, 1 - 3 * line, f) * ease(0, 2 * line, f);
    const t = 0.035 + near * (0.3 + 0.78 * fold) * (0.62 + 0.42 * lit) + 0.045 * fold;
    colour(clamp(t), lab);
    oklabToSrgb(lab[0], lab[1], lab[2], rgb);
    const shade = 1 - exp(-(1 - f) * 9) * 0.1 * (1 - near * 0.4);
    for (let c = 0; c < 3; c += 1) rgb[c] *= shade;
    const thin = exp(-((f / (5 * line)) ** 2)) * (0.1 + 0.62 * bright) * near ** 0.55;
    addLight(rgb, (thin + exp(-f * 16) * 0.07 * lit * near) * edge, rim);
  };
}
