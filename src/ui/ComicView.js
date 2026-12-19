// D220 (user): the story comic between the levels (Max Payne style). The screen fades to black, the page fades in on its
// first panel; the camera then goes panel by panel (the others dimmed), each panel's caption — Kane's words — typed in
// its corner faster than a dialogue. A tap / Space / Enter: the caption whole → the next panel; after the last one the
// whole page once more, then a fade (the next page, or the end: the caller changes the screen under the black — the
// level loads, the results come up — and the black fades out). SKIP / Esc: the end at once. The game waits meanwhile
// (Game.comicOpen). Reads the game, never changes it (Game marks the comic seen through its callback).
import { T, getLang, onLanguageChange } from '../i18n/i18n.js';
import { COMICS, COMIC_CPS, COMIC_TIMES, comicImage, comicPanels } from '../data/comics.js';
import { Sfx } from '../platform/Sfx.js';

const NBSP = '\u00a0';
const ONE_LETTER = /(^|[\s«„(])([а-яёіїєґА-ЯЁІЇЄҐ]) /g;
/** The panel never blown up past this (the art's own pixels — softer beyond). */
const MAX_ZOOM = 1.6;
const MIN_FONT = 11;
/** The keys that go on (the caption whole / the next panel); Esc skips. Every other key is swallowed while open. */
const NEXT_KEYS = new Set(['Space', 'Enter', 'NumpadEnter', 'KeyE', 'ArrowRight', 'ArrowDown']);

/**
 * A caption's typography: a dash never starts a line, French punctuation stays with its word, and (ru / uk) a
 * one-letter word (в, и, я…) never hangs at a line's end — non-breaking spaces. Words themselves are never broken (CSS).
 */
export function comicTypo(text, lang) {
  let s = String(text).replace(/ ([—–])/g, `${NBSP}$1`);
  if (lang === 'fr') s = s.replace(/« /g, `«${NBSP}`).replace(/ ([»:;!?])/g, `${NBSP}$1`);
  if (lang === 'ru' || lang === 'uk') for (let i = 0; i < 3; i++) s = s.replace(ONE_LETTER, `$1$2${NBSP}`);
  return s;
}

export class ComicView {
  /** @param {import('../core/Game.js').Game} game */
  constructor(game) {
    this.game = game;
    const $ = (id) => document.getElementById(id);
    this.el = {
      root: $('comic'), page: $('comicPage'), img: $('comicImg'), spot: $('comicSpot'), cap: $('comicCap'), text: $('comicText'),
      btns: $('comicBtns'), skip: $('comicSkip'), next: $('comicNext'),
    };
    this.open = false;
    this.phase = null;      // in · pageIn · move · type · read · overview · pageOut · out
    this.wait = 0;          // real seconds until `then`
    this.then = null;
    if (!this.el.root) return;
    this.reduced = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
    game.comicPlayer = (ids, done, opts) => this.play(ids, done, opts);
    this.el.skip.addEventListener('click', (e) => { e.stopPropagation(); Sfx.play('click'); this.skip(); });
    this.el.next.addEventListener('click', (e) => { e.stopPropagation(); Sfx.play('click'); this.advance(); }); // D222
    // a tap anywhere else: the caption whole / the next panel (the overlay covers the screen: nothing under it is
    // touched; the window's own listeners — the audio's unlock — still hear it)
    this.el.root.addEventListener('pointerdown', (e) => {
      if (e.target === this.el.skip || e.target === this.el.next) return;
      e.preventDefault();
      if (e.button === 0 || e.pointerType !== 'mouse') this.advance();
    });
    this.el.root.addEventListener('contextmenu', (e) => e.preventDefault());
    // capture: before every other key listener (the level's pause, the hero, level select's arrows)
    window.addEventListener('keydown', (e) => this._onKey(e), true);
    window.addEventListener('resize', () => { if (this.open) this._relayout(); });
    onLanguageChange(() => { if (this.open) this._relayout(); });
    game.onFrame((dt) => this._frame(dt));
  }

  /** Shows the comics `ids` in order; `done(shown)` once the last page has faded out (the black still up). */
  play(ids, done, opts = null) {
    const list = (ids || []).filter((id) => COMICS[id] && comicPanels(id).length);
    if (this.open && this.phase === 'out' && list.length) this._close(); // (D222: the last one's black still fading — done with it)
    if (this.open || !list.length) { if (done) done(false); return false; }
    const T0 = COMIC_TIMES;
    this.open = true;
    this.list = list;
    this.pageIndex = -1;
    this.done = done || null;
    this.shown = false;
    this.skipping = false;
    this.fade = opts && opts.ending ? T0.fadeEnding : T0.fade;
    this.images = list.map((id) => {
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => { im._ready = true; };
      im.onerror = () => { im._failed = true; };
      im.src = comicImage(id);
      return im;
    });
    const root = this.el.root;
    const fe = document.activeElement;
    if (fe && fe !== document.body && typeof fe.blur === 'function') fe.blur(); // (a key never presses the button under it)
    root.style.setProperty('--cfade', `${this.fade}s`);
    root.style.setProperty('--cmove', `${T0.move}s`);
    root.hidden = false;
    this.el.page.classList.remove('on', 'move');
    this._hideCaption();
    void root.offsetWidth; // (the fade starts from transparent)
    root.classList.add('on');
    document.body.classList.add('comic-open');
    this.phase = 'in';
    this._after(this.fade, () => this._nextPage());
    return true;
  }

  /** Tap / Space / Enter. */
  advance() {
    if (!this.open) return;
    switch (this.phase) {
      case 'type': this._typed(); break;
      case 'read': this._nextPanel(); break;
      case 'pageIn': case 'move': this._snap(); this._now(); break; // the move cut short: the caption at once
      case 'overview': this._pageOut(); break;
      default: break; // fading in / out: nothing to hurry
    }
  }

  /** SKIP / Esc: the comic ends now (its fade still plays). */
  skip() {
    if (!this.open || this.skipping || this.phase === 'out') return;
    this.skipping = true;
    if (this.phase === 'in') return; // the black still coming: the end follows it
    if (this.phase !== 'pageOut') this._pageOut();
  }

  // ---------------- the sequence ----------------
  _after(sec, fn) { this.wait = Math.max(0.001, sec); this.then = fn; }

  _now() { const fn = this.then; this.then = null; this.wait = 0; if (fn) fn(); }

  _frame(dt) {
    if (!this.open) return;
    if (document.documentElement.classList.contains('rotate-block')) return; // the phone held upright: the comic waits
    dt = Math.min(0.1, Math.max(0, dt || 0));
    if (this.then) {
      this.wait -= dt;
      if (this.wait <= 0) this._now();
    }
    if (this.phase === 'type') {
      const before = Math.floor(this.typedN);
      this.typedN = Math.min(this.full.length, this.typedN + dt * COMIC_CPS);
      if (Math.floor(this.typedN) !== before) this._paint();
      if (this.typedN >= this.full.length) this._typed();
    }
  }

  _nextPage() {
    this.pageIndex += 1;
    if (this.skipping || this.pageIndex >= this.list.length) { this._finish(); return; }
    const im = this.images[this.pageIndex];
    if (im._failed || (im.complete && !im.naturalWidth && !im._ready)) { this._nextPage(); return; } // a missing page: left out
    if (!im._ready && !(im.complete && im.naturalWidth)) { // still loading: a moment more (≤ 10 s)
      this.pageIndex -= 1;
      this._loadWait = (this._loadWait || 0) + 1;
      if (this._loadWait > 200) { this.images[this.pageIndex + 1]._failed = true; this._loadWait = 0; }
      this._after(0.05, () => this._nextPage());
      return;
    }
    this._loadWait = 0;
    const id = this.list[this.pageIndex];
    this.id = id;
    this.panels = comicPanels(id);
    this.caps = COMICS[id].caps;
    this.panelIndex = 0;
    this.pw = im.naturalWidth || 1536;
    this.ph = im.naturalHeight || 1024;
    const page = this.el.page;
    page.style.width = `${this.pw}px`;
    page.style.height = `${this.ph}px`;
    this.el.img.src = im.src;
    this._camera(0, false);
    void page.offsetWidth;
    page.classList.add('on');
    this.shown = true;
    this.phase = 'pageIn';
    Sfx.play('whooshLow', 0.9, { gain: 0.32, voices: 1 });
    this._after(COMIC_TIMES.pageIn, () => this._showCaption());
  }

  _nextPanel() {
    this._hideCaption();
    if (this.panelIndex < this.panels.length - 1) {
      this.panelIndex += 1;
      this._camera(this.panelIndex, true);
      this.phase = 'move';
      Sfx.play('whooshLow', 1.15, { gain: 0.18, voices: 1 });
      this._after(this._moving() ? COMIC_TIMES.move : 0.05, () => this._showCaption());
      return;
    }
    // the last panel read: the whole page once more, then the next page / the end
    this._camera(-1, true);
    this.phase = 'overview';
    this._after((this._moving() ? COMIC_TIMES.overview : 0) + COMIC_TIMES.hold, () => this._pageOut());
  }

  _pageOut() {
    this._hideCaption();
    this.phase = 'pageOut';
    this.el.page.classList.remove('on');
    this._after(COMIC_TIMES.pageOut, () => this._nextPage());
  }

  /** The pages are over (the black is up): the caller's screen changes under it, then the black fades out. */
  _finish() {
    this.phase = 'out';
    const done = this.done;
    this.done = null;
    // (seen: shown, or skipped on purpose — a page that never loaded is not)
    if (done) { try { done(this.shown || this.skipping); } catch (e) { console.error(e); } }
    this.el.root.classList.remove('on');
    this._after(this.fade, () => this._close());
  }

  _close() {
    this.open = false;
    this.phase = null;
    this.then = null;
    const root = this.el.root;
    root.hidden = true;
    root.classList.remove('on');
    this.el.page.classList.remove('on', 'move');
    this.el.img.removeAttribute('src');
    this.images = null;
    this._hideCaption();
    document.body.classList.remove('comic-open');
  }

  _onKey(e) {
    if (!this.open || this.phase === 'out') return; // (the black fading out: the game under it hears its keys again)
    e.stopImmediatePropagation(); // nothing under the comic hears a key
    if (e.code === 'Escape') { e.preventDefault(); if (!e.repeat) this.skip(); return; }
    if (NEXT_KEYS.has(e.code)) { e.preventDefault(); if (!e.repeat) this.advance(); }
  }

  // ---------------- the camera ----------------
  _moving() { return !(this.reduced && this.reduced.matches); }

  /** The page's area on screen: the safe area less a margin, above the buttons (D222: SKIP / NEXT at the bottom). */
  _view() {
    const root = this.el.root, cs = getComputedStyle(root), m = 10;
    const l = parseFloat(cs.paddingLeft) || 0, r = parseFloat(cs.paddingRight) || 0;
    const t = parseFloat(cs.paddingTop) || 0;
    const W = root.clientWidth, y = t + m;
    const bb = this.el.btns.getBoundingClientRect(), rb = root.getBoundingClientRect();
    const bottom = bb.height ? bb.top - rb.top - 8 : root.clientHeight - (parseFloat(cs.paddingBottom) || 0) - m;
    return { x: l + m, y, w: Math.max(40, W - l - r - 2 * m), h: Math.max(40, bottom - y) };
  }

  /** The page's transform showing `r` (page px) whole and centred in `area`. */
  _fit(r, area) {
    const s = Math.min(MAX_ZOOM, area.w / r.w, area.h / r.h);
    const w = r.w * s, h = r.h * s;
    const x = area.x + (area.w - w) / 2, y = area.y + (area.h - h) / 2;
    return { s, x, y, w, h, tx: x - r.x * s, ty: y - r.y * s };
  }

  /** Panel `index` (−1: the whole page) on screen; `animate` — the camera travels there. */
  _camera(index, animate) {
    this.target = index;
    const r = index < 0 ? { x: 0, y: 0, w: this.pw, h: this.ph } : this._panelRect(index);
    const area = this._view();
    const f = this._fit(r, area); // (the area ends above SKIP / NEXT: a button is never over the panel or its caption)
    this.view = f;
    const page = this.el.page, spot = this.el.spot;
    page.classList.toggle('move', !!animate && this._moving());
    page.style.transform = `translate(${f.tx.toFixed(2)}px, ${f.ty.toFixed(2)}px) scale(${f.s.toFixed(5)})`;
    spot.style.left = `${r.x}px`;
    spot.style.top = `${r.y}px`;
    spot.style.width = `${r.w}px`;
    spot.style.height = `${r.h}px`;
  }

  _panelRect(i) {
    const [x0, y0, x1, y1] = this.panels[i];
    return { x: x0 * this.pw, y: y0 * this.ph, w: (x1 - x0) * this.pw, h: (y1 - y0) * this.ph };
  }

  /** The camera's travel cut short: it stands at its target at once. */
  _snap() {
    const page = this.el.page;
    page.classList.remove('move');
    void page.offsetWidth;
  }

  /** Resize / turn / language: the camera on its panel again (no travel), the caption laid out again. */
  _relayout() {
    if (!this.panels || this.phase === 'in' || this.phase === 'out') return;
    this._snap();
    this._camera(this.target, false);
    if (this.capOn) {
      const n = Math.floor(this.typedN);
      this.full = comicTypo(T(this.capKey), getLang());
      this.typedN = Math.min(this.full.length, this.phase === 'type' ? n : this.full.length);
      this._paint();
      this._layoutCaption(this.capCorner, this.capMax);
    }
  }

  // ---------------- the caption ----------------
  _showCaption() {
    const cap = this.caps[this.panelIndex];
    if (!cap) { this.phase = 'read'; return; }
    [this.capKey, this.capCorner, this.capMax] = cap;
    this.full = comicTypo(T(this.capKey), getLang());
    this.typedN = 0;
    this._paint();
    this._layoutCaption(this.capCorner, this.capMax);
    this.el.cap.classList.remove('done');
    this.el.cap.classList.add('on');
    this.capOn = true;
    this.phase = 'type';
  }

  _typed() {
    if (this.typedN < this.full.length) { this.typedN = this.full.length; this._paint(); }
    this.el.cap.classList.add('done');
    this.phase = 'read';
  }

  _hideCaption() {
    this.capOn = false;
    this.el.cap.classList.remove('on', 'done');
  }

  /** The whole caption laid out at once, the letters not typed yet hidden (the typed ones never move). */
  _paint() {
    const n = Math.floor(this.typedN);
    if (!this.typedEl) {
      this.typedEl = document.createTextNode('');
      this.restEl = document.createElement('span');
      this.restEl.className = 'comic-rest';
      this.el.text.replaceChildren(this.typedEl, this.restEl);
    }
    this.typedEl.data = this.full.slice(0, n);
    this.restEl.textContent = this.full.slice(n);
  }

  /**
   * The caption's box in its corner of the panel (screen px): wider first (up to `lim.w` of the panel — a face near the
   * corner), a smaller font then (≥ 12 px, then ≥ 11 px), its height ≤ `lim.h` of the panel; still too big (a long
   * language on a small phone) — up to 92 % wide, then the panel's whole height. A word is never broken, the box never
   * out of its panel.
   */
  _layoutCaption(corner = 'tl', lim = null) {
    const P = this.view, cap = this.el.cap, text = this.el.text;
    if (!P) return;
    cap.dir = getLang() === 'ar' ? 'rtl' : 'ltr';
    const root = this.el.root;
    const pad = Math.round(Math.max(6, Math.min(16, Math.min(P.w, P.h) * 0.035)));
    const aw = P.w - 2 * pad, ah = P.h - 2 * pad;
    const ratio = P.w / P.h;
    const share = ratio > 2.2 ? 0.42 : ratio > 1.2 ? 0.55 : 0.92; // a wide panel: a narrow box (the art stays seen)
    const base = Math.max(13, Math.min(21, Math.min(root.clientWidth * 0.0135, root.clientHeight * 0.024)));
    const fits = (limit) => text.scrollWidth <= text.clientWidth + 1 && cap.offsetHeight <= limit;
    const wMax = Math.min(0.92, (lim && lim.w) || 0.92), hMax = Math.min(1, (lim && lim.h) || 0.5);
    const k0 = Math.min(share, wMax);
    const passes = [[wMax, Math.min(base, 12), hMax], [wMax, MIN_FONT, hMax], [0.92, MIN_FONT, Math.max(0.5, hMax)], [0.92, MIN_FONT, 1]];
    let ok = false;
    for (const [kMax, fsMin, hShare] of passes) {
      const limit = ah * hShare;
      for (let fs = base; fs >= fsMin - 1e-6 && !ok; fs -= 0.5) {
        cap.style.fontSize = `${fs}px`;
        for (let k = k0; k <= kMax + 0.001 && !ok; k = k >= kMax ? kMax + 1 : Math.min(kMax, k + 0.1)) {
          cap.style.maxWidth = `${Math.floor(aw * k)}px`;
          ok = fits(limit);
        }
      }
      if (ok) break;
    }
    const w = cap.offsetWidth, h = cap.offsetHeight;
    const left = corner[1] === 'r' ? P.x + P.w - pad - w : P.x + pad;
    const top = corner[0] === 'b' ? P.y + P.h - pad - h : P.y + pad;
    cap.style.left = `${Math.round(left)}px`;
    cap.style.top = `${Math.round(top)}px`;
  }
}
