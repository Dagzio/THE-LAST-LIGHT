// D198 (the Alps, level 10 — the villa on fire: [СОПРОВОЖДЕНИЕ]): the fires (the level's props `level.fire.types`: their
// flames — render3d/LevelFx.js) burn whoever stands in them (the hero, Mirek, the guards — TASKS.fire.dps within
// `reach` of the flames); the blocking ones stand in doorways (their own collision: the props). The smoke (level.fire.smoke
// rects): the guards in it see × TASKS.fire.smokeSight (HumanAISystem's weather hook). Only while the fact `on` holds
// (the villa catches fire after the lab's scene). Pure simulation, game clock only.
import { TASKS } from '../data/tasks.js';

const inRect = (r, x, y) => x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3];

export class Fires {
  /** @param {import('../core/MissionRun.js').MissionRun} run */
  constructor(run) {
    this.run = run;
    const F = run.level.fire || {};
    this.def = F;
    const types = new Set(Object.keys(F.types || {}));
    this.fires = run.level.props.filter((p) => types.has(p.type)).map((p) => ({ x: p.x, y: p.y, r: F.types[p.type] }));
    this.smoke = F.smoke || [];
    this.tick = 0;
    if (this.smoke.length) {
      const sight = TASKS.fire.smokeSight;
      run.ai.weather = { sight, noise: 1, open: (x, y) => this.on() && this.smoke.some((r) => inRect(r, x, y)) };
    }
  }

  on() { return !this.def.on || this.run.has[this.def.on] === true; }

  update(dt, time) {
    const run = this.run;
    if (!this.on() || run.over || run.transit) return;
    this.tick += dt;
    if (this.tick < TASKS.fire.every) return;
    const k = this.tick; this.tick = 0;
    const C = TASKS.fire;
    for (const who of [run.player, ...run.enemies]) {
      if (!who.alive) continue;
      for (const f of this.fires) {
        if (Math.hypot(who.x - f.x, who.y - f.y) > f.r + (who.radius || 15)) continue;
        if (who === run.player) {
          if (time < (who.invulnerableUntil || 0)) break;
          const got = who.applyDamage(C.dps * k, time);
          if (got > 0) run.events.emit('playerHit', who.x, who.y, got, 'fire', 0);
        } else if (who.applyDamage(C.dps * k * (who.protect ? C.protectMult : 1), time)) run.events.emit('kill', who, time);
        break;
      }
    }
  }
}
