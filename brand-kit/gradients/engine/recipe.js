// Checks and writes recipes. A recipe is a small JSON file a person can edit by
// hand. Positions and sizes are percentages of the picture, so a recipe
// has no fixed resolution.
import { hexToSrgb, srgbToOklab } from './colour.js';
import { hash } from './maths.js';

const HEX = /^#[0-9a-f]{6}$/i;
/** Softness 100 means the blob starts to melt at its very centre. */
export const FULL_SOFTNESS = 0.6;

const PLACE = [-100, 200];
const SIZE = [2, 500];

function number(value, [low, high], where) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < low || value > high) {
    throw new Error(`${where} must be a number from ${low} to ${high}`);
  }
  return value;
}

export function checkRecipe(recipe, file = 'recipe') {
  const { name, colours, background, blobs, flow, clean, grain, seed } = recipe;
  if (!name) throw new Error(`${file}: needs a name`);
  for (const [key, hex] of Object.entries(colours ?? {})) {
    if (!HEX.test(hex)) throw new Error(`${file}: colour "${key}" must look like #1A2B3C`);
  }
  if (!colours) throw new Error(`${file}: needs some colours`);
  const known = (key, where) => {
    if (!colours[key]) throw new Error(`${file}: ${where} uses "${key}", which is not in colours`);
  };
  known(background, 'background');
  if (!Array.isArray(blobs) || blobs.length === 0) throw new Error(`${file}: needs some blobs`);
  blobs.forEach((blob, i) => {
    const where = `${file}: blob ${i + 1}`;
    known(blob.colour, `blob ${i + 1}`);
    for (const [key, limits] of [
      ['at', PLACE],
      ['size', SIZE],
    ]) {
      if (blob[key]?.length !== 2) throw new Error(`${where} ${key} needs two numbers`);
      blob[key].forEach((v) => number(v, limits, `${where} ${key}`));
    }
    number(blob.turn, [-180, 180], `${where} turn`);
    number(blob.soft, [5, 100], `${where} soft`);
  });
  number(flow, [0, 100], `${file}: flow`);
  number(clean, [0, 100], `${file}: clean`);
  number(grain?.amount, [0, 100], `${file}: grain amount`);
  number(grain?.size, [0.5, 4], `${file}: grain size`);
  if (!Number.isInteger(seed)) throw new Error(`${file}: seed must be a whole number`);
  return recipe;
}

/** Turn a recipe into plain numbers the drawing loop can use quickly. */
export function prepare(recipe) {
  const labs = Object.fromEntries(
    Object.entries(recipe.colours).map(([key, hex]) => [key, srgbToOklab(hexToSrgb(hex))]),
  );
  return {
    background: labs[recipe.background],
    blobs: recipe.blobs.map((blob) => ({
      x: blob.at[0] / 100,
      y: blob.at[1] / 100,
      rx: blob.size[0] / 200,
      ry: blob.size[1] / 200,
      cos: Math.cos((blob.turn * Math.PI) / 180),
      sin: Math.sin((blob.turn * Math.PI) / 180),
      soft: (blob.soft / 100) * FULL_SOFTNESS,
      lab: labs[blob.colour],
    })),
    flow: (recipe.flow / 100) * 0.16,
    phase: Array.from({ length: 6 }, (_, i) => hash(i, 0, recipe.seed) * Math.PI * 2),
    clean: recipe.clean / 100,
  };
}

/** One line per blob, so a recipe reads like a list: bottom blob first, top last. */
export function formatRecipe(recipe) {
  const line = (value) =>
    JSON.stringify(value)
      .replaceAll('":', '": ')
      .replaceAll(/,(?=["\d-])/g, ', ')
      .replace('{', '{ ')
      .replace(/}$/, ' }');
  const body = Object.entries(recipe).map(([key, value]) => {
    if (key === 'blobs')
      return `  "blobs": [\n${value.map((b) => `    ${line(b)}`).join(',\n')}\n  ]`;
    if (key === 'colours') {
      const rows = Object.entries(value).map(([k, hex]) => `    "${k}": "${hex}"`);
      return `  "colours": {\n${rows.join(',\n')}\n  }`;
    }
    return `  "${key}": ${typeof value === 'object' ? line(value) : JSON.stringify(value)}`;
  });
  return `{\n${body.join(',\n')}\n}\n`;
}
