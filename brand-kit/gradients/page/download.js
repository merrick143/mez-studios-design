// Makes the finished files, here in the browser.
import { formatRecipe } from '../engine/recipe.js';
import { tidy } from '../engine/edit.js';
import { optionsFor, WEBSITE_FILES, WEBSITE_QUALITY } from '../engine/website-files.js';
import { pixelsOf } from './drawing.js';
import { slugOf } from './names.js';
import { zipBlob } from './zip.js';

async function encode(image, type, quality) {
  const canvas = new OffscreenCanvas(image.width, image.height);
  canvas.getContext('2d').putImageData(image, 0, 0);
  const blob = await canvas.convertToBlob({ type, quality });
  if (blob.type !== type)
    throw new Error('This browser cannot save WebP. Open the page in Chrome.');
  return blob;
}

function give(blob, name) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}

/** The recipe as it is saved: colours named for what they are, name made safe. */
export const recipeText = (recipe) =>
  formatRecipe(tidy({ ...recipe, name: recipe.replaces ? recipe.name : slugOf(recipe.name) }));

const bytes = async (blob) => new Uint8Array(await blob.arrayBuffer());

/** One zip: the website's four files, the way it names them, and the recipe. */
export async function websiteFiles({ recipe, pattern, colours, onProgress }) {
  const total = WEBSITE_FILES.reduce((sum, { width, height }) => sum + width * height, 0);
  let before = 0;
  const files = {};
  for (const each of WEBSITE_FILES) {
    const size = each.width * each.height;
    const start = before;
    const onBand = (share) => onProgress((start + size * share) / total);
    const image = await pixelsOf(recipe, optionsFor(each, { pattern, colours }), {
      rank: 1,
      onBand,
    });
    files[each.file] = await bytes(await encode(image, 'image/webp', WEBSITE_QUALITY / 100));
    before += size;
  }
  files['recipe.json'] = new TextEncoder().encode(recipeText(recipe));
  const name = `${slugOf(recipe.name)}-${pattern}.zip`;
  give(zipBlob(files), name);
  return Object.entries(files).map(([file, data]) => ({ file, size: data.length }));
}

export async function onePicture({ recipe, shape, pattern, colours, width, height, onProgress }) {
  const drawing = shape === 'raw' ? {} : { pattern, colours, style: shape };
  const options = { width, height, ...drawing };
  const image = await pixelsOf(recipe, options, { rank: 1, onBand: onProgress });
  const label = shape === 'raw' ? '' : `-${pattern}-${shape}`;
  const name = `${slugOf(recipe.name)}${label}-${width}x${height}.png`;
  give(await encode(image, 'image/png'), name);
}
