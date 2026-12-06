// Nordic-Knot menu and pickup rules, shared by the page (window.NK) and the
// server checkout (require('./catalog.js')). Edit the RULES block once the
// bakery confirms its real pickup day, cutoff time and lead times.
(function (root) {
  'use strict';

  const RULES = {
    timezone: 'America/New_York',
    pickupWeekday: 6,            // Saturday (sample: Square's pickup bar also shows Wednesday 9-5)
    cutoffHour: 23,              // order by 11:59 PM on the cutoff day (sample)
    cutoffMinute: 59,
    defaultLeadDays: 3,          // "minimum of 3 days advance notice" (live store)
    saturdaysShown: 4,
    location: {
      name: 'Old Town Coffee',
      spot: 'Nordic-Knot pickup cabinet',
      address: '315 Spring St, Herndon, VA'
    },
    pickupHours: null,           // unknown: confirm with the bakery
    email: 'info@nordic-knot.com',
    confirmed: { pickupDay: false, cutoffTime: false, boardLeadDays: false, pickupHours: false }
  };

  const knotSizes = [
    ['Regular 4-Pack', 2800, 4], ['Regular 8-Pack', 5600, 8], ['Regular 12-Pack', 8400, 12],
    ['Regular 16-Pack', 10400, 16], ['Regular 24-Pack', 15600, 24], ['Small 12-Pack', 6000, 12],
    ['Small 24-Pack', 12000, 24], ['Mini 30-Pack', 9000, 30]
  ];
  const croissantSizes = [];
  for (const [flavor, label] of [['Regular', 'Regular'], ['Chocolate', 'Chocolate'], ['Mixed', 'Mixed']]) {
    for (const [n, cents] of [[4, 2800], [8, 5600], [12, 8400]]) croissantSizes.push([`${n}-Pack ${label}`, cents, n]);
  }
  const one = cents => [['Each', cents, 1]];

  // [id, category, name, description, lead days, photo, Square item no., Square name, sizes, sizes confirmed?]
  const PRODUCTS = [
    ['salt', 'knots', 'Traditional Nordic-Knot', 'The signature salted knot. Vegan.', 3, 'salted', 78, 'Traditional Nordic-Knot Pretzel', knotSizes, true],
    ['variety', 'knots', 'Pretzel Variety Pack', 'Baker’s choice of salted, Cinnamon Sugar, Everything and Cheese-topped pretzels.', 3, 'variety-basket-1200', 80, 'Nordic-Knot Pretzel Variety Pack', knotSizes, false],
    ['croissant', 'knots', 'Pretzel Croissants', 'Flaky, scratch-made pastry with a pretzel finish. Plain sesame, chocolate and salt, or mixed. Baked one day a week.', 3, 'croissant', 84, 'Pretzel Croissants (Plain or Chocolate)', croissantSizes, true],
    ['unsalted', 'knots', 'Traditional Nordic-Knot, Unsalted', 'The classic knot without the salt topping. Good for freezing and reheating. Vegan.', 3, '', 79, 'Traditional Nordic-Knot Pretzel, Unsalted', knotSizes, false],
    ['dogs', 'knots', 'Pretzel Dogs', 'All-beef hot dogs wrapped in pretzel dough and topped with sesame.', 3, '', 81, 'Pretzel Dogs', knotSizes, false],
    ['braid', 'boards', 'Large Pretzel Braid', 'A gift-boxed, hand-shaped braid for the table.', 3, '', 7, 'Braid - Large', one(2800), true],
    ['everything', 'boards', 'Everything Pretzel Braid', 'Gift-boxed braid topped with Nordic-Knot’s Everything seasoning.', 3, 'braid', 89, 'Everything Pretzel - Braid', one(2800), true],
    ['cinnamon', 'boards', 'Cinnamon Sugar Pretzel Braid', 'A large braid filled with cinnamon sugar. Dip sold separately.', 3, '', 90, 'Cinnamon Sugar Pretzel - Braid', one(2800), true],
    ['salmon', 'boards', 'Nordic Smoked Salmon with Everything Braid', 'Smoked salmon, whipped cream cheese, capers and fresh vegetables. Serves 3 to 5.', 7, 'salmon', 106, 'Nordic Smoked Salmon with Everything Braid Platter', one(9600), true],
    ['char', 'boards', 'Charcuterie with Pretzel Braid', 'Cured meats, cheeses, fruit, olives, vegetables and dips, with a large braid. Serves 3 to 8.', 7, 'charcuterie', 77, 'Charcuterie Pretzel Braid', one(15900), true],
    ['minis', 'boards', 'Charcuterie with Mini Pretzels', 'A charcuterie spread with eight signature mini knots. Serves 3 to 8.', 7, '', 122, 'Charcuterie Mini Pretzels', one(15900), true],
    ['party', 'gifts', 'Pretzel Party Box', 'A decorative braid and a baker’s assortment of knots in mixed sizes. Suggested for up to 20.', 3, 'party', 6, 'Pretzel Party Box', one(15900), true],
    ['gift', 'gifts', 'Scandinavian SORT GIPT Box', 'Signature pretzels and a sample of best-selling dips in a gift box.', 3, 'gift', 150, 'Scandinavian SORT GIPT Box', one(7900), true],
    ['sauce', 'dips', 'Awesome Sauce', 'Creamy cheddar with whole grain mustard, Worcestershire sauce and cayenne. Half pint.', 3, 'sauce', 121, 'Awesome Sauce', one(700), true],
    ['mustard', 'dips', 'House Mustard', 'Nordic-Knot’s signature whole grain and yellow mustard. Half pint.', 3, '', 53, 'Mustard', one(700), true],
    ['beer', 'dips', 'Beer Cheese', 'Thick, spreadable Carr Valley beer cheese. Half pint.', 3, '', 10, 'Beer Cheese', one(700), true],
    ['brown', 'dips', 'Brown Sugar Cinnamon Cream Cheese', 'Whipped cream cheese for a Cinnamon Sugar pretzel or braid. Half pint.', 3, '', 91, 'Brown Sugar and Cinnamon Cream Cheese', one(700), true],
    ['whipped', 'dips', 'Plain Whipped Cream Cheese', 'A classic for pretzels and braids. Half pint.', 3, '', 50, 'Whipped Cream Cheese (plain)', one(600), true],
    ['cranberry', 'dips', 'Cranberry Honey Dijon', 'Sweet and a little spicy. Blended at the bakery.', 3, '', 140, 'Cranberry Honey Dijon', one(700), true]
  ].map(([id, cat, name, desc, lead, img, sq, squareName, sizes, sizesConfirmed]) => ({
    id, cat, name, desc, lead, img, sq, squareName, sizesConfirmed,
    sizes: sizes.map(([label, cents, count]) => ({ label, cents, count }))
  }));

  const DAY = 86400000;
  const byId = id => PRODUCTS.find(p => p.id === id);

  // Offset (ms) between UTC and the bakery's wall clock at a given instant.
  function zoneOffset(ms) {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
      timeZone: RULES.timezone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric',
      hour: 'numeric', minute: 'numeric', second: 'numeric'
    }).formatToParts(new Date(ms)).map(x => [x.type, x.value]));
    const wall = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
    return wall - Math.floor(ms / 1000) * 1000;
  }
  // Bakery wall-clock time -> real instant.
  function wallToInstant(y, m, d, h, min) {
    const guess = Date.UTC(y, m, d, h, min);
    let t = guess - zoneOffset(guess);
    t = guess - zoneOffset(t);
    return t;
  }
  // A pickup date is a UTC-midnight timestamp standing for that calendar day at the bakery.
  function bakeryToday(now) {
    const o = zoneOffset(now);
    const wall = new Date(now + o);
    return Date.UTC(wall.getUTCFullYear(), wall.getUTCMonth(), wall.getUTCDate());
  }
  function cutoff(pickupDay, leadDays) {
    const d = new Date(pickupDay - leadDays * DAY);
    return wallToInstant(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), RULES.cutoffHour, RULES.cutoffMinute) + 59999;
  }
  const leadOf = items => Math.max(RULES.defaultLeadDays, ...items.map(p => p.lead));
  const canMake = (p, pickupDay, now) => now <= cutoff(pickupDay, p.lead);

  // Next pickup days whose basic cutoff hasn't passed.
  function pickupDays(now, count = RULES.saturdaysShown) {
    const today = bakeryToday(now);
    const out = [];
    for (let i = 0; out.length < count && i < 400; i++) {
      const day = today + i * DAY;
      if (new Date(day).getUTCDay() !== RULES.pickupWeekday) continue;
      if (now <= cutoff(day, RULES.defaultLeadDays)) out.push(day);
    }
    return out;
  }
  // First pickup day every item in the list can make.
  function earliestFor(items, now) {
    const today = bakeryToday(now);
    for (let i = 0; i < 400; i++) {
      const day = today + i * DAY;
      if (new Date(day).getUTCDay() !== RULES.pickupWeekday) continue;
      if (items.every(p => canMake(p, day, now)) && now <= cutoff(day, RULES.defaultLeadDays)) return day;
    }
    return null;
  }

  // Checks an order the same way on the page and on the server.
  // lines: [{id, size, qty}], pickupDay: UTC-midnight ms
  function validate(lines, pickupDay, now) {
    const problems = [];
    const priced = [];
    if (!Array.isArray(lines) || !lines.length) problems.push('The order is empty.');
    for (const l of lines || []) {
      const p = byId(l?.id);
      const size = p?.sizes[l?.size];
      const qty = Number(l?.qty);
      if (!p || !size) { problems.push('An item is no longer on the menu.'); continue; }
      if (!Number.isInteger(qty) || qty < 1 || qty > 49) { problems.push(`Check the quantity for ${p.name}.`); continue; }
      if (!canMake(p, pickupDay, now)) problems.push(`${p.name} can't be ready by then. The earliest pickup is ${fmtDay(earliestFor([p], now))}.`);
      priced.push({ id: p.id, name: p.name, size: size.label, sizeIndex: l.size, qty, unit: size.cents, total: size.cents * qty, sq: p.sq });
    }
    if (new Date(pickupDay).getUTCDay() !== RULES.pickupWeekday) problems.push('Pickup has to be on a Saturday.');
    return { ok: !problems.length, problems, lines: priced, subtotal: priced.reduce((a, l) => a + l.total, 0) };
  }

  const fmtDay = (day, opts = { weekday: 'short', month: 'short', day: 'numeric' }) =>
    day == null ? 'a later date' : new Date(day).toLocaleDateString('en-US', { timeZone: 'UTC', ...opts });
  const fmtMoney = c => '$' + (c % 100 ? (c / 100).toFixed(2) : String(c / 100));

  const NK = { RULES, PRODUCTS, DAY, byId, cutoff, canMake, leadOf, pickupDays, earliestFor, bakeryToday, validate, fmtDay, fmtMoney };
  if (typeof module === 'object' && module.exports) module.exports = NK;
  else root.NK = NK;
})(typeof window !== 'undefined' ? window : globalThis);
