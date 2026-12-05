// D177 (Istanbul, level 8 "The chase" — STORY_DESIGN_D133.md §6): Lyra drives, Kane shoots. The car runs the level's
// road (level.chase.path — a polyline of the road's middle) at its sections' speeds; the hero rides it standing in the
// sunroof: his walking is off (the car carries him), he aims, fires and throws as ever. The car's health is the hero's
// (the HUD's bar, no healing on the move): below `smoke` it smokes, below `fire` it burns, below `slow` it loses speed;
// at 0 — wrecked (the failure; the restart from the phase's start — its objective's restart point). Lyra keeps to her
// lane plan (`lanes`: [s, offset] — round the stalled traffic).
// The chasers are men in vehicles (Human + `vehicle`: 'bike' | 'suv'; HumanAISystem._drive): each keeps a station by
// the car (`gap` along the road from it, `side` across it), fires from there; an SUV now and then swerves into the car —
// a hit (TASKS.chase.ram) and a jolt. Spawned by the road's `spawns` (at a distance s: behind the car, off the screen).
// Pure simulation, game clock only.
import { TASKS } from '../data/tasks.js';

export class Chase {
  /** @param {import('../core/MissionRun.js').MissionRun} run */
  constructor(run) {
    const C = run.level.chase;
    this.run = run;
    this.def = C;
    this.pts = C.path;
    this.cum = [0];
    for (let i = 1; i < this.pts.length; i++) this.cum.push(this.cum[i - 1] + Math.hypot(this.pts[i][0] - this.pts[i - 1][0], this.pts[i][1] - this.pts[i - 1][1]));
    this.length = this.cum[this.cum.length - 1];
    this.s = 0;
    this.speed = 0;
    this.offset = this.laneAt(0);
    this.heading = 0;
    this.spawned = new Set(); // the road's spawns done (their indices)
    this.rammedAt = -Infinity;
    this.jolt = 0;            // presentation: the last ram's shake (s left)
    this._pt = { x: 0, y: 0, a: 0, nx: 0, ny: 0 };
    run.chase = this;
    run.ai.chase = this; // (the chasers keep their stations by the car — HumanAISystem._drive)
    run.player.noRegen = true; // (the car is not healed on the move)
  }

  /**
   * The input as the car has it: no walking, no roll, no cover, no takedown, no sneaking (aiming, firing, reloading, the
   * guns and the grenades as ever). One wrapper per input (no allocation a step).
   */
  input(input) {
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
    let i = 1;
    while (i < this.cum.length - 1 && this.cum[i] < s) i++;
    const a = this.pts[i - 1], b = this.pts[i], L = this.cum[i] - this.cum[i - 1] || 1, t = (s - this.cum[i - 1]) / L;
    out.x = a[0] + (b[0] - a[0]) * t; out.y = a[1] + (b[1] - a[1]) * t;
    // the heading eased across the corner (the last / next segment's direction blended near the joints)
    const h = Math.atan2(b[1] - a[1], b[0] - a[0]);
    let hh = h;
    const blend = 90;
    if (s - this.cum[i - 1] < blend && i > 1) { const p = this.pts[i - 2], h0 = Math.atan2(a[1] - p[1], a[0] - p[0]); hh = lerpA(h0, h, 0.5 + 0.5 * ((s - this.cum[i - 1]) / blend)); }
    else if (this.cum[i] - s < blend && i < this.pts.length - 1) { const c = this.pts[i + 1], h1 = Math.atan2(c[1] - b[1], c[0] - b[0]); hh = lerpA(h, h1, 0.5 - 0.5 * ((this.cum[i] - s) / blend)); }
    out.a = hh; out.nx = Math.sin(hh); out.ny = -Math.cos(hh);
    return out;
  }

  /** Lyra's lane offset planned at s (eased between the plan's points). */
  laneAt(s) {
    const L = this.def.lanes || [];
    if (!L.length) return 0;
    if (s <= L[0][0]) return L[0][1];
    for (let i = 1; i < L.length; i++) if (s < L[i][0]) { const [s0, o0] = L[i - 1], [s1, o1] = L[i], t = (s - s0) / (s1 - s0); return o0 + (o1 - o0) * (t * t * (3 - 2 * t)); }
    return L[L.length - 1][1];
  }

  /** The road's speed at s (its sections: [from s, units/s]). */
  speedAt(s) {
    let v = this.def.speed || 300;
    for (const [from, sp] of this.def.sections || []) if (s >= from) v = sp;
    return v;
  }

