// KILL LIST (D78): firearms. The hero starts every level with the pistol (user decision); the SMG is found in a crate.
// D88: the reserve ammo is limited (below). Enemy guns live here too,
// so every gun number is in one place. spreadAngle — degrees (full cone); burst — rounds per trigger pull (enemies).
// range — units the bullet flies; projectileSpeed — units/s; muzzle height / offsets come from data/player.js MUZZLE.
// D82 (user request): the hero's guns +10 % damage (pistol 20 → 22, SMG 12 → 13.2), the enemies' −25 %
// (pistol 7 → 5.25, rifle 5 → 3.75, heavy 6 → 4.5).

// D173: `model` — the 3D model in the hands when not the class's own `gun` (the sniper rifles: the rifle with a scope).
// D88 (user request): every gun of the hero has a limited reserve — `reserve` rounds come with it, `reserveMax` is the
// most he can carry for it; `ammo` — the rounds class it takes (pistol rounds: the pistols; rifle rounds: SMG, M4A1).
// More are taken from the bodies of the enemies (AMMO_DROPS, by the gun the enemy held).
// D199 (user: every gun by its full name, not a translated word — "Pistol" is the Glock, the SMG the MP5): the base
// guns' `title`s (as the variants' own, D167); `nameKey` stays for the texts that speak of the class
export const WEAPONS = {
  pistol: {
    id: 'pistol', nameKey: 'weapon.pistol', title: 'GLOCK 17', cls: 'pistol', gun: 'pistol', ammo: 'pistol',
    damage: 22, fireInterval: 0.3, magazineSize: 12, reloadDuration: 1.6, range: 560, // D83: 1.3 → 1.6 s (a calmer reload, user)
    projectileSpeed: 1000, spreadAngle: 1.5, pelletsPerShot: 1, critChance: 0, critMultiplier: 1.5, penetrationCount: 0,
    noise: 520, reserve: 36, reserveMax: 60,
  },
  smg: {
    id: 'smg', nameKey: 'weapon.smg', title: 'MP5', cls: 'smg', gun: 'smg', ammo: 'rifle',
    damage: 13.2, fireInterval: 0.085, magazineSize: 30, reloadDuration: 1.8, range: 480,
    projectileSpeed: 1050, spreadAngle: 6, pelletsPerShot: 1, critChance: 0, critMultiplier: 1.5, penetrationCount: 0,
    noise: 560, reserve: 60, reserveMax: 120,
  },
  // D88 (user request): the M4A1 — taken in the training ground (and later levels); slower than the SMG, harder hitting,
  // more accurate, further
  rifle: {
    id: 'rifle', nameKey: 'weapon.rifle', title: 'M4A1', cls: 'rifle', gun: 'rifle', ammo: 'rifle',
    damage: 19, fireInterval: 0.12, magazineSize: 30, reloadDuration: 2.0, range: 620,
    projectileSpeed: 1150, spreadAngle: 2.5, pelletsPerShot: 1, critChance: 0, critMultiplier: 1.5, penetrationCount: 0,
    noise: 620, reserve: 60, reserveMax: 120,
  },
  // D85 stealth only (NEW GAME.docx asset list): quiet (heard at 140 instead of 520); a shot at an unaware enemy
  // does ×sneakMult. D87 (user: stealth was "just kill everyone"): ×3 → ×2.5 — one shot fells only a thug (55, a side
  // hit 46.8 ≥ 45); a gunman (60) survives it and raises the alarm. D88 (user): 5 in the magazine + 5 in reserve
  pistol_sd: {
    id: 'pistol_sd', nameKey: 'weapon.pistol_sd', title: 'GLOCK 17 SD', cls: 'pistol', gun: 'pistol', ammo: 'pistol',
    damage: 22, fireInterval: 0.45, magazineSize: 5, reloadDuration: 1.6, range: 420,
    projectileSpeed: 950, spreadAngle: 1.5, pelletsPerShot: 1, critChance: 0, critMultiplier: 1.5, penetrationCount: 0,
    noise: 140, sneakMult: 2.5, reserve: 5, reserveMax: 15,
  },
  // D148 (user-approved roster: the sniper rifle — picked up only, level 3's watch tower): one heavy shot, far, slow;
  // its own rounds (none on the bodies — only from the tower's case)
  sniper: {
    id: 'sniper', nameKey: 'weapon.sniper', title: 'M24', cls: 'sniper', gun: 'rifle', model: 'sniper', ammo: 'sniper',
    damage: 95, fireInterval: 1.15, magazineSize: 5, reloadDuration: 2.6, range: 1500,
    projectileSpeed: 2400, spreadAngle: 0.3, pelletsPerShot: 1, critChance: 0, critMultiplier: 1.5, penetrationCount: 0,
    noise: 900, reserve: 15, reserveMax: 20,
  },
  // D165 (user-approved roster, LEVELS_EE_D163.md: level 5's garage): the pump shotgun — 7 pellets in a 10° cone, short
  // (260): close up all of them hit (≈ 63 — a man down), further fewer; its own shells (the shotgunners drop them)
  shotgun: {
    id: 'shotgun', nameKey: 'weapon.shotgun', title: 'REMINGTON 870', cls: 'shotgun', gun: 'rifle', model: 'shotgunPump', ammo: 'shells',
    damage: 9, fireInterval: 0.85, magazineSize: 6, reloadDuration: 2.4, range: 260,
    projectileSpeed: 950, spreadAngle: 10, pelletsPerShot: 7, critChance: 0, critMultiplier: 1.5, penetrationCount: 0,
    noise: 700, reserve: 12, reserveMax: 30,
  },
  // D167 (user: guns drop from the enemies as in shooters — about 20 different ones, each its own): the variants of the
  // five classes (`cls`), each with its own numbers round its class's gun; the 3D model is the class's (`gun`; D207: its
  // own `model` once the user's sheet came — data/humanModels.js GUN_MODELS), the icon its own (data/icons.js — the class's until the user's art comes), the sounds its `base`'s. `title` — a maker's
  // name, the same in every language (the classes' first guns keep their translated names).
  pistol_heavy: {
    id: 'pistol_heavy', title: 'BULLDOG .44', cls: 'pistol', base: 'pistol', gun: 'pistol', ammo: 'pistol',
    damage: 34, fireInterval: 0.5, magazineSize: 7, reloadDuration: 1.9, range: 600,
    projectileSpeed: 1050, spreadAngle: 2, pelletsPerShot: 1, critChance: 0, critMultiplier: 1.5, penetrationCount: 0,
    noise: 640, reserve: 21, reserveMax: 42,
  },
  pistol_auto: {
    id: 'pistol_auto', title: 'VIPER MP-18', cls: 'pistol', base: 'pistol', gun: 'pistol', ammo: 'pistol',
    damage: 14, fireInterval: 0.11, magazineSize: 18, reloadDuration: 1.5, range: 440,
    projectileSpeed: 950, spreadAngle: 5, pelletsPerShot: 1, critChance: 0, critMultiplier: 1.5, penetrationCount: 0,
    noise: 540, reserve: 36, reserveMax: 72,
  },
  pistol_compact: {
    id: 'pistol_compact', title: 'SPARROW C-7', cls: 'pistol', base: 'pistol', gun: 'pistol', ammo: 'pistol',
    damage: 19, fireInterval: 0.24, magazineSize: 15, reloadDuration: 1.3, range: 500,
    projectileSpeed: 1000, spreadAngle: 2.2, pelletsPerShot: 1, critChance: 0, critMultiplier: 1.5, penetrationCount: 0,
    noise: 500, reserve: 45, reserveMax: 75,
  },
  smg_fast: {
    id: 'smg_fast', title: 'VORTEX V9', cls: 'smg', base: 'smg', gun: 'smg', ammo: 'rifle',
    damage: 11, fireInterval: 0.065, magazineSize: 32, reloadDuration: 1.9, range: 450,
    projectileSpeed: 1050, spreadAngle: 7, pelletsPerShot: 1, critChance: 0, critMultiplier: 1.5, penetrationCount: 0,
    noise: 560, reserve: 64, reserveMax: 128,
  },
  smg_heavy: {
    id: 'smg_heavy', title: 'MAULER UMX-45', cls: 'smg', base: 'smg', gun: 'smg', ammo: 'rifle',
    damage: 16.5, fireInterval: 0.11, magazineSize: 25, reloadDuration: 2.0, range: 500,
    projectileSpeed: 1000, spreadAngle: 5, pelletsPerShot: 1, critChance: 0, critMultiplier: 1.5, penetrationCount: 0,
    noise: 580, reserve: 50, reserveMax: 100,
  },
  smg_pdw: {
    id: 'smg_pdw', title: 'KITE PDW', cls: 'smg', base: 'smg', gun: 'smg', ammo: 'rifle',
    damage: 12.5, fireInterval: 0.075, magazineSize: 40, reloadDuration: 2.1, range: 460,
    projectileSpeed: 1100, spreadAngle: 6.5, pelletsPerShot: 1, critChance: 0, critMultiplier: 1.5, penetrationCount: 0,
    noise: 550, reserve: 80, reserveMax: 120,
  },
  rifle_ak: {
    id: 'rifle_ak', title: 'STEPPE AKR-74', cls: 'rifle', base: 'rifle', gun: 'rifle', model: 'rifleAk', ammo: 'rifle',
    damage: 23, fireInterval: 0.13, magazineSize: 30, reloadDuration: 2.2, range: 600,
    projectileSpeed: 1100, spreadAngle: 4, pelletsPerShot: 1, critChance: 0, critMultiplier: 1.5, penetrationCount: 0,
    noise: 640, reserve: 60, reserveMax: 120,
  },
  rifle_battle: {
    id: 'rifle_battle', title: 'RANGER G3', cls: 'rifle', base: 'rifle', gun: 'rifle', ammo: 'rifle',
    damage: 30, fireInterval: 0.2, magazineSize: 20, reloadDuration: 2.4, range: 700,
    projectileSpeed: 1250, spreadAngle: 1.8, pelletsPerShot: 1, critChance: 0, critMultiplier: 1.5, penetrationCount: 0,
    noise: 680, reserve: 40, reserveMax: 80,
  },
  rifle_carbine: {
    id: 'rifle_carbine', title: 'FOX C-8', cls: 'rifle', base: 'rifle', gun: 'rifle', model: 'rifleCarbine', ammo: 'rifle',
    damage: 17, fireInterval: 0.1, magazineSize: 30, reloadDuration: 1.8, range: 560,
    projectileSpeed: 1100, spreadAngle: 3, pelletsPerShot: 1, critChance: 0, critMultiplier: 1.5, penetrationCount: 0,
    noise: 600, reserve: 60, reserveMax: 120,
  },
  lmg: {
    id: 'lmg', title: 'GRINDER LMG-90', cls: 'rifle', base: 'rifle', gun: 'rifle', ammo: 'rifle',
    damage: 18, fireInterval: 0.095, magazineSize: 60, reloadDuration: 3.6, range: 620,
    projectileSpeed: 1100, spreadAngle: 6, pelletsPerShot: 1, critChance: 0, critMultiplier: 1.5, penetrationCount: 0,
    noise: 700, reserve: 60, reserveMax: 180,
  },
  shotgun_auto: {
    id: 'shotgun_auto', title: 'BRUTE AS-12', cls: 'shotgun', base: 'shotgun', gun: 'rifle', model: 'shotgunAuto', ammo: 'shells',
    damage: 8, fireInterval: 0.35, magazineSize: 8, reloadDuration: 2.8, range: 240,
    projectileSpeed: 950, spreadAngle: 12, pelletsPerShot: 6, critChance: 0, critMultiplier: 1.5, penetrationCount: 0,
    noise: 720, reserve: 16, reserveMax: 32,
  },
  shotgun_double: {
    id: 'shotgun_double', title: 'COACHMAN DB-2', cls: 'shotgun', base: 'shotgun', gun: 'rifle', model: 'shotgunDouble', ammo: 'shells',
    damage: 9, fireInterval: 0.25, magazineSize: 2, reloadDuration: 2.0, range: 220,
    projectileSpeed: 950, spreadAngle: 13, pelletsPerShot: 9, critChance: 0, critMultiplier: 1.5, penetrationCount: 0,
    noise: 740, reserve: 12, reserveMax: 24,
  },
  sniper_dmr: {
    id: 'sniper_dmr', title: 'MARKSMAN DMR-14', cls: 'sniper', base: 'sniper', gun: 'rifle', model: 'sniper', ammo: 'sniper',
    damage: 60, fireInterval: 0.45, magazineSize: 10, reloadDuration: 2.4, range: 1200,
    projectileSpeed: 2200, spreadAngle: 0.6, pelletsPerShot: 1, critChance: 0, critMultiplier: 1.5, penetrationCount: 0,
    noise: 820, reserve: 20, reserveMax: 30,
  },
  sniper_heavy: {
    id: 'sniper_heavy', title: 'ANVIL AM-50', cls: 'sniper', base: 'sniper', gun: 'rifle', model: 'sniper', ammo: 'sniper',
    damage: 140, fireInterval: 1.6, magazineSize: 4, reloadDuration: 3.2, range: 1800,
    projectileSpeed: 2600, spreadAngle: 0.25, pelletsPerShot: 1, critChance: 0, critMultiplier: 1.5, penetrationCount: 1, // (through one man)
    noise: 1100, reserve: 8, reserveMax: 12,
  },
  // --- enemies (shoot at the hero; damage per bullet)
  enemy_pistol: {
    id: 'enemy_pistol', gun: 'pistol', hostile: true, drops: 'pistol',
    damage: 5.25, fireInterval: 0.55, burst: 1, magazineSize: 10, reloadDuration: 1.7, range: 520,
    projectileSpeed: 650, spreadAngle: 7, pelletsPerShot: 1, critChance: 0, critMultiplier: 1, penetrationCount: 0,
  },
  enemy_rifle: {
    id: 'enemy_rifle', gun: 'rifle', hostile: true, drops: 'rifle',
    damage: 3.75, fireInterval: 0.11, burst: 3, magazineSize: 24, reloadDuration: 2.0, range: 560,
    projectileSpeed: 720, spreadAngle: 8, pelletsPerShot: 1, critChance: 0, critMultiplier: 1, penetrationCount: 0,
  },
  enemy_heavy: {
    id: 'enemy_heavy', gun: 'rifle', hostile: true, drops: 'rifle',
    damage: 4.5, fireInterval: 0.1, burst: 5, magazineSize: 40, reloadDuration: 2.4, range: 560,
    projectileSpeed: 720, spreadAngle: 9, pelletsPerShot: 1, critChance: 0, critMultiplier: 1, penetrationCount: 0,
  },
  // D165: the garage's shotgunners (level 5) — 6 pellets, close
  enemy_shotgun: {
    id: 'enemy_shotgun', gun: 'rifle', model: 'shotgunPump', hostile: true, drops: 'shells',
    damage: 2.6, fireInterval: 1.15, burst: 1, magazineSize: 6, reloadDuration: 2.6, range: 260,
    projectileSpeed: 700, spreadAngle: 12, pelletsPerShot: 6, critChance: 0, critMultiplier: 1, penetrationCount: 0,
  },
  // D148: the crane sniper (level 3) — after his laser has held on the hero (data/humans.js sniper); fast, hard, rare
  enemy_sniper: {
    id: 'enemy_sniper', gun: 'rifle', model: 'sniper', hostile: true, drops: null,
    damage: 34, fireInterval: 1.6, burst: 1, magazineSize: 5, reloadDuration: 2.5, range: 1700,
    projectileSpeed: 2600, spreadAngle: 0.4, pelletsPerShot: 1, critChance: 0, critMultiplier: 1, penetrationCount: 0,
  },
  // D210 (BOSS_D167.md): the "Shadows" — Elliot's men (the platform, the lighthouse): a rifle a little harder than the
  // cleaners'; the bosses' guns (data/bosses.js). Varga's machine gun — one long burst empties it: the reload is his
  // open window. Elliot's three: the bolt rifle on the gallery (the lighthouse's beam shows him the hero), the SMG in the
  // dark, the shotgun in the lamp room.
  enemy_shadow: {
    id: 'enemy_shadow', gun: 'rifle', hostile: true, drops: 'rifle',
    damage: 4.5, fireInterval: 0.11, burst: 3, magazineSize: 27, reloadDuration: 2.0, range: 600,
    projectileSpeed: 760, spreadAngle: 7, pelletsPerShot: 1, critChance: 0, critMultiplier: 1, penetrationCount: 0,
  },
  boss_lmg: {
    id: 'boss_lmg', gun: 'rifle', hostile: true, drops: 'rifle',
    damage: 3.4, fireInterval: 0.09, burst: 14, magazineSize: 14, reloadDuration: 2.2, range: 620,
    projectileSpeed: 760, spreadAngle: 9, pelletsPerShot: 1, critChance: 0, critMultiplier: 1, penetrationCount: 0,
  },
  boss_sniper: {
    id: 'boss_sniper', gun: 'rifle', model: 'sniper', hostile: true, drops: null,
    damage: 30, fireInterval: 1.6, burst: 1, magazineSize: 99, reloadDuration: 2.5, range: 1900,
    projectileSpeed: 2600, spreadAngle: 0.4, pelletsPerShot: 1, critChance: 0, critMultiplier: 1, penetrationCount: 0,
  },
  boss_smg: {
    id: 'boss_smg', gun: 'smg', hostile: true, drops: null,
    damage: 5, fireInterval: 0.1, burst: 4, magazineSize: 24, reloadDuration: 1.8, range: 420,
    projectileSpeed: 720, spreadAngle: 8, pelletsPerShot: 1, critChance: 0, critMultiplier: 1, penetrationCount: 0,
  },
  boss_shotgun: {
    id: 'boss_shotgun', gun: 'rifle', model: 'shotgunAuto', hostile: true, drops: null,
    damage: 3.2, fireInterval: 0.95, burst: 1, magazineSize: 5, reloadDuration: 2.3, range: 260,
    projectileSpeed: 700, spreadAngle: 12, pelletsPerShot: 6, critChance: 0, critMultiplier: 1, penetrationCount: 0,
  },
};

