// Reads Nordic-Knot's live item names and prices from the Square Catalog API.
// Needs SQUARE_ACCESS_TOKEN (read-only ITEMS_READ is enough) set in Vercel.
// Without it, the site keeps its built-in menu.
const SQUARE_VERSION = '2024-10-17';

function priceRange(variations = []) {
  const amounts = variations
    .map(v => v?.item_variation_data?.price_money?.amount)
    .filter(a => Number.isFinite(a));
  if (!amounts.length) return null;
  return { min: Math.min(...amounts), max: Math.max(...amounts) };
}

async function listItems(token, base) {
  const items = [];
  let cursor;
  do {
    const url = new URL('/v2/catalog/list', base);
    url.searchParams.set('types', 'ITEM');
    if (cursor) url.searchParams.set('cursor', cursor);
    const r = await fetch(url, {
      headers: { Authorization: `Bearer ${token}`, 'Square-Version': SQUARE_VERSION, Accept: 'application/json' }
    });
    if (!r.ok) throw new Error(`Square responded ${r.status}`);
    const body = await r.json();
    for (const o of body.objects ?? []) {
      if (o.is_deleted || o.item_data?.is_archived) continue;
      const range = priceRange(o.item_data?.variations);
      if (!range) continue;
      items.push({ id: o.id, name: o.item_data.name, ...range });
    }
    cursor = body.cursor;
  } while (cursor);
  return items;
}

module.exports = async (req, res) => {
  const token = process.env.SQUARE_ACCESS_TOKEN;
  if (!token) {
    res.status(503).json({ error: 'not_connected' });
    return;
  }
  const base = process.env.SQUARE_ENV === 'sandbox'
    ? 'https://connect.squareupsandbox.com'
    : 'https://connect.squareup.com';
  try {
    const items = await listItems(token, base);
    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=3600');
    res.status(200).json({ items, updated: new Date().toISOString() });
  } catch (e) {
    res.status(502).json({ error: 'square_unavailable' });
  }
};

module.exports.priceRange = priceRange;
