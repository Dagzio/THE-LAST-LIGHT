// Touch adapter (decision D12, 04_ARCH §15): a floating virtual stick in the left part of the screen; D93 (user): the
// right part is the trigger (a tap fires once, a hold keeps firing) while the aim locks onto the nearest target by
// itself (MissionRun aim assist); neon action buttons (DASH, RELOAD…) bottom-right. It only feeds InputManager sources — gameplay code is the
// same for keyboard and touch. Shown only on touch devices. Multi-touch: each pointer is tracked by id.
// D190: in the chase's car the stick gives way to a steering wheel (bottom-left; its turn — the move axis' x) and a
// brake pedal among the buttons.
import { STATES } from '../core/GameStateMachine.js';
import { SCOPE } from './ScopeView.js'; // D218: the scope's drag / tap thresholds

const SOURCE = 'touch';
const STICK_ZONE = 0.45;     // left 45% of the screen width starts the stick
const STICK_RADIUS = 50;     // CSS px of thumb travel for full speed (D74: the stick is 10 % smaller)
const DEAD_ZONE = 0.12;
// D190 (user: "a steering wheel on the left, as in racing games — turned, not the stick"): the chase's wheel
const WHEEL_MAX = 1.75;      // rad of its turn either way for full lock (~100°)
const WHEEL_DEAD = 0.04;     // part of it that is still straight ahead
const WHEEL_HUB = 14;        // CSS px round its middle where a finger's angle means nothing

export class TouchControls {
  /** @param {import('../core/Game.js').Game} game */
  constructor(game) {
    this.game = game;
    this.input = game.input;
    this.root = document.getElementById('touchControls');
    this.stick = document.getElementById('touchStick');
    this.knob = document.getElementById('touchKnob');
    this.stickPointer = null;
    this.aimPointer = null;
    this.scopeDrag = null; // D218: the scope's finger — { x, y (last), t0, moved }
    this.baseX = 0;
    this.baseY = 0;
    this.wheel = document.getElementById('touchWheel');
    this.wheelSvg = this.wheel ? this.wheel.querySelector('svg') : null;
    this.wheelPointer = null;
    this.wheelRot = 0; this.wheelAt = 0; this.wheelX = 0; this.wheelY = 0;

    const coarse = matchMedia('(pointer: coarse)');
    const markTouch = () => { document.body.classList.add('touch'); game.touchMode = true; }; // D74: auto fire on touch
    if (coarse.matches) markTouch();
    window.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') markTouch(); }, true);

    const canvas = document.getElementById('world3d'); // the stick lives on the 3D map canvas
    canvas.addEventListener('pointerdown', (e) => this._stickDown(e));
    if (this.wheel) this.wheel.addEventListener('pointerdown', (e) => this._wheelDown(e));
    window.addEventListener('pointermove', (e) => this._stickMove(e));
    window.addEventListener('pointerup', (e) => this._stickUp(e));
    window.addEventListener('pointercancel', (e) => this._stickUp(e));

    this.root.querySelectorAll('[data-touch-action]').forEach((btn) => {
      const action = btn.dataset.touchAction;
      const press = (e) => {
        e.preventDefault();
        if (!this.game.sm.is(STATES.RUNNING)) return;
        btn.classList.add('pressed');
        this.input.setSourceAction(SOURCE, action, true);
      };
      const release = () => {
        btn.classList.remove('pressed');
        this.input.setSourceAction(SOURCE, action, false);
      };
      btn.addEventListener('pointerdown', press);
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('pointerleave', release);
    });

    // D61: the grenade button opens the grenade wheel (ui/GrenadeWheel.js)

    // Leaving RUNNING (pause, popups, exit) drops every touch so nothing sticks on resume.
    game.sm.onChange((state) => { if (state !== STATES.RUNNING) this.reset(); });
  }

  _stickDown(e) {
    if (e.pointerType === 'mouse') return;
    if (!this.game.sm.is(STATES.RUNNING)) return;
    if (e.clientX > window.innerWidth * STICK_ZONE) { this._aimDown(e); return; }
    if (this.game.run && this.game.run.chase) return; // (D190: in the car — the wheel, no stick)
    if (this.stickPointer !== null) return;
    this.stickPointer = e.pointerId;
    this.baseX = e.clientX;
    this.baseY = e.clientY;
    this.stick.style.transform = `translate(${this.baseX}px, ${this.baseY}px)`;
    this.knob.style.transform = 'translate(0px, 0px)';
    this.root.classList.add('stick-active');
  }

  _aimDown(e) {
    if (this.aimPointer !== null) return;
    // D93 (user): the right part of the screen is the trigger — a tap fires, a hold keeps firing; the aim is the aim
    // assist's (the nearest target locked). With a grenade armed the finger also picks where it lands.
    const run = this.game.run;
    if (!run) return;
    // D218 (user: "the scope on a phone — by dragging a finger"): the scope up — this finger's drag moves the lens, a short
    // tap (ScopeView SCOPE.tapMs / tapMove) fires once; holding never fires
    const sc = this.game.scope;
    if (sc && sc.on && !run.grenadeArmed) { this.aimPointer = e.pointerId; this.scopeDrag = { x: e.clientX, y: e.clientY, t0: performance.now(), moved: 0 }; return; }
    this.aimPointer = e.pointerId;
    this.aimGrenade = !!run.grenadeArmed;
    if (this.aimGrenade) this.input.setAimClient(e.clientX, e.clientY);
    this.input.setSourceAction(SOURCE, 'fire', true);
    document.body.classList.add('touch-firing');
  }

