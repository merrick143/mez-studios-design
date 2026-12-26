// How close a recipe is to the original picture it was made from, in numbers.
import { fileURLToPath } from 'node:url';
import { colourAt } from '../engine/blend.js';
import { colourDifference } from '../engine/colour.js';
import { gridOf } from '../engine/picture.js';
import { readPicture } from './read-picture.js';
import { prepare } from '../engine/recipe.js';

const ORIGINALS = new URL('../../gradient-library/source-masters/', import.meta.url);
export const originalPath = (id) => fileURLToPath(new URL(`${id}.png`, ORIGINALS));

/** Differences at an 80 by 80 grid. Averaging each cell removes the old noise. */
export async function compare(recipe) {
  const points = gridOf(await readPicture(originalPath(recipe.replaces)), 80);
  const plan = prepare(recipe);
  const sorted = points
    .map(({ x, y, rgb }) => {
      const now = colourAt(plan, x, y, [0, 0, 0]).map((v) => Math.min(1, Math.max(0, v)));
      return colourDifference(rgb, now);
    })
    .sort((a, b) => a - b);
  return {
    average: sorted.reduce((sum, v) => sum + v, 0) / sorted.length,
    most: sorted[Math.floor(sorted.length * 0.95)],
    worst: sorted.at(-1),
  };
}
