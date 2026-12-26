// The controls beside the picture. `change(edit)` hands the editor a function
// that turns the current recipe into the next one. `live` marks a change that is
// still going, such as a slider being dragged, so it counts as one step to undo.
import { compose, MOST, randomColours } from '../engine/compose.js';
import * as edit from '../engine/edit.js';

const $ = (id) => document.getElementById(id);
const HEX = /^#?[0-9a-f]{6}$/i;
const roll = () => Math.floor(Math.random() * 999999);
const words = (key) => key.replaceAll('-', ' ');

/** Stretch runs from -100 to 100 on the slider and from a sixth to six times. */
const toStretch = (v) => 6 ** (v / 100);
const fromStretch = (v) => (Math.log(v) / Math.log(6)) * 100;

export function setUpPanel({ change, current, layouts, pickShape }) {
  let colour = null;
  let base = null;

  /** A slider works from the recipe as it was when the drag began. */
  function slider(id, apply) {
    const input = $(id);
    input.addEventListener('input', () => {
      base ??= current().recipe;
      const from = base;
      change(() => apply(from, Number(input.value)), { live: true });
    });
    input.addEventListener('change', () => {
      base = null;
      change((recipe) => recipe, { finished: true });
    });
  }
  const shapeSlider = (id, apply) => slider(id, (r, v) => apply(r, current().shape, v));

  slider('softness', edit.setSoftness);
  slider('flow', (recipe, flow) => ({ ...recipe, flow }));
  slider('clean', (recipe, clean) => ({ ...recipe, clean }));
  slider('grain', (recipe, amount) => ({ ...recipe, grain: { ...recipe.grain, amount } }));
  shapeSlider('shape-size', (r, i, size) => edit.resizeShape(r, i, { size }));
  shapeSlider('shape-stretch', (r, i, v) => edit.resizeShape(r, i, { stretch: toStretch(v) }));
  shapeSlider('shape-turn', (r, i, turn) => edit.changeShape(r, i, { turn }));
  shapeSlider('shape-soft', (r, i, soft) => edit.changeShape(r, i, { soft }));

  $('panel').addEventListener('submit', (event) => event.preventDefault());
  $('new-colours').addEventListener('click', () => {
    const count = Math.min(6, Object.keys(current().recipe.colours).length);
    change((recipe) => edit.setAllColours(recipe, randomColours(count, roll())));
  });
  $('new-layout').addEventListener('click', () => {
    pickShape(null);
    change((recipe) => {
      const colours = edit.fewerColours([...new Set(Object.values(recipe.colours))], MOST);
      const { flow, clean, grain, name } = recipe;
      const next = compose({ name, colours, seed: roll(), layouts });
      return { ...next, flow, clean, grain };
    });
  });

  const picked = () => {
    const keys = Object.keys(current().recipe.colours);
    if (!keys.includes(colour)) [colour] = keys;
    return colour;
  };
  $('hex').addEventListener('change', (event) => {
    const value = event.target.value.trim();
    if (HEX.test(value)) change((r) => edit.setColour(r, picked(), `#${value.replace('#', '')}`));
    else event.target.value = current().recipe.colours[picked()];
  });
  $('drop-colour').addEventListener('click', () => {
    const gone = picked();
    colour = null;
    change((recipe) => edit.removeColour(recipe, gone));
  });
  function addColour() {
    const [hex] = randomColours(1, roll());
    change((recipe) => {
      const next = edit.addColour(recipe, hex);
      colour = next.key;
      return next.recipe;
    });
  }

  $('shape-front').addEventListener('click', () => {
    const { shape, recipe } = current();
    change((r) => edit.toFront(r, shape));
    pickShape(recipe.blobs.length - 1);
  });
  $('shape-remove').addEventListener('click', () => {
    const { shape } = current();
    pickShape(null);
    change((recipe) => edit.removeShape(recipe, shape));
  });
  $('shape-add').addEventListener('click', () => {
    const { recipe } = current();
    change((r) => edit.addShape(r, picked()));
    pickShape(recipe.blobs.length);
  });

  function swatch(key, hex) {
    const label = document.createElement('label');
    const input = document.createElement('input');
    label.className = 'swatch';
    label.dataset.key = key;
    input.type = 'color';
    input.addEventListener('focus', () => {
      colour = key;
      showPicked();
    });
    input.addEventListener('input', () => {
      change((recipe) => edit.setColour(recipe, key, input.value), { live: true });
    });
    input.addEventListener('change', () => change((recipe) => recipe, { finished: true }));
    label.append(input);
    label.style.setProperty('--colour', hex);
    return label;
  }

  function showPicked() {
    const { recipe } = current();
    const key = picked();
    for (const each of $('swatches').querySelectorAll('.swatch[data-key]')) {
      each.dataset.picked = String(each.dataset.key === key);
    }
    if (document.activeElement !== $('hex')) $('hex').value = recipe.colours[key];
    $('drop-colour').disabled = Object.keys(recipe.colours).length < 3;
  }

  /** Rebuild the swatches only when colours come or go, so a picker stays open. */
  function showColours({ colours }) {
    const root = $('swatches');
    const now = [...root.querySelectorAll('.swatch[data-key]')].map((el) => el.dataset.key);
    const keys = Object.keys(colours);
    if (now.join() !== keys.join()) {
      const add = document.createElement('button');
      add.type = 'button';
      add.className = 'swatch swatch--add';
      add.textContent = '+';
      add.setAttribute('aria-label', 'Start another colour');
      add.addEventListener('click', addColour);
      root.replaceChildren(...keys.map((key) => swatch(key, colours[key])));
      if (keys.length < 12) root.append(add);
    }
    for (const label of root.querySelectorAll('.swatch[data-key]')) {
      const hex = colours[label.dataset.key];
      label.style.setProperty('--colour', hex);
      label.firstChild.value = hex.toLowerCase();
      label.firstChild.setAttribute('aria-label', `${words(label.dataset.key)}, ${hex}`);
    }
    showPicked();
  }

  function showShape({ blobs, colours }, index) {
    const blob = blobs[index];
    $('shape').hidden = !blob;
    if (!blob) return;
    $('shape-title').textContent = `Shape ${index + 1}`;
    const buttons = Object.entries(colours).map(([key, hex]) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'swatch';
      button.style.setProperty('--colour', hex);
      button.setAttribute('aria-label', words(key));
      button.setAttribute('aria-pressed', String(key === blob.colour));
      button.addEventListener('click', () => {
        change((recipe) => edit.changeShape(recipe, index, { colour: key }));
        $('shape-colours').querySelector('[aria-pressed="true"]')?.focus();
      });
      return button;
    });
    $('shape-colours').replaceChildren(...buttons);
    const { size, stretch } = edit.sizeOf(blob);
    $('shape-size').value = size;
    $('shape-stretch').value = fromStretch(stretch);
    $('shape-turn').value = blob.turn;
    $('shape-soft').value = blob.soft;
    $('shape-remove').disabled = blobs.length < 2;
  }

  return function show({ recipe, shape, shapes }) {
    showColours(recipe);
    $('look').hidden = shapes && shape !== null;
    showShape(recipe, shapes ? shape : null);
    if (base) return;
    $('softness').value = edit.softness(recipe);
    $('flow').value = recipe.flow;
    $('clean').value = recipe.clean;
    $('grain').value = recipe.grain.amount;
  };
}
