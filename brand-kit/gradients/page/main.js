// Starts the page and moves between the library and one open gradient. The
// address says what is open: #mz-g13, #new or #yours-…
import { compose, randomColours } from '../engine/compose.js';
import { checkRecipe } from '../engine/recipe.js';
import { setUpEditor } from './editor.js';
import { fromFile } from './from-file.js';
import { redraw, setUpLibrary, showSaved } from './library-view.js';
import { readProducts } from './names.js';
import { dropDraft, readDraft, readSaved } from './saved.js';

const $ = (id) => document.getElementById(id);
const RECIPES = new URL('../recipes/', import.meta.url);

async function readJson(name) {
  const response = await fetch(new URL(`${name}.json`, RECIPES));
  if (!response.ok) throw new Error(`${name}.json did not load`);
  return response.json();
}

function say(text) {
  $('notice').textContent = text;
  $('notice').hidden = !text;
}

async function start() {
  const names = await readJson('index');
  const [products, ...recipes] = await Promise.all([
    readProducts(),
    ...names.map(async (name) => checkRecipe(await readJson(name), name)),
  ]);
  const library = recipes.filter(({ replaces }) => replaces);
  const byId = new Map(library.map((recipe) => [recipe.replaces.toLowerCase(), recipe]));
  setUpLibrary($('library'), { library, products });
  const editor = setUpEditor({
    products,
    layouts: library,
    onRoute: (route) => window.history.replaceState(null, '', `#${route}`),
  });

  /** A gradient that has no address of its own yet: a new one or an opened file. */
  let fresh = null;
  function freshOne() {
    const seed = Math.floor(Math.random() * 999999);
    const colours = randomColours(4, seed);
    return compose({ name: 'New gradient', colours, seed, layouts: library });
  }

  function find(route) {
    const draft = readDraft(route);
    if (draft) return { ...draft, changed: true };
    if (byId.has(route)) return { recipe: byId.get(route) };
    if (route === 'new') {
      const recipe = fresh ?? freshOne();
      fresh = null;
      return { recipe, changed: true };
    }
    const saved = readSaved().find(({ id }) => route === `yours-${id}`);
    return saved ?? null;
  }

  function go() {
    const route = decodeURIComponent(window.location.hash.slice(1));
    const found = route ? find(route) : null;
    $('library').hidden = Boolean(found);
    $('editor').hidden = !found;
    say('');
    if (found) {
      editor.open({ route, ...found });
    } else {
      editor.close();
      document.title = 'Gradients · Mez Systems';
      showSaved($('library'), readSaved(), readDraft());
      redraw($('library'));
      if (route) window.history.replaceState(null, '', window.location.pathname);
    }
    window.scrollTo(0, 0);
  }

  function openFresh(recipe) {
    fresh = recipe;
    dropDraft();
    if (window.location.hash === '#new') go();
    else window.location.hash = 'new';
  }
  $('start-new').addEventListener('click', () => openFresh(freshOne()));
  async function openFile(file) {
    if (!file) return;
    say('Reading the picture…');
    try {
      openFresh(await fromFile(file));
    } catch (error) {
      say(error.message);
    }
  }
  $('open-file').addEventListener('change', async ({ target }) => {
    await openFile(target.files[0]);
    target.value = '';
  });
  document.addEventListener('dragover', (event) => event.preventDefault());
  document.addEventListener('drop', (event) => {
    event.preventDefault();
    openFile(event.dataTransfer.files[0]);
  });

  // The address belongs to gradients here, so this link moves focus by itself.
  document.querySelector('.skip').addEventListener('click', (event) => {
    event.preventDefault();
    $('main').focus();
  });
  window.addEventListener('hashchange', go);
  go();
}

start().catch((error) => say(`The gradients did not open. ${error.message}.`));
