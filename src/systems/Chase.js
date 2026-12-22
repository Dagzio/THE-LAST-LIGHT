// D177 (Istanbul, level 8 "The chase" — STORY_DESIGN_D133.md §6): Lyra drives, Kane shoots. The car's health is the
// hero's (the HUD's bar, no healing on the move): below `smoke` it smokes, below `fire` it burns, below `slow` it loses
// speed; at 0 — wrecked (the failure; the restart from the phase's start — its objective's restart point).
// D189 (user: "free driving — a realistic car: its speed building up, its slides, a light drift") / D190 (user: "it
// drives on by itself with a dynamic speed — the pick-up, the gear changes, the slowing of a real car; re-check its
// physics: a feel of its weight"): the car is a free body on the plane — its place, its nose's heading, its speed (any
// way: it slides), its turning — with a real sedan's numbers (TASKS.chase.drive). The pedals are Lyra's: the engine
// through its five gears on the rear wheels, flat out on the straights, off the gas and braked before a bend. The
// wheel is the player's (A / D — the car's own left and right; the phone's steering wheel), with the brake (S), the
// hand brake (Space; D194, user: "the nitro on Shift, the brake on Space" — it was Shift), the nitro (Shift — the
// lunge, Space before) and the gas kept down (W). Each axle's tyres hold what its share of the weight lets them — the
// weight moves under the brakes and on the gas — along and sideways together: beyond it they slide (the nose pushes
// wide braking, the tail steps out on the gas in a low gear, under the hand brake; the marks and the smoke — the
// renderer). The road (level.chase.path — its middle line) is where it drives: its kerbs knock it back (by the corner
// that hit: it turns along them), the traffic (level.chase.traffic: parked, going our way, oncoming, the bridge's
// jam) and the chasers are bodies it knocks by the closing speed (hit off their middle they spin; it turns too), a
// man on foot in its way goes down. Its place along the road (`s`) and across it (`d`) are read off its place each
// step (the phases, the chasers' stations, the traffic coming in). The pier's end is a ramp: the car flies onto the
// ferry.
// The chasers are men in vehicles (Human + `vehicle`: 'bike' | 'suv'; HumanAISystem._drive): each keeps a station by
// the car (`gap` along the road from it, `lane` across it), fires from there; an SUV now and then swerves into the
// car — a hit (TASKS.chase.ram), a jolt, a shove. Spawned by the road's `spawns` (at a distance s: behind the car, off
// the screen). Pure simulation, game clock only; the renderer reads `x`, `y`, `heading`, `wheel`, `slip`, `slipF`,
// `slipR`, `braking`, `roll`, `pitch`, `air`, `hits` (the knocks of this step: sparks, the shake); the HUD — `gear`,
// `speed`.
import { TASKS } from '../data/tasks.js';
import { PROP_TYPES } from '../data/props.js'; // D199: the pavements' things in the car's way

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)); // a − b, the short way round
/** A vehicle's body by its kind (units: length along its way, width). D216: the SUV — its model's (147 × 60); a traffic
 *  car's own — its look's (level.chase.traffic `size`), this only when it has none. */
const BODY = { suv: [148, 60], bike: [66, 24], sedan: [142, 56], hatch: [118, 52], van: [158, 62], compact: [112, 50], wagon: [140, 54] };
/** …its weight against the car's (1): how a knock is shared. */
const MASS = { suv: 0.9, bike: 0.14, sedan: 0.8, hatch: 0.7, van: 1.25, compact: 0.65, wagon: 0.85 }; // (a chaser's: less than its size — it gives way, it is there to be rammed)
const STATION_STEPS = [0, 90, 180, 270, 360, -90, 450, -180, 540]; // D186: a taken station — tried further ahead / back by these (units)
let trafficIds = 0;

/** A tyre's hold by its slip (in peaks): up to its peak with the slip, sliding beyond it — a part of it. */
function tyre(x, slideGrip) {
  const ax = Math.abs(x);
  if (ax <= 1) return x;
  return Math.sign(x) * (1 - (1 - slideGrip) * Math.min(1, (ax - 1) / 2));
}

// D216 (user: "in a crash the models' corners go into the other things"): the bodies are the boxes they are drawn —
// D177–D213 had them rows of circles, and a body's corners stood ~12 units out of its circles, into the other.
const _ca = [0, 0, 0, 0, 0, 0, 0, 0];
/** A box's corners (its middle, heading, half length / width) into `o` (x0, y0, … x3, y3). */
function corners(x, y, a, hl, hw, o) {
  const c = Math.cos(a), s = Math.sin(a);
  for (let i = 0; i < 4; i++) { const l = i < 2 ? hl : -hl, w = i === 0 || i === 3 ? hw : -hw; o[i * 2] = x + c * l - s * w; o[i * 2 + 1] = y + s * l + c * w; }
  return o;
}
/**
 * Two boxes (middle, heading, half length, half width) by their separating axes: the least way apart → `out`
 * { nx, ny (the way from A to B), pen, cx, cy (the touch: the corner of one gone deepest into the other — two nearly as
 * deep, a side along a side: their middle) } or null.
 */
function boxHit(ax, ay, aa, ahl, ahw, bx, by, ba, bhl, bhw, out) {
  const ca = Math.cos(aa), sa = Math.sin(aa), cb = Math.cos(ba), sb = Math.sin(ba), dx = bx - ax, dy = by - ay;
  let best = Infinity, nx = 0, ny = 0, ofB = false;
  for (let k = 0; k < 4; k++) {
    const ux = k === 0 ? ca : k === 1 ? -sa : k === 2 ? cb : -sb, uy = k === 0 ? sa : k === 1 ? ca : k === 2 ? sb : cb;
    const rA = ahl * Math.abs(ca * ux + sa * uy) + ahw * Math.abs(-sa * ux + ca * uy);
    const rB = bhl * Math.abs(cb * ux + sb * uy) + bhw * Math.abs(-sb * ux + cb * uy);
    const dist = dx * ux + dy * uy, ov = rA + rB - Math.abs(dist);
    if (ov <= 0) return null;
    if (ov < best) { best = ov; const sg = dist < 0 ? -1 : 1; nx = ux * sg; ny = uy * sg; ofB = k >= 2; }
  }
  const P = ofB ? corners(ax, ay, aa, ahl, ahw, _ca) : corners(bx, by, ba, bhl, bhw, _ca), sg = ofB ? 1 : -1;
  let top = -Infinity;
  for (let i = 0; i < 4; i++) top = Math.max(top, sg * (P[i * 2] * nx + P[i * 2 + 1] * ny));
  let sx = 0, sy = 0, n = 0;
  for (let i = 0; i < 4; i++) if (sg * (P[i * 2] * nx + P[i * 2 + 1] * ny) >= top - 2) { sx += P[i * 2]; sy += P[i * 2 + 1]; n++; }
  out.nx = nx; out.ny = ny; out.pen = best; out.cx = sx / n; out.cy = sy / n;
  return out;
}
/** A box against a circle (a post, a tree, a barrel): → `out` as boxHit's (the way from the box to the circle) or null. */
function boxCircle(ax, ay, aa, ahl, ahw, bx, by, r, out) {
  const c = Math.cos(aa), s = Math.sin(aa), dx = bx - ax, dy = by - ay, lx = dx * c + dy * s, ly = -dx * s + dy * c;
  const qx = clamp(lx, -ahl, ahl), qy = clamp(ly, -ahw, ahw), ex = lx - qx, ey = ly - qy, d = Math.hypot(ex, ey);
  let pen, nlx, nly;
  if (d > 1e-6) { if (d >= r) return null; pen = r - d; nlx = ex / d; nly = ey / d; }
  else { // (its middle inside the box: out by the nearer side)
    const fx = ahl - Math.abs(lx), fy = ahw - Math.abs(ly);
    if (fx < fy) { nlx = Math.sign(lx) || 1; nly = 0; pen = fx + r; } else { nlx = 0; nly = Math.sign(ly) || 1; pen = fy + r; }
  }
  out.nx = nlx * c - nly * s; out.ny = nlx * s + nly * c; out.pen = pen;
  out.cx = ax + qx * c - qy * s; out.cy = ay + qx * s + qy * c;
  return out;
}

export class Chase {
  /** @param {import('../core/MissionRun.js').MissionRun} run */
  constructor(run) {
    const C = run.level.chase, D = TASKS.chase.drive;
    this.run = run;
    this.def = C;
    this.pts = C.path;
    this.cum = [0];
    for (let i = 1; i < this.pts.length; i++) this.cum.push(this.cum[i - 1] + Math.hypot(this.pts[i][0] - this.pts[i - 1][0], this.pts[i][1] - this.pts[i - 1][1]));
    this.length = this.cum[this.cum.length - 1];
    this.half = C.half || 180;
    this.walk = C.walk ?? 90; this.noWalk = C.noWalk || []; // D199: the pavements — the car goes up onto them
    this.wheelsUp = 0; this.walkLift = 0; this.walkLean = 0;
    this.walkObs = this._walkObstacles();
    this._pt = { x: 0, y: 0, a: 0, nx: 0, ny: 0 };
    this._q2 = { x: 0, y: 0, a: 0, nx: 0, ny: 0 };
    this._hitA = { nx: 0, ny: 0, pen: 0, cx: 0, cy: 0 };
    this._bumpA = { dvx: 0, dvy: 0, push: 0, close: 0, own: 0 };
    const q = this.at(0, this._pt);
    this.s = 0;                // along the road (read off its place)
    this.d = D.lane;           // across it (+ — to the left of its way)
    this.x = q.x + q.nx * this.d; this.y = q.y + q.ny * this.d; // the car's middle
    this.prevX = this.x; this.prevY = this.y;
    this.heading = q.a; this.prevHeading = q.a; // its nose
    this.vx = 0; this.vy = 0;  // its speed on the plane
    this.yawRate = 0;          // its turning (rad/s; + — to the right)
    this.steer = 0;            // the wheel: −1 full left … 1 full right
    this.wheel = 0;            // the front wheels' angle (rad; the renderer)
    this.speed = 0;            // along its nose (− backwards)
    this.side = 0;             // across it (+ to its right: a slide)
    this.us = 0;               // along the road
    this.w = 0;                // across the road (+ left)
    this.slip = 0;             // 0…1: how hard the tyres slide now (the marks, the smoke)
    this.slipF = 0; this.slipR = 0; // each axle's slip (in peaks)
    this.sliding = false;
    this.braking = false;      // the brake lights
    this.latAcc = 0; this.lonAcc = 0; // (the body's roll / pitch — the renderer; latAcc + — pulled to its right)
    this.stick = { x: 0, y: 0 };
    this.analog = false; this.handKey = false; this.brakeKey = false;
    this.gear = 1; this.shiftT = 0; this.rpm = 0; this.engBrake = 0; this.wheelspin = 0; this.autoWant = 0; // the box, the revs (0…1 of the gear)
    this.roll = 0; this.rollV = 0; this.pitch = 0; this.pitchV = 0; // the body on its springs (rad; + roll — to its right, + pitch — its nose up)
    this.ctl = { gas: 0, brake: 0, rev: 0, hand: false };
    this.reversing = false;
    this.unstickUntil = -Infinity; this.blocked = 0;
    this.driven = false;       // the player has the wheel now (a key / the stick held)
    this.spawned = new Set(); // the road's spawns done (their indices)
    this.rammedAt = -Infinity;
    this.jolt = 0;            // presentation: the last knock's shake (s left)
    this.hits = [];            // this step's knocks: { x, y, k (0…1), side } — the sparks, the shake
    this.traffic = [];         // the cars on the road now
    this.debris = [];          // D186: the crates, barrels, the fruit stalls' boxes in the lanes (knocked flying)
    this.debrisNext = 0;
    this.boostAsk = false; this.boostUntil = -Infinity; this.boosting = false; // D186: the ram's lunge
    this.nitro = TASKS.chase.boost.tank; this.nitroHeld = false; this.nitroIdle = TASKS.chase.boost.wait; this.nitroRoll = false; // D195: its tank (s of it left), its key held, s since it went out (to `wait`), rolling down from its speed
    this.inAir = false; this.landed = false; this.flight = 0; // D186: the jump onto the ferry
    this.outK = 0; this.fireKey = false; // D228: out of his window (0 hidden in the car … 1 leant out to fire)
    this.air = 0;              // …its height (presentation)
    this.trafficNext = 0;      // the next of level.chase.traffic (sorted by s) to come in
    this._started = false;
    run.chase = this;
    run.ai.chase = this; // (the chasers keep their stations by the car — HumanAISystem._drive)
    run.player.noRegen = true; // (the car is not healed on the move)
    // D189: the car's body takes the rounds and the knocks for him (twice the chasers now, and he drives it himself)
    run.player.damageTakenMult = (run.player.damageTakenMult > 0 ? run.player.damageTakenMult : 1) * (TASKS.chase.armor ?? 1);
    this._place();
  }

