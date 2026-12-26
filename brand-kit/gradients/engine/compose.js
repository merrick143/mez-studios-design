// Starts a new gradient from a few colours. It borrows the way a library gradient
// is laid out, turns or mirrors it, and pours the new colours in from dark to
// light. So a new one melts as well as the 33 do, and still looks like its own.
import { hexToSrgb, oklabToSrgb, srgbToHex, srgbToOklab } from './colour.js';
import { nameColours } from './colour-names.js';
import { hash } from './maths.js';

export const FEWEST = 2;
export const MOST = 8;
const byLightness = (a, b) => a.lab[0] - b.lab[0];
const read = (hex) => ({ hex: hex.toUpperCase(), lab: srgbToOklab(hexToSrgb(hex)) });

/** One of the eight ways a square can be turned or mirrored. */
function turned({ at: [x, y], size, turn }, way) {
  const flip = way >= 4;
  let place = [flip ? 100 - x : x, y];
  let angle = flip ? -turn : turn;
  for (let i = 0; i < way % 4; i += 1) {
    place = [100 - place[1], place[0]];
    angle += 90;
  }
  const small = ((((angle + 90) % 180) + 180) % 180) - 90;
  return { at: place.map((v) => Number(v.toFixed(1))), size, turn: small };
}

/** Swap `from` colours for `to` colours, keeping dark dark and light light. */
function matchUp(from, to, upsideDown) {
  const dark = Object.entries(from).map(([key, hex]) => ({ key, ...read(hex) }));
  dark.sort(byLightness);
  const last = Math.max(1, dark.length - 1);
  return Object.fromEntries(
    dark.map(({ key }, i) => {
      const place = Math.round(((upsideDown ? last - i : i) * (to.length - 1)) / last);
      return [key, to[place].name];
    }),
  );
}

/**
 * A recipe from two to eight colours. `layouts` is the library, and the same
 * colours, seed and library always give the same recipe.
 */
export function compose({ name, colours, seed, layouts }) {
  if (colours.length < FEWEST || colours.length > MOST) {
    throw new Error(`Use ${FEWEST} to ${MOST} colours`);
  }
  const pick = (n) => hash(n, 7, seed);
  // A layout with fewer places than there are colours would lose some.
  const roomy = layouts.filter((layout) => Object.keys(layout.colours).length >= colours.length);
  const layout = roomy[Math.floor(pick(1) * roomy.length)];
  const way = Math.floor(pick(2) * 8);
  const wanted = colours.map(read);
  const names = nameColours(wanted.map(({ lab }) => lab));
  wanted.forEach((colour, i) => (colour.name = names[i]));
  const swap = matchUp(layout.colours, [...wanted].sort(byLightness), pick(3) < 0.3);
  return {
    name,
    colours: Object.fromEntries(wanted.map((colour) => [colour.name, colour.hex])),
    background: swap[layout.background],
    blobs: layout.blobs.map((blob) => ({
      colour: swap[blob.colour],
      ...turned(blob, way),
      soft: blob.soft,
    })),
    flow: 0,
    clean: 30,
    grain: { amount: 35, size: 1 },
    seed,
  };
}

/** The strongest a hue can be at a lightness and still show on a screen. */
function strongest(L, hue) {
  let strength = 0.34;
  const shows = () => {
    const rgb = oklabToSrgb(L, strength * Math.cos(hue), strength * Math.sin(hue), [0, 0, 0]);
    return rgb.every((v) => v >= 0 && v <= 1);
  };
  while (strength > 0.01 && !shows()) strength -= 0.005;
  return strength;
}

/** The lightness where a hue is at its most vivid: low for blue, high for yellow. */
function vividAt(hue) {
  let best = { strength: 0 };
  for (let L = 0.3; L < 0.95; L += 0.02) {
    const strength = strongest(L, hue);
    if (strength > best.strength) best = { L, strength };
  }
  return best.L;
}

/** Fresh colours from the whole range, dark to light. Never a muddy brown. */
export function randomColours(count, seed) {
  const roll = (n) => hash(n, 11, seed);
  const start = roll(1) * Math.PI * 2;
  // Neighbouring hues melt cleanly. Now and then one jumps across the wheel.
  const step = (0.3 + 0.6 * roll(2)) * (roll(3) < 0.5 ? -1 : 1);
  const jump = roll(4) < 0.45 ? Math.floor(roll(5) * count) : -1;
  const hues = Array.from({ length: count }, (_, i) => {
    const hue = start + step * i + (i === jump ? 2.4 : 0);
    return { hue, vivid: vividAt(hue) };
  }).sort((a, b) => a.vivid - b.vivid);
  return hues.map(({ hue, vivid }, i) => {
    const share = count > 1 ? i / (count - 1) : 0;
    const ladder = 0.28 + 0.6 * share;
    // Hues near yellow only look like themselves when light, so they pull harder.
    const pull = vivid > 0.75 && ladder < vivid ? 0.75 : 0.4;
    const L = ladder + (vivid - ladder) * pull + (roll(10 + i) - 0.5) * 0.05;
    const strength = strongest(L, hue) * (0.78 + 0.18 * roll(20 + i));
    const rgb = oklabToSrgb(L, strength * Math.cos(hue), strength * Math.sin(hue), [0, 0, 0]);
    return srgbToHex(rgb);
  });
}
