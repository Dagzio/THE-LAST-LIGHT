// KILL LIST (D78): armed human enemies. Location 1 (office) — the terrorists who took the floor. One user model for all
// of them (assets/models/enemy.glb); the types differ by weapon, stats, a tint and a size. Police / SWAT / guards of the
// later locations are added here as new types (their own models when the user provides them).
// Speeds in units/s (the hero runs 95), view in units / degrees, times in s.

// D97 (user): the enemies notice the hero 20 % closer (view range × 0.8: 430 → 344, 470 → 376, 450 → 360)
export const HUMAN_TYPES = {
  thug: {
    id: 'thug', nameKey: 'enemy.thug', model: 'enemy', weapon: 'enemy_pistol',
    hp: 45, armor: 0, radius: 15, scale: 1,
    speed: { patrol: 30, combat: 76 },
    view: { range: 344, fov: 120, near: 80 },   // near: noticed at any angle this close
    reaction: 0.6,                              // s from first sight to the first shot
    keepRange: 220,                             // likes to fight from about here
    tint: 0xffffff,
  },
  gunman: {
    id: 'gunman', nameKey: 'enemy.gunman', model: 'enemy', weapon: 'enemy_rifle',
    hp: 60, armor: 0, radius: 15, scale: 1,
    speed: { patrol: 30, combat: 70 },
    view: { range: 376, fov: 110, near: 80 },
    reaction: 0.65,
    keepRange: 280,
    tint: 0xc9d2e0,
  },
  heavy: {
    id: 'heavy', nameKey: 'enemy.heavy', model: 'enemy', weapon: 'enemy_heavy',
    hp: 150, armor: 2, radius: 17, scale: 1.08,
    speed: { patrol: 26, combat: 54 },
    view: { range: 360, fov: 110, near: 90 },
    reaction: 0.5,
    keepRange: 200,
    tint: 0x8c8f96,
  },
  // D148 (Marseille, levels 2–3 — STORY_DESIGN_D133.md §6): Vance's "cleaners", each type its own model (the user's
  // NEW/enemies). flashlight — a torch on the gun (presentation: a light cone ahead of him); the shield trooper
  // (D149, user: the frontal block left no way to kill him) — no block, the toughest of them all (hp + armour);
  // sniper — he never moves, aims `aim` s along a visible laser (lost sight: the aim falls back), then fires
  cleaner: {
    id: 'cleaner', nameKey: 'enemy.cleaner', model: 'cleaner', weapon: 'enemy_pistol',
    hp: 50, armor: 0, radius: 15, scale: 1,
    speed: { patrol: 30, combat: 78 },
    view: { range: 350, fov: 115, near: 80 },
    reaction: 0.55, keepRange: 220, tint: 0xffffff, flashlight: true,
  },
  // D165 (level 5's garage): a shotgunner — closes in to fire. D169: his own model (the user's europe-shotgunner)
  shotgunner: {
    id: 'shotgunner', nameKey: 'enemy.shotgunner', model: 'shotgunnerEE', weapon: 'enemy_shotgun',
    hp: 60, armor: 0, radius: 15, scale: 1,
    speed: { patrol: 30, combat: 84 },
    view: { range: 340, fov: 110, near: 80 },
    reaction: 0.55, keepRange: 120, tint: 0xffffff, flashlight: true,
  },
  assaulter: {
    id: 'assaulter', nameKey: 'enemy.assaulter', model: 'assaulter', weapon: 'enemy_rifle',
    hp: 70, armor: 0, radius: 15, scale: 1,
    speed: { patrol: 30, combat: 72 },
    view: { range: 376, fov: 110, near: 80 },
    reaction: 0.6, keepRange: 270, tint: 0xffffff, flashlight: true,
  },
  shield: {
    id: 'shield', nameKey: 'enemy.shield', model: 'shieldTrooper', weapon: 'enemy_pistol',
    hp: 230, armor: 3, radius: 17, scale: 1,
    speed: { patrol: 26, combat: 50 },
    view: { range: 340, fov: 110, near: 80 },
    reaction: 0.6, keepRange: 150, tint: 0xffffff,
  },
  sniper: {
    id: 'sniper', nameKey: 'enemy.sniper', model: 'sniper', weapon: 'enemy_sniper',
    hp: 40, armor: 0, radius: 15, scale: 1,
    speed: { patrol: 0, combat: 0 },
    view: { range: 1500, fov: 360, near: 0 },
    reaction: 0, keepRange: 0, tint: 0xffffff,
    sniper: { aim: 1.9, after: 1.6, lose: 0.6 }, // s of aim before the shot / pause after it / the aim falls back ×this per s of no sight
  },
  // D169 (Eastern Europe, LEVELS_EE_D163.md): Corvin's people, each its own model. The mercenary — the patrols (a rifle /
  // an SMG); the machine gunner — armoured, slow, a long burst; the enforcer ("бык") — a big man, tough, closes in;
  // the bodyguard — level 5's house. Mirek (level 4, the programmer: unarmed, busy at the wagons — never an enemy)
  mercenary: {
    id: 'mercenary', nameKey: 'enemy.mercenary', model: 'mercenary', weapon: 'enemy_rifle',
    hp: 65, armor: 0, radius: 15, scale: 1,
    speed: { patrol: 30, combat: 74 },
    view: { range: 360, fov: 110, near: 80 },
    reaction: 0.6, keepRange: 260, tint: 0xffffff, flashlight: true,
  },
  gunner: {
    id: 'gunner', nameKey: 'enemy.gunner', model: 'gunner', weapon: 'enemy_heavy',
    hp: 150, armor: 2, radius: 16, scale: 1,
    speed: { patrol: 26, combat: 54 },
    view: { range: 360, fov: 110, near: 90 },
    reaction: 0.5, keepRange: 220, tint: 0xffffff,
  },
  enforcer: {
    id: 'enforcer', nameKey: 'enemy.enforcer', model: 'enforcer', weapon: 'enemy_pistol',
    hp: 130, armor: 1, radius: 17, scale: 1,
    speed: { patrol: 28, combat: 70 },
    view: { range: 330, fov: 110, near: 80 },
    reaction: 0.6, keepRange: 160, tint: 0xffffff,
  },
  bodyguard: {
    id: 'bodyguard', nameKey: 'enemy.bodyguard', model: 'bodyguard', weapon: 'enemy_rifle',
    hp: 80, armor: 1, radius: 15, scale: 1,
    speed: { patrol: 30, combat: 74 },
    view: { range: 370, fov: 115, near: 80 },
    reaction: 0.5, keepRange: 240, tint: 0xffffff,
  },
  mirek: {
    id: 'mirek', nameKey: 'enemy.mirek', model: 'mirek', weapon: 'enemy_pistol', unarmed: true,
    hp: 40, armor: 0, radius: 15, scale: 1, speed: { patrol: 26, combat: 62 }, view: { range: 0, fov: 0, near: 0 }, // (D173: he walks his work, runs to hide — blind: never an alarm)
    reaction: 1, keepRange: 0, tint: 0xffffff,
  },
  corvin: {
    id: 'corvin', nameKey: 'enemy.corvin', model: 'corvin', weapon: 'enemy_pistol', unarmed: true,
    hp: 60, armor: 0, radius: 15, scale: 1,
    speed: { patrol: 26, combat: 60 },
    view: { range: 300, fov: 110, near: 70 },
    reaction: 0.8, keepRange: 400, tint: 0xffffff,
  },
  // D176 (Istanbul, level 6 — STORY_DESIGN_D133.md §6): the courier's people, each the user's own model. The courier's man
  // — a pistol (the bazaar's lookouts; in the cistern with a torch on his gun: the spawn's `torch`); the rifleman — a rifle,
  // a torch, the ambush's backbone. Sokol (the courier) — walks his way through the bazaar (MissionTasks 'tail'): his
  // own eyes are the tail's, never the guards' (no alarm of his own); D206: his own model (the user's). The passers-by
  // of the bazaar — civilians (D173: they never see, they take fright and hide; D199: Istanbul's own, data/humanModels.js)
  courierMan: {
    id: 'courierMan', nameKey: 'enemy.courierMan', model: 'courierMan', weapon: 'enemy_pistol',
    hp: 55, armor: 0, radius: 15, scale: 1,
    speed: { patrol: 30, combat: 78 },
    view: { range: 350, fov: 115, near: 80 },
    reaction: 0.55, keepRange: 220, tint: 0xffffff,
  },
  rifleman: {
    id: 'rifleman', nameKey: 'enemy.rifleman', model: 'rifleman', weapon: 'enemy_rifle',
    hp: 70, armor: 0, radius: 15, scale: 1,
    speed: { patrol: 30, combat: 72 },
    view: { range: 370, fov: 110, near: 80 },
    reaction: 0.6, keepRange: 270, tint: 0xffffff, flashlight: true,
  },
  courier: {
    id: 'courier', nameKey: 'enemy.courier', model: 'sokol', weapon: 'enemy_pistol', unarmed: true, // (D206: his own model)
    hp: 50, armor: 0, radius: 15, scale: 1, speed: { patrol: 34, combat: 70 }, view: { range: 0, fov: 0, near: 0 },
    reaction: 1, keepRange: 0, tint: 0xffffff,
  },
  passerA: {
    id: 'passerA', nameKey: 'enemy.passer', model: 'passerIstA', weapon: 'enemy_pistol', unarmed: true, // (D199: Istanbul's own)
    hp: 30, armor: 0, radius: 14, scale: 1, speed: { patrol: 28, combat: 70 }, view: { range: 0, fov: 0, near: 0 },
    reaction: 1, keepRange: 0, tint: 0xffffff,
  },
  passerB: {
    id: 'passerB', nameKey: 'enemy.passer', model: 'passerIstB', weapon: 'enemy_pistol', unarmed: true,
    hp: 30, armor: 0, radius: 14, scale: 1, speed: { patrol: 28, combat: 70 }, view: { range: 0, fov: 0, near: 0 },
    reaction: 1, keepRange: 0, tint: 0xffffff,
  },
  passerC: {
    id: 'passerC', nameKey: 'enemy.passer', model: 'passerIstC', weapon: 'enemy_pistol', unarmed: true,
    hp: 30, armor: 0, radius: 14, scale: 1, speed: { patrol: 26, combat: 66 }, view: { range: 0, fov: 0, near: 0 },
    reaction: 1, keepRange: 0, tint: 0xffffff,
  },
  passerD: {
    id: 'passerD', nameKey: 'enemy.passer', model: 'passerIstD', weapon: 'enemy_pistol', unarmed: true, // D199
    hp: 30, armor: 0, radius: 14, scale: 1, speed: { patrol: 27, combat: 68 }, view: { range: 0, fov: 0, near: 0 },
    reaction: 1, keepRange: 0, tint: 0xffffff,
  },
  passerE: {
    id: 'passerE', nameKey: 'enemy.passer', model: 'passerIstE', weapon: 'enemy_pistol', unarmed: true, // D199
    hp: 30, armor: 0, radius: 14, scale: 1, speed: { patrol: 24, combat: 60 }, view: { range: 0, fov: 0, near: 0 },
    reaction: 1, keepRange: 0, tint: 0xffffff,
  },
  // D177 (Istanbul, level 8 — the chase): Vance's cleaners after the car — a biker (the cleaner's model, crouched on his
  // bike), an SUV's gunner (the assaulter's, standing in its roof; his health — the SUV's: down, it is a wreck); the
  // station's own people (level 7; at its gate in level 8): the agent on night duty, the tactical agent
  biker: {
    id: 'biker', nameKey: 'enemy.biker', model: 'cleaner', weapon: 'enemy_pistol',
    hp: 45, armor: 0, radius: 18, scale: 1, speed: { patrol: 0, combat: 0 },
    view: { range: 760, fov: 360, near: 0 }, reaction: 0.7, keepRange: 0, tint: 0xffffff,
  },
  suvGunner: {
    id: 'suvGunner', nameKey: 'enemy.suvGunner', model: 'assaulter', weapon: 'enemy_rifle',
    hp: 190, armor: 1, radius: 34, scale: 1, speed: { patrol: 0, combat: 0 },
    view: { range: 760, fov: 360, near: 0 }, reaction: 0.8, keepRange: 0, tint: 0xffffff,
  },
  stationAgent: {
    id: 'stationAgent', nameKey: 'enemy.stationAgent', model: 'stationAgent', weapon: 'enemy_pistol',
    hp: 55, armor: 0, radius: 15, scale: 1, speed: { patrol: 30, combat: 76 },
    view: { range: 360, fov: 115, near: 80 }, reaction: 0.6, keepRange: 220, tint: 0xffffff,
  },
  tacticalAgent: {
    id: 'tacticalAgent', nameKey: 'enemy.tacticalAgent', model: 'tacticalAgent', weapon: 'enemy_rifle',
    hp: 75, armor: 1, radius: 15, scale: 1, speed: { patrol: 30, combat: 74 },
    view: { range: 400, fov: 120, near: 80 }, reaction: 0.55, keepRange: 260, tint: 0xffffff,
  },
  // D197 (the Alps, levels 9–10 — STORY_DESIGN_D133.md §7): the villa's private security — the guard (black uniform; the
  // hero wears one in the reception), the officer (`checksPass`: he knows the faces — the uniform does not fool him up
  // close), the security chief (the private lift's key in his pocket — level 9's pickpocket); the auction's guests
  // (civilians). D199: the guard and the officer in the user's own models (NEW/enemies: Villa guard, Security officer);
  // the lab's guards are the response team's (Villa response guard). TODO the chief's and the guests' own models (now
  // Eastern Europe's Corvin, Istanbul's agent and Marseille's Moro, tinted)
  villaGuard: {
    id: 'villaGuard', nameKey: 'enemy.villaGuard', model: 'alpsGuard', weapon: 'enemy_pistol',
    hp: 60, armor: 0, radius: 15, scale: 1, speed: { patrol: 30, combat: 76 },
    view: { range: 360, fov: 115, near: 80 }, reaction: 0.6, keepRange: 230, tint: 0xffffff,
  },
  villaOfficer: {
    id: 'villaOfficer', nameKey: 'enemy.villaOfficer', model: 'alpsOfficer', weapon: 'enemy_pistol', checksPass: true,
    hp: 70, armor: 0, radius: 15, scale: 1, speed: { patrol: 32, combat: 76 },
    view: { range: 380, fov: 120, near: 90 }, reaction: 0.5, keepRange: 240, tint: 0xffffff,
  },
  // D199: the lab's and the burning villa's guards — the response team (the villa guard's numbers, its own model)
  responseGuard: {
    id: 'responseGuard', nameKey: 'enemy.responseGuard', model: 'alpsResponse', weapon: 'enemy_pistol',
    hp: 60, armor: 0, radius: 15, scale: 1, speed: { patrol: 30, combat: 76 },
    view: { range: 360, fov: 115, near: 80 }, reaction: 0.6, keepRange: 230, tint: 0xffffff,
  },
  villaChief: {
    id: 'villaChief', nameKey: 'enemy.villaChief', model: 'corvin', weapon: 'enemy_pistol', checksPass: true,
    hp: 80, armor: 0, radius: 15, scale: 1, speed: { patrol: 30, combat: 74 },
    view: { range: 360, fov: 110, near: 80 }, reaction: 0.55, keepRange: 240, tint: 0x9aa4b4,
  },
  guestA: {
    id: 'guestA', nameKey: 'enemy.guest', model: 'corvin', weapon: 'enemy_pistol', unarmed: true,
    hp: 30, armor: 0, radius: 14, scale: 1, speed: { patrol: 26, combat: 66 }, view: { range: 0, fov: 0, near: 0 },
    reaction: 1, keepRange: 0, tint: 0xfff0e0,
  },
  guestB: {
    id: 'guestB', nameKey: 'enemy.guest', model: 'stationAgent', weapon: 'enemy_pistol', unarmed: true,
    hp: 30, armor: 0, radius: 14, scale: 1, speed: { patrol: 26, combat: 66 }, view: { range: 0, fov: 0, near: 0 },
    reaction: 1, keepRange: 0, tint: 0x8a8090,
  },
  guestC: {
    id: 'guestC', nameKey: 'enemy.guest', model: 'moro', weapon: 'enemy_pistol', unarmed: true,
    hp: 30, armor: 0, radius: 14, scale: 1, speed: { patrol: 26, combat: 66 }, view: { range: 0, fov: 0, near: 0 },
    reaction: 1, keepRange: 0, tint: 0x9a8a9e,
  },
  // D148 (level 2): Moro, the department's man in Marseille — found dead in the safe flat (a body from the start).
  // D151: his own model (the user's NEW/enemies/marseille-moro.glb); D148 / D151 the dispatcher's too
  moro: {
    id: 'moro', nameKey: 'enemy.moro', model: 'moro', weapon: 'enemy_pistol', unarmed: true,
    hp: 1, armor: 0, radius: 15, scale: 1, speed: { patrol: 0, combat: 0 }, view: { range: 0, fov: 0, near: 0 },
    reaction: 1, keepRange: 0, tint: 0xffffff,
  },
  // D148 (level 3): the port's dispatcher — Corvin's man, unarmed; taken alive from behind (MissionTasks 'capture').
  // D150 (user: he got away too fast to catch): he runs slower than the hero (95) — an office man, not a runner
  dispatcher: {
    id: 'dispatcher', nameKey: 'enemy.dispatcher', model: 'dispatcher', weapon: 'enemy_pistol', unarmed: true,
    hp: 40, armor: 0, radius: 15, scale: 1,
    speed: { patrol: 28, combat: 64 },
    view: { range: 300, fov: 110, near: 70 },
    reaction: 0.7, keepRange: 400, tint: 0xffffff, // (D151: his own model — no tint)
  },
  // D210 (BOSS_D167.md, STORY_DESIGN_D133.md levels 11–13): Elliot's men — the "Shadows" (armour, the best guns, a torch);
  // Varga, their commander (the mini-boss of the platform's helipad); Elliot himself — one man, three types: a phase of
  // his fight puts the next one on him (systems/Boss.js). Their health is the boss's (data/bosses.js), not `hp`.
  // D212: the user's models (NEW/enemies/platform-*.glb) — the operator, the juggernaut, the marksman, the commander,
  // Elliot; no tint (their own colours).
  shadow: {
    id: 'shadow', nameKey: 'enemy.shadow', model: 'shadowOp', weapon: 'enemy_shadow',
    hp: 85, armor: 1, radius: 15, scale: 1,
    speed: { patrol: 30, combat: 76 },
    view: { range: 370, fov: 115, near: 85 },
    reaction: 0.5, keepRange: 260, tint: 0xffffff, flashlight: true,
  },
  // D212 (need.txt C11): Elliot's men on level 10's helipad — the mercenary's numbers in the Shadows' own look (the
  // user's operator model): the same men the platform is full of
  elliotMerc: {
    id: 'elliotMerc', nameKey: 'enemy.shadow', model: 'shadowOp', weapon: 'enemy_rifle',
    hp: 65, armor: 0, radius: 15, scale: 1,
    speed: { patrol: 30, combat: 74 },
    view: { range: 360, fov: 110, near: 80 },
    reaction: 0.6, keepRange: 260, tint: 0xffffff, flashlight: true,
  },
  // D212 (level 12's cabins: "Shadows in armour"): the juggernaut — slow, heavy armour, a machine gun; the marksman —
  // light, keeps his distance, sees further
  shadowHeavy: {
    id: 'shadowHeavy', nameKey: 'enemy.shadowHeavy', model: 'shadowHeavy', weapon: 'enemy_heavy',
    hp: 190, armor: 2, radius: 17, scale: 1.06,
    speed: { patrol: 24, combat: 50 },
    view: { range: 360, fov: 110, near: 90 },
    reaction: 0.55, keepRange: 210, tint: 0xffffff, flashlight: true,
  },
  shadowMarksman: {
    id: 'shadowMarksman', nameKey: 'enemy.shadowMarksman', model: 'shadowMarksman', weapon: 'enemy_shadow',
    hp: 70, armor: 0, radius: 15, scale: 1,
    speed: { patrol: 30, combat: 70 },
    view: { range: 470, fov: 100, near: 80 },
    reaction: 0.6, keepRange: 380, tint: 0xffffff, flashlight: true,
  },
  varga: {
    id: 'varga', nameKey: 'boss.varga', model: 'varga', weapon: 'boss_lmg',
    hp: 380, armor: 0, radius: 18, scale: 1.16,
    speed: { patrol: 26, combat: 50 },
    view: { range: 700, fov: 360, near: 200 },
    reaction: 0.6, keepRange: 230, tint: 0xffffff,
  },
  elliotSniper: {
    id: 'elliotSniper', nameKey: 'boss.elliot', model: 'elliot', weapon: 'boss_sniper',
    hp: 760, armor: 0, radius: 15, scale: 1,
    speed: { patrol: 0, combat: 0 },
    view: { range: 1900, fov: 360, near: 0 },
    reaction: 0, keepRange: 0, tint: 0xffffff,
    sniper: { aim: 1.2, after: 2.4, lose: 0.7 }, // (the beam lights a spot ~2 s: long enough for his shot)
  },
  elliotHunter: {
    id: 'elliotHunter', nameKey: 'boss.elliot', model: 'elliot', weapon: 'boss_smg',
    hp: 760, armor: 0, radius: 15, scale: 1,
    speed: { patrol: 40, combat: 92 },
    view: { range: 200, fov: 360, near: 200 }, // (his thermal sight: all round him, no further)
    reaction: 0.35, keepRange: 150, tint: 0xffffff,
  },
  elliotLens: {
    id: 'elliotLens', nameKey: 'boss.elliot', model: 'elliot', weapon: 'boss_shotgun',
    hp: 760, armor: 0, radius: 15, scale: 1,
    speed: { patrol: 40, combat: 74 },
    view: { range: 600, fov: 360, near: 200 },
    reaction: 0.4, keepRange: 250, tint: 0xffffff, // (he keeps the lamp room's width between them: his grenades need the room)
  },
};

