// Flutes: the same thing, made again and again.
import { oklabToSrgb } from '../colour.js';
import { clamp } from '../maths.js';
import { addLight, ease, evenRamp, smoothRamp } from './shared.js';

/** How the original spaced its colours. See ink.js. */
export const tones = { darkest: 0.4, places: [0, 0.28, 0.51, 0.86, 1], underWords: 2.16 };

const { exp, floor, max, min, sin, round, PI } = Math;
const WHITE = [1, 1, 1];

export function card({ across, down, wide }, { colours }) {
  const colour = evenRamp(colours);
  const count = wide ? max(4, round((15 * across) / down / 1.7778)) : 8;
  const climb = wide ? 0.44 : 0.62;
  const lab = [0, 0, 0];
  return (x, y, rgb) => {
    const u = (x / across + 0.5) * count;
    const n = floor(u);
    const f = u - n;
    const edge = down / 2 - (0.2 + climb * ((n + 0.5) / count) ** 1.2) * down;
    const bulge = sin(PI * f);
    const fill = ease(-0.3, 0.62, (y - edge) / down + 0.1 * bulge);
    const shade = 0.17 * max(bulge, 0) ** 0.8 - 0.13 * ease(0.8, 1, f);
    colour(0.05 + 0.9 * fill + shade * (1 - 0.65 * fill), lab);
    oklabToSrgb(lab[0], lab[1], lab[2], rgb);
  };
}

export function hero({ across, down, wide, pixel }, { colours }) {
  const colour = smoothRamp(colours, [0, 0.24, 0.46, 0.66, 0.84, 1.04]);
  const [count, low, high] = wide
    ? [max(4, round((15 * across) / down / 1.6)), 0.2, 0.56]
    : [7, 0.16, 0.44];
  const line = (count * pixel) / across;
  const lab = [0, 0, 0];
  return (x, y, rgb) => {
    const v = y / down + 0.5;
    const u = (x / across + 0.5) * count;
    const n = floor(u);
    const f = u - n;
    const top = 1 - (low + (high - low) * ((n + 0.5) / count) ** 1.25);
    const bulge = max(sin(PI * f), 0);
    const fill = ease(-0.42, 0.78, (v - top) / 0.62 + 0.07 * bulge);
    const curve = (0.13 * bulge ** 0.75 - 0.07) * (0.35 + 0.65 * (1 - fill));
    colour(clamp(0.03 + 0.1 * v + 0.9 * fill + curve), lab);
    oklabToSrgb(lab[0], lab[1], lab[2], rgb);
    const seam = exp(-((min(f, 1 - f) / (3 * line)) ** 2)) * 0.2 + exp(-(1 - f) * 14) * 0.16;
    for (let c = 0; c < 3; c += 1) rgb[c] *= 1 - seam;
    addLight(rgb, exp(-(((f - 0.2) / 0.055) ** 2)) * 0.16 * fill * (1 - 0.5 * fill), WHITE);
  };
}
