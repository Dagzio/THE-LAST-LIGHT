// Game start (imported by boot.js after the preload): wires platform services, the runtime and the UI.
// No globals are created (except window.__game while the dev viewer or the test cheats are on — never in a release).
import { DEBUG_ENABLED, DEBUG_MODELS, CHEATS } from './config/constants.js';
import { MUSIC_FILES, SFX_FILES, AUDIO_DIR, ENEMY_KILL_SFX, FOOTSTEPS, STEP_SETS, CARPET_FLOORS, CARPET_PROPS, FOOTSTEP_GAIN, PLAYER_HURT_SFX, HEARTBEAT, LEVEL_SFX, AMBIENCE } from './data/sounds.js';
import { propBox } from './data/props.js';
import { STATES } from './core/GameStateMachine.js';
import { WeaponAudio } from './platform/WeaponAudio.js';
import { installBrowserHygiene } from './platform/BrowserHygiene.js';
import { initAudioLifecycle } from './platform/AudioLifecycle.js';
import { initOrientationGuard } from './platform/OrientationGuard.js';
import { Music } from './platform/Music.js';
import { Sfx } from './platform/Sfx.js';
import { Game } from './core/Game.js';
import { UIManager } from './ui/UIManager.js';
import { HUD } from './ui/HUD.js';
import { DialogueView } from './ui/DialogueView.js';
import { LoadingView } from './ui/LoadingView.js';
import { TouchControls } from './ui/TouchControls.js';
import { ScopeView } from './ui/ScopeView.js';
import { preloadIcons } from './data/icons.js';
import { openAirMap, openAirDistance } from './core/openAir.js';
import { initDebugOverlay } from './ui/DebugOverlay.js';
import { CheatPanel } from './ui/CheatPanel.js';

const ENEMY_SHOT_SFX = { enemy_pistol: 'pistol.shot', enemy_rifle: 'assault_rifle.shot', enemy_heavy: 'assault_rifle.shot', enemy_sniper: 'assault_rifle.shot', enemy_shotgun: 'assault_rifle.shot' }; // (D165: TODO the shotgun's own file)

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
  events.on('enemyShot', (x, y, a, weaponId) => {
    const p = game.run && game.run.player;
    if (!p || !enemyShotOk()) return;
    const d = Math.hypot(x - p.x, y - p.y);
    const gain = Math.max(0.12, Math.min(0.75, 1 - d / 900));
    // (D148: the crane sniper's rifle — the rifle's report pitched down, always loud: it is the warning)
    if (weaponId === 'enemy_sniper') { Sfx.play('assault_rifle.shot', 0.62, { gain: 0.9, voices: 1 }); return; }
    Sfx.play(ENEMY_SHOT_SFX[weaponId] || 'pistol.shot', 0.9 + Math.random() * 0.12, { gain, voices: 3 });
  });
  // D148: the helicopter's gunner (level 2's roofs) — rifle rounds from above
  events.on('heliShot', () => { if (enemyShotOk()) Sfx.play('assault_rifle.shot', 0.8 + Math.random() * 0.08, { gain: 0.5, voices: 2 }); });
  // D87 (user request): no synthesized sounds (Sfx plays only files + data/sounds.js SYNTH_KEEP); the roll, the alarm
  // horn, the takedown thud and the re-pitched UI cues (spotted, suspicion, body found, weapon switch, door) are gone
  // (D132: the stealth lesson's failure screen comes 1 s later — its sound with it)
  events.on('mapDefeat', () => { if (game.run && game.run.checkpoint) setTimeout(() => { if (game.sm.is('MAP_DEFEAT')) Sfx.play('defeat'); }, 1000); else Sfx.play('defeat'); });
  events.on('mapVictory', () => Sfx.play('victory'));
  // D132 (user file): the heartbeat while his health is critical (the blood frame strong); it fades out as he heals,
  // and stops when the level is not running (pause, a dialogue, the end) or he is dead
  let beat = null;
  game.onFrame(() => {
    const run = game.run, p = run && run.player;
    const live = !!p && p.alive && game.sm.is(STATES.RUNNING) && !game.dialogueOpen && !game.loading;
    const frac = p ? p.hp / p.maxHp : 1;
    if (beat && beat.done) beat = null;
    if (!beat && live && frac <= HEARTBEAT.from) beat = Sfx.loop(HEARTBEAT.sfx);
    else if (beat && (!live || frac >= HEARTBEAT.to)) { beat.stop(HEARTBEAT.fade); beat = null; }
  });
  events.on('grenadeThrow', () => Sfx.play('throw'));
  // (D150: the stairs' black fade follows the run — ui/HUD.js)
  events.on('grenadeBlast', () => Sfx.play('boom'));
  // D186: the chase's knocks — a thud, a crash for a hard one (the recordings at hand: no car sounds yet — TODO the user's
  // files for the engine, the tyres' screech, the crash)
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
      const [at, len] = set.slices[i];
      const stance = p.cover || p.stance === 'crouch' || p.crouched ? 'crouch' : run.controller.speedProfile && p.moveMode === 'walk' ? 'walk' : 'run';
      Sfx.play(set.sfx, 0.96 + Math.random() * 0.08, { offset: at, dur: len, gain: set.gain * FOOTSTEP_GAIN[stance], voices: 2 });
    }
    steps.feet = n;
  });
  wireLevelSounds(events, game); // D151
  // D98 (user file): the roll — its whoosh from the dive
  events.on('dash', () => Sfx.play('flip', 0.97 + Math.random() * 0.06, { voices: 1 }));
  // D93 (user files): the takedown's two blows on the clip's contact frames
  events.on('takedownBlow', (kind) => Sfx.play(kind === 'kick' ? 'legPunch' : 'handPunch', 0.97 + Math.random() * 0.06, { voices: 1 }));
}

