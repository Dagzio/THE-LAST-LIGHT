// D210 (BOSS_D167.md; STORY_DESIGN_D133.md levels 12–13): a boss fight. The boss is an enemy of the level (his `tag`);
// an objective of type 'boss' is one PHASE of his fight:
//   { type: 'boss', boss: 'elliot', tag, mode: 'sniper' | 'hunter' | 'duel', from: 0.65, until: 0.3, as: <human type>,
//     at: [x, y, angle], elev, spots: [[x, y]…], grenades: true, dash: { to: [x, y], say }, pings: [[speaker, key]…],
//     hintSay: [speaker, key], gives, done }
// Its start is a restart point as any objective's (MissionTasks): a retry puts him at `at` with `from` of his health; it
// is done at `until` of it (0 — his death). Between his phases he stands shielded and harmless. The numbers are
// data/bosses.js; what the modes do is written there too. Pure simulation, game clock only; its dice are the tasks' own
// seeded stream (rule 19).
import { BOSSES, BOSS_MODES } from '../data/bosses.js';
import { HUMAN_TYPES } from '../data/humans.js';
import { WEAPONS } from '../data/weapons.js';

/** A gun's state for an enemy (as entities/Human.js builds it). */
const gunOf = (weapon) => ({ stats: weapon, ammo: weapon.magazineSize, reloading: false, reloadStartedAt: 0, reloadEndsAt: 0, nextShotAt: 0, burstLeft: weapon.burst || 1, lastShotAt: -Infinity });

export class Boss {
  /** @param {import('../core/MissionRun.js').MissionRun} run  @param {import('./MissionTasks.js').MissionTasks} tasks */
  constructor(run, tasks) {
    this.run = run;
    this.tasks = tasks;
    this.e = null;      // the boss himself (kept between his phases: the HUD's bar)
    this.o = null;      // the phase on now (its objective) or null
    this.def = null;
    this.C = null;      // the phase's numbers
    this._reset();
    // the bosses of the level wait for their fight: their own health, no takedown, nothing gets through to them yet
    for (const o of run.level.objectives) {
      if (o.type !== 'boss' || !BOSSES[o.boss]) continue;
      const e = run.enemies.find((q) => q.tag === o.tag);
      if (e && !e.boss) this._claim(e, o.boss, 1);
    }
  }

  _reset() {
    this.state = '';
    this.shots = 0; this.lastShot = -Infinity;
    this.goal = null; this.relocateUntil = -Infinity; this.openUntil = -Infinity;
    this.knowAt = 0;
    this.pingAt = Infinity; this.pingUntil = -Infinity; this.pingIdx = 0;
    this.grenadeAt = Infinity;
    this.dashing = false;
    this.hintAt = Infinity; this.hitAt = -Infinity;
  }

  _claim(e, id, frac) {
    const def = BOSSES[id];
    e.boss = id; e.noTakedown = true; e.noFade = true;
    e.maxHp = def.hp; e.hp = def.hp * frac;
    e.shielded = true;
    e.needsLight = !!e.type.sniper;
  }

  _rand(a, b) { return a + (b - a) * this.tasks.rng.next(); }

  /** A phase starts (its objective's start — a restart from it too). */
  begin(o) {
    const run = this.run, def = BOSSES[o.boss], time = run.lastTime, p = run.player;
    this._reset();
    this.o = o; this.def = def || null;
    const e = def ? run.enemies.find((q) => q.tag === o.tag && q.alive) || null : null;
    this.e = e;
    if (!e) return;
    const C = this.C = { ...(BOSS_MODES[o.mode] || {}), ...(o.tune || {}) };
    const from = def.hp * (o.from ?? 1);
    if (!e.boss) this._claim(e, o.boss, o.from ?? 1);
    e.hp = e.bossFought ? Math.min(e.hp, from) : from; // (a retry: a fresh run — his health as this phase began)
    e.bossFought = true;
    e.hpFloor = (o.until || 0) * def.hp;
    if (o.as && e.typeId !== o.as && HUMAN_TYPES[o.as]) { // the next of his types: its gun, its eyes, its pace
      e.type = HUMAN_TYPES[o.as]; e.typeId = o.as; e.radius = e.type.radius;
      e.gun = gunOf(WEAPONS[e.type.weapon]);
    }
    if (o.at) {
      e.x = e.prevX = o.at[0]; e.y = e.prevY = o.at[1]; e.vx = 0; e.vy = 0;
      if (Number.isFinite(o.at[2])) e.faceAngle = o.at[2];
      e.ai.post = { x: e.x, y: e.y, angle: e.faceAngle }; e.ai.patrol = null; e.ai.routeGoalX = NaN;
    }
    e.elev = o.elev || 0;
    e.active = true; e.harmless = false; e.dummy = false;
    e.shielded = false; e.exposed = false; e.holdStill = false; e.hidden = false;
    e.guard = o.guard === null ? null : o.guard || def.guard;
    e.turnMult = def.turn.fight;
    e.needsLight = o.mode === 'sniper';
    e.thermal = o.mode === 'hunter';
    if (o.mode === 'sniper') {
      e.shielded = true; e.ai.mode = 'idle'; e.ai.aim = 0;
      e.gun.nextShotAt = time + 1.5;
      this.hintAt = time + C.hint;
    } else {
      e.ai.mode = 'idle'; e.ai.routeGoalX = NaN; e.ai.goalX = NaN; // (whatever he was doing as his last phase ended — a run for a spot — is over)
      run.ai.alert(e, p.x, p.y, time);
      e.ai.aware = true;
    }
    if (o.mode === 'hunter') { this.state = 'stalk'; this.pingAt = time + C.ping.every * 0.5; }
    if (o.mode === 'duel' && o.grenades) this.grenadeAt = time + this._rand(C.grenade.every[0], C.grenade.every[1]);
    run.events.emit('bossPhase', o.boss, o.id);
  }

