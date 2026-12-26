// Starts a gradient from a picture, or opens a recipe that was downloaded.
import { packedGrid } from '../engine/picture.js';
import { checkRecipe } from '../engine/recipe.js';
import { toRecipeParts } from '../engine/trace.js';
import { ask } from './drawing.js';

const SIDE = 480;
/** Four opening guesses, one a worker. The closest wins. */
const GUESSES = [0.24, 0.14, 0.32, 0.42];

async function pixels(file) {
  const picture = await createImageBitmap(file).catch(() => {
    throw new Error('That file is not a picture or a recipe');
  });
  const canvas = new OffscreenCanvas(SIDE, SIDE);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.imageSmoothingQuality = 'high';
  context.drawImage(picture, 0, 0, SIDE, SIDE);
  return context.getImageData(0, 0, SIDE, SIDE);
}

async function fromPicture(file, name) {
  const image = await pixels(file);
  const [quick, coarse, fine] = [12, 20, 40].map((cells) => packedGrid(image, cells));
  if (quick.length < 40) throw new Error('That picture is mostly see-through');
  const tries = await Promise.all(
    GUESSES.map((firstRadius) => {
      const job = { quick, coarse, fine, blobs: 9, palette: 8, firstRadius, pace: 0.03 };
      return ask('trace', { job }, { rank: 0 });
    }),
  );
  const [best] = tries.sort((a, b) => a.error - b.error);
  const look = { flow: 0, clean: 30, grain: { amount: 35, size: 1 }, seed: 1 };
  return checkRecipe({ name, ...toRecipeParts(best.model), ...look });
}

function readRecipe(text, name) {
  let recipe;
  try {
    recipe = JSON.parse(text);
  } catch {
    throw new Error('That recipe could not be read');
  }
  return checkRecipe(recipe, name);
}

export async function fromFile(file) {
  const name = file.name.replace(/\.[^.]+$/, '').slice(0, 60) || 'New gradient';
  if (!/json$/.test(file.type) && !file.name.endsWith('.json')) return fromPicture(file, name);
  // A recipe that says it replaces an original would pass for part of the library.
  const { replaces, ...recipe } = readRecipe(await file.text(), file.name);
  return replaces ? { ...recipe, name: `${replaces} copy` } : recipe;
}
