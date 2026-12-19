// Game start (imported by boot.js after the preload): wires platform services, the runtime and the UI.
// No globals are created (except window.__game while the dev viewer or the test cheats are on — never in a release).
import { DEBUG_ENABLED, DEBUG_MODELS, CHEATS } from './config/constants.js';
import { MUSIC_FILES, MUSIC_SCENES, MUSIC_FADE, MUSIC_GAIN, SFX_FILES, AUDIO_DIR, ENEMY_KILL_SFX, FOOTSTEPS, STEP_SETS, CARPET_FLOORS, CARPET_PROPS, SOFT_FLOORS, FOOTSTEP_GAIN, PLAYER_HURT_SFX, HEARTBEAT, LEVEL_SFX, AMBIENCE, SHUTTER, ENGINE, WADE_HEARD, SNOW_FLOORS, BOMB_TICK, STEALTH_CUES, engineGrainAt, weaponSounds } from './data/sounds.js';
const ENGINE_AT = { pos: 0, rate: 1 }; // D199: the engine's grain spot (reused)
import { propBox } from './data/props.js';
import { STATES } from './core/GameStateMachine.js';
import { WeaponAudio } from './platform/WeaponAudio.js';
import { installBrowserHygiene } from './platform/BrowserHygiene.js';
import { initAudioLifecycle } from './platform/AudioLifecycle.js';
import { initOrientationGuard } from './platform/OrientationGuard.js';
import { Music } from './platform/Music.js';
import { createMusicScenes } from './core/musicScene.js';
import { Sfx } from './platform/Sfx.js';
import { wireDoorSounds } from './platform/DoorAudio.js';
import { Game } from './core/Game.js';
import { UIManager } from './ui/UIManager.js';
import { HUD } from './ui/HUD.js';
import { DialogueView } from './ui/DialogueView.js';
import { ComicView } from './ui/ComicView.js';
import { LoadingView } from './ui/LoadingView.js';
import { TouchControls } from './ui/TouchControls.js';
import { ScopeView } from './ui/ScopeView.js';
import { preloadIcons } from './data/icons.js';
import { openAirMap, openAirDistance } from './core/openAir.js';
import { initDebugOverlay } from './ui/DebugOverlay.js';
import { CheatPanel } from './ui/CheatPanel.js';

// D196 (user files): the enemies' own pistol / rifle shots (not the hero's), the shotgun's and the sniper rifle's own
// (D199: the enemy marksman — the user's second sniper report, its long rolling tail far off)
const ENEMY_SHOT_SFX = { enemy_pistol: 'enemy.pistol.shot', enemy_rifle: 'enemy.rifle.shot', enemy_heavy: 'enemy.rifle.shot', enemy_sniper: 'sniper.shot2', enemy_shotgun: 'shotgun.shot' };

