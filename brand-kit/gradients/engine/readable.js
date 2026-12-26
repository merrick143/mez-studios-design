// White words sit on the top of every card and hero, so that part has to stay
// dark enough to read them: at least 3 to 1.
import { contrastWithWhite } from './colour.js';
import { painterFor, planJob } from './draw.js';

export const ENOUGH = 3;

/** How far down the words reach on each shape, at a size that is quick to draw. */
const TOPS = [
  { shape: 'wide', width: 160, height: 100, style: 'hero', share: 0.4 },
  { shape: 'tall', width: 68, height: 131, style: 'hero', share: 0.6 },
  { shape: 'card', width: 88, height: 110, style: 'card', share: 0.14 },
];

/** Lowest contrast of white words on a pattern, on whichever shape is worst. */
export function wordContrast(recipe, { pattern, colours }) {
  let least = { contrast: Infinity };
  for (const { shape, width, height, style, share } of TOPS) {
    const job = planJob(recipe, { width, height, style, pattern, colours });
    const paint = painterFor(recipe, job);
    const rgb = [0, 0, 0];
    for (let y = 0; y < Math.floor(height * share); y += 1) {
      for (let x = 0; x < width; x += 1) {
        paint(x, y, rgb);
        const contrast = contrastWithWhite(rgb.map((v) => Math.min(1, Math.max(0, v))));
        if (contrast < least.contrast) least = { pattern, shape, contrast };
      }
    }
  }
  return least;
}
