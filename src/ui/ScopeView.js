// D175 (user: "the scope from above — a round scope ×2.5, an area that magnifies the current picture"; D174's first-person
// view replaced): the sniper rifle's scope as a magnifier — a circle over the aim point shows the same top-down picture
// there ×2.5 (the renderer draws the scene a second time into the circle: Renderer3D._renderLens), a reticle on it; the
// aim is its centre. Presentation and input glue (as TouchControls): the run never knows the scope is on — its aim is the
// lens's centre (Game's pointer mapper).
//   Desktop: the right mouse button in / out, the lens follows the cursor, the left button fires, Shift holds the breath.
//   Touch: the scope button in / out, the stick moves the lens (the hero stands), the right part of the screen fires.
// The hands sway a little (Shift / crouched: less), a shot kicks the lens up. Out by itself: another gun, a roll, cover,
// a grenade, an interaction, a pause, a dialogue, the run's end.
import { STATES } from '../core/GameStateMachine.js';
import { T, onLanguageChange } from '../i18n/i18n.js';

/**
 * zoom — the magnification; size — the lens's radius, part of the screen's smaller side (min / max: CSS px); sway — the
 * hands' sway (part of the smaller side), breath — its part held (Shift / crouched); kick — the recoil's lift (part of the
 * smaller side), back in `kickBack` s; stick — the lens's speed on a phone at a full tilt (views / s); edge — the lens's
 * centre kept this far (CSS px) inside the screen.
 */
// D216 (user: "the scope half the size; let him walk in it — slowly, the scope swaying more"): size / min / max halved;
// walking (PC) — the sway × `walk`, plus the steps' bob (`bob`, part of the smaller side), eased in / out over `ease` s
// D218 (user: "the scope on a phone — moved by dragging a finger"): `drag` — the lens follows a finger's drag on the
// right part of the screen (× its travel); a touch shorter than `tapMs` ms that travelled under `tapMove` CSS px fires
export const SCOPE = { zoom: 2.5, size: 0.15, min: 56, max: 150, sway: 0.009, breath: 0.35, kick: 0.07, kickBack: 0.45, stick: 0.85, edge: 28, walk: 2.6, bob: 0.012, ease: 0.25, drag: 1, tapMove: 14, tapMs: 320 };

const P = { x: 0, y: 0 }, Q = { x: 0, y: 0 };

