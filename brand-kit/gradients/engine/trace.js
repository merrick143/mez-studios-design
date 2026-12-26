// Works out a recipe from an existing picture. It adds one blob at a time where
// the match is worst, then nudges every blob until the two pictures agree.
import { srgbToHex, srgbToOklab, oklabToSrgb } from './colour.js';
import { nameColours } from './colour-names.js';
import { erf } from './maths.js';
import { FULL_SOFTNESS } from './recipe.js';

const SHAPE = 6; // x, y, half width, half height, turn, softness
const SOFT = [0.05 * FULL_SOFTNESS, FULL_SOFTNESS];
const sigmoid = (v) => 1 / (1 + Math.exp(-v));
const softFrom = (v) => SOFT[0] + (SOFT[1] - SOFT[0]) * sigmoid(v);

/** Total mismatch and, in `slope`, which way every number should move. */
function measure(points, model, slope) {
  const { shapes, colours, paint, count } = model;
  slope.shapes.fill(0);
  slope.colours.fill(0);
  const covers = new Float64Array(count);
  const before = new Float64Array(count * 3);
  let total = 0;
  const parts = Array.from({ length: count }, (_, i) => {
    const o = i * SHAPE;
    return {
      x: shapes[o],
      y: shapes[o + 1],
      rx: Math.exp(shapes[o + 2]),
      ry: Math.exp(shapes[o + 3]),
      cos: Math.cos(shapes[o + 4]),
      sin: Math.sin(shapes[o + 4]),
      soft: softFrom(shapes[o + 5]),
      k: sigmoid(shapes[o + 5]),
    };
  });
  const { data, length } = points;
  for (let p = 0; p < length; p += 1) {
    const q = p * 5;
    const base = paint[0] * 3;
    let L = colours[base];
    let A = colours[base + 1];
    let B = colours[base + 2];
    for (let i = 0; i < count; i += 1) {
      const s = parts[i];
      const dx = data[q] - s.x;
      const dy = data[q + 1] - s.y;
      const px = (dx * s.cos + dy * s.sin) / s.rx;
      const py = (dy * s.cos - dx * s.sin) / s.ry;
      const cover = 0.5 + 0.5 * erf((1 - px * px - py * py) / (2 * s.soft));
      covers[i] = cover;
      before[i * 3] = L;
      before[i * 3 + 1] = A;
      before[i * 3 + 2] = B;
      const c = paint[i + 1] * 3;
      L += (colours[c] - L) * cover;
      A += (colours[c + 1] - A) * cover;
      B += (colours[c + 2] - B) * cover;
    }
    let gL = L - data[q + 2];
    let gA = A - data[q + 3];
    let gB = B - data[q + 4];
    total += gL * gL + gA * gA + gB * gB;
    for (let i = count - 1; i >= 0; i -= 1) {
      const cover = covers[i];
      const c = paint[i + 1] * 3;
      slope.colours[c] += gL * cover;
      slope.colours[c + 1] += gA * cover;
      slope.colours[c + 2] += gB * cover;
      const push =
        gL * (colours[c] - before[i * 3]) +
        gA * (colours[c + 1] - before[i * 3 + 1]) +
        gB * (colours[c + 2] - before[i * 3 + 2]);
      const s = parts[i];
      const dx = data[q] - s.x;
      const dy = data[q + 1] - s.y;
      const px = (dx * s.cos + dy * s.sin) / s.rx;
      const py = (dy * s.cos - dx * s.sin) / s.ry;
      const z = (1 - px * px - py * py) / (2 * s.soft);
      const dz = push * Math.exp(-z * z) * 0.5641895835;
      const o = i * SHAPE;
      const gx = (-px / s.soft) * dz;
      const gy = (-py / s.soft) * dz;
      slope.shapes[o] += (-gx * s.cos) / s.rx + (gy * s.sin) / s.ry;
      slope.shapes[o + 1] += (-gx * s.sin) / s.rx - (gy * s.cos) / s.ry;
      slope.shapes[o + 2] -= gx * px;
      slope.shapes[o + 3] -= gy * py;
      slope.shapes[o + 4] += (gx * py * s.ry) / s.rx - (gy * px * s.rx) / s.ry;
      slope.shapes[o + 5] -= (dz * z * (SOFT[1] - SOFT[0]) * s.k * (1 - s.k)) / s.soft;
      gL *= 1 - cover;
      gA *= 1 - cover;
      gB *= 1 - cover;
    }
    const b0 = paint[0] * 3;
    slope.colours[b0] += gL;
    slope.colours[b0 + 1] += gA;
    slope.colours[b0 + 2] += gB;
  }
  const scale = 2 / length;
  slope.shapes.forEach((v, i) => (slope.shapes[i] = v * scale));
  slope.colours.forEach((v, i) => (slope.colours[i] = v * scale));
  return total / length;
}