/** Gameplay facts → sounds. Repeated sounds get a small cosmetic pitch variation. */
function wireCombatSounds(events, game) {
  const throttle = (ms) => { let last = 0; return () => { const now = performance.now(); if (now - last < ms) return false; last = now; return true; }; };
  const killOk = throttle(30), ricOk = throttle(60), enemyShotOk = throttle(45);
  // D82 (user request): no sound on a hit; a kill plays one of the user's three death sounds (never the same twice)
  let lastKillIdx = -1;
  events.on('kill', () => {
    if (!killOk()) return;
    let i = Math.floor(Math.random() * ENEMY_KILL_SFX.length);
    if (i === lastKillIdx) i = (i + 1) % ENEMY_KILL_SFX.length;
    lastKillIdx = i;
    Sfx.play(ENEMY_KILL_SFX[i], 0.96 + Math.random() * 0.08, { voices: 3 });
  });
  // enemy shots: the gun's recorded shot, quieter with distance from the hero
  events.on('enemyShot', (x, y, a, weaponId, e) => {
    const p = game.run && game.run.player;
    if (!p || !enemyShotOk()) return;
    const d = Math.hypot(x - p.x, y - p.y);
    const gain = Math.max(0.12, Math.min(0.75, 1 - d / 900));
    // (D148: the crane sniper's rifle — always loud: it is the warning; D196: its own recorded report)
    if (weaponId === 'enemy_sniper') { Sfx.play(ENEMY_SHOT_SFX.enemy_sniper, 0.97 + Math.random() * 0.06, { gain: 0.9, voices: 1 }); return; }
    // D204 (user: "each sound fixed to its gun"): an enemy with a gun of the hero's kind (the one he drops) fires with
    // that gun's own sound — the same the hero hears from it once he takes it
    const own = e && e.carryGun ? weaponSounds(e.carryGun).shot : null;
    if (own && Sfx.has(own.sfx)) { Sfx.play(own.sfx, (own.rate || 1) * (0.94 + Math.random() * 0.12), { gain: gain * (own.gain ?? 1), voices: 3 }); return; }
    Sfx.play(ENEMY_SHOT_SFX[weaponId] || 'enemy.pistol.shot', 0.9 + Math.random() * 0.12, { gain, voices: 3 });
  });
  // D148: the helicopter's gunner (level 2's roofs) — rifle rounds from above
  events.on('heliShot', () => { if (enemyShotOk()) Sfx.play('enemy.rifle.shot', 0.86 + Math.random() * 0.08, { gain: 0.5, voices: 2 }); });
  // D196 (user file): the photo of the deal taken — the camera's shutter (one shot of the file)
  events.on('photo', () => Sfx.play(SHUTTER.sfx, 1, { offset: SHUTTER.at, dur: SHUTTER.dur, voices: 1 }));
  // D87 (user request): no synthesized sounds (Sfx plays only files + data/sounds.js SYNTH_KEEP); the roll, the alarm
  // horn, the takedown thud and the re-pitched UI cues (spotted, suspicion, body found, weapon switch, door) are gone
  // (D132: the stealth lesson's failure screen comes 1 s later — its sound with it)
  events.on('mapDefeat', () => { if (game.run && game.run.checkpoint) setTimeout(() => { if (game.sm.is('MAP_DEFEAT')) Sfx.play('defeat'); }, 1000); else Sfx.play('defeat'); });
  // (D220: with the results — after the finale's comic, not under it)
  game.sm.onChange((s) => { if (s === STATES.MAP_VICTORY) Sfx.play('victory'); });
  // D132 (user file): the heartbeat while his health is critical (the blood frame strong); it fades out as he heals,
  // and stops when the level is not running (pause, a dialogue, the end) or he is dead
  let beat = null;
  game.onFrame(() => {
    const run = game.run, p = run && run.player;
    const live = !!p && p.alive && game.sm.is(STATES.RUNNING) && !game.dialogueOpen && !game.comicOpen && !game.loading;
    const frac = p ? p.hp / p.maxHp : 1;
    if (beat && beat.done) beat = null;
    if (!beat && live && frac <= HEARTBEAT.from) beat = Sfx.loop(HEARTBEAT.sfx);
    else if (beat && (!live || frac >= HEARTBEAT.to)) { beat.stop(HEARTBEAT.fade); beat = null; }
  });
  events.on('grenadeThrow', () => Sfx.play('throw'));
  events.on('radio', () => Sfx.play('radio', 1.12, { gain: 0.4, voices: 1 })); // D210: a line on the air (no pause) — the radio's click, quieter
  // (D150: the stairs' black fade follows the run — ui/HUD.js)
  events.on('grenadeBlast', () => Sfx.play('boom'));
  // D199 (user files): the guards' attention — a first glimpse (whoosh low), spotted (whoosh), the search for him begins
  // (whoosh finding: a guard goes to look, a body found); the alarm raised (a camera, a radio call — the user's alarm
  // recording when there is one: STEALTH_CUES.alarm). Several guards at once — one sound (each cue's `gap`).
  const cueAt = {};
  const cue = (k) => {
    const C = STEALTH_CUES[k], t = performance.now() / 1000;
    if (!C || t - (cueAt[k] ?? -Infinity) < C.gap) return;
    if (k === 'notice' && t - (cueAt.spotted ?? -Infinity) < 1.5) return; // (a glimpse right after being spotted says nothing)
    cueAt[k] = t;
    Sfx.play(C.sfx, 1, { gain: C.gain, voices: 1 });
  };
  events.on('noticed', () => cue('notice'));
  events.on('spotted', () => cue('spotted'));
  events.on('suspicion', (e, kind) => { if (kind === 'investigate') cue('search'); });
  events.on('bodyFound', () => cue('search'));
  events.on('alarm', () => cue('alarm'));
  events.on('cameraAlarm', () => cue('alarm'));
  events.on('lockdown', () => cue('alarm')); // (D199: the lab's lockdown — its alarm instead of the turrets' tracers)
  // D186: the chase's knocks — a thud, a crash for a hard one (the recordings at hand; D196: the engine is the user's
  // file — TODO the tyres' screech, the crash)
  let knockAt = 0;
  events.on('chaseKnock', (x, y, k) => {
    const t = performance.now();
    if (t - knockAt < 120) return;
    knockAt = t;
    if (k < 0.45) Sfx.play('handPunch', 0.62 + Math.random() * 0.1, { voices: 2, gain: 0.5 + k });
    else Sfx.play('boom', 1.3 + Math.random() * 0.15, { voices: 2, gain: 0.3 + 0.35 * k });
  });
  events.on('crateOpened', () => Sfx.play('crateOpen'));
  events.on('pickup', () => Sfx.play('levelUp')); // D87: the medkit too — the evidence pickup sound
  events.on('copyDone', () => Sfx.play('levelUp'));
  // D88: rounds taken — the magazine-seated click of the pistol reload (a recorded file); an empty gun — the deny file
  events.on('ammoPickup', () => Sfx.play('pistol.reload2', 1.05, { voices: 1 }));
  events.on('noAmmo', () => Sfx.play('deny', 1, { voices: 1 }));
  events.on('bulletBlocked', () => { if (ricOk()) Sfx.play('ricochet', 0.92 + Math.random() * 0.16, { voices: 2, gain: 0.6 }); });
  events.on('playerHit', () => {
    Sfx.play(PLAYER_HURT_SFX[Math.floor(Math.random() * PLAYER_HURT_SFX.length)], 0.96 + Math.random() * 0.08, { voices: 1 });
  });
  // D93 (user: every sound in exact step): one step per foot the animation puts down (render3d/humans.js footfalls) —
  // a slice of the recording of the floor under him (data/sounds.js STEP_SETS: hard / carpet / outdoor), as loud as
  // his stance allows (FOOTSTEP_GAIN). Nothing while he stops, rolls, dies or the game is not running.
  const steps = { level: null, rugs: [], feet: undefined, last: {} };
  game.onFrame(() => {
    const run = game.run, p = run && run.player;
    if (!run) return;
    if (run.level !== steps.level) {
      steps.level = run.level; steps.feet = undefined;
      steps.rugs = run.level.props.filter((q) => CARPET_PROPS.has(q.type)).map(propBox);
    }
    const hero = game.renderer3d && game.renderer3d.hero;
    const n = hero ? hero.footfalls : 0;
    const speed = Math.hypot(p.vx, p.vy);
    // (D122: stepping round on the spot is heard too)
    const walking = game.sm.is(STATES.RUNNING) && p.alive && !p.dodging && !p.takedown && (speed > FOOTSTEPS.minSpeed || !!(hero && hero.turnStepping));
    if (walking && steps.feet !== undefined && n !== steps.feet) {
      const set = STEP_SETS[stepSetAt(run, p, steps.rugs)];
      const last = steps.last[set.sfx];
      let i = Math.floor(Math.random() * set.slices.length);
      if (i === last) i = (i + 1) % set.slices.length;
      steps.last[set.sfx] = i;
      const [at, len, g = 1] = set.slices[i];
      const stance = p.cover || p.stance === 'crouch' || p.crouched ? 'crouch' : run.controller.speedProfile && p.moveMode === 'walk' ? 'walk' : 'run';
      Sfx.play(set.sfx, 0.96 + Math.random() * 0.08, { offset: at, dur: len, gain: set.gain * g * FOOTSTEP_GAIN[stance], voices: 2 });
    }
    steps.feet = n;
    wadersHeard(game, run, p, steps);
  });
  wireLevelSounds(events, game); // D151
  // D98 (user file): the roll — its whoosh from the dive
  events.on('dash', () => Sfx.play('flip', 0.97 + Math.random() * 0.06, { voices: 1 }));
  // D93 (user files): the takedown's two blows on the clip's contact frames
  events.on('takedownBlow', (kind) => Sfx.play(kind === 'kick' ? 'legPunch' : 'handPunch', 0.97 + Math.random() * 0.06, { voices: 1 }));
}