/**
 * D167 (user): the hero carries two guns — slot 1 a pistol (any of them), slot 2 one other gun of any class. A gun found
 * goes to its slot; that slot taken by another gun — they are swapped (the old one stays where the new one lay).
 */
export const HERO_SLOTS = 2;
export const slotOf = (id) => (WEAPONS[id] && WEAPONS[id].gun === 'pistol' ? 0 : 1);
/** Every gun the hero can hold (not the enemies'). */
export const HERO_WEAPONS = Object.keys(WEAPONS).filter((id) => !WEAPONS[id].hostile);

/**
 * D88 (user request): rounds on a dead enemy, by the class of his gun (`drops`): pistol rounds 5–12, rifle rounds
 * 10–15 (the SMG and the M4A1 take them). Taken by walking over the body — into the carried gun of that class (the one
 * in the hands first), up to its reserveMax; what does not fit stays on the body.
 */
export const AMMO_DROPS = { pistol: [4, 9], rifle: [7, 13], shells: [2, 4], sniper: [2, 3] }; // (D165: shells; D167: a little less, never a round number — weaponDrop)

/**
 * D167 (user): the gun a dead enemy leaves, by the gun he held: one of these, picked by the run's seeded RNG. Taken
 * (E on his body) it comes with part of a magazine and a few rounds; the same gun as the hero's — only its rounds.
 */
