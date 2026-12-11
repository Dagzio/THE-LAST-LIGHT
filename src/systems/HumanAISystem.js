// KILL LIST (D78): armed human enemies. Perception (throttled): a view cone + range + line of sight (walls, closed
// doors and tall furniture block it; glass and desks do not), a short "feel" radius at any angle, gunshots heard
// (half the distance through walls), and an enemy who spots the hero alerts the others near him.
// Modes: idle (post) / patrol → alert (go to the last known spot through the rooms) → combat (face, keep a distance,
// strafe, shoot bursts after a reaction time) → search (look around) → return (back to the post / patrol).
// D148 (Marseille): flee (an unarmed man alarmed runs for his way out — reached: 'escaped'), assault (an attacker
// heads for a spot through the rooms, shooting at the hero on the way, never stopping to fight), and the sniper (never
// moves; once woken his laser holds on the hero in sight for `aim` s, then the shot — lost sight, the aim falls back).
// Movement slides along walls and furniture; the room route comes from LevelWorld (rule 14: no A* / navmesh).
// Everything runs on the game clock; randomness comes from the run's seeded RNG.
import { AI_TUNING as T } from '../data/humans.js';
import { muzzleOf, AIM_HEIGHT } from '../data/player.js';
import { BLOCK, overFilter, COVER_NEAR } from './Collision.js';
import { STEALTH } from '../data/stealth.js';
import { TASKS } from '../data/tasks.js';

const SNEAK = STEALTH.missionSneak; // D149
const SPOT = STEALTH.missionSpot;   // D161

const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const NEXT = { x: 0, y: 0 };
const DRIVE_PT = { x: 0, y: 0, a: 0, nx: 0, ny: 0 }; // D177
const lerpAngle = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
/** D117: a glass wall / door — seen through, stops rounds. */
const isGlass = (s) => (s.kind === 'wall' || s.kind === 'door') && !(s.blocks & BLOCK.SIGHT);
/** D173: a box of a standing thing (gone round by _detour); its check every `every` steps, corners `margin` past his body. */
const isPropBox = (s) => s.kind === 'prop' && s.box;
const DETOUR = { every: 6, margin: 10 };

export class HumanAISystem {
  /**
   * @param {import('../core/GameEvents.js').GameEvents} events
   * @param {{next:()=>number}} rng
   * @param {import('../entities/ProjectilePool.js').ProjectilePool} pool
   * @param {import('../core/LevelWorld.js').LevelWorld} level
   */
  constructor(events, rng, pool, level) {
    this.events = events;
    this.rng = rng;
    this.pool = pool;
    this.level = level;
    this.world = level.world;
    this._over = overFilter(); // D168: a man up high sees / shoots over the low props
    /** D82: (x, y) → true when that ground point is on the screen (set by Game; null in tests = everywhere) */
    this.inView = null;
    /** D85 stealth: the STEALTH rules (null = the mission's perception), the light at a point, the global SEARCH */
    this.stealth = null;
    this.lightAt = null;
    this.searchUntil = -Infinity;
    /** D165: (x, y) → the walking speed factor of the ground there (deep snow: systems/SnowTracks.js); null = 1 */
    this.groundMult = null;
    /** D165: the blizzard — { sight, noise, open(x, y) }: in the open air the guards see ×sight as far, hear ×noise */
    this.weather = null;
    /** D197: (enemy, hero) → how much of his meter he fills seeing the hero (the uniform: 0 unless suspicious); null = 1 */
    this.disguise = null;
  }

  /** D85: the global SEARCH level is on (a body found, a loud shot heard) — the enemies see further, faster. */
  searching(time) { return time < this.searchUntil; }

  /** D82 (user request): an enemy opens fire only once he is on the screen. */
  _onScreen(e) { return !this.inView || this.inView(e.x, e.y); }

  _rand(a, b) { return a + (b - a) * this.rng.next(); }

