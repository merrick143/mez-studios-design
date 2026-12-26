// The recipe files on disk.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkRecipe, formatRecipe } from '../engine/recipe.js';

const RECIPES = new URL('../recipes/', import.meta.url);
const LIST = new URL('index.json', RECIPES);
export const recipePath = (name) => fileURLToPath(new URL(`${name}.json`, RECIPES));

export async function allNames() {
  const files = (await readdir(RECIPES)).filter((f) => f.endsWith('.json') && f !== 'index.json');
  return files.map((f) => basename(f, '.json')).sort();
}

export async function recipeNames(name) {
  const all = await allNames();
  if (!name || name === 'all') return all;
  if (!all.includes(name)) throw new Error(`No recipe "${name}". There is: ${all.join(', ')}`);
  return [name];
}

export async function readRecipe(name) {
  const path = recipePath(name);
  return checkRecipe(JSON.parse(await readFile(path, 'utf8')), `${name}.json`);
}

export const readLibrary = async () => Promise.all((await allNames()).map(readRecipe));

/** A web page cannot list a folder, so the library keeps a list of itself. */
const listText = (names) => `${JSON.stringify(names, null, 2)}\n`;
export const writeList = async () => writeFile(LIST, listText(await allNames()));
export const listIsCurrent = async () =>
  (await readFile(LIST, 'utf8').catch(() => '')) === listText(await allNames());

export async function writeRecipe(recipe, { replace = false } = {}) {
  const path = recipePath(recipe.name);
  checkRecipe(recipe, `${recipe.name}.json`);
  await writeFile(path, formatRecipe(recipe), { flag: replace ? 'w' : 'wx' });
  await writeList();
  return path;
}
