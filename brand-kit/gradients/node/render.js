// Shares a picture's bands out between CPU cores and saves it as a file.
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, workerData } from 'node:worker_threads';
import sharp from 'sharp';
import { drawBand, painterFor, planJob } from '../engine/draw.js';
import { CORES } from './cores.js';

const SELF = fileURLToPath(import.meta.url);
const BAND = 32;

/** Every pixel of a picture. See `planJob` in engine/draw.js for the options. */
export async function render(recipe, options) {
  const { workers = CORES, ...rest } = options;
  const job = planJob(recipe, rest);
  const { width, height, deep } = job;
  const pixels = new SharedArrayBuffer(width * height * 3 * (deep ? 2 : 1));
  const next = new SharedArrayBuffer(4);
  const count = Math.min(workers, Math.ceil(height / BAND));
  await Promise.all(
    Array.from({ length: count }, () => runWorker({ kind: 'render', recipe, job, pixels, next })),
  );
  return deep ? new Uint16Array(pixels) : new Uint8Array(pixels);
}

export async function renderToFile(recipe, path, options) {
  const type = extname(path).slice(1);
  if (!['png', 'webp', 'jpg'].includes(type)) throw new Error('Use .png, .webp or .jpg');
  if (options.deep && type !== 'png') throw new Error('Only .png can hold 16 bits a channel');
  const { width, height, quality = 92 } = options;
  const image = sharp(await render(recipe, options), { raw: { width, height, channels: 3 } });
  if (type === 'png') {
    const wide = options.deep ? image.toColourspace('rgb16') : image;
    return wide.png({ compressionLevel: 9 }).toFile(path);
  }
  if (type === 'webp') return image.webp({ quality, smartSubsample: quality > 90 }).toFile(path);
  return image.jpeg({ quality: 94, chromaSubsampling: '4:4:4' }).toFile(path);
}

function runWorker(data) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(SELF, { workerData: data });
    worker.once('error', reject);
    worker.once('exit', (code) =>
      code === 0 ? resolve() : reject(new Error(`Drawing stopped with code ${code}`)),
    );
  });
}

function drawBands({ recipe, job, pixels, next }) {
  const out = job.deep ? new Uint16Array(pixels) : new Uint8Array(pixels);
  const paint = painterFor(recipe, job);
  const row = new Int32Array(next);
  const step = () => Atomics.add(row, 0, BAND);
  for (let top = step(); top < job.height; top = step()) {
    drawBand({ recipe, job, paint, out, top, rows: BAND });
  }
}

if (!isMainThread && workerData?.kind === 'render') drawBands(workerData);
