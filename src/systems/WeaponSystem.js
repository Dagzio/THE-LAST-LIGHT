// Main firearm loop: MANUAL fire towards the aim point (user decision 2026-11-06, replaces the auto-fire of 02_SPEC §5),
// magazine, reload. A shot happens only when: the simulation runs (caller), the trigger is held, not reloading,
// the fire cooldown is over and ammo > 0.
// One trigger pull = one round from the magazine; pelletsPerShot projectiles per pull (shotgun).
// All timers are game-clock timestamps: they freeze with the simulation.
import { PROJECTILES } from '../data/balance.js';
import { muzzleOf, barrelOffsetAngle, AIM_HEIGHT } from '../data/player.js';

const MIN_CONVERGE = 40; // world units: an aim point closer than this to the muzzle keeps the plain aim direction

export class WeaponState {
  /** @param {object} stats effective weapon stats (base + upgrades + perks) */
  constructor(stats) { this.equip(stats); }

  equip(stats) {
    this.stats = stats;
    this.weaponId = stats.id;
    this.ammo = stats.magazineSize;     // a new map / equip starts with a full magazine
    // D87: rounds left beyond the magazine — only a gun with `reserve` counts them (the stealth pistol); else unlimited
    this.reserve = Number.isFinite(stats.reserve) ? stats.reserve : Infinity;
    this.reloading = false;
    this.reloadStartedAt = 0;
    this.reloadEndsAt = 0;
    this.nextShotAt = 0;
    this.lastShotAt = -Infinity;
  }

  /** 0..1 progress of the current reload (presentation). */
  reloadProgress(time) {
    if (!this.reloading) return 0;
    const d = this.reloadEndsAt - this.reloadStartedAt;
    return d > 0 ? Math.min(1, Math.max(0, (time - this.reloadStartedAt) / d)) : 1;
  }
}

/** D205: the shotguns' pump racked / action closed after the shells (s of their reload). */
const SHELL_RACK = 0.45;

export class WeaponSystem {
  /**
   * @param {import('../entities/ProjectilePool.js').ProjectilePool} pool
   * @param {{next:()=>number}} rng seeded run RNG (spread)
   * @param {import('../core/GameEvents.js').GameEvents} events
   */
  constructor(pool, rng, events) {
    this.pool = pool;
    this.rng = rng;
    this.events = events;
    /** @type {import('./Collision.js').CollisionWorld|null} D82: a wall between the body and the muzzle stops the shot */
    this.world = null;
  }

  /** Starts a reload if allowed. Returns true if a reload actually started (never twice). */
  startReload(w, time) {
    if (w.reloading || w.ammo >= w.stats.magazineSize || !(w.reserve > 0)) return false;
    w.reloading = true;
    w.reloadStartedAt = time;
    // D205 (user: "the shotguns' reload by the shells it needs — one shell short: one sound, a quick reload"): a shotgun
    // loads shell by shell — its time the shells it takes (the full reload's share each) and the pump / the action
    // closed at the end (`rack` s); the sounds follow (platform/WeaponAudio.js `perShell`)
    const S = w.stats, missing = Math.min(S.magazineSize - w.ammo, w.reserve);
    w.reloadShells = missing;
    let dur = S.reloadDuration;
    if (S.cls === 'shotgun' && S.magazineSize > 1 && Number.isFinite(missing)) { const rack = Math.min(S.reloadDuration * 0.4, SHELL_RACK); dur = rack + ((S.reloadDuration - rack) / S.magazineSize) * missing; }
    w.reloadEndsAt = time + dur;
    this.events.emit('reloadStart', w.weaponId);
    return true;
  }

  /**
   * Manual fire (user decision 2026-11-06): shoots while the trigger ("fire": mouse button / touch) is held,
   * in the direction the keeper aims (player.aimAngle). Every shot spends one round, target or not.
   * @param {WeaponState} w
   * @param {import('../entities/Player.js').Player} player
   * @param {boolean} fireHeld trigger held this step
   * @param {boolean} manualReload R / touch RELOAD pressed this step
   */
  update(w, player, fireHeld, manualReload, time) {
    if (w.reloading && time >= w.reloadEndsAt) {
      w.reloading = false;
      const take = Math.min(w.stats.magazineSize - w.ammo, w.reserve); // D87: from the counted rounds (∞ = as before)
      w.ammo += take;
      w.reserve -= take;
      this.events.emit('reloadEnd', w.weaponId);
    }
    if (manualReload) this.startReload(w, time);
    if (!player.alive) return false;
    if (w.ammo <= 0 && !w.reloading) this.startReload(w, time); // auto reload once on an empty magazine
    if (!fireHeld || w.reloading || w.ammo <= 0 || time < w.nextShotAt) return false;
    this._fire(w, player, time);
    if (w.ammo <= 0) this.startReload(w, time);
    return true;
  }

  _fire(w, player, time) {
    const s = w.stats;
    w.ammo -= 1;
    w.nextShotAt = time + s.fireInterval;
    w.lastShotAt = time;
    // rounds leave the barrel tip of the gun in the hero's hands (data/player.js MUZZLE — the same point the renderer
    // puts the flash on), and fly to the aim point. D82: the body is turned so that the barrel line goes through the
    // aim point (barrelOffsetAngle) — the rounds fly along the barrel, not across it
    const mz = muzzleOf(s.gun);
    const aim = player.aimAngle - (player.hasAim ? barrelOffsetAngle(mz, Math.hypot(player.aimX - player.x, player.aimY - player.y)) : 0);
    const c = Math.cos(aim), sn = Math.sin(aim);
    const mx = player.x + c * mz.f - sn * mz.s;
    const my = player.y + sn * mz.f + c * mz.s;
    let base = aim;
    if (player.hasAim) {
      const dx = player.aimX - mx, dy = player.aimY - my;
      if (dx * dx + dy * dy > MIN_CONVERGE * MIN_CONVERGE && dx * c + dy * sn > 0) base = Math.atan2(dy, dx);
    }
    // D82: pressed against a wall the barrel tip can be past it — a wall between the body and the muzzle takes the shot
    const wallT = this.world ? this.world.segmentHit(player.x, player.y, mx, my, 0) : Infinity;
    if (wallT !== Infinity) {
      this.events.emit('shot', mx, my, base, w.weaponId);
      this.events.emit('bulletBlocked', player.x + (mx - player.x) * wallT, player.y + (my - player.y) * wallT, base);
      return;
    }
    const spread = (s.spreadAngle * Math.PI) / 180;
    const pellets = Math.max(1, s.pelletsPerShot | 0);
    for (let i = 0; i < pellets; i++) {
      const a = base + (this.rng.next() - 0.5) * spread;
      const p = this.pool.spawn();
      p.x = p.prevX = mx;
      p.y = p.prevY = my;
      p.vx = Math.cos(a) * s.projectileSpeed;
      p.vy = Math.sin(a) * s.projectileSpeed;
      p.angle = a;
      p.maxDistance = s.range * PROJECTILES.rangeSlack;
      p.hitsLeft = Math.min(PROJECTILES.maxHitsCap, 1 + (s.penetrationCount | 0));
      p.weaponId = s.id;
      p.spawnedAt = time;
      // D168: aimed at a man up high (the crane sniper) — the round climbs to his chest over the low props on the way
      if (player.hasAim && player.aimElev > 0) { p.overX0 = mx; p.overY0 = my; p.overH0 = AIM_HEIGHT; p.overX1 = player.aimX; p.overY1 = player.aimY; p.overH1 = player.aimElev + AIM_HEIGHT; }
    }
    this.events.emit('shot', mx, my, base, w.weaponId);
  }
}
