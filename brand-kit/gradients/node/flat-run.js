import { render } from './render.js';

/** A band is a long run of identical pixels. Finds the longest at 4K, no grain. */
export async function longestFlatRun(recipe, options = {}) {
  const [width, height] = [3840, 2160];
  const data = await render(recipe, { width, height, grain: 0, ...options });
  let longest = 0;
  for (let y = 0; y < height; y += 4) {
    let run = 1;
    for (let x = 1; x < width; x += 1) {
      const i = (y * width + x) * 3;
      const same =
        data[i] === data[i - 3] && data[i + 1] === data[i - 2] && data[i + 2] === data[i - 1];
      run = same ? run + 1 : 1;
      if (run > longest) longest = run;
    }
  }
  return longest;
}