  /** D190: a finger on the wheel — it turns with the finger round its middle (the car's wheel: the move axis' x). */
  _wheelDown(e) {
    if (e.pointerType === 'mouse' || !this.game.sm.is(STATES.RUNNING) || this.wheelPointer !== null) return;
    e.preventDefault();
    const r = this.wheel.getBoundingClientRect();
    this.wheelX = r.left + r.width / 2; this.wheelY = r.top + r.height / 2;
    this.wheelPointer = e.pointerId;
    this.wheelAt = Math.atan2(e.clientY - this.wheelY, e.clientX - this.wheelX);
    this.wheel.classList.add('held');
  }

  _wheelMove(e) {
    const dx = e.clientX - this.wheelX, dy = e.clientY - this.wheelY;
    if (Math.hypot(dx, dy) < WHEEL_HUB) return;
    const a = Math.atan2(dy, dx), d = Math.atan2(Math.sin(a - this.wheelAt), Math.cos(a - this.wheelAt));
    this.wheelAt = a;
    this.wheelRot = Math.max(-WHEEL_MAX, Math.min(WHEEL_MAX, this.wheelRot + d));
    this._wheelSet();
  }

  _wheelSet() {
    const k = this.wheelRot / WHEEL_MAX;
    if (this.wheelSvg) this.wheelSvg.style.transform = `rotate(${(this.wheelRot * 180 / Math.PI).toFixed(1)}deg)`;
    this.input.setSourceAxis(SOURCE, Math.abs(k) < WHEEL_DEAD ? 0 : k, 0);
  }

  _wheelUp() {
    this.wheelPointer = null;
    this.wheelRot = 0;
    if (this.wheel) this.wheel.classList.remove('held');
    this._wheelSet();
  }

  _stickMove(e) {
    if (e.pointerId === this.wheelPointer) { this._wheelMove(e); return; }
    if (e.pointerId === this.aimPointer) {
      const D = this.scopeDrag;
      if (D) { const dx = e.clientX - D.x, dy = e.clientY - D.y; D.x = e.clientX; D.y = e.clientY; D.moved += Math.hypot(dx, dy); if (this.game.scope) this.game.scope.drag(dx, dy); return; } // (D218)
      if (this.aimGrenade) this.input.setAimClient(e.clientX, e.clientY);
      return;
    }
    if (e.pointerId !== this.stickPointer) return;
    let dx = e.clientX - this.baseX;
    let dy = e.clientY - this.baseY;
    const len = Math.hypot(dx, dy);
    if (len > STICK_RADIUS) { dx = (dx / len) * STICK_RADIUS; dy = (dy / len) * STICK_RADIUS; }
    this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
    let ax = dx / STICK_RADIUS, ay = dy / STICK_RADIUS;
    if (Math.hypot(ax, ay) < DEAD_ZONE) { ax = 0; ay = 0; }
    this.input.setSourceAxis(SOURCE, ax, ay);
  }

  _stickUp(e) {
    if (e.pointerId === this.aimPointer && this.scopeDrag) { // D218: the scope's finger lifted — a tap fires once
      const D = this.scopeDrag, sc = this.game.scope;
      this.scopeDrag = null; this.aimPointer = null;
      if (sc && sc.on && D.moved < SCOPE.tapMove && performance.now() - D.t0 < SCOPE.tapMs) { this.input.setSourceAction(SOURCE, 'fire', true); this.input.setSourceAction(SOURCE, 'fire', false); }
      return;
    }
    if (e.pointerId === this.aimPointer) {
      this.aimPointer = null;
      this.input.setSourceAction(SOURCE, 'fire', false);
      if (this.aimGrenade) this.input.clearAim(); // the keeper keeps facing the last direction
      this.aimGrenade = false;
      document.body.classList.remove('touch-firing');
      return;
    }
    if (e.pointerId === this.wheelPointer) { this._wheelUp(); return; }
    if (e.pointerId !== this.stickPointer) return;
    this.stickPointer = null;
    this.input.setSourceAxis(SOURCE, 0, 0);
    this.knob.style.transform = 'translate(0px, 0px)';
    this.stick.style.transform = '';
    this.root.classList.remove('stick-active');
  }

  reset() {
    this.stickPointer = null;
    this.wheelPointer = null; this.wheelRot = 0;
    if (this.wheel) { this.wheel.classList.remove('held'); if (this.wheelSvg) this.wheelSvg.style.transform = ''; }
    if (this.aimPointer !== null) { this.aimPointer = null; this.input.clearAim(); }
    this.aimGrenade = false;
    this.scopeDrag = null;
    document.body.classList.remove('touch-firing');
    this.input.setSourceAction(SOURCE, 'fire', false);
    this.input.setSourceAxis(SOURCE, 0, 0);
    this.root.classList.remove('stick-active');
    this.knob.style.transform = 'translate(0px, 0px)';
    this.stick.style.transform = '';
    this.root.querySelectorAll('[data-touch-action]').forEach((btn) => {
      btn.classList.remove('pressed');
      this.input.setSourceAction(SOURCE, btn.dataset.touchAction, false);
    });
  }
}
