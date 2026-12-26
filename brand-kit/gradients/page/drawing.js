// Shares drawing out between up to four workers and puts the results on canvases.
// The newest drawing for a canvas wins: bands of older ones are dropped.
const COUNT = Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 4) - 1));
const BAND_PIXELS = 90000;

const waiting = [];
const running = new Map();
let nextId = 1;

const idle = Array.from({ length: COUNT }, () => {
  const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  worker.addEventListener('message', ({ data: { id, result, error } }) => {
    const { resolve, reject } = running.get(id);
    running.delete(id);
    idle.push(worker);
    if (error) reject(new Error(error));
    else resolve(result);
    startNext();
  });
  return worker;
});

function startNext() {
  while (idle.length > 0 && waiting.length > 0) {
    const { kind, task, dropped, resolve, reject } = waiting.shift();
    if (dropped?.()) {
      resolve(null);
      continue;
    }
    const id = nextId;
    nextId += 1;
    running.set(id, { resolve, reject });
    idle.pop().postMessage({ id, kind, task });
  }
}

/** Lower `rank` goes first. `dropped` is asked just before the work starts. */
export function ask(kind, task, { rank = 5, dropped } = {}) {
  return new Promise((resolve, reject) => {
    const at = waiting.findIndex((other) => other.rank > rank);
    waiting.splice(at < 0 ? waiting.length : at, 0, { kind, task, rank, dropped, resolve, reject });
    startNext();
  });
}

/** Every pixel of a drawing, or null if it was dropped on the way. */
export async function pixelsOf(recipe, options, { rank, dropped, onBand } = {}) {
  const { width, height } = options;
  const image = new ImageData(width, height);
  const rows = Math.max(8, Math.ceil(BAND_PIXELS / width));
  const drawing = nextId;
  nextId += 1;
  const count = Math.ceil(height / rows);
  let done = 0;
  const bands = await Promise.all(
    Array.from({ length: count }, async (_, i) => {
      const top = i * rows;
      const task = { drawing, recipe, options, top, rows: Math.min(rows, height - top) };
      const band = await ask('draw', task, { rank, dropped });
      if (!band) return false;
      image.data.set(band, top * width * 4);
      done += 1;
      onBand?.(done / count);
      return true;
    }),
  );
  return bands.every(Boolean) ? image : null;
}

const latest = new WeakMap();

/** Draw onto a canvas that already has its size. `shrink` draws a quick rough. */
export async function paint(canvas, recipe, options, { rank, shrink = 1 } = {}) {
  const mark = {};
  latest.set(canvas, mark);
  const dropped = () => latest.get(canvas) !== mark;
  const width = Math.max(1, Math.round(canvas.width / shrink));
  const height = Math.max(1, Math.round(canvas.height / shrink));
  const size = { ...options, width, height, ...(shrink > 1 ? { grain: 0, samples: 2 } : {}) };
  const image = await pixelsOf(recipe, size, { rank, dropped });
  if (!image || dropped()) return false;
  const context = canvas.getContext('2d');
  if (shrink === 1) {
    context.putImageData(image, 0, 0);
    return true;
  }
  const rough = new OffscreenCanvas(width, height);
  rough.getContext('2d').putImageData(image, 0, 0);
  context.imageSmoothingQuality = 'high';
  context.drawImage(rough, 0, 0, canvas.width, canvas.height);
  return true;
}

/** Give a canvas as many pixels as its box shows on this screen. */
export function fit(canvas) {
  const density = Math.min(2, window.devicePixelRatio || 1);
  const box = canvas.getBoundingClientRect();
  const width = Math.max(1, Math.round(box.width * density));
  const height = Math.max(1, Math.round(box.height * density));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
    return true;
  }
  return false;
}