export const DROP_POOLS = {
  enemy_pistol: ['pistol', 'pistol_compact', 'pistol_heavy', 'pistol_auto'],
  enemy_rifle: ['rifle', 'rifle_ak', 'rifle_carbine', 'rifle_battle', 'smg', 'smg_fast', 'smg_heavy', 'smg_pdw'],
  enemy_heavy: ['lmg', 'rifle_battle', 'rifle_ak'],
  enemy_shotgun: ['shotgun', 'shotgun_auto', 'shotgun_double'],
  enemy_shadow: ['rifle_battle', 'lmg', 'rifle_carbine', 'sniper_dmr'], // D210: Elliot's men carry the best (BOSS_D167.md)
  boss_lmg: ['lmg'],
};

/** D167: rounds a pick of a drop gives — in the class's range, never a multiple of 5 (11, 13, 19… not 10, 15, 20). */
export function ammoRoll(ammo, rng) {
  const R = AMMO_DROPS[ammo];
  if (!R) return 0;
  const ok = [];
  for (let n = R[0]; n <= R[1]; n++) if (n % 5) ok.push(n);
  return ok.length ? ok[Math.floor(rng.next() * ok.length) % ok.length] : R[0];
}

/**
 * D204 (user: "the guns' sounds kept — each sound fixed to its gun: the enemy's pistol sounded one way, the same pistol
 * taken from him another"): the gun an enemy carries is known from his spawn (`key` — his spawn's stable number): he
 * fires with its sound and drops it.
 */
