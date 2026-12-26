// One gradient, open: the picture, the panel, and everywhere it is used.
import { moveShape } from '../engine/edit.js';
import { ENOUGH } from '../engine/readable.js';
import { WEBSITE_INKS } from '../engine/website-colours.js';
import { setUpDots, showDots } from './dots.js';
import { ask, fit, paint } from './drawing.js';
import { setUpFiles } from './files-dialog.js';
import { PATTERN_NAMES, titleOf } from './names.js';
import { setUpPanel } from './panel.js';
import { forget, dropDraft, keepDraft, newId, save } from './saved.js';

const $ = (id) => document.getElementById(id);
const PATTERNS = Object.keys(PATTERN_NAMES);
const ORIGINALS = new URL('../../gradient-library/source-masters/', import.meta.url);
const STEPS_BACK = 60;

function buildCards(onPick) {
  const buttons = PATTERNS.map((pattern) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.pattern = pattern;
    button.innerHTML =
      '<span class="cover cover--card" style="display:block"><canvas></canvas><h3><span data-word="title"></span><span class="wings" aria-hidden="true"></span></h3></span>';
    button.append(PATTERN_NAMES[pattern]);
    button.setAttribute('aria-label', PATTERN_NAMES[pattern]);
    button.addEventListener('click', () => onPick(pattern));
    return button;
  });
  $('cards').replaceChildren(...buttons);
  return buttons;
}