  update(enemies, player, dt, time) {
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.alive) continue;
      const g = e.gun, ai = e.ai;
      if (ai.mode === 'grabbed' || e.dummy) { e.vx = 0; e.vy = 0; continue; } // D85: held in a takedown; D88: a dummy
      if (g.reloading && time >= g.reloadEndsAt) { g.reloading = false; g.ammo = g.stats.magazineSize; g.burstLeft = g.stats.burst || 1; }
      if (e.type.sniper) { this._sniper(e, player, dt, time); continue; } // D148
      if (e.follow) { this._follow(e, player, dt, time); continue; } // D198: Mirek, freed — after the hero
      if (e.civilian) { this._civilian(e, enemies, player, dt, time); continue; } // D173
      if (e.tail) { this._tailWalk(e, dt, time); continue; } // D176: the courier (his own eyes: MissionTasks 'tail')
      if (e.drive) { this._drive(e, player, dt, time); this._shoot(e, player, time); continue; } // D177: a chaser in a vehicle
      if (time >= ai.thinkAt) {
        ai.thinkAt = time + T.thinkInterval * (0.85 + 0.3 * this.rng.next());
        const s0 = ai.suspicion || 0;
        if (this.stealth && ai.mode !== 'combat') this._perceiveStealth(e, player, time);
        else this._perceive(e, player, enemies, time);
        // D199 (user: whoosh low on a first glimpse): the meter starts filling from empty
        if (ai.mode !== 'combat' && s0 < STEALTH.missionSpot.noticeAt * 0.2 && (ai.suspicion || 0) >= STEALTH.missionSpot.noticeAt * 0.2) this.events.emit('noticed', e);
        // D95: not in the lessons; D199: every level (a body found, as in the stealth games)
        if (!this.noBodies && (ai.mode === 'idle' || ai.mode === 'patrol' || ai.mode === 'return' || ai.mode === 'alert' || ai.mode === 'search')) this._lookForBodies(e, enemies, time);
      }
      this._behave(e, player, dt, time);
      this._shoot(e, player, time);
    }
    this._separate(enemies, player);
  }

  // ---------------- perception ----------------
  _sees(e, p) {
    if (!p.alive || p.ghost) return false; // (D180: the test cheat)
    if (this.unseen && this.unseen()) return false; // (D187: through a stairs door and a moment after it — the player can't act then)
    const V = e.type.view, dx = p.x - e.x, dy = p.y - e.y, d2 = dx * dx + dy * dy;
    const tracking = e.ai.mode === 'combat';
    // D149 (user): a sneaking hero (C / the touch button) is seen nearer and never felt from behind — until a fight
    const sneak = p.stance === 'crouch' && !tracking, R = V.range * (sneak ? SNEAK.rangeMult : 1) * this._sightMult(p);
    if (d2 > R * R) return false;
    const d = Math.sqrt(d2);
    // D118: a guard busy at the files (his back to the room) does not feel the hero close behind him — he can be crept
    // up on and taken down (the mission's takedown); only what is in front of him is seen
    const near = (e.busy && e.ai.mode === 'idle') || sneak ? 0 : V.near;
    if (!tracking && d > near && Math.abs(angDiff(Math.atan2(dy, dx), e.faceAngle)) > (V.fov * Math.PI) / 360) return false;
    // D82: a hero crouched behind low cover is hidden by the low objects too (D85: or crouching)
    return this.world.clear(e.x, e.y, p.x, p.y, null, p.lowProfile ? BLOCK.SIGHT | BLOCK.LOW : BLOCK.SIGHT);
  }

  // ---------------- D85 stealth perception (MODES_DESIGN_D85.md §3.4) ----------------
  /**
   * The suspicion meter: fills while the hero is in the view cone and line of sight — faster close, in the light,
   * upright, moving, in the middle of the cone; falls after a grace when he is out of sight. Stages: notice (stop and
   * look) → investigate (walk to the spot) → full: spotted (combat).
   */
  _perceiveStealth(e, p, time) {
    const S = this.stealth, ai = e.ai, V = e.type.view;
    const dt = Number.isFinite(ai.thoughtAt) ? Math.min(0.5, time - ai.thoughtAt) : 0;
    ai.thoughtAt = time;
    let seen = false, rate = 0;
    if (p.alive && !p.ghost && this._onScreen(e)) { // (D161: off the screen he notices nothing; D180: the ghost cheat)
      const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy);
      const busy = e.busy && ai.mode === 'idle';
      const search = this.searching(time);
      const lum = this.lightAt ? this.lightAt(p.x, p.y) : 1;
      const lightK = clamp01((lum - S.light.dark) / (S.light.lit - S.light.dark));
      const reach = V.range * (0.5 + 0.5 * lightK) * (busy ? S.busy.range : 1) * (search ? S.search.rangeMult : 1);
      const half = ((V.fov * Math.PI) / 360) * (busy ? S.busy.fov : 1);
      const a = Math.abs(angDiff(Math.atan2(dy, dx), e.faceAngle));
      const sp = Math.hypot(p.vx, p.vy);
      const mask = p.lowProfile ? BLOCK.SIGHT | BLOCK.LOW : BLOCK.SIGHT;
      if (d <= reach && a <= half && this.world.clear(e.x, e.y, p.x, p.y, null, mask)) {
        seen = true;
        const distK = 1 - 0.75 * clamp01((d - V.near) / Math.max(1, reach - V.near));
        const periph = a > S.peripheral.from * half ? S.peripheral.mult : 1;
        const stanceK = p.lowProfile ? S.stance.crouch : S.stance.stand;
        const motionK = sp < S.motion.stillBelow ? S.motion.still : sp > S.motion.runAbove ? S.motion.run : S.motion.walk;
        const part = p.cover ? this.bodySeen(e, p, mask) : 1; // D126: in cover — by the part of him seen
        rate = S.rate * distK * (0.3 + 0.7 * lightK) * stanceK * motionK * periph * part * (0.6 / e.type.reaction)
          * (ai.investigate ? S.investigate.fillMult : 1) * (search ? S.search.fillMult : 1);
      }
      // felt at any angle: an upright, moving hero very close
      if (!p.lowProfile && sp > S.motion.stillBelow && d <= S.feel.dist && this.world.clear(e.x, e.y, p.x, p.y)) { seen = true; rate += S.feel.rate; }
    }
    if (seen) {
      ai.suspicion = Math.min(1, ai.suspicion + rate * dt);
      ai.seenAt = time;
      ai.lastSeenX = p.x; ai.lastSeenY = p.y; ai.lastSeenAt = time;
    } else if (time - ai.seenAt > S.decayAfter) ai.suspicion = Math.max(0, ai.suspicion - S.decay * dt);
    if (ai.suspicion >= 1) {
      ai.investigate = false;
      ai.mode = 'combat';
      ai.aware = true;
      ai.strafeUntil = 0;
      ai.reactAt = time + e.type.reaction * 0.6;
      ai.sees = seen;
      this.events.emit('spotted', e);
      return;
    }
    if (seen && ai.suspicion >= S.investigateAt && ai.mode !== 'alert') this.investigate(e, p.x, p.y, time, ai.suspicion);
    ai.sees = false; // nobody shoots before the meter is full
  }

  /**
   * D87 stealth: does this guard see the point (x, y) now — in his cone, within his range at the light there (× mult),
   * in line of sight? (A witness of a takedown / a kill.)
   */
  seesPoint(e, x, y, time, mult = 1) {
    if (!e.alive || e.ai.mode === 'grabbed') return false;
    const S = this.stealth, V = e.type.view, ai = e.ai;
    const busy = e.busy && ai.mode === 'idle';
    const lum = this.lightAt ? this.lightAt(x, y) : 1;
    const lightK = S ? clamp01((lum - S.light.dark) / (S.light.lit - S.light.dark)) : 1;
    const reach = V.range * (0.5 + 0.5 * lightK) * mult * (busy && S ? S.busy.range : 1) * (S && this.searching(time) ? S.search.rangeMult : 1);
    const dx = x - e.x, dy = y - e.y;
    if (dx * dx + dy * dy > reach * reach) return false;
    const half = ((V.fov * Math.PI) / 360) * (busy && S ? S.busy.fov : 1);
    if (ai.mode !== 'combat' && Math.abs(angDiff(Math.atan2(dy, dx), e.faceAngle)) > half) return false;
    return this.world.clear(e.x, e.y, x, y, null, BLOCK.SIGHT);
  }

  /** D85: walk to a suspicious spot (a glimpse, a noise, a body) and search there; never interrupts a fight. */
  investigate(e, x, y, time, s = 0) {
    const ai = e.ai;
    if (!e.alive || ai.mode === 'combat' || ai.mode === 'grabbed') return;
    ai.suspicion = Math.max(ai.suspicion, s);
    ai.seenAt = Math.max(ai.seenAt, time);
    if (ai.mode !== 'alert') this.events.emit('suspicion', e, 'investigate');
    ai.mode = 'alert';
    ai.investigate = true;
    ai.lastSeenX = x; ai.lastSeenY = y;
    ai.routeGoalX = NaN;
  }

  /** D85: a noise in stealth (running steps, a silenced / loud shot, a takedown) — heard within r, half through walls. */
  hearStealth(enemies, x, y, r, kind, time) {
    if (this.ghost) return; // D180: the test cheat
    const S = this.stealth;
    for (const e of enemies) {
      if (!e.alive || e.ai.mode === 'combat' || e.ai.mode === 'grabbed') continue;
      const d = Math.hypot(e.x - x, e.y - y);
      if (d > r || (d > r * 0.5 && !this.world.clear(e.x, e.y, x, y))) continue;
      this.investigate(e, x, y, time, kind === 'loud' ? S.hearing.loud : S.hearing.quiet);
    }
    if (kind === 'loud') this.searchUntil = Math.max(this.searchUntil, time + S.search.duration);
  }

  /**
   * D85: a dead body in sight raises the search (each body is found once). D199 (user: as in the stealth games, every
   * level): he runs to it, stands over it, searches round it (STEALTH.bodyFind) — `_behave` 'body' / 'search'.
   */
  _lookForBodies(e, enemies, time) {
    const S = this.stealth, B = STEALTH.bodyFind, ai = e.ai, V = e.type.view;
    if (time < (ai.bodyCheckAt || 0) || e.type.unarmed || e.type.sniper) return;
    ai.bodyCheckAt = time + B.every;
    const half = (V.fov * Math.PI) / 360;
    for (const b of enemies) {
      if (b === e || b.alive || b.found || b.removedAt >= 0 || b.civilian || b.drive || b.captured) continue;
      const dark = this.lightAt && this.lightAt(b.x, b.y) < STEALTH.light.dark;
      const reach = V.range * B.rangeMult * (dark ? B.darkMult : 1);
      const dx = b.x - e.x, dy = b.y - e.y;
      if (dx * dx + dy * dy > reach * reach) continue;
      if (Math.abs(angDiff(Math.atan2(dy, dx), e.faceAngle)) > half || !this.world.clear(e.x, e.y, b.x, b.y)) continue;
      b.found = true;
      let second = false;
      if (S) { // the stealth mode's rules: the global search; a second body while it is on — the alarm (D87)
        second = this.searching(time);
        this.searchUntil = Math.max(this.searchUntil, time + S.search.duration);
      }
      this._toBody(e, b, time);
      this.events.emit('bodyFound', e, b, second);
      return;
    }
  }

  /** D199: off to a body just seen — at a run. */
  _toBody(e, b, time) {
    const ai = e.ai;
    ai.mode = 'body'; ai.body = b; ai.bodyPhase = 'run'; ai.bodyUntil = Infinity;
    ai.investigate = true;
    ai.lastSeenX = b.x; ai.lastSeenY = b.y;
    ai.seenAt = Math.max(ai.seenAt || 0, time);
    ai.routeGoalX = NaN;
  }

  /** D199: the search round a body over — it is taken away (faded), unless it carries what the hero still needs. */
  _takeAway(b, time) {
    if (!b || b.alive || b.carries || b.noFade || b.removedAt >= 0) return;
    b.removedAt = time;
    this.events.emit('bodyTaken', b);
  }

  /**
   * D126: how much of a hero in cover this enemy sees (0…1): his middle and four points round him (his shoulders as
   * seen from the enemy, the side towards / away from the cover) — each a line of sight. Out of cover: 1.
   */
  bodySeen(e, p, mask = BLOCK.SIGHT) {
    if (!p.cover) return 1;
    const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1, r = (p.radius || 15) * 0.9;
    const sx = (-dy / d) * r, sy = (dx / d) * r, nx = (p.cover.nx || 0) * r, ny = (p.cover.ny || 0) * r;
    let n = 0;
    for (const [ox, oy] of [[0, 0], [sx, sy], [-sx, -sy], [nx, ny], [-nx, -ny]]) if (this.world.clear(e.x, e.y, p.x + ox, p.y + oy, null, mask)) n += 1;
    return n / 5;
  }

  _perceive(e, p, enemies, time) {
    const ai = e.ai;
    if (ai.mode === 'flee' || ai.mode === 'cast') { ai.sees = false; return; } // D148: running, he looks only where he runs
    let sees = this._sees(e, p);
    // D161 (user, the audit: spotted by a guard the player could not see): off the screen nothing new is noticed
    if (sees && ai.mode !== 'combat' && ai.mode !== 'assault' && !this._onScreen(e)) sees = false;
    // D148: an attacker keeps heading for his spot — he only notes the hero to shoot at him on the way
    if (ai.mode === 'assault') {
      if (sees && !ai.sees) ai.reactAt = Math.max(ai.reactAt, time + e.type.reaction);
      if (sees) { ai.lastSeenX = p.x; ai.lastSeenY = p.y; ai.lastSeenAt = time; ai.aware = true; }
      ai.sees = sees;
      return;
    }
    if (sees && e.type.unarmed) { this.flee(e, time); ai.sees = false; return; } // D148: the dispatcher runs
    // D161 (the audit): the meter — he spots the hero over a moment of sight, not at once (D126: in cover by the part
    // of him seen)
    const gdt = Number.isFinite(ai.glimpseAt) ? Math.min(0.5, time - ai.glimpseAt) : 0;
    ai.glimpseAt = time;
    if (ai.mode !== 'combat') {
      const s0 = ai.suspicion || 0;
      if (sees) {
        ai.suspicion = Math.min(1, s0 + gdt * this._spotRate(e, p));
        ai.seenAt = time; ai.lastSeenX = p.x; ai.lastSeenY = p.y;
        if (ai.suspicion < 1) sees = false;
      } else if (s0 > 0 && !(time - (ai.seenAt ?? -Infinity) <= SPOT.decayAfter)) {
        // lost him after a good look: he goes to see what it was
        if (s0 >= SPOT.investigateAt && (ai.mode === 'idle' || ai.mode === 'patrol' || ai.mode === 'return')) this.investigate(e, ai.lastSeenX, ai.lastSeenY, time, s0);
        ai.suspicion = Math.max(0, s0 - SPOT.decay * gdt);
      }
    }
    if (sees) {
      if (ai.mode !== 'combat') {
        ai.suspicion = 1;
        ai.reactAt = Math.max(ai.reactAt > time ? ai.reactAt : 0, time + e.type.reaction * (ai.aware ? 0.6 : 1));
        if (!ai.aware) this.events.emit('spotted', e);
        ai.mode = 'combat';
        ai.aware = true;
        ai.strafeUntil = 0;
        this._share(e, enemies, time, p.x, p.y);
      }
      ai.lastSeenX = p.x; ai.lastSeenY = p.y; ai.lastSeenAt = time;
    }
    ai.sees = sees;
  }

  /**
   * D161: how fast a story level's guard spots the hero in sight (the meter's /s): `fillNear`…`fillFar` s by the distance
   * within his range (sneaking: the shorter one), slower at the side of his sector and by the part of him seen in cover,
   * faster once the guard knows of him.
   */
  _spotRate(e, p) {
    const V = e.type.view, ai = e.ai, dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy);
    const R = V.range * (p.stance === 'crouch' ? SNEAK.rangeMult : 1) * this._sightMult(p);
    const k = clamp01((d - V.near) / Math.max(1, R - V.near));
    const half = (V.fov * Math.PI) / 360, a = Math.abs(angDiff(Math.atan2(dy, dx), e.faceAngle));
    const periph = d > V.near && a > SPOT.periphFrom * half ? SPOT.periphMult : 1;
    let part = p.cover ? this.bodySeen(e, p, p.lowProfile ? BLOCK.SIGHT | BLOCK.LOW : BLOCK.SIGHT) : 1;
    if (part >= T.coverSpot.full) part = 1;
    const aware = ai.aware || ai.investigate || ai.mode === 'alert' || ai.mode === 'search';
    const dk = this.disguise ? this.disguise(e, p) : 1; // (D197: in the uniform — the guards let him be; MissionTasks)
    return (dk * part * periph * (aware ? SPOT.awareMult : 1)) / (SPOT.fillNear + (SPOT.fillFar - SPOT.fillNear) * k);
  }

  /** An enemy who spotted the hero alerts the others near him (in sight of him or in the same room). */
  _share(src, enemies, time, x, y) {
    const zone = this.level.zoneAt(src.x, src.y);
    for (const o of enemies) {
      if (o === src || !o.alive || o.ai.mode === 'combat') continue;
      const d = Math.hypot(o.x - src.x, o.y - src.y);
      if (d > T.alertShare) continue;
      if (this.level.zoneAt(o.x, o.y) !== zone && !this.world.clear(src.x, src.y, o.x, o.y)) continue;
      this.alert(o, x, y, time);
    }
  }

  /** Something suspicious at (x, y): go and look (never interrupts a fight). */
  alert(e, x, y, time) {
    const ai = e.ai;
    if (!e.alive || ai.mode === 'combat' || ai.mode === 'flee' || ai.mode === 'cast' || ai.mode === 'assault' || ai.mode === 'grabbed') return;
    if (e.type.unarmed && e.fleeTo) { this.flee(e, time); return; } // D148
    ai.mode = 'alert';
    ai.aware = true;
    ai.lastSeenX = x; ai.lastSeenY = y;
    ai.reactAt = time + e.type.reaction * 0.6;
    ai.routeGoalX = NaN; // new route
  }

  /**
   * D148: an unarmed man alarmed runs for his way out (`fleeTo`); with none he stays put. D150 (user: he got away too
   * fast): first he freezes a moment (TASKS.capture.startle), then runs — slower than the hero; at his way out he casts
   * off for TASKS.capture.cast s (mode 'cast': still to be caught from behind), only then he is gone.
   */
  flee(e, time) {
    const ai = e.ai;
    if (!e.alive || !e.fleeTo || e.captured || ai.mode === 'flee' || ai.mode === 'cast' || ai.mode === 'grabbed') return;
    ai.mode = 'flee'; ai.aware = true; ai.goalX = e.fleeTo[0]; ai.goalY = e.fleeTo[1]; ai.routeGoalX = NaN;
    ai.fleeAt = time + TASKS.capture.startle;
    ai.progressAt = time; ai.progressX = e.x; ai.progressY = e.y;
    this.events.emit('flees', e);
  }

  /** D148: an attacker heads for (gx, gy) — shooting at the hero on the way, never turning to hunt him. */
  assault(e, gx, gy, time) {
    const ai = e.ai;
    if (!e.alive) return;
    ai.mode = 'assault'; ai.aware = true; ai.goalX = gx; ai.goalY = gy; ai.routeGoalX = NaN;
    ai.reactAt = time + e.type.reaction;
    ai.progressAt = time; ai.progressX = e.x; ai.progressY = e.y;
  }

  /**
   * D148: the sniper — he stands; woken (`active`), the hero in sight within his range: his laser holds on him and
   * `ai.aim` fills over `aim` s (lost sight: it falls back); full — the shot (not bound to the screen: the laser is the
   * warning), then a pause of `after` s.
   */
  _sniper(e, p, dt, time) {
    const S = e.type.sniper, ai = e.ai, g = e.gun;
    e.vx = 0; e.vy = 0;
    const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy);
    const sees = e.active && p.alive && d <= e.type.view.range
      && this.world.clear(e.x, e.y, p.x, p.y, e.elev > 0 ? this._over.set(e.x, e.y, e.elev + AIM_HEIGHT, p.x, p.y, AIM_HEIGHT, COVER_NEAR.reach) : null, p.lowProfile ? BLOCK.SIGHT | BLOCK.LOW : BLOCK.SIGHT); // (D168: from up high — over the low props; D173: not over the cover he hugs)
    ai.sees = sees;
    if (sees) {
      if (!ai.aware) this.events.emit('spotted', e);
      ai.mode = 'combat'; ai.aware = true; ai.lastSeenX = p.x; ai.lastSeenY = p.y; ai.lastSeenAt = time;
      const da = angDiff(Math.atan2(dy, dx), e.faceAngle), mt = 3 * dt;
      e.faceAngle += Math.abs(da) <= mt ? da : Math.sign(da) * mt;
    }
    if (time < g.nextShotAt || g.reloading) { ai.aim = 0; return; }
    ai.aim = sees ? Math.min(1, ai.aim + dt / S.aim) : Math.max(0, ai.aim - dt * S.lose);
    if (ai.aim < 1) return;
    ai.aim = 0;
    g.nextShotAt = time + S.after;
    const s = g.stats, a = Math.atan2(dy, dx) + (this.rng.next() - 0.5) * (s.spreadAngle * Math.PI) / 180 * (p.dodging ? 6 : 1);
    const b = this.pool.spawn();
    if (!b) return;
    b.x = b.prevX = e.x + Math.cos(a) * 20; b.y = b.prevY = e.y + Math.sin(a) * 20;
    b.vx = Math.cos(a) * s.projectileSpeed; b.vy = Math.sin(a) * s.projectileSpeed;
    b.angle = a; b.maxDistance = s.range * 1.1; b.hitsLeft = 1; b.weaponId = s.id; b.stats = s; b.hostile = true; b.spawnedAt = time;
    if (e.elev > 0) { b.overX0 = e.x; b.overY0 = e.y; b.overH0 = e.elev + AIM_HEIGHT; b.overX1 = p.x; b.overY1 = p.y; b.overH1 = AIM_HEIGHT; } // D168: down from his walkway
    g.ammo -= 1; g.lastShotAt = time;
    if (g.ammo <= 0) this._reload(e, time);
    this.events.emit('enemyShot', b.x, b.y, a, s.id, e);
  }

  /**
   * D173: a civilian (Mirek) — never sees nor fights: at his work (his patrol, busy at its stops); trouble within
   * `civilian.near` (a guard fighting, a shot heard: `ai.heardAt`, the alarm: `this.alarmOn()`) — he runs to his hiding
   * place and waits there until it has been quiet `calm` s, then goes back to his work; once the fact `after.fact` is
   * true he keeps to his post there (`after.post`: [x, y, face]).
   */
  _civilian(e, enemies, p, dt, time) {
    const C = e.civilian, ai = e.ai, near = C.near || 650;
    let trouble = (this.alarmOn && this.alarmOn()) || time - (ai.heardAt ?? -Infinity) < 1.5;
    for (let i = 0; i < enemies.length && !trouble; i++) {
      const o = enemies[i];
      if (o !== e && o.alive && (o.ai.mode === 'combat' || o.ai.mode === 'assault') && Math.hypot(o.x - e.x, o.y - e.y) < near) trouble = true;
    }
    if (trouble) ai.calmAt = time + (C.calm || 12);
    const after = C.after && this.has && this.has[C.after.fact] === true ? C.after.post : null;
    let goal = null, face = NaN;
    if (time < (ai.calmAt ?? -Infinity)) { goal = C.hide; face = C.hideFace; ai.mode = 'hide'; }
    else if (after) { goal = after; face = after[2]; ai.mode = 'post'; }
    else if (ai.mode !== 'patrol' && ai.mode !== 'return') { ai.mode = ai.patrol ? 'return' : 'idle'; ai.routeGoalX = NaN; } // (no alert / search of his own)
    if (goal) {
      const S = e.type.speed;
      let mx = 0, my = 0, speed = 0, f = Number.isFinite(face) ? face : e.faceAngle;
      if (this._next(e, goal[0], goal[1], NEXT)) {
        const dx = NEXT.x - e.x, dy = NEXT.y - e.y, d = Math.hypot(dx, dy) || 1;
        mx = dx / d; my = dy / d; speed = ai.mode === 'hide' ? S.combat : S.patrol; f = Math.atan2(dy, dx);
      }
      const x0 = e.x, y0 = e.y;
      if (speed > 0) this.world.move(e, mx * speed * dt, my * speed * dt, ((e.spawnIdx ?? e.id) & 1) ? 1 : -1, null, BLOCK.MOVE);
      e.vx = dt > 0 ? (e.x - x0) / dt : 0; e.vy = dt > 0 ? (e.y - y0) / dt : 0;
      const da = angDiff(f, e.faceAngle), mt = 6 * dt;
      e.faceAngle += Math.abs(da) <= mt ? da : Math.sign(da) * mt;
      return;
    }
    if (ai.mode === 'idle') { e.vx = 0; e.vy = 0; return; }
    this._behave(e, p, dt, time); // (his work: the patrol; back to it by 'return')
  }

  /**
   * D198 (the Alps, level 10 — [СОПРОВОЖДЕНИЕ]): a man freed keeps after the hero (`follow.when` — the fact that frees
   * him; before it he stands at his post): through the rooms (no navmesh) when further than TASKS.escort.keep, at a run
   * when far; close by he stands and looks where the hero looks. Never sees nor fights.
   */
  _follow(e, p, dt, time) {
    const C = TASKS.escort, ai = e.ai, S = e.type.speed;
    e.vx = 0; e.vy = 0;
    if (!(this.has && this.has[e.follow.when] === true) || !p.alive) return;
    ai.mode = 'follow';
    const d = Math.hypot(p.x - e.x, p.y - e.y);
    let mx = 0, my = 0, face = Math.atan2(p.y - e.y, p.x - e.x), speed = 0;
    if (d > C.keep && this._next(e, p.x, p.y, NEXT)) {
      const dx = NEXT.x - e.x, dy = NEXT.y - e.y, n = Math.hypot(dx, dy) || 1;
      mx = dx / n; my = dy / n; face = Math.atan2(dy, dx);
      speed = d > C.run ? C.runSpeed : C.walkSpeed;
    } else if (d <= C.keep) face = Number.isFinite(p.aimAngle) ? p.aimAngle : face;
    const x0 = e.x, y0 = e.y, g = this.groundMult ? this.groundMult(e.x, e.y) : 1;
    if (speed > 0) this.world.move(e, mx * speed * g * dt, my * speed * g * dt, ((e.spawnIdx ?? e.id) & 1) ? 1 : -1, null, BLOCK.MOVE);
    e.vx = dt > 0 ? (e.x - x0) / dt : 0; e.vy = dt > 0 ? (e.y - y0) / dt : 0;
    const da = angDiff(face, e.faceAngle), mt = 6 * dt;
    e.faceAngle += Math.abs(da) <= mt ? da : Math.sign(da) * mt;
    void S; void time;
  }

  /**
   * D176 (Istanbul, level 6 — [СЛЕЖКА]): the courier walks his way (`tail.route`: [x, y, wait, look] — at a stop he
   * stands `wait` s looking `look`) once his objective starts (`tailGo`), through the rooms (no navmesh); now and then
   * he stops and looks back over his shoulder (TASKS.tail.glance, seeded); at its end he stands (`tailDone`).
   */
  _tailWalk(e, dt, time) {
    const R = e.tail.route, ai = e.ai, C = TASKS.tail;
    if (!e.tailGo || ai.tailDone || !R || !R.length) { e.vx = 0; e.vy = 0; return; }
    if (ai.tailIdx === undefined) { ai.tailIdx = 0; ai.tailWait = -Infinity; ai.atStop = false; ai.glanceUntil = -Infinity; ai.glanceAt = time + this._rand(C.glance[0], C.glance[1]); }
    const pt = R[ai.tailIdx];
    let face = NaN, mx = 0, my = 0;
    if (ai.atStop) {
      if (time < ai.tailWait) face = Number.isFinite(pt[3]) ? pt[3] : e.faceAngle;
      else { ai.atStop = false; ai.tailIdx++; ai.routeGoalX = NaN; ai.glanceAt = time + this._rand(C.glance[0], C.glance[1]); if (ai.tailIdx >= R.length) { ai.tailDone = true; e.vx = 0; e.vy = 0; return; } } // (QA D176: no glance right after a stop's look)
    } else if (time < ai.glanceUntil) face = ai.glanceFace;
    else if (Math.hypot(pt[0] - e.x, pt[1] - e.y) <= T.arriveDist + 8 || !this._next(e, pt[0], pt[1], NEXT)) { ai.atStop = true; ai.tailWait = time + (pt[2] || 0); } // (at it — or no way left: the way's last bit is in reach)
    else {
      const dx = NEXT.x - e.x, dy = NEXT.y - e.y, d = Math.hypot(dx, dy) || 1;
      mx = dx / d; my = dy / d; face = Math.atan2(dy, dx);
      if (time >= ai.glanceAt) { ai.glanceFace = face + Math.PI; ai.glanceUntil = time + C.glanceFor; ai.glanceAt = time + C.glanceFor + this._rand(C.glance[0], C.glance[1]); mx = 0; my = 0; }
    }
    const x0 = e.x, y0 = e.y, g = this.groundMult ? this.groundMult(e.x, e.y) : 1;
    if (mx || my) this.world.move(e, mx * C.speed * g * dt, my * C.speed * g * dt, ((e.spawnIdx ?? e.id) & 1) ? 1 : -1, null, BLOCK.MOVE);
    e.vx = dt > 0 ? (e.x - x0) / dt : 0; e.vy = dt > 0 ? (e.y - y0) / dt : 0;
    if (Number.isFinite(face)) { const da = angDiff(face, e.faceAngle), mt = 5 * dt; e.faceAngle += Math.abs(da) <= mt ? da : Math.sign(da) * mt; }
  }

  /**
   * D177 (Istanbul, level 8 — the chase): a man in a vehicle (systems/Chase.js) keeps his station by the car — `gap`
   * along the road from it, `side` across — closing in faster than it goes; he always has the car in his eyes within
   * TASKS.chase.sight (no wall between) and fires (the usual rules: on the screen, his reaction); an SUV swerves into the
   * car now and then (its station on the car's own line) — near enough, a ram. No collisions on the road (the traffic
   * is passed by its lanes). `driveHeading` — the vehicle's way (the renderer turns it so).
   */
  _drive(e, p, dt, time) {
    const ch = this.chase, D = e.drive, ai = e.ai, C = TASKS.chase;
    if (!ch) { e.vx = 0; e.vy = 0; return; }
    // (QA D190: not on the pier's last stretch — a ramming SUV pulled up across the ramp's approach)
    if (D.ram && time >= D.nextRam && !(ch.def && ch.def.jump && ch.s > ch.def.jump[0] - 900)) { D.ramUntil = time + 1.6; D.nextRam = time + this._rand(5, 8.5); }
    const ramming = D.ram && time < (D.ramUntil || 0);
    // D186: his station beside the car (not off the road's middle — the car is driven across it now): `side` of it by
    // a body and a half; no room that side — the other
    const gap = ramming ? 10 : ch.wayGap ? ch.wayGap(e, D.gap) : D.gap; // (D186: not through the car on its way)
    // D186: along the road to it — a bit of the road ahead of him at a time (straight at a far station its chord cut the
    // hairpins' insides)
    const ra = ch._roadOf ? ch._roadOf(e).ra : gap; // (its place along the road from the car)
    const step = Math.max(ra - 80, Math.min(gap, ra + 80));
    // D189: the road's end for them — before the pier's ramp (the car jumps: they pull up there)
    const sEnd = D.endS ?? (ch.def && ch.def.jump ? ch.def.jump[0] - 90 : ch.length), held = ch.s + step > sEnd;
    const q = ch.at(Math.min(sEnd, ch.s + step), DRIVE_PT), room = (ch.half || 180) - 34, by = e.vehicle === 'bike' ? 70 : 96;
    let lane = D.lane ?? ch.offset + D.side * by; // (D186: its own station — systems/Chase.js _stations)
    if (D.lane === undefined && Math.abs(lane) > room) lane = ch.offset - D.side * by;
    const tx = q.x + q.nx * (ramming ? ch.offset : lane), ty = q.y + q.ny * (ramming ? ch.offset : lane);
    const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy);
    D.off = gap !== D.gap || step !== gap ? 1e3 : d; // (D186: still on its way to its station — Chase._apart lets it pass by)
    // D186: its station goes on with the car — its speed carried, the gap closed on top (by the gap alone it trailed its
    // station by the car's speed / 3.2 — 80–110 units, always behind)
    // (across — the gap alone: the car swerving into him meets him there, the ram)
    // D189: the car's own speed along the road (it is driven any way now — sideways in a slide, backwards)
    const us = held ? 0 : ch.us ?? ch.speed;
    let vx = Math.cos(q.a) * us + dx * 3.2, vy = Math.sin(q.a) * us + dy * 3.2;
    const vmax = Math.abs(us) + (C.catchUp[e.vehicle] || 180), v = Math.hypot(vx, vy);
    if (v > vmax) { vx *= vmax / v; vy *= vmax / v; }
    // D189: touching the car (systems/Chase.js _knocks) — its own going into it dropped (it gives way; the ram's swerve
    // is its own hit)
    if (!ramming && time - (D.touchAt ?? -9) < 0.12) {
      const rel = (vx - (ch.vx || 0)) * D.touchX + (vy - (ch.vy || 0)) * D.touchY;
      if (rel > 0) { vx -= rel * D.touchX; vy -= rel * D.touchY; }
    }
    const x0 = e.x, y0 = e.y;
    e.x += vx * dt; e.y += vy * dt;
    // D186: knocked by the car (systems/Chase.js — rammed): thrown off his line, it dies away
    if (D.kvx || D.kvy) {
      e.x += D.kvx * dt; e.y += D.kvy * dt;
      const k = Math.exp(-3.5 * dt); D.kvx *= k; D.kvy *= k;
      if (Math.abs(D.kvx) + Math.abs(D.kvy) < 4) { D.kvx = 0; D.kvy = 0; }
      D.knockAt = time;
    }
    e.vx = dt > 0 ? (e.x - x0) / dt : 0; e.vy = dt > 0 ? (e.y - y0) / dt : 0;
    const mv = Math.hypot(e.vx, e.vy);
    e.driveHeading = mv > 30 ? lerpAngle(e.driveHeading ?? q.a, Math.atan2(e.vy, e.vx), Math.min(1, dt * 6)) : (e.driveHeading ?? q.a);
    // the gunner: the car in his eyes, turned to it
    const px = p.x - e.x, py = p.y - e.y, pd = Math.hypot(px, py);
    ai.mode = 'combat'; ai.aware = true;
    ai.sees = p.alive && pd <= C.sight && this.world.clear(e.x, e.y, p.x, p.y, null, BLOCK.SIGHT);
    if (ai.sees) { ai.lastSeenX = p.x; ai.lastSeenY = p.y; ai.lastSeenAt = time; }
    const da = angDiff(Math.atan2(py, px), e.faceAngle), mt = 7 * dt;
    e.faceAngle += Math.abs(da) <= mt ? da : Math.sign(da) * mt;
    // (D189: the car's own middle — the hero sits in its right window now: an SUV on its left never reached him)
    if (ramming && Math.hypot((ch.x ?? p.x) - e.x, (ch.y ?? p.y) - e.y) < C.ramReach && ch.ram(e, time)) D.ramUntil = 0; // (a hit: back to his station)
  }

  /** D165: the blizzard's sight factor for a target there (1 under a roof / no blizzard). */
  _sightMult(p) { const W = this.weather; return W && W.open(p.x, p.y) ? W.sight : 1; }

  /** A shot / blast heard at (x, y) with this loudness (units). */
  hear(enemies, x, y, noise, time) {
    if (this.ghost) return; // D180: the test cheat
    if (this.weather && this.weather.open(x, y)) noise *= this.weather.noise; // D165: the blizzard covers it
    for (const e of enemies) {
      if (!e.alive || e.ai.mode === 'combat') continue;
      const d = Math.hypot(e.x - x, e.y - y);
      if (d > noise) continue;
      if (e.civilian || e.tail) { e.ai.heardAt = time; continue; } // D173: a civilian only takes fright (D176: the courier bolts)
      if (d > noise * 0.5 && !this.world.clear(e.x, e.y, x, y)) continue; // half as far through walls
      this.alert(e, x, y, time);
    }
  }

  /** Shot by the hero: turn to him right away. */
  onHit(e, p, time) {
    if (!e.alive) return;
    if (this.stealth && e.ai.mode !== 'combat') {
      // D87: wounded and alive — he knows he is under attack: straight to combat (the director raises the alarm)
      const ai = e.ai;
      ai.mode = 'combat'; ai.aware = true; ai.suspicion = 1; ai.investigate = false; ai.strafeUntil = 0;
      ai.lastSeenX = p.x; ai.lastSeenY = p.y; ai.lastSeenAt = time;
      ai.reactAt = time + 0.35;
      this.searchUntil = Math.max(this.searchUntil, time + this.stealth.search.duration);
      this.events.emit('spotted', e);
      return;
    }
    if (e.ai.mode !== 'combat') {
      this.alert(e, p.x, p.y, time);
      e.ai.reactAt = time + 0.35;
    }
  }

  // ---------------- behaviour ----------------
  _behave(e, p, dt, time) {
    const ai = e.ai, S = e.type.speed;
    let mx = 0, my = 0, speed = 0, face = e.faceAngle, turn = 4;
    // D85 stealth: noticing something (the meter rising) — he stops and turns towards it
    // D161: in a story level too (its own meter)
    const noticing = (ai.mode === 'idle' || ai.mode === 'patrol' || ai.mode === 'return')
      && ai.suspicion >= (this.stealth ? this.stealth.noticeAt : SPOT.noticeAt) && time - ai.seenAt < 1;
    if (noticing) {
      face = Math.atan2(ai.lastSeenY - e.y, ai.lastSeenX - e.x);
      turn = 2;
      ai.progressAt = time; ai.progressX = e.x; ai.progressY = e.y;
    } else switch (ai.mode) {
      case 'idle': {
        face = ai.post.angle + (e.scan ? e.scan.amp * Math.sin((time / e.scan.period) * Math.PI * 2 + e.scan.phase) : 0); // (D199: a post that looks round)
        if (Math.hypot(e.x - ai.post.x, e.y - ai.post.y) > 24) ai.mode = 'return';
        break;
      }
      case 'patrol': {
        const pt = ai.patrol[ai.patrolIdx];
        if (time < ai.waitUntil) {
          // D85: waiting at the point just reached — looking where the data says (or on to the next point)
          face = Number.isFinite(ai.lookAt) ? ai.lookAt : Math.atan2(pt.y - e.y, pt.x - e.x);
          turn = 2;
          break;
        }
        const dx = pt.x - e.x, dy = pt.y - e.y, d = Math.hypot(dx, dy);
        if (d < T.arriveDist) {
          ai.lookAt = Number.isFinite(pt.look) ? pt.look : NaN;
          ai.patrolIdx = (ai.patrolIdx + 1) % ai.patrol.length;
          ai.waitUntil = time + (Number.isFinite(pt.wait) ? pt.wait : this._rand(1.0, 2.2));
          break;
        }
        mx = dx / d; my = dy / d; speed = S.patrol; face = Math.atan2(dy, dx);
        break;
      }
      case 'alert': {
        if (!this._next(e, ai.lastSeenX, ai.lastSeenY, NEXT)) {
          ai.mode = 'search'; ai.searchUntil = time + T.searchTime; ai.lookBase = e.faceAngle; ai.searchStart = time;
          break;
        }
        const dx = NEXT.x - e.x, dy = NEXT.y - e.y, d = Math.hypot(dx, dy) || 1;
        // D85: investigating (stealth) is a brisk walk, not a charge
        mx = dx / d; my = dy / d; speed = ai.investigate ? S.patrol * (this.stealth || STEALTH).investigate.speedMult : S.combat; face = Math.atan2(dy, dx); turn = 7;
        break;
      }
      case 'combat': {
        turn = 8;
        if (ai.sees) {
          const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
          face = Math.atan2(dy, dx);
          const k = e.type.keepRange;
          if (d > k + 90 || !this._onScreen(e)) { mx = dx / d; my = dy / d; speed = S.combat; } // D82: closes in until on the screen
          else if (d < k - 110) { mx = -dx / d; my = -dy / d; speed = S.combat * 0.75; }
          else {
            if (time >= ai.strafeUntil) {
              ai.strafeDir = this.rng.next() < 0.5 ? -1 : 1;
              ai.strafeUntil = time + this._rand(T.strafeEvery[0], T.strafeEvery[1]);
              ai.strafeStop = this.rng.next() < 0.35; // sometimes stands still and aims
            }
            if (!ai.strafeStop) { mx = (-dy / d) * ai.strafeDir; my = (dx / d) * ai.strafeDir; speed = S.combat * 0.55; }
          }
        } else if (time - ai.lastSeenAt < T.loseSightGrace) {
          face = Math.atan2(ai.lastSeenY - e.y, ai.lastSeenX - e.x);
        } else {
          ai.mode = 'alert';
          ai.routeGoalX = NaN;
        }
        break;
      }
      case 'flee': { // D148: for his way out at a run; D150: a frozen moment first; reached — he casts off
        if (time < ai.fleeAt) { face = Math.atan2(p.y - e.y, p.x - e.x); turn = 6; ai.progressAt = time; break; }
        if (!this._next(e, ai.goalX, ai.goalY, NEXT)) {
          if (Math.hypot(e.x - ai.goalX, e.y - ai.goalY) < 60) { ai.mode = 'cast'; ai.castUntil = time + TASKS.capture.cast; this.events.emit('casting', e); }
          else ai.routeGoalX = NaN; // (knocked off his way — a new one next step)
          break;
        }
        const dx = NEXT.x - e.x, dy = NEXT.y - e.y, d = Math.hypot(dx, dy) || 1;
        mx = dx / d; my = dy / d; speed = S.combat; face = Math.atan2(dy, dx); turn = 8; ai.runFace = face;
        break;
      }
      case 'cast': { // D150: at his boat, his back to the quay — untying, starting it; done — gone
        face = Number.isFinite(e.castFace) ? e.castFace : ai.runFace ?? face; turn = 5;
        if (time >= ai.castUntil && !e.escaped) { e.escaped = true; this.events.emit('escaped', e); }
        break;
      }
      case 'assault': { // D148: to his spot, the gun on the hero while he sees him
        turn = 7;
        const there = !this._next(e, ai.goalX, ai.goalY, NEXT);
        if (there && Math.hypot(e.x - ai.goalX, e.y - ai.goalY) > 60) ai.routeGoalX = NaN; // (off his way: a new one)
        if (!there) {
          const dx = NEXT.x - e.x, dy = NEXT.y - e.y, d = Math.hypot(dx, dy) || 1;
          mx = dx / d; my = dy / d; speed = S.combat * (ai.sees ? 0.8 : 1); face = Math.atan2(dy, dx);
        }
        if (ai.sees) face = Math.atan2(p.y - e.y, p.x - e.x);
        break;
      }
      case 'body': { // D199: to the body at a run, then a moment over it, then the search round it
        const b = ai.body, B = STEALTH.bodyFind;
        if (!b) { ai.mode = 'return'; ai.routeGoalX = NaN; ai.investigate = false; break; }
        const bx = b.x - e.x, by = b.y - e.y, bd = Math.hypot(bx, by);
        if (ai.bodyPhase === 'run') {
          if (bd <= B.stopAt || !this._next(e, b.x, b.y, NEXT)) {
            ai.bodyPhase = 'stand'; ai.bodyUntil = time + this._rand(B.stand[0], B.stand[1]);
            face = Math.atan2(by, bx); turn = 6;
            break;
          }
          const dx = NEXT.x - e.x, dy = NEXT.y - e.y, d = Math.hypot(dx, dy) || 1;
          mx = dx / d; my = dy / d; speed = S.combat; face = Math.atan2(dy, dx); turn = 8;
          break;
        }
        face = Math.atan2(by, bx); turn = 5; // standing over it
        ai.progressAt = time; ai.progressX = e.x; ai.progressY = e.y;
        if (time >= ai.bodyUntil) {
          ai.mode = 'search'; ai.searchStart = time; ai.lookBase = face;
          ai.searchUntil = time + this._rand(B.search[0], B.search[1]);
          ai.searchBody = b; ai.body = null;
        }
        break;
      }
      case 'search': {
        const k = time - (ai.searchStart || time);
        face = (ai.lookBase || 0) + Math.sin(k * 1.4) * 1.3;
        turn = 3;
        if (time >= ai.searchUntil) {
          if (ai.searchBody) { this._takeAway(ai.searchBody, time); ai.searchBody = null; } // (D199: quiet again — the body taken away)
          ai.mode = 'return'; ai.routeGoalX = NaN; ai.investigate = false;
        }
        break;
      }
      case 'return': {
        const home = ai.patrol ? ai.patrol[0] : ai.post;
        if (!this._next(e, home.x, home.y, NEXT)) {
          ai.mode = ai.patrol ? 'patrol' : 'idle';
          ai.patrolIdx = ai.patrol ? 1 % ai.patrol.length : 0;
          break;
        }
        const dx = NEXT.x - e.x, dy = NEXT.y - e.y, d = Math.hypot(dx, dy) || 1;
        mx = dx / d; my = dy / d; speed = S.patrol * 1.2; face = Math.atan2(dy, dx);
        break;
      }
      default: break;
    }
    // stuck: no progress for a while → a short side step (alternating sides)
    if (speed > 0) {
      if (time < ai.sideUntil) { mx = ai.sideX; my = ai.sideY; }
      else if (time - ai.progressAt > T.stuckTime) {
        const moved = Math.hypot(e.x - ai.progressX, e.y - ai.progressY);
        if (moved < 12) {
          const s = (e.id + Math.floor(time)) % 2 ? 1 : -1;
          ai.sideX = -my * s; ai.sideY = mx * s; ai.sideUntil = time + 0.5;
          mx = ai.sideX; my = ai.sideY;
          if (ai.mode === 'alert' || ai.mode === 'return' || ai.mode === 'flee' || ai.mode === 'assault') ai.routeIdx = Math.min(ai.routeIdx + 1, ai.route.length); // skip a waypoint it cannot reach
        }
        ai.progressAt = time; ai.progressX = e.x; ai.progressY = e.y;
      }
    } else { ai.progressAt = time; ai.progressX = e.x; ai.progressY = e.y; }

    const x0 = e.x, y0 = e.y;
    if (speed > 0 && this.groundMult) speed *= this.groundMult(e.x, e.y); // D165: deep snow
    if (speed > 0) this.world.move(e, mx * speed * dt, my * speed * dt, ((e.spawnIdx ?? e.id) & 1) ? 1 : -1, null, BLOCK.MOVE);
    e.vx = dt > 0 ? (e.x - x0) / dt : 0;
    e.vy = dt > 0 ? (e.y - y0) / dt : 0;
    const da = angDiff(face, e.faceAngle), maxTurn = turn * dt;
    e.faceAngle += Math.abs(da) <= maxTurn ? da : Math.sign(da) * maxTurn;
  }

  /** Next waypoint towards (gx, gy) through the rooms → NEXT; false when arrived (or there is no way). */
  _next(e, gx, gy, out) {
    const ai = e.ai;
    if (!(Math.hypot(gx - ai.routeGoalX, gy - ai.routeGoalY) < 40) || !ai.route.length) {
      ai.routeGoalX = gx; ai.routeGoalY = gy;
      ai.routeIdx = 0;
      if (!this.level.route(e.x, e.y, gx, gy, ai.route)) { ai.route.length = 0; return false; }
    }
    while (ai.routeIdx < ai.route.length) {
      const w = ai.route[ai.routeIdx];
      if (Math.hypot(w.x - e.x, w.y - e.y) > T.arriveDist + (ai.routeIdx === ai.route.length - 1 ? 6 : 0)) { out.x = w.x; out.y = w.y; this._detour(e, out); return true; }
      // D203: in front of a building's door with its far side next — through it (it swings open; out of its twin)
      const th = w.through;
      if (th && ai.route[ai.routeIdx + 1] === th.pair) {
        e.x = e.prevX = th.out[0]; e.y = e.prevY = th.out[1]; e.vx = 0; e.vy = 0; e.faceAngle = th.out[2];
        if (this.onDoor) this.onDoor(th.door, th.twin);
        ai.routeIdx += 2;
        continue;
      }
      ai.routeIdx++;
    }
    return false;
  }

  /**
   * D173 (user: the attackers stuck against a container on the pier): inside a room the way to the next waypoint is a
   * straight line — a thing standing on it (a container, a stack of crates) is gone round by its nearest corner (the one
   * that makes the way shortest and is reachable straight from here), then on. Local steering — no navmesh (rule 14);
   * checked a few times a second.
   */
  _detour(e, out) {
    const ai = e.ai, w = this.world;
    const key = out.x * 7919 + out.y;
    if (ai.detour && ai.detourFor === key) {
      if (Math.hypot(ai.detour.x - e.x, ai.detour.y - e.y) > T.arriveDist) { out.x = ai.detour.x; out.y = ai.detour.y; return; }
      ai.detour = null;
    }
    ai.detourTick = ((ai.detourTick | 0) + 1) % DETOUR.every;
    if (ai.detourTick && !ai.detour) return;
    const r = e.radius + 2;
    if (w.segmentHit(e.x, e.y, out.x, out.y, r, isPropBox, BLOCK.MOVE) === Infinity) { ai.detour = null; return; }
    const s = w.hitShape;
    if (!s || !s.box) return;
    const m = e.radius + DETOUR.margin;
    let best = null, bd = Infinity;
    for (const [cx, cy] of [[s.minX - m, s.minY - m], [s.maxX + m, s.minY - m], [s.maxX + m, s.maxY + m], [s.minX - m, s.maxY + m]]) {
      if (Math.hypot(cx - e.x, cy - e.y) < T.arriveDist) continue;
      if (w.segmentHit(e.x, e.y, cx, cy, e.radius, null, BLOCK.MOVE) !== Infinity) continue; // (not reachable straight from here)
      const d = Math.hypot(cx - e.x, cy - e.y) + Math.hypot(out.x - cx, out.y - cy);
      if (d < bd) { bd = d; best = [cx, cy]; }
    }
    if (!best) return;
    ai.detour = { x: best[0], y: best[1] }; ai.detourFor = key;
    out.x = best[0]; out.y = best[1];
  }

  // ---------------- shooting ----------------
  _shoot(e, p, time) {
    const ai = e.ai, g = e.gun, s = g.stats;
    if (e.harmless || (ai.mode !== 'combat' && ai.mode !== 'assault') || !ai.sees || !p.alive || time < ai.reactAt || g.reloading) return; // D88 (D148: an attacker on his way too)
    if (!this._onScreen(e)) return; // D82: never from off the screen
    const to = Math.atan2(p.y - e.y, p.x - e.x);
    if (Math.abs(angDiff(to, e.faceAngle)) > 0.3 || time < g.nextShotAt) return;
    if (g.ammo <= 0) { this._reload(e, time); return; }
    const mz = muzzleOf(s.gun);
    const c = Math.cos(e.faceAngle), sn = Math.sin(e.faceAngle);
    const mx = e.x + c * mz.f - sn * mz.s, my = e.y + sn * mz.f + c * mz.s;
    if (this.world.segmentHit(e.x, e.y, mx, my, 0) !== Infinity) { g.nextShotAt = time + 0.3; return; } // D82: barrel past a wall: no shot
    // D117: glass (seen through, stops rounds) between him and the hero — he does not empty his gun into it
    if (this.world.segmentHit(mx, my, p.x, p.y, 0, isGlass) !== Infinity) { g.nextShotAt = time + 0.3; return; }
    let spread = (s.spreadAngle * Math.PI) / 180;
    if (p.dodging) spread *= 2.5;
    else if (Math.hypot(p.vx, p.vy) > 20) spread *= T.movingTargetSpread;
    const base = Math.atan2(p.y - my, p.x - mx);
    let a = base;
    for (let k = 0, n = Math.max(1, s.pelletsPerShot | 0); k < n; k++) { // (D165: a shotgun's pellets)
      a = base + (this.rng.next() - 0.5) * spread;
      const b = this.pool.spawn();
      b.x = b.prevX = mx; b.y = b.prevY = my;
      b.vx = Math.cos(a) * s.projectileSpeed; b.vy = Math.sin(a) * s.projectileSpeed;
      b.angle = a;
      b.maxDistance = s.range * 1.1;
      b.hitsLeft = 1;
      b.weaponId = s.id;
      b.stats = s;
      b.hostile = true;
      b.spawnedAt = time;
    }
    g.ammo -= 1;
    g.lastShotAt = time;
    g.burstLeft -= 1;
    if (g.burstLeft > 0) g.nextShotAt = time + s.fireInterval;
    else {
      g.burstLeft = s.burst || 1;
      g.nextShotAt = time + ((s.burst || 1) > 1 ? this._rand(T.burstPause[0], T.burstPause[1]) : s.fireInterval * this._rand(0.9, 1.5));
    }
    this.events.emit('enemyShot', mx, my, a, s.id, e);
    if (g.ammo <= 0) this._reload(e, time);
  }

  _reload(e, time) {
    const g = e.gun;
    if (g.reloading) return;
    g.reloading = true;
    g.reloadStartedAt = time;
    g.reloadEndsAt = time + g.stats.reloadDuration;
  }

  /**
   * Bodies are solid: the NPCs push each other apart. D192 (user: "the NPCs are blocks — the hero does not shove them,
   * they have the way when the two meet on the move"): an NPC keeps his place and his path, the hero is the one moved
   * out of him (he slides round a standing man; a walking one pushes him out of the way). A hero held by something
   * else — his cover, a takedown, a stairs door, the chase's car — keeps his place: there the NPC steps out, as before.
   * A hero with a wall behind him is not pressed into it: what is left of the overlap goes back to the NPC.
   */
  _separate(enemies, p) {
    const held = !!(p.cover || p.peek || p.takedown || this.chase || (this.unseen && this.unseen()));
    let pushed = false;
    // D88: a victim held in a takedown is never pushed (the hero stands closer than the bodies' radii — the push made
    // both slide away across the map)
    for (let i = 0; i < enemies.length; i++) {
      const a = enemies[i];
      // (D186: a chaser's vehicle — its knocks and its room are systems/Chase.js's: the bodies' push fought its station)
      if (!a.alive || a.ai.mode === 'grabbed' || a.drive) continue;
      for (let j = i + 1; j < enemies.length; j++) {
        const b = enemies[j];
        if (!b.alive || b.ai.mode === 'grabbed' || b.drive) continue;
        const dx = b.x - a.x, dy = b.y - a.y, R = a.radius + b.radius, d2 = dx * dx + dy * dy;
        if (d2 >= R * R || d2 < 1e-9) continue;
        const d = Math.sqrt(d2), k = (R - d) / d * 0.5;
        a.x -= dx * k; a.y -= dy * k; b.x += dx * k; b.y += dy * k;
      }
      if (p.alive) {
        const dx = a.x - p.x, dy = a.y - p.y, R = a.radius + p.radius, d2 = dx * dx + dy * dy;
        if (d2 < R * R && d2 > 1e-9) {
          const d = Math.sqrt(d2), k = (R - d) / d;
          if (held) { a.x += dx * k; a.y += dy * k; } else { p.x -= dx * k; p.y -= dy * k; pushed = true; }
        }
      }
      this.world.pushOut(a);
    }
    if (!pushed) return;
    this.world.pushOut(p); // (the walls and the furniture hold him as ever)
    for (let i = 0; i < enemies.length; i++) { // pinned (or between two men): the rest of the overlap is the NPC's
      const a = enemies[i];
      if (!a.alive || a.ai.mode === 'grabbed' || a.drive) continue;
      const dx = a.x - p.x, dy = a.y - p.y, R = a.radius + p.radius, d2 = dx * dx + dy * dy;
      if (d2 >= R * R - 1e-6 || d2 < 1e-9) continue;
      const d = Math.sqrt(d2), k = (R - d) / d;
      a.x += dx * k; a.y += dy * k;
      this.world.pushOut(a);
    }
  }
}
