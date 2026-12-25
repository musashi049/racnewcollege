import { clamp, ease, scrub, span, still } from '../engine.js';
import { Film } from './film.js';
import './cards.js';

const root = document.documentElement, field = document.querySelector('.field'), canvas = field.querySelector('canvas');
const beatsOf = (el) => [...el.querySelectorAll('[data-beat]')].map((b) => { const [from, to] = b.dataset.beat.split(' ').map(Number); return { el: b, from, to }; });
// The film, shot by shot: name, frames, where it starts and ends, sideways shift on wide screens so the caption has room.
const CUT = [['logo', 84, 0, 0.09, 0, true], ['fifty', 72, 0.09, 0.49, 0.15, true], ['words', 96, 0.49, 0.67, 0, true], ['extinguisher', 72, 0.67, 0.84, -0.2], ['drop', 72, 0.84, 1, 0.2]];
// Fifty: slow while the 50 stands, quick as the 0 rolls off and the 1 rises, slow again on 51.
const CUES = [[0, 0], [0.4, 0.2], [0.62, 0.78], [0.76, 0.95], [1, 1]];
const cued = (t) => { let i = 0; while (i < CUES.length - 2 && t > CUES[i + 1][0]) i++; const [[a, A], [b, B]] = [CUES[i], CUES[i + 1]]; return A + (B - A) * span(t, a, b); };
const LIFT = { words: -0.05 }; // moved up on screens wider than tall, for the caption under it
const LIFT_TALL = { logo: -0.17, fifty: 0 }; // on upright screens; the other shots use film.js's own lift
const beats = beatsOf(field), REVEAL = 3800;
/** On wide screens the logo, which fills 0.06 to 0.77 of its frame's height, stands midway between the header and the words, as large as fits. */
const stand = () => { const el = beats[0].el, room = (el.offsetTop + parseFloat(getComputedStyle(el).paddingTop)) / canvas.clientHeight, zoom = Math.min(0.92, (room - 0.13) / 0.712); return { zoom, y: room / 2 + 0.083 * zoom - 0.5 }; };

function start() {
  if (still) return; // the finished logo, as a picture, stays
  const film = new Film(canvas, CUT.map(([name, frames, , , , tall]) => ({ name, frames, tall })));
  let p = 0, played = 0; // played: how much of the logo's entrance has run. It plays by itself on arrival
  const show = () => {
    for (const { el, from, to } of beats) {
      const o = Math.min(from === 0 ? ease(span(played, 0.82, 1)) : span(p, from, from + 0.025), to === 1 ? 1 : 1 - span(p, to - 0.025, to)), early = p < (from + to) / 2;
      el.style.opacity = o; el.style.transform = o === 1 ? '' : `translateY(${(1 - ease(o)) * (early ? 40 : -40)}px)`; el.inert = o < 0.5; el.style.visibility = o === 0 ? 'hidden' : '';
    }
    let i = CUT.length - 1; while (i && p < CUT[i][2]) i--;
    const [name, , a, b, x] = CUT[i], t = span(p, a, b), flat = canvas.clientWidth > canvas.clientHeight, short = flat && innerHeight < 512, wide = innerWidth >= 960 || short;
    const over = name === 'fifty' ? ease(span(t, 0.04, 0.2)) : 1, tight = name === 'fifty' && wide ? 1 - over * Math.max(0, 1 - 1.15 * 9 / 16 * canvas.clientWidth / canvas.clientHeight) : 1;
    const logo = name !== 'logo' || film.upright ? null : flat ? stand() : { y: LIFT_TALL.logo, zoom: Math.min(1, 0.9 * canvas.clientWidth / (0.693 * canvas.clientHeight)) }; // on an upright tablet it keeps a margin at the sides
    film.draw(i, i === 0 ? played : name === 'fifty' ? cued(t) : t, { cover: flat && name === 'fifty', x: wide ? x * over : 0, y: logo ? logo.y : (flat ? LIFT : LIFT_TALL)[name], zoom: tight * (logo ? logo.zoom : 1) * (i === 0 ? 1 + 0.12 * t : 1), dim: 1 - Math.min(i === 0 ? 1 : ease(span(t, 0, 0.08)), 1 - ease(span(t, i === 0 ? 0.55 : 0.92, 1)) * (i === CUT.length - 1 ? 0 : 1)) });
  };
  window.fieldAt = (v) => { p = v; played = 1; show(); }; // for screenshots in a background tab
  const loaded = film.load();
  scrub(field, (v) => { p = v; show(); }); // before the wait, so a reload further down fetches that shot first
  loaded.then((ok) => {
    if (!ok) return root.classList.add('no-film'); // the picture of the logo comes back
    field.classList.add('is-live');
    let began; // counted from the first frame, so a tab opened in the background still gets the entrance
    requestAnimationFrame(function step(now) { began ??= now; played = p > 0.02 ? 1 : clamp((now - began) / REVEAL); show(); if (played < 1) requestAnimationFrame(step); });
  });
}
start();