/**
 * D151 (the user's sounds, data/sounds.js LEVEL_SFX): loaded with the first level that names them (D206: the doors —
 * platform/DoorAudio.js); the dispatcher's boat starts as he casts off (cut short once he is caught); the level's ambience —
 * Marseille's rain (muffled under a roof), the police helicopter while its lamp is on, sirens far off once the street
 * is the police's. Loops only while the level runs (a pause / the end / a dialogue's game-wait keep them: not a pause).
 */
function wireLevelSounds(events, game) {
  const asked = new Set();
  let level = null, boat = null, engine = null, tick = null;
  const loops = {};
  wireDoorSounds(game); // (D206: every level's doors and lifts — the user's files, timed to their animations)
  events.on('casting', () => { if (boat) boat.stop(0.2); boat = Sfx.play('boat', 1, { cut: true }); });
  // D156: how open the air round him is — 1 in it, falling smoothly to 0 `near` units under a roof (openAir distance)
  let air = null;
  const openness = (p) => { const d = openAirDistance(air, p.x, p.y); if (!Number.isFinite(d)) return 0; const k = Math.max(0, 1 - d / AMBIENCE.near); return k * k * (3 - 2 * k); };
  game.onFrame(() => {
    const run = game.run;
    if (run && run.level !== level) {
      level = run.level;
      air = level.ambience ? openAirMap(level, true) : null; // (D157: the walkable open air only)
      const want = {};
      for (const k of level.sounds || []) if (LEVEL_SFX[k] && !asked.has(k)) { asked.add(k); want[k] = LEVEL_SFX[k]; }
      if (Object.keys(want).length) Sfx.loadFiles(want, AUDIO_DIR);
      if (boat) { boat.stop(0.3); boat = null; }
    }
    const live = !!run && game.sm.is(STATES.RUNNING) && !game.loading && !!run.player;
    if (boat && (!live || (run.has && run.has.captured))) { boat.stop(0.6); boat = null; }
    const A = live && run.level.ambience;
    const k = A ? openness(run.player) : 0;
    const lamps = live && run.mode && run.mode.searchlights;
    const want = {
      rain: A && A.rain ? 1 : 0,
      siren: A && A.siren && run.has && run.has[A.siren] === true ? 1 : 0,
      heli: (lamps && lamps.some((s) => s.on && s.def.kind === 'heli')) || (live && run.level.heliAway && run.has[run.level.heliAway.when] === true && !run.has[run.level.heliAway.until]) ? 1 : 0, // (D198: Elliot's helicopter going off while the pad is fought for)
    };
    for (const key of ['rain', 'siren', 'heli']) {
      const C = AMBIENCE[key];
      let h = loops[key];
      if (h && h.done) h = loops[key] = null;
      if (!want[key]) { if (h) { h.stop(AMBIENCE.fade); loops[key] = null; } continue; }
      if (!h && Sfx.has(C.sfx)) h = loops[key] = Sfx.loop(C.sfx, 1, AMBIENCE.fade, Math.random() * 60, true);
      if (h) { h.gain(C.in + (C.out - C.in) * k, AMBIENCE.ease); h.muffle(C.muffle * Math.pow(AMBIENCE.open / C.muffle, k), AMBIENCE.ease); } // (D156: by his distance to the open air)
    }
    // D196 (user file): the chase's engine — its pitch the car's revs in its gear (a gear change drops it), its level
    // the throttle (the nitro: full and a touch higher); only while the level runs and the car is his
    const ch = live && run.chase && run.player.alive ? run.chase : null;
    if (engine && engine.done) engine = null;
    if (ch && Sfx.has(ENGINE.sfx)) {
      // D199: granular — the grains read where the real car had this note (ENGINE.map), the gas opens it up
      if (!engine) engine = Sfx.granular(ENGINE.sfx, ENGINE.grain, ENGINE.jitter);
      if (engine) {
        const rpm = Number.isFinite(ch.rpm) ? ch.rpm : 0, c = ch.ctl;
        const load = Math.min(1, Math.max(c.gas || 0, c.rev || 0, ch.boosting ? 1 : 0));
        const hz = ENGINE.fRef * (ENGINE.idle + ENGINE.rev * rpm * (ch.gear < 0 ? ENGINE.reverse : 1) + (ch.boosting ? ENGINE.nitro : 0));
        const g = engineGrainAt(hz, ENGINE_AT);
        engine.set(g.pos, g.rate);
        engine.gain(ENGINE.off + (ENGINE.gas - ENGINE.off) * load, ENGINE.ease);
        engine.muffle(ENGINE.muffle + (ENGINE.open - ENGINE.muffle) * load, ENGINE.ease);
        engine.pump();
      }
    } else if (engine) { engine.stop(ENGINE.fade); engine = null; }
    tick = bombTick(run, live, tick); // D199
  });
}

