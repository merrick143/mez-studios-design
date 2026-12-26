// Does the drawing away from the page, so buttons and dragging stay quick.
import { drawBand, painterFor, planJob } from '../engine/draw.js';
import { wordContrast } from '../engine/readable.js';
import { trace } from '../engine/trace.js';

/** Setting a drawing up takes longer than one band of it, so keep recent ones. */
const ready = new Map();
function setUp({ drawing, recipe, options }) {
  if (!ready.has(drawing)) {
    const job = planJob(recipe, options);
    ready.set(drawing, { recipe, job, paint: painterFor(recipe, job) });
    if (ready.size > 12) ready.delete(ready.keys().next().value);
  }
  return ready.get(drawing);
}

const tasks = {
  draw(task) {
    const { top, rows, options } = task;
    const out = new Uint8ClampedArray(options.width * rows * 4);
    drawBand({ ...setUp(task), out, top, rows, from: top, channels: 4 });
    return out;
  },
  words: ({ recipe, options }) => wordContrast(recipe, options),
  trace: ({ job }) => trace(job),
};

self.addEventListener('message', ({ data: { id, kind, task } }) => {
  try {
    const result = tasks[kind](task);
    self.postMessage({ id, result }, result.buffer ? [result.buffer] : []);
  } catch (error) {
    self.postMessage({ id, error: error.message });
  }
});