/**
 * D151 (the user's sounds, data/sounds.js LEVEL_SFX): loaded with the first level that names them; a stairs door
 * creaks open; the dispatcher's boat starts as he casts off (cut short once he is caught); the level's ambience —
 * Marseille's rain (muffled under a roof), the police helicopter while its lamp is on, sirens far off once the street
 * is the police's. Loops only while the level runs (a pause / the end / a dialogue's game-wait keep them: not a pause).
 */
function wireLevelSounds(events, game) {
  const asked = new Set();
  let level = null, boat = null;
  const loops = {};
  events.on('doorOpen', () => Sfx.play('door', 0.96 + Math.random() * 0.08, { voices: 2 }));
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
      heli: lamps && lamps.some((s) => s.on && s.def.kind === 'heli') ? 1 : 0,
    };
    for (const key of ['rain', 'siren', 'heli']) {
      const C = AMBIENCE[key];
      let h = loops[key];
      if (h && h.done) h = loops[key] = null;
      if (!want[key]) { if (h) { h.stop(AMBIENCE.fade); loops[key] = null; } continue; }
      if (!h && Sfx.has(C.sfx)) h = loops[key] = Sfx.loop(C.sfx, 1, AMBIENCE.fade, Math.random() * 60, true);
      if (h) { h.gain(C.in + (C.out - C.in) * k, AMBIENCE.ease); h.muffle(C.muffle * Math.pow(AMBIENCE.open / C.muffle, k), AMBIENCE.ease); } // (D156: by his distance to the open air)
    }
  });
}

/** D93: which step recording the floor under him asks for (the level's own set, else carpet / hard). */
function stepSetAt(run, p, rugs) {
  if (run.level.footsteps && STEP_SETS[run.level.footsteps]) return run.level.footsteps;
  for (const r of rugs) if (p.x >= r[0] && p.x <= r[2] && p.y >= r[1] && p.y <= r[3]) return 'carpet';
  const zid = run.levelWorld.zoneAt(p.x, p.y), z = zid && run.level.zones.find((q) => q.id === zid);
  return z && CARPET_FLOORS.has(z.floor) ? 'carpet' : 'hard';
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
  Music.init(MUSIC_FILES);

  const game = new Game(document.getElementById('world'), document.getElementById('world3d'));
  const ui = new UIManager(game);
  new HUD(game);
  new DialogueView(game); // D88 (before game.start: its keys come before the game's input)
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
