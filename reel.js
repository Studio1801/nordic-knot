'use strict';
// "Find us on tap": short muted previews play in turn like stories; the full
// video (with sound) opens on request. Nothing loads until the section is near.
(() => {
  const REELS = [
    { id: 'patio', title: 'Dip, pull, repeat.', place: 'ON THE PATIO', dur: '0:59' },
    { id: 'montage', title: 'Salt and shine.', place: 'THE KNOT, UP CLOSE', dur: '1:22' },
    { id: 'bikelane', title: 'Board on a helmet.', place: 'BIKE LANE BREWING', dur: '0:30' },
    { id: 'starrhill', title: 'Pints at the biergarten.', place: 'STARR HILL BREWERY', dur: '0:46' }
  ];
  const section = document.querySelector('#on-tap');
  if (!section) return;
  const screen = section.querySelector('#reel-screen');
  const vids = [...screen.querySelectorAll('.reel-video')];
  const items = [...section.querySelectorAll('[data-reel]')];
  const now = section.querySelector('.reel-now');
  const pauseBtn = section.querySelector('#reel-pause');
  const film = document.querySelector('#film');
  const filmDialog = document.querySelector('#film-dialog');
  const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.connection?.saveData;

  let current = 0, active = 0, inView = false, paused = !!quiet, started = false, raf = 0;
  const src = (r, kind) => `assets/video/${r.id}-${kind}`;
  const bars = items.map(b => b.querySelector('.reel-bar i'));

  function setBars() {
    bars.forEach((bar, i) => { if (i !== current) bar.style.transform = `scaleX(${i < current ? 1 : 0})`; });
  }
  function tick() {
    const v = vids[active];
    if (v.duration) bars[current].style.transform = `scaleX(${Math.min(1, v.currentTime / v.duration)})`;
    raf = requestAnimationFrame(tick);
  }
  function label(r) {
    section.querySelector('#reel-place').textContent = r.place;
    section.querySelector('#reel-title').textContent = r.title;
    section.querySelector('#reel-dur').textContent = r.dur;
    if (!quiet) { now.classList.remove('swap'); void now.offsetWidth; now.classList.add('swap'); }
  }

  // Show reel i: load it into the hidden video, then crossfade.
  function show(i, { play = !paused } = {}) {
    current = (i + REELS.length) % REELS.length;
    const r = REELS[current];
    items.forEach((b, k) => b.setAttribute('aria-pressed', String(k === current)));
    setBars(); label(r);
    const next = vids[1 - active], prev = vids[active];
    next.poster = src(r, 'poster.webp');
    next.src = src(r, 'teaser.mp4');
    next.load();
    const swap = () => {
      next.classList.add('is-on'); prev.classList.remove('is-on');
      active = 1 - active;
      setTimeout(() => { if (!prev.classList.contains('is-on')) prev.pause(); }, 900);
    };
    if (play && inView) next.play().then(swap).catch(swap); else swap();
  }
  vids.forEach(v => v.addEventListener('ended', () => { if (v === vids[active] && !paused) show(current + 1); }));

  function start() {
    if (started) return; started = true;
    show(0, { play: !paused });
    raf = requestAnimationFrame(tick);
  }

  // Play only while on screen.
  new IntersectionObserver(([e]) => {
    inView = e.isIntersecting;
    if (inView) { start(); if (!paused) vids[active].play().catch(() => {}); }
    else vids.forEach(v => v.pause());
  }, { rootMargin: '200px 0px' }).observe(section);

  items.forEach((b, i) => b.addEventListener('click', () => { if (i !== current) show(i); else if (paused) toggle(); }));
  function toggle() {
    paused = !paused;
    pauseBtn.setAttribute('aria-pressed', String(paused));
    pauseBtn.setAttribute('aria-label', paused ? 'Play the video previews' : 'Pause the video previews');
    if (paused) vids[active].pause(); else vids[active].play().catch(() => {});
  }
  pauseBtn.addEventListener('click', toggle);
  if (paused) { pauseBtn.setAttribute('aria-pressed', 'true'); pauseBtn.setAttribute('aria-label', 'Play the video previews'); }

  // Full video with sound.
  section.querySelector('#reel-play').addEventListener('click', () => {
    const r = REELS[current];
    film.src = src(r, 'full.mp4');
    film.poster = src(r, 'poster.webp');
    vids.forEach(v => v.pause());
    filmDialog.showModal();
    film.play().catch(() => {});
  });
  filmDialog.addEventListener('close', () => {
    film.pause(); film.removeAttribute('src'); film.load();
    if (inView && !paused) vids[active].play().catch(() => {});
  });
  filmDialog.addEventListener('click', e => { if (e.target === filmDialog) filmDialog.close(); });
})();