/* The names. Each arrives in its own way as the scroll reaches it. */
const people = document.querySelector('.people'), persons = beatsOf(people), inks = [...people.querySelectorAll('.ink')], flips = [...people.querySelectorAll('.flip i')], halves = [...people.querySelectorAll('.half')];
/** The coordinator's name: the outline is drawn, gold rises inside it like poured metal, and a glint crosses. */
function pour(t) {
  const drawn = ease(span(t, 0, 0.5)), level = ease(span(t, 0.34, 0.82)), glint = span(t, 0.72, 1);
  for (const svg of inks) {
    svg.querySelector('.ink__line').style.strokeDashoffset = 620 * (1 - drawn); svg.querySelector('.ink__line').style.opacity = 1 - 0.75 * level;
    const path = svg.querySelector('.ink__level'), w = +path.dataset.w, h = +path.dataset.h, y = h * (1 - level) * 1.05 - 8 * level, swell = 15 * Math.sin(Math.PI * level), run = 14 * t;
    let d = `M0 ${h}`; for (let x = 0; x <= w; x += w / 40) d += `L${x} ${(y + swell * Math.sin(x / 70 + run) + 0.4 * swell * Math.sin(x / 31 - run * 1.6)).toFixed(1)}`;
    path.setAttribute('d', `${d}V${h}Z`);
    const g = svg.querySelector('linearGradient[id$=glint]'); g.setAttribute('gradientTransform', `translate(${(-0.3 + 1.5 * glint) * w} 0)`);
  }
}
/** The president's name: each letter swings up on its own hinge, one after another. */
function flip(t) { flips.forEach((el, i) => { const o = ease(span(t, i / flips.length * 0.6, i / flips.length * 0.6 + 0.4)); el.style.transform = `perspective(700px) translateY(${(1 - o) * 0.35}em) rotateX(${(1 - o) * -100}deg)`; el.style.opacity = span(o, 0.05, 0.5); }); }
/** The secretary's name: cut along the middle, its halves slide in from both sides and lock. */
function lock(t) { const o = 1 - ease(span(t, 0, 0.8)); halves.forEach((el, i) => { el.style.transform = `translateX(${(i ? 1 : -1) * o * 70}vw)`; }); }
/** The same three names filmed in solid metal. They replace the lettering above once their frames are in, at a moment when no name is on screen. */
const cast = new Film(people.querySelector('.cast'), ['name-sulaiman', 'name-nabhan', 'name-rehan'].map((name) => ({ name, frames: 48, tall: true })));
let filmed = false, castReady = false;
const act = (p) => {
  const out = (from, to) => Math.min(from === 0 ? 1 : span(p, from, from + 0.02), to === 1 ? 1 : 1 - span(p, to - 0.04, to)), gone = persons.every(({ from, to }) => !out(from, to));
  if (castReady && !filmed && (gone || p < 0.03)) { filmed = true; people.classList.add('has-film'); }
  persons.forEach(({ el, from, to }, i) => {
    const o = out(from, to), t = span(p, from, from + (to - from) * 0.72), leaving = to < 1 ? span(p, to - 0.04, to) : 0;
    el.style.opacity = o; el.style.visibility = o ? 'visible' : 'hidden'; el.querySelector('.lede').style.opacity = span(t, 0.6, 0.95);
    if (filmed) { el.style.transform = ''; if (o) cast.draw(i, t, { strip: true, zoom: 1 + 0.08 * leaving, dim: 1 - o }); return; }
    el.style.transform = leaving ? `scale(${1 + 0.08 * leaving})` : ''; [pour, flip, lock][i](t);
  });
  if (filmed && gone) cast.draw(persons.findIndex(({ to }) => p <= to), 0, { strip: true, dim: 1 }); // the next name is made ready in the dark
};
if (!still) {
  const again = scrub(people, act, 0.55); // it begins while the section is still coming up
  new IntersectionObserver(([e], self) => { if (e.isIntersecting) { self.disconnect(); cast.load().then((ok) => { castReady = ok; again(); }); } }, { rootMargin: '200% 0px' }).observe(people);
}