/** Pull any colour a screen cannot show back to the nearest one it can. */
function keepShowable(colours) {
  for (let i = 0; i < colours.length; i += 3) {
    const rgb = oklabToSrgb(colours[i], colours[i + 1], colours[i + 2], [0, 0, 0]);
    const safe = rgb.map((v) => (v > 0 ? Math.min(1, v) : 0));
    if (safe.some((v, c) => v !== rgb[c])) colours.set(srgbToOklab(safe), i);
  }
}

/** Many small steps downhill (the Adam method), keeping blobs a sensible size. */
function settle(points, model, steps, rate) {
  const make = () => ({
    shapes: new Float64Array(model.shapes.length),
    colours: new Float64Array(model.colours.length),
  });
  const slope = make();
  const mean = make();
  const spread = make();
  let error = 0;
  for (let n = 1; n <= steps; n += 1) {
    error = measure(points, model, slope);
    const pace = rate * (0.5 + 0.5 * Math.cos((Math.PI * n) / steps)) + rate * 0.02;
    for (const key of ['shapes', 'colours']) {
      const step = key === 'colours' ? pace * 0.4 : pace;
      for (let i = 0; i < model[key].length; i += 1) {
        const g = slope[key][i];
        mean[key][i] = 0.9 * mean[key][i] + 0.1 * g;
        spread[key][i] = 0.999 * spread[key][i] + 0.001 * g * g;
        const m = mean[key][i] / (1 - 0.9 ** n);
        const v = spread[key][i] / (1 - 0.999 ** n);
        model[key][i] -= (step * m) / (Math.sqrt(v) + 1e-9);
      }
    }
    keepShowable(model.colours);
    for (let i = 0; i < model.count; i += 1) {
      const o = i * SHAPE;
      model.shapes[o] = Math.min(1.4, Math.max(-0.4, model.shapes[o]));
      model.shapes[o + 1] = Math.min(1.4, Math.max(-0.4, model.shapes[o + 1]));
      for (const k of [2, 3]) {
        model.shapes[o + k] = Math.min(
          Math.log(1.6),
          Math.max(Math.log(0.07), model.shapes[o + k]),
        );
      }
    }
  }
  return error;
}

function modelColour(model, x, y) {
  const lab = Array.from(model.colours.slice(model.paint[0] * 3, model.paint[0] * 3 + 3));
  for (let i = 0; i < model.count; i += 1) {
    const [bx, by, w, h, turn, soft] = model.shapes.slice(i * SHAPE, i * SHAPE + SHAPE);
    const px = ((x - bx) * Math.cos(turn) + (y - by) * Math.sin(turn)) / Math.exp(w);
    const py = ((y - by) * Math.cos(turn) - (x - bx) * Math.sin(turn)) / Math.exp(h);
    const cover = 0.5 + 0.5 * erf((1 - px * px - py * py) / (2 * softFrom(soft)));
    for (let c = 0; c < 3; c += 1) {
      lab[c] += (model.colours[model.paint[i + 1] * 3 + c] - lab[c]) * cover;
    }
  }
  return lab;
}

/** The spots where a new blob would help the most, judged over a soft window. */
function worstSpots(points, model, count) {
  const { data, length } = points;
  const miss = [];
  for (let p = 0; p < length; p += 1) {
    const at = data.subarray(p * 5, p * 5 + 5);
    const lab = modelColour(model, at[0], at[1]);
    miss.push([at[0], at[1], at[2] - lab[0], at[3] - lab[1], at[4] - lab[2]]);
  }
  const spots = miss.map(([x, y], p) => {
    const sum = [0, 0, 0];
    for (const [mx, my, a, b, c] of miss) {
      const w = Math.exp(-((mx - x) ** 2 + (my - y) ** 2) / 0.01);
      sum[0] += a * w;
      sum[1] += b * w;
      sum[2] += c * w;
    }
    return {
      x,
      y,
      score: Math.hypot(...sum),
      lab: Array.from(data.subarray(p * 5 + 2, p * 5 + 5)),
    };
  });
  spots.sort((a, b) => b.score - a.score);
  const chosen = [];
  for (const spot of spots) {
    if (chosen.every((c) => Math.hypot(c.x - spot.x, c.y - spot.y) > 0.18)) chosen.push(spot);
    if (chosen.length === count) break;
  }
  return chosen;
}

function addBlob(model, { x, y, lab }, layer, radius) {
  const shapes = Array.from(model.shapes);
  shapes.splice(layer * SHAPE, 0, x, y, Math.log(radius), Math.log(radius), 0.3, 0.5);
  const paint = [...model.paint];
  paint.splice(layer + 1, 0, model.colours.length / 3);
  return {
    shapes: Float64Array.from(shapes),
    colours: Float64Array.from([...model.colours, ...lab]),
    paint,
    count: model.count + 1,
  };
}

