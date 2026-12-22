// KILL LIST (D78, 2026-11-16): the user's human models (Tripo, Mixamo skeleton, NEW/Office/models — copied unchanged,
// not compressed: user request) and the Mixamo animations converted offline by tools/convert-anims.mjs.
// Presentation data only. Frame of a character in the game: faces +X, up +Y, game units (1 m ≈ 30 units).
import { WEAPONS } from './weapons.js';

const DIR = 'assets/models/';

/** height — game units from the soles to the top of the head. */
export const HUMAN_MODELS = {
  hero: { file: `${DIR}hero.glb`, height: 56 },
  enemy: { file: `${DIR}enemy.glb`, height: 56 },
  // D89: the training ground's instructors / dummies (NEW/tutorial/models — the same Mixamo rig, the enemies' clips)
  enemyTraining: { file: `${DIR}enemy_training.glb`, height: 56 },
  // D148: Marseille's enemies (NEW/enemies — the same Mixamo rig; textures 4096 → 1024 by tools/glb-texture-size.py,
  // the originals in NEW/models-4096). Loaded with the first level that has them (data/humans.js `model`), not at start
  cleaner: { file: `${DIR}cleaner_operative.glb`, height: 56, lazy: true },
  assaulter: { file: `${DIR}cleaner_assaulter.glb`, height: 56, lazy: true },
  shieldTrooper: { file: `${DIR}cleaner_shield.glb`, height: 57, lazy: true },
  sniper: { file: `${DIR}sniper_marseille.glb`, height: 56, lazy: true },
  // D151 (the user's NEW/enemies/marseille-*.glb, built from the sheets of needs.txt): the port's dispatcher, Moro, the
  // ship's crew — their own 23-bone rig (no fingers; Chest / UpperChest = Mixamo's Spine1 / Spine2: render3d/humans.js
  // maps them), 1.8 m tall in metres, 1K textures; the same clips, retargeted on the hero's rest pose
  dispatcher: { file: `${DIR}marseille_dispatcher.glb`, height: 55, lazy: true },
  moro: { file: `${DIR}marseille_moro.glb`, height: 55, lazy: true },
  crew: { file: `${DIR}marseille_crew.glb`, height: 55, lazy: true },
  // D169: Eastern Europe (the user's NEW/enemies/europe-*.glb, textures 4096 → 1024): the mercenary, the machine gunner,
  // the shotgunner — Tripo's Mixamo rig; the bodyguard, the enforcer, Corvin, Mirek came without a skeleton — the
  // mercenary's / the gunner's given to them by tools/rig-from-reference.py (the same pose: weights of the nearest
  // vertices)
  mercenary: { file: `${DIR}europe_mercenary.glb`, height: 56, lazy: true },
  gunner: { file: `${DIR}europe_gunner.glb`, height: 57, lazy: true },
  shotgunnerEE: { file: `${DIR}europe_shotgunner.glb`, height: 56, lazy: true },
  bodyguard: { file: `${DIR}europe_bodyguard.glb`, height: 57, lazy: true },
  enforcer: { file: `${DIR}europe_enforcer.glb`, height: 59, lazy: true },
  corvin: { file: `${DIR}europe_corvin.glb`, height: 55, lazy: true },
  mirek: { file: `${DIR}europe_mirek.glb`, height: 54, lazy: true },
  // D176: Istanbul (the user's NEW/enemies/istanbul-*.glb — Tripo's Mixamo rig, textures 4096 → 1024): the courier's
  // man and his rifleman (level 6); the station's agent and its tactical agent (level 7)
  courierMan: { file: `${DIR}istanbul_courier_man.glb`, height: 56, lazy: true },
  sokol: { file: `${DIR}istanbul_sokol.glb`, height: 56, lazy: true }, // D206: Sokol, the courier (NEW/enemies/Sokol courier.glb)
  rifleman: { file: `${DIR}istanbul_rifleman.glb`, height: 56, lazy: true },
  stationAgent: { file: `${DIR}istanbul_station_agent.glb`, height: 56, lazy: true },
  tacticalAgent: { file: `${DIR}istanbul_tactical_agent.glb`, height: 56, lazy: true },
  // D199 (the user's NEW/enemies — Tripo's Mixamo rig, textures 4096 → 1024): the Alps — the villa's guard, its security
  // officer, the response team's guard (the lab, the fire); Kane in the guards' uniform (the guard's model, its texture
  // changed — his own chestnut hair, a burgundy tie, a lighter charcoal suit: tools/build-kane-disguise.py)
  // D199 (user: the bazaar's passers-by in its own style, not the earlier levels' men): five people of Istanbul — the
  // game's rigged civilians in the city's clothes (tools/build-istanbul-passers.py; TODO the user's own: need.txt C2)
  passerIstA: { file: `${DIR}istanbul_passer_a.glb`, height: 55, lazy: true },
  passerIstB: { file: `${DIR}istanbul_passer_b.glb`, height: 55, lazy: true },
  passerIstC: { file: `${DIR}istanbul_passer_c.glb`, height: 54, lazy: true },
  passerIstD: { file: `${DIR}istanbul_passer_d.glb`, height: 55, lazy: true },
  passerIstE: { file: `${DIR}istanbul_passer_e.glb`, height: 55, lazy: true },
  alpsGuard: { file: `${DIR}alps_villa_guard.glb`, height: 57, lazy: true },
  alpsOfficer: { file: `${DIR}alps_security_officer.glb`, height: 58, lazy: true },
  alpsResponse: { file: `${DIR}alps_response_guard.glb`, height: 57, lazy: true },
  alpsKane: { file: `${DIR}alps_kane_guard.glb`, height: 58, lazy: true },
  // D212 (the user's NEW/enemies/platform-*.glb — Tripo's Mixamo rig, textures 4096 → 1024): the platform — Elliot's men,
  // the "Shadows": the operator (came without a skeleton — the marksman's given to it by tools/rig-from-reference.py),
  // the juggernaut in heavy armour, the marksman; Varga, their commander; Elliot himself (level 13)
  shadowOp: { file: `${DIR}platform_operator.glb`, height: 56, lazy: true },
  shadowHeavy: { file: `${DIR}platform_juggernaut.glb`, height: 59, lazy: true },
  shadowMarksman: { file: `${DIR}platform_marksman.glb`, height: 56, lazy: true },
  varga: { file: `${DIR}platform_commander.glb`, height: 58, lazy: true },
  elliot: { file: `${DIR}platform_elliot.glb`, height: 57, lazy: true },
};