export class ScopeView {
  /** @param {import('../core/Game.js').Game} game */
  constructor(game) {
    this.game = game;
    this.input = game.input;
    this.on = false;
    this.zoom = SCOPE.zoom;
    this.cx = 0; this.cy = 0; this.r = 100;  // the lens: its centre (client px — the aim) and radius (CSS px)
    this.wx = 0; this.wy = 0;               // touch: the lens's ground point (the stick moves it; the camera may lean)
    this.t = 0;
    this.kick = 0;
    this.lastShot = -Infinity;
    this.range = 0;
    this._can = null;
    game.scope = this;

    // the lens's rim, its reticle, the range below it; the hint at the bottom (position: fixed — client px)
    const root = document.getElementById('screen-game');
    const el = document.createElement('div');
    el.className = 'scope-overlay';
    el.innerHTML = '<div class="scope-lens"><svg class="scope-cross" viewBox="-100 -100 200 200" aria-hidden="true">'
      + '<path class="thick" d="M-100 0H-40M40 0H100M0 -100V-40M0 40V100"/>'
      + '<path class="thin" d="M-40 0H-4M4 0H40M0 -40V-4M0 4V40"/>'
      + '<path class="dots" d="M-30 0h0M-20 0h0M-10 0h0M10 0h0M20 0h0M30 0h0M0 10v0M0 20v0M0 30v0M0 -10v0M0 -20v0M0 -30v0"/>'
      + '<circle class="dot" r="1.6"/></svg></div>'
      + '<span class="scope-read" id="scopeRead"></span><span class="scope-hint" id="scopeHint"></span>';
    const cv = document.getElementById('world3d');
    if (cv && cv.parentElement === root) cv.after(el); else root.prepend(el); // (right over the picture: every HUD piece and button stays on top)
    this.el = el;
    this.lensEl = el.querySelector('.scope-lens');
    this.read = el.querySelector('#scopeRead');
    this.hintEl = el.querySelector('#scopeHint');
    this._hint();
    onLanguageChange(() => { this._hint(); this._txt = ''; });

    const canvas = document.getElementById('world3d');
    this.canvas = canvas;
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 2) return;
      e.preventDefault();
      if (this.on) this.exit(); else this.enter();
    });
    // the touch button and the desktop's HUD button
    for (const id of ['scopeBtn', 'hudScope']) {
      const b = document.getElementById(id);
      if (b) b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (this.on) this.exit(); else this.enter(); });
    }
    game.onFrame((dt) => this.update(dt));
    game.sm.onChange((state) => { if (state !== STATES.RUNNING) this.exit(); });
  }

  _hint() { this.hintEl.textContent = T(this.game.touchMode ? 'hud.scopeHintTouch' : 'hud.scopeHintPc'); }

  /** May the scope be up now — a sniper rifle in his hands, free to aim. */
  can() {
    const g = this.game, r = g.run;
    if (!r || !g.sm.is(STATES.RUNNING) || g.dialogueOpen || g.comicOpen || g.loading || r.over || !r.weapon || !g.renderer3d) return false;
    const p = r.player;
    return p.alive && r.weapon.stats.cls === 'sniper' && !p.dodging && !p.takedown && !r.grenadeArmed && !r.transit && !(r.grenadePreview && r.grenadePreview.active);
  }

  enter() {
    if (this.on || !this.can()) return;
    const g = this.game, run = g.run, p = run.player, r3 = g.renderer3d, inp = this.input;
    this.on = true;
    this.kick = 0;
    this.lastShot = run.weapon.lastShotAt;
    // where the lens opens: the cursor (desktop); on a phone the locked target, else ahead of him (a quarter of the view)
    if (g.touchMode) {
      const lock = run.autoAim && run.autoAim.target, v = r3.rig.view;
      const a = Number.isFinite(p.aimAngle) ? p.aimAngle : p.bodyAngle || 0;
      if (lock && lock.alive) { this.wx = lock.x; this.wy = lock.y; } else { this.wx = p.x + Math.cos(a) * v.h * 0.25; this.wy = p.y + Math.sin(a) * v.h * 0.25; }
    }
    // (D216, user: he walks in the scope — slowly: systems/PlayerController.js `scoped`; D218: on a phone too — the stick
    // walks him, a finger's drag on the right moves the lens: ui/TouchControls.js)
    inp.moveLock = false;
    p.scoped = true;
    this.mv = 0;
    document.body.classList.add('scoped');
    r3.scope = this;
    this._hint();
    this.lens(0);
  }

  exit() {
    if (!this.on) return;
    this.on = false;
    this.input.moveLock = false;
    if (this.game.run) this.game.run.player.scoped = false;
    document.body.classList.remove('scoped');
    if (this.game.renderer3d) this.game.renderer3d.scope = null;
    if (this.game.touchMode) this.input.clearAim();
    else { const pt = this.input.pointer; this.input.setAimClient(pt.clientX, pt.clientY); } // (the cursor aims again)
  }

  /**
   * The lens for this frame (the renderer calls it before drawing it — the rim and the picture never a frame apart):
   * its centre (the cursor / the stick's ground point, the sway, the recoil), its radius; the rim placed. Returns it in
   * the canvas's CSS px ({x, y, r}) or null. Presentation only: the run reads the centre as its aim.
   */
  lens(frameDt) {
    const g = this.game, r3 = g.renderer3d, run = g.run, inp = this.input;
    if (!this.on || !r3 || !run) return null;
    const dt = Math.min(0.1, Math.max(0, frameDt || 0));
    this.t += dt;
    const W = r3.viewW, H = r3.viewH, L = r3.viewLeft || 0, Tp = r3.viewTop || 0, m = Math.min(W, H);
    const R = Math.min(m * 0.45, Math.max(SCOPE.min, Math.min(SCOPE.max, m * SCOPE.size)));
    const E = SCOPE.edge;
    let bx, by;
    if (g.touchMode) {
      // the lens's ground point (a finger's drag moves it — drag(); the camera's lean never does); kept on the screen
      r3.projectToScreen(this.wx, this.wy, 0, P);
      const sx = Math.max(E, Math.min(W - E, P.x)), sy = Math.max(E, Math.min(H - E, P.y));
      if (sx !== P.x || sy !== P.y || P.behind) { r3.screenToGround(L + sx, Tp + sy, Q, 0); this.wx = Q.x; this.wy = Q.y; }
      bx = L + sx; by = Tp + sy;
    } else {
      const pt = inp.pointer;
      bx = Math.max(L + E, Math.min(L + W - E, pt.clientX)); by = Math.max(Tp + E, Math.min(Tp + H - E, pt.clientY));
    }
    // the recoil (a shot kicks the lens up, back in kickBack s); the hands' sway (held breath / crouched: less)
    const w = run.weapon;
    if (w && w.lastShotAt > this.lastShot) { this.lastShot = w.lastShotAt; this.kick = SCOPE.kick * m; }
    this.kick = Math.max(0, this.kick - ((SCOPE.kick * m) / SCOPE.kickBack) * dt);
    const steady = inp.isDown('run') || run.player.stance === 'crouch' ? SCOPE.breath : 1;
    // (D216: walking — a wider sway and the steps' bob, eased in and out)
    const pl = run.player, walking = Math.hypot(pl.vx || 0, pl.vy || 0) > 6 ? 1 : 0;
    this.mv = (this.mv || 0) + (walking - (this.mv || 0)) * Math.min(1, dt / SCOPE.ease);
    const A = SCOPE.sway * m * steady * (1 + this.mv * (SCOPE.walk - 1)), B = SCOPE.bob * m * this.mv, t = this.t;
    this.cx = bx + A * (Math.sin(t * 0.83) * 0.6 + Math.sin(t * 2.1 + 1) * 0.4) + B * Math.sin(t * 4.2);
    this.cy = by + A * (Math.sin(t * 1.07 + 2) * 0.6 + Math.sin(t * 1.7) * 0.4) + B * Math.abs(Math.sin(t * 4.2)) - this.kick;
    this.r = R;
    inp.setAimClient(this.cx, this.cy); // (the aim stays on even with no finger down)
    // the rim and the readout follow it
    const d = Math.round(R * 2);
    if (d !== this._d) { this._d = d; this.lensEl.style.width = this.lensEl.style.height = `${d}px`; }
    this.lensEl.style.transform = `translate(${(this.cx - R).toFixed(1)}px, ${(this.cy - R).toFixed(1)}px)`;
    this.read.style.transform = `translate(${this.cx.toFixed(1)}px, ${(this.cy + R + 8).toFixed(1)}px) translateX(-50%)`;
    return { x: this.cx - L, y: this.cy - Tp, r: R };
  }

  /** D218: a finger's drag on the phone's right part (CSS px) — the lens's ground point moved by it on the screen. */
  drag(dx, dy) {
    const r3 = this.game.renderer3d;
    if (!this.on || !r3) return;
    r3.projectToScreen(this.wx, this.wy, 0, P);
    r3.screenToGround((r3.viewLeft || 0) + P.x + dx * SCOPE.drag, (r3.viewTop || 0) + P.y + dy * SCOPE.drag, Q, 0);
    if (Number.isFinite(Q.x) && Number.isFinite(Q.y)) { this.wx = Q.x; this.wy = Q.y; }
  }

  update(dt) {
    const can = this.can();
    if (can !== this._can) { this._can = can; document.body.classList.toggle('can-scope', can); }
    if (!this.on) return;
    if (!can) { this.exit(); return; }
    const inp = this.input;
    for (const a of ['dash', 'cover', 'interact', 'throwGrenade', 'takedown']) if (inp.peekPressed(a)) { this.exit(); return; }
    // the range to the cross (metres)
    const run = this.game.run, p = run.player;
    this.game.renderer3d.screenToGround(this.cx, this.cy, Q, 0);
    const m = Math.round(Math.hypot(Q.x - p.x, Q.y - p.y) / 30);
    const txt = `${T('hud.scopeRange', { d: m })} · ×${this.zoom}`;
    if (txt !== this._txt) { this._txt = txt; this.read.textContent = txt; }
  }
}
