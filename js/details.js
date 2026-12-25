// Project pages: the title beside the project's film, the number on black, then the film again, played by the scroll, with its line beside it.
import { clamp, ease, scrub, span, still } from '../engine.js';
import { Film } from './film.js';
import './cards.js';

const track = document.querySelector('.track.scene'), stage = track?.querySelector('.scene__film'), picture = track?.querySelector('.scene__still'), photo = track?.querySelector('.scene__photo'), captions = [...track?.querySelectorAll('[data-beat]') ?? []];
// Where in the scroll the light goes out on the opening, comes up again, and the film plays, moves aside and goes out. Dengue's shot makes room for the drone photo.
const CUT = photo ? { out: [0.05, 0.11], up: [0.27, 0.35], play: [0.26, 0.62], aside: [0.35, 0.45], down: [0.54, 0.61] }
  : track?.querySelector('.say--mid') ? { out: [0.07, 0.15], up: [0.36, 0.45], play: [0.34, 1], aside: [0.46, 0.58] } : { out: [0.1, 0.2], up: [0.22, 0.34], play: [0.2, 1], aside: [0.36, 0.5] };
const frames = +track?.dataset.frames, best = (track?.dataset.still - 1) / (frames - 1), soft = (t) => t * t * (3 - 2 * t);
let film, p = 0, arrival = 0;

/** On arrival the film starts from the still on screen, so nothing jumps: it runs on to its end or, when the still is near the end, back to its start and forward again. */
const opening = () => (best < 0.6 ? best + (1 - best) * soft(arrival) : best * (arrival < 0.3 ? 1 - ease(arrival / 0.3) : soft((arrival - 0.3) / 0.7)));

function show() {
  for (const el of captions) {
    const [a, b] = el.dataset.beat.split(' ').map(Number), o = Math.min(a === 0 ? 1 : span(p, a, a + 0.04), b === 1 ? 1 : 1 - span(p, b - 0.04, b));
    el.style.opacity = o; el.style.transform = o === 1 ? '' : `translateY(${(1 - ease(o)) * (p < (a + b) / 2 ? 40 : -40)}px)`; el.style.visibility = o ? '' : 'hidden';
  }
  if (photo) photo.style.clipPath = `inset(0 ${100 - 100 * ease(span(p, 0.72, 0.82))}% 0 0 round var(--radius-tile))`;
  // The object stands right of the title. Later it lights up in the middle, then moves left as its line arrives.
  const first = p < CUT.out[1], beside = innerWidth >= 960 || (innerHeight < 512 && innerWidth > innerHeight);
  const light = first ? 1 - ease(span(p, ...CUT.out)) : ease(span(p, ...CUT.up)) * (CUT.down ? 1 - ease(span(p, ...CUT.down)) : 1), x = !beside ? 0 : first ? 0.2 : -0.2 * ease(span(p, ...CUT.aside));
  if (film) film.draw(0, first ? opening() : span(p, ...CUT.play), { x, dim: 1 - light });
  else { picture.style.opacity = light; picture.style.transform = `translateX(${x * 100}%)`; }
}

async function start() {
  if (still) return; // the still and all the text are already on the page
  scrub(track, (v) => { p = v; show(); });
  window.fieldAt = (v) => { p = v; show(); }; // for screenshots in a background tab
  const shot = new Film(track.querySelector('canvas'), [{ name: track.dataset.shot, frames }]);
  if (!await shot.load()) return; // no frames: the still goes on following the scroll
  film = shot; show();
  // The picture goes only when the film has a frame on screen, so the stage never blinks.
  const swap = (now) => { if (!film.shown) return requestAnimationFrame(swap); track.classList.add('is-live'); if (p < 0.02) play(now); };
  const play = (began) => requestAnimationFrame(function step(now) { arrival = clamp((now - began) / 2900); show(); if (arrival < 1 && p < CUT.out[1]) requestAnimationFrame(step); });
  requestAnimationFrame(swap);
}
if (track) start();
