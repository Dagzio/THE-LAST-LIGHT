// D198 (the Alps, level 10 — the lab under the villa: [ОХРАННЫЕ СИСТЕМЫ]): the laser beams across the corridor (on / off
// by their cycle, each its own phase — TASKS.lab.laser), the pressure plates; the hero in a lit beam or on a plate —
// the lockdown: the turrets come out and fire, the failure (`lockdown`; the restart — its objective's start). The
// cameras and the turrets' eyes are the level's searchlights (systems/Searchlights.js: seen — its alarm, the same
// failure). Off once the power fails (the level's `off` fact — the fire upstairs). Pure simulation, game clock only.
import { TASKS } from '../data/tasks.js';

/** The distance from (px, py) to the segment (x0, y0)–(x1, y1). */
function segDist(px, py, x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / L2));
  return Math.hypot(px - (x0 + dx * t), py - (y0 + dy * t));
}

export class LabSecurity {
  /** @param {import('../core/MissionRun.js').MissionRun} run */
  constructor(run) {
    this.run = run;
    const S = run.level.security || {};
    this.def = S;
    this.beams = (S.lasers || []).map(([x0, y0, x1, y1], i) => ({ x0, y0, x1, y1, phase: i * TASKS.lab.laser.stagger, on: true }));
    this.plates = (S.plates || []).map(([x, y]) => ({ x, y, down: false }));
    this.tripped = null;      // { x, y, at } — what set it off
    // (a camera's / a turret's eye set it off — the level's alarm and its failure: the same lockdown, the turrets' burst)
    this._unsub = run.events.on('mapDefeat', (reason) => {
      if (this.tripped || reason !== (S.fail || 'lockdown')) return;
      const p = run.player, t = run.lastTime;
      this.tripped = { x: p.x, y: p.y, at: t, why: 'camera' };
      run.liveUntil = Math.max(run.liveUntil, t + TASKS.lab.lockdownFor);
      run.events.emit('lockdown', p.x, p.y, 'camera');
    });
  }

  /** The systems are live: the power is on, the objective is one they watch. */
  live() {
    const run = this.run, o = run.level.objectives[run.objectiveIndex];
    return !!o && !!o.security && !(this.def.off && run.has[this.def.off]);
  }

  /** Is beam `b` lit at `time`? (on `on` s, off `off` s, from its phase) */
  lit(b, time) {
    const L = TASKS.lab.laser, k = (time + b.phase) % (L.on + L.off);
    return k < L.on;
  }

  update(dt, time) {
    const run = this.run, p = run.player;
    const live = this.live();
    for (const b of this.beams) b.on = live && this.lit(b, time);
    if (!live || !p.alive || run.over || run.transit) { for (const q of this.plates) q.down = false; return; }
    const r = (p.radius || 15) * 0.75;
    for (const b of this.beams) {
      if (b.on && segDist(p.x, p.y, b.x0, b.y0, b.x1, b.y1) <= r) { this._trip(p.x, p.y, time, 'laser'); return; }
    }
    const pr = TASKS.lab.plate;
    for (const q of this.plates) {
      q.down = Math.hypot(p.x - q.x, p.y - q.y) <= pr;
      if (q.down) { this._trip(q.x, q.y, time, 'plate'); return; }
    }
  }

  /** The lockdown: the turrets out, their fire, the failure. */
  _trip(x, y, time, why) {
    const run = this.run;
    if (this.tripped || run.over) return;
    this.tripped = { x, y, at: time, why };
    run.events.emit('lockdown', x, y, why);
    run.liveUntil = time + TASKS.lab.lockdownFor; // (the world goes on a moment under the failure: the turrets' burst)
    run._setDefeat(this.def.fail || 'lockdown');
  }
}
