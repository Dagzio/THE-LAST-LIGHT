// D176 (Istanbul, level 6 — the cistern): ankle-deep water (level.water: `rects` minus the walkways and landings `dry`)
// — the walkers slowed (TASKS.water.slow) and every step of the hero heard: a splash at his feet (run.noise — the
// enemies come to look; a sneaking step is quieter but never silent; the walkways are quiet). Pure simulation, game
// clock only (MissionTasks drives it).
import { TASKS } from '../data/tasks.js';
import { PLAYER } from '../data/player.js';

const inRect = (r, x, y) => x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3];

export class Wading {
  /** @param {import('../core/MissionRun.js').MissionRun} run */
  constructor(run) {
    this.run = run;
    const W = run.level.water || {};
    this.rects = W.rects || [];
    this.dry = W.dry || [];
    this.nextAt = 0;
  }

  /** Is the ground here the water (not a walkway / a landing over it)? */
  wet(x, y) {
    if (!this.rects.some((r) => inRect(r, x, y))) return false;
    return !this.dry.some((r) => inRect(r, x, y));
  }

  /** The walking speed factor here (the AI's / the controller's groundMult). */
  speedAt(x, y) { return this.wet(x, y) ? TASKS.water.slow : 1; }

  update(dt, time) {
    const run = this.run, p = run.player, C = TASKS.water;
    if (!p.alive || run.transit || time < this.nextAt) return;
    const sp = Math.hypot(p.vx || 0, p.vy || 0);
    if (sp < 8 || !this.wet(p.x, p.y)) return;
    this.nextAt = time + C.step;
    const runAt = (PLAYER.moveSpeed || 95) * 0.8;
    const r = p.stance === 'crouch' ? C.sneak : sp >= runAt ? C.run : C.walk;
    run.noise(p.x, p.y, r, 'quiet');
    if (!run.ai.stealth && !p.ghost) { // (QA D176: a story mission has no stealth hearing — the guards near come to look all the same)
      const w = run.levelWorld.world;
      for (const e of run.enemies) {
        if (!e.alive || e.civilian || e.tail || e.drive || e.harmless || e.ai.mode === 'combat') continue;
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d > r || (d > r * 0.5 && !w.clear(e.x, e.y, p.x, p.y))) continue;
        run.ai.investigate(e, p.x, p.y, time, 0.35);
      }
    }
    run.events.emit('splash', p.x, p.y, r);
  }
}
