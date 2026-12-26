// Steps: built one block at a time.
import { oklabToSrgb } from '../colour.js';
import { clamp } from '../maths.js';
import { ease, evenRamp } from './shared.js';

/** How the original spaced its colours. See ink.js. */
export const tones = { darkest: 0.36, places: [0, 0.44, 0.73, 0.93, 1], underWords: 1.35 };

const { floor, max, round } = Math;

/** `climb` is how much of the height the staircase fills. */
function steps({ across, down, wide }, { colours }, climb) {
  const colour = evenRamp(colours);
  const count = wide ? max(4, round((11 * across) / down / 1.7778)) : 6;
  const lab = [0, 0, 0];
  return (x, y, rgb) => {
    const u = (x / across + 0.5) * count;
    const i = floor(u);
    const d = y - (down / 2 - (i + 1) * (down / (count + 1)) * climb);
    const block = clamp(1 - d * 0.95) ** 1.15 * (0.8 + 0.2 * (1 - (u - i)));
    const sky = 0.03 + 0.24 * ease(down / 2, -down / 2, y) * ease(-across / 2, across / 2, x);
    const k = ease(-0.003, 0.003, d);
    colour(k > 0 ? (0.08 + 0.86 * block) * k + sky * (1 - k) : sky, lab);
    oklabToSrgb(lab[0], lab[1], lab[2], rgb);
  };
}

export const card = (shape, ink) => steps(shape, ink, 0.92);
/** Lower on a hero, so the headline always sits on the dark. */
export const hero = (shape, ink) => steps(shape, ink, shape.wide ? 0.62 : 0.45);
