// Draws a recipe, plain or as a pattern, one band of rows at a time. The command
// line and the browser page both use this, so they make the same picture. A band
// depends only on where it sits, so sharing bands out never changes the result.
import { colourAt } from './blend.js';
import { grainBand } from './grain.js';
import { inkFrom } from './ink.js';
import { hash } from './maths.js';
import { PATTERNS } from './patterns/index.js';
import { shapeOf } from './patterns/shared.js';
import { prepare } from './recipe.js';
import { WEBSITE_INKS } from './website-colours.js';

/** Where output pixels sit on the recipe's 0 to 1 square. */
function framing({ width, height, fit }) {
  if (fit !== 'crop') return { x: 0, y: 0, across: 1 / width, down: 1 / height };
  const long = Math.max(width, height);
  return {
    x: (1 - width / long) / 2,
    y: (1 - height / long) / 2,
    across: 1 / long,
    down: 1 / long,
  };
}

/** The raw gradient: one sample a pixel is enough, nothing in it is sharp. */
function rawPainter(recipe, job) {
  const plan = prepare(recipe);
  const frame = framing(job);
  return (x, y, rgb) =>
    colourAt(plan, frame.x + (x + 0.5) * frame.across, frame.y + (y + 0.5) * frame.down, rgb);
}

/** A pattern: several samples a pixel, so its edges come out smooth. */
function patternPainter({ width, height, pattern, style, ink, samples }) {
  const paint = PATTERNS[pattern][style](shapeOf(width, height), ink);
  const short = Math.min(width, height);
  const side = samples ?? (short < 700 ? 3 : 2);
  const one = [0, 0, 0];
  return (x, y, rgb) => {
    rgb.fill(0);
    for (let s = 0; s < side * side; s += 1) {
      const px = x + ((s % side) + 0.5) / side;
      const py = y + (Math.floor(s / side) + 0.5) / side;
      paint((px - width / 2) / short, (py - height / 2) / short, one);
      for (let c = 0; c < 3; c += 1) rgb[c] += Math.min(1, Math.max(0, one[c]));
    }
    for (let c = 0; c < 3; c += 1) rgb[c] /= side * side;
  };
}

/**
 * Options: `width`, `height`, `grain` (0 none, 1 as written in the recipe),
 * `density` (2 keeps grain the same apparent size on a double density screen),
 * `fit` ("stretch" keeps every colour in view, "crop" keeps blob proportions)
 * and `deep` (16 bits a channel instead of 8). Add `pattern` ("horizon") and
 * `style` ("card" or "hero") for a pattern. A pattern takes its colours from the
 * recipe, or from a product on the website with `colours` ("ai-os").
 */
export function planJob(recipe, options) {
  const job = { grain: 1, density: 1, fit: 'stretch', deep: false, style: 'card', ...options };
  if (!(job.width > 0 && job.height > 0)) throw new Error('Size must look like 3840x2160');
  if (job.pattern) job.ink ??= WEBSITE_INKS[job.colours] ?? inkFrom(recipe, job.pattern);
  return job;
}

export const painterFor = (recipe, job) =>
  job.pattern ? patternPainter(job) : rawPainter(recipe, job);

/**
 * Draw `rows` rows starting at `top` into `out`, whose first pixel is the start
 * of row `from`. `channels` is 3 for plain colour and 4 when `out` also holds
 * a solid see-through channel, as browsers want.
 */
export function drawBand({ recipe, job, paint, out, top, rows, from = 0, channels = 3 }) {
  const { width, height, density, deep } = job;
  const full = deep ? 65535 : 255;
  const count = Math.min(rows, height - top);
  const { grain, seed } = recipe;
  const band = { grain, seed, strength: job.grain, density, width, top, rows: count };
  const addGrain = grainBand(band);
  const rgb = [0, 0, 0];
  for (let row = 0; row < count; row += 1) {
    const y = top + row;
    for (let x = 0; x < width; x += 1) {
      paint(x, y, rgb);
      addGrain(rgb, x, row);
      const i = ((y - from) * width + x) * channels;
      for (let c = 0; c < 3; c += 1) {
        // Rounding to 256 steps is what causes bands. Scattering the rounding by
        // less than one step hides them, even with grain turned off.
        const scatter = deep ? 0 : hash(x, y, 101 + c) - hash(x, y, 201 + c);
        out[i + c] = Math.min(full, Math.max(0, Math.round(rgb[c] * full + scatter)));
      }
      if (channels === 4) out[i + 3] = full;
    }
  }
}
