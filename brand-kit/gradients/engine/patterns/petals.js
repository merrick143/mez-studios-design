// Petals: a bloom opening, back row first.
import { oklabToSrgb } from '../colour.js';
import { clamp } from '../maths.js';
import { ease, evenRamp } from './shared.js';

/** How the original spaced its colours. See ink.js. */
export const tones = { darkest: 0.41, places: [0, 0.43, 0.57, 0.79, 1], underWords: 0.72 };

const { atan2, floor, hypot, max, sqrt, PI } = Math;
/** Reach, number of petals and starting turn of each row. */
const ROWS = [
  [1.22, 9, 0],
  [0.98, 8, 0.38],
  [0.74, 7, 0.1],
  [0.5, 6, 0.5],
  [0.28, 5, 0.2],
];

/** `size` is the reach of the bloom, `middle` how far down its centre sits. */
function petals({ down }, { colours }, { size, middle }) {
  const colour = evenRamp(colours);
  const centre = down * (middle - 0.5);
  const lab = [0, 0, 0];
  const petal = [0, 0, 0];
  return (x, y, rgb) => {
    const r = hypot(x, y - centre) + 1e-6;
    const angle = atan2(x, centre - y);
    colour(0.02 + 0.16 * ease(-down / 2, down / 2, y) + 0.04 * x, lab);
    ROWS.forEach(([reach, count, turn], row) => {
      const u = (angle * count) / (2 * PI) + turn;
      const f = u - floor(u);
      const lobe = sqrt(max(1 - (2 * f - 1) ** 2, 0));
      const edge = reach * size * (0.66 + 0.34 * lobe);
      const k = ease(0, 0.012, edge - r);
      if (k === 0) return;
      const t = 0.02 + 0.17 * row + 0.46 * (r / edge) ** 2.4 * (0.5 + 0.5 * (1 - f));
      colour(clamp(t), petal);
      for (let c = 0; c < 3; c += 1) lab[c] += (petal[c] - lab[c]) * k;
    });
    oklabToSrgb(lab[0], lab[1], lab[2], rgb);
  };
}

export const card = (shape, ink) =>
  petals(shape, ink, shape.wide ? { size: 0.74, middle: 0.98 } : { size: 0.86, middle: 1 });
/** Smaller on a hero, so the headline always sits on the dark. */
export const hero = (shape, ink) =>
  petals(shape, ink, shape.wide ? { size: 0.5, middle: 1.04 } : { size: 0.62, middle: 1 });
