// The hand-picked colours behind the pictures the website uses today. Kept so
// those pictures can be redrawn exactly, and to prove the drawings have not moved.
import { hexToSrgb, srgbToOklab } from './colour.js';

const ink = (pattern, colours, wash, rim) => ({
  pattern,
  colours: colours.split(' ').map((hex) => srgbToOklab(hexToSrgb(`#${hex}`))),
  wash: srgbToOklab(wash),
  rim,
});
const VIOLET = [0.4, 0.13, 0.72];
const COLD = [0.86, 0.97, 1];
const WARM = [1, 0.88, 0.8];

export const WEBSITE_INKS = {
  'ai-os': ink('horizon', '2b0a63 22318f 1f78c8 4fd0f2 86f1ff e4fcff', VIOLET, COLD),
  'context-engine': ink('rings', '231cae 4a1590 a8327f f0716a ff9f88 ffe3d3', VIOLET, WARM),
  'ads-factory': ink('flutes', '3f1fb0 8a3bd6 c65fe0 f3b9f6 9ff5ee 6fffe9', VIOLET, COLD),
  'claude-code-os': ink('steps', '00423f 058a82 18bfb0 66f7e8 d9d96c f4f2b8', VIOLET, COLD),
  'organic-content-os': ink('petals', '8d0b33 f0054f f2603e f2a052 fbc89a fde6da', VIOLET, WARM),
};
