// D174 (user: "let's try the first-person scope"): the sniper rifle's scope — a first-person view from the hero's eye
// along the aim, magnified (two zooms), seen through a lens with a reticle. The simulation stays as it is (2D on the
// ground): the hero stands, the aim point is where the cross lies (a wall, the ground, a man — one up high: at him,
// D168) and the round flies there along the view's direction. Presentation and input glue (as TouchControls): the run
// never knows the scope is on.
//   Desktop: the right mouse button in / out (the mouse looks — pointer lock when the browser allows it, else the plain
//   movement), the wheel — the zoom, the left button fires; Shift holds the breath (less sway).
//   Touch: the scope button in / out, the stick looks, the right part of the screen fires.
// Out by itself: another gun, a roll, cover, a grenade, an interaction, a pause, a dialogue, the run's end.
import { STATES } from '../core/GameStateMachine.js';
import { T, onLanguageChange } from '../i18n/i18n.js';
import { BLOCK, overFilter } from '../systems/Collision.js';

/**
 * fov — the vertical field of view of each zoom (°; the top-down camera's is 30, so ×4 / ×8 roughly); eye — the eye's
 * height (units); pitchMax — how far up / down (rad); mouse — rad a mouse pixel at the first zoom (finer with the zoom);
 * stick — rad/s at a full tilt; sway — the hands' sway (rad), breath — its part held (Shift / crouched); kick — the
 * recoil's lift (rad), back in `kickBack` s; range — the farthest look (units).
 */
export const SCOPE = { fov: [16, 7], eye: 50, pitchMax: 0.4, mouse: 0.0013, stick: 0.75, sway: 0.0032, breath: 0.35, kick: 0.045, kickBack: 0.45, range: 2400 };