export function carriedGun(enemyWeaponId, key) {
  const pool = DROP_POOLS[enemyWeaponId];
  if (!pool || !pool.length) return null;
  let h = (key | 0) ^ 0x9e3779b9; h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); h ^= h >>> 16;
  return pool[(h >>> 0) % pool.length];
}

/**
 * D216 (user: "the enemy's gun was a MARKSMAN DMR-14 yet he fired it like an automatic — its sound too; taken, it was
 * the sniper rifle"): how each gun fires — 'auto' (bursts at its own rate), 'semi' (single aimed shots), 'pump' / 'bolt'
 * (one, then its action worked), 'double' (both barrels, then the reload).
 */
export const FIRE_MODE = {
  pistol: 'semi', pistol_sd: 'semi', pistol_heavy: 'semi', pistol_compact: 'semi', pistol_auto: 'auto',
  smg: 'auto', smg_fast: 'auto', smg_heavy: 'auto', smg_pdw: 'auto',
  rifle: 'auto', rifle_ak: 'auto', rifle_carbine: 'auto', rifle_battle: 'auto', lmg: 'auto',
  shotgun: 'pump', shotgun_auto: 'semi', shotgun_double: 'double',
  sniper: 'bolt', sniper_dmr: 'semi', sniper_heavy: 'bolt',
};
/** …an enemy's pace with it: semi — s between aimed shots at least; pump / bolt — its action at least; double — between the barrels. */
export const ENEMY_PACE = { semi: 0.45, pump: 1.0, bolt: 1.4, double: 0.22, autoBurst: 3, burstPause: 1.0 };

