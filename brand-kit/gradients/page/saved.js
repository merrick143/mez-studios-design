// Gradients kept in this browser. Nothing is sent anywhere.
import { checkRecipe } from '../engine/recipe.js';

const KEY = 'mez-gradients';
const sound = (entry) => {
  try {
    return Boolean(entry.id && checkRecipe(entry.recipe));
  } catch {
    return false;
  }
};

export function readSaved() {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]').filter(sound);
  } catch {
    return [];
  }
}

const write = (entries) => localStorage.setItem(KEY, JSON.stringify(entries));

/** Saving again under the same id replaces it. Newest first. */
export function save({ id, recipe, pattern }) {
  write([{ id, recipe, pattern }, ...readSaved().filter((entry) => entry.id !== id)]);
}
export const forget = (id) => write(readSaved().filter((entry) => entry.id !== id));
export const newId = () => Date.now().toString(36);

/** The one being worked on, so a reload does not lose it. */
const DRAFT = 'mez-gradient-draft';
export const keepDraft = (draft) => sessionStorage.setItem(DRAFT, JSON.stringify(draft));
export const dropDraft = () => sessionStorage.removeItem(DRAFT);
/** Without a route, whatever is there. */
export function readDraft(route) {
  try {
    const draft = JSON.parse(sessionStorage.getItem(DRAFT) ?? 'null');
    const wanted = draft && (route === undefined || draft.route === route);
    return wanted && checkRecipe(draft.recipe) ? draft : null;
  } catch {
    return null;
  }
}