export function setUpEditor({ products, layouts, onRoute }) {
  /** What is open. `from` is the library recipe it started as, if any. */
  let now = null;
  let settle = 0;
  let turn = 0;

  const shapes = () => now.view === 'shapes';
  const product = () => products.get(now.recipe.replaces);
  /** A product's own pattern has hand-picked colours on the website. */
  const onSite = () => {
    const site = WEBSITE_INKS[now.recipe.name];
    return now.recipe.replaces && site?.pattern === now.pattern ? now.recipe.name : undefined;
  };
  const colours = () => (now.source === 'website' ? onSite() : undefined);

  const cards = buildCards((pattern) => {
    now.pattern = pattern;
    showWords();
    draw({ only: 'covers' });
  });
  const show = setUpPanel({
    change,
    layouts,
    pickShape,
    current: () => ({ recipe: now.recipe, shape: now.shape }),
  });
  const openFiles = setUpFiles(() => ({
    recipe: now.recipe,
    pattern: now.pattern,
    colours: colours(),
  }));
  setUpDots($('dots'), {
    onPick: pickShape,
    onMove(index, x, y, finished) {
      const edit = (recipe) => (x === null ? recipe : moveShape(recipe, index, x, y));
      change(edit, { live: !finished, finished: finished && x === null });
    },
  });

  function pickShape(index) {
    now.shape = index;
    showDots($('dots'), now.recipe, index);
    show({ recipe: now.recipe, shape: index, shapes: shapes() });
  }

  /** Changing a library gradient makes a copy. The library itself never changes. */
  function asOwn(recipe) {
    if (!recipe.replaces) return recipe;
    const { replaces, ...rest } = recipe;
    return { ...rest, name: `${titleOf(recipe, products)} copy` };
  }

  function change(edit, { live = false, finished = false } = {}) {
    const before = now.recipe;
    const next = edit(before);
    if (finished) {
      now.held = false;
      draw();
      return;
    }
    if (next === before) return;
    if (!now.held) now.back = [...now.back, before].slice(-STEPS_BACK);
    now.held = live;
    now.recipe = asOwn(next);
    now.changed = true;
    refresh({ rough: true });
  }

  /** An edited library gradient is a new one, so its own address stays clean. */
  function keepAddress() {
    const own = now.id ? `yours-${now.id}` : 'new';
    const route = now.recipe.replaces?.toLowerCase() ?? own;
    if (route !== now.route) onRoute(route);
    now.route = route;
  }

  function refresh({ rough = false } = {}) {
    keepAddress();
    const { recipe } = now;
    const own = !recipe.replaces;
    $('title').hidden = own;
    $('name').hidden = !own;
    $('title').textContent = titleOf(recipe, products);
    if (document.activeElement !== $('name')) $('name').value = recipe.name;
    $('gradient-id').textContent = product() ? recipe.replaces : '';
    $('undo').disabled = now.back.length === 0;
    $('save').disabled = !own || !now.changed;
    $('save').textContent = own && !now.changed ? 'Saved' : 'Save';
    $('remove').hidden = !now.id;
    $('remove').textContent = 'Remove';
    $('views').querySelector('[data-view="original"]').hidden = !now.original;
    document.title = `${titleOf(recipe, products)} · Gradients · Mez Systems`;
    if (now.shape !== null && !recipe.blobs[now.shape]) now.shape = null;
    showDots($('dots'), recipe, now.shape);
    show({ recipe, shape: now.shape, shapes: shapes() });
    showView();
    showWords();
    draw({ rough });
    if (now.changed) keepDraft({ route: now.route, recipe, pattern: now.pattern, id: now.id });
  }

  function showView() {
    if (now.view === 'original' && !now.original) now.view = 'picture';
    for (const button of $('views').children) {
      button.setAttribute('aria-pressed', String(button.dataset.view === now.view));
    }
    $('dots').hidden = now.view !== 'shapes';
    $('original').hidden = now.view !== 'original';
    $('raw').style.visibility = now.view === 'original' ? 'hidden' : '';
    if (now.view === 'original') $('original').src = new URL(`${now.original}.png`, ORIGINALS);
    $('raw').setAttribute('aria-label', `${titleOf(now.recipe, products)} gradient`);
  }

  function showWords() {
    const title = titleOf(now.recipe, products);
    for (const el of document.querySelectorAll('#editor [data-word="title"]')) {
      el.textContent = title;
      el.closest('.words')?.toggleAttribute('data-long', title.length > 8);
    }
    for (const el of document.querySelectorAll('#editor [data-word="line"]')) {
      el.textContent = product()?.summary ?? '';
    }
    for (const button of cards) {
      button.setAttribute('aria-pressed', String(button.dataset.pattern === now.pattern));
    }
    $('sources').hidden = !onSite();
    for (const button of $('sources').children) {
      button.setAttribute('aria-pressed', String(button.dataset.source === now.source));
    }
  }

  /** The plain gradient goes first, then covers. A rough one shows at once. */
  function pictures(only) {
    const cover = { grain: 0, pattern: now.pattern, colours: colours() };
    const list = cards.map((button) => {
      const { pattern } = button.dataset;
      const own = pattern === now.pattern ? colours() : undefined;
      const options = { grain: 0, pattern, style: 'card', colours: own };
      return [button.querySelector('canvas'), options, 3];
    });
    list.push([$('wide'), { ...cover, style: 'hero' }, 2]);
    list.push([$('tall'), { ...cover, style: 'hero' }, 2]);
    if (only === 'covers') return list;
    const soft = [...document.querySelectorAll('.soft')].map((el) => [el, { grain: 0 }, 1]);
    return [[$('raw'), { density: 2 }, 0], ...soft, ...list];
  }

  function draw({ rough = false, only } = {}) {
    if (!now) return;
    turn += 1;
    const mine = turn;
    const { recipe } = now;
    const list = pictures(only);
    const full = () => {
      if (mine !== turn) return;
      for (const [canvas, options, rank] of list) paint(canvas, recipe, options, { rank });
      checkWords(mine);
    };
    clearTimeout(settle);
    for (const [canvas] of list) fit(canvas);
    if (!rough) return full();
    const quick = list.map(([canvas, options, rank]) => {
      const shrink = Math.max(2, Math.sqrt((canvas.width * canvas.height) / 16000));
      return paint(canvas, recipe, options, { rank, shrink });
    });
    settle = setTimeout(() => Promise.all(quick).then(full), now.held ? 220 : 40);
  }

  async function checkWords(mine) {
    const options = { pattern: now.pattern, colours: colours() };
    const least = await ask('words', { recipe: now.recipe, options }, { rank: 6 });
    if (mine !== turn) return;
    const good = least.contrast >= ENOUGH;
    $('readable').textContent = good
      ? 'White words are easy to read'
      : 'White words are hard to read';
  }

  $('views').addEventListener('click', ({ target }) => {
    if (!target.dataset.view) return;
    now.view = target.dataset.view;
    showView();
    pickShape(shapes() ? (now.shape ?? now.recipe.blobs.length - 1) : null);
  });
  $('sources').addEventListener('click', ({ target }) => {
    if (!target.dataset.source) return;
    now.source = target.dataset.source;
    showWords();
    draw({ only: 'covers' });
  });
  function undo() {
    if (now.back.length === 0) return;
    now.recipe = now.back.at(-1);
    now.back = now.back.slice(0, -1);
    now.changed = !now.recipe.replaces;
    if (!now.changed) dropDraft();
    refresh();
  }
  $('undo').addEventListener('click', undo);
  document.addEventListener('keydown', (event) => {
    const typing = event.target.matches?.('input[type="text"], input[type="number"]');
    if (!now || typing || event.key !== 'z' || !(event.metaKey || event.ctrlKey)) return;
    event.preventDefault();
    undo();
  });
  $('name').addEventListener('input', ({ target }) => {
    now.recipe = { ...now.recipe, name: target.value.trim() || 'New gradient' };
    now.changed = true;
    $('save').disabled = false;
    $('save').textContent = 'Save';
    showWords();
    keepDraft({ route: now.route, recipe: now.recipe, pattern: now.pattern, id: now.id });
  });
  $('save').addEventListener('click', () => {
    now.id ??= newId();
    save({ id: now.id, recipe: now.recipe, pattern: now.pattern });
    now.changed = false;
    dropDraft();
    refresh();
  });
  $('remove').addEventListener('click', ({ target }) => {
    if (target.textContent === 'Remove') {
      target.textContent = 'Remove for good';
      return;
    }
    forget(now.id);
    dropDraft();
    now = null;
    window.location.hash = '';
  });
  $('get-files').addEventListener('click', openFiles);

  let wait = 0;
  window.addEventListener('resize', () => {
    clearTimeout(wait);
    wait = setTimeout(() => {
      const sized = now && pictures().filter(([canvas]) => fit(canvas));
      if (sized?.length) draw();
    }, 200);
  });

  return {
    open({ route, recipe, pattern, id = null, changed = false }) {
      now = {
        ...{ route, recipe, id, changed },
        pattern: pattern ?? WEBSITE_INKS[recipe.name]?.pattern ?? PATTERNS[0],
        original: recipe.replaces,
        source: 'website',
        view: 'picture',
        shape: null,
        back: [],
        held: false,
      };
      refresh({ rough: true });
    },
    close() {
      now = null;
      turn += 1;
    },
  };
}