  /** The car's damage stage now: 0 whole, 1 smoking, 2 burning, 3 losing speed (the presentation, the speed). */
  get stage() {
    const p = this.run.player, C = TASKS.chase, f = p.hp / p.maxHp;
    return f <= C.slow ? 3 : f <= C.fire ? 2 : f <= C.smoke ? 1 : 0;
  }

  /** A phase's start (its objective's `from`): the car there, at its speed (a restart too). */
  startAt(s) {
    this.s = Math.max(this.s, s);
    this.speed = this.speedAt(this.s);
    this.offset = this.laneAt(this.s);
    for (let i = 0; i < (this.def.spawns || []).length; i++) if (this.def.spawns[i].at < this.s) this.spawned.add(i); // (behind: never again)
    this._place();
  }

  /** The car moves on; the hero with it; the road's spawns as the car reaches them. */
  step(dt, time) {
    const run = this.run, p = run.player, C = TASKS.chase;
    if (!p.alive || run.over) return;
    const want = this.speedAt(this.s) * (this.stage === 3 ? C.slowMult : 1) * (this.s >= this.length ? 0 : 1);
    this.speed += (want - this.speed) * Math.min(1, dt * C.accel);
    this.s = Math.min(this.length, this.s + this.speed * dt);
    this.offset += (this.laneAt(this.s) - this.offset) * Math.min(1, dt * 2.5);
    this.jolt = Math.max(0, this.jolt - dt);
    this._place();
    // the chasers left far behind (the car went on — a wreck stays) are gone; a road's spawn waits while too many ride
    const C2 = TASKS.chase;
    for (let i = run.enemies.length - 1; i >= 0; i--) {
      const e = run.enemies[i];
      if (e.drive && Math.hypot(e.x - p.x, e.y - p.y) > C2.leftBehind) run.enemies.splice(i, 1);
    }
    let riding = 0;
    for (const e of run.enemies) if (e.drive && e.alive) riding++;
    const S = this.def.spawns || [];
    for (let i = 0; i < S.length; i++) {
      if (this.spawned.has(i) || this.s < S[i].at || riding + (S[i].count || 1) > C2.maxRiding) continue;
      this.spawned.add(i);
      riding += S[i].count || 1;
      this._spawn(S[i], time);
    }
  }

  _place() {
    const p = this.run.player, q = this.at(this.s, this._pt);
    p.x = q.x + q.nx * this.offset; p.y = q.y + q.ny * this.offset;
    p.vx = Math.cos(q.a) * this.speed; p.vy = Math.sin(q.a) * this.speed;
    this.heading = q.a;
  }

  /** A chaser comes in: behind the car (`from` along the road), takes his station (`gap`, `side`). */
  _spawn(def, time) {
    const run = this.run, q = this.at(this.s + (def.from ?? -520), { x: 0, y: 0, a: 0, nx: 0, ny: 0 });
    const side = def.side || 1, lane = (this.def.lane || 70) * side;
    for (let k = 0; k < (def.count || 1); k++) {
      const e = run._spawnEnemy({ type: def.type, x: q.x + q.nx * lane, y: q.y + q.ny * lane - k * 30, angle: q.a, tag: def.tag || 'chaser' }, false);
      if (!e) continue;
      e.vehicle = def.vehicle || 'bike';
      e.drive = { gap: (def.gap ?? 60) - k * 90, side: side * (k % 2 ? -1 : 1), ram: e.vehicle === 'suv', nextRam: time + 3 + k };
      e.elev = e.vehicle === 'suv' ? 30 : 10; // (drawn: the SUV's gunner in its roof, the rider on his bike)
      e.crouch = e.vehicle === 'bike';
      e.driveHeading = q.a;
      e.ai.mode = 'combat'; e.ai.aware = true; e.ai.reactAt = time + 1.2;
    }
  }

  /** An SUV's ram (HumanAISystem: its swerve reached the car) — the car hurt, a jolt; not too often. */
  ram(e, time) {
    const C = TASKS.chase, p = this.run.player;
    if (time - this.rammedAt < C.ramEvery) return false;
    this.rammedAt = time;
    this.jolt = 0.35;
    p.applyDamage(C.ram, time);
    this.run.events.emit('ram', e);
    return true;
  }
}

const OFF = new Set(['dash', 'cover', 'takedown', 'interact', 'crouch', 'sneak', 'run']);

function lerpA(a, b, t) { const d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + d * t; }
