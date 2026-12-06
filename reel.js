'use strict';
// "On tap": short muted previews play in turn; the full video (with sound)
// opens on request. Nothing loads until the section is near the screen.
(() => {
  const REELS = [
    { id: 'patio', name: 'The patio', line: 'A warm knot, cheese dip and a cold pint.', dur: '0:59' },
    { id: 'montage', name: 'Up close', line: 'Slow close-ups of the salted knot.', dur: '1:22' },
    { id: 'bikelane', name: 'Bike Lane Brewing', line: 'A pretzel board riding on a bike helmet.', dur: '0:30' },
    { id: 'starrhill', name: 'Starr Hill Brewery', line: 'Pretzels and pints at the biergarten.', dur: '0:46' }
  ];
  const section = document.querySelector('#on-tap');
  if (!section) return;
  const vids = [...section.querySelectorAll('.reel-video')];
  const taps = [...section.querySelectorAll('[data-reel]')];
  const bar = section.querySelector('.reel-progress i');
  const pauseBtn = section.querySelector('#reel-pause');
  const film = document.querySelector('#film'), filmDialog = document.querySelector('#film-dialog');
  const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.connection?.saveData;
  let current = 0, active = 0, inView = false, paused = !!quiet, started = false;
  const src = (r, kind) => `assets/video/${r.id}-${kind}`;

  (function tick() {
    const v = vids[active];
    bar.style.transform = `scaleX(${v.duration ? Math.min(1, v.currentTime / v.duration) : 0})`;
    requestAnimationFrame(tick);
  })();

  function show(i, play = !paused) {
    current = (i + REELS.length) % REELS.length;
    const r = REELS[current];
    taps.forEach((b, k) => b.setAttribute('aria-pressed', String(k === current)));
    section.querySelector('#reel-place').textContent = r.name + '.';
    section.querySelector('#reel-title').textContent = r.line;
    section.querySelector('#reel-dur').textContent = r.dur;
    const next = vids[1 - active], prev = vids[active];
    next.poster = src(r, 'poster.webp');
    next.src = src(r, 'teaser.mp4');
    next.load();
    const swap = () => { next.classList.add('is-on'); prev.classList.remove('is-on'); active = 1 - active; setTimeout(() => prev.pause(), 700); };
    if (play && inView) next.play().then(swap).catch(swap); else swap();
  }
  vids.forEach(v => v.addEventListener('ended', () => { if (v === vids[active] && !paused) show(current + 1); }));

  new IntersectionObserver(([e]) => {
    inView = e.isIntersecting;
    if (inView) { if (!started) { started = true; show(0); } else if (!paused) vids[active].play().catch(() => {}); }
    else vids.forEach(v => v.pause());
  }, { rootMargin: '200px 0px' }).observe(section);

  taps.forEach((b, i) => b.addEventListener('click', () => { if (paused) setPaused(false); show(i); }));

  function setPaused(p) {
    paused = p;
    pauseBtn.textContent = paused ? 'Play' : 'Pause';
    pauseBtn.setAttribute('aria-pressed', String(paused));
    if (paused) vids[active].pause(); else vids[active].play().catch(() => {});
  }
  pauseBtn.addEventListener('click', () => setPaused(!paused));
  if (paused) { pauseBtn.textContent = 'Play'; pauseBtn.setAttribute('aria-pressed', 'true'); }

  section.querySelector('#reel-play').addEventListener('click', () => {
    const r = REELS[current];
    film.src = src(r, 'full.mp4'); film.poster = src(r, 'poster.webp');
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