/** Enemy model of a level (level.enemyModel) — the key of HUMAN_MODELS; the office keeps the default enemy. */
export const enemyModelOf = (level) => (level && HUMAN_MODELS[level.enemyModel] ? level.enemyModel : 'enemy');

/**
 * Animations (assets/anims/human.json, D79: the user's full Mixamo set — rifle idle / run / strafes / back / fire /
 * reload / hit / toss, pistol idle / walk / run, two deaths; D82: + the roll, crouch idle / walk and the enemies'
 * variants — rifle idle 2, rifle run 2 / 3, walking hit, walking reload, walking death). srcHipsCm — the Hips rest height of the rig they were
 * made on (the Hips track is scaled by the model's own Hips height / this). Layers: render3d/humans.js.
 */
export const HUMAN_ANIM = {
  file: 'assets/anims/human.json',
  // D222 (the user's clips for the unarmed — need.txt): standing, walking, running scared, terrified, talking, at a stall,
  // seated, turning (tools/convert-anims.mjs --civil); loaded with the levels that have unarmed people
  civilFile: 'assets/anims/civil.json',
  srcHipsCm: 55.0,
  // presentation tuning (D79)
  blendRate: 10,        // 1/s — how fast the layer weights follow the state
  reloadLegs: 0,        // D125: the pistol reload clip's own legs under a standing reload (0 = the stance's planted legs)
  walkRateMax: 2.3,     // walk / strafe / back clips are played up to this fast (beyond, the feet would slide)
  runRateMax: 1.6,      // run clips
  strideK: 1.12,        // D86: "In Place" clips — ground speed = planted-foot speed × this (calibrated on the clips with travel)
  aimYawRate: 10,       // D86: 1/s — how fast the body's barrel correction follows (eases out the stride's sway)
  // D90 (user: closer to the wall): in cover the model is drawn this many units nearer the object than his collision
  // circle allows (the circle is wider than the body's depth); presentation only
  coverHugHigh: 7,
  coverHugLow: 6,
  // D161 (user, the audit): the unarmed (the dispatcher, the ship's crew) — the user's clips all hold a gun, so their
  // arms hang at their sides (elbows a little bent), swinging in step with the legs: `walk` / `run` rad each way, the
  // elbow bent `bend` standing … `runBend` running; a takedown's victim, kicked to his knees, falls on from there —
  // each death clip from where its hips are at a kneel's height (measured on the clips)
  looseArms: { walk: 0.36, run: 0.62, bend: 0.22, runBend: 1.25 },
  takedownDeath: { die: 1.05, die2: 1.3, die3: 0.95 },
  // D110 / D114 (user): turning on the spot (standing, below `below` u/s) faster than `from` rad/s plays the user's turn
  // clips' legs (render3d/humans.js; the hero and the enemies)
  // D124 (user: the D123 turns looked like sliding round on the spot): standing (below `below` u/s) the legs keep their
  // own facing while the torso twists over them; twisted past `start`° — or the body still (`still` rad/s) for `settle` s
  // with the legs off by `square`° — two steps turn the legs under it. Never twisted past `max`° (a fast spin drags the
  // legs). The enemies / crouched: the turn clip at `clipPace` × its pace (up to `clipPaceMax` for a big twist); the
  // hero standing: from his stance, the two steps in `ikDur` s (60°; scaled by the turn), up to `ikMax`° at once, the
  // stepping foot lifted `lift` × his height. `release` 1/s: walking off, the legs swing back under the body;
  // `blendIn` / `blendOut`: the clip's weight in / out (× blendRate)
  // D128 (user: the body wrung round over still feet): the steps start at 24° of twist and the twist never passes 50°
  // (a faster turn drags the legs round with the body — no unnatural twist)
  turnSteps: { below: 8, start: 24, square: 10, settle: 0.25, still: 0.12, max: 50, clipPace: 1.15, clipPaceMax: 1.8, ikDur: 0.44, ikMax: 90, lift: 0.045, release: 10, blendIn: 3, blendOut: 1.4 },
  // D110: standing up from low cover — the parts of "Crouch To Standing With Rifle" / "Stand To Crouch" (s) from the
  // kneel to the upright stance (measured on the Hips height: 21 → 53 / 52 → 22)
  rise: { upFrom: 0.1, upTo: 0.72, downFrom: 0.08, downTo: 0.65 },
  peekFrom: 0.2,        // D87: "Female Peek And Aim" — leaning out plays from here (s)…
  peekHoldAt: 1.2,      // …to the held aim (the clip: lean 0.3–0.9, aim held 0.9–1.6, back 1.7–2.4)
  runFrom: 48,          // units/s: walk legs below, run legs above (mixed in between)
  runTo: 78,
  hitTime: 0.45,        // s the hit flinch shows on the upper body…
  hitFrom: 0.05,        // …taken from this part of "Hit Reaction" (s)
  hitSpan: 0.55,
  throwStart: 0.6,      // "Toss Grenade": aiming winds the arm up from here…
  throwHold: 1.55,      // …and holds the cocked arm here; the throw plays on from it (the hand flies ~0.25 s later)
  throwRelease: 1.05,   // s the rest of the toss plays after the throw
  throwHandOff: 0.7,    // the gun is in the LEFT hand between these clip times (the right arm throws)
  throwHandBack: 2.5,
  carryForeEnd: 8,      // units from the grip: where the LEFT palm holds a long gun meanwhile (D81; a pistol — by its grip)
  recoilTime: 0.09,     // s of the procedural kick per shot
  recoilPistol: 0.22,   // rad (hand) — pistols kick more
  recoilRifle: 0.08,
};

