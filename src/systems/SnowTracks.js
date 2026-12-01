// D165 (level 4 «Завод Корвина», LEVELS_EE_D163.md): deep snow (level.snow: `deep` rects, minus the trodden `paths`) —
// walkers in it go ×slow; the hero leaves prints in it (left / right, one a step; `life` s, at most `max`); a guard who
// sees a fresh print (in his cone, in reach, in line of sight, on the screen) goes to check the trail's freshest print
// — a check, not a fight (his meter still has to fill to spot the hero). Pure simulation, game clock only.
import { TASKS } from '../data/tasks.js';
import { BLOCK } from './Collision.js';

const inRect = (r, x, y) => x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3];
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

export class SnowTracks {
  /** @param {import('../core/MissionRun.js').MissionRun} run */
  constructor(run) {
    this.run = run;
    const S = run.level.snow || {};
    this.deepRects = S.deep || [];
    this.paths = S.paths || [];
    this.prints = [];       // { x, y, a, t, id } oldest first
    this.nextId = 1;
    this.walked = 0;
    this.foot = 0;
    this.lastX = run.player.x;
    this.lastY = run.player.y;
    this.scanAt = 0;
  }

  /** In deep snow (not on a trodden path)? */
  deep(x, y) {
    for (const r of this.deepRects) if (inRect(r, x, y)) { for (const q of this.paths) if (inRect(q, x, y)) return false; return true; }
    return false;
  }

  /** The speed factor of a walker here (1 off the deep snow). */
  speedAt(x, y) { return this.deep(x, y) ? TASKS.snow.slow : 1; }

  /** The newest print (the trail's end), or null. */
  get newest() { return this.prints.length ? this.prints[this.prints.length - 1] : null; }

  update(dt, time) {
    const C = TASKS.snow, p = this.run.player;
    while (this.prints.length && time - this.prints[0].t > C.life) this.prints.shift();
    const dx = p.x - this.lastX, dy = p.y - this.lastY, d = Math.hypot(dx, dy);
    this.lastX = p.x; this.lastY = p.y;
    if (p.alive && d > 0 && d < 80 && this.deep(p.x, p.y)) { // (a jump — a restart, a stairs door — leaves none)
      this.walked += d;
      if (this.walked >= C.every) {
        this.walked = 0;
        this.foot ^= 1;
        const a = Math.atan2(dy, dx), s = this.foot ? C.side : -C.side;
        this.prints.push({ x: p.x - Math.sin(a) * s, y: p.y + Math.cos(a) * s, a, t: time, id: this.nextId++ });
        if (this.prints.length > C.max) this.prints.shift();
      }
    } else if (!this.deep(p.x, p.y)) this.walked = C.every * 0.6; // (the first print soon after stepping in)
    if (time >= this.scanAt) { this.scanAt = time + C.scan; this._guards(time); }
  }

  /** The guards who see a fresh print go to the trail's end. */
  _guards(time) {
    const run = this.run, C = TASKS.snow, end = this.newest;
    if (!end) return;
    for (const e of run.enemies) {
      const ai = e.ai;
      if (!e.alive || e.dummy || e.harmless || e.type.unarmed || e.type.sniper || e.captured) continue;
      if (ai.mode !== 'idle' && ai.mode !== 'patrol' && ai.mode !== 'return' && ai.mode !== 'search') continue;
      if (time < (ai.printsAt || 0) || end.id <= (ai.printSeen || 0)) continue;
      if (run.ai.inView && !run.ai.inView(e.x, e.y)) continue; // (D161: off the screen nothing is noticed)
      const V = e.type.view, R = V.range * C.look, half = (V.fov * Math.PI) / 360;
      let seen = false;
      for (let i = this.prints.length - 1; i >= 0; i--) {
        const q = this.prints[i];
        if (q.id <= (ai.printSeen || 0)) break;
        const qx = q.x - e.x, qy = q.y - e.y, qd = Math.hypot(qx, qy);
        if (qd > R || Math.abs(angDiff(Math.atan2(qy, qx), e.faceAngle)) > half) continue;
        if (!run.world.clear(e.x, e.y, q.x, q.y, null, BLOCK.SIGHT)) continue;
        seen = true;
        break;
      }
      if (!seen) continue;
      ai.printSeen = end.id;
      ai.printsAt = time + C.again;
      run.ai.investigate(e, end.x, end.y, time, C.suspicion);
      run.events.emit('printsSeen', e);
    }
  }
}
