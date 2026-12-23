import { ease, scrub, span, still } from '../engine.js';
import { Film } from './film.js';

const track = document.querySelector('.scene'), canvas = track.querySelector('canvas'), picture = track.querySelector('picture'), beats = [...track.querySelectorAll('[data-beat]')];
const finale = track.querySelector('.finale'), frame = track.querySelector('.finale__frame'), caption = track.querySelector('figcaption');
// Where the film is at each point of the scroll: slow while the 50 stands, quick as the 0 rolls off and the 1 rises, slow again on 51.
const CUES = [[0, 0], [0.34, 0.25], [0.54, 0.76], [0.66, 0.95], [0.78, 1]];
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
  const film = new Film(canvas, [{ name: 'fifty', frames: 72, tall: true }]);
  const play = (p) => {
    show(p);
    // Wide screens: the number moves over for the captions on the left, and shrinks a little where the window is too narrow for both.
    const over = innerWidth >= 960 ? ease(span(p, 0.08, 0.2)) : 0, x = 0.15 * over, dim = span(p, 0.76, 0.86);
    film.draw(0, at(p), { x, dim, zoom: 1 - over * Math.max(0, 1 - 1.15 * 9 / 16 * canvas.clientWidth / canvas.clientHeight) });
    picture.style.transform = `translateX(${x * 100}%)`; picture.style.opacity = 1 - dim;
  };
  track.classList.add('is-live');
  scrub(track, play);
  window.fieldAt = play; // for screenshots in a background tab
  // The picture goes only when the film has a frame on screen, so the stage never blinks. If nothing loads, it stays.
  const swap = () => (film.shown ? track.classList.add('has-film') : setTimeout(swap, 50));
  film.load().then((ok) => { if (ok) swap(); });
}
