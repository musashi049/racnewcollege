// Project cards that come alive: a card's film plays while the pointer is on it or, on a touch screen, when it rests in the middle of the screen. A film outside a link plays once when it gets there, and stays.
import { still } from '../engine.js';
import { Film } from './film.js';

const soft = (t) => t * t * (3 - 2 * t);

function live(card, box) {
  const frames = +box.dataset.frames, best = (box.dataset.still - 1) / (frames - 1), returns = best >= 0.6;
  // The film starts from the still on the card. It runs on to its end or, when the still is near the end, back to its start and forward again.
  const at = (t) => (returns ? best * (t < 0.3 ? 1 - soft(t / 0.3) : soft((t - 0.3) / 0.7)) : best + (1 - best) * soft(t));
  let film, ready, t = 0, goal = 0, before = 0, frame = 0;
  const step = (now) => {
    const dt = Math.min(0.05, (now - before) / 1000); before = now; frame = 0;
    if (film.shown) { box.classList.add('is-live'); t = goal > t ? Math.min(goal, t + dt / 2.9) : Math.max(goal, t - dt / 0.9); }
    if (film.shown && (t === 0 && !goal || t === 1 && returns)) { box.classList.remove('is-live'); film.sleep(); t = goal = 0; return; } // back on the still
    film.draw(0, at(t), { cover: true });
    if (!film.shown || t !== goal) run();
  };
  const run = () => { if (!frame) { before ||= performance.now(); frame = requestAnimationFrame(step); } };
  return {
    async play() {
      goal = 1;
      if (!film) {
        const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true'); box.append(canvas);
        film = new Film(canvas, [{ name: box.dataset.shot, frames }], box.clientWidth * Math.min(devicePixelRatio, 2) > 1000 ? 'l' : 's'); ready = film.load();
      }
      if (await ready && goal) { before = performance.now(); run(); }
    },
    stop() { if (returns && t) return; goal = 0; if (t) { before = performance.now(); run(); } }, // near its own still it simply plays out
  };
}

if (!still && !navigator.connection?.saveData) {
  const hover = matchMedia('(hover: hover)').matches, cards = new Map();
  // A thin slot in the middle of the screen: one card at a time.
  const middle = new IntersectionObserver((seen) => { for (const e of seen) { const c = cards.get(e.target); clearTimeout(c.wait); if (e.isIntersecting) c.wait = setTimeout(c.play, 350); else c.stop(); } }, { rootMargin: '-35% -49% -35% -49%' });
  for (const box of document.querySelectorAll('.shot')) {
    const card = box.closest('a') ?? box, c = live(card, box); cards.set(card, c);
    if (card === box) c.stop = () => {};
    if (!hover || card === box) { middle.observe(card); continue; }
    for (const on of ['pointerenter', 'focus']) card.addEventListener(on, c.play);
    for (const off of ['pointerleave', 'blur']) card.addEventListener(off, c.stop);
  }
}

// The picture that is clicked grows into the project's page.
document.addEventListener('click', (e) => {
  const box = e.target.closest('a')?.querySelector('.shot'); if (!box) return;
  for (const el of document.querySelectorAll('.shot, .scene__film')) el.style.viewTransitionName = 'none';
  box.style.viewTransitionName = 'film';
});
