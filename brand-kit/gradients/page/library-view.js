// The library: every gradient as a tile, plain or in one of the patterns.
import { fit, paint } from './drawing.js';
import { PATTERN_NAMES, titleOf } from './names.js';

const LOOKS = { raw: 'Plain', ...PATTERN_NAMES };
const drawn = new WeakMap();
let look = 'raw';

const optionsFor = (pattern) =>
  pattern === 'raw' ? { density: 2 } : { pattern, style: 'card', grain: 0 };

/** Only tiles on or near the screen are drawn, in whatever look is picked. */
const watcher = new IntersectionObserver(
  (entries) => {
    for (const { target, isIntersecting } of entries) {
      target.near = isIntersecting;
      if (isIntersecting) draw(target);
    }
  },
  { rootMargin: '300px' },
);

function draw(canvas) {
  const resized = fit(canvas);
  if (!resized && drawn.get(canvas) === look) return;
  drawn.set(canvas, look);
  paint(canvas, canvas.recipe, optionsFor(look), { rank: 4 });
}

function tile({ recipe, href, title, id }) {
  const item = document.createElement('li');
  const link = document.createElement('a');
  const canvas = document.createElement('canvas');
  link.className = 'tile';
  link.href = href;
  canvas.recipe = recipe;
  link.append(canvas, title);
  if (id) {
    const small = document.createElement('small');
    small.textContent = id;
    link.append(small);
  }
  item.append(link);
  watcher.observe(canvas);
  return item;
}

function fill(root, name, entries) {
  const list = root.querySelector(`[data-tiles="${name}"]`);
  for (const canvas of list.querySelectorAll('canvas')) watcher.unobserve(canvas);
  list.replaceChildren(...entries.map(tile));
}

const short = (id) => id.replace('MZ-', '');

export function setUpLibrary(root, { library, products }) {
  const order = [...products.keys()];
  const own = library.filter(({ replaces }) => products.has(replaces));
  own.sort((a, b) => order.indexOf(a.replaces) - order.indexOf(b.replaces));
  const rest = library.filter(({ replaces }) => !products.has(replaces));
  rest.sort((a, b) => a.replaces.localeCompare(b.replaces));
  const href = (recipe) => `#${recipe.replaces.toLowerCase()}`;
  fill(
    root,
    'products',
    own.map((recipe) => ({
      recipe,
      href: href(recipe),
      title: titleOf(recipe, products),
      id: short(recipe.replaces),
    })),
  );
  fill(
    root,
    'library',
    rest.map((recipe) => ({ recipe, href: href(recipe), title: short(recipe.replaces) })),
  );

  const looks = root.querySelector('#looks');
  for (const [key, label] of Object.entries(LOOKS)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.setAttribute('aria-pressed', String(key === look));
    button.addEventListener('click', () => {
      look = key;
      root.dataset.look = key === 'raw' ? 'raw' : 'pattern';
      for (const other of looks.children) {
        other.setAttribute('aria-pressed', String(other === button));
      }
      redraw(root);
    });
    looks.append(button);
  }
}

let wait = 0;
window.addEventListener('resize', () => {
  clearTimeout(wait);
  wait = setTimeout(() => redraw(document), 200);
});

export function redraw(root) {
  for (const canvas of root.querySelectorAll('.tile canvas')) if (canvas.near) draw(canvas);
}

/** A draft shows too, so leaving an unsaved gradient never loses it. */
export function showSaved(root, saved, draft) {
  const tiles = saved.map(({ id, recipe }) => {
    const mine = draft?.id === id;
    const shown = mine ? draft.recipe : recipe;
    const title = shown.name;
    return { recipe: shown, href: `#yours-${id}`, title, id: mine ? 'not saved' : '' };
  });
  if (draft && !draft.id) {
    const { recipe } = draft;
    tiles.unshift({ recipe, href: '#new', title: recipe.name, id: 'not saved' });
  }
  root.querySelector('#yours').hidden = tiles.length === 0;
  fill(root, 'yours', tiles);
}
