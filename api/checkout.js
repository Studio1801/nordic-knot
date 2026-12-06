// In-house checkout, ready to hand payment to Square.
//
// GET  /api/checkout -> { live: true|false }  (the page checks this first; no order data is sent)
// POST /api/checkout -> checks the order against catalog.js rules, then creates a Square
//                       payment link with a PICKUP fulfillment and returns { url }.
//
// Turned off until these are set in Vercel:
//   SQUARE_ACCESS_TOKEN   token with ORDERS_WRITE + PAYMENTS_WRITE (+ ITEMS_READ for /api/menu)
//   SQUARE_LOCATION_ID    the pickup location in Square
//   CHECKOUT_LIVE=true    explicit switch, so a token alone never starts taking orders
//   SQUARE_ENV=sandbox    optional, for testing against Square's sandbox
// Not yet tested against Square itself: run it in the sandbox before going live.
const crypto = require('crypto');
const NK = require('../catalog.js');

const SQUARE_VERSION = '2024-10-17';
const isLive = () => process.env.CHECKOUT_LIVE === 'true' && !!process.env.SQUARE_ACCESS_TOKEN && !!process.env.SQUARE_LOCATION_ID;
const base = () => process.env.SQUARE_ENV === 'sandbox' ? 'https://connect.squareupsandbox.com' : 'https://connect.squareup.com';

function clean(s, max) { return String(s ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max); }

// Pickup time sent to Square: 10:00 AM bakery time on the pickup day (placeholder until hours are confirmed).
function pickupAt(day) {
  const d = new Date(day);
  const guess = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 10, 0);
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: NK.RULES.timezone, hourCycle: 'h23', hour: 'numeric' })
    .formatToParts(new Date(guess)).map(x => [x.type, x.value]));
  return new Date(guess - (+parts.hour - 10) * 3600000).toISOString();
}

function buildPaymentLink(order, customer) {
  return {
    idempotency_key: crypto.randomUUID(),
    order: {
      location_id: process.env.SQUARE_LOCATION_ID,
      line_items: order.lines.map(l => ({
        name: l.name,
        variation_name: l.size === 'Each' ? undefined : l.size,
        quantity: String(l.qty),
        base_price_money: { amount: l.unit, currency: 'USD' }
      })),
      fulfillments: [{
        type: 'PICKUP',
        state: 'PROPOSED',
        pickup_details: {
          recipient: { display_name: customer.name, email_address: customer.email, phone_number: customer.phone || undefined },
          pickup_at: pickupAt(order.pickupDay),
          note: [`Pickup ${NK.fmtDay(order.pickupDay)}`, customer.note].filter(Boolean).join(' · ')
        }
      }]
    },
    pre_populated_data: { buyer_email: customer.email, buyer_phone_number: customer.phone || undefined },
    checkout_options: { ask_for_shipping_address: false }
  };
}

module.exports = async (req, res) => {
  if (req.method === 'GET') { res.status(200).json({ live: isLive() }); return; }
  if (req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); res.status(405).json({ error: 'method' }); return; }
  if (!isLive()) { res.status(503).json({ error: 'not_connected', problems: ['Online checkout isn’t switched on yet.'] }); return; }

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const pickupDay = Number(body.pickupDay);
  const v = NK.validate(body.lines, pickupDay, Date.now());
  const customer = { name: clean(body.customer?.name, 80), email: clean(body.customer?.email, 120), phone: clean(body.customer?.phone, 30), note: clean(body.customer?.note, 300) };
  if (!customer.name) v.problems.push('Please add your name.');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(customer.email)) v.problems.push('Please add a valid email.');
  if (v.problems.length) { res.status(422).json({ problems: v.problems }); return; }

  try {
    const r = await fetch(new URL('/v2/online-checkout/payment-links', base()), {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.SQUARE_ACCESS_TOKEN}`, 'Square-Version': SQUARE_VERSION, 'Content-Type': 'application/json' },
      body: JSON.stringify(buildPaymentLink({ ...v, pickupDay }, customer))
    });
    const out = await r.json();
    if (!r.ok || !out.payment_link?.url) { res.status(502).json({ problems: ['Checkout is unavailable right now. Please try again.'] }); return; }
    res.status(200).json({ url: out.payment_link.url });
  } catch {
    res.status(502).json({ problems: ['Checkout is unavailable right now. Please try again.'] });
  }
};
module.exports.buildPaymentLink = buildPaymentLink;
module.exports.pickupAt = pickupAt;
