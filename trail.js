'use strict';
// "Where to find us": the stockist list from nordic-knot.com/findus, filterable by type.
(() => {
  const list = document.querySelector('#trail-list'), filter = document.querySelector('#trail-filter');
  if (!list) return;
  const TYPES = { brew: 'Breweries', wine: 'Wineries', cafe: 'Cafés & markets', venue: 'Venues' };
  const PLACES = [
    ['8 Chains North Winery', 'Leesburg, VA', 'wine'],
    ['The Bike Lane Brewing & Cafe', 'Reston, VA', 'brew'],
    ['Bleu Frog Vineyards', 'Leesburg, VA', 'wine'],
    ['Breaux Vineyards', 'Purcellville, VA', 'wine'],
    ['Caboose Brewing Company & Tavern', 'Vienna, VA', 'brew'],
    ['Casanel Vineyards & Winery', 'Leesburg, VA', 'wine'],
    ['Capital One Park', 'Tysons, VA', 'venue'],
    ['Cobbler Mountain Cellars', 'Delaplane, VA', 'wine'],
    ['Crafted Beer & Wine Bistro', 'Ashburn, VA', 'cafe'],
    ['Dirt Farm Brewing', 'Bluemont, VA', 'brew'],
    ['EatLoco Ashbrook', 'Ashburn, VA', 'cafe'],
    ['EatLoco Halley Rise', 'Reston, VA', 'cafe'],
    ['Hawkley Brewing', 'Herndon, VA', 'brew'],
    ['Homespun Cafe', 'Berryville, VA', 'cafe'],
    ['Homespun Cafe', 'Charles Town, WV', 'cafe'],
    ['Lake Anne Brew House', 'Reston, VA', 'brew'],
    ['Lake Anne Coffee House & Wine Bar', 'Reston, VA', 'cafe'],
    ['Lark Brewing Co.', 'Aldie, VA', 'brew'],
    ['Lost River Trading Post', 'Wardensville, WV', 'cafe'],
    ['Starr Hill Charlottesville', 'Charlottesville, VA', 'brew'],
    ['Starr Hill Crozet', 'Crozet, VA', 'brew'],
    ['Starr Hill Richmond', 'Richmond, VA', 'brew'],
    ['Starr Hill Tysons Biergarten', 'Tysons, VA', 'brew'],
    ['Wolf Trap Park', 'Vienna, VA', 'venue']
  ].map(([name, town, type]) => ({ name, town, type }));
  const PICKUP = { name: 'Nordic-Knot pre-order pickup', town: 'Old Town Coffee, 315 Spring St, Herndon, VA', type: 'pickup', q: '315 Spring St, Herndon, VA' };
  let type = 'all';
  const maps = p => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.q || `${p.name}, ${p.town}`)}`;
  const row = p => `<li class="trail-row${p.type === 'pickup' ? ' is-pickup' : ''}"><span class="trail-type mono">${p.type === 'pickup' ? 'Pre-orders' : TYPES[p.type]}</span><b>${esc(p.name)}</b><span class="trail-town">${esc(p.town)}</span><a class="trail-go" href="${maps(p)}" target="_blank" rel="noopener" aria-label="Directions to ${esc(p.name)}, ${esc(p.town)} (opens Google Maps)">Directions</a></li>`;
  function render() {
    const shown = PLACES.filter(p => type === 'all' || p.type === type).sort((a, b) => a.town.localeCompare(b.town) || a.name.localeCompare(b.name));
    list.innerHTML = (type === 'all' ? row(PICKUP) : '') + shown.map(row).join('');
    filter.innerHTML = [['all', `All · ${PLACES.length}`], ...Object.entries(TYPES).map(([k, t]) => [k, `${t} · ${PLACES.filter(p => p.type === k).length}`])]
      .map(([k, t]) => `<button data-trail="${k}" aria-pressed="${k === type}">${t}</button>`).join('');
  }
  filter.addEventListener('click', e => { const b = e.target.closest('[data-trail]'); if (!b) return; type = b.dataset.trail; render(); filter.querySelector(`[data-trail="${type}"]`).focus(); replay(list, 'swap'); });
  render();
})();