/**
 * Guns in the hands (the existing user models). rotY turns the raw mesh barrel to +X; grip / tip — reference points in
 * that rotated raw frame (D54) that set the barrel line; length — grip → tip in the baked frame. D80 (user request:
 * real sizes, held right): hand — where the right palm holds it in that baked frame (the pistol grip found from the
 * mesh profile: behind the magazine); size — the final scale, so the whole gun is about its real length
 * (1 m ≈ 30 units: pistol ≈ 22 cm, SMG ≈ 57 cm, rifle ≈ 86 cm).
 */
export const GUN_MODELS = {
  pistol: { file: `${DIR}pistol.min.glb`, rotY: 0.0059, grip: [-0.2992, 0.4963, 0.0017], tip: [0.5002, 0.6218, 0.0017], length: 7.5, hand: [-0.9, -1.4], size: 0.67 },
  smg: { file: `${DIR}smg.min.glb`, rotY: Math.PI - 0.0018, grip: [-0.26, 0.34, 0.0138], tip: [0.46, 0.55, 0.0138], length: 15, hand: [-5.0, 0.2], size: 0.78 },
  rifle: { file: `${DIR}rifle.min.glb`, rotY: 0.8881, grip: [-0.2395, 0.2103, -0.004], tip: [0.6341, 0.2806, -0.004], length: 23, hand: [-2.1, -1.6], size: 0.79 },
  // D207 (the user's NEW/weapons sheets — side / top / front → tools/build-gun-models.py: the visual hull of the three
  // pictures, painted with them): built in game units at their real length (need.txt), the barrel +X — grip / tip on the
  // bore line, `hand` the palm under it (the pistol grip's top / the stock's wrist). The bolt-action rifle is every
  // sniper rifle's (the M24; the DMR and the AM-50 until their own; the enemy marksman's).
  // D228 (user: "some rifles look far too big in his hands"): at their real length they stood a third taller and thicker
  // than the M4 in his hands (the AK 10.9 / 4.3 against its 8.1, the drum shotgun 13.3 / 6.1) — `size` brings them to it
  sniper: { file: `${DIR}guns/sniperBolt.glb`, rotY: 0, grip: [9.32, 2.22, 0], tip: [34.5, 2.22, 0], length: 25.18, hand: [0, -0.3], size: 0.92 },
  shotgunPump: { file: `${DIR}guns/shotgunPump.glb`, rotY: 0, grip: [9.9, 5.43, 0], tip: [30, 5.43, 0], length: 20.1, hand: [0, -2.17], size: 0.9 },
  shotgunDouble: { file: `${DIR}guns/shotgunDouble.glb`, rotY: 0, grip: [5.99, 2.81, 0], tip: [31.5, 2.81, 0], length: 25.52, hand: [0, -0.95], size: 0.88 },
  shotgunAuto: { file: `${DIR}guns/shotgunAuto.glb`, rotY: 0, grip: [10.88, 9.03, 0], tip: [29.4, 9.03, 0], length: 18.52, hand: [0, -3.96], size: 0.78 },
  rifleAk: { file: `${DIR}guns/rifleAk.glb`, rotY: 0, grip: [8.74, 8.75, 0], tip: [28.2, 8.75, 0], length: 19.46, hand: [0, -1.77], size: 0.82 },
  rifleCarbine: { file: `${DIR}guns/rifleCarbine.glb`, rotY: 0, grip: [8.57, 6.25, 0], tip: [25.2, 6.25, 0], length: 16.63, hand: [0, -2.96], size: 0.85 },
};

/**
 * Weapon id (player / enemy weapon data) → gun model: the weapon's own `gun` (data/weapons.js). D173 (user: the SPARROW
 * pistol picked up — an M4A1 in his hands): it went by a list of the first ids, so every D167 variant (SPARROW, VIPER,
 * VORTEX…) fell to the rifle.
 */
// (D207: the sniper rifles have their own model now — no longer the rifle with a scope built on it)
export const gunModelOf = (weaponId) => { const W = WEAPONS[weaponId], g = W && (W.model || W.gun); return GUN_MODELS[g] ? g : 'rifle'; };