  /**
   * An objective that is not a phase starts: the bosses whose fight has begun (a phase of theirs lies before objective
   * `index`) stand shielded and harmless until their next one — after a restart from such an objective too.
   */
  rest(index) {
    const run = this.run, O = run.level.objectives;
    this.o = null;
    for (let i = 0; i < index && i < O.length; i++) {
      const o = O[i];
      if (o.type !== 'boss') continue;
      const e = run.enemies.find((q) => q.tag === o.tag && q.alive);
      if (!e) continue;
      if (!e.boss) this._claim(e, o.boss, 1);
      e.shielded = true; e.harmless = true; e.holdStill = true; e.exposed = false; e.hidden = o.mode === 'hunter'; // (D213: after the dark — gone up)
      if (!this.e) { this.e = e; this.def = BOSSES[o.boss]; }
    }
  }

  /** The HUD's bar: his name, his health (0…1), the phases' ticks, open now / nothing gets through now — or null. */
  view() {
    const e = this.e;
    if (!e || !e.alive || !e.bossFought || !this.def) return null;
    const V = this._view || (this._view = { nameKey: '', frac: 1, marks: null, open: false, shielded: false });
    V.nameKey = this.def.nameKey; V.frac = Math.max(0, e.hp / e.maxHp); V.marks = this.def.marks;
    V.open = !!this.o && !!e.exposed; V.shielded = !this.o || !!e.shielded; V.rest = !this.o; // (D213: between his phases)
    return V;
  }

  update(dt, time) {
    const o = this.o, run = this.run, e = this.e;
    if (!o) return;
    if (!e) { run.has[o.done] = true; this.o = null; return; } // (no such man on the level: nothing to fight)
    if (!e.alive || (o.until > 0 && e.hp <= e.hpFloor + 0.01)) { this._end(time); return; }
    if (o.mode === 'sniper') this._sniper(time);
    else if (o.mode === 'hunter') this._hunter(time);
    else this._duel(time);
  }

  _end(time) {
    const run = this.run, e = this.e, o = this.o;
    this.o = null;
    if (e.alive) { // between his phases: nothing gets through, he does nothing
      // (D213, the UX review: after the dark he stood on the island while Lyra said he had gone up — gone from sight)
      e.shielded = true; e.harmless = true; e.holdStill = true; e.exposed = false; e.hidden = o.mode === 'hunter';
      e.vx = 0; e.vy = 0; e.ai.aim = 0;
      if (!e.type.sniper) { e.ai.mode = 'idle'; e.ai.routeGoalX = NaN; }
    }
    if (this.tasks.upload) this.tasks.upload.boost = 1;
    run.events.emit('bossPhaseEnd', o.boss, o.id, !e.alive);
    if (o.gives) run.give(o.gives, time);
    if (o.done) run.has[o.done] = true;
  }

  /** On the gallery: the AI's sniper does the aiming (the beam shows him the hero); open while he works the bolt. */
  _sniper(time) {
    const e = this.e, o = this.o, C = this.C;
    const open = time - e.gun.lastShotAt < C.window;
    e.shielded = !open; e.exposed = open;
    if (e.lastHitAt > this.hitAt) { this.hitAt = e.lastHitAt; this.hintAt = time + C.hint * 2; }
    if (time >= this.hintAt) { this.hintAt = time + C.hint * 2.5; if (o.hintSay) this.tasks.radio(o.hintSay[0], o.hintSay[1]); }
  }

