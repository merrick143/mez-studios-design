// A dot in the middle of every shape. Drag it, or use the arrow keys.
const STEPS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const inside = (v) => Math.min(98, Math.max(2, v));

/** `onMove(index, x, y, finished)` and `onPick(index)` tell the editor. */
export function setUpDots(layer, { onPick, onMove }) {
  let dragging = null;

  layer.addEventListener('pointerdown', (event) => {
    const dot = event.target.closest('.dot');
    if (!dot) return;
    const index = Number(dot.dataset.index);
    const box = layer.getBoundingClientRect();
    onPick(index);
    // Hold on to where in the dot it was grabbed, so it does not jump.
    const at = dot.at;
    dragging = { index, box, from: [event.clientX, event.clientY], at, moved: false };
    layer.setPointerCapture(event.pointerId);
  });
  layer.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    const { index, box, from, at } = dragging;
    const across = ((event.clientX - from[0]) / box.width) * 100;
    const down = ((event.clientY - from[1]) / box.height) * 100;
    if (!dragging.moved && Math.hypot(across, down) < 0.5) return;
    dragging.moved = true;
    onMove(index, at[0] + across, at[1] + down, false);
  });
  const drop = () => {
    if (dragging?.moved) onMove(dragging.index, null, null, true);
    dragging = null;
  };
  layer.addEventListener('pointerup', drop);
  layer.addEventListener('pointercancel', drop);
  layer.addEventListener('click', (event) => {
    const dot = event.target.closest('.dot');
    if (dot) onPick(Number(dot.dataset.index));
  });
  layer.addEventListener('keydown', (event) => {
    const dot = event.target.closest('.dot');
    const step = STEPS[event.key];
    if (!dot || !step) return;
    event.preventDefault();
    const far = event.shiftKey ? 5 : 1;
    onMove(Number(dot.dataset.index), dot.at[0] + step[0] * far, dot.at[1] + step[1] * far, true);
  });
}

/** Keeps the same buttons while dragging, so focus and the drag survive. */
export function showDots(layer, recipe, picked) {
  while (layer.children.length > recipe.blobs.length) layer.lastChild.remove();
  while (layer.children.length < recipe.blobs.length) {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'dot';
    dot.dataset.index = String(layer.children.length);
    layer.append(dot);
  }
  recipe.blobs.forEach(({ at, colour }, i) => {
    const dot = layer.children[i];
    dot.at = at;
    dot.style.left = `${inside(at[0])}%`;
    dot.style.top = `${inside(at[1])}%`;
    dot.style.setProperty('--colour', recipe.colours[colour]);
    dot.setAttribute('aria-label', `Shape ${i + 1}, ${colour.replaceAll('-', ' ')}`);
    dot.setAttribute('aria-pressed', String(i === picked));
  });
}