  /** (D177's name for the car's place across the road — the chasers' ram aims at it.) */
  get offset() { return this.d; }

  /**
   * The input as the car has it: no walking, no roll, no cover, no takedown, no sneaking (aiming, firing, reloading, the
   * guns and the grenades as ever). The move (the keys, the stick), the hand brake and the nitro are read here — they
   * drive the car. D194 (user: "the nitro on Shift, the brake on Space" — the racing games' keys): Shift (the run key)
   * — the nitro (D195: burnt from its tank while held); Space (the roll's key) — the hand brake.
   * The buttons keep theirs (the phone's, the HUD's): DASH — the nitro (held as Shift is), the pedal — the brake. One
   * wrapper per input (no allocation a step).
   */
  input(input) {
    input.getMove(this.stick);
    this.analog = !!(input.analogActive && input.analogActive());
    const keys = input.keyboardDown, keyTap = !!(input.keyQueue && input.keyQueue.has('dash')); // (Space: a key — not the DASH button)
    this.handKey = !!(keys && keys.has('dash'));
    this.brakeKey = !!(input.isDown && input.isDown('brake')); // (the phone's brake pedal)
    const pressed = input.consumePressed('dash'); // (always taken: the hero's roll is off in the car)
    // D186: the ram's lunge — D194: the nitro. D195: held (Shift / the DASH button — not Space) it burns on; a press
    // between two steps is not lost (`boostAsk`)
    this.nitroHeld = !!(input.isDown && input.isDown('run')) || !!(input.buttonDown && input.buttonDown('dash'));
    this.fireKey = !!(input.isDown && input.isDown('fire')); // D228: the trigger held — he leans out
    if ((pressed && !keyTap) || this.nitroHeld) this.boostAsk = true;
    if (!Number.isFinite(this.stick.x) || !Number.isFinite(this.stick.y)) { this.stick.x = 0; this.stick.y = 0; }
    if (this._in && this._inOf === input) return this._in;
    const I = Object.create(input), B = OFF;
    I.getMove = (o) => { o.x = 0; o.y = 0; return o; };
    I.analogActive = () => false;
    I.isDown = (a) => !B.has(a) && input.isDown(a);
    I.consumePressed = (a) => { const h = input.consumePressed(a); return h && !B.has(a); };
    I.peekPressed = (a) => !B.has(a) && !!input.peekPressed && input.peekPressed(a);
    this._in = I; this._inOf = input;
    return I;
  }

