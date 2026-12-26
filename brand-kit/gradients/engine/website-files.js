// The four files the website keeps for every product, and how each is drawn. The
// website lays its own grain over them, so they are saved without any.
export const WEBSITE_FILES = [
  { file: 'hero.webp', style: 'hero', width: 2560, height: 1600 },
  { file: 'hero-tall.webp', style: 'hero', width: 1080, height: 2100 },
  { file: 'card.webp', style: 'card', width: 880, height: 1100 },
  { file: 'soft.webp', width: 240, height: 150 },
];
export const WEBSITE_QUALITY = 84;

/** Drawing options for one of them. `soft` is the raw gradient, the rest a pattern. */
export const optionsFor = ({ width, height, style }, { pattern, colours }) => ({
  width,
  height,
  grain: 0,
  ...(style ? { pattern, style, colours } : {}),
});
