import { still, clamp, span, ease, face, scrub, fontsReady } from '../engine.js';
import { Film } from './film.js';

const $ = (s) => document.querySelector(s);
const track = $('.scene'), pin = $('.scene .pin'), canvas = $('.scene canvas'), svg = $('.name'), types = svg.querySelectorAll('.name__type');
const ask = $('.ask'), first = $('#first'), meet = $('.meet');
const pen = document.createElement('canvas').getContext('2d'), PLACE = -0.065; // where the picture sits on upright screens
let name = '';

/* The name: live type standing on the floor of the set, with its reflection. */

/** One line, or two split at a space: whichever stands larger in the room there is. */
function layouts(value) {
  const words = value.split(/\s+/);
  return [[value], ...words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')])];
}
const isRtl = (row) => /[\u0590-\u08ff\ufb1d-\ufefc]/.test(row);
/** Sizes rows at 100px by real ink, not Latin letter heights, so vowel signs above and below keep their place. Whole strings only: Tamil, Arabic and Hindi need the browser to shape them. */
function measure(rows, bw, bh) {
  const GAP = 14, rtl = isRtl(rows.at(-1));
  // Joined scripts must stay joined, so only Latin is tightened.
  const tight = rows.every((row) => /^[\p{Script=Latin}\p{Script=Common}]+$/u.test(row)) ? -0.03 : 0;
  pen.font = face(100); pen.textAlign = 'left'; pen.direction = rtl ? 'rtl' : 'ltr'; pen.letterSpacing = `${100 * tight}px`;
  const ink = rows.map((row) => { const m = pen.measureText(row), l = m.actualBoundingBoxLeft, r = m.actualBoundingBoxRight; return { w: l + r, off: (m.width - (r - l)) / 2, up: m.actualBoundingBoxAscent, down: Math.max(0, m.actualBoundingBoxDescent) }; });
  const tall = ink.reduce((t, k) => t + k.up + k.down, 0) + GAP * (rows.length - 1);
  return { rows, ink, tall, GAP, rtl, tight, k: Math.min(bw / Math.max(...ink.map((k) => k.w)), bh / tall) };
}

let size = 0, crowded = 0, push = 0; // crowded: an on-screen keyboard leaves the name no room below the spheres. push: how far a wide picture moves down, so they hang clear of the question
function stand() {
  const p = pin.getBoundingClientRect(), W = canvas.clientWidth, H = svg.clientHeight || p.height, v = visualViewport, tall = W < H;
  const open = v && v.scale < 1.01 ? v.offsetTop + v.height - p.top - 14 : Infinity, line = Math.min(H * (tall ? 0.76 : 0.86), open), under = ask.offsetTop + ask.offsetHeight;
  push = tall ? 0 : Math.max(0, under + 12 - H * 0.365); pin.style.setProperty('--push', `${push}px`);
  // Below the row of spheres, or, when a keyboard is up, straight below the question.
  const row = H * (tall ? 0.5 + PLACE + 0.56 * 0.12 : 0.62) + push, room = line - Math.max(row, under);
  crowded = room < 70 ? 1 : 0;
  const { rows, ink, tall: inkHigh, GAP, rtl, tight, k } = layouts(name || 'TOGETHER').map((rows) => measure(rows, W * (tall ? 0.88 : 0.8), Math.max(48, crowded ? line - under : room))).reduce((a, b) => (b.k > a.k ? b : a));
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.style.transformOrigin = `50% ${line}px`;
  const set = (id, y1, y2) => { const g = svg.querySelector(id); g.setAttribute('y1', y1); g.setAttribute('y2', y2); };
  set('#lit', line - inkHigh * k, line); set('#fade', line, line + Math.min(inkHigh * k * 0.55, H - line + 40));
  types.forEach((g, mirror) => {
    let y = line - inkHigh * k;
    g.replaceChildren(...rows.map((row, i) => {
      const t = document.createElementNS('http://www.w3.org/2000/svg', 'text'); y += ink[i].up * k;
      t.textContent = row; t.setAttribute('x', W / 2 + ink[i].off * k); t.setAttribute('y', y);
      t.style.cssText = `font-size:${100 * k}px;letter-spacing:${tight}em;direction:${rtl ? 'rtl' : 'ltr'}`;
      y += (ink[i].down + GAP) * k; return t;
    }));
    g.setAttribute('transform', mirror ? '' : `matrix(1 0 0 -1 0 ${2 * line})`);
  });
  // The name grows or shrinks from its old size instead of jumping, and the light catches it.
  if (size && !still) svg.animate([{ transform: `scale(${clamp(size / k, 0.6, 1.25)})`, opacity: 0.55 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(0.22, 0.8, 0.3, 1)', composite: 'replace' });
  size = k; show();
}
addEventListener('resize', () => { size = 0; stand(); });
visualViewport?.addEventListener('resize', () => { size = 0; stand(); });

/* The film. Typing brings the first light up; scrolling lets the gold ball swing in, and as it meets the others the question becomes a greeting. */
const READY = 11 / 59, MEET = 26 / 59; // moments in tools/film/shots/join.py: gold drawn back, gold touching the line
let film, p = 0, lift = 0, gliding = 0;
function show() {
  if (still) return;
  const t = span(p, 0.04, 0.74), at = lift + (1 - lift) * t, gone = ease(span(p, 0.03, 0.2)), hello = ease(span(at, MEET, MEET + 0.17));
  ask.style.opacity = 1 - gone; ask.style.transform = `translateY(${-gone * 40}px)`; ask.style.pointerEvents = gone > 0.5 ? 'none' : '';
  meet.style.opacity = hello; meet.style.transform = `translateY(${(1 - hello) * 30}px)`;
  svg.style.scale = 1 + ease(t) * 0.05;
  film?.draw(0, at, { dim: crowded * 0.8, y: canvas.clientWidth < canvas.clientHeight ? PLACE : push / canvas.clientHeight });
}
const lit = () => (name ? READY : 0);
function glide() { const to = lit(); lift += (to - lift) * 0.06; if (Math.abs(to - lift) < 0.002) { lift = to; gliding = 0; } else gliding = requestAnimationFrame(glide); show(); }
scrub(track, (v) => { p = v; show(); });
if (!still) {
  const reel = new Film(canvas, [{ name: 'join', frames: 60 }]);
  // If the film cannot load, its opening frame stays as a picture.
  reel.load().then((ok) => { if (ok) { film = reel; track.classList.add('is-live'); show(); } });
}
window.fieldAt = (v) => { p = v; lift = lit(); show(); }; // for screenshots in a background tab

/* The name. It only ever goes into this page: the scene, the greeting and one field. */
const form = $('#request'), fields = [...form.querySelectorAll('[required]')], full = $('#club');
const groove = $('.groove'), left = $('.place__text'), status = form.querySelector('.status');

const read = () => { const v = first.value.trim(); return /[\p{L}\p{N}]/u.test(v) ? v : ''; };
function rename() {
  const was = name; name = read();
  if (full.value === was) full.value = name;
  if (full.getAttribute('aria-invalid') === 'true') mark(full);
  meet.firstElementChild.textContent = name ? 'Good to meet you,' : 'Good to meet you.';
  meet.querySelector('bdi').textContent = name;
  if (!gliding && !still) gliding = requestAnimationFrame(glide);
  progress();
}
first.addEventListener('input', () => { rename(); document.fonts.load(face(100), name || 'TOGETHER').catch(() => {}).then(stand); });
// Tabbing back to the question brings it back into view.
first.addEventListener('focus', () => { if (ask.style.pointerEvents) track.scrollIntoView(); });
ask.addEventListener('submit', (e) => {
  e.preventDefault();
  full.focus({ preventScroll: true });
  form.scrollIntoView({ behavior: still ? 'auto' : 'smooth' });
});

/* The form. */
const valid = (f) => f.value.trim() !== '' && f.checkValidity();
const mark = (f) => { const ok = valid(f); f.setAttribute('aria-invalid', !ok); document.getElementById(`${f.id}-err`).textContent = ok ? '' : f.dataset.error; };
function progress() {
  const done = fields.filter(valid).length;
  groove.style.setProperty('--at', done);
  left.textContent = ['Six answers to go.', 'Five answers to go.', 'Four answers to go.', 'Three answers to go.', 'Two answers to go.', 'One answer to go.', 'That is everything.'][done];
}
form.addEventListener('input', (e) => { if (e.target.getAttribute('aria-invalid') === 'true') mark(e.target); status.textContent = ''; progress(); });
const say = (text, link) => { status.textContent = text; if (link) status.append(' ', Object.assign(document.createElement('a'), link)); };
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  fields.forEach(mark);
  const bad = fields.find((f) => !valid(f)), button = form.querySelector('[type=submit]');
  if (bad) { status.textContent = ''; bad.focus(); return; }
  if (form.method === 'dialog') return say('Nothing was sent. This form is not connected yet.'); // REQUESTS_TO in tools/data.py is empty
  if (button.disabled) return;
  const v = Object.fromEntries(new FormData(form)), subject = `Collaboration request: ${v.club}`;
  button.disabled = true; say('Sending.');
  try {
    const r = await fetch(form.action.replace('.co/', '.co/ajax/'), { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, signal: AbortSignal.timeout(20000),
      body: JSON.stringify({ Club: v.club, 'District and country': v.place, Name: v.name, email: v.email, 'Would like': v.kind, Idea: v.message, _subject: subject, _template: 'table', _honey: v._honey }) });
    const answer = await r.json();
    if (!r.ok || String(answer.success) !== 'true') throw new Error(answer.message);
    form.reset(); progress(); say('Sent. Thank you, we will write back to you by email.');
  } catch {
    // What they wrote stays in the form, and their own mail app can carry it instead.
    const body = `Club: ${v.club}\nDistrict and country: ${v.place}\nName: ${v.name}\nEmail: ${v.email}\nWould like: ${v.kind}\n\n${v.message}`;
    say('That did not go through.', { href: `mailto:${form.action.split('/').pop()}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`, textContent: 'Send it from your email app' });
  } finally { button.disabled = false; }
});

rename();
fontsReady.then(stand);
// Browsers may restore typed values on reload or Back, after this script has run.
addEventListener('pageshow', () => { if (read() !== name) { rename(); stand(); } progress(); });