/** D196: the level's ankle-deep water (systems/Wading.js) or null. */
const wadingOf = (run) => (run.mode && run.mode.tasks && run.mode.tasks.water) || null;

/**
 * D196: the enemies wading near him are heard — a splash of the water recording per foot their animation puts down
 * (render3d/humans.js footfalls), fading with the distance (WADE_HEARD); their own voices (the hero's steps never cut).
 */
function wadersHeard(game, run, p, steps) {
  const wade = wadingOf(run), r3 = game.renderer3d, set = STEP_SETS.water;
  const seen = steps.waders || (steps.waders = new Map());
  if (!wade || !r3 || !p || !Sfx.has(set.sfx)) { seen.clear(); return; }
  const live = game.sm.is(STATES.RUNNING);
  for (const e of run.enemies) {
    const v = e.alive ? r3.views.get(e.id) : null;
    if (!v) { seen.delete(e.id); continue; }
    const was = seen.get(e.id);
    seen.set(e.id, v.footfalls);
    if (!live || was === undefined || v.footfalls === was || !wade.wet(e.x, e.y)) continue;
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d >= WADE_HEARD.range) continue;
    const [at, len, g = 1] = set.slices[Math.floor(Math.random() * set.slices.length)];
    const k = WADE_HEARD.gain * g * Math.pow(1 - d / WADE_HEARD.range, WADE_HEARD.k);
    Sfx.play(set.sfx, 0.93 + Math.random() * 0.1, { offset: at, dur: len, gain: k, voices: WADE_HEARD.voices, key: 'waders' });
  }
}

