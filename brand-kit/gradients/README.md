# Gradients

One system draws every Mez gradient and pattern, at any size, from short recipes.

- 33 gradients. Each one is a recipe that matches its original picture.
- Five patterns: Horizon, Rings, Flutes, Steps and Petals. Any gradient works in any pattern.
- One engine. The page and the command line make the same pictures, pixel for pixel.

## The page

Open [design.mez.studio/brand-kit/gradients](https://design.mez.studio/brand-kit/gradients/), or run the local server and open `/brand-kit/gradients/`:

```bash
.venv/bin/python brand-kit/server.py --port 8914
```

- Look through the library, plain or in any pattern.
- Start a new gradient from a few colours, or open a picture and it is redrawn as a recipe.
- Change colours, move shapes, and see it on cards, heroes and app icons.
- Get the files: the four website pictures in a zip, or one PNG at any size.

Library gradients never change here. Editing one makes a copy. Your copies are saved in your own browser only, so download the recipe of anything worth keeping.

The website zip needs Chrome or Edge, because Safari cannot save WebP.

## The commands

Needs Node 22 or later. Run these inside `brand-kit/gradients/`:

```bash
npm ci
node cli.js                                    # every command and setting
node cli.js render ai-os 3840x2160             # one picture, any size
node cli.js render mz-g07 1080x1350 pattern=petals
node cli.js export ai-os                       # the four files the website needs
node cli.js new dusk colours=#1B1464,#5B2BD9,#F7A8FF
node cli.js check                              # every test, about three minutes
```

Pictures go in `out/`, which Git ignores. Never commit renders.

## A recipe

A recipe is one small file in `recipes/`:

```json
{
  "name": "dusk",
  "colours": { "navy": "#1B1464", "violet": "#5B2BD9", "pink": "#F7A8FF" },
  "background": "navy",
  "blobs": [
    { "colour": "violet", "at": [30, 40], "size": [90, 60], "turn": 20, "soft": 80 },
    { "colour": "pink", "at": [75, 20], "size": [50, 40], "turn": 0, "soft": 60 }
  ],
  "flow": 0,
  "clean": 30,
  "grain": { "amount": 35, "size": 1 },
  "seed": 1
}
```

- `blobs` are soft shapes, painted in order, so the last one is on top.
- `at` is the middle and `size` is the width and height, as a percentage of the picture. `turn` is in degrees.
- `soft`: 5 is a crisp edge, 100 is a full fade.
- `flow` bends the shapes. `clean` keeps blends from going grey.
- `replaces` names the original (an MZ-G ID) that the recipe redraws. New gradients leave it out.

## Add one to the library

1. Make it on the page and copy its recipe, or use `node cli.js new` or `trace`.
2. Save it in `recipes/`.
3. Run `node cli.js list`, then `node cli.js check <name>`.
4. Commit the recipe. It stays research until Olli approves it.

## What decides what

| Question | Answer lives in |
| --- | --- |
| What an original looks like | `../gradient-library/source-masters/` |
| Which gradient belongs to which product, and its name | `../registry/products.json` |
| How a gradient is drawn | `recipes/` |
| The pattern and colours the website uses now | `engine/website-colours.js` |

AI Ads Factory is still called AI Ads System in the register. The page shows the new name, set in `page/names.js`, until the register changes.

`reference/website/` holds copies of the website's current pattern pictures. The check uses them to prove the patterns still draw the same.

## Where things are

```text
engine/      the drawing code, shared by the page and the commands
node/        files, tracing and checks for the command line
page/        the browser page
recipes/     one file per gradient, plus index.json for the page
reference/   the website pictures the check compares against
```
