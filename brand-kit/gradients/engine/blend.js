// The gradient itself: soft-edged blobs of colour, one melting over the next.
import { oklabToSrgb } from './colour.js';
import { erf } from './maths.js';

/**
 * Colour of a prepared recipe at (u, v), where 0 to 1 spans the picture. It is
 * worked out from scratch for every point, so any size and any crop is exact.
 */
export function colourAt(plan, u, v, out) {
  let x = u;
  let y = v;
  if (plan.flow > 0) {
    const [a, b, c, d, e, f] = plan.phase;
    x += plan.flow * (Math.sin(v * 5.1 + a) + 0.45 * Math.sin(u * 7.3 + v * 3.7 + b)) * 0.7;
    y += plan.flow * (Math.sin(u * 4.7 + c) + 0.45 * Math.sin(v * 6.9 - u * 3.1 + d)) * 0.7;
    x += plan.flow * 0.2 * Math.sin(v * 11.3 + e);
    y += plan.flow * 0.2 * Math.sin(u * 10.7 + f);
  }
  let [L, A, B] = plan.background;
  let strength = Math.hypot(A, B);
  for (const blob of plan.blobs) {
    const dx = x - blob.x;
    const dy = y - blob.y;
    const px = (dx * blob.cos + dy * blob.sin) / blob.rx;
    const py = (dy * blob.cos - dx * blob.sin) / blob.ry;
    const cover = 0.5 + 0.5 * erf((1 - px * px - py * py) / (2 * blob.soft));
    const [bL, bA, bB] = blob.lab;
    L += (bL - L) * cover;
    A += (bA - A) * cover;
    B += (bB - B) * cover;
    strength += (Math.hypot(bA, bB) - strength) * cover;
  }
  // Two strong colours can cancel into grey halfway. "Clean" gives that middle
  // back some of the strength its two neighbours have.
  if (plan.clean > 0) {
    const now = Math.hypot(A, B);
    const lift = 1 + (plan.clean * (strength - now)) / (now + 0.04);
    A *= lift;
    B *= lift;
  }
  return oklabToSrgb(L, A, B, out);
}