/**
 * D93: which step recording the floor under him asks for (the level's own set, else carpet / hard; D196: the water;
 * D199: the snow — a snowy floor, the level's snowy ground outside its zones, the deep snow).
 */
function stepSetAt(run, p, rugs) {
  if (run.level.footsteps && STEP_SETS[run.level.footsteps]) return run.level.footsteps;
  const wade = wadingOf(run);
  if (wade && wade.wet(p.x, p.y) && Sfx.has(STEP_SETS.water.sfx)) return 'water';
  for (const r of rugs) if (p.x >= r[0] && p.x <= r[2] && p.y >= r[1] && p.y <= r[3]) return 'carpet';
  // D204 (user: "on the villa the snow's crunch on the asphalt too"): a road drawn over the ground (level.road — the
  // villa's asphalt over its snowy slopes) is hard; a low slab's top (a lawn bed, a gravel path) is what is under him
  if (onRoad(run.level, p.x, p.y)) return 'hard';
  const zid = run.levelWorld.zoneAt(p.x, p.y), z = zid && run.level.zones.find((q) => q.id === zid);
  const top = slabTopAt(run.level, p.x, p.y), under = z ? z.floor : run.level.outside;
  const floor = top && (SOFT_FLOORS.has(top) || CARPET_FLOORS.has(top)) ? top : under; // (the mansion's gravel paths stay its snow)
  if (Sfx.has(STEP_SETS.snow.sfx)) {
    const deep = run.mode && run.mode.tasks && run.mode.tasks.snow;
    if ((deep && deep.deep(p.x, p.y)) || SNOW_FLOORS.has(floor)) return 'snow';
  }
  if (SOFT_FLOORS.has(floor)) return 'outdoor';
  return CARPET_FLOORS.has(floor) ? 'carpet' : 'hard';
}

/** D204: is a ground point on the level's drawn road (level.road: its middle line `path`, its half width)? */
function onRoad(level, x, y) {
  const R = level.road;
  if (!R || !R.path || !(R.half > 0)) return false;
  const P = R.path, h2 = R.half * R.half;
  for (let i = 0; i + 1 < P.length; i++) {
    const [ax, ay] = P[i], [bx, by] = P[i + 1], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)), ex = ax + dx * t - x, ey = ay + dy * t - y;
    if (ex * ex + ey * ey <= h2) return true;
  }
  return false;
}

/** D204: the top of a low slab (a level block under 2 high with its own `top` floor) at a ground point, else null. */
function slabTopAt(level, x, y) {
  for (const b of level.blocks || []) {
    if (!b.top || !(b.h < 2)) continue;
    const r = b.rect;
    if (x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3]) return b.top;
  }
  return null;
}

/**
 * D199 (user file): the planted charges tick — one loop from the first charge set, as loud as the nearest one is near
 * (BOMB_TICK); stopped when none is set any more or the level does not run.
 */
