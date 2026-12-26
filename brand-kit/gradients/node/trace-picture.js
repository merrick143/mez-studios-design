// Works out a recipe from a picture by trying many opening guesses at once.
import { existsSync } from 'node:fs';
import { Worker } from 'node:worker_threads';
import { packedGrid } from '../engine/picture.js';
import { toRecipeParts } from '../engine/trace.js';
import { originalPath } from './compare.js';
import { CORES } from './cores.js';
import { readPicture } from './read-picture.js';

/** Each opening guess settles somewhere slightly different, so try up to 20. */
const GUESSES = [0.03, 0.02].flatMap((pace) =>
  [0.24, 0.14, 0.32, 0.18, 0.42, 0.1, 0.28, 0.36, 0.21, 0.5].map((radius) => [radius, pace]),
);

function attempt(workerData) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./trace-worker.js', import.meta.url), { workerData });
    worker.once('message', resolve);
    worker.once('error', reject);
  });
}

export async function tracePicture(picture, { name, blobs, palette, attempts }) {
  const fromLibrary = /^MZ-G\d+$/.test(picture);
  const path = fromLibrary ? originalPath(picture) : picture;
  if (!existsSync(path)) throw new Error(`No picture at ${path}`);
  const pixels = await readPicture(path);
  const [quick, coarse, fine] = [20, 40, 80].map((cells) => packedGrid(pixels, cells));
  const jobs = GUESSES.slice(0, attempts).map(([firstRadius, pace]) => ({
    ...{ quick, coarse, fine, blobs, palette, firstRadius, pace },
  }));
  const results = [];
  const lane = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) results.push(await attempt(job));
  };
  await Promise.all(Array.from({ length: CORES }, lane));
  results.sort((a, b) => a.error - b.error);
  return {
    mismatches: results.map(({ error }) => Math.sqrt(error) * 100),
    recipe: {
      name,
      ...(fromLibrary ? { replaces: picture } : {}),
      ...toRecipeParts(results[0].model),
      flow: 0,
      clean: 30,
      grain: { amount: 35, size: 1 },
      seed: Number.parseInt(picture.replace('MZ-G', ''), 10) || 1,
    },
  };
}
