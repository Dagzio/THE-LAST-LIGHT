// D229 (H5 engines/3d-threejs.md §5.5, the reference's glcheck.js): after its GPU process crashed (weak Android phones —
// a sad face on the canvas) Chrome may refuse WebGL to the page for a while, or until the browser is restarted. Then
// neither the lost context comes back nor a reload helps — a reloaded game would wait on its splash forever. While
// WebGL is refused the splash comes up over everything with a message in place of the bar / TAP TO PLAY; boot.js
// starts the game, render-guard.js reloads it, once WebGL can be made again.
import { T } from '../i18n/i18n.js';

export function showGlBlocked(on) {
  const el = document.getElementById('screen-splash');
  if (!el) return;
  let msg = el.querySelector('.gl-msg');
  if (on && !msg) {
    msg = document.createElement('p');
    msg.className = 'gl-msg';
    msg.setAttribute('role', 'alert');
    (el.querySelector('.splash-bottom') || el).appendChild(msg);
  }
  if (msg) msg.textContent = T('gl.blocked');
  el.classList.toggle('gl-blocked', !!on);
}
