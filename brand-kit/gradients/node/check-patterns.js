// Two proofs for the patterns: with the website's own colours they redraw the
// website's pictures, and with any recipe the top stays dark enough for white.
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { PATTERNS } from '../engine/patterns/index.js';
import { WEBSITE_INKS } from '../engine/website-colours.js';
import { colourDifference } from '../engine/colour.js';
import { ENOUGH, wordContrast } from '../engine/readable.js';
import { longestFlatRun } from './flat-run.js';
import { render } from './render.js';

const SITE = fileURLToPath(new URL('../reference/website/', import.meta.url));
const FILES = { 'hero.webp': 'hero', 'hero-tall.webp': 'hero', 'card.webp': 'card' };

/** Shrink to a small grid so file compression and scattering do not count. */
const small = (image, width, height) =>
  image.removeAlpha().resize(width, height, { kernel: 'cubic' }).raw().toBuffer();
const triple = (data, i) => [data[i * 3] / 255, data[i * 3 + 1] / 255, data[i * 3 + 2] / 255];

async function redraw(product, file) {
  const path = `${SITE}${product}/${file}`;
  const { width, height } = await sharp(path).metadata();
  const ink = WEBSITE_INKS[product];
  const options = { width, height, grain: 0, pattern: ink.pattern, style: FILES[file], ink };
  const drawn = await render({ grain: { amount: 0, size: 1 }, seed: 1 }, options);
  const size = [Math.round(width / 8), Math.round(height / 8)];
  // Saved the way the website's files were, or its compression counts as a gap.
  const saved = sharp(drawn, { raw: { width, height, channels: 3 } }).webp({ quality: 84 });
  const [then, now] = await Promise.all([
    small(sharp(path), ...size),
    small(sharp(await saved.toBuffer()), ...size),
  ]);
  const count = size[0] * size[1];
  let sum = 0;
  for (let i = 0; i < count; i += 1) sum += colourDifference(triple(then, i), triple(now, i));
  return sum / count;
}

async function redrawsWebsite() {
  const results = [];
  for (const product of Object.keys(WEBSITE_INKS)) {
    const files = product.startsWith('ai') || /engine|ads/.test(product) ? 3 : 1;
    for (const file of Object.keys(FILES).slice(-files)) {
      const gap = await redraw(product, file);
      const text = `redraws ${product}/${file} (${gap.toFixed(2)} apart)`;
      results.push({ text, pass: gap < 0.6 });
    }
  }
  return results;
}

/** White words need 3 to 1 on the darkest part of every pattern. */
export async function darkTops(recipe) {
  const all = Object.keys(PATTERNS).map((pattern) => wordContrast(recipe, { pattern }));
  const { pattern, shape, contrast } = all.sort((a, b) => a.contrast - b.contrast)[0];
  const text = `white words readable on every pattern (least ${contrast.toFixed(1)} to 1, ${pattern} ${shape})`;
  return { text, pass: contrast >= ENOUGH };
}

/** Checks that need doing once, not once a recipe. */
export async function checkPatterns(recipe) {
  const results = await redrawsWebsite();
  for (const pattern of Object.keys(PATTERNS)) {
    const longest = await longestFlatRun(recipe, { pattern, style: 'hero' });
    results.push({ text: `no bands in ${pattern} at 4K (${longest} px)`, pass: longest < 80 });
  }
  return results;
}
