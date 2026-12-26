// Fine film-like grain, made at the size of the finished picture so it is never
// stretched, never repeats, and always comes out the same for the same seed.
import { hash } from './maths.js';

/** How strong grain gets at 100, as a share of full brightness. */
const STRONGEST = 6 / 255;
/** Share of the grain that is plain light and dark. The rest is a hint of colour. */
const PLAIN = 0.92;
const TINT = Math.sqrt(1 - PLAIN * PLAIN);

function kernelFor(size) {
  const sigma = 0.55 * size;
  const reach = Math.ceil(sigma * 2.5);
  const raw = Array.from({ length: reach * 2 + 1 }, (_, i) =>
    Math.exp(-((i - reach) ** 2) / (2 * sigma * sigma)),
  );
  const power = Math.sqrt(raw.reduce((sum, v) => sum + v * v, 0));
  return { reach, weights: raw.map((v) => v / power) };
}

/** Softened noise for `rows` rows starting at `top`, one value a pixel. */
function noiseBand(width, top, rows, seed, { reach, weights }) {
  const wide = width + reach * 2;
  const tall = rows + reach * 2;
  const raw = new Float32Array(wide * tall);
  for (let y = 0; y < tall; y += 1) {
    for (let x = 0; x < wide; x += 1) {
      raw[y * wide + x] = (hash(x - reach, y - reach + top, seed) - 0.5) * 3.4641;
    }
  }
  const across = new Float32Array(width * tall);
  for (let y = 0; y < tall; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let sum = 0;
      for (let k = 0; k < weights.length; k += 1) sum += raw[y * wide + x + k] * weights[k];
      across[y * width + x] = sum;
    }
  }
  const out = new Float32Array(width * rows);
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let sum = 0;
      for (let k = 0; k < weights.length; k += 1) sum += across[(y + k) * width + x] * weights[k];
      out[y * width + x] = sum;
    }
  }
  return out;
}

/**
 * Returns a function that adds grain to one pixel of a band of rows. `strength`
 * is 0 for none and 1 for what the recipe asks for.
 */
export function grainBand({ grain, seed, strength, density, width, top, rows }) {
  const level = (grain.amount / 100) * STRONGEST * strength;
  if (level <= 0) return () => {};
  const kernel = kernelFor(grain.size * density);
  const [plain, ...tints] = [1, 2, 3, 4].map((n) =>
    noiseBand(width, top, rows, seed * 8 + n, kernel),
  );
  return (rgb, x, row) => {
    const i = row * width + x;
    const light = Math.min(1, Math.max(0, 0.3 * rgb[0] + 0.59 * rgb[1] + 0.11 * rgb[2]));
    // Film shows most grain in the middle tones and least in bright whites.
    const push = level * (0.55 + 1.8 * light * (1 - light));
    for (let c = 0; c < 3; c += 1) rgb[c] += push * (PLAIN * plain[i] + TINT * tints[c][i]);
  };
}
