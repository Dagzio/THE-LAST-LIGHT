// D148 (Marseille — STORY_DESIGN_D133.md §4: [ПОБЕГ] от прожектора, level 2's roofs; the terminal's towers, level 3):
// searchlights — a lit circle on the ground that moves; the hero inside it (not under a shelter) is seen.
//   kind 'heli'  — the police helicopter: it flies its `path` (loop) until it sees the hero, then follows him (`chase`
//                  speed) until it has lost him for `lose` s. In its light longer than `spot` s → the gunner fires bursts
//                  at him (rounds from the helicopter's side — walls and shelters stop them like any rounds).
//   kind 'sweep' — a tower's lamp: its circle swings between two angles round the tower (`arc`, `period` s) at `reach`;
//                  the hero in it `spot` s → the level's alarm (MissionTasks._raiseAlarm), once.
//   kind 'camera' — D185 (the station, level 7): a security camera on a pole / a wall at (x, y), `h` up: its view cone
//                  (`range`, `fov`°) swings `face` ± `sweep` (rad) over `period` s; the hero in it — in sight (no wall
//                  between), nearer when he sneaks (STEALTH.missionSneak) — fills its meter in `spot` s (faster close);
//                  full → the level's alarm (once); while an objective's `spotFail` is on (the alarm already up) — that
//                  failure. Drawn as a guard's cone (render3d/StealthOverlay.js: `cameras`).
//   kind 'beam'  — D210 (the lighthouse, level 13): its circle goes round the tower (x, y) at `reach`, a turn in `period`
//                  s (several of them at different reaches make the beam's streak); the hero in it, the tower in plain
//                  sight (no rock between) — lit for `hold` s more: the sniper on the gallery (`needsLight`) sees him.
// D210: `inDark` — it still works once the level's generator is cut (level.dark); without it — dead in the dark.
// `during` — the objectives it works in (none: always). Shelters: level.shelters (rects — awnings, the stair huts),
// where the light does not see. Pure simulation on the game clock; the renderer draws `list` (x, y, r, on, hot).
import { BLOCK } from './Collision.js';
import { STEALTH } from '../data/stealth.js';

const inRect = (r, x, y) => x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3];
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
let camIds = 0;

export class Searchlights {
  /** @param {import('../core/MissionRun.js').MissionRun} run  @param {import('./MissionTasks.js').MissionTasks} tasks */
  constructor(run, tasks) {
    this.run = run;
    this.tasks = tasks;
    this.list = run.level.searchlights.filter((def) => def.kind !== 'camera').map((def) => {
      const start = def.kind === 'heli' ? def.path[0] : [def.x + Math.cos(def.from) * def.reach, def.y + Math.sin(def.from) * def.reach];
      return { def, x: start[0], y: start[1], r: def.radius, on: false, hot: 0, exposure: 0, wp: 1, chaseUntil: -Infinity, nextBurstAt: 0, burstLeft: 0, nextShotAt: 0, raised: false };
    });
    // D185: the cameras — shaped like a guard for the cone overlay (alive while on; ai: its meter; type.view: its eyes)
    this.cameras = run.level.searchlights.filter((def) => def.kind === 'camera').map((def) => ({
      def, camera: true, id: `cam${++camIds}`, x: def.x, y: def.y, prevX: def.x, prevY: def.y, elev: def.h || 80, faceAngle: def.face, alive: false, exposure: 0, raised: false,
      ai: { mode: 'idle', suspicion: 0 }, type: { view: { range: def.range, fov: def.fov, near: 0 }, scale: 1.3 },
    }));
  }

  _active(L) {
    if (this.tasks.dark && !L.def.inDark) return false; // D210: the generator cut — the lamps and the cameras are dead
    const o = this.tasks.objective, d = L.def.during;
    return !d || (!!o && d.includes(o.id));
  }

  _sheltered(x, y) {
    for (const r of this.run.level.shelters || []) if (inRect(r, x, y)) return true;
    return false;
  }

  update(dt, time) {
    const run = this.run, p = run.player;
    for (const C of this.cameras) this._camera(C, dt, time); // D185
    for (const L of this.list) {
      const D = L.def;
      L.on = this._active(L) && !run.over;
      if (!L.on) { L.exposure = 0; L.hot = 0; continue; }
      if (D.kind === 'heli') this._fly(L, dt, time);
      else if (D.kind === 'beam') { // D210: the lighthouse's beam — round and round its tower
        const a = D.from + (time / D.period) * Math.PI * 2 * (D.dir || 1);
        L.x = D.x + Math.cos(a) * D.reach; L.y = D.y + Math.sin(a) * D.reach;
      } else {
        // a tower's lamp: a smooth swing between `from` and `to` (radians), `period` s for there and back
        const k = 0.5 - 0.5 * Math.cos((time / D.period) * Math.PI * 2);
        const a = D.from + (D.to - D.from) * k;
        L.x = D.x + Math.cos(a) * D.reach; L.y = D.y + Math.sin(a) * D.reach;
      }
      const inLight = p.alive && !p.ghost && Math.hypot(p.x - L.x, p.y - L.y) <= L.r && !this._sheltered(p.x, p.y)
        && (D.kind !== 'beam' || run.levelWorld.world.clear(D.x, D.y, p.x, p.y, null, BLOCK.SIGHT)); // (the beam: a rock's shadow hides him)
      if (D.kind === 'beam') { // lit — the man on the gallery sees him (HumanAISystem: `needsLight`); no alarm of its own
        if (inLight) p.litUntil = time + (D.hold ?? 0.45);
        L.hot = inLight ? 1 : 0;
        continue;
      }
      L.exposure = inLight ? L.exposure + dt : Math.max(0, L.exposure - dt * 1.5);
      L.hot = Math.min(1, L.exposure / D.spot);
      if (D.kind === 'heli') {
        if (inLight) L.chaseUntil = time + D.lose;
        if (L.exposure >= D.spot) this._fire(L, time);
      } else if (L.exposure >= D.spot && !L.raised && this.tasks._alarmWatch()) {
        L.raised = true;
        run.events.emit('spotted', null);
        run.alarmFlashAt = time; run.events.emit('cameraAlarm', L.x, L.y); // D199: the alarm's sound and red light
        this.tasks._raiseAlarm(time);
      }
    }
  }

