// D210 (the platform in the storm — STORY_DESIGN_D133.md level 11; Varga's helipad, level 12): what the place itself
// does to whoever stands in the wrong spot — the hero and the enemies alike.
//   level.hazards.waves: [{ rect: [x0, y0, x1, y1], every, warn, sweep, damage, push: [dx, dy], first, lee }]
//     — the sea over an open deck: every `every` s a wave crosses the rect along `push` (a unit vector) in `sweep` s; the
//       `warn` s before it the deck is marked. Whoever its front passes is hurt (`damage`) and shoved (`shove` units)
//       — unless something solid stands within `lee` units on the wave's side of him (a container: he is in its lee).
//   level.hazards.steam: [{ x, y, angle, len, width, on, off, phase, dps }]
//     — a steam valve: its jet (from (x, y) along `angle`, `len` long, `width` wide) blows `on` s, rests `off` s; whoever
//       stands in it burns (`dps`).
// Both follow the game clock alone (no dice, no state to save: a restart finds them where the clock says). The
// renderer reads `waves` / `steam` (state, k) — render3d/HazardFx.js.
import { BLOCK } from './Collision.js';

const inRect = (r, x, y) => x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3];
const STEAM_TICK = 0.25;
const CALM = new Set(['idle', 'patrol', 'return', 'post']); // D212: a guard's routine

export class Hazards {
  /** @param {import('../core/MissionRun.js').MissionRun} run */
  constructor(run) {
    this.run = run;
    const H = run.level.hazards || {};
    this.waves = (H.waves || []).map((def) => ({ def, state: 'idle', k: 0, cycle: -1, hit: new Set() }));
    this.steam = (H.steam || []).map((def) => ({ def, on: false, k: 0 }));
    this.tick = 0;
  }

  update(dt, time) {
    const run = this.run;
    if (run.over || run.transit) return;
    const who = this._who || (this._who = []);
    who.length = 0;
    who.push(run.player);
    // D212 (the UX review: left alone, level 11's deck killed two of its own guards before the hero had climbed up — a
    // body on a mandatory-stealth route, two men short): the men on their rounds know their deck — the sea and the steam
    // take only those who fight or hunt (out of their routine: they run where they would not walk)
    for (const e of run.enemies) if (e.alive && !e.elev && e.ai && !CALM.has(e.ai.mode)) who.push(e);
    for (const W of this.waves) this._wave(W, who, time);
    this.tick += dt;
    const burn = this.tick >= STEAM_TICK ? this.tick : 0;
    if (burn) this.tick = 0;
    for (const S of this.steam) {
      const D = S.def, c = (((time + (D.phase || 0)) % (D.on + D.off)) + D.on + D.off) % (D.on + D.off);
      S.on = c < D.on; S.k = S.on ? c / D.on : (c - D.on) / D.off;
      if (!S.on || !burn) continue;
      const ux = Math.cos(D.angle), uy = Math.sin(D.angle);
      for (const b of who) {
        if (!b.alive) continue;
        const rx = b.x - D.x, ry = b.y - D.y, along = rx * ux + ry * uy, off = Math.abs(-rx * uy + ry * ux);
        if (along < -b.radius || along > D.len + b.radius || off > D.width / 2 + b.radius) continue;
        this._hurt(b, D.dps * burn, time, 'steam', D.angle);
      }
    }
  }

  _wave(W, who, time) {
    const D = W.def, t = time - (D.first ?? D.every * 0.5);
    if (t < 0) { W.state = 'idle'; W.k = 0; return; }
    const n = Math.floor(t / D.every), c = t - n * D.every, idle = D.every - D.warn - D.sweep;
    if (n !== W.cycle) { W.cycle = n; W.hit.clear(); }
    if (c < idle) { W.state = 'idle'; W.k = c / Math.max(0.01, idle); return; }
    if (c < idle + D.warn) {
      // D212: the wave is coming — said once to a hero who stands in its way (the HUD's banner)
      if (W.state !== 'warn') { const p = this.run.player, m = 60; if (p.alive && p.x > D.rect[0] - m && p.x < D.rect[2] + m && p.y > D.rect[1] - m && p.y < D.rect[3] + m) this.run.events.emit('waveComing'); }
      W.state = 'warn'; W.k = (c - idle) / D.warn; return;
    }
    W.state = 'sweep'; W.k = (c - idle - D.warn) / D.sweep;
    // the front: a line across the rect moving along `push` from its far side
    const r = D.rect, [px, py] = D.push;
    const span = Math.abs(px) * (r[2] - r[0]) + Math.abs(py) * (r[3] - r[1]);
    const ox = px >= 0 ? r[0] : r[2], oy = py >= 0 ? r[1] : r[3];
    const front = W.k * span;
    const world = this.run.levelWorld.world, lee = D.lee ?? 70;
    for (const b of who) {
      if (!b.alive || W.hit.has(b) || !inRect(r, b.x, b.y)) continue;
      const along = (b.x - ox) * px + (b.y - oy) * py;
      if (along > front) continue; // the front has not reached him yet
      W.hit.add(b);
      if (!world.clear(b.x, b.y, b.x - px * lee, b.y - py * lee, null, BLOCK.BULLET)) continue; // in something's lee (looked for from him, towards the wave)
      this._hurt(b, D.damage, time, 'wave', Math.atan2(py, px));
      if (b.alive && !(b.ai && b.ai.mode === 'grabbed')) world.move(b, px * (D.shove ?? 46), py * (D.shove ?? 46), 1, null, BLOCK.MOVE);
    }
  }

  _hurt(b, amount, time, kind, angle) {
    const run = this.run;
    if (b === run.player) {
      if (time < (b.invulnerableUntil || 0)) return;
      const got = b.applyDamage(amount, time);
      if (got > 0) run.events.emit('playerHit', b.x, b.y, got, kind, angle);
    } else if (!b.tied && !b.protect && !b.shielded) {
      if (b.applyDamage(amount, time)) { b.killedBy = kind; run.events.emit('kill', b, time); }
    }
  }
}
