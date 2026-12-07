'use strict';
// Events & Gifting: size high-ticket items to a headcount, add dips and extras
// in one step, and route big or custom events to the bakery.
// Uses the shared menu and order helpers from catalog.js and site.js.
(() => {
  const grid = document.querySelector('#event-grid');
  if (!grid) return;
  const builder = document.querySelector('#builder-dialog'), builderBody = document.querySelector('#builder-body');
  const inquiry = document.querySelector('#inquiry-dialog'), inquiryForm = document.querySelector('#inquiry-form');
  const hcNum = document.querySelector('#hc-num'), hcRange = document.querySelector('#hc-range');
  const BIG = 60;
  let guests = 20, open = null; // open = builder state

  const regularPacks = p => p.sizes.map((s, i) => ({ ...s, i })).filter(s => /^Regular/.test(s.label));
  const EVENTS = [
    { id: 'party', feeds: 'Feeds 15–20', unit: ['box', 'boxes'], tag: 'Crowd favorite',
      fit: n => ({ qty: Math.ceil(n / 20) }),
      addons: [['mustard', 'box'], ['sauce', 'box'], ['beer'], ['cranberry'], ['braid']],
      tip: 'The bakery suggests at least one tub each of house mustard and Awesome Sauce with every party box.' },
    { id: 'char', feeds: 'Serves 3–8', unit: ['board', 'boards'],
      fit: n => ({ qty: Math.ceil(n / 8) }),
      addons: [['braid'], ['everything'], ['mustard']],
      tip: 'Dips come on the board. An extra braid helps a hungrier crowd.' },
    { id: 'salmon', feeds: 'Serves 3–5', unit: ['platter', 'platters'],
      fit: n => ({ qty: Math.ceil(n / 5) }),
      addons: [['whipped', 'unit'], ['everything'], ['cranberry']],
      tip: 'Extra whipped cream cheese keeps the braid company.' },
    { id: 'dogs', feeds: 'One per guest', unit: ['pack', 'packs'],
      fit: (n, p) => { const packs = regularPacks(p); const s = packs.find(s => s.count >= n) || packs[packs.length - 1]; return { size: s.i, qty: Math.ceil(n / s.count) }; },
      addons: [['sauce', 'dozen'], ['mustard', 'dozen'], ['beer']],
      tip: 'Awesome Sauce was made for pretzel dogs. We’ve suggested a tub per dozen.' },
    { id: 'gift', feeds: 'Gift-ready', unit: ['box', 'boxes'], gift: true,
      fit: () => ({ qty: 1 }),
      addons: [['brown'], ['cranberry'], ['braid']],
      tip: 'Already comes with a sample of best-selling dips. Add a full tub of a favorite.' }
  ];

  const P = id => byId(id);
  const plural = (n, [one, many]) => `${n} ${n === 1 ? one : many}`;
  const live = e => !P(e.id).hidden;
  const goodFit = () => guests > BIG ? null : guests <= 8 ? 'char' : 'party';
  const readyFrom = ids => earliestFor(ids.map(P), now());

  function plan(e) {
    const p = P(e.id), f = e.fit(guests, p), size = f.size ?? 0;
    const unitCents = p.sizes[size].cents;
    return { size, qty: Math.min(49, f.qty), total: unitCents * f.qty, label: p.sizes.length > 1 ? p.sizes[size].label : '' };
  }

  // ---------- cards ----------
  function renderCards() {
    const fit = goodFit();
    grid.innerHTML = EVENTS.filter(live).map((e, i) => {
      const p = P(e.id), pl = plan(e);
      const img = p.img ? `<img src="assets/${p.img}.webp" alt="" loading="lazy">` : `<div class="no-image" aria-hidden="true"><img src="assets/knot-white.svg" alt="" width="72" height="54"><span>${esc(p.name)}</span></div>`;
            const ready = readyFrom([e.id]);
      return `<article class="event-card${fit === e.id ? ' is-fit' : ''}" style="--i:${i}">
        <div class="event-photo">${img}${fit === e.id ? `<span class="event-ribbon">Good fit for ${guests}</span>` : e.tag ? `<span class="event-ribbon soft">${e.tag}</span>` : ''}</div>
        <div class="event-body">
          <div class="event-badges"><span>${e.feeds}</span><span>${p.lead > RULES.defaultLeadDays ? 'Needs a week' : `${p.lead} days’ notice`}</span></div>
          <h3>${esc(p.name)}</h3>
          <p>${esc(p.desc)}</p>
          <dl class="event-spec">
            ${e.gift ? '' : `<div><dt>For ${guests} guests</dt><dd>${plural(pl.qty, e.unit)}${pl.label ? ` · ${pl.label.replace('Regular ', '')}` : ''}</dd></div>`}
            <div class="is-total"><dt>Total</dt><dd>${fmtMoney(pl.total)}</dd></div>
            <div><dt>Ready from</dt><dd>${fmtDay(ready)}</dd></div>
          </dl>
          <button class="button ${fit === e.id ? 'primary' : 'secondary'} event-build" data-build="${e.id}">${e.gift ? 'Make it a gift' : 'Build it'}</button>
        </div>
      </article>`;
    }).join('');
    document.querySelector('.event-custom')?.classList.toggle('is-fit', guests > BIG);
  }

  function setGuests(n) {
    guests = Math.max(5, Math.min(80, n));
    hcNum.textContent = guests >= 80 ? '80+' : guests;
    hcRange.value = guests;
    hcRange.style.setProperty('--fill', ((guests - 5) / 75 * 100) + '%');
    document.querySelectorAll('[data-hc-set]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.hcSet === guests || (b.dataset.hcSet === '60' && guests >= 60))));
    const occ = document.querySelector('#hc-occasion');
    if (occ) { const t = guests <= 10 ? 'A family table' : guests <= 25 ? 'A proper party' : guests <= 55 ? 'An office spread' : 'A full event, so talk to the bakery'; if (occ.textContent !== t) { occ.textContent = t; replay(occ, 'tick'); } }
    replay(hcNum, 'tick');
    renderCards();
  }

  // ---------- builder ----------
  function openBuilder(id) {
    const e = EVENTS.find(x => x.id === id), p = P(id), pl = plan(e);
    const unitsFor = basis => basis === 'box' || basis === 'unit' ? pl.qty : basis === 'dozen' ? Math.max(1, Math.ceil((p.sizes[pl.size].count * pl.qty) / 12)) : 0;
    open = {
      e, size: pl.size, qty: pl.qty,
      extras: e.addons.map(([aid, basis]) => ({ id: aid, rec: !!basis, qty: basis ? unitsFor(basis) : 0 })).filter(x => !P(x.id).hidden)
    };
    renderBuilder(true);
    builder.showModal();
  }
  function lines() {
    const out = [{ id: open.e.id, size: open.size, qty: open.qty }];
    open.extras.forEach(x => { if (x.qty > 0) out.push({ id: x.id, size: 0, qty: x.qty }); });
    return out;
  }
  const lineTotal = () => lines().reduce((a, l) => a + P(l.id).sizes[l.size].cents * l.qty, 0);
  function readyNote() {
    const ids = [...new Set([...lines().map(l => l.id), ...Object.keys(cart).map(k => k.split(':')[0])])];
    const first = readyFrom(ids);
    if (chosen != null && chosen >= first) return `Ready for your pickup on <b>${fmtDay(chosen)}</b>.`;
    return `Earliest pickup with this: <b>${fmtDay(first)}</b>. We’ll move your order’s date there.`;
  }
  function renderBuilder(first = false) {
    const { e } = open, p = P(e.id), size = p.sizes[open.size];
    const sizes = p.sizes.length > 1 ? `<label class="b-field"><span>Size</span><select data-b-size>${regularPacks(p).map(s => `<option value="${s.i}"${s.i === open.size ? ' selected' : ''}>${esc(s.label)} · ${fmtMoney(s.cents)}</option>`).join('')}</select>${p.sizesConfirmed ? '' : `<small>Pack sizes copied from the Traditional knot <span class="sample-tag">sample</span></small>`}</label>` : '';
    const extras = open.extras.map((x, i) => {
      const a = P(x.id), on = x.qty > 0;
      return `<li class="b-extra${on ? ' is-on' : ''}">
        <button class="b-toggle" data-b-toggle="${i}" aria-pressed="${on}"><span class="b-check" aria-hidden="true"></span><span><b>${esc(a.name)}</b><small>${fmtMoney(a.sizes[0].cents)}${x.rec ? ' · suggested' : ''}</small></span></button>
        <div class="quantity b-qty"${on ? '' : ' hidden'}><button data-b-extra="${i}" data-d="-1" aria-label="One fewer ${esc(a.name)}">−</button><b>${x.qty}</b><button data-b-extra="${i}" data-d="1" aria-label="One more ${esc(a.name)}">+</button></div>
      </li>`;
    }).join('');
    builderBody.innerHTML = `
      <div class="b-photo">${p.img ? `<img src="assets/${p.img}.webp" alt="">` : `<div class="no-image" aria-hidden="true"><img src="assets/knot.svg" alt="" width="80" height="60"></div>`}<span class="b-feeds">${e.feeds}</span></div>
      <div class="b-main">
        <p class="mono kicker">${e.gift ? 'MAKE IT A GIFT' : `FOR ${guests >= 80 ? '80+' : guests} GUESTS`}</p>
        <h2 id="builder-title">${esc(p.name)}</h2>
        <p class="b-desc">${esc(p.desc)}</p>
        ${sizes}
        <div class="b-field b-main-qty"><span>How many ${e.unit[1]}</span><div class="quantity"><button data-b-qty="-1" aria-label="One fewer">−</button><b>${open.qty}</b><button data-b-qty="1" aria-label="One more"${open.qty >= 49 ? ' disabled' : ''}>+</button></div><span class="b-sub">${fmtMoney(size.cents * open.qty)}</span></div>
        <h3 class="b-h">Add the extras</h3>
        <p class="b-tip">${esc(e.tip)}</p>
        <ul class="b-extras">${extras}</ul>
        <p class="b-ready">${readyNote()}</p>
        <div class="b-foot"><span class="b-total"><small>Total</small><b id="b-total">${fmtMoney(lineTotal())}</b></span><button class="button primary" data-b-add>Add to order</button></div>
      </div>`;
    if (!first) { const t = builderBody.querySelector('#b-total'); t._v = renderBuilder.lastTotal; countTo(t, lineTotal()); }
    renderBuilder.lastTotal = lineTotal();
  }

  function addAll(btn) {
    const ls = lines(), box = btn.getBoundingClientRect();
    for (const l of ls) { const k = `${l.id}:${l.size}`; cart[k] = Math.min(49, (cart[k] || 0) + l.qty); }
    const before = chosen;
    renderCounts.hold = !reduceMotion();
    const moved = settleDate(); save(); renderAll();
    const p = P(open.e.id), extras = ls.length - 1;
    closeDialog(builder);
    setTimeout(() => {
      if (!flyToOrder({ getBoundingClientRect: () => box }, p.img ? `assets/${p.img}.webp` : '')) renderCounts.hold = false;
    }, reduceMotion() ? 0 : 220);
    flash(`Added ${p.name}${extras ? ` and ${plural(extras, ['extra', 'extras'])}` : ''} for ${fmtDay(chosen)}.${moved || before !== chosen ? ' Pickup moved so everything can be ready.' : ''}`);
  }

  // ---------- events ----------
  document.addEventListener('click', ev => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.hc) setGuests(guests + +b.dataset.hc);
    else if (b.dataset.hcSet) setGuests(+b.dataset.hcSet);
    else if (b.dataset.build) openBuilder(b.dataset.build);
    else if (b.hasAttribute('data-inquiry')) openInquiry();
    else if (open && builder.contains(b)) {
      if (b.dataset.bQty) { open.qty = Math.max(1, Math.min(49, open.qty + +b.dataset.bQty)); renderBuilder(); builderBody.querySelector(`[data-b-qty="${b.dataset.bQty}"]`)?.focus(); }
      else if (b.dataset.bToggle) { const x = open.extras[+b.dataset.bToggle]; x.qty = x.qty ? 0 : 1; renderBuilder(); builderBody.querySelector(`[data-b-toggle="${b.dataset.bToggle}"]`)?.focus(); }
      else if (b.dataset.bExtra) { const x = open.extras[+b.dataset.bExtra]; x.qty = Math.max(0, Math.min(49, x.qty + +b.dataset.d)); renderBuilder(); (builderBody.querySelector(`[data-b-extra="${b.dataset.bExtra}"][data-d="${b.dataset.d}"]`) || builderBody.querySelector(`[data-b-toggle="${b.dataset.bExtra}"]`))?.focus(); }
      else if (b.hasAttribute('data-b-add')) addAll(b);
    }
  });
  builder.addEventListener('change', ev => { const s = ev.target.closest('[data-b-size]'); if (s) { open.size = +s.value; renderBuilder(); builderBody.querySelector('[data-b-size]').focus(); } });
  hcRange.addEventListener('input', () => setGuests(+hcRange.value));
  for (const d of [builder, inquiry]) {
    d.addEventListener('click', e => { if (e.target === d) closeDialog(d); });
    d.addEventListener('cancel', e => { e.preventDefault(); closeDialog(d); });
  }

  // ---------- custom inquiry (opens the visitor's own email app) ----------
  function openInquiry() {
    inquiryForm.reset();
    if (guests > 5) inquiryForm.guests.value = guests >= 80 ? '' : guests;
    document.querySelector('#inquiry-error').textContent = '';
    inquiryForm.date.min = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
    inquiry.showModal();
  }
  inquiryForm.addEventListener('submit', ev => {
    ev.preventDefault();
    const f = Object.fromEntries([...new FormData(inquiryForm)].map(([k, v]) => [k, String(v).trim()]));
    const err = document.querySelector('#inquiry-error');
    if (!f.name) { err.textContent = 'Please add your name.'; inquiryForm.name.focus(); return; }
    if (!f.date) { err.textContent = 'Please add the event date.'; inquiryForm.date.focus(); return; }
    if (!(+f.guests > 0)) { err.textContent = 'Please add roughly how many guests.'; inquiryForm.guests.focus(); return; }
    const when = new Date(f.date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
    const body = [`Hi Nordic-Knot team,`, ``, `I’m planning an event and would love your help.`, ``, `Date: ${when}`, `Guests: about ${f.guests}`, f.budget ? `Budget: ${f.budget}` : '', f.note ? `Occasion: ${f.note}` : '', ``, `Thanks,`, f.name].filter((l, i, a) => l !== '' || a[i - 1] !== '').join('\n');
    location.href = `mailto:${RULES.email}?subject=${encodeURIComponent(`Event inquiry: ${f.guests} guests on ${when}`)}&body=${encodeURIComponent(body)}`;
    closeDialog(inquiry);
  });

  setGuests(20);
  // Re-size cards when the live menu or the order changes.
  const rerender = renderAll;
  window.renderAll = function () { rerender(); renderCards(); };
})();