function dropBlob(model, index) {
  const shapes = Array.from(model.shapes);
  shapes.splice(index * SHAPE, SHAPE);
  const paint = model.paint.filter((_, i) => i !== index + 1);
  const used = [...new Set(paint)];
  return {
    shapes: Float64Array.from(shapes),
    colours: Float64Array.from(
      used.flatMap((c) => Array.from(model.colours.slice(c * 3, c * 3 + 3))),
    ),
    paint: paint.map((c) => used.indexOf(c)),
    count: model.count - 1,
  };
}

/** Try each option briefly and keep whichever ends up closest. */
function bestOf(options, points, steps, rate) {
  let best = { error: Infinity };
  for (const model of options) {
    const error = settle(points, model, steps, rate);
    if (error < best.error) best = { model, error };
  }
  return best;
}

/** Every way of merging two similar colours into one, closest pairs first. */
function mergedColours(model, count) {
  const labs = Array.from({ length: model.colours.length / 3 }, (_, i) =>
    Array.from(model.colours.slice(i * 3, i * 3 + 3)),
  );
  const pairs = labs.flatMap((a, i) =>
    labs.slice(i + 1).map((b, j) => ({
      i,
      j: i + 1 + j,
      gap: Math.hypot(...a.map((v, c) => v - b[c])),
    })),
  );
  pairs.sort((a, b) => a.gap - b.gap);
  return pairs.slice(0, count).map(({ i, j }) => ({
    ...model,
    shapes: model.shapes.slice(),
    colours: Float64Array.from(
      labs.flatMap((lab, k) => {
        if (k === j) return [];
        return k === i ? lab.map((v, c) => (v + labs[j][c]) / 2) : lab;
      }),
    ),
    paint: model.paint.map((p) => {
      if (p === j) return i;
      return p > j ? p - 1 : p;
    }),
  }));
}

/**
 * `quick`, `coarse` and `fine` are the same picture sampled at three densities,
 * each a flat list of [x, y, L, a, b]. `firstRadius` is the opening guess for a
 * new blob and `pace` how boldly blobs move: different guesses settle into
 * different layouts, so try a few.
 */
export function trace({ quick, coarse, fine, blobs, palette, firstRadius = 0.18, pace = 0.03 }) {
  const middle = [0, 0, 0];
  for (let p = 0; p < coarse.length; p += 1) {
    for (let c = 0; c < 3; c += 1) middle[c] += coarse.data[p * 5 + 2 + c] / coarse.length;
  }
  let model = {
    shapes: new Float64Array(0),
    colours: Float64Array.from(middle),
    paint: [0],
    count: 0,
  };
  const grow = () => {
    const layers = [...new Set([model.count, Math.floor(model.count / 2), 0])];
    const options = worstSpots(quick, model, 4).flatMap((spot) =>
      layers.map((layer) => addBlob(model, spot, layer, firstRadius)),
    );
    model = bestOf(options, quick, 160, pace).model;
    settle(coarse, model, 350, pace / 2);
  };
  const shrink = () => {
    const options = Array.from({ length: model.count }, (_, i) => dropBlob(model, i));
    model = bestOf(options, quick, 80, 0.01).model;
    settle(coarse, model, 200, 0.01);
  };
  // Grow past the target, cut back, and repeat: early guesses get replaced.
  while (model.count < blobs + 2) grow();
  for (let round = 0; round < 3; round += 1) {
    while (model.count > blobs - 1) shrink();
    while (model.count < blobs + (round < 2 ? 2 : 0)) grow();
  }
  while (model.count > blobs) shrink();
  settle(coarse, model, 900, 0.015);
  while (model.colours.length / 3 > palette) {
    model = bestOf(mergedColours(model, 6), quick, 120, 0.01).model;
    settle(coarse, model, 300, 0.01);
  }
  return { model, error: settle(fine, model, 700, 0.008) };
}

const round = (v, places = 0) => Number(v.toFixed(places));

/** Traced numbers as recipe fields. */
export function toRecipeParts(model) {
  const labs = Array.from({ length: model.colours.length / 3 }, (_, i) =>
    Array.from(model.colours.slice(i * 3, i * 3 + 3)),
  );
  const names = nameColours(labs);
  const colours = Object.fromEntries(
    names.map((name, i) => [name, srgbToHex(oklabToSrgb(...labs[i], [0, 0, 0]))]),
  );
  const blobs = Array.from({ length: model.count }, (_, i) => {
    const [x, y, w, h, turn, soft] = model.shapes.slice(i * SHAPE, i * SHAPE + SHAPE);
    const degrees = (((((turn * 180) / Math.PI) % 180) + 270) % 180) - 90;
    return {
      colour: names[model.paint[i + 1]],
      at: [round(x * 100, 1), round(y * 100, 1)],
      size: [round(Math.exp(w) * 200, 1), round(Math.exp(h) * 200, 1)],
      turn: round(degrees),
      soft: round((softFrom(soft) / FULL_SOFTNESS) * 100),
    };
  });
  return { colours, background: names[model.paint[0]], blobs };
}
