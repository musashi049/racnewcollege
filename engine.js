// Shared scroll engine: scrub() ties an element to the scroll, and glides.
import { clamp, face } from './js/base.js';
export * from './js/base.js';

document.documentElement.classList.add('js');
export const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Await before measuring text. */
export const fontsReady = document.fonts.load(face(100)).catch(() => {});

const jobs = new Set();
let queued = 0, before = 0;
const flush = (now) => {
  queued = 0; const dt = Math.min(0.05, Math.max(0.001, (now - before) / 1000)); before = now;
  let moving = false; jobs.forEach((job) => { if (job(document.hidden ? 1 : 1 - Math.exp(-dt * 8.5))) moving = true; });
  if (moving) queue();
};
const queue = () => { if (document.hidden) return flush(performance.now()); if (!queued) queued = requestAnimationFrame(flush); };
addEventListener('scroll', () => { if (!queued) before = performance.now() - 16; queue(); }, { passive: true });
addEventListener('resize', () => jobs.forEach((job) => job(1, true)));

/** Calls cb(0..1) as a .track scrolls past its .pin, or as a plain element crosses the screen. The value glides after the scroll instead of jumping with it. Reduced motion: cb(1) only.
    early: how far below its pinned place a .track already starts, as a share of the screen. Returns a function that measures again and draws at once. */
export function scrub(track, cb, early = 0) {
  const pin = track.querySelector('.pin');
  let at = -1, drawn = -1;
  const job = (k, again) => {
    let p = 1;
    if (!still) {
      const r = track.getBoundingClientRect();
      if (pin) { const top = parseFloat(getComputedStyle(pin).top) || 0; const lead = early * innerHeight; p = clamp((top + lead - r.top) / Math.max(1, r.height - pin.offsetHeight + lead)); }
      else p = clamp((innerHeight - r.top) / (innerHeight + r.height));
    }
    at = at < 0 || Math.abs(p - at) < 0.0003 ? p : at + (p - at) * k;
    if (at !== drawn || again) { drawn = at; cb(at); }
    return at !== p;
  };
  jobs.add(job); job(1);
  return () => job(1, true);
}
