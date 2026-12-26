// Reads a picture as a small grid of average colours, so noise does not count
// and rounded see-through corners are skipped.
import { srgbToOklab } from './colour.js';

/** `data` is red, green, blue and solidity for every pixel, 0 to 255. */
export function gridOf({ data, width, height }, cells) {
  const points = [];
  for (let cy = 0; cy < cells; cy += 1) {
    for (let cx = 0; cx < cells; cx += 1) {
      const x0 = Math.floor((cx * width) / cells);
      const x1 = Math.max(x0 + 1, Math.floor(((cx + 1) * width) / cells));
      const y0 = Math.floor((cy * height) / cells);
      const y1 = Math.max(y0 + 1, Math.floor(((cy + 1) * height) / cells));
      const sum = [0, 0, 0];
      let solid = true;
      for (let y = y0; y < y1 && solid; y += 1) {
        for (let x = x0; x < x1; x += 1) {
          const i = (y * width + x) * 4;
          if (data[i + 3] < 255) {
            solid = false;
            break;
          }
          for (let c = 0; c < 3; c += 1) sum[c] += data[i + c];
        }
      }
      if (!solid) continue;
      const n = (x1 - x0) * (y1 - y0) * 255;
      points.push({
        x: (x0 + x1) / 2 / width,
        y: (y0 + y1) / 2 / height,
        rgb: sum.map((v) => v / n),
      });
    }
  }
  return points;
}

/** The same grid as one flat list of numbers, which is what tracing works on. */
export function packedGrid(picture, cells) {
  const points = gridOf(picture, cells);
  const data = new Float64Array(points.length * 5);
  points.forEach(({ x, y, rgb }, i) => data.set([x, y, ...srgbToOklab(rgb)], i * 5));
  return { data, length: points.length };
}
