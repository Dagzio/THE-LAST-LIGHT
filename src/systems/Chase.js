// D177 (Istanbul, level 8 "The chase" — STORY_DESIGN_D133.md §6): Lyra drives, Kane shoots. The car runs the level's
// road (level.chase.path — a polyline of the road's middle) at its sections' speeds; the hero rides it standing in the
// sunroof: his walking is off (the car carries him), he aims, fires and throws as ever. The car's health is the hero's
// (the HUD's bar, no healing on the move): below `smoke` it smokes, below `fire` it burns, below `slow` it loses speed;
// at 0 — wrecked (the failure; the restart from the phase's start — its objective's restart point).
// D186 (user: "the driving physics as in Smash Cops — on rails, but with physics; the stick drives it on the phone"):
// the car keeps its road (the rails: it goes on along it), but the move stick / keys drive it across the road and work
// its throttle — the stick in the road's frame: across it — steering (its sideways speed), along it — the gas / the
// brake (Lyra's own lane plan and the road's speed when it is let go). The tyres hold a sideways pull up to their grip:
// a corner taken too fast or a hard swerve — the car slides (its rear out, the nose into the corner: the drift; the
// skid marks and the smoke — the renderer), the kerbs knock it back, the traffic (cars on the road — level.chase.traffic:
// parked, going our way slower, oncoming, the bridge's jam) is knocked aside, and the chasers are rammed (a bike goes
// down, an SUV is wrecked by enough of it). The knocks hurt the car by their closing speed.
// The chasers are men in vehicles (Human + `vehicle`: 'bike' | 'suv'; HumanAISystem._drive): each keeps a station by
// the car (`gap` along the road from it, `side` across it), fires from there; an SUV now and then swerves into the car —
// a hit (TASKS.chase.ram), a jolt, a shove. Spawned by the road's `spawns` (at a distance s: behind the car, off the
// screen). Pure simulation, game clock only; the renderer reads `slip`, `braking`, `latAcc`, `lonAcc`, `slipAngle`,
// `hits` (the knocks of this step: sparks, the shake).
import { TASKS } from '../data/tasks.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
/** A vehicle's body by its kind (units: length along its way, width). */
const BODY = { suv: [150, 64], bike: [66, 24], sedan: [142, 56], hatch: [118, 52], van: [158, 62], compact: [112, 50], wagon: [140, 54] };
let trafficIds = 0;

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
    this.half = C.half || 180;
    this.s = 0;
    this.speed = 0;
    this.d = this.laneAt(0);   // the car across the road (+ — to the left of its way)
    this.w = 0;                // its sideways speed (units/s, + — to the left)
    this.slipAngle = 0;        // the body's angle off the road (+ — turned to the left)
    this.slip = 0;             // 0…1: how hard the tyres slide now (the skids, the smoke)
    this.sliding = false;
    this.braking = false;
    this.latAcc = 0; this.lonAcc = 0; // (the body's roll / pitch — the renderer)
    this.heading = 0;
    this.stick = { x: 0, y: 0 };
    this.lyraLane = this.d;    // D186: Lyra's lane now (her plan, round the traffic ahead)
    this.lyraSpeed = 1;        // …her speed (a part of the road's)
    this.driven = false;       // the player has the wheel now (the stick held)
    this.spawned = new Set(); // the road's spawns done (their indices)
    this.rammedAt = -Infinity;
    this.jolt = 0;            // presentation: the last knock's shake (s left)
    this.hits = [];            // this step's knocks: { x, y, k (0…1), side } — the sparks, the shake
    this.traffic = [];         // the cars on the road now
    this.trafficNext = 0;      // the next of level.chase.traffic (sorted by s) to come in
    this._pt = { x: 0, y: 0, a: 0, nx: 0, ny: 0 };
    this._q2 = { x: 0, y: 0, a: 0, nx: 0, ny: 0 };
    run.chase = this;
    run.ai.chase = this; // (the chasers keep their stations by the car — HumanAISystem._drive)
    run.player.noRegen = true; // (the car is not healed on the move)
  }

  /** (D177's name for the car's place across the road — the chasers' ram aims at it.) */
  get offset() { return this.d; }

  /**
   * The input as the car has it: no walking, no roll, no cover, no takedown, no sneaking (aiming, firing, reloading, the
   * guns and the grenades as ever). D186: the move (the keys, the stick) read here — it drives the car. One wrapper per
   * input (no allocation a step).
   */
  input(input) {
    input.getMove(this.stick);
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
    this.d = this.laneAt(this.s); this.w = 0; this.slipAngle = 0; this.slip = 0;
    for (let i = 0; i < (this.def.spawns || []).length; i++) if (this.def.spawns[i].at < this.s) this.spawned.add(i); // (behind: never again)
    this.traffic.length = 0; this.trafficNext = 0; // (the traffic of the stretch comes in again)
    this._place();
  }

  /** The car moves on — driven (the stick) or by Lyra; the traffic; the knocks; the road's spawns as it reaches them. */
  step(dt, time) {
    const run = this.run, p = run.player, C = TASKS.chase, D = C.drive;
    this.hits.length = 0;
    this.prevHeading = this.heading; // (the renderer's in-between)
    this.jolt = Math.max(0, this.jolt - dt);
    if (!p.alive || run.over || dt <= 0) { this._place(); return; }
    const q = this.at(this.s, this._pt), kap = this.curvature(this.s);
    // the stick in the road's frame: along it — the throttle / the brake, across it — the steering
    const m = this.stick, mag = Math.hypot(m.x, m.y), manual = mag > 0.18;
    const tx = Math.cos(q.a), ty = Math.sin(q.a);
    const fwd = manual ? clamp(m.x * tx + m.y * ty, -1, 1) : 0, lat = manual ? clamp(m.x * q.nx + m.y * q.ny, -1, 1) : 0;
    this.driven = manual;
    // the speed: the road's, the stick's gas / brake on it
    const base = this.speedAt(this.s) * (this.stage === 3 ? C.slowMult : 1) * (this.s >= this.length ? 0 : 1);
    if (!manual) this._lyra(time); // (her lane round the traffic ahead, her speed behind a blocked road)
    const want = manual ? (fwd >= 0 ? base * (1 + D.boost * fwd) : base * (1 + (1 - D.brakeTo) * fwd)) : base * this.lyraSpeed;
    const u0 = this.speed;
    this.speed += clamp(want - this.speed, -D.brake * dt, D.accel * dt);
    this.braking = fwd < -0.45 && this.speed > 110;
    this.lonAcc += ((this.speed - u0) / dt - this.lonAcc) * Math.min(1, dt * 8);
    // across the road: the stick's sideways speed (Lyra's pull to her lane plan when it is let go), as far as the tyres'
    // grip left after the corner's pull allows
    const lim = this.half - D.edge;
    // (a car does not go sideways faster than its tyres' angle lets it at its speed: ~0.62 of its speed, and a little)
    const wMax = Math.min(D.steer, this.speed * 0.62 + 30);
    const wWant = manual ? lat * wMax : clamp((this.lyraLane - this.d) * D.lyraSteer, -wMax * 0.8, wMax * 0.8);
    const corner = this.speed * this.speed * kap; // (+ — the road turns right: its pull to the right)
    const grip = this.sliding ? D.slideGrip : D.grip;
    const room = Math.max(grip * 0.25, grip - Math.abs(corner) * 0.5);
    const aw = clamp((wWant - this.w) / dt, -room, room);
    this.w += aw * dt;
    // a corner taken too fast: the tyres let go — the car slides outward (to the left of a right turn)
    const excess = Math.abs(corner) - D.grip * D.cornerGrip;
    if (excess > 0) this.w += Math.sign(kap) * excess * 0.55 * dt;
    this.d += this.w * dt;
    this.latAcc += ((aw + (excess > 0 ? Math.sign(kap) * excess * 0.55 : 0) - corner) - this.latAcc) * Math.min(1, dt * 8);
    // the kerbs knock it back
    if (Math.abs(this.d) > lim) {
      const side = Math.sign(this.d), k = Math.abs(this.w);
      this.d = side * lim;
      if (this.w * side > 0) this.w = -this.w * D.bounce;
      if (k > 40) {
        this.speed *= D.scrape;
        this._hurt(k, time);
        this._hit(q.x + q.nx * (this.d + side * D.wide * 0.5), q.y + q.ny * (this.d + side * D.wide * 0.5), k, side, 'kerb');
      }
    }
    // the slide: a corner beyond the grip, a hard swerve, a hard brake at speed — the skids, the smoke, the drift
    const slide = Math.max(0, excess) / (D.grip * 0.2) + Math.max(0, Math.abs(aw) - D.grip * 0.8) / D.grip + (this.braking ? Math.min(0.8, this.speed / 450) : 0);
    this.slip += (Math.min(1, slide) - this.slip) * Math.min(1, dt * 7);
    this.sliding = this.slip > 0.3;
    // the body: along its way (the sideways speed) and in a slide its rear out — the nose into the corner, into the swerve
    const drift = clamp(-Math.sign(kap) * Math.max(0, excess) * D.drift + aw * 0.00014, -D.maxDrift, D.maxDrift);
    const bodyWant = Math.atan2(this.w, Math.max(80, this.speed)) + drift;
    this.slipAngle += (bodyWant - this.slipAngle) * Math.min(1, dt * 6);
    this.s = Math.min(this.length, this.s + this.speed * dt);
    this._place();
    this._traffic(dt, time);
    this._knocks(dt, time);
    this._wrecks(dt, time);
    // the chasers left far behind (the car went on — a wreck stays) are gone; a road's spawn waits while too many ride
    for (let i = run.enemies.length - 1; i >= 0; i--) {
      const e = run.enemies[i];
      if (e.drive && Math.hypot(e.x - p.x, e.y - p.y) > C.leftBehind) run.enemies.splice(i, 1);
    }
    let riding = 0;
    for (const e of run.enemies) if (e.drive && e.alive) riding++;
    const S = this.def.spawns || [];
    for (let i = 0; i < S.length; i++) {
      if (this.spawned.has(i) || this.s < S[i].at || riding + (S[i].count || 1) > C.maxRiding) continue;
      this.spawned.add(i);
      riding += S[i].count || 1;
      this._spawn(S[i], time);
    }
  }

  /**
   * D186: Lyra at the wheel (the stick let go): of the lanes, the one whose traffic she reaches last (the time to the
   * first car in it — an oncoming one comes fast, one alongside blocks it now), her plan's lane and the one she is in
   * preferred, our half of the road preferred; when every lane closes in — she brakes.
   */
  _lyra(time) {
    const D = TASKS.chase.drive, lim = this.half - D.edge, plan = this.laneAt(this.s);
    const cands = [-128, -64, 0, 64, 128, plan].map((v) => clamp(v, -lim, lim));
    const ttc = (lane, room = 6) => {
      let t = 3;
      for (const c of this.traffic) {
        if (Math.abs(c.d - lane) > (D.wide + c.wide) / 2 + room) continue;
        const ds = c.s - this.s - (D.len + c.len) / 2;
        if (ds < -(D.len + c.len)) continue;        // (behind)
        if (ds <= 0) return 0;                       // (alongside: blocked)
        const close = this.speed - c.v;
        if (close > 1) t = Math.min(t, ds / close);
      }
      return t;
    };
    const scoreOf = (lane, t) => t * 100 - Math.abs(lane - this.lyraLane) * 0.25 - Math.abs(lane - plan) * 0.1 - (lane > 30 ? 40 : 0);
    const tNow = ttc(this.lyraLane);
    let best = this.lyraLane, bestScore = scoreOf(this.lyraLane, tNow) + 25;
    for (const lane of cands) { const sc = scoreOf(lane, ttc(lane)); if (sc > bestScore) { bestScore = sc; best = lane; } }
    this.lyraLane = best;
    const tHere = Math.min(ttc(this.d, -2), ttc(this.lyraLane, -2) + 0.4); // (her own body: a car beside it is no blocker)
    this.lyraSpeed = tHere < 1.2 ? Math.max(0.15, tHere / 1.2) : 1;
    void time;
  }

  _place() {
    const p = this.run.player, q = this.at(this.s, this._pt);
    p.x = q.x + q.nx * this.d; p.y = q.y + q.ny * this.d;
    const tx = Math.cos(q.a), ty = Math.sin(q.a);
    p.vx = tx * this.speed + q.nx * this.w; p.vy = ty * this.speed + q.ny * this.w;
    this.heading = q.a - this.slipAngle; // (+ slip — turned to the left: the angle against the clock)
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
      const [len, wide] = BODY[t.kind] || BODY.sedan;
      this.traffic.push({ id: ++trafficIds, kind: t.kind, look: t.look, s: t.s, d: t.d, lane: t.d, v: t.v || 0, dir: t.dir || (t.v < 0 ? -1 : 1), w: 0, spin: 0, turn: 0, len, wide, hp: 1, dead: false, x: 0, y: 0, a: 0 });
    }
    for (let i = this.traffic.length - 1; i >= 0; i--) {
      const c = this.traffic[i];
      c.prevX = c.x; c.prevY = c.y; c.prevA = c.a; // (the renderer's in-between)
      c.s += c.v * dt;
      c.d += c.w * dt;
      c.w *= Math.exp(-3 * dt);
      if (!c.dead) c.w += (c.lane - c.d) * 1.2 * dt; // (back to its lane)
      c.turn += c.spin * dt; c.spin *= Math.exp(-2.2 * dt);
      if (!c.dead) c.turn *= Math.exp(-1.5 * dt);
      if (c.dead) c.v *= Math.exp(-1.8 * dt);
      c.d = clamp(c.d, -this.half + c.wide / 2, this.half - c.wide / 2);
      const q = this.at(c.s, this._q2);
      c.x = q.x + q.nx * c.d; c.y = q.y + q.ny * c.d;
      c.a = q.a + (c.dir < 0 ? Math.PI : 0) + c.turn;
      if (c.prevX === undefined || !c.seen) { c.prevX = c.x; c.prevY = c.y; c.prevA = c.a; c.seen = true; }
      if (c.s < this.s - TT.behind || c.s > this.length + 200) this.traffic.splice(i, 1);
    }
  }

  // ------------------------------------------------------------------ the knocks --------------------------------------
  /** The car against the traffic and the chasers: pushed apart in the road's frame, the closing speed hurts. */
  _knocks(dt, time) {
    const D = TASKS.chase.drive, run = this.run, p = run.player, q = this._pt;
    const tx = Math.cos(q.a), ty = Math.sin(q.a);
    for (const c of this.traffic) {
      const ds = c.s - this.s, dd = c.d - this.d;
      const ps = (D.len + c.len) / 2 - Math.abs(ds), pd = (D.wide + c.wide) / 2 - Math.abs(dd);
      if (ps <= 0 || pd <= 0) continue;
      const kick = TASKS.chase.traffic.kick;
      if (pd < ps * 0.7) { // side by side: shoved across
        const side = Math.sign(dd) || 1, close = (this.w - c.w) * side;
        this.d -= side * pd * (1 - kick); c.d += side * pd * kick;
        if (close > 0) { this.w -= side * close * (1 - kick) * 1.1; c.w += side * close * kick * 1.2; c.spin += side * close * 0.004; }
        if (close > 30) { this._hurt(close, time); this._hit(p.x + q.nx * side * D.wide * 0.5, p.y + q.ny * side * D.wide * 0.5, close, side); c.dead = c.dead || close > 260; }
      } else { // nose to tail (or head-on): the speeds meet
        const ahead = Math.sign(ds) || 1, close = (this.speed - c.v) * ahead;
        this.s -= ahead * ps * 0.5; c.s += ahead * ps * 0.5;
        if (close > 0) {
          const tv = c.v;
          c.v = c.v + close * (ahead > 0 ? 0.75 : -0.75);
          this.speed = Math.max(this.speed * 0.25, this.speed - close * 0.55);
          c.spin += (Math.random() - 0.5) * close * 0.012; c.w += (dd >= 0 ? 1 : -1) * close * 0.35;
          this._hurt(close * (tv * ahead < 0 ? 1.4 : 1), time); // (head-on: harder)
          this._hit(p.x + tx * ahead * D.len * 0.5, p.y + ty * ahead * D.len * 0.5, close, 0);
          c.dead = c.dead || close > 220;
        }
      }
    }
    // the chasers' vehicles: rammed (the closing speed hurts them — a bike goes down at once), shoved aside
    for (const e of run.enemies) {
      if (!e.drive || !e.alive) continue;
      const [len, wide] = BODY[e.vehicle] || BODY.suv;
      const rx = e.x - p.x, ry = e.y - p.y, ds = rx * tx + ry * ty, dd = rx * q.nx + ry * q.ny;
      const ps = (D.len + len) / 2 - Math.abs(ds), pd = (D.wide + wide) / 2 - Math.abs(dd);
      if (ps <= 0 || pd <= 0) continue;
      const evx = e.vx || 0, evy = e.vy || 0, ew = evx * q.nx + evy * q.ny, eu = evx * tx + evy * ty;
      const side = pd < ps * 0.7 ? Math.sign(dd) || 1 : 0, ahead = side ? 0 : Math.sign(ds) || 1;
      const close = side ? (this.w - ew) * side : (this.speed - eu) * ahead;
      const share = e.vehicle === 'bike' ? 0.9 : 0.55;
      const mx = side ? q.nx * side * pd : tx * ahead * ps, my = side ? q.ny * side * pd : ty * ahead * ps;
      e.x += mx * share; e.y += my * share; this.d -= side * pd * (1 - share); this.s -= ahead * ps * (1 - share);
      const kv = Math.max(0, close) * (e.vehicle === 'bike' ? 1.4 : 0.9);
      e.drive.kvx = (e.drive.kvx || 0) + (side ? q.nx * side : tx * ahead) * kv; e.drive.kvy = (e.drive.kvy || 0) + (side ? q.ny * side : ty * ahead) * kv;
      if (side) this.w -= side * Math.max(0, close) * (1 - share) * 0.8; else this.speed -= Math.max(0, close) * 0.25;
      if (close < 25) continue;
      const pushedBy = e.drive.ramUntil > time; // (its own swerve into the car: its ram's rules)
      if (!pushedBy) {
        const dmg = e.vehicle === 'bike' ? e.hp + 1 : close * D.ram * e.maxHp / 10;
        e.killedBy = 'ram';
        if (e.applyDamage(dmg, time)) { run.events.emit('kill', e, time); this._wreck(e, close, side || ahead); }
        else run.events.emit('hit', e.x, e.y, dmg, false, e, 0);
        this._hurt(close * 0.45, time);
      }
      this._hit((p.x + e.x) / 2, (p.y + e.y) / 2, close, side, e.vehicle);
    }
  }

  /** D186: a chaser down on the road — its vehicle slides on, spinning, slows to a stop (an SUV goes up in flames). */
  _wreck(e, close, dir) {
    const q = this._pt;
    e.wreck = { vx: Math.cos(q.a) * this.speed * 0.6 + q.nx * dir * close * 0.6, vy: Math.sin(q.a) * this.speed * 0.6 + q.ny * dir * close * 0.6, spin: (Math.random() < 0.5 ? -1 : 1) * (2 + close / 120), boomAt: this.run.lastTime + 0.7 + Math.random() * 0.5 };
  }

  /** The wrecks slide to a stop; an SUV's goes up (the blast's look and sound — no hurt: the FX only). */
  _wrecks(dt, time) {
    for (const e of this.run.enemies) {
      const W = e.wreck;
      if (!W || e.alive) continue;
      e.x += W.vx * dt; e.y += W.vy * dt;
      const k = Math.exp(-1.6 * dt);
      W.vx *= k; W.vy *= k; W.spin *= Math.exp(-1.2 * dt);
      e.driveHeading = (e.driveHeading || 0) + W.spin * dt;
      if (e.vehicle === 'suv' && W.boomAt && time >= W.boomAt) { W.boomAt = 0; W.burning = true; this.run.events.emit('grenadeBlast', 'frag', e.x, e.y, 150); }
    }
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
      e.noDrop = true; // (D186: nothing to pick up from the car)
      e.ai.mode = 'combat'; e.ai.aware = true; e.ai.reactAt = time + 1.2;
    }
  }

  /** An SUV's ram (HumanAISystem: its swerve reached the car) — the car hurt, a jolt, a shove away; not too often. */
  ram(e, time) {
    const C = TASKS.chase, p = this.run.player;
    if (time - this.rammedAt < C.ramEvery) return false;
    this.rammedAt = time;
    p.applyDamage(C.ram, time);
    const q = this._pt, side = Math.sign((e.x - p.x) * q.nx + (e.y - p.y) * q.ny) || 1;
    this.w -= side * 300; // (shoved away from it)
    this._hit((p.x + e.x) / 2, (p.y + e.y) / 2, 380, side, 'ram');
    this.run.events.emit('ram', e);
    return true;
  }
}

const OFF = new Set(['dash', 'cover', 'takedown', 'interact', 'crouch', 'sneak', 'run']);

function lerpA(a, b, t) { const d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + d * t; }
