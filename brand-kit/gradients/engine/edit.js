// Changes to a recipe. Each one returns a new recipe and leaves the old alone,
// so going back is only a matter of keeping the last one.
import { hexToSrgb, srgbToOklab } from './colour.js';
import { nameColours } from './colour-names.js';
import { hash } from './maths.js';

const clamp = (v, low, high) => Math.min(high, Math.max(low, v));
const round = (v) => Number(v.toFixed(1));
const labOf = (hex) => srgbToOklab(hexToSrgb(hex));
const apart = (a, b) => Math.hypot(...labOf(a).map((v, i) => v - labOf(b)[i]));

export const setColour = (recipe, key, hex) => ({
  ...recipe,
  colours: { ...recipe.colours, [key]: hex.toUpperCase() },
});

/** New colours for old, dark for dark and light for light. Shapes stay put. */
export function setAllColours(recipe, hexes) {
  const dark = (a, b) => labOf(a)[0] - labOf(b)[0];
  const keys = Object.keys(recipe.colours);
  const from = [...keys].sort((a, b) => dark(recipe.colours[a], recipe.colours[b]));
  const to = [...hexes].sort(dark);
  const last = Math.max(1, from.length - 1);
  const next = Object.fromEntries(
    from.map((key, i) => [key, to[Math.round((i * (to.length - 1)) / last)]]),
  );
  return { ...recipe, colours: Object.fromEntries(keys.map((key) => [key, next[key]])) };
}

const shape = (recipe, index, change) => ({
  ...recipe,
  blobs: recipe.blobs.map((blob, i) => (i === index ? { ...blob, ...change(blob) } : blob)),
});

export const moveShape = (recipe, index, x, y) =>
  shape(recipe, index, () => ({ at: [round(clamp(x, -40, 140)), round(clamp(y, -40, 140))] }));

/** `size` is the average of width and height, `stretch` is width over height. */
export const sizeOf = ({ size: [w, h] }) => ({ size: Math.sqrt(w * h), stretch: w / h });
export function resizeShape(recipe, index, change) {
  return shape(recipe, index, (blob) => {
    const { size, stretch } = { ...sizeOf(blob), ...change };
    const wide = Math.sqrt(stretch);
    return { size: [size * wide, size / wide].map((v) => round(clamp(v, 2, 500))) };
  });
}
export const changeShape = (recipe, index, change) => shape(recipe, index, () => change);

export function addShape(recipe, colour) {
  const n = recipe.blobs.length;
  const at = [1, 2].map((i) => round(20 + 60 * hash(n, i, recipe.seed)));
  return { ...recipe, blobs: [...recipe.blobs, { colour, at, size: [45, 45], turn: 0, soft: 70 }] };
}

export const removeShape = (recipe, index) =>
  recipe.blobs.length < 2
    ? recipe
    : { ...recipe, blobs: recipe.blobs.filter((_, i) => i !== index) };

export function toFront(recipe, index) {
  const blobs = recipe.blobs.filter((_, i) => i !== index);
  return { ...recipe, blobs: [...blobs, recipe.blobs[index]] };
}

/** A new colour arrives with a shape of its own, or it would not show. */
export function addColour(recipe, hex) {
  let n = Object.keys(recipe.colours).length + 1;
  while (recipe.colours[`colour-${n}`]) n += 1;
  const key = `colour-${n}`;
  return { recipe: addShape(setColour(recipe, key, hex), key), key };
}

/** Whatever used the colour takes the closest one left. */
export function removeColour(recipe, key) {
  const { [key]: gone, ...colours } = recipe.colours;
  const left = Object.keys(colours);
  if (left.length < 2) return recipe;
  const nearest = left.sort((a, b) => apart(colours[a], gone) - apart(colours[b], gone))[0];
  const swap = (name) => (name === key ? nearest : name);
  return {
    ...recipe,
    colours,
    background: swap(recipe.background),
    blobs: recipe.blobs.map((blob) => ({ ...blob, colour: swap(blob.colour) })),
  };
}

export const softness = ({ blobs }) =>
  blobs.reduce((sum, { soft }) => sum + soft, 0) / blobs.length;
export function setSoftness(recipe, value) {
  const scale = value / softness(recipe);
  const blobs = recipe.blobs.map((b) => ({
    ...b,
    soft: Math.round(clamp(b.soft * scale, 5, 100)),
  }));
  return { ...recipe, blobs };
}

/** Names that say what each colour is now, ready to save. */
export function tidy(recipe) {
  const keys = Object.keys(recipe.colours);
  const names = nameColours(keys.map((key) => labOf(recipe.colours[key])));
  const swap = Object.fromEntries(keys.map((key, i) => [key, names[i]]));
  return {
    ...recipe,
    colours: Object.fromEntries(keys.map((key) => [swap[key], recipe.colours[key]])),
    background: swap[recipe.background],
    blobs: recipe.blobs.map((blob) => ({ ...blob, colour: swap[blob.colour] })),
  };
}

/** Merge the closest pairs until there are at most `most` colours. */
export function fewerColours(hexes, most) {
  const left = [...hexes];
  while (left.length > most) {
    let best = { gap: Infinity };
    for (let i = 0; i < left.length; i += 1) {
      for (let j = i + 1; j < left.length; j += 1) {
        const gap = apart(left[i], left[j]);
        if (gap < best.gap) best = { gap, j };
      }
    }
    left.splice(best.j, 1);
  }
  return left;
}
