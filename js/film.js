// Plays rendered film frames against the scroll. Frames are site/film/<shot>/<l|s>/0001.webp, made by tools/film/.
import { clamp } from './base.js';

const SMALL = Math.min(innerWidth, innerHeight) < 600, LEAN = !!navigator.connection?.saveData, SIZE = SMALL || LEAN ? 's' : 'l', AHEAD = SMALL ? 7 : 11;
// How much of a shot's start is fetched ahead of the rest: the home page plays that much on arrival.
const OPENING = 0.28;
const base = new URL('../film/', import.meta.url);

export class Film {
  /** shots: [{ name, frames, tall }]. tall: a separate upright render exists as <name>-tall, used on phones. size: l or s. A wide canvas shows the whole height of a frame. */
  constructor(canvas, shots, size = SIZE) {
    Object.assign(this, { canvas, size, g: canvas.getContext('2d', { alpha: false }), shots, upright: SMALL && innerHeight > innerWidth, files: new Map(), ready: new Map(), busy: new Set(), queue: [], loading: 0, misses: shots.map(() => 0) });
    new ResizeObserver(() => { this.turn(); this.fit(); this.again?.(); }).observe(canvas); this.fit();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.again?.(); });
  }
  fit() { const c = this.canvas, d = Math.min(devicePixelRatio || 1, 2), w = Math.round(c.clientWidth * d), h = Math.round(c.clientHeight * d); if (w && h && (c.width !== w || c.height !== h)) { c.width = w; c.height = h; } }
  /** A turned phone needs the other render of the shots that have two. */
  turn() {
    const upright = SMALL && innerHeight > innerWidth; if (upright === this.upright) return;
    this.upright = upright;
    this.shots.forEach((shot, s) => {
      if (!shot.tall) return;
      this.drop(s, true); this.misses[s] = 0;
      for (const [k, b] of this.ready) if (k.startsWith(`${s}:`)) { this.ready.delete(k); if (b === this.last?.b) this.ready.set('old', b); else b.close(); } // the picture on screen stays until its successor is in
      if (this.asked) this.add(s);
    });
    this.sort(); this.pump();
  }
  /** Fetches shots in this order, each one coarse first (every 8th frame, then its opening, then the gaps), so any scroll position has something close to show. Resolves when the shot in view can play: true, or false if none of it loaded. */
  load(order = this.shots.map((_, i) => i)) {
    this.asked = true; for (const s of order) this.add(s); this.sort();
    return new Promise((yes) => {
      this.wait = () => {
        // Half the opening is enough to start.
        const s = this.hurried ?? order[0], n = this.shots[s].frames; let have = false;
        for (let f = 1; f <= n; f++) { const file = this.files.get(`${s}:${f}`); have ||= !!file; if (file === null && (f % 8 === 1 || (f % 2 === 1 && f <= Math.ceil(n * OPENING)))) return; }
        this.wait = null; yes(have);
      };
      this.pump();
    });
  }
  add(s) {
    const n = this.shots[s].frames, opening = Math.ceil(n * OPENING);
    // Data saver: every other frame is enough.
    for (const [step, to] of LEAN ? [[8, n], [4, n], [2, n]] : [[8, n], [2, opening], [1, opening], [4, n], [2, n], [1, n]]) for (let f = 1; f <= to; f += step) { const k = `${s}:${f}`; if (!this.files.has(k)) { this.files.set(k, null); this.queue.push([s, f, k]); } }
  }
  /** Forgets a shot's queued frames, and with all, the fetched ones too. */
  drop(s, all) {
    this.queue = this.queue.filter(([q, , k]) => q !== s || !this.files.delete(k));
    if (all) for (const k of this.files.keys()) if (k.startsWith(`${s}:`)) this.files.delete(k);
  }
  folder(s) { return this.shots[s].name + (this.upright && this.shots[s].tall ? '-tall' : ''); }
  /** The shot in view first, then those after it, then those before. */
  sort() { const c = this.hurried ?? 0, rank = (s) => (s >= c ? s - c : this.shots.length + c - s); this.queue.sort((a, b) => rank(a[0]) - rank(b[0])); }
  /** Moves a shot to the front of the queue when the visitor gets there early. */
  hurry(s) { if (this.hurried === s) return; this.hurried = s; this.sort(); this.pump(); }
  pump() {
    // Data saver: nothing further ahead than the next shot.
    while (this.loading < 8 && this.queue.length && !(LEAN && this.queue[0][0] > (this.hurried ?? 0) + 1)) this.get(this.queue.shift());
  }
  async get([s, f, k, retried]) {
    this.loading++;
    const folder = this.folder(s);
    try {
      const r = await fetch(new URL(`${folder}/${this.size}/${String(f).padStart(4, '0')}.webp`, base));
      // Some hosts answer a missing file with a web page and status 200.
      const file = r.ok && !r.headers.get('content-type')?.startsWith('text/html') ? await r.blob() : null;
      if (folder !== this.folder(s)) { /* turned meanwhile: asked for again */ } else if (file) { this.misses[s] = 0; this.files.set(k, file); if (this.wants?.has(k)) this.decode(k); } else { this.files.delete(k); if (++this.misses[s] >= 4) this.drop(s); }
    } catch {
      // One more try for a dropped connection. It does not count towards giving up: a blip must not lose a shot.
      if (folder === this.folder(s)) { if (retried) this.files.delete(k); else this.queue.unshift([s, f, k, true]); }
    }
    this.loading--; this.wait?.(); this.pump();
  }
  decode(k) {
    // A few at a time: a fast flick would otherwise start hundreds.
    const file = this.files.get(k); if (!file || this.busy.size >= 6 || this.ready.has(k) || this.busy.has(k)) return;
    this.busy.add(k);
    const done = () => { this.busy.delete(k); for (const q of this.wants) this.decode(q); };
    createImageBitmap(file).then((b) => { const keep = this.wants.has(k) && this.files.get(k) === file; if (keep) this.ready.set(k, b); else b.close(); done(); if (keep && this.missed) this.again?.(); }, () => { this.files.delete(k); done(); });
  }
  /** Lets go of the decoded frames. The files stay, so it can play again at once. */
  sleep() { clearTimeout(this.rest); cancelAnimationFrame(this.slide); for (const b of this.ready.values()) b.close(); this.ready.clear(); this.wants = new Set(); this.last = this.again = null; this.shown = false; }
  /** Shows shot s at t (0..1). o: { zoom, x, y (shares of the canvas, moves the picture), dim (0..1), cover (fills the canvas, whatever that cuts off), strip (the frame is as wide as the canvas, black above and below) } */
  draw(s, t, o = {}) {
    clearTimeout(this.rest); cancelAnimationFrame(this.slide);
    const e = 1 + clamp(t) * (this.shots[s].frames - 1), to = Math.round(e); this.paint(s, e, o);
    // Moving, one frame dissolves quickly into the next, so a slow scroll has no steps. Standing still, a mix looks doubled: it slides on to the nearer frame.
    if (e !== to) this.rest = setTimeout(() => { let from; const step = (now) => { from ??= now; const k = clamp((now - from) / 160); this.paint(s, e + (to - e) * k, o); if (k < 1) this.slide = requestAnimationFrame(step); }; this.slide = requestAnimationFrame(step); }, 80);
  }
  /** Draws frame e of shot s. Around halfway it mixes the two frames; near either one it shows that one alone, because a mix looks doubled. */
  paint(s, e, o) {
    this.again = () => this.paint(s, e, o); this.hurry(s);
    const n = this.shots[s].frames, a = Math.round(e), low = Math.floor(e), { g, canvas: c } = this;
    // Keep decoded frames only around the one on screen: each is several megabytes.
    this.wants = new Set(); for (let i = 0; i <= AHEAD; i++) for (const f of [a + i, a - i]) if (f >= 1 && f <= n) this.wants.add(`${s}:${f}`);
    if (a + AHEAD > n && this.shots[s + 1]) for (let f = 1; f <= 4; f++) this.wants.add(`${s + 1}:${f}`);
    if (a - AHEAD < 1 && this.shots[s - 1]) for (let f = 0; f < 4; f++) this.wants.add(`${s - 1}:${this.shots[s - 1].frames - f}`);
    for (const [k, b] of this.ready) if (!this.wants.has(k) && b !== this.last?.b) { b.close(); this.ready.delete(k); }
    for (const k of this.wants) this.decode(k);
    const near = (f) => { for (let i = 0; i <= AHEAD; i++) for (const q of [f - i, f + i]) { const b = this.ready.get(`${s}:${q}`); if (b) { this.missed = i > 0; return b; } } this.missed = true; return null; };
    // Nothing near: hold this shot's last picture, or go black. Never leave another shot's.
    const mix = clamp((e - low - 0.3) / 0.4), next = mix && mix < 1 ? this.ready.get(`${s}:${low + 1}`) : null, under = next && this.ready.get(`${s}:${low}`);
    const A = under || (near(a) ?? (this.last?.s === s ? this.last.b : null));
    this.last = A && { s, b: A };
    g.globalAlpha = 1; g.fillStyle = 'black';
    if (!A) return g.fillRect(0, 0, c.width, c.height);
    const wide = o.cover || A.height > A.width ? 1 : c.width / c.height, zoom = o.zoom ?? 1, k = (o.strip ? c.width / A.width : wide > 1 ? c.height / A.height : Math.max(c.width / A.width, c.height / A.height * (wide < 1 ? 0.56 : 1))) * zoom, w = A.width * k, h = A.height * k, x = (c.width - w) / 2 + (o.x ?? 0) * c.width, y = (c.height - h) / 2 + (o.y ?? (wide < 1 && !o.strip ? -0.14 : 0)) * c.height;
    g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high';
    g.drawImage(A, x, y, w, h);
    if (under) { g.globalAlpha = mix; g.drawImage(next, x, y, w, h); }
    if (o.dim) { g.globalAlpha = o.dim; g.fillRect(0, 0, c.width, c.height); }
    // Where the picture ends inside the canvas, it falls to black.
    g.globalAlpha = 1;
    const fade = (from, size, dir, upright) => { const to = from + dir * size, l = upright ? g.createLinearGradient(0, from, 0, to) : g.createLinearGradient(from, 0, to, 0), at = Math.min(from, to) - 1; l.addColorStop(0, 'black'); l.addColorStop(1, 'transparent'); g.fillStyle = l; g.fillRect(upright ? 0 : at, upright ? at : 0, upright ? c.width : size + 2, upright ? size + 2 : c.height); };
    if (y > 1) fade(y, h * 0.16, 1, true); if (y + h < c.height - 1) fade(y + h, h * 0.16, -1, true);
    if (x > 1) fade(x, w * 0.08, 1); if (x + w < c.width - 1) fade(x + w, w * 0.08, -1);
    this.shown = true;
  }
}