function bombTick(run, live, h) {
  let best = Infinity;
  if (live && run.pickups) {
    const p = run.player;
    for (const pk of run.pickups) if (pk.planted && pk.def.kind === 'plant' && !pk.blown) best = Math.min(best, Math.hypot(pk.def.x - p.x, pk.def.y - p.y));
  }
  if (h && h.done) h = null;
  if (!Number.isFinite(best) || !Sfx.has(BOMB_TICK.sfx)) { if (h) h.stop(BOMB_TICK.fade); return null; }
  if (!h) h = Sfx.loop(BOMB_TICK.sfx, 1, 0.05);
  if (h) h.gain(BOMB_TICK.near * Math.pow(Math.max(0, 1 - best / BOMB_TICK.range), BOMB_TICK.k), BOMB_TICK.ease);
  return h;
}

/** Light camera shake for heavy impacts (presentation only, on the game clock). */
function wireCameraShake(game) {
  const ev = game.events;
  const shake = (a, d) => { if (game.renderer3d) game.renderer3d.shake(a, d); };
  ev.on('grenadeBlast', () => shake(7, 0.3));
  ev.on('playerHit', () => shake(2.5, 0.12));
  ev.on('chaseKnock', (x, y, k) => shake(2 + 7 * k, 0.12 + 0.22 * k)); // D186: the chase's knocks
  ev.on('noise', (x, y, r) => { if (game.renderer3d) game.renderer3d.noise(x, y, r); }); // D85 stealth: noise rings
}

/** @param {{loaded: Promise<void>, shownAt: number}} boot */
export function startGame(boot) {
  installBrowserHygiene();
  Music.init(MUSIC_FILES, null, MUSIC_SCENES, MUSIC_FADE, MUSIC_GAIN);

  const game = new Game(document.getElementById('world'), document.getElementById('world3d'));
  const sceneOf = createMusicScenes(); // D221: the comic's / the stealth's / the boss's music — one look a frame
  game.onFrame(() => Music.setScene(sceneOf(game)));
  const ui = new UIManager(game);
  new HUD(game);
  new DialogueView(game); // D88 (before game.start: its keys come before the game's input)
  new ComicView(game); // D220: the story comic between the levels
  new LoadingView(game); // D93: the level's loading screen
  new TouchControls(game);
new ScopeView(game); // D174 / D175: the sniper rifle's scope — a magnifier ×2.5 over the aim
  preloadIcons();
  wireCombatSounds(game.events, game);
  const weaponAudio = new WeaponAudio(game.events);
  game.onSimStep = (run, time) => weaponAudio.update(run, time);
  wireCameraShake(game);

  // Hidden tab / lost focus / wrong orientation → real pause (same path as the pause button).
  initAudioLifecycle({ onSuspend: () => ui.autoPause() });
  initOrientationGuard({ onBlock: () => ui.autoPause() });

  if (DEBUG_ENABLED) initDebugOverlay(game); // H5: off in the project (constant false)
  if (DEBUG_MODELS || CHEATS) window.__game = game; // the dev viewer / the test builds read the live game (never in a release)
  if (CHEATS) new CheatPanel(game, ui); // D180: the debug panel with the test cheats (never in a release)
  if (DEBUG_MODELS) import('./dev/debug-models.js').then((m) => m.initModelViewer()).catch((e) => console.error(e));

  game.start();
  ui.runSplash(boot);
  warmUp(game, ui, boot.warmProgress || (() => {}));
}

/**
 * D77 (kept): what the main menu would otherwise do in its first seconds runs under the splash, on the loading bar —
 * the recorded sounds, the characters / textures, the level preview, the menu scene with one frame-rate window
 * measured on it. Steps that cannot run (no WebGL) are skipped; a stalled step never blocks TAP TO PLAY.
 */
// D82: the last step is the first music track (the menu is a still picture since D81 — no frame-rate window on it)
const WARM = { sounds: 0.25, assets: 0.35, previews: 0.15, music: 0.25, maxSeconds: 30 };
async function warmUp(game, ui, progress) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  try {
    await Sfx.loadFiles(SFX_FILES, AUDIO_DIR);
    progress(WARM.sounds * 0.4);
    await Sfx.prewarm((k) => progress(WARM.sounds * (0.4 + 0.6 * k)));
    progress(WARM.sounds);
    const r3 = game.renderer3d;
    if (r3) {
      await Promise.race([r3.assetsReady, sleep(WARM.maxSeconds * 1000)]);
      progress(WARM.sounds + WARM.assets);
      await ui._prerenderThumbs((k) => progress(WARM.sounds + WARM.assets + WARM.previews * k));
    }
    progress(WARM.sounds + WARM.assets + WARM.previews);
    await Promise.race([Music.preload(), sleep(8000)]);
  } catch (e) {
    console.error('Warm-up step failed (the game still starts)', e);
  }
  progress(1);
}
