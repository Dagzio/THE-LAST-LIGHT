// Entry point: shows the splash at once (H5 §1), preloads the game behind a real progress bar (H5 3D guide §7),
// then starts it. TAP TO PLAY replaces the bar only when everything is loaded; taps before that are ignored.
import { installBrowserHygiene } from './platform/BrowserHygiene.js';
import { applyTranslations } from './i18n/i18n.js';
import { startPreload, onProgress, loaded, gameStarted, gameReady, warmProgress } from './loader.js';
import { canWebGL, whenWebGL } from './render3d/render-guard.js';
import { showGlBlocked } from './platform/GlBlocked.js';

installBrowserHygiene();
applyTranslations();

const splash = document.getElementById('screen-splash');
const bar = document.getElementById('loadBar');
const fill = document.getElementById('loadFill');
const pct = document.getElementById('loadPct');
// D64 / D69: the splash art always fills the screen (cover, anchored at the top: a screen wider than 16:9 loses the
// bottom, a narrower one the sides evenly), so the logo column, the loading bar and TAP TO PLAY are placed by points of
// the picture itself: the logo between the lamp (left) and the moon, its bottom above the ground, never wider than the
// gap between them; the bar low in the centre — kept on screen when the bottom of the picture is cut.
// D74 (user decision): on screens wider than 16:9 the cut is shared — top and bottom evenly — but the top never goes
// below the lighthouse lantern (`maxTop` of the picture height): more of the ground shows on wide phones. D75: phones only.
// D79 (ORPHEUS: GHOST INDEX splash, user request): the logo sits at the top, right of the hero (centre at x 0.70,
// y 0.16 of the picture), never wider than `gap` of it; the bar low in the centre over the walkway.
const ART = { w: 1672, h: 941, x: 0.7, y: 0.16, ground: 0.42, gap: 0.44, gapMobile: 0.46, barY: 0.88, barW: 0.4, maxTop: 0 };
const inner = document.getElementById('splashInner');
const bg = document.getElementById('splashBg');
// D70: the mobile version has a 20 % bigger logo (styles/ui.css) — it may reach a little past the lamp-moon gap
// (D229: a phone by index.html's isHandheld(), as the rest of the game — not the media query alone)
const MOBILE = typeof window.HANDHELD === 'boolean' ? window.HANDHELD : typeof matchMedia === 'function' && matchMedia('(hover: none) and (pointer: coarse)').matches;
function placeSplash() {
  if (!splash.classList.contains('active')) return;
  const W = innerWidth, H = innerHeight, k = Math.max(W / ART.w, H / ART.h);
  const iw = ART.w * k, ih = ART.h * k, ox = (W - iw) / 2;
  const over = ih - H;                                               // > 0: wider than 16:9 — the height is cut
  // D75: the shared cut is for phones only; the PC version keeps the picture anchored at the top (as before D74)
  const top = MOBILE && over > 0.5 ? Math.min(over / 2, ART.maxTop * ih) : 0;
  const oy = -top;
  bg.style.objectPosition = over > 0.5 ? `50% ${((top / over) * 100).toFixed(2)}%` : '50% 0%';
  const bw = Math.min(iw * ART.barW, W * 0.8, 900);
  const bh = Math.max(14, bw * 0.052);
  const barY = Math.min(oy + ih * ART.barY, H * 0.875);              // on screen even when the bottom is cut
  splash.style.setProperty('--splash-logo-max', `${Math.round(Math.min(iw * (MOBILE ? ART.gapMobile : ART.gap), W - 24))}px`);
  splash.style.setProperty('--splash-bw', `${Math.round(bw)}px`);
  splash.style.setProperty('--bar-x', `${Math.round(W / 2)}px`);
  splash.style.setProperty('--bar-y', `${Math.round(barY)}px`);
  const logo = inner.querySelector('.logo');
  const lw = logo.offsetWidth, lh = logo.offsetHeight;                 // after the width cap above
  const ground = Math.min(oy + ART.ground * ih, barY - bh / 2 - 16);   // above the ground and above the bar
  let cy = oy + ART.y * ih;
  cy = Math.max(lh / 2 + 8, Math.min(cy, ground - 10 - lh / 2));       // never on the ground, never off the top
  const cx = Math.min(W - lw / 2 - 12, Math.max(lw / 2 + 12, ox + ART.x * iw));
  splash.style.setProperty('--splash-x', `${Math.round(cx)}px`);
  splash.style.setProperty('--splash-y', `${Math.round(cy - lh / 2)}px`);
}
placeSplash();
addEventListener('resize', placeSplash);
requestAnimationFrame(() => splash.querySelectorAll('.fade').forEach((n) => n.classList.add('show')));
const shownAt = performance.now();

onProgress((p) => {
  const n = Math.floor(p * 100);
  fill.style.setProperty('--p', `${(p * 100).toFixed(1)}%`); // D66: the fill reveals its inner layer
  pct.textContent = `${n}%`;
  bar.setAttribute('aria-valuenow', String(n));
});

// D229 (H5 3d-threejs §5.5): right after the GPU lost a context Chrome can hold WebGL back — a renderer made then fails and
// the splash would stand still. The game (three.js) is imported once WebGL can be made: 5 s of waiting quietly, then the
// splash says so (close and reopen the game) and keeps checking — WebGL back, the game starts after all
async function webglReady() {
  const until = performance.now() + 5000;
  while (!canWebGL()) {
    if (performance.now() > until) { showGlBlocked(true); await whenWebGL(); showGlBlocked(false); return; }
    await new Promise((r) => setTimeout(r, 500));
  }
}

startPreload()
  .then(webglReady)
  .then(() => import('./main.js'))
  .then((m) => { gameStarted(); m.startGame({ loaded, shownAt, warmProgress }); gameReady(); })
  .catch((e) => console.error('Game failed to start', e));
