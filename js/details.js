// Project pages: the number on black, then the project's rendered shot, played by the scroll, with its line beside it.
import { ease, scrub, span, still } from '../engine.js';
import { Film } from './film.js';

// Projects without a film have no scene, and then there is nothing to play.
const track = document.querySelector('.scene'), captions = [...track?.querySelectorAll('[data-beat]') ?? []], photo = track?.querySelector('.scene__photo'), picture = track?.querySelector('.scene__still');
// Where in the scroll each thing starts and ends. Dengue's shot makes room for the drone photo.
const CUT = photo ? { play: [0.13, 0.55], up: [0.15, 0.24], aside: [0.24, 0.35], down: [0.46, 0.54] } : { play: [0.2, 1], up: [0.23, 0.34], aside: [0.34, 0.48], down: [0.95, 1] };
let film, p = 0;

function show() {
  for (const el of captions) {
    const [a, b] = el.dataset.beat.split(' ').map(Number), o = Math.min(a === 0 ? 1 : span(p, a, a + 0.04), b === 1 ? 1 : 1 - span(p, b - 0.04, b));
    el.style.opacity = o; el.style.transform = o === 1 ? '' : `translateY(${(1 - ease(o)) * (p < (a + b) / 2 ? 40 : -40)}px)`;
  }
  if (photo) photo.style.clipPath = `inset(0 ${100 - 100 * ease(span(p, 0.67, 0.79))}% 0 0 round var(--radius-tile))`;
  // The object lights up in the middle, then moves over as its line arrives.
  const light = ease(span(p, ...CUT.up)) * (1 - ease(span(p, ...CUT.down))), x = innerWidth >= 960 ? 0.2 * ease(span(p, ...CUT.aside)) : 0;
  if (film) film.draw(0, span(p, ...CUT.play), { x, dim: 1 - light });
  else if (picture) { picture.style.opacity = light; picture.style.transform = `translateX(${x * 100}%)`; }
}

async function start() {
  if (still) return; // the still and all the text are already on the page
  scrub(track, (v) => { p = v; show(); });
  window.fieldAt = (v) => { p = v; show(); }; // for screenshots in a background tab
  const shot = new Film(track.querySelector('canvas'), [{ name: track.dataset.shot, frames: +track.dataset.frames }]);
  if (!await shot.load()) return; // no frames: the still goes on following the scroll
  film = shot; show(); track.classList.add('is-live');
}
if (track) start();
