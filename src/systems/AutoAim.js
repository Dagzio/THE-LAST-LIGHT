// D74: auto aim for the mobile version — picks the nearest enemy within the weapon's range (to its edge) and in line
// of sight, keeps it while it stays valid (switches only to a clearly closer one) and aims the keeper at it.
// Pure simulation (no DOM): MapRun calls it on touch devices. D75: only enemies already on the screen (inView), and
// the mobile version has no manual fire at all.
import { AUTO_AIM } from '../data/player.js';
import { BLOCK } from './Collision.js';

const isGlass = (s) => (s.kind === 'wall' || s.kind === 'door') && !(s.blocks & BLOCK.SIGHT);

export class AutoAim {
  constructor(cfg = AUTO_AIM) {
    this.cfg = cfg;
    this.target = null;
    /** @type {import('./Collision.js').CollisionWorld|null} */
    this.world = null;
    /** D75: (x, y) → true when that ground point is on the screen; set by Game (the camera is presentation) */
    this.inView = null;
  }

  reset() { this.target = null; }

  _valid(e, o, reach) {
    if (!e || !e.alive || e.bulletProof) return false; // D89: never at a target rounds cannot fell (training ground)
    if (e.captured || e.capture || e.protect || e.hidden || e.shielded) return false; // (D210: nor a boss unseen in the dark / behind his cover) // (D165: nor one to be kept alive) // D148: never at the man to be taken alive (the dispatcher)
    if (e.onlyBy && !e.onlyBy.includes(this.weaponId) && !e.onlyBy.includes(this.weaponCls)) return false; // (D168: or its class) // D161: not at a target this gun cannot hurt
    if (this.ok && !this.ok(e)) return false;
    const d = Math.hypot(e.x - o.x, e.y - o.y) - (e.radius || 0);
    if (!(d <= reach)) return false;
    // D75: never at an enemy still off the screen (D108: a new lock — the whole body well inside; the locked one is kept
    // while it is still on the screen)
    if (this.inView && !this.inView(e.x, e.y, e === this.target, e.elev || 0)) return false; // (D168: one up high — his drawn body)
    // D117: …and no glass between (seen through, it stops the rounds)
    return !this.cfg.lineOfSight || !this.world || (this.world.clear(o.x, o.y, e.x, e.y) && this.world.segmentHit(o.x, o.y, e.x, e.y, 0, isGlass) === Infinity);
  }

  /**
   * @param {import('../entities/Player.js').Player} p
   * @param {Array} enemies
   * @param {number} range the equipped weapon's range
   * @param {{x:number,y:number}|null} from D89: where he would shoot from (behind high cover at its corner: the leaned-out
   *   spot — the auto fire then leans him out), default his own position
   * @returns {object|null} the enemy aimed at (the keeper's aimAngle / aimX / aimY are set), or null
   */
  update(p, enemies, range, from = null, ok = null) {
    this.ok = ok; // D107: a target he can really fire at (high cover: only in front / past its corner)
    if (!p.alive || !(range > 0)) { this.target = null; return null; }
    const reach = range * this.cfg.rangeFactor, o = from || p;
    let best = null, bestD = Infinity;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      const d = Math.hypot(e.x - o.x, e.y - o.y);
      if (d >= bestD || !this._valid(e, o, reach)) continue;
      best = e; bestD = d;
    }
    // keep the current target unless the new one is clearly closer
    const cur = this.target;
    if (cur && cur !== best && enemies.includes(cur) && this._valid(cur, o, reach)) { // D92: only while still a candidate
      const dc = Math.hypot(cur.x - o.x, cur.y - o.y);
      if (!best || bestD > dc * this.cfg.switchRatio) best = cur;
    }
    this.target = best;
    if (!best) return null;
    const dx = best.x - p.x, dy = best.y - p.y;
    if (dx * dx + dy * dy > 4) p.aimAngle = Math.atan2(dy, dx);
    p.aimX = best.x; p.aimY = best.y; p.hasAim = true; p.aimElev = best.elev || 0; // (D168)
    return best;
  }
}
