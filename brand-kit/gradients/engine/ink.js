// Turns a raw gradient into the colours a pattern needs: six real colours from
// the picture, dark to light, plus a pale light for thin edges.
//
// Each pattern says how it wants them through its `tones`:
//   darkest     the lightest its dark end may be, from 0 black to 1 white
//   places      where the first five sit between its darkest and its lightest
//   underWords  how far along that list the area behind white words reaches
import { colourAt } from './blend.js';
import { contrastWithWhite, hexToSrgb, oklabToSrgb, srgbToOklab } from './colour.js';
import { clamp } from './maths.js';
import { PATTERNS } from './patterns/index.js';
import { prepare } from './recipe.js';

const SIDE = 44;
const strengthOf = ([, a, b]) => Math.hypot(a, b);

function pictureColours(recipe) {
  const plan = prepare(recipe);
  return Array.from({ length: SIDE * SIDE }, (_, i) => {
    const x = ((i % SIDE) + 0.5) / SIDE;
    const y = (Math.floor(i / SIDE) + 0.5) / SIDE;
    return srgbToOklab(colourAt(plan, x, y, [0, 0, 0]).map((v) => clamp(v)));
  }).sort((one, two) => one[0] - two[0]);
}

const canShow = (rgb) => rgb.every((v) => v >= -0.0005 && v <= 1.0005);

/** Same hue at another lightness, as strong as a screen can show. */
function relight([L, a, b], target) {
  const strength = Math.hypot(a, b);
  let wanted = strength;
  // Pale colours need more strength to still look like themselves when dark,
  // and a highlight needs much less.
  if (target < L) wanted = Math.max(strength, Math.min(0.17, strength * (1 + 2.2 * (L - target))));
  else if (target > 0.9) wanted = (strength * (1 - target)) / Math.max(0.05, 1 - L);
  let scale = strength > 1e-6 ? wanted / strength : 0;
  while (scale > 0.02 && !canShow(oklabToSrgb(target, a * scale, b * scale, [0, 0, 0]))) {
    scale *= 0.97;
  }
  return [target, a * scale, b * scale];
}

const apart = (one, two) => Math.hypot(one[1] - two[1], one[2] - two[2]);

/**
 * The commonest vivid colour between two lightnesses. Always one that is in the
 * picture, and a pure one over a melt of two. `unlike` favours a second hue.
 */
function pick(all, [low, high], pure, unlike) {
  const middle = (low + high) / 2;
  const inside = all.filter(([L]) => L >= low && L <= high);
  const nearest = [...all].sort((p, q) => Math.abs(p[0] - middle) - Math.abs(q[0] - middle));
  const pool = inside.length > all.length * 0.04 ? inside : nearest.slice(0, all.length * 0.08);
  let best = { score: -1 };
  for (const lab of pool) {
    let score = 0.04 + strengthOf(lab);
    let common = 0;
    for (const other of pool) common += Math.exp(-(apart(lab, other) ** 2) / 0.0018);
    score *= common;
    const melt = Math.min(...pure.map((colour) => apart(lab, colour)));
    score *= 0.25 + Math.exp(-(melt ** 2) / 0.0018);
    if (unlike) score *= 0.15 + clamp((apart(lab, unlike) - 0.06) / 0.12);
    if (score > best.score) best = { score, lab };
  }
  return best.lab;
}

/** Deepen the two colours behind white words until white stands out 3 to 1. */
function keepTopDark(colours, underWords) {
  const i = Math.floor(underWords);
  const lightestOnTop = () => {
    const mixed = colours[i].map((v, c) => v + (colours[i + 1][c] - v) * (underWords - i));
    return contrastWithWhite(oklabToSrgb(...mixed, [0, 0, 0]).map((v) => clamp(v)));
  };
  // A little to spare, for the light some patterns add on top.
  while (lightestOnTop() < 3.25) {
    colours[i] = relight(colours[i], colours[i][0] - 0.008);
    colours[i + 1] = relight(colours[i + 1], colours[i + 1][0] - 0.004);
  }
}

export function inkFrom(recipe, pattern) {
  const { darkest, places, underWords } = PATTERNS[pattern].tones;
  const all = pictureColours(recipe);
  const pure = Object.values(recipe.colours).map((hex) => srgbToOklab(hexToSrgb(hex)));
  const dark = clamp(all[Math.floor(all.length * 0.04)][0], 0.14, darkest);
  const light = clamp(all[Math.floor(all.length * 0.97)][0], 0.78, 0.92);
  const targets = places.map((place) => dark + (light - dark) * place);
  const colours = targets.map((L) => relight(pick(all, [L - 0.06, L + 0.06], pure), L));
  // Two hues are often equally light, like aqua and yellow. Keep the second one.
  const second = pick(all, [targets[3] - 0.08, light + 0.04], pure, colours[4]);
  if (apart(second, colours[4]) > 0.1) {
    colours[3] = relight(second, clamp(second[0], targets[3] - 0.04, light - 0.05));
  }
  keepTopDark(colours, underWords);
  const pale = relight(colours[4], clamp(light + 0.08, 0.93, 0.97));
  return {
    colours: [...colours, pale],
    wash: relight(colours[0], 0.43),
    rim: oklabToSrgb(...pale, [0, 0, 0]).map((v) => clamp(v)),
  };
}
