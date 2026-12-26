// Proves the system does what it promises. Each test returns a sentence and
// whether it passed.
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { colourDifference } from '../engine/colour.js';
import { compose, FEWEST, MOST, randomColours } from '../engine/compose.js';
import { checkRecipe } from '../engine/recipe.js';
import { checkPatterns, darkTops } from './check-patterns.js';
import { compare } from './compare.js';
import { longestFlatRun } from './flat-run.js';
import { listIsCurrent, readLibrary } from './library.js';
import { render } from './render.js';

const triple = (data, i) => [data[i * 3], data[i * 3 + 1], data[i * 3 + 2]].map((v) => v / 255);

async function sameEveryTime(recipe) {
  const size = { width: 700, height: 420 };
  const one = await render(recipe, { ...size, workers: 1 });
  const many = await render(recipe, { ...size, workers: 4 });
  return { text: 'same recipe gives the same pixels', pass: Buffer.compare(one, many) === 0 };
}

async function sameAtAnySize(recipe) {
  const small = await render(recipe, { width: 100, height: 100, grain: 0 });
  const large = await render(recipe, { width: 3000, height: 3000, grain: 0 });
  const shrunk = await sharp(large, { raw: { width: 3000, height: 3000, channels: 3 } })
    .resize(100, 100, { kernel: 'cubic' })
    .raw()
    .toBuffer();
  let sum = 0;
  for (let i = 0; i < 10000; i += 1) sum += colourDifference(triple(small, i), triple(shrunk, i));
  const average = sum / 10000;
  return { text: `small and large agree (${average.toFixed(2)} apart)`, pass: average < 0.6 };
}

async function noBands(recipe) {
  const longest = await longestFlatRun(recipe);
  return { text: `no bands at 4K (longest flat run ${longest} px)`, pass: longest < 80 };
}

async function matchesOriginal(recipe) {
  const { average } = await compare(recipe);
  return { text: `matches ${recipe.replaces} (${average.toFixed(2)} apart)`, pass: average < 2 };
}

export async function check(recipe) {
  const tests = [sameEveryTime, sameAtAnySize, noBands, darkTops];
  if (recipe.replaces) tests.push(matchesOriginal);
  const results = [];
  for (const test of tests) results.push(await test(recipe));
  return results;
}

/** The page finds products by gradient id, so every product needs its recipe. */
async function everyProductHasOne(library) {
  const path = new URL('../../registry/products.json', import.meta.url);
  const { products } = JSON.parse(await readFile(path, 'utf8'));
  const ids = new Set(library.map((recipe) => recipe.replaces));
  const missing = products.filter(({ gradientId }) => !ids.has(gradientId));
  const names = missing.map(({ publicName }) => publicName).join(', ');
  return { text: `every product has its gradient ${names}`.trim(), pass: missing.length === 0 };
}

/** Random starts must be sound recipes with white words readable on them. */
async function newOnesWork(layouts) {
  const results = [];
  for (let count = FEWEST; count <= MOST; count += 1) {
    const seed = count * 101;
    const colours = randomColours(count, seed);
    const recipe = checkRecipe(compose({ name: 'new', colours, seed, layouts }), 'new');
    const again = compose({ name: 'new', colours, seed, layouts });
    const used = new Set([recipe.background, ...recipe.blobs.map(({ colour }) => colour)]);
    const { pass } = await darkTops(recipe);
    const same = JSON.stringify(recipe) === JSON.stringify(again);
    results.push(pass && same && used.size === count);
  }
  const good = results.filter(Boolean).length;
  const text = `new gradients from ${FEWEST} to ${MOST} colours work (${good} of ${results.length})`;
  return { text, pass: good === results.length };
}

/** Checks that need doing once, not once a recipe. */
export async function checkEverything() {
  const library = await readLibrary();
  const originals = library.filter((recipe) => recipe.replaces);
  const aiOs = library.find(({ name }) => name === 'ai-os');
  return [
    { text: 'the list matches the recipe folder', pass: await listIsCurrent() },
    { text: `all 33 originals have a recipe (${originals.length})`, pass: originals.length === 33 },
    await everyProductHasOne(library),
    await newOnesWork(originals),
    ...(await checkPatterns(aiOs)),
  ];
}