const _enemyGuns = new Map();
/**
 * D216: an enemy's gun as he fires the one he carries (`carried` — data/weapons.js id, his drop): its mode, its rhythm,
 * its pellets, its magazine and reload — his class's damage per second kept (the balance is his class's: the damage of
 * a shot scaled to it), his class's range, accuracy and bullet speed (dodgeable as before). The id stays the class's.
 */
export function enemyGunStats(cls, carried) {
  const W = WEAPONS[carried], mode = FIRE_MODE[carried];
  if (!cls || !W || !mode || W.hostile || /^boss_/.test(cls.id)) return cls; // (a boss keeps his fight's pattern: Varga's whole belt, then his window)
  const key = `${cls.id}|${carried}|${cls.damage}`;
  if (_enemyGuns.has(key)) return _enemyGuns.get(key);
  const P = ENEMY_PACE;
  // a gun's damage per second over its whole cycle: its bursts (spaced, then a pause), its magazine, its reload
  const dps = (dmg, pel, burst, fi, mag, reload) => {
    const pause = burst > 1 ? P.burstPause : fi * 1.2, cycle = (burst - 1) * fi + pause;
    return (mag * dmg * pel) / ((mag / burst) * cycle + reload);
  };
  const clsBurst = cls.burst || 1, target = dps(cls.damage, Math.max(1, cls.pelletsPerShot | 0), clsBurst, cls.fireInterval, cls.magazineSize, cls.reloadDuration);
  let burst = 1, fi;
  if (mode === 'auto') { burst = Math.max(clsBurst, P.autoBurst); fi = W.fireInterval; }
  else if (mode === 'double') { burst = 2; fi = P.double; }
  else fi = Math.max(P[mode], W.fireInterval * (mode === 'semi' ? 2 : 1.3));
  const pel = Math.max(1, W.pelletsPerShot | 0), mag = mode === 'double' ? 2 : Math.max(burst, W.magazineSize), reload = W.reloadDuration;
  const unit = dps(1, pel, burst, fi, mag, reload);
  const out = Object.freeze({
    ...cls, burst, fireInterval: fi, pelletsPerShot: pel, magazineSize: mag, reloadDuration: reload,
    damage: unit > 0 ? target / unit : cls.damage, spreadAngle: pel > 1 ? Math.max(cls.spreadAngle, W.spreadAngle) : cls.spreadAngle,
    carried, fire: mode,
  });
  _enemyGuns.set(key, out);
  return out;
}

/** D167: what an enemy with this gun drops → { id, ammo (in the magazine), reserve } or null (D204: `carried` — his own gun). */
export function weaponDrop(enemyWeaponId, rng, carried = null) {
  const pool = DROP_POOLS[enemyWeaponId];
  if (!pool || !pool.length) return null;
  const roll = pool[Math.floor(rng.next() * pool.length) % pool.length], id = carried && pool.includes(carried) ? carried : roll, W = WEAPONS[id];
  const ammo = Math.max(1, Math.round(W.magazineSize * (0.4 + 0.6 * rng.next())));
  return { id, ammo, reserve: ammoRoll(W.ammo, rng) };
}

/** D167: the name a gun is shown by — its maker's name, else its class's translated name (T: i18n). */
export const weaponTitle = (id, T) => { const W = WEAPONS[id]; return !W ? '' : W.title || T(W.nameKey); };

export const getWeapon = (id) => WEAPONS[id] || null;