/** How enemies think (systems/HumanAISystem.js). */
export const AI_TUNING = {
  thinkInterval: 0.1,        // s between perception checks (not every step: weak phones)
  // D126 (user: a hero in cover, barely showing, was spotted at once): in cover his body is checked at 5 points (the
  // middle, the shoulders, front / back) — partly hidden (`full` of them or fewer seen), an enemy needs
  // 1 / (rate × the part seen) s of sight to spot him (half seen ≈ 1.4 s); out of sight the glimpse fades (`fade` /s)
  coverSpot: { rate: 1.4, full: 0.99, fade: 0.8 },
  hearShot: 520,             // units: an unsuppressed shot is heard this far (half through walls)
  alertShare: 340,           // units: an enemy that spots the player alerts the others this close
  searchTime: 6,             // s an enemy searches the last known spot before going back
  loseSightGrace: 1.2,       // s an enemy keeps shooting at the spot after losing sight
  strafeEvery: [1.2, 2.4],   // s between strafe direction changes in a fight
  arriveDist: 14,            // units: a waypoint counts as reached
  burstPause: [0.7, 1.3],    // s between bursts (rifles)
  movingTargetSpread: 1.6,   // × spread when the player runs; × 2.5 while he rolls
  stuckTime: 1.5,            // s without progress → next waypoint / give up
  onScreenInset: 24,         // CSS px: D82 — an enemy shoots only when his whole body is this far inside the screen
};