export class ScopeView {
  /** @param {import('../core/Game.js').Game} game */
  constructor(game) {
    this.game = game;
    this.input = game.input;
    this.on = false;
    this.yaw = 0; this.pitch = 0;          // where he aims (rad)
    this.yawNow = 0; this.pitchNow = 0;    // …with the sway and the recoil (the view, the shot)
    this.zoom = 0;
    this.fov = SCOPE.fov[0];
    this.eye = SCOPE.eye;
    this.range = SCOPE.range;
    this.halfH = 0.2;                      // the horizontal half field (rad) — the renderer's visibility
    this.t = 0;
    this.kick = 0;
    this.lastShot = -Infinity;
    this.hit = { x: 0, y: 0, elev: 0, d: 0, e: null };
    this._can = null;
    this._over = overFilter(); // (the view passes over the low things below its line — a container under the crane)
    game.scope = this;

    // the lens: everything round its circle black, the reticle, the range and the zoom, a hint
    const root = document.getElementById('screen-game');
    const el = document.createElement('div');
    el.className = 'scope-overlay';
    el.innerHTML = '<div class="scope-lens"><svg class="scope-cross" viewBox="-100 -100 200 200" aria-hidden="true">'
      + '<path class="thick" d="M-100 0H-34M34 0H100M0 -100V-34M0 34V100"/>'
      + '<path class="thin" d="M-34 0H-3M3 0H34M0 -34V-3M0 3V34"/>'
      + '<path class="dots" d="M-24 0h0M-16 0h0M-8 0h0M8 0h0M16 0h0M24 0h0M0 8v0M0 16v0M0 24v0M0 -8v0M0 -16v0M0 -24v0"/>'
      + '<circle class="dot" r="1.3"/></svg>'
      + '<span class="scope-read" id="scopeRead"></span></div><span class="scope-hint" id="scopeHint"></span>';
    const cv = document.getElementById('world3d');
    if (cv && cv.parentElement === root) cv.after(el); else root.prepend(el); // (right over the picture: every HUD piece and button stays on top)
    this.el = el;
    this.read = el.querySelector('#scopeRead');
    this.hintEl = el.querySelector('#scopeHint');
    this._hint();
    onLanguageChange(() => this._hint());

    const canvas = document.getElementById('world3d');
    this.canvas = canvas;
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 2) return;
      e.preventDefault();
      if (this.on) this.exit(); else this.enter();
    });
    // the mouse looks (its movement; locked or not)
    window.addEventListener('pointermove', (e) => {
      if (!this.on || e.pointerType !== 'mouse') return;
      const k = SCOPE.mouse * (this.fov / SCOPE.fov[0]);
      this._look((e.movementX || 0) * k, -(e.movementY || 0) * k);
    });
    document.addEventListener('pointerlockchange', () => {
      if (this.on && this._locked && document.pointerLockElement !== canvas) this.exit(); // (Esc: the browser let it go)
      this._locked = document.pointerLockElement === canvas;
    });
    // the wheel: the zoom (not the weapon) while on
    this.input.wheelHook = (dy) => { if (!this.on) return false; this.zoom = dy > 0 ? 0 : 1; return true; };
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
    if (!r || !g.sm.is(STATES.RUNNING) || g.dialogueOpen || g.loading || r.over || !r.weapon) return false;
    const p = r.player;
    return p.alive && r.weapon.stats.cls === 'sniper' && !p.dodging && !p.takedown && !r.grenadeArmed && !r.transit && !(r.grenadePreview && r.grenadePreview.active);
  }

  enter() {
    if (this.on || !this.can()) return;
    const p = this.game.run.player;
    this.on = true;
    this.yaw = Number.isFinite(p.aimAngle) ? p.aimAngle : p.bodyAngle || 0;
    this.pitch = 0; this.kick = 0; this.zoom = 0; this.fov = SCOPE.fov[0];
    this.lastShot = this.game.run.weapon.lastShotAt;
    this.input.moveLock = true;
    this.input.setAimClient(window.innerWidth / 2, window.innerHeight / 2); // (an aim there is: the scope's point)
    document.body.classList.add('scoped');
    if (this.game.renderer3d) this.game.renderer3d.scope = this;
    this._hint();
    this._trace();
    if (!this.game.touchMode && this.canvas.requestPointerLock) {
      try { const r = this.canvas.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* the plain movement then */ }
    }
  }

  exit() {
    if (!this.on) return;
    this.on = false;
    this.input.moveLock = false;
    document.body.classList.remove('scoped');
    if (this.game.renderer3d) this.game.renderer3d.scope = null;
    if (document.pointerLockElement === this.canvas && document.exitPointerLock) document.exitPointerLock();
    if (this.game.touchMode) this.input.clearAim();
  }

  _look(dyaw, dpitch) {
    this.yaw = Math.atan2(Math.sin(this.yaw + dyaw), Math.cos(this.yaw + dyaw));
    this.pitch = Math.max(-SCOPE.pitchMax, Math.min(SCOPE.pitchMax, this.pitch + dpitch));
  }

  update(dt) {
    const can = this.can();
    if (can !== this._can) { this._can = can; document.body.classList.toggle('can-scope', can); }
    if (!this.on) return;
    if (!can) { this.exit(); return; }
    const inp = this.input;
    for (const a of ['dash', 'cover', 'interact', 'throwGrenade', 'takedown']) if (inp.peekPressed(a)) { this.exit(); return; }
    dt = Math.min(0.1, Math.max(0, dt || 0));
    this.t += dt;
    // the stick looks (touch)
    const ax = inp.sourceAxes.get('touch');
    if (ax && (ax.x || ax.y)) { const k = SCOPE.stick * (this.fov / SCOPE.fov[0]) * dt; this._look(ax.x * Math.abs(ax.x) * k * 1.6, -ax.y * Math.abs(ax.y) * k); }
    // the zoom eased; the sway (held breath / crouched: less); the recoil
    this.fov += (SCOPE.fov[this.zoom] - this.fov) * Math.min(1, dt * 10);
    const run = this.game.run, w = run.weapon;
    if (w.lastShotAt > this.lastShot) { this.lastShot = w.lastShotAt; this.kick = SCOPE.kick; }
    this.kick = Math.max(0, this.kick - (SCOPE.kick / SCOPE.kickBack) * dt);
    const steady = inp.isDown('run') || run.player.stance === 'crouch' ? SCOPE.breath : 1;
    const A = SCOPE.sway * steady * (this.fov / SCOPE.fov[0]) ** 0.3, t = this.t;
    this.yawNow = this.yaw + A * (Math.sin(t * 0.83) * 0.6 + Math.sin(t * 2.1 + 1) * 0.4);
    this.pitchNow = this.pitch + this.kick + A * (Math.sin(t * 1.07 + 2) * 0.6 + Math.sin(t * 1.7) * 0.4);
    const r3 = this.game.renderer3d, asp = r3 ? r3.viewW / Math.max(1, r3.viewH) : 16 / 9;
    this.halfH = Math.atan(Math.tan((this.fov * Math.PI) / 360) * asp);
    this._trace();
    const m = Math.round(this.hit.d / 30);
    const txt = `${T('hud.scopeRange', { d: m })} · ×${this.zoom ? 8 : 4}`;
    if (txt !== this._txt) { this._txt = txt; this.read.textContent = txt; }
  }

  /**
   * Where the cross lies: along the view from the eye — the first wall / tall thing on the ground's line, the ground
   * itself when looking down, or a man whose body the line crosses (his height counts: one up high is hit up there).
   */
  _trace() {
    const run = this.game.run, p = run.player, r3 = this.game.renderer3d;
    const yaw = this.yawNow, pitch = this.pitchNow, c = Math.cos(yaw), s = Math.sin(yaw), tp = Math.tan(pitch);
    const R = Math.min(this.range, run.weapon.stats.range * 1.15);
    const g0 = r3 && r3._elevAt ? r3._elevAt(run, p.x, p.y) : 0, eyeH = g0 + this.eye;
    const w = run.levelWorld.world;
    let D = R;
    const f = this._over.set(p.x, p.y, eyeH, p.x + c * R, p.y + s * R, eyeH + tp * R);
    const t = w.segmentHit(p.x, p.y, p.x + c * R, p.y + s * R, 0, f, BLOCK.BULLET);
    if (t !== Infinity) D = Math.max(20, t * R);
    if (tp < -1e-3) D = Math.min(D, Math.max(20, (eyeH - 0) / -tp));
    let hitE = null;
    for (const e of run.enemies) {
      if (!e.alive || e.protect) continue;
      const dx = e.x - p.x, dy = e.y - p.y, along = dx * c + dy * s;
      if (along <= 10 || along > D) continue;
      if (Math.abs(-dx * s + dy * c) > e.radius * 1.1) continue;
      const h = eyeH + tp * along, base = e.elev || 0;
      if (h < base - 6 || h > base + 64) continue;
      D = along; hitE = e;
    }
    const H = this.hit;
    if (hitE) { H.x = hitE.x; H.y = hitE.y; H.elev = hitE.elev > 0 ? hitE.elev : 0; } else { H.x = p.x + c * D; H.y = p.y + s * D; H.elev = 0; }
    H.d = D; H.e = hitE;
  }

  /** The aim point for the run (Game's pointer mapper while the scope is on). */
  aimPoint(out) { out.x = this.hit.x; out.y = this.hit.y; out.elev = this.hit.elev; return out; }
}