  /** A heavy man's fight: open (and still) while he reloads; his grenades; the last run for the console. */
  _duel(time) {
    const run = this.run, e = this.e, o = this.o, C = this.C, def = this.def, p = run.player;
    if (this.dashing) {
      e.exposed = true;
      const to = o.dash.to;
      if (Math.hypot(e.x - to[0], e.y - to[1]) < 46) { e.holdStill = true; if (Number.isFinite(to[2])) e.faceAngle = to[2]; }
      return;
    }
    const open = e.gun.reloading;
    e.exposed = open; e.holdStill = open; e.turnMult = open ? def.turn.open : def.turn.fight;
    if (o.grenades && time >= this.grenadeAt) {
      if (e.ai.sees && !open && Math.hypot(p.x - e.x, p.y - e.y) > C.grenade.min) {
        this.grenadeAt = time + this._rand(C.grenade.every[0], C.grenade.every[1]);
        run.grenades.throwHostile(e.x, e.y, p.x, p.y, time, C.grenade.fuse, C.grenade.damage);
        e.thrownAt = time; // (D213: his throw drawn — render3d/Renderer3D.js)
      } else this.grenadeAt = time + 0.5; // (not now — the hero out of sight / too near / his hands busy: a moment later)
    }
    if (o.dash && e.hp <= e.maxHp * (o.dash.at ?? C.dash.at)) {
      this.dashing = true;
      e.harmless = true; e.holdStill = false; e.turnMult = 1; e.exposed = true;
      e.guard = { front: 1, side: def.guard.side, back: def.guard.back };
      run.ai.assault(e, o.dash.to[0], o.dash.to[1], time);
      if (this.tasks.upload) this.tasks.upload.boost = o.dash.boost ?? C.dash.boost;
      if (o.dash.say) this.tasks.radio(o.dash.say[0], o.dash.say[1]);
      run.events.emit('bossDash', o.boss);
    }
  }

  /** In the dark: he stalks the hero by his thermal sight, fires, runs for another spot; what shows him (see data/bosses.js). */
  _hunter(time) {
    const run = this.run, e = this.e, o = this.o, C = this.C, p = run.player, g = e.gun, T = this.tasks;
    const d = Math.hypot(p.x - e.x, p.y - e.y);
    if (time >= this.pingAt) {
      this.pingAt = time + C.ping.every; this.pingUntil = time + C.ping.show;
      const L = o.pings && o.pings.length ? o.pings[this.pingIdx++ % o.pings.length] : null;
      if (L) T.radio(L[0], L[1]);
      run.events.emit('bossPing', e.x, e.y);
    }
    e.hidden = T.dark && !(T.flashing(time) || time - g.lastShotAt < C.flash || d <= C.near || time < this.pingUntil);
    if (g.lastShotAt > this.lastShot) { this.lastShot = g.lastShotAt; this.shots += 1; }
    if (this.state === 'stalk') {
      e.harmless = false; e.exposed = g.reloading; e.holdStill = false;
      if (e.ai.mode !== 'combat' && time >= this.knowAt) { // about where the hero is — he comes for him
        this.knowAt = time + C.know;
        const a = this._rand(0, Math.PI * 2), r = this._rand(0, C.err);
        run.ai.alert(e, p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, time);
      }
      if (this.shots >= C.burst) this._relocate(time);
      return;
    }
    // running for his next spot: open at its start, not firing
    e.exposed = time < this.openUntil; e.harmless = true;
    if (!this.goal || Math.hypot(e.x - this.goal[0], e.y - this.goal[1]) < 44 || time >= this.relocateUntil) {
      this.state = 'stalk'; this.shots = 0; this.knowAt = time; this.goal = null;
      e.harmless = false; e.ai.mode = 'alert'; e.ai.routeGoalX = NaN; e.ai.lastSeenX = e.x; e.ai.lastSeenY = e.y;
    }
  }

  _relocate(time) {
    const run = this.run, e = this.e, o = this.o, C = this.C, p = run.player;
    const far = (o.spots || []).filter(([x, y]) => Math.hypot(x - p.x, y - p.y) >= C.away && Math.hypot(x - e.x, y - e.y) > 90);
    const list = far.length ? far : o.spots || [];
    this.shots = 0;
    if (!list.length) return;
    this.goal = list[Math.floor(this._rand(0, list.length)) % list.length];
    this.state = 'move';
    this.openUntil = time + C.open; this.relocateUntil = time + C.relocate;
    run.ai.assault(e, this.goal[0], this.goal[1], time);
  }
}