  /** The road at distance s: its point, heading, the left normal. */
  at(s, out = { x: 0, y: 0, a: 0, nx: 0, ny: 0 }) {
    s = Math.max(0, Math.min(this.length, s));
    let lo = 1, hi = this.cum.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (this.cum[m] < s) lo = m + 1; else hi = m; } // (D186: a dense road — found by halves)
    const i = lo;
    const a = this.pts[i - 1], b = this.pts[i], L = this.cum[i] - this.cum[i - 1] || 1, t = (s - this.cum[i - 1]) / L;
    out.x = a[0] + (b[0] - a[0]) * t; out.y = a[1] + (b[1] - a[1]) * t;
    // the heading eased across the corner (the last / next segment's direction blended near the joints)
    const h = Math.atan2(b[1] - a[1], b[0] - a[0]);
    let hh = h;
    const blend = Math.min(90, L / 2);
    if (s - this.cum[i - 1] < blend && i > 1) { const p = this.pts[i - 2], h0 = Math.atan2(a[1] - p[1], a[0] - p[0]); hh = lerpA(h0, h, 0.5 + 0.5 * ((s - this.cum[i - 1]) / blend)); }
    else if (this.cum[i] - s < blend && i < this.pts.length - 1) { const c = this.pts[i + 1], h1 = Math.atan2(c[1] - b[1], c[0] - b[0]); hh = lerpA(h, h1, 0.5 - 0.5 * ((this.cum[i] - s) / blend)); }
    out.a = hh; out.nx = Math.sin(hh); out.ny = -Math.cos(hh);
    return out;
  }

  /** D186: the road's turn at s (rad a unit; + — to the right): its heading's change over ±40 units. */
  curvature(s) {
    const a0 = this.at(s - 40, this._q2).a, a1 = this.at(s + 40, this._q2).a;
    return Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)) / 80;
  }

  /** The car's damage stage now: 0 whole, 1 smoking, 2 burning, 3 losing speed (the presentation, the speed). */
  get stage() {
    const p = this.run.player, C = TASKS.chase, f = p.hp / p.maxHp;
    return f <= C.slow ? 3 : f <= C.fire ? 2 : f <= C.smoke ? 1 : 0;
  }

  /**
   * A phase's start (its objective's `from`): on a fresh run (the level's start, a restart) the car is put there — in
   * our lane, along the road, rolling (the level's own start: standing at the gate); driven into it — it only goes on.
   */
  startAt(s) {
    const D = TASKS.chase.drive;
    if (this._started && this.s >= s - 60) return;
    this.s = Math.max(this.s, s);
    for (let i = 0; i < (this.def.spawns || []).length; i++) if (this.def.spawns[i].at < this.s) this.spawned.add(i); // (behind: never again)
    const q = this.at(this.s, this._pt), v = this.s > 30 ? D.rolling : 0;
    this.d = D.lane;
    this.x = q.x + q.nx * this.d; this.y = q.y + q.ny * this.d; this.prevX = this.x; this.prevY = this.y;
    this.heading = this.prevHeading = q.a;
    this.vx = Math.cos(q.a) * v; this.vy = Math.sin(q.a) * v;
    this.yawRate = 0; this.steer = 0; this.wheel = 0; this.slip = 0; this.slipF = 0; this.slipR = 0;
    this.inAir = false; this.landed = false; this.air = 0; this.reversing = false;
    this.gear = this._gearFor(v); this.shiftT = 0; this.roll = this.rollV = this.pitch = this.pitchV = 0;
    this.traffic.length = 0; this.trafficNext = 0; // (the traffic of the stretch comes in again)
    this.debris.length = 0; this.debrisNext = 0;
    for (const o of this.walkObs || []) o.down = false; // (D205: the knocked posts stand again)
    this._locate();
    this._place();
  }

  /** The car drives on (its wheel, its pedals), is knocked; the traffic; the road's spawns as it reaches them. */
  step(dt, time) {
    const run = this.run, p = run.player, C = TASKS.chase;
    this.hits.length = 0;
    this.prevX = this.x; this.prevY = this.y; this.prevHeading = this.heading; // (the renderer's in-between)
    this.jolt = Math.max(0, this.jolt - dt);
    if (!(dt > 0)) { this._place(); return; }
    this._started = true;
    const live = p.alive && !run.over, J = this.def.jump;
    if (this.inAir) this._fly(dt, J);
    else {
      this._controls(live && !this.landed, dt, time);
      this.clockT = time; if (this.ctl.hand) this.handAt = time; // (D199: the slide held a moment after the hand brake)
      this._physics(dt);
      this._kerbs(time);
      if (J && !this.landed && this.s >= J[0] && this.us > 0) this._takeOff();
    }
    this._place();
    this._lean(live, dt, time);
    this._traffic(dt, time);
    this._debris(dt, time);
    if (!this.inAir && !this.landed) this._knocks(dt, time);
    this._stations(dt);
    this._apart();
    this._wrecks(dt, time);
    if (!this.inAir) this._locate(); // (the knocks moved it)
    this._place();
    if (!Number.isFinite(this.x + this.y + this.vx + this.vy + this.heading + this.yawRate)) this._reset(); // (never a broken number on the road)
    // the chasers left far behind (the car went on — a wreck stays) are gone; a road's spawn waits while too many ride
    for (let i = run.enemies.length - 1; i >= 0; i--) {
      const e = run.enemies[i];
      if (e.drive && Math.hypot(e.x - this.x, e.y - this.y) > C.leftBehind) run.enemies.splice(i, 1);
    }
    if (!live) return;
    let riding = 0;
    for (const e of run.enemies) if (e.drive && e.alive) riding++;
    const S = this.def.spawns || [];
    let row = 0; // (D186: two spawns at once come in one behind the other)
    for (let i = 0; i < S.length; i++) {
      if (this.spawned.has(i) || this.s < S[i].at || riding + (S[i].count || 1) > C.maxRiding) continue;
      this.spawned.add(i);
      riding += S[i].count || 1;
      this._spawn(S[i], time, row);
      row += S[i].count || 1;
    }
  }

  /** (A broken number: the car back on the road's middle where it was, standing.) */
  _reset() {
    const q = this.at(Number.isFinite(this.s) ? this.s : 0, this._pt);
    this.x = q.x; this.y = q.y; this.heading = q.a; this.vx = 0; this.vy = 0; this.yawRate = 0; this.steer = 0;
    this._locate(); this._place();
  }

  // ------------------------------------------------------------------ the driving -------------------------------------
  /** The front wheels' lock at a speed: all of it at a crawl; at speed — what the grip can take and a little past the tyres' peak. */
  _lock(u) {
    const D = TASKS.chase.drive;
    return Math.min(D.lock, (D.mu * D.g * D.lockGrip * D.wheelbase) / (u * u + 1) + D.slipPeak * D.lockOver);
  }

  /** The engine's pull by the revs (0…1 of the gear): from idle up to its peak, falling off to the red line, cut beyond it. */
  _torque(r) {
    const D = TASKS.chase.drive;
    if (r <= D.torquePeak) return D.torqueLow + (1 - D.torqueLow) * Math.sin((Math.PI / 2) * Math.max(0, r) / D.torquePeak);
    if (r <= 1) { const k = (r - D.torquePeak) / (1 - D.torquePeak); return 1 - (1 - D.torqueTop) * k * k; }
    return Math.max(0, D.torqueTop * (1 - (r - 1) / 0.05));
  }

  /** The gear a speed is driven in (a start rolling, a restart). */
  _gearFor(u) {
    const G = TASKS.chase.drive.gears;
    for (let i = 0; i < G.length; i++) if (u < G[i][0] * TASKS.chase.drive.shiftUp) return i + 1;
    return G.length;
  }

  /** The speed Lyra's foot wants now: flat out — but for a bend ahead, braked for in time (by its radius, the tyres' grip). */
  _autoSpeed(top) {
    const D = TASKS.chase.drive, r = this._pt;
    // (driven the wrong way / across the road — she crawls)
    if (Math.cos(this.heading - r.a) < 0.2) return Math.min(top, 190);
    let want = top;
    for (let ds = 40; ds <= D.autoLook; ds += 40) {
      const kap = Math.abs(this.curvature(this.s + ds));
      if (kap < 2e-4) continue;
      const vb = Math.sqrt((D.mu * D.g * D.autoGrip) / kap), v = Math.sqrt(vb * vb + 2 * D.autoBrake * Math.max(0, ds - 60));
      if (v < want) want = v;
    }
    // (QA D190: …and for the road's slow points — the roadblocks' gaps: she came to them flat out)
    for (const [ss, v0] of this.def.slow || []) {
      const ds = ss - this.s;
      if (ds < -80 || ds > D.autoLook) continue;
      const v = Math.sqrt(v0 * v0 + 2 * D.autoBrake * Math.max(0, ds - 60));
      if (v < want) want = v;
    }
    return want;
  }

  /**
   * The pedals and the wheel. D190 (user: "it drives on by itself — the pick-up, the gear changes, the slowing of a
   * real car"): the pedals are Lyra's (`_autoSpeed`: the gas to the speed she wants, the brakes when over it) — the
   * player's keys over them: up — the gas kept down (through a bend too), down — the brakes (standing: reverse), the
   * Space — the hand brake, Shift — the nitro. The wheel is his: left / right (the keys: turned at its own rate; the phone's wheel: as
   * it is turned), the car's own left and right. Let go, it follows the front's own way (the caster: a slide
   * straightens). Its nose against a kerb / a car with the gas doing nothing — it backs off a moment by itself, its
   * nose swung back along the road. The nitro — from its tank, while held (D195).
   */
  _controls(live, dt, time) {
    const C = TASKS.chase, D = C.drive, B = C.boost, c = this.ctl, m = this.stick;
    const u = this.speed, top = D.gears[D.gears.length - 1][0] * (this.stage === 3 ? C.slowMult : 1);
    const gasKey = live && m.y < -0.3, brakeKey = live && (m.y > 0.3 || this.brakeKey);
    c.gas = 0; c.brake = 0; c.rev = 0; c.hand = live && this.handKey;
    let turn = 0, rate = D.steerBack, held = false;
    if (!live) { c.brake = this.landed ? 1.25 : 0.45; this.reversing = false; this.floored = false; } // (wrecked / on the ferry: it rolls to a stand)
    else {
      if (this.analog) { turn = clamp(m.x, -1, 1); held = Math.abs(turn) > 0.03; rate = D.wheelRate; }
      else if (m.x > 0.3) { turn = 1; held = true; rate = D.steerRate; } else if (m.x < -0.3) { turn = -1; held = true; rate = D.steerRate; }
      const want = gasKey ? top : this._autoSpeed(top);
      this.autoWant = want; this.floored = gasKey;
      const off = angDiff(this._pt.a, this.heading); // (the road's way from its nose's)
      if (time < this.unstickUntil) { c.rev = 1; turn = -Math.sign(off || 1); held = true; rate = D.wheelRate; } // (backing off: its nose round to the road's way)
      else if (brakeKey) { if (u > 25) c.brake = 1; else c.rev = 1; }
      else if (!c.hand) {
        // D195: on the nitro the gas is down — the car's own driver does not brake against it (the 3 s burn sat at
        // the top speed +7 %: her brakes and the engine's held it back)
        if (this.boosting) c.gas = 1;
        // …and after it she lets the car roll down to the top speed by itself (no brakes on a straight; before a bend — as ever)
        else {
          c.gas = clamp((want - u) / 30, 0, 1);
          if (u <= want + 14) this.nitroRoll = false;
          else if (!(this.nitroRoll && want >= top)) c.brake = clamp((u - want - 14) / 70, 0, 0.7);
        }
        // (…and on again after it: the wheel no one holds brings its nose to the road's way)
        if (!held && time < this.unstickUntil + 1.6 && Math.abs(off) > 0.25) { turn = Math.sign(off); held = true; rate = D.wheelRate; }
      }
      this.reversing = c.rev > 0;
    }
    this.driven = held || gasKey || brakeKey || c.hand;
    // (QA D190: by its going along its nose — wedged at a kerb it shook sideways at 20–70 units/s and never counted as stuck)
    this.blocked = c.gas > 0.3 && Math.abs(u) < 16 ? (this.blocked || 0) + dt : 0;
    if (this.blocked > 0.8 && !(time < this.unstickUntil)) { this.unstickUntil = time + 1.1; this.blocked = 0; }
    if (!held && u > 60) turn = clamp(Math.atan2(this.side + D.wheelbase * (1 - D.frontShare) * this.yawRate, u) / this._lock(u), -1, 1) * D.caster;
    this.steer += clamp(turn - this.steer, -rate * dt, rate * dt);
    // D195 the nitro's tank: lit by a press / the key held (from `min` s in it, the car going), it burns while held (a
    // press: `tap` s at least) till the tank is dry; out, it fills again after `wait` s
    const ask = this.boostAsk, can = live && u > 60;
    this.boostAsk = false;
    if (this.boosting) {
      if (!can || !(this.nitro > 0) || (!this.nitroHeld && time >= this.boostUntil)) { this.boosting = false; this.nitroIdle = 0; this.nitroRoll = true; }
    } else if (can && ask && this.nitro >= B.min) { this.boosting = true; this.boostUntil = time + B.tap; this.run.events.emit('chaseBoost'); }
    if (this.boosting) this.nitro = Math.max(0, this.nitro - dt);
    else {
      if (this.nitroIdle < B.wait) this.nitroIdle += dt;
      else if (this.nitro < B.tank) this.nitro = Math.min(B.tank, this.nitro + B.tank / B.refill * dt);
    }
  }

  /** D195: the tank (0…1) — the DASH button's ring; `nitroReady` — it can be lit now (or burns). */
  get nitroLevel() { return clamp(this.nitro / TASKS.chase.boost.tank, 0, 1); }
  get nitroReady() { return this.boosting || this.nitro >= TASKS.chase.boost.min; }

  /**
   * The gear box: reverse while backing; else up at the revs' top (the gas on), down when the speed falls well into
   * the lower gear's; a change takes `shiftTime` without pull. → the engine's pull now (units/s², along its nose).
   */
  _engine(dt) {
    const C = TASKS.chase, D = C.drive, B = C.boost, c = this.ctl, G = D.gears, u = this.speed;
    this.shiftT = Math.max(0, this.shiftT - dt);
    if (c.rev > 0 && u < 30) {
      this.gear = -1; this.shiftT = 0;
      this.rpm = clamp(-u / D.revTop, 0, 1);
      return -c.rev * D.revPull * clamp(1 + u / D.revTop, 0, 1.2);
    }
    if (this.gear < 1) this.gear = 1;
    let r = Math.abs(u) / G[this.gear - 1][0];
    if (this.shiftT <= 0) {
      // (the gas floored — the player's: it holds the gear to the red line and kicks down into the lower one's pull)
      const up = this.floored ? D.kickUp : D.shiftUp, down = this.floored ? D.kickDown : D.shiftDown;
      // (QA D190: a change the other way not at once after one — the box hunted in the bends)
      this.shiftHold = Math.max(0, (this.shiftHold || 0) - dt);
      if (this.gear < G.length && ((r > up && c.gas > 0.1 && !(this.shiftHold > 0 && this.shiftWas < 0)) || r > 1.03)) { this.gear++; this.shiftT = D.shiftTime; this.shiftHold = 0.7; this.shiftWas = 1; this.run.events.emit('chaseShift', this.gear, 1); }
      else if (this.gear > 1 && Math.abs(u) < G[this.gear - 2][0] * down && !(this.shiftHold > 0 && this.shiftWas > 0 && Math.abs(u) > G[this.gear - 2][0] * D.shiftDown)) { this.gear--; this.shiftT = D.shiftTime * 0.6; this.shiftHold = 0.7; this.shiftWas = -1; this.run.events.emit('chaseShift', this.gear, -1); }
      r = Math.abs(u) / G[this.gear - 1][0];
    }
    this.rpm = clamp(r, 0, 1.05);
    const boost = this.boosting && u < G[G.length - 1][0] * B.mult ? B.accel : 0; // (the lunge: its own push, whatever the gear)
    if (this.shiftT > 0) { this.engBrake = 0; return boost; }
    const k = this.stage === 3 ? C.slowMult : 1; // (a wrecked engine pulls less)
    // (off the gas the engine holds it back: more at high revs, in a low gear)
    this.engBrake = c.gas < 0.05 ? D.engineBrake * r * (0.35 + 0.65 * G[this.gear - 1][1] / G[0][1]) : 0;
    return (u >= -5 ? c.gas * G[this.gear - 1][1] * this._torque(r) * k : c.gas * G[0][1] * 0.8) + boost;
  }

  /**
   * The car's body a step on (in `substeps` parts — the tyres are stiff). Along its nose: the engine's pull on the rear
   * wheels (as much as they hold — more spins them), the brakes, the rolling, the air. The weight: on the nose under
   * the brakes, on the tail on the gas (by its centre's height over the wheelbase). Each axle's tyres hold mu × g ×
   * their weight, along and sideways together: what the drive / the brakes take is not there sideways — against their
   * own sideways going (the front's wheels turned) by their slip angle. Their pull moves it and turns it about its
   * middle. The body leans and dips on its springs (what is seen).
   */
  _physics(dt) {
    const D = TASKS.chase.drive, c = this.ctl;
    const n = Math.max(1, D.substeps | 0), h = dt / n, L = D.wheelbase, a = L * (1 - D.frontShare), b = L * D.frontShare, k2 = D.inertia, g = D.g;
    const u0 = this.speed, pull = this._engine(dt);
    const sens = 1 - D.loadLoss * Math.min(1.5, (this.latAcc / g) * (this.latAcc / g));
    let sf = 0, sr = 0, lat = 0, spin = 0;
    for (let i = 0; i < n; i++) {
      const cs = Math.cos(this.heading), sn = Math.sin(this.heading);
      let u = this.vx * cs + this.vy * sn;
      const v = -this.vx * sn + this.vy * cs, w = this.yawRate, su = Math.sign(u) || 1;
      const dl = this.steer * this._lock(u), cd = Math.cos(dl), sd = Math.sin(dl);
      const moving = Math.abs(u) > 4, brakeDec = moving ? c.brake * D.brake : 0;
      // the weight along it: to the tail on the gas, to the nose under the brakes
      const tf = clamp(((pull - su * brakeDec) * D.cgHeight) / (L * g), -0.28, 0.28) * su;
      const lf = D.frontShare - tf, lr = 1 - lf;
      const Cf = D.mu * g * lf * sens, Cr = D.mu * g * lr * sens * D.rearBias;
      // the drive on the rear wheels: what they hold of it (the rest spins them)
      let drive = pull;
      const cap = Cr * D.driveUse;
      if (Math.abs(drive) > cap) { spin = Math.max(spin, Math.abs(drive) - cap); drive = Math.sign(drive) * cap; }
      // the grip's circle: what is left sideways
      const useF = Math.min(Cf * 0.97, brakeDec * D.brakeFront * D.brakeUse), useR = Math.min(Cr * 0.97, Math.abs(drive) + brakeDec * (1 - D.brakeFront) * D.brakeUse);
      const capF = Math.sqrt(Cf * Cf - useF * useF), capR = c.hand ? Cr * D.handGrip : Math.sqrt(Cr * Cr - useR * useR);
      // the tyres: each axle's going in its wheels' own frame → its slip angle → its sideways pull
      const fl = u * cd + (v + a * w) * sd, fv = -u * sd + (v + a * w) * cd, rv = v - b * w;
      const af = Math.atan2(fv, Math.abs(fl) + D.slipEps), ar = Math.atan2(rv, Math.abs(u) + D.slipEps);
      const Ff = -capF * tyre(af / D.slipPeak, D.slideGrip), Fr = -capR * tyre(ar / D.slipPeak, D.slideGrip);
      const ax = drive - Ff * sd, ay = Ff * cd + Fr;
      let wd = (a * Ff * cd - b * Fr) / k2;
      if (c.hand && Math.abs(u) > 80) wd += this.steer * D.handYaw * Math.min(1, (Math.abs(u) - 80) / 120) * su; // (D199: the tail kicked out by the wheel)
      // (a slide held: its nose is pulled back to the way it goes — it does not spin round and end up going backwards,
      // knocked round too; but for the hand brake's own swing, and backing — reverse is its own way)
      if (!c.hand && c.rev === 0 && u * u + v * v > 6400 && (u > 0 || u < -D.revTop - 30 || Math.abs(v) > 60)) { const beta = Math.atan2(v, u), over = Math.abs(beta) - (this.handAt > this.clockT - D.driftAfter ? D.handDrift : D.maxDrift); if (over > 0) wd += (Math.abs(w) < 2 || Math.sign(w) !== Math.sign(beta) ? Math.sign(beta) * Math.min(1.2, over) * D.driftHold : 0) - (Math.sign(w) === -Math.sign(beta) ? w * D.driftDamp : 0); } // (D199: just after the hand brake — a wider slide held)
      this.vx += (ax * cs - ay * sn) * h; this.vy += (ax * sn + ay * cs) * h;
      // the brakes, the rolling, the air, the engine off the gas: against its going along its nose — never past a stand
      u = this.vx * cs + this.vy * sn;
      const dec = D.roll + D.drag * u * u + (this.engBrake || 0) + c.brake * D.brake + (c.hand ? D.handBrake : 0);
      const du = Math.min(Math.abs(u), dec * h) * Math.sign(u);
      this.vx -= du * cs; this.vy -= du * sn;
      this.yawRate = clamp(w + wd * h, -3.6, 3.6);
      this.heading += this.yawRate * h;
      this.x += this.vx * h; this.y += this.vy * h;
      sf = Math.max(sf, Math.abs(af)); sr = Math.max(sr, Math.abs(ar)); lat += ay / n;
    }
    if (pull === 0 && Math.hypot(this.vx, this.vy) < 6 && Math.abs(this.yawRate) < 0.3) { this.vx = 0; this.vy = 0; this.yawRate = 0; } // (standing: no creep)
    this.heading = Math.atan2(Math.sin(this.heading), Math.cos(this.heading));
    const cs = Math.cos(this.heading), sn = Math.sin(this.heading);
    this.speed = this.vx * cs + this.vy * sn; this.side = -this.vx * sn + this.vy * cs;
    this.wheel = this.steer * this._lock(this.speed);
    const going = Math.hypot(this.vx, this.vy) > 70;
    this.slipF = going ? sf / D.slipPeak : 0; this.slipR = going ? sr / D.slipPeak : 0;
    this.wheelspin = spin; // (the rear wheels spun by the gas: the smoke at a start)
    // the slide: an axle well past its peak, the hand brake, the brakes locked at speed, the wheels spun — the marks, the smoke
    const lock = c.brake >= 1 && this.speed > 150;
    const slide = Math.max(0, Math.max(this.slipF, this.slipR) - 1.15) / 1.3 + (c.hand && going ? 0.7 : 0) + (lock ? Math.min(0.6, this.speed / 600) : 0) + Math.min(0.6, spin / 50);
    this.slip += (Math.min(1, slide) - this.slip) * Math.min(1, dt * 9);
    this.sliding = this.slip > 0.3;
    this.lockup = lock;
    this.braking = (c.brake > 0.25 || c.hand) && Math.abs(this.speed) > 8;
    this.lonAcc += ((this.speed - u0) / dt - this.lonAcc) * Math.min(1, dt * 8);
    this.latAcc += (lat - this.latAcc) * Math.min(1, dt * 8);
    // the body on its springs: leaning out of the bend, the nose down under the brakes, up on the gas
    const lon = clamp((this.speed - u0) / dt, -500, 500);
    const om = 2 * Math.PI * D.bodyFreq, zeta = D.bodyDamp;
    this.rollV += (om * om * (-(lat / g) * D.rollPerG - this.roll) - 2 * zeta * om * this.rollV) * dt; this.roll += this.rollV * dt;
    this.pitchV += (om * om * ((lon / g) * D.pitchPerG - this.pitch) - 2 * zeta * om * this.pitchV) * dt; this.pitch += this.pitchV * dt;
    this.roll = clamp(this.roll, -0.16, 0.16); this.pitch = clamp(this.pitch, -0.12, 0.12);
  }

  /**
   * The kerbs (the road's edges; on the bridge its parapets): a corner of the body over one is put back, its speed into
   * it turned round (a little of it), rubbed along it — and the body turned by it (it slides along a kerb, its nose
   * off it); the closing speed hurts. The road's start is a wall behind it.
   */
  _kerbs(time) {
    const D = TASKS.chase.drive, k2 = D.inertia, q = this._pt;
    this._locate();
    // D199 (user: "let it drive up onto the kerbs"): where the road has its pavements the car goes up onto them — its wall
    // is their outer edge (the houses, the rails); a wheel going over a kerb jolts it (a thud, a little speed); the
    // pavement's things (the lamps, the trees, the tables, the stalls) stand in its way (_walkThings)
    const walk = this.walk > 0 && !this.noWalk.some(([a, b]) => this.s >= a && this.s <= b);
    const lim = walk ? this.half + this.walk - 4 : this.half - 2;
    const cs = Math.cos(this.heading), sn = Math.sin(this.heading), hl = D.len / 2 - 4, hw = D.wide / 2;
    let hit = 0, hx = 0, hy = 0, hs = 0, up = 0, upL = 0;
    for (let i = 0; i < 4; i++) {
      const ox = i < 2 ? hl : -hl, oy = i % 2 ? hw : -hw;
      const rx = cs * ox - sn * oy, ry = sn * ox + cs * oy;
      const dc = this.d + rx * q.nx + ry * q.ny, over = Math.abs(dc) - lim;
      if (walk && Math.abs(dc) > this.half) { up++; upL += oy < 0 ? 1 : -1; } // (this wheel up on the pavement; + its left side)
      if (over <= 0) continue;
      const side = Math.sign(dc), nx = -side * q.nx, ny = -side * q.ny; // (the kerb's push: back into the road)
      this.x += nx * over; this.y += ny * over; this.d -= side * over;
      const vcx = this.vx - this.yawRate * ry, vcy = this.vy + this.yawRate * rx, vn = vcx * nx + vcy * ny;
      if (vn >= 0) continue;
      const rn = rx * ny - ry * nx, j = (-(1 + D.kerbBounce) * vn) / (1 + (rn * rn) / k2);
      this.vx += j * nx; this.vy += j * ny; this.yawRate += (j * rn) / k2;
      const tx = -ny, ty = nx, vt = vcx * tx + vcy * ty, rt = rx * ty - ry * tx;
      const jt = clamp(-vt / (1 + (rt * rt) / k2), -D.kerbRub * j, D.kerbRub * j);
      this.vx += jt * tx; this.vy += jt * ty; this.yawRate += (jt * rt) / k2;
      if (-vn > hit) { hit = -vn; hx = this.x + rx; hy = this.y + ry; hs = side; }
    }
    // (D204, user: "up onto the pavement the car takes no damage — only in a crash"): a kerb where the road has no
    // pavement (the bridge, the pier) only knocks it back; the houses past a pavement are a crash
    if (hit > 40) { if (walk) this._hurt(hit, time); this._hit(hx, hy, hit, hs, 'kerb'); }
    // a wheel up / down a kerb: a jolt (and a little of the speed); the body lifted by the kerb's height, leant by its side
    const sp = Math.hypot(this.vx, this.vy);
    if (up !== this.wheelsUp && sp > 50 && time - (this.kerbAt ?? -1) > 0.12) {
      this.kerbAt = time;
      const k = Math.min(1, sp / 420) * 0.22;
      this.vx *= 1 - D.kerbLoss; this.vy *= 1 - D.kerbLoss;
      this.run.events.emit('chaseKnock', this.x, this.y, k);
    }
    this.wheelsUp = up;
    this.walkLift = (up / 4) * D.kerbH;
    this.walkLean = (upL / 4) * D.kerbLean;
    this._walkThings(time);
    if (this.s <= 0.5) { // behind the road's start
      const tx = Math.cos(q.a), ty = Math.sin(q.a), al = (this.x - q.x) * tx + (this.y - q.y) * ty;
      if (al < -30) { this.x += tx * (-30 - al); this.y += ty * (-30 - al); const vb = this.vx * tx + this.vy * ty; if (vb < 0) { this.vx -= vb * tx; this.vy -= vb * ty; } }
    }
    if (!this.def.jump && this.s >= this.length - 0.5) { // (a road with no jump: its end a wall too)
      const tx = Math.cos(q.a), ty = Math.sin(q.a), al = (this.x - q.x) * tx + (this.y - q.y) * ty;
      if (al > 30) { this.x -= tx * (al - 30); this.y -= ty * (al - 30); const vb = this.vx * tx + this.vy * ty; if (vb > 0) { this.vx -= vb * tx; this.vy -= vb * ty; } }
    }
    this.yawRate = clamp(this.yawRate, -3.6, 3.6);
    this._locate();
  }

  /**
   * D199: the pavements' things in the car's way (built once: the level's solid props between the kerb and the houses,
   * each a circle — its own or its footprint's — with its place along the road `s`, sorted by it).
   */
  _walkObstacles() {
    const out = [], q = { x: 0, y: 0, a: 0, nx: 0, ny: 0 };
    if (!(this.walk > 0)) return out;
    const M = this.pts.length;
    const props = this.run.level.props || [];
    for (let pi = 0; pi < props.length; pi++) {
      const p = props[pi], t = PROP_TYPES[p.type];
      if (!t || t.decor || t.flat || p.solid === false || p.elev > 0) continue;
      // its place along the road: the nearest point of the path's polyline
      let best = Infinity, bs = 0;
      for (let i = 1; i < M; i++) {
        const [ax, ay] = this.pts[i - 1], [bx, by] = this.pts[i], dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1;
        const u = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.y - ay) * dy) / L2)), ex = ax + dx * u - p.x, ey = ay + dy * u - p.y, d2 = ex * ex + ey * ey;
        if (d2 < best) { best = d2; bs = this.cum[i - 1] + Math.sqrt(L2) * u; }
      }
      const d = Math.sqrt(best);
      if (d < this.half - 4 || d > this.half + this.walk + 30) continue;
      if (this.noWalk.some(([a, b]) => bs >= a && bs <= b)) continue;
      this.at(bs, q);
      // D216: a boxed thing (a counter, a bench, a dumpster) — the box it is drawn, turned as it stands (its quarter turns
      // and its own turn: core/LevelWorld.js); a round one — its circle. `r` — its reach (a box's: to its corners)
      const box = t.shape !== 'circle', a = (((p.rot | 0) & 3) * Math.PI) / 2 + (p.yaw || 0), hl = (p.w || t.w || 0) / 2, hw = (p.d || t.d || 0) / 2;
      const r = box ? Math.hypot(hl, hw) : t.r;
      out.push({ x: p.x, y: p.y, r, s: bs, pi, knock: !!p.knock, box, a, hl, hw }); // (D205: a lamp post / a bollard — knocked down: render3d/ChasePosts.js)
    }
    out.sort((a, b) => a.s - b.s);
    return out;
  }

  /**
   * D199: the car against the pavement's things; pushed out, bounced, rubbed, hurt. D216: the car — its drawn box, the
   * thing — its box or its circle (three circles along the car let its corners into a bench, a counter, a dumpster).
   */
  _walkThings(time) {
    const O = this.walkObs, D = TASKS.chase.drive, k2 = D.inertia;
    if (!O || !O.length || Math.abs(this.d) < this.half - D.wide) return;
    let lo = 0, hi = O.length;
    const s0 = this.s - D.len;
    while (lo < hi) { const m = (lo + hi) >> 1; if (O[m].s < s0) lo = m + 1; else hi = m; }
    const hl = D.len / 2, hw = D.wide / 2, reach = Math.hypot(hl, hw), T = this._hitA;
    let hit = 0, hx = 0, hy = 0;
    for (let i = lo; i < O.length && O[i].s <= this.s + D.len; i++) {
      const o = O[i];
      if (o.down) continue; // (D205: knocked down — lying on the pavement)
      if (Math.abs(o.x - this.x) > reach + o.r || Math.abs(o.y - this.y) > reach + o.r) continue;
      const h = o.box ? boxHit(this.x, this.y, this.heading, hl, hw, o.x, o.y, o.a, o.hl, o.hw, T) : boxCircle(this.x, this.y, this.heading, hl, hw, o.x, o.y, o.r, T);
      if (!h) continue;
      // D205 (user: "make the posts knockable"): a lamp post or a bollard hit at speed goes down where it was hit —
      // no hurt, a little of the speed lost, a knock
      const sp = Math.hypot(this.vx, this.vy);
      if (o.knock && sp > D.knockFrom) {
        o.down = true; o.downAt = time; o.fallA = Math.atan2(this.vy, this.vx);
        this.vx *= 1 - D.knockLoss; this.vy *= 1 - D.knockLoss;
        this.run.events.emit('chaseKnock', o.x, o.y, Math.min(0.3, sp / 1400), 'post');
        continue;
      }
      const nx = -h.nx, ny = -h.ny, rx = h.cx - this.x, ry = h.cy - this.y; // (the push: from the thing back to the car)
      this.x += nx * h.pen; this.y += ny * h.pen;
      const vcx = this.vx - this.yawRate * ry, vcy = this.vy + this.yawRate * rx, vn = vcx * nx + vcy * ny;
      if (vn >= 0) continue;
      const rn = rx * ny - ry * nx, j = (-(1 + D.kerbBounce) * vn) / (1 + (rn * rn) / k2);
      this.vx += j * nx; this.vy += j * ny; this.yawRate += (j * rn) / k2;
      const tx = -ny, ty = nx, vt = vcx * tx + vcy * ty, rt = rx * ty - ry * tx;
      const jt = clamp(-vt / (1 + (rt * rt) / k2), -D.kerbRub * j, D.kerbRub * j);
      this.vx += jt * tx; this.vy += jt * ty; this.yawRate += (jt * rt) / k2;
      if (-vn > hit) { hit = -vn; hx = h.cx; hy = h.cy; }
    }
    if (hit > 40) { this._hurt(hit, time); this._hit(hx, hy, hit, 0, 'kerb'); }
  }

  /** The car's place in the road's terms (`s` along it — from where it was, `d` across) and its speed in them. */
  _locate() {
    const r = this._pt;
    let s = Number.isFinite(this.s) ? this.s : 0;
    for (let k = 0; k < 6; k++) {
      this.at(s, r);
      const st = (this.x - r.x) * Math.cos(r.a) + (this.y - r.y) * Math.sin(r.a);
      s = clamp(s + st, 0, this.length);
      if (Math.abs(st) < 0.3) break;
    }
    this.at(s, r);
    this.s = s; this.d = (this.x - r.x) * r.nx + (this.y - r.y) * r.ny;
    this.us = this.vx * Math.cos(r.a) + this.vy * Math.sin(r.a); this.w = this.vx * r.nx + this.vy * r.ny;
    const cs = Math.cos(this.heading), sn = Math.sin(this.heading);
    this.speed = this.vx * cs + this.vy * sn; this.side = -this.vx * sn + this.vy * cs;
  }

  /** D186: off the pier's end — in the air (no wheel there): its speed over it at least Lyra's floored one. */
  _takeOff() {
    const D = TASKS.chase.drive;
    this.inAir = true;
    this.flight = clamp(this.us, D.jumpMin, D.jumpMax);
    this.steer = 0; this.yawRate = 0; this.slip = 0; this.slipF = 0; this.slipR = 0; this.braking = false;
    this.run.events.emit('chaseJump');
  }

  /** …the flight along the road's last stretch, straightening; down on the ferry's deck at its end. */
  _fly(dt, J) {
    this.s = Math.min(this.length, this.s + this.flight * dt);
    this.d *= Math.exp(-1.5 * dt);
    const q = this.at(this.s, this._pt), tx = Math.cos(q.a), ty = Math.sin(q.a);
    this.x = q.x + q.nx * this.d; this.y = q.y + q.ny * this.d;
    this.heading += angDiff(q.a, this.heading) * Math.min(1, dt * 5);
    this.vx = tx * this.flight; this.vy = ty * this.flight;
    this.us = this.flight; this.w = 0; this.speed = this.flight; this.side = 0; this.wheel = 0;
    this.lonAcc *= Math.exp(-6 * dt); this.latAcc *= Math.exp(-6 * dt);
    const k = (this.s - J[0]) / Math.max(1, J[1] - J[0]), kk = Math.min(1, k / 0.72);
    this.air = J[2] * kk + Math.sin(kk * Math.PI) * J[3];
    if (this.s >= this.length - 0.5) { // down on the deck
      this.inAir = false; this.landed = true; this.air = J[2];
      this._hit(this.x, this.y, 260, 0, 'land');
    }
  }

  /** The hero in his window (TASKS.chase.seat — his shots come from there; the chasers fire at him there). */
  _place() {
    const p = this.run.player, S = TASKS.chase.seat, cs = Math.cos(this.heading), sn = Math.sin(this.heading);
    p.x = this.x + cs * S.fwd - sn * S.side; p.y = this.y + sn * S.fwd + cs * S.side;
    p.vx = this.vx; p.vy = this.vy;
  }

  /**
   * D228 (user: "the hero hidden in the car, leaning out when he fires — hidden, the hits to the car a quarter weaker;
   * out, as now"): out while the trigger is held and `hold` s after his last shot (the game clock); the rounds he takes
   * hidden × `damage` (ProjectileSystem: `roundTakenMult`) — the knocks and the rams as ever. The renderer draws `outK`.
   */
  _lean(live, dt, time) {
    const H = TASKS.chase.hide, w = this.run.weapon, p = this.run.player;
    const fires = live && !this.landed && (this.fireKey || (!!w && Number.isFinite(w.lastShotAt) && time - w.lastShotAt < H.hold)); // (no shot yet: null)
    this.outK = Math.max(0, Math.min(1, this.outK + (fires ? dt / H.out : -dt / H.in)));
    p.roundTakenMult = this.landed || this.outK >= 0.5 ? 1 : H.damage;
  }

  /** A knock's hurt to the car: its closing speed over `hitFrom`. */
  _hurt(k, time) {
    const D = TASKS.chase.drive;
    if (k > D.hitFrom) this.run.player.applyDamage((k - D.hitFrom) * D.hit, time);
  }

  /** A knock at (x, y): its strength (closing speed), the jolt; the renderer's sparks and shake, the sound. */
  _hit(x, y, k, side = 0, kind = 'car') {
    const s = Math.min(1, k / 420);
    this.hits.push({ x, y, k: s, side, kind });
    this.jolt = Math.max(this.jolt, 0.12 + 0.25 * s);
    this.run.events.emit('chaseKnock', x, y, s, kind);
  }

  // ------------------------------------------------------------------ the traffic -------------------------------------
  /** The road's cars (level.chase.traffic, by s): in as the car comes near, on their lanes, gone behind it. */
  _traffic(dt, time) {
    const T = this.def.traffic || [], TT = TASKS.chase.traffic;
    while (this.trafficNext < T.length && T[this.trafficNext].s < this.s + TT.ahead) {
      const t = T[this.trafficNext++];
      if (t.s < this.s - TT.behind) continue;
      const [len, wide] = t.size || BODY[t.kind] || BODY.sedan; // (D216: its model's own footprint)
      this.traffic.push({ id: ++trafficIds, kind: t.kind, look: t.look, s: t.s, d: t.d, lane: t.d, v: t.v || 0, v0: t.v || 0, dir: t.dir || (t.v < 0 || (!t.v && !t.turn && t.d > 0) ? -1 : 1), w: 0, spin: 0, turn: t.turn || 0, turn0: t.turn || 0, len, wide, el: len, ew: wide, hp: 1, dead: false, x: 0, y: 0, a: 0 });
    }
    for (let i = this.traffic.length - 1; i >= 0; i--) {
      const c = this.traffic[i];
      c.prevX = c.x; c.prevY = c.y; c.prevA = c.a; // (the renderer's in-between)
      c.s += c.v * dt;
      c.d += c.w * dt;
      c.w *= Math.exp(-3 * dt);
      if (!c.dead) { c.w += (c.lane - c.d) * 1.2 * dt; c.v += ((c.vt ?? c.v0) - c.v) * Math.min(1, dt * (c.vt !== undefined && Math.abs(c.vt) < Math.abs(c.v) ? 4 : 1.5)); } // (back to its lane, its own speed — or the speed of the car it came up behind: below)
      c.vt = undefined;
      c.turn += c.spin * dt; c.spin *= Math.exp(-2.2 * dt);
      if (!c.dead) c.turn = c.turn0 + (c.turn - c.turn0) * Math.exp(-1.5 * dt); // (back along its lane — or as it was parked: a roadblock's car askew)
      { const ct = Math.abs(Math.cos(c.turn)), st = Math.abs(Math.sin(c.turn)); c.el = ct * c.len + st * c.wide; c.ew = st * c.len + ct * c.wide; } // (its room along / across the road, turned)
      if (c.dead) c.v *= Math.exp(-1.8 * dt);
      { const lim = this.half - Math.min(c.ew, c.len) / 2; if (Math.abs(c.d) > lim) { c.d = Math.sign(c.d) * lim; if (c.w * c.d > 0) c.w = 0; } } // (at the kerb its going into it is gone)
      c.w = clamp(c.w, -320, 320); c.v = clamp(c.v, -560, 560);
      const q = this.at(c.s, this._q2);
      c.x = q.x + q.nx * c.d; c.y = q.y + q.ny * c.d;
      c.a = q.a + (c.dir < 0 ? Math.PI : 0) + c.turn;
      if (c.prevX === undefined || !c.seen) { c.prevX = c.x; c.prevY = c.y; c.prevA = c.a; c.seen = true; }
      if (c.s < this.s - TT.behind || c.s > this.length + 200 || c.s < -200) this.traffic.splice(i, 1);
    }
    // D189 (user: cars stood in one another): two of them never in one another — a knocked one shoves the next
    const T2 = this.traffic;
    // QA D190: a car coming up on the hero's in its lane slows to it as to any other (a crawling oncoming car pushed it
    // back down the road for good — its own speed came back with no limit)
    for (const c of T2) {
      if (c.dead || !c.v0) continue;
      const ds = this.s - c.s;
      if (Math.sign(c.v0) !== Math.sign(ds) || Math.abs(c.d - this.d) >= (c.ew + TASKS.chase.drive.wide) / 2 + 6) continue;
      const gap = Math.abs(ds) - (c.el + TASKS.chase.drive.len) / 2;
      if (gap > 230) continue;
      const lead = Math.sign(this.us) === Math.sign(c.v0) ? this.us : 0, k = clamp((gap - 40) / 190, 0, 1), want = lead + (c.v0 - lead) * k;
      if (Math.abs(want) < Math.abs(c.vt ?? c.v0)) c.vt = want;
    }
    for (let i = 0; i < T2.length; i++) {
      const a = T2[i];
      for (let j = i + 1; j < T2.length; j++) {
        const b = T2[j], ds = b.s - a.s, dd = b.d - a.d;
        const ps = (a.el + b.el) / 2 + 4 - Math.abs(ds), pd = (a.ew + b.ew) / 2 + 4 - Math.abs(dd);
        // (D189: one coming up behind another in its lane — a roadblock's car, the jam's tail, a wreck — slows to it and
        // stands off: the traffic drove itself into the roadblocks)
        if (pd > 0 && ps <= 0 && ps > -230) {
          for (const [f, l, sg] of [[a, b, 1], [b, a, -1]]) { // (f — the one behind, going towards l)
            if (f.dead || !f.v0 || Math.sign(f.v0) !== Math.sign(ds * sg)) continue;
            const lead = Math.sign(l.v) === Math.sign(f.v0) ? l.v : 0, k = clamp((-ps - 40) / 190, 0, 1), want = lead + (f.v0 - lead) * k;
            if (Math.abs(want) < Math.abs(f.vt ?? f.v0)) f.vt = want;
          }
        }
        if (ps <= 0 || pd <= 0) continue;
        if (pd < ps) { // side by side: apart across the road, the faster's push passed on
          const k = (Math.sign(dd) || 1) * pd * 0.5, rel = (a.w - b.w) * (Math.sign(dd) || 1);
          a.d -= k; b.d += k;
          if (rel > 0) { const m = (a.w + b.w) / 2; a.w = m; b.w = m; }
        } else { // nose to tail: apart along it, their speeds met
          const k = (Math.sign(ds) || 1) * ps * 0.5, rel = (a.v - b.v) * (Math.sign(ds) || 1);
          a.s -= k; b.s += k;
          if (rel > 0) { const m = (a.v + b.v) / 2; a.v = m; b.v = m; if (rel > 160) { a.dead = true; b.dead = true; } }
        }
      }
    }
    void time;
  }

  // ------------------------------------------------------------------ the debris --------------------------------------
  /**
   * D186: the things standing in the lanes (level.chase.debris: crates, barrels, the fruit stalls' boxes by the bazaar)
   * — the car knocks them flying (they spin, fall, bounce, lie); it hardly slows.
   */
  _debris(dt, time) {
    const T = this.def.debris || [], TT = TASKS.chase.traffic, D = TASKS.chase.drive;
    while (this.debrisNext < T.length && T[this.debrisNext].s < this.s + TT.ahead) {
      const t = T[this.debrisNext++];
      if (t.s < this.s - TT.behind) continue;
      const r = this.at(t.s, this._q2);
      this.debris.push({ kind: t.kind, s: t.s, d: t.d, x: r.x + r.nx * t.d, y: r.y + r.ny * t.d, z: 0, vx: 0, vy: 0, vz: 0, rot: t.rot || 0, spin: 0, tilt: 0, hit: false, rest: false, size: t.kind === 'barrel' ? 20 : t.kind === 'cone' ? 12 : 26 });
    }
    const cs = Math.cos(this.heading), sn = Math.sin(this.heading), sp = Math.hypot(this.vx, this.vy);
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const o = this.debris[i];
      if (!o.hit) {
        // (D190, the visual audit: the traffic drove through the crates — a moving car knocks them too)
        for (const c of this.traffic) {
          if (Math.abs(c.v) < 40 || Math.abs(c.s - o.s) > c.el / 2 + o.size / 2 || Math.abs(c.d - o.d) > c.ew / 2 + o.size / 2) continue;
          const q = this.at(c.s, this._q2), sd = Math.sign(o.d - c.d) || 1;
          o.hit = true; o.vx = Math.cos(q.a) * c.v * 1.1 + q.nx * sd * 110; o.vy = Math.sin(q.a) * c.v * 1.1 + q.ny * sd * 110; o.vz = 150; o.spin = sd * 9;
          this.run.events.emit('chaseDebris', o.x, o.y, o.kind);
          break;
        }
        if (o.hit) continue;
        const rx = o.x - this.x, ry = o.y - this.y, fw = rx * cs + ry * sn, rt = -rx * sn + ry * cs;
        if (!this.inAir && sp > 25 && Math.abs(fw) < D.len / 2 + o.size / 2 && Math.abs(rt) < D.wide / 2 + o.size / 2) {
          o.hit = true;
          const side = Math.sign(rt) || (Math.random() < 0.5 ? -1 : 1), k = 0.9 + Math.random() * 0.5, out = (120 + Math.random() * 160) * Math.min(1, sp / 200);
          o.vx = this.vx * k - sn * side * out; o.vy = this.vy * k + cs * side * out;
          o.vz = (160 + Math.random() * 160) * Math.min(1, sp / 200); o.spin = (Math.random() - 0.5) * 16;
          this.vx *= 0.97; this.vy *= 0.97;
          this.jolt = Math.max(this.jolt, 0.1);
          this.run.events.emit('chaseDebris', o.x, o.y, o.kind);
        }
      } else if (!o.rest) {
        o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.vz -= 900 * dt;
        o.rot += o.spin * dt; o.tilt += o.spin * 0.7 * dt;
        if (o.z < 0) { o.z = 0; o.vz = -o.vz * 0.35; o.vx *= 0.6; o.vy *= 0.6; o.spin *= 0.6; if (Math.abs(o.vz) < 40 && Math.hypot(o.vx, o.vy) < 30) o.rest = true; }
      }
      if (Math.hypot(o.x - this.x, o.y - this.y) > TT.behind + 600 && o.s < this.s) this.debris.splice(i, 1);
    }
    void time;
  }

  // ------------------------------------------------------------------ the knocks --------------------------------------
  /**
   * The car's body against another (at (ox, oy), heading oa, len × wide) → the touch { nx, ny (from the car to it), pen,
   * cx, cy (the touching corner) } or null. D216 (user: "the corners go into the other cars"): both the boxes they are
   * drawn (they were rows of circles: the corners stood out of them).
   */
  _touch(ox, oy, oa, len, wide) {
    const D = TASKS.chase.drive;
    return boxHit(this.x, this.y, this.heading, D.len / 2, D.wide / 2, ox, oy, oa, len / 2, wide / 2, this._hitA);
  }

  /**
   * A touch worked out against a body of weight `mo` going (ovx, ovy): the two put apart (by their weights), the
   * closing speed at the point turned round — the car's speed and its turning take their part → what the other takes:
   * { dvx, dvy (its speed's change), push (its way off along the touch), close (the closing speed), own (the car's own
   * part of it — its going into the other) }.
   */
  _bump(hit, ovx, ovy, mo, share = mo / (1 + mo)) {
    const D = TASKS.chase.drive, out = this._bumpA, k2 = D.inertia;
    const rx = hit.cx - this.x, ry = hit.cy - this.y;
    const vpx = this.vx - this.yawRate * ry, vpy = this.vy + this.yawRate * rx;
    this.x -= hit.nx * hit.pen * share; this.y -= hit.ny * hit.pen * share;
    out.push = hit.pen * (1 - share);
    out.own = vpx * hit.nx + vpy * hit.ny;
    out.close = out.own - (ovx * hit.nx + ovy * hit.ny);
    out.dvx = 0; out.dvy = 0;
    if (out.close > 0) {
      const rn = rx * hit.ny - ry * hit.nx, j = ((1 + D.carBounce) * out.close) / (1 + 1 / mo + (rn * rn) / k2);
      this.vx -= j * hit.nx; this.vy -= j * hit.ny;
      this.yawRate = clamp(this.yawRate - ((j * rn) / k2) * D.spin, -3.6, 3.6);
      out.dvx = (j / mo) * hit.nx; out.dvy = (j / mo) * hit.ny;
    }
    return out;
  }

  /** The car against the traffic, the chasers' vehicles and the men on foot in its way. */
  _knocks(dt, time) {
    const D = TASKS.chase.drive, run = this.run;
    for (const c of this.traffic) {
      if (Math.abs(c.x - this.x) > 230 || Math.abs(c.y - this.y) > 230) continue;
      const hit = this._touch(c.x, c.y, c.a, c.len, c.wide);
      if (!hit) continue;
      const q = this.at(c.s, this._q2), tx = Math.cos(q.a), ty = Math.sin(q.a);
      const R = this._bump(hit, tx * c.v + q.nx * c.w, ty * c.v + q.ny * c.w, MASS[c.kind] || 0.8);
      c.s += (hit.nx * tx + hit.ny * ty) * R.push; c.d += (hit.nx * q.nx + hit.ny * q.ny) * R.push;
      if (R.close <= 0) continue;
      c.v += R.dvx * tx + R.dvy * ty; c.w += R.dvx * q.nx + R.dvy * q.ny;
      // (hit off its middle it spins)
      c.spin = clamp(c.spin + ((hit.cx - c.x) * R.dvy - (hit.cy - c.y) * R.dvx) / 1500, -7, 7);
      if (R.close > 30) { this._hurt(R.close, time); this._hit(hit.cx, hit.cy, R.close, 0); c.dead = c.dead || R.close > 220; }
    }
    // the chasers' vehicles: rammed (the closing speed hurts them — a bike goes down at once), shoved aside
    for (const e of run.enemies) {
      if (!e.alive) { if (e.wreck && e.vehicle) this._wreckTouch(e, time); continue; } // (D216: a wreck slid through the car)
      if (!e.drive) { this._runOver(e, time); continue; }
      if (Math.abs(e.x - this.x) > 230 || Math.abs(e.y - this.y) > 230) continue;
      const [len, wide] = BODY[e.vehicle] || BODY.suv;
      const hit = this._touch(e.x, e.y, e.driveHeading ?? 0, len, wide);
      if (!hit) continue;
      // D189: a chaser never bulldozes the car (its station's pull is no engine against the car's: six of them pinned
      // it to a kerb, drove it backwards) — touching it, it gives way: put off the car (most of the way its own), its
      // own going into the car is not the car's push (HumanAISystem._drive drops it while they touch); only the car's
      // own going into the chaser is a knock
      const evx = e.vx || 0, evy = e.vy || 0, into = -(evx * hit.nx + evy * hit.ny) + (this.vx * hit.nx + this.vy * hit.ny); // (the closing speed, the car's turning left out)
      // (whose doing — in the road's terms, the traffic's flow left out: side by side — the car's own going across the
      // road into it; nose to tail — the car the faster into its tail, or backing into it)
      const rq = this._pt, rtx = Math.cos(rq.a), rty = Math.sin(rq.a), ns = hit.nx * rtx + hit.ny * rty, nd = hit.nx * rq.nx + hit.ny * rq.ny;
      // (`drove`: the car's own speed into it — a chaser gives way before a swerve as fast as its station moves: the
      // closing speed alone would be nothing)
      let mine, drove = 0;
      if (Math.abs(nd) >= Math.abs(ns)) { const sd = Math.sign(nd), ew = (evx * rq.nx + evy * rq.ny) * sd; drove = this.w * sd; mine = drove > D.ramSide && drove > -ew; }
      else if (ns > 0) { drove = this.us - (evx * rtx + evy * rty); mine = drove > 25; }
      else { drove = -this.us; mine = drove > 25; }
      e.drive.touchX = -hit.nx; e.drive.touchY = -hit.ny; e.drive.touchAt = time; // (the way from it to the car)
      if (!mine) { // its own doing: only put apart (most of the way its own) — no knock on the car (D190: a spinning car was thrown about by them, faster each touch)
        const share = e.vehicle === 'bike' ? 0.05 : 0.15;
        this.x -= hit.nx * hit.pen * share; this.y -= hit.ny * hit.pen * share;
        e.x += hit.nx * hit.pen * (1 - share); e.y += hit.ny * hit.pen * (1 - share);
        if (into > 25 && time - (e.drive.sparkAt || -9) > 0.3) { e.drive.sparkAt = time; this._hit(hit.cx, hit.cy, Math.min(into, 160), 0, e.vehicle); }
        continue;
      }
      // (the car's doing: the knock by the car's own going — the chaser's going into the car left out of it)
      const en = Math.min(0, evx * hit.nx + evy * hit.ny);
      const R = this._bump(hit, evx - en * hit.nx, evy - en * hit.ny, MASS[e.vehicle] || 1, e.vehicle === 'bike' ? 0.08 : 0.3);
      e.x += hit.nx * R.push; e.y += hit.ny * R.push;
      const close = Math.max(R.close, drove);
      if (R.close > 0) { e.drive.kvx = (e.drive.kvx || 0) + R.dvx; e.drive.kvy = (e.drive.kvy || 0) + R.dvy; }
      else { const kv = drove * (e.vehicle === 'bike' ? 1.2 : 0.6); e.drive.kvx = (e.drive.kvx || 0) + hit.nx * kv; e.drive.kvy = (e.drive.kvy || 0) + hit.ny * kv; } // (thrown aside all the same)
      if (close < 25) continue;
      const pushedBy = e.drive.ramUntil > time; // (its own swerve into the car: its ram's rules)
      // D186: rammed — only the car driven into it (`mine`, above): a chaser on its way to its station touching the
      // car, running into its tail — a shove and sparks
      const rammed = !pushedBy && time - (e.drive.rammedAt ?? -9) > 0.45; // (one knock — one hurt: they stay in touch for many steps)
      if (rammed) e.drive.rammedAt = time;
      if (rammed) {
        const dmg = e.vehicle === 'bike' ? e.hp + 1 : close * D.ram * e.maxHp / 10 * (this.boosting ? TASKS.chase.boost.ram : 1);
        e.killedBy = 'ram';
        if (e.applyDamage(dmg, time)) { run.events.emit('kill', e, time); this._wreck(e, close, hit.nx, hit.ny); }
        else run.events.emit('hit', e.x, e.y, dmg, false, e, 0);
        this._hurt(close * 0.45, time);
      }
      if (rammed || time - (e.drive.sparkAt || -9) > 0.3) { e.drive.sparkAt = time; this._hit(hit.cx, hit.cy, close, 0, e.vehicle); } // (QA D190: not every step of a held touch)
    }
    void dt;
  }

  /**
   * D216 (user: "the models go into one another"): a chaser's wreck sliding on (an SUV rolling, a bike on its side) is
   * a body the car knocks as the traffic's — it slid through the car before.
   */
  _wreckTouch(e, time) {
    const W = e.wreck;
    if (Math.abs(e.x - this.x) > 230 || Math.abs(e.y - this.y) > 230) return;
    const [len, wide] = BODY[e.vehicle] || BODY.suv;
    const hit = this._touch(e.x, e.y, e.driveHeading ?? 0, len, wide);
    if (!hit) return;
    const R = this._bump(hit, W.vx, W.vy, MASS[e.vehicle] || 0.8);
    e.x += hit.nx * R.push; e.y += hit.ny * R.push;
    if (R.close <= 0) return;
    W.vx += R.dvx; W.vy += R.dvy;
    W.spin = clamp(W.spin + ((hit.cx - e.x) * R.dvy - (hit.cy - e.y) * R.dvx) / 1500, -7, 7);
    if (R.close > 30) { this._hurt(R.close, time); this._hit(hit.cx, hit.cy, R.close, 0); }
  }

  /** D189: a man on foot in the car's way (the gate's agents, a roadblock's) — run down at speed. */
  _runOver(e, time) {
    const D = TASKS.chase.drive;
    if (e.civilian || Math.hypot(this.vx, this.vy) < D.runOver) return;
    const cs = Math.cos(this.heading), sn = Math.sin(this.heading), rx = e.x - this.x, ry = e.y - this.y;
    const r = e.radius || 12;
    if (Math.abs(rx * cs + ry * sn) > D.len / 2 + r || Math.abs(-rx * sn + ry * cs) > D.wide / 2 + r) return;
    e.killedBy = 'ram';
    if (e.applyDamage(e.hp + 1, time)) this.run.events.emit('kill', e, time);
    this.vx *= 0.95; this.vy *= 0.95;
    this._hit(e.x, e.y, 200, 0, 'man');
  }

  /**
   * D186: every chaser its own station (the spawns' stations alike — six of them piled up at the pier): the oldest
   * keeps the one it was given (beside the car); a later one, that taken — the car's other side, then the same a body
   * and a bit further ahead (the camera looks ahead: behind the car is off the screen), behind only last. A station off
   * the road is no station; D189 — nor one a car of the traffic is in or comes through soon (they rode through the
   * parked rows). → drive.gap (along the road from the car), drive.lane (across; HumanAISystem._drive).
   */
  _stations(dt = 0) {
    const E = this.run.enemies, room = this.half - 34, taken = this._taken || (this._taken = []), D0 = TASKS.chase.drive;
    const dS = this.d;
    taken.length = 0;
    taken.push(0, this.d, D0.len, D0.wide); // (the car itself)
    const list = this._chasers || (this._chasers = []);
    list.length = 0;
    for (const e of E) if (e.drive && e.alive) list.push(e);
    if (!list.length) return;
    list.sort((a, b) => (a.spawnIdx ?? a.id) - (b.spawnIdx ?? b.id));
    // the traffic near: where each car is along the road from the car, and where it comes to in the next 1.4 s
    const near = this._near || (this._near = []);
    near.length = 0;
    for (const c of this.traffic) {
      const rs = c.s - this.s;
      if (rs < -700 || rs > 1100) continue;
      const to = rs + (c.v - this.us) * 1.4;
      near.push(Math.min(rs, to), Math.max(rs, to), c.d, c.el, c.ew);
    }
    for (const e of list) {
      // (D189: the car slow or standing — they stand off it: room to drive out, not a box round it)
      const D = e.drive, [l, w] = BODY[e.vehicle] || BODY.suv, by = (e.vehicle === 'bike' ? 70 : 96) + clamp((140 - Math.abs(this.us)) / 140, 0, 1) * 70;
      if (D.gap0 === undefined) { D.gap0 = D.gap; D.side0 = D.side || 1; }
      let bestGap = D.gap0, bestLane = dS + D.side0 * by, put = false;
      // D189: the station it holds stays its own while it is one (free, on the road — a little slack at its edge): the
      // car is driven across the road all the time now, and a plan made anew each step sent them from side to side
      if (D.stG !== undefined) {
        const gap = D.gap0 + STATION_STEPS[D.stG], lane = clamp(dS + (D.stC ? -D.side0 : D.side0) * by, -room, room);
        if (Math.abs(dS + (D.stC ? -D.side0 : D.side0) * by) <= room + 18 && this._free(gap, lane, l, w)) { bestGap = gap; bestLane = lane; put = true; }
      }
      for (let g = 0; g < STATION_STEPS.length && !put; g++) {
        const gap = D.gap0 + STATION_STEPS[g];
        for (let c = 0; c < 2 && !put; c++) {
          const lane = dS + (c ? -D.side0 : D.side0) * by;
          if (Math.abs(lane) > room) continue;
          if (g === 0 && c === 0) { bestGap = gap; bestLane = lane; }
          if (this._free(gap, lane, l, w)) { bestGap = gap; bestLane = lane; put = true; D.stG = g; D.stC = c; }
        }
      }
      if (!put) { D.stG = undefined; if (Math.abs(bestLane) > room) bestLane = dS - D.side0 * by; } // (nothing free: its own wish, on the road)
      D.gap = bestGap; D.lane = bestLane; D.side = Math.sign(bestLane - dS) || D.side0;
      taken.push(bestGap, bestLane, l, w);
    }
    // D189: before the pier's ramp they pull up (HumanAISystem._drive) — one behind another by their lanes, not all on
    // one spot (four bikes stood in one another at its end)
    const J = this.def.jump;
    if (J && this.s > J[0] - 1600) {
      list.sort((a, b) => b.drive.gap - a.drive.gap);
      let left = 0, right = 0;
      for (const e of list) {
        const len = (BODY[e.vehicle] || BODY.suv)[0] + 26;
        if (e.drive.lane >= this.d) { e.drive.endS = J[0] - 90 - left; left += len; } else { e.drive.endS = J[0] - 90 - right; right += len; }
      }
    }
  }

  /** A station (gap along the road from the car, lane across it) for a body l × w: nobody's yet, no traffic in it or coming through. */
  _free(gap, lane, l, w) {
    const taken = this._taken, near = this._near;
    for (let i = 0; i < taken.length; i += 4) if (Math.abs(gap - taken[i]) < (l + taken[i + 2]) / 2 + 24 && Math.abs(lane - taken[i + 1]) < (w + taken[i + 3]) / 2 + 14) return false;
    for (let i = 0; i < near.length; i += 5) if (Math.abs(lane - near[i + 2]) < (w + near[i + 4]) / 2 + 8 && gap > near[i] - (l + near[i + 3]) / 2 - 20 && gap < near[i + 1] + (l + near[i + 3]) / 2 + 20) return false;
    return true;
  }

  /**
   * D186: a chaser's way to its station not through the car (they came from behind and rammed its tail — wrecked by
   * it): in the car's lane behind (ahead of) it, it holds there till it is beside it. → the gap to go to.
   */
  wayGap(e, gap) {
    const D = TASKS.chase.drive, [l, w] = BODY[e.vehicle] || BODY.suv;
    // (in the road's own terms — its place across the road where it is: on a hairpin the car's frame put one in its lane
    // 170 behind ~40 units in, held there for good)
    const R = this._roadOf(e);
    if (Math.abs(R.rd - this.d) >= (D.wide + w) / 2 + 10) return gap;
    const clear = (D.len + l) / 2 + 16;
    // (D189: only one behind its tail / ahead of its nose — one beside it that the car swerves into does not drop back
    // out of its way: it is rammed)
    if (R.ra < -(clear - 40) && gap > -clear) return -clear;
    if (R.ra > clear - 40 && gap < clear) return clear;
    return gap;
  }

  /**
   * D186: a chaser's place in the road's terms — `ra` along it from the car, `rd` across it — and the road's frame there
   * (`rtx, rty` along, `rnx, rny` across); kept in its `drive`.
   */
  _roadOf(e) {
    const q = this._pt, D = e.drive, r = this._wp || (this._wp = { x: 0, y: 0, a: 0, nx: 0, ny: 0 });
    // (along the road's heading at the car first, then onto the road's own line where it is — a hairpin turns back: 510
    // along it was ~350 along that heading)
    let ra = (e.x - this.x) * Math.cos(q.a) + (e.y - this.y) * Math.sin(q.a);
    for (let k = 0; k < 4; k++) {
      this.at(this.s + ra, r);
      const step = (e.x - r.x) * Math.cos(r.a) + (e.y - r.y) * Math.sin(r.a);
      ra += step;
      if (Math.abs(step) < 0.5) break;
    }
    this.at(this.s + ra, r);
    D.ra = ra; D.rd = (e.x - r.x) * r.nx + (e.y - r.y) * r.ny;
    D.rtx = Math.cos(r.a); D.rty = Math.sin(r.a); D.rnx = r.nx; D.rny = r.ny;
    return D;
  }

  /**
   * D186: the chasers' vehicles at their stations (or knocked into one another) never in one another: pushed apart.
   * On their ways to their stations they pass by (held back, two in one lane beside the car locked up for good).
   * D189: nor in the traffic's cars — a chaser gives way across the road (the car it brushed shoved a little).
   */
  _apart() {
    const E = this.run.enemies;
    for (const e of E) if (e.drive && e.alive) this._roadOf(e); // (this step's places)
    const loose = (D) => (D.off || 0) > 50 && !D.kvx && !D.kvy; // (on its way, not knocked)
    for (let i = 0; i < E.length; i++) {
      const a = E[i];
      if (!a.drive || !a.alive || a.drive.ra === undefined) continue;
      for (let j = i + 1; j < E.length; j++) {
        const b = E[j];
        if (!b.drive || !b.alive || b.drive.ra === undefined) continue;
        const [la, wa] = BODY[a.vehicle] || BODY.suv, [lb, wb] = BODY[b.vehicle] || BODY.suv;
        const A = a.drive, B = b.drive, ds = B.ra - A.ra, dd = B.rd - A.rd; // (the road's terms — Chase._roadOf, this step)
        // (on its way one of them: they pass by — only never one right on the other: kept half a body apart)
        // (D213, the QA: two bikes rode inside one another on their ways — a rider is wider than his bike: two bikes are
        // always kept a whole body apart)
        const k2 = (loose(A) || loose(B)) && !(a.vehicle === 'bike' && b.vehicle === 'bike') ? 4 : 2;
        const ps = (la + lb) / k2 - Math.abs(ds), pd = (wa + wb) / k2 - Math.abs(dd);
        if (ps <= 0 || pd <= 0) continue;
        // (the shorter way out — but two on their ways across one another (to swap sides) are parted along the road,
        // two swapping places along it — across: the push never holds them back from their stations)
        const swapD = A.lane !== undefined && B.lane !== undefined && (B.lane - A.lane) * dd < 0;
        const swapS = A.gap !== undefined && B.gap !== undefined && (B.gap - A.gap) * ds < 0;
        const across = swapD ? false : swapS ? true : pd <= ps, k = across ? (Math.sign(dd) || 1) * pd * 0.5 : (Math.sign(ds) || 1) * ps * 0.5;
        const ux = across ? A.rnx : A.rtx, uy = across ? A.rny : A.rty;
        a.x -= ux * k; a.y -= uy * k; b.x += ux * k; b.y += uy * k;
        A.ra -= across ? 0 : k; B.ra += across ? 0 : k; A.rd -= across ? k : 0; B.rd += across ? k : 0;
      }
    }
    for (const e of E) {
      if (!e.drive || !e.alive) continue;
      const A = e.drive, [l0, w0] = BODY[e.vehicle] || BODY.suv, es = this.s + A.ra;
      // (D216: its room along / across the road as it is turned — swerving, its corners went into the parked cars)
      const tt = (e.driveHeading ?? Math.atan2(A.rty, A.rtx)) - Math.atan2(A.rty, A.rtx), ct = Math.abs(Math.cos(tt)), st = Math.abs(Math.sin(tt));
      const l = ct * l0 + st * w0, w = st * l0 + ct * w0;
      for (const c of this.traffic) {
        const ds = c.s - es, dd = c.d - A.rd;
        const ps = (l + c.el) / 2 - Math.abs(ds), pd = (w + c.ew) / 2 + 3 - Math.abs(dd);
        if (ps <= 0 || pd <= 0) continue;
        const sd = Math.sign(dd) || -(Math.sign(c.d) || 1);
        e.x -= A.rnx * sd * pd; e.y -= A.rny * sd * pd; A.rd -= sd * pd;
        // (QA D190: a shove each step — `c.w += 30` — pumped a brushed car's sideways speed to 600–2000: it stood at the
        // kerb with it and threw the hero's car on a touch. No speed is given: the chaser gives way, back onto the road)
        const over = Math.abs(A.rd) - (this.half - w / 2);
        if (over > 0) { const k = Math.sign(A.rd) * over; e.x -= A.rnx * k; e.y -= A.rny * k; A.rd -= k; }
      }
    }
  }

  /** D186: a chaser down on the road — its vehicle slides on, spinning, slows to a stop (an SUV goes up in flames). */
  _wreck(e, close, nx, ny) {
    e.wreck = { vx: this.vx * 0.6 + nx * close * 0.6, vy: this.vy * 0.6 + ny * close * 0.6, spin: (e.id % 2 ? -1 : 1) * (2 + close / 120), boomAt: this.run.lastTime + 0.7 + ((Math.abs(e.id) * 37) % 50) / 100 }; // (QA D190: by its id, no Math.random — its blast is heard by the AI: the run was not the same twice)
  }

  /**
   * The wrecks slide to a stop; an SUV's goes up (the blast's look and sound — no hurt: the FX only). D216: a sliding
   * wreck stops against the traffic's cars and the road's edge (the pavement's, the houses' — it slid into them).
   */
  _wrecks(dt, time) {
    for (const e of this.run.enemies) {
      const W = e.wreck;
      if (!W || e.alive) continue;
      e.x += W.vx * dt; e.y += W.vy * dt;
      const k = Math.exp(-1.6 * dt);
      W.vx *= k; W.vy *= k; W.spin *= Math.exp(-1.2 * dt);
      e.driveHeading = (e.driveHeading || 0) + W.spin * dt;
      if (e.drive && (Math.abs(W.vx) + Math.abs(W.vy) > 4 || Math.abs(W.spin) > 0.05) && Math.abs(e.x - this.x) + Math.abs(e.y - this.y) < 2400) this._wreckStops(e, W);
      if (e.vehicle === 'suv' && W.boomAt && time >= W.boomAt) { W.boomAt = 0; W.burning = true; this.run.events.emit('grenadeBlast', 'frag', e.x, e.y, 150); }
    }
  }

  /** D216: a sliding wreck against the traffic's cars (they stand: it stops at them) and the road's edge. */
  _wreckStops(e, W) {
    const [len, wide] = BODY[e.vehicle] || BODY.suv, T = this._wrA || (this._wrA = { nx: 0, ny: 0, pen: 0, cx: 0, cy: 0 });
    for (const c of this.traffic) {
      if (Math.abs(c.x - e.x) > 230 || Math.abs(c.y - e.y) > 230) continue;
      const h = boxHit(e.x, e.y, e.driveHeading || 0, len / 2, wide / 2, c.x, c.y, c.a, c.len / 2, c.wide / 2, T);
      if (!h) continue;
      e.x -= h.nx * h.pen; e.y -= h.ny * h.pen;
      const vn = W.vx * h.nx + W.vy * h.ny; // (its going into the car)
      if (vn > 0) { W.vx -= h.nx * vn * 1.2; W.vy -= h.ny * vn * 1.2; W.spin *= 0.7; }
    }
    const R = this._roadOf(e), es = this.s + R.ra;
    const walk = this.walk > 0 && !this.noWalk.some(([a, b]) => es >= a && es <= b);
    const ct = Math.abs(Math.cos((e.driveHeading || 0) - Math.atan2(R.rty, R.rtx))), across = Math.abs(Math.sin((e.driveHeading || 0) - Math.atan2(R.rty, R.rtx))) * len + ct * wide;
    const lim = (walk ? this.half + this.walk : this.half) - across / 2;
    if (Math.abs(R.rd) > lim) {
      const sd = Math.sign(R.rd), over = R.rd - sd * lim, vn = (W.vx * R.rnx + W.vy * R.rny) * sd;
      e.x -= R.rnx * over; e.y -= R.rny * over; R.rd -= over;
      if (vn > 0) { W.vx -= R.rnx * sd * vn * 1.3; W.vy -= R.rny * sd * vn * 1.3; W.spin *= 0.7; }
    }
  }

  /** A chaser comes in: behind the car (`from` along the road), takes his station (`gap`, `side`). */
  _spawn(def, time, row = 0) {
    const run = this.run, q = { x: 0, y: 0, a: 0, nx: 0, ny: 0 };
    const side = def.side || 1, lane = (this.def.lane || 70) * side;
    for (let k = 0; k < (def.count || 1); k++) {
      // (D186: one behind the other along the road — they came in on one spot and rode in one another)
      this.at(this.s + (def.from ?? -520) - (row + k) * 170, q);
      const e = run._spawnEnemy({ type: def.type, x: q.x + q.nx * lane, y: q.y + q.ny * lane, angle: q.a, tag: def.tag || 'chaser' }, false);
      if (!e) continue;
      e.vehicle = def.vehicle || 'bike';
      e.drive = { gap: (def.gap ?? 60) - k * 90, side: side * (k % 2 ? -1 : 1), ram: e.vehicle === 'suv', nextRam: time + 3 + k };
      e.elev = e.vehicle === 'suv' ? 30 : 10; // (drawn: the SUV's gunner in its roof, the rider on his bike)
      e.crouch = e.vehicle === 'bike';
      e.driveHeading = q.a;
      e.noDrop = true; // (D186: nothing to pick up from the car)
      e.ai.mode = 'combat'; e.ai.aware = true; e.ai.reactAt = time + 1.2;
    }
  }

  /**
   * An SUV's ram (HumanAISystem: its swerve reached the car) — the car hurt, a jolt, thrown aside and turned (hit on
   * its rear quarter its tail goes away from the SUV, its nose to it); not too often.
   */
  ram(e, time) {
    const C = TASKS.chase, D = C.drive, p = this.run.player;
    if (time - this.rammedAt < C.ramEvery || this.inAir || this.landed) return false;
    this.rammedAt = time;
    p.applyDamage(C.ram, time);
    const cs = Math.cos(this.heading), sn = Math.sin(this.heading), rx = e.x - this.x, ry = e.y - this.y;
    const along = rx * cs + ry * sn, side = Math.sign(-rx * sn + ry * cs) || 1;
    this.vx += sn * side * C.ramShove; this.vy -= cs * side * C.ramShove;
    this.yawRate = clamp(this.yawRate - ((side * clamp(along, -60, 60) * C.ramShove) / D.inertia) * 0.3, -3.6, 3.6);
    this._hit((this.x + e.x) / 2, (this.y + e.y) / 2, 380, side, 'ram');
    this.run.events.emit('ram', e);
    return true;
  }
}

const OFF = new Set(['dash', 'cover', 'takedown', 'interact', 'crouch', 'sneak', 'run', 'brake']);

function lerpA(a, b, t) { const d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + d * t; }
