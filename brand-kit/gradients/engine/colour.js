// Colour maths. Colours melt into each other in OKLab, which is built around how
// eyes judge colour, so a halfway point looks halfway and slow blends stay even.

export const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
export const toSrgb = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

/** `#RRGGBB` to sRGB values from 0 to 1. */
export function hexToSrgb(hex) {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
}

export function srgbToHex(rgb) {
  const part = (v) => Math.round(Math.min(1, Math.max(0, v)) * 255);
  return `#${rgb.map((v) => part(v).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

export function srgbToOklab(rgb) {
  const [r, g, b] = rgb.map(toLinear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** OKLab to sRGB, written into `out`. Values can fall slightly outside 0 to 1. */
export function oklabToSrgb(L, a, b, out) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  out[0] = toSrgb(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s);
  out[1] = toSrgb(-1.2684380046 * l + 2.6093474499 * m - 0.3413193965 * s);
  out[2] = toSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s);
  return out;
}

function srgbToCielab(rgb) {
  const [r, g, b] = rgb.map(toLinear);
  const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116);
  const x = f((0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047);
  const y = f(0.2126729 * r + 0.7151522 * g + 0.072175 * b);
  const z = f((0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

const RAD = Math.PI / 180;

/**
 * CIEDE2000, the print and display industry's colour difference. Around 1 is the
 * smallest step a careful eye can see with the two colours side by side.
 */
export function colourDifference(one, two) {
  const [L1, a1, b1] = srgbToCielab(one);
  const [L2, a2, b2] = srgbToCielab(two);
  const c7 = ((Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2) ** 7;
  const g = 0.5 * (1 - Math.sqrt(c7 / (c7 + 25 ** 7)));
  const p1 = a1 * (1 + g);
  const p2 = a2 * (1 + g);
  const C1 = Math.hypot(p1, b1);
  const C2 = Math.hypot(p2, b2);
  const h1 = C1 ? (Math.atan2(b1, p1) / RAD + 360) % 360 : 0;
  const h2 = C2 ? (Math.atan2(b2, p2) / RAD + 360) % 360 : 0;
  let dh = C1 * C2 ? h2 - h1 : 0;
  if (dh > 180) dh -= 360;
  if (dh < -180) dh += 360;
  let hue = h1 + h2;
  if (C1 * C2) {
    if (Math.abs(h1 - h2) > 180) hue += hue < 360 ? 360 : -360;
    hue /= 2;
  }
  const L = (L1 + L2) / 2;
  const C = (C1 + C2) / 2;
  const t =
    1 -
    0.17 * Math.cos((hue - 30) * RAD) +
    0.24 * Math.cos(2 * hue * RAD) +
    0.32 * Math.cos((3 * hue + 6) * RAD) -
    0.2 * Math.cos((4 * hue - 63) * RAD);
  const dL = (L2 - L1) / (1 + (0.015 * (L - 50) ** 2) / Math.sqrt(20 + (L - 50) ** 2));
  const dC = (C2 - C1) / (1 + 0.045 * C);
  const dH = (2 * Math.sqrt(C1 * C2) * Math.sin((dh / 2) * RAD)) / (1 + 0.015 * C * t);
  const twist =
    -2 *
    Math.sqrt(C ** 7 / (C ** 7 + 25 ** 7)) *
    Math.sin(60 * Math.exp(-(((hue - 275) / 25) ** 2)) * RAD);
  return Math.sqrt(dL * dL + dC * dC + dH * dH + twist * dC * dH);
}

/** Contrast of white words on an sRGB colour, as web accessibility rules count it. */
export function contrastWithWhite(rgb) {
  const [r, g, b] = rgb.map(toLinear);
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
}