  /** D185: a camera — its swing, the hero in its cone (in sight) filling its meter; full — the alarm (or the failure). */
  _camera(C, dt, time) {
    const D = C.def, run = this.run, p = run.player;
    C.alive = this._active(C) && !run.over;
    if (!C.alive) { C.exposure = 0; C.ai.suspicion = 0; C.ai.mode = 'idle'; return; }
    C.faceAngle = D.face + D.sweep * Math.sin((time / D.period) * Math.PI * 2);
    const range = D.range * (p.stance === 'crouch' ? STEALTH.missionSneak.rangeMult : 1);
    const dx = p.x - C.x, dy = p.y - C.y, d = Math.hypot(dx, dy);
    const seen = p.alive && !p.ghost && !run.transit && run.lastTime - (run.arrivedAt ?? -Infinity) >= 0.6 && d <= range && Math.abs(angDiff(Math.atan2(dy, dx), C.faceAngle)) <= (D.fov * Math.PI) / 360
      && run.levelWorld.world.clear(C.x, C.y, p.x, p.y, null, BLOCK.SIGHT);
    C.exposure = seen ? C.exposure + dt * (1 + (1 - d / range)) : Math.max(0, C.exposure - dt * 0.5);
    C.ai.suspicion = Math.min(1, C.exposure / D.spot);
    C.ai.mode = C.ai.suspicion >= 1 ? 'combat' : 'idle';
    if (C.exposure < D.spot || C.raised) return;
    C.raised = true;
    run.events.emit('spotted', null);
    run.alarmFlashAt = time; run.events.emit('cameraAlarm', C.x, C.y); // D199 (user: the alarm's sound on every level when a camera raises it; its red light)
    const o = this.tasks.objective;
    if (o && o.spotFail) { run._setDefeat(o.spotFail); return; }
    if (this.tasks._alarmWatch()) this.tasks._raiseAlarm(time);
  }

  /** The helicopter: its round (path) or after the hero (seen lately) — the circle glides, never jumps. */
  _fly(L, dt, time) {
    const D = L.def, p = this.run.player;
    let tx, ty, sp;
    if (time < L.chaseUntil && p.alive) { tx = p.x; ty = p.y; sp = D.chase; }
    else {
      const w = D.path[L.wp % D.path.length];
      tx = w[0]; ty = w[1]; sp = D.speed;
      if (Math.hypot(tx - L.x, ty - L.y) < 20) L.wp = (L.wp + 1) % D.path.length;
    }
    const dx = tx - L.x, dy = ty - L.y, d = Math.hypot(dx, dy);
    if (d > 0.01) { const step = Math.min(d, sp * dt); L.x += (dx / d) * step; L.y += (dy / d) * step; }
  }

  /** The gunner: bursts of `burst` rounds every `every` s while the hero stays lit — from the helicopter's side. */
  _fire(L, time) {
    const D = L.def, run = this.run, p = run.player;
    if (L.burstLeft <= 0) {
      if (time < L.nextBurstAt) return;
      L.burstLeft = D.burst; L.nextShotAt = time;
    }
    if (time < L.nextShotAt) return;
    L.burstLeft -= 1;
    L.nextShotAt = time + D.shotGap;
    if (L.burstLeft <= 0) L.nextBurstAt = time + D.every;
    const b = run.projectiles.spawn();
    if (!b) return;
    // from up there: the round starts `from` units out on the helicopter's side and flies at the hero (a slight scatter)
    const side = D.side, a = side + (run.rng.next() - 0.5) * 0.5;
    const sx = p.x - Math.cos(a) * D.from, sy = p.y - Math.sin(a) * D.from;
    const aim = Math.atan2(p.y - sy, p.x - sx) + (run.rng.next() - 0.5) * 0.05;
    const s = { id: 'heli_gun', damage: D.damage, range: D.from * 1.6, projectileSpeed: 1500 };
    b.x = b.prevX = sx; b.y = b.prevY = sy;
    b.vx = Math.cos(aim) * s.projectileSpeed; b.vy = Math.sin(aim) * s.projectileSpeed;
    b.angle = aim; b.maxDistance = s.range; b.hitsLeft = 1; b.weaponId = s.id; b.stats = s; b.hostile = true; b.spawnedAt = time;
    b.fromAir = D.from; // D173 (user: the rounds came from below, not from the helicopter): drawn flying out of it
    run.events.emit('heliShot', sx, sy, aim);
  }

  /** For a restart point: where the lights are (the tower's alarm already raised stays raised). */
  snap() { return this.list.map((L) => ({ x: L.x, y: L.y, wp: L.wp, raised: L.raised })); }

  restore(s) {
    s.forEach((q, i) => { const L = this.list[i]; if (!L || !q) return; L.x = q.x; L.y = q.y; L.wp = q.wp; L.raised = !!q.raised; });
  }
}
