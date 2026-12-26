// What to call a gradient, and which product it belongs to.
export const PATTERN_NAMES = {
  horizon: 'Horizon',
  rings: 'Rings',
  flutes: 'Flutes',
  steps: 'Steps',
  petals: 'Petals',
};

/** Olli named this one AI Ads Factory on 26 December 2026. The register still has the old name. */
const RENAMED = { 'ai-ads-system': 'AI Ads Factory' };
const named = (product) => ({
  ...product,
  publicName: RENAMED[product.slug] ?? product.publicName,
});

/** Products come from the brand kit's own register, never from a copy here. */
export async function readProducts() {
  const response = await fetch(new URL('../../registry/products.json', import.meta.url));
  if (!response.ok) throw new Error('The product register did not load');
  const { products } = await response.json();
  return new Map(products.map((product) => [product.gradientId, named(product)]));
}

export const titleOf = (recipe, products) =>
  products.get(recipe.replaces)?.publicName ?? recipe.replaces ?? recipe.name;

/** Safe for a file name: letters, numbers and dashes. */
export const slugOf = (text) =>
  text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'gradient';
