// Gives traced colours plain names, so a recipe reads "deep-blue", not "c3".
const HUES = [
  [15, 'pink'],
  [38, 'red'],
  [70, 'orange'],
  [105, 'yellow'],
  [130, 'lime'],
  [162, 'green'],
  [195, 'teal'],
  [228, 'cyan'],
  [275, 'blue'],
  [300, 'violet'],
  [325, 'purple'],
  [345, 'magenta'],
  [360, 'pink'],
];
const GREYS = [
  [0.2, 'black'],
  [0.4, 'charcoal'],
  [0.7, 'grey'],
  [0.92, 'silver'],
  [1.1, 'white'],
];
const pick = (table, value) => table.find(([limit]) => value <= limit)[1];

function nameOf([L, a, b]) {
  if (Math.hypot(a, b) < 0.025) return pick(GREYS, L);
  const hue = pick(HUES, ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360);
  if (L < 0.42) return `deep-${hue}`;
  return L > 0.86 ? `pale-${hue}` : hue;
}

/** One name per OKLab colour. Repeats get a number. */
export function nameColours(labs) {
  const seen = new Map();
  return labs.map((lab) => {
    const name = nameOf(lab);
    const count = (seen.get(name) ?? 0) + 1;
    seen.set(name, count);
    return count === 1 ? name : `${name}-${count}`;
  });
}
