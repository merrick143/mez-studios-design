#!/usr/bin/env node
// The gradient system from the command line. Run `node cli.js` for the commands.
import { mkdir } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compose, randomColours } from './engine/compose.js';
import { PATTERNS, STYLES } from './engine/patterns/index.js';
import { WEBSITE_INKS } from './engine/website-colours.js';
import { optionsFor, WEBSITE_FILES, WEBSITE_QUALITY } from './engine/website-files.js';
import { check, checkEverything } from './node/check.js';
import { compare } from './node/compare.js';
import { readLibrary, readRecipe, recipeNames, writeList, writeRecipe } from './node/library.js';
import { renderToFile } from './node/render.js';
import { tracePicture } from './node/trace-picture.js';

const HELP = `node cli.js <command>

  render <recipe|all> <width>x<height>   One picture. Any size.
      pattern=horizon|rings|flutes|steps|petals   style=card|hero
      grain=1   type=png|webp|jpg   fit=stretch|crop   density=1   deep=no|yes
  export <recipe>                        The four files the website needs.
      pattern=…   colours=website|gradient
  new <name>                             A new recipe from a few colours.
      colours=#1B1464,#5B2BD9,#F7A8FF   seed=1
  trace <picture> <name>                 A new recipe from a picture, or an MZ-G id.
      blobs=9   colours=8   attempts=20
  match [recipe]                         How close each one is to its original.
  check [recipe|patterns]                Every test. Nothing named runs them all.
  list                                   Rebuild recipes/index.json after adding one.

Pictures go in out/, which git ignores. Add replace=yes to write over a recipe.`;

const HERE = fileURLToPath(new URL('.', import.meta.url));
const OUT = join(HERE, 'out');
const say = (text) => process.stdout.write(`${text}\n`);
const from = (path) => relative(process.cwd(), path);

const words = process.argv.slice(2);
const settings = Object.fromEntries(
  words
    .filter((w) => w.includes('='))
    .map((w) => {
      const [key, ...rest] = w.replace(/^--/, '').split('=');
      return [key, rest.join('=')];
    }),
);
const [command, ...names] = words.filter((w) => !w.includes('='));
const replace = settings.replace === 'yes';

function numberSetting(key, fallback, low, high) {
  const value = Number(settings[key] ?? fallback);
  if (!(value >= low && value <= high)) throw new Error(`${key} must be from ${low} to ${high}`);
  return value;
}

function choice(key, options, fallback) {
  const value = settings[key] ?? fallback;
  if (value !== undefined && !options.includes(value)) {
    throw new Error(`${key} must be one of: ${options.join(', ')}`);
  }
  return value;
}
const patternSetting = (fallback) => choice('pattern', Object.keys(PATTERNS), fallback);

async function save(recipe, path, options) {
  const { size } = await renderToFile(recipe, path, options);
  say(
    `${from(path)}  ${size > 1e6 ? `${(size / 1e6).toFixed(1)} MB` : `${Math.ceil(size / 1e3)} KB`}`,
  );
}

async function renderCommand([name, size = '3840x2160']) {
  if (!name) throw new Error('Say which recipe, or all');
  const [width, height] = (/^(\d+)x(\d+)$/.exec(size) ?? []).slice(1).map(Number);
  if (!width || !height) throw new Error('Size must look like 3840x2160');
  const pattern = patternSetting();
  const style = choice('style', STYLES, 'card');
  const options = {
    width,
    height,
    pattern,
    style,
    grain: numberSetting('grain', 1, 0, 3),
    density: numberSetting('density', 1, 0.5, 4),
    fit: choice('fit', ['stretch', 'crop'], 'stretch'),
    deep: settings.deep === 'yes',
  };
  await mkdir(OUT, { recursive: true });
  const drawing = pattern ? `-${pattern}-${style}` : '';
  for (const recipe of await recipeNames(name)) {
    const file = `${recipe}${drawing}-${width}x${height}.${settings.type ?? 'png'}`;
    await save(await readRecipe(recipe), join(OUT, file), options);
  }
}

/** A product on the website starts with the pattern and colours it has there. */
async function exportCommand([name]) {
  if (!name) throw new Error('Say which recipe');
  await recipeNames(name);
  const onSite = WEBSITE_INKS[name];
  const pattern = patternSetting(onSite?.pattern);
  if (!pattern) throw new Error('Say which pattern, like pattern=horizon');
  const own = onSite?.pattern === pattern;
  const source = choice('colours', ['website', 'gradient'], own ? 'website' : 'gradient');
  if (source === 'website' && !own) throw new Error(`The website has no ${pattern} for ${name}`);
  const colours = source === 'website' ? name : undefined;
  const folder = join(OUT, `${name}-${pattern}`);
  await mkdir(folder, { recursive: true });
  const recipe = await readRecipe(name);
  for (const each of WEBSITE_FILES) {
    const options = { ...optionsFor(each, { pattern, colours }), quality: WEBSITE_QUALITY };
    await save(recipe, join(folder, each.file), options);
  }
}

async function newCommand([name]) {
  if (!name) throw new Error('Say what to call it');
  const seed = Math.round(numberSetting('seed', 1, 0, 999999));
  const colours = settings.colours?.split(',').map((hex) => (hex[0] === '#' ? hex : `#${hex}`));
  const layouts = (await readLibrary()).filter((recipe) => recipe.replaces);
  const recipe = compose({ name, colours: colours ?? randomColours(4, seed), seed, layouts });
  say(from(await writeRecipe(recipe, { replace })));
}

async function traceCommand([picture, name]) {
  if (!picture || !name) throw new Error('Say which picture to trace and what to call the recipe');
  const blobs = numberSetting('blobs', 9, 2, 20);
  const { recipe, mismatches } = await tracePicture(picture, {
    name,
    blobs,
    palette: numberSetting('colours', 8, 2, blobs + 1),
    attempts: numberSetting('attempts', 20, 1, 20),
  });
  const best = mismatches.slice(0, 5).map((v) => v.toFixed(2));
  say(`${from(await writeRecipe(recipe, { replace }))}  best attempts: ${best.join(', ')}`);
}

async function matchCommand([name]) {
  say('Colour difference from the original (1 is the smallest visible step)');
  for (const recipe of await recipeNames(name)) {
    const data = await readRecipe(recipe);
    if (!data.replaces) continue;
    const { average, most, worst } = await compare(data);
    const cells = [average, most, worst].map((v) => v.toFixed(2).padStart(6));
    say(`${recipe.padEnd(20)} average ${cells[0]}   95% under ${cells[1]}   worst ${cells[2]}`);
  }
}

function report(title, results) {
  say(title);
  for (const { text, pass } of results) {
    say(`  ${pass ? 'pass' : 'FAIL'}  ${text}`);
    if (!pass) process.exitCode = 1;
  }
}

async function checkCommand([name]) {
  if (!name || name === 'patterns') report('whole system', await checkEverything());
  if (name === 'patterns') return;
  for (const recipe of await recipeNames(name)) {
    report(recipe, await check(await readRecipe(recipe)));
  }
}

async function listCommand() {
  await writeList();
  say(`${(await recipeNames()).length} recipes listed`);
}

const commands = {
  render: renderCommand,
  export: exportCommand,
  new: newCommand,
  trace: traceCommand,
  match: matchCommand,
  check: checkCommand,
  list: listCommand,
};
try {
  if (!command) say(HELP);
  else if (!commands[command]) throw new Error(`There is no "${command}" command.\n\n${HELP}`);
  else await commands[command](names);
} catch (error) {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
}
