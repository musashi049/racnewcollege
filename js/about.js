import { clamp, ease, scrub, span, still } from '../engine.js';
import { Film } from './film.js';
import './cards.js';

const track = document.querySelector('.scene'), canvas = track.querySelector('canvas'), beats = [...track.querySelectorAll('[data-beat]')];
const finale = track.querySelector('.finale'), frame = track.querySelector('.finale__frame'), caption = track.querySelector('figcaption');
// The pen writes 1975 by itself on arrival and goes out as the scroll starts. Then the 50: slow while it stands, quick as the 0 rolls off and the 1 rises, slow again on 51.
const PEN = 0.12, WRITING = 3400, CUES = [[PEN, 0], [0.34, 0.25], [0.54, 0.76], [0.66, 0.95], [0.78, 1]];
const at = (p) => { let i = 0; while (i < CUES.length - 2 && p > CUES[i + 1][0]) i++; const [[a, A], [b, B]] = [CUES[i], CUES[i + 1]]; return A + (B - A) * span(p, a, b); };

/** The captions and the NOIR photo at p (0..1). */
function show(p) {
  for (const el of beats) {
    const [a, b] = el.dataset.beat.split(' ').map(Number), o = Math.min(a === 0 ? 1 : span(p, a, a + 0.03), 1 - span(p, b - 0.03, b)), early = p < (a + b) / 2;
    el.style.opacity = o; el.style.transform = o === 1 ? '' : `translateY(${(1 - ease(o)) * (early ? 40 : -40)}px)`; el.inert = o < 0.5; el.style.visibility = o === 0 ? 'hidden' : '';
  }
  const open = ease(span(p, 0.78, 0.92)), left = (1 - open) * 36;
  finale.style.visibility = open ? 'visible' : 'hidden'; frame.style.opacity = span(p, 0.78, 0.83);
  frame.style.clipPath = `inset(${left}% ${left}% round var(--radius-tile))`;
  frame.style.setProperty('--zoom', 1.2 - 0.2 * open); frame.style.setProperty('--pan', span(p, 0.84, 1));
  caption.style.opacity = span(p, 0.9, 0.94);
}

if (!still) {
  const film = new Film(canvas, [{ name: 'chartered-day', frames: 48 }, { name: 'fifty', frames: 72, tall: true }]);
  let p = 0, written = 0; // written: how much of 1975 stands there
  const play = () => {
    show(p);
    if (p < PEN) { const flat = canvas.clientWidth > canvas.clientHeight; return film.draw(0, written, { dim: ease(span(p, 0.05, PEN)), y: flat ? -0.26 : -0.2 }); }
    // Wide screens: the number moves over for the captions on the left, and shrinks a little where the window is too narrow for both.
    const over = innerWidth >= 960 ? 1 : 0;
    film.draw(1, at(p), { cover: canvas.clientWidth > canvas.clientHeight, x: 0.15 * over, dim: Math.max(1 - ease(span(p, PEN, PEN + 0.05)), span(p, 0.76, 0.86)), zoom: 1 - over * Math.max(0, 1 - 1.15 * 9 / 16 * canvas.clientWidth / canvas.clientHeight) });
  };
  window.fieldAt = (v) => { p = v; written = 1; play(); }; // for screenshots in a background tab
  track.classList.add('is-live');
  const loaded = film.load();
  scrub(track, (v) => { p = v; play(); }); // before the wait, so a reload further down fetches that shot first
  loaded.then((ok) => {
    if (!ok) return track.classList.add('no-film'); // the picture of 1975 comes back
    track.classList.add('has-film');
    let began; requestAnimationFrame(function step(now) { began ??= now; written = p > 0.02 ? 1 : clamp((now - began) / WRITING); play(); if (written < 1) requestAnimationFrame(step); });
  });
}
