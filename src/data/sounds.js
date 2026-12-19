import { WEAPONS } from './weapons.js'; // D167: a variant's base gun
// Recorded sounds (user files in assets/audio/, 2026-11-09). Everything without a file stays synthesized
// (platform/SfxLibrary.js) — a file simply overrides the synth recipe of the same name when it is loaded.
//
// File fields: `file` (path from assets/audio/), `trim` — seconds of silence cut from the start (a shot must sound
// on the frame it is fired), `gain` — 1 for every file (user decision 2026-11-11: the user sets the volume in the files
// themselves — the game plays them at exactly that level, no own boost / cut).

export const AUDIO_DIR = 'assets/audio/';
const DIR = AUDIO_DIR;

/**
 * D87 (user request): no synthesized sounds in the game any more — only recorded files play, except these recipes:
 * the grenade toss and the evidence pickup (key card, drive, intel, the copy — and the medkit since D87). A sound
 * without a loaded file and not listed here stays silent (victory and the crates are files).
 */
export const SYNTH_KEEP = ['throw', 'levelUp'];

/**
 * Background music (H5: starts once on entering the main menu and never stops — menus, levels, results; the playlist
 * is shuffled → a random track first, then the other, never the same twice in a row). D82: only the user's two tracks
 * (the old bass bed under them is gone); the first track is decoded under the splash, so the menu opens with music.
 */
export const MUSIC_FILES = [`${DIR}bg1.mp3`, `${DIR}bg2.mp3`];

/**
 * D221 (user files): music scenes — one track each, looped while its scene lasts; the playlist above is the scene
 * 'main' (menus, levels, results). A change fades the playing track out (`out` s), then the next fades in (`in` s);
 * back on 'main' the playlist track goes on from where it was left (platform/Music.js; the choice: core/musicScene.js).
 */
export const MUSIC_SCENES = { comics: `${DIR}comics.mp3`, stealth: `${DIR}stels.mp3`, boss: `${DIR}boss.mp3` };
export const MUSIC_FADE = { out: 1.2, in: 2 };
/**
 * D222 (user: "as loud as the old tracks"): the scene tracks' levels — measured (BS.1770 integrated loudness): bg1 −23.1,
 * bg2 −23.5 LUFS; comics −11.6, stels −13.0, boss −13.0 LUFS → each brought down to −23.3 LUFS.
 */
export const MUSIC_GAIN = { comics: 0.261, stealth: 0.307, boss: 0.306 };
/** D222 (user): the training ground has no music — its own sounds only (its comic still has the comic's track). */
export const MUSIC_SILENT_LEVELS = ['training'];
/**
 * The story comic (D220) → 'comics'. The final level (the whole of it is the fight with Elliot) → 'boss'.
 * The stealth levels (an alarm / being seen fails a task there) → 'stealth' now and then: rolled once a visit
 * (a restart after a defeat keeps it), `chance` — the share of visits with it.
 */
export const MUSIC_BOSS_LEVELS = ['lighthouse'];
export const MUSIC_STEALTH = {
  levels: ['office', 'terminal', 'factory', 'bazaar', 'station', 'villa', 'lab', 'platform'],
  chance: 0.5,
};

/**
 * One-shot SFX files: name → file. The name is the Sfx name — a file named like a synth recipe replaces it
 * (`click`, `buy`, `kill`, `flare`, `defeat`, `victory`, `boom`). Played at the file's own level (gain 1); long tails are
 * kept, the voice limits in the callers keep them from piling up.
 */
// D199: a reload cue may play a slice of its file — `from` s into it, `dur` s long (WEAPON_SOUNDS below).
export const SFX_FILES = {
  click: { file: 'click.mp3', trim: 0.025, gain: 1 },
  buy: { file: 'buy.mp3', trim: 0.045, gain: 1 },
  defeat: { file: 'game-over.mp3', trim: 0.07, gain: 1 },
  victory: { file: 'game-win.mp3', trim: 0.05, gain: 1 },
  boom: { file: 'grenade.mp3', trim: 0.015, gain: 1 },            // frag grenade blast
  // D82 (user files): three enemy deaths — played on the kill only (a hit on an enemy makes no sound of its own)
  kill1: { file: 'enemies/enemy-killed1.mp3', trim: 0.05, gain: 1 },  // onsets measured: 0.061 / 0.063 / 0.032 s
  kill2: { file: 'enemies/enemy-killed2.mp3', trim: 0.05, gain: 1 },
  kill3: { file: 'enemies/enemy-killed3.mp3', trim: 0.02, gain: 1 },
  // D52 new files
  ricochet: { file: 'bullet.mp3', trim: 0.04, gain: 1 },               // a bullet stopped by a rock / wall / pad
  radio: { file: 'radio.mp3', gain: 1 },                               // D88 (user file): a dialogue opens
  // keeper (user files, player/): D56 footsteps — one whole walking loop (FOOTSTEPS below); hurt — 2 takes (D53)
  steps: { file: 'player/steps.mp3', gain: 1 },
  steps1: { file: 'player/steps1.mp3', gain: 1 },                     // D89 (user file): the training ground's steps
  steps3: { file: 'player/steps3.mp3', gain: 1 },                     // D93 (user file): steps on the office carpet
  // D93 (user files): the takedown's blows — the kick, then the hand (StealthDirector `takedownBlow`); the leading
  // silence trimmed so the hit sounds on the clip's contact frame
  legPunch: { file: 'player/leg-punch.mp3', trim: 0.12, gain: 1 },
  flip: { file: 'player/flip.mp3', trim: 0.04, gain: 1 },             // D98 (user file): the roll (≈ 1 s, the roll's own length)
  handPunch: { file: 'player/hand-punch.mp3', trim: 0.11, gain: 1 },
  // D132 (user files): the grenade toss (replaces the synth recipe of the same name); the heartbeat — looped while the
  // hero's health is critical (main.js, HEARTBEAT below)
  throw: { file: 'player/throw.mp3', gain: 1 },
  heartbeat: { file: 'player/heartbeat.mp3', gain: 1 },
  playerHurt1: { file: 'player/player-hitted1.mp3', gain: 1 },
  playerHurt2: { file: 'player/player-hitted2.mp3', trim: 0.025, gain: 1 },
  // D53 replacements of synthesized sounds: CC0 packs (sfx/CREDITS.txt), mixed / levelled into the file (gain 1)
  deny: { file: 'sfx/deny.mp3', gain: 1 },
  stamp: { file: 'sfx/stamp.mp3', gain: 1 },             // results journal stamp
  crateOpen: { file: 'sfx/crate-open.mp3', trim: 0.06, gain: 1 }, // D56 user file: the crate is opened
  'assault_rifle.shot': { file: 'rifle/rifle_shot.mp3', gain: 1 },
  'assault_rifle.reload1': { file: 'rifle/rifle_reload1.mp3', trim: 0.015, gain: 1 },
  'assault_rifle.reload2': { file: 'rifle/rifle_reload2.mp3', trim: 0.015, gain: 1 },
  'assault_rifle.reload3': { file: 'rifle/rifle_reload3.mp3', trim: 0.015, gain: 1 },
  'pistol.shot': { file: 'pistol/pistol-shot.mp3', trim: 0.044, gain: 1 },
  'pistol.reload1': { file: 'pistol/pistol-reload1.mp3', gain: 1 },
  'pistol.reload2': { file: 'pistol/pistol-reload2.mp3', gain: 1 },
  'pistol.reload3': { file: 'pistol/pistol-reload3.mp3', gain: 1 },
  'smg.shot': { file: 'smg/smg-shot.mp3', trim: 0.062, gain: 1 },
  'smg.reload1': { file: 'smg/smg-reload1.mp3', gain: 1 },
  'smg.reload2': { file: 'smg/smg-reload2.mp3', gain: 1 },
  'smg.reload3': { file: 'smg/smg-reload3.mp3', gain: 1 },
  // D196 (user files, NEW/audio): the shotgun's and the sniper rifle's own shots (the hero's and the enemies'); a pistol
  // and a rifle shot for the ENEMIES' guns — their fire no longer sounds like the hero's own (the leading silence
  // trimmed: the report on the frame it is fired)
  'shotgun.shot': { file: 'shotgun/shotgun-shot.mp3', trim: 0.045, gain: 1 },
  'sniper.shot': { file: 'sniper/sniper-shot.mp3', trim: 0.02, gain: 1 },
  'enemy.pistol.shot': { file: 'enemies/pistol-shot.mp3', trim: 0.06, gain: 1 },
  'enemy.rifle.shot': { file: 'enemies/rifle-shot.mp3', gain: 1 },
  // D196 (user file): the camera's shutter — the photo of the deal taken (one shot of the file: SHUTTER)
  shutter: { file: 'sfx/camera-shutter.mp3', gain: 1 },
  // D199 (user files, NEW/audio): the pump shotgun's shells loaded one by one and its pump (WEAPON_SOUNDS.shotgun); the
  // bolt rifle's reload — sliced into its three moves (bolt open, the magazine, bolt home); the second sniper report (the
  // heavy rifle's and the enemy marksman's — the long rolling tail; the M24 and the DMR keep the first one)
  'shotgun.reload': { file: 'shotgun/shotgun-reload.mp3', gain: 1 },
  'shotgun.rack': { file: 'shotgun/shotgun-rack.mp3', trim: 0.02, gain: 1 },
  'sniper.reload': { file: 'sniper/sniper-reload.mp3', gain: 1 },
  'sniper.shot2': { file: 'sniper/sniper-shot-2.mp3', trim: 0.02, gain: 1 },
  // D199 (user files): the guards' attention — a first glimpse (the meter starts filling), the hero spotted (the meter
  // full), the search for him begins (STEALTH_CUES); the long one's silent lead cut
  whooshLow: { file: 'sfx/whoosh-low.mp3', gain: 1 },
  whoosh: { file: 'sfx/whoosh.mp3', trim: 0.08, gain: 1 },
  whooshFinding: { file: 'sfx/whoosh-finding.mp3', trim: 0.22, gain: 1 },
  // D206 (user files, NEW/audio): a door opened / shut, a lift's doors opening — every level (DOOR_SOUNDS below)
  doorOpen: { file: 'sfx/door-open.mp3', gain: 1 },
  doorClose: { file: 'sfx/door-close.mp3', gain: 1 },
  liftOpen: { file: 'sfx/elevator-open.mp3', gain: 1 },
};

/**
 * D206 (user: "the new door sounds — fitted to the game's animations"): each cue is a slice of its file — `at` s into
 * it, `dur` s long (faded out over its last `fade` s) — started so that its loud moment falls on the frame it belongs
 * to (measured on the files): the handle's click (door open, 0.12 s in) as the leaf starts to swing / slide, the slam
 * (door close, 0.94 s in: `hit` s after `at`) as the leaf meets its frame, the lift's clunk (0.10 s in) as its doors
 * part. The lift has no closing file: its doors' slide out of the opening one (past the clunk), quieter. Heard up to
 * `range` units from the hero, fading by (1 − d / range)^k; one cue of a kind a frame (a door and its twin across a
 * wall — the nearer). `kinds` — the automatic doors heard (core/LevelWorld.js doors; the training ground's yard gates
 * and the barrier stay silent: no door to them).
 */
export const DOOR_SOUNDS = {
  open: { sfx: 'doorOpen', at: 0.07, dur: 0.55, hit: 0.05 },
  close: { sfx: 'doorClose', at: 0.8, dur: 0.82, hit: 0.14 },
  liftOpen: { sfx: 'liftOpen', at: 0.05, dur: 0.5, hit: 0.05, fade: 0.16 },
  liftClose: { sfx: 'liftOpen', at: 0.62, dur: 0.3, hit: 0, fade: 0.12, gain: 0.7 },
  range: 560, k: 1.4, voices: 3,
  kinds: ['wood', 'metal', 'secure', 'glass'],
};

/**
 * D199 (user: whoosh low on a first glimpse, whoosh when spotted, whoosh finding when they search for him; the alarm
 * when the cameras raise it): one cue per moment, never again within `gap` s (several guards at once — one sound).
 * `alarm` — the alarm's sound (TODO the user's recording: NEW/audio has none yet — need.txt; silent until the file
 * `sfx/alarm.mp3` is in LEVEL_SFX). `noticeFrom` — a glimpse counts when the guard's meter starts from below it.
 */
export const STEALTH_CUES = {
  notice: { sfx: 'whooshLow', gap: 2.5, gain: 1 },
  spotted: { sfx: 'whoosh', gap: 1.5, gain: 1 },
  search: { sfx: 'whooshFinding', gap: 6, gain: 1 },
  alarm: { sfx: 'alarm', gap: 8, gain: 1 },
  noticeFrom: 0.02,
};

/** D196: the shutter's one shot in its file (the mirror's clack, the shutter's close) — [s from its start, s long]. */
export const SHUTTER = { sfx: 'shutter', at: 0.16, dur: 0.42 };

/**
 * D196: the chase's engine — its note follows the car's revs in its gear (note = fRef × (idle + rev × revs), a touch
 * higher on the nitro), its level the throttle; `ease` s to follow; `fade` s in / out.
 * D199 (user: "the car's sound is poor and does not fit — redo it carefully"): no more one loop held at one note (its
 * timbre never changed, read far off its pitch it whined). GRANULAR (platform/Sfx.js granular): short grains of the
 * user's own recording (sfx/engine-drive.mp3 = NEW/audio/drive.mp3) read at the spot where the real car had that note —
 * `map` [note Hz, s in the file, the note there] (tools/build-chase-engine-map.py: its two gears tracked; the slow second
 * gear wherever it reaches) — so each rev sounds as the car did at it; only the last few % are pitched. On the gas — full
 * (`gas`) and open; off it — quieter (`off`) and muffled (`muffle` Hz: the engine braking); `grain` s, `jitter` s.
 */
export const ENGINE = {
  sfx: 'engine', fRef: 240, idle: 0.62, rev: 0.72, nitro: 0.1, reverse: 0.75, gas: 0.66, off: 0.4, open: 11000, muffle: 1900,
  grain: 0.09, jitter: 0.008, ease: 0.08, fade: 0.5,
  map: [[140, 1.8, 164.5], [150, 1.8, 164.5], [160, 1.8, 164.5], [170, 1.874, 170.0], [180, 2.007, 180.0], [190, 2.138, 190.0], [200, 4.758, 200.0], [210, 5.107, 210.0], [220, 5.453, 220.0], [230, 5.795, 230.0], [240, 6.134, 240.0], [250, 6.468, 250.0], [260, 6.801, 260.0], [270, 7.129, 270.0], [280, 7.454, 280.0], [290, 3.386, 290.0], [300, 3.505, 300.0], [310, 3.622, 310.0], [320, 3.739, 320.0], [330, 3.825, 327.5], [340, 3.825, 327.5]],
};

/** D199: the engine's grain spot and its rate for a note (Hz): the map's nearest row below, the rest pitched. */
export function engineGrainAt(hz, out = { pos: 0, rate: 1 }) {
  const M = ENGINE.map;
  let r = M[0];
  for (const q of M) if (q[0] <= hz) r = q; else break;
  const n = hz - r[0] < 10 && r !== M[M.length - 1] ? M[M.indexOf(r) + 1] : null;
  // between two rows of the same gear: the spot in between (its note rises with it); across gears — the lower row's
  const k = n && Math.abs(n[1] - r[1]) < 0.6 ? (hz - r[0]) / (n[0] - r[0]) : 0;
  const pos = r[1] + (n ? (n[1] - r[1]) * k : 0), note = r[2] + (n ? (n[2] - r[2]) * k : 0);
  out.pos = pos; out.rate = hz / note;
  return out;
}

/**
 * Keeper footsteps (D56, user decision): the whole `steps` file loops only while he walks and stops at once when he
 * stops (or dashes, dies, the game pauses). Playback speed follows his speed: rate = speed / base speed (upgrades,
 * perks, salt pools), clamped to minRate…maxRate. D59: rate = speed / refSpeed — the recording's tempo fits a walk at
 * 112 (the D56 speed), so the slower keeper (95) steps slower too.
 */
// D87 (user request: the steps follow the animation): rate = steps per second of the hero's legs clips (2 per gait
// cycle, renderer) / the recording's own pace (stepsPerSec: onsets measured every 0.505 s); refSpeed — the fallback
export const FOOTSTEPS = { sfx: 'steps', minSpeed: 8, minRate: 0.5, maxRate: 2.0, refSpeed: 112, stepsPerSec: 1.98 };
/** D89 (user request): a level's own steps recording (level.footsteps) — the training ground (outdoor ground) uses
 * steps1, the office keeps `steps`. stepsPerSec — that recording's own pace. */
// steps1: 4.15 s, 8 steps (onsets measured in the browser, D89) → 1.93 per second
// D90 (user: the steps follow his speed): its steps are uneven (0.3–0.8 s apart) — looped, they never matched the
// legs. So each foot put down by the animation (render3d/humans.js footfalls) plays ONE step cut from the recording:
// slices [start, length] (s) measured on its loudness (browser decode), one at random, never the same twice.
// D93 (user: every sound in exact step): every recording is cut into steps — each foot put down by the animation plays
// one slice [start, length] (s, measured on the loudness in the browser), at random, never the same twice in a row.
// The recording follows the floor under him: the office's hard floors `steps`, its carpets (the open-plan carpet, the
// rugs) `steps3`, the training ground `steps1`. The volume follows his stance (FOOTSTEP_GAIN).
export const STEP_SETS = {
  hard: { sfx: 'steps', gain: 1, slices: [[0.05, 0.42], [0.57, 0.42], [1.08, 0.42], [1.58, 0.42], [2.11, 0.42], [2.58, 0.42], [3.09, 0.3]] },
  // D97 (user: the carpet steps were barely heard): its recording peaks 3.5× lower than `steps` (0.027 vs 0.094,
  // measured) — levelled to the hard floor's
  carpet: { sfx: 'steps3', gain: 3.5, slices: [[0.06, 0.32], [0.55, 0.3], [0.86, 0.3], [1.17, 0.32], [1.58, 0.34]] },
  outdoor: { sfx: 'steps1', gain: 0.9, slices: [[0.09, 0.4], [0.58, 0.4], [1.38, 0.32], [2.02, 0.4], [2.6, 0.42], [3.26, 0.42], [3.78, 0.36]] },
  // D196 (user file: steps in ankle-deep water — the cistern, level 6): 18 steps cut at each splash's onset (measured on
  // its loudness after a browser decode), each ending before the next foot's lift out of the water; the third number —
  // its own gain (the loudest / the quietest brought within ±2.5 dB of the rest). Its level is the hard floor's (median
  // −44.8 dB against −45.0) — no gain of the set's own.
  water: {
    sfx: 'waterSteps', gain: 1,
    slices: [[0.28, 0.36, 1.07], [0.885, 0.36], [1.475, 0.36], [2.08, 0.28], [2.53, 0.36, 1.04], [3.215, 0.36, 0.93], [3.81, 0.36], [4.395, 0.36], [4.975, 0.36], [5.54, 0.36], [6.13, 0.36], [6.7, 0.36], [7.285, 0.36], [8.25, 0.36, 0.82], [9.06, 0.36, 0.63], [9.625, 0.36], [10.2, 0.36], [10.82, 0.36]],
  },
  // D199 (user file: steps in the snow — the plant's yards, the mansion's garden, the Alps): 24 crunches cut at each one's
  // onset (measured on its loudness), each ending before the next (≤ 0.34 s); the loud / quiet ones brought within
  // ±2.5 dB of the rest (median −46.4 dB against the hard floor's −45.9 — no gain of the set's own)
  snow: {
    sfx: 'snowSteps', gain: 1,
    slices: [[0.365, 0.28, 1.06], [0.675, 0.29], [0.995, 0.34], [1.57, 0.34], [1.94, 0.34], [2.325, 0.34, 0.69], [2.71, 0.34], [3.165, 0.34, 0.83], [3.805, 0.34, 0.92], [4.33, 0.34], [4.765, 0.3, 1.53], [5.095, 0.34, 0.82], [5.58, 0.34], [6.13, 0.34], [6.5, 0.25, 0.89], [6.775, 0.29], [7.095, 0.34], [7.75, 0.34], [8.21, 0.34], [8.64, 0.34, 0.75], [9.005, 0.34], [9.375, 0.28], [9.69, 0.34], [10.18, 0.34]],
  },
};
/** D199: the floors (zones' `floor`, the level's `outside`) that crunch like snow; the deep snow (level.snow) too. */
export const SNOW_FLOORS = new Set(['snow', 'snow_path', 'snow_soil', 'snow_concrete', 'av_snow', 'av_trodden', 'av_slush']);
/**
 * D199 (user file: a bomb's tick — "once, looped, from the first charge planted"): the loop starts with the first charge
 * set and runs while any is set; its level follows the hero's distance to the nearest one: `near` × (1 − d / range)^k
 * (the file is quiet — −37 dB at its peak — so `near` lifts it to the steps' level beside a charge), eased over `ease` s.
 */
export const BOMB_TICK = { sfx: 'bombTick', near: 3, range: 720, k: 1.5, ease: 0.2, fade: 0.4 };
/**
 * D196: the enemies' steps in the water are heard too (in the dark cistern: someone wading near) — one splash per foot
 * their animation puts down, out to `range` units from the hero, fading with the distance (gain × (1 − d / range)^k),
 * `voices` at once (apart from the hero's own).
 */
export const WADE_HEARD = { range: 620, gain: 0.85, k: 1.4, voices: 3 };
/** The floors (data/levels zones `floor`) that sound like carpet; rugs (props) too. */
// D204 (user: "the steps by what is under the feet — on every level"): every carpeted floor and every rug of the levels;
// the soft ground (grass, gravel, earth, a lawn bed, a gravel path) — the training ground's recording (`outdoor`)
export const CARPET_FLOORS = new Set(['carpet', 'em_carpet']);
export const CARPET_PROPS = new Set(['rug_large', 'rug_small', 'mf_rug_study', 'mf_rug_red', 'mf_rug_green', 'mf_rug_lounge', 'mf_runner_bed', 'mf_runner_lobby',
  'em_rug_billiards', 'em_rug_dining', 'em_rug_study', 'ib_floor_rug_large', 'ib_floor_rug_small', 'rs_office_rug', 'rs_ottoman_carpet', 'rs_reception_runner',
  'av_lounge_rug', 'av_suite_rug', 'al_lounge_rug', 'al_suite_rug']);
export const SOFT_FLOORS = new Set(['grass', 'grass_soil', 'gravel', 'track_bed', 'rs_lawn', 'soil', 'dirt']);
/** D93 (user): crouched (or in cover) — quiet; walking upright in stealth — softer; running / the normal pace — full. */
export const FOOTSTEP_GAIN = { crouch: 0.42, walk: 0.72, run: 1 };
/**
 * D132 (user): the heartbeat starts when his health falls to `from` of the maximum (the blood frame strong) and fades
 * out (`fade` s) once it is back above `to` — or the level is not running.
 */
export const HEARTBEAT = { sfx: 'heartbeat', from: 0.35, to: 0.5, fade: 0.6 };
/** The keeper is hurt (D53): one of the user's two takes at random (synth 'playerHurt' while they load). */
export const PLAYER_HURT_SFX = ['playerHurt1', 'playerHurt2'];

/** D82: an enemy killed — one of these at random (never the same twice in a row). */
export const ENEMY_KILL_SFX = ['kill1', 'kill2', 'kill3'];

/**
 * D151 (the user's sounds, NEW/audio — Freesound CC0, sfx/CREDITS.txt; tools/build-level-sounds.py levels them in the
 * files): loaded with the first level that names them (level.sounds), not at start (weight, ~1.8 MB of WAV loops).
 */
export const LEVEL_SFX = {
  // (D206: the stairs door's creak — the user's door sounds now, SFX_FILES doorOpen / doorClose, every level)
  heliLoop: { file: 'sfx/heli-loop.wav', gain: 1 },  // the police helicopter while its lamp is on (the flat's roofs)
  sirenLoop: { file: 'sfx/siren-loop.wav', gain: 1 }, // sirens far off once the street is the police's
  rainLoop: { file: 'sfx/rain-loop.wav', gain: 1 },  // Marseille's rain (STORY_DESIGN_D133: night rain, the downpour)
  boat: { file: 'sfx/boat.wav', gain: 1 },           // the dispatcher's boat started as he casts off
  // D196 (user files): steps in the water (the cistern — STEP_SETS.water), the chase's engine (ENGINE)
  waterSteps: { file: 'player/water-steps.mp3', gain: 1 },
  engine: { file: 'sfx/engine-drive.mp3', gain: 1 }, // (D199: the user's drive.mp3 itself — the engine's grains, ENGINE)
  // D199 (user files): steps in the snow (STEP_SETS.snow), the planted charges' tick (BOMB_TICK)
  snowSteps: { file: 'player/snow-steps.mp3', gain: 1 },
  bombTick: { file: 'sfx/bomb-tick.mp3', gain: 1 },
};

/**
 * D151: a level's ambient loops (level.ambience: { rain, siren: the fact it starts on }): the gain outdoors / under a
 * roof (the hero's zone: level.indoor — areas / zones; `all` — the whole level is inside), the fade (s).
 * D155 (user: the rain's sound fitted to the open air): outside — full and bright; under a roof — quieter and muffled
 * through the walls (a low-pass at `muffle` Hz; `open` Hz outside), eased over `ease` s as he goes in / out.
 */
export const AMBIENCE = {
  // D162 (user: quieter, not rain on a roof): the file is the open-air downpour now (its low end cut) — under a roof
  // it is let through a little higher (its energy is above ~600 Hz)
  rain: { sfx: 'rainLoop', out: 1, in: 0.2, muffle: 900 },
  siren: { sfx: 'sirenLoop', out: 1, in: 0.55, muffle: 1400 },
  heli: { sfx: 'heliLoop', out: 1, in: 0.6, muffle: 1200 },
  open: 16000,
  near: 300, // D156: units from the open air over which the sounds rise from `in` to `out` (deep inside: `in`)
  ease: 0.9,
  fade: 0.8,
};

/**
 * Weapon sounds. A weapon without an entry (or without `shot` / `reload`) uses the synthesized fallback below.
 *
 * shot: `sfx` — the Sfx name; `pitch` — random ± pitch spread per shot (repeated shots must not sound identical);
 *       `vol` — random volume dip per shot (0 since D52: the file level as is);
 *       `voices` — max overlapping shots: the oldest fades out (fast weapons stay crisp instead of a wash).
 * reload: cues placed on the REAL reload timeline (base duration × upgrades × perks), so the sound always matches the
 *       reload ring and the moment the magazine refills:
 *       `hit` — where the key click is inside the file (s); `at` — where that click lands in the reload
 *       (0 = reload start, 1 = magazine full). A shorter reload (upgrades/perks) plays the cues closer together and up
 *       to `maxRate` faster (pitch stays natural); `refDuration` — the reload length the cues were laid out for.
 *       `cut` — the clip fades out when the next cue starts (a long clip that must not run past the reload).
 */
export const WEAPON_SOUNDS = {
  pistol: {
    shot: { sfx: 'pistol.shot', pitch: 0.04, vol: 0, voices: 2 },
    reload: {
      refDuration: 1.25,
      maxRate: 1.12,
      cues: [
        { sfx: 'pistol.reload1', hit: 0.42, at: 0.28 }, // magazine released
        { sfx: 'pistol.reload2', hit: 0.20, at: 0.62 }, // new magazine seated
        { sfx: 'pistol.reload3', hit: 0.38, at: 1.0 },  // slide released = ready to fire
      ],
    },
  },
  smg: {
    shot: { sfx: 'smg.shot', pitch: 0.035, vol: 0, voices: 3 },
    reload: {
      refDuration: 1.8,
      maxRate: 1.12,
      cues: [
        { sfx: 'smg.reload1', hit: 0.29, at: 0.22 }, // magazine out
        { sfx: 'smg.reload2', hit: 0.36, at: 0.62 }, // new magazine in
        { sfx: 'smg.reload3', hit: 0.04, at: 1.0 },  // bolt released = ready
      ],
    },
  },
  // D52: assault rifle files (rifle/ folder): shot + three reload cues — magazine out, magazine in, bolt = ready
  assault_rifle: {
    shot: { sfx: 'assault_rifle.shot', pitch: 0.035, vol: 0, voices: 3 },
    reload: {
      refDuration: 1.65,
      maxRate: 1.12,
      cues: [
        { sfx: 'assault_rifle.reload1', hit: 0.01, at: 0.2 },  // magazine out
        { sfx: 'assault_rifle.reload2', hit: 0.15, at: 0.62 }, // new magazine in
        { sfx: 'assault_rifle.reload3', hit: 0.01, at: 1.0 },  // bolt released = ready to fire
      ],
    },
  },
};

// D88: the hero's M4A1 — the assault rifle files
WEAPON_SOUNDS.rifle = WEAPON_SOUNDS.assault_rifle;

// D85: the silenced pistol — the pistol's own shot, higher and much quieter (a "pfft"), the same reload
WEAPON_SOUNDS.pistol_sd = { shot: { sfx: 'pistol.shot', pitch: 0.04, vol: 0, voices: 2, rate: 1.55, gain: 0.32 }, reload: WEAPON_SOUNDS.pistol.reload };

// D196 (user files): the sniper rifles' and the shotguns' own shots (their variants too — `base`).
// D199 (user files): their own reloads. The bolt rifle's recording is one quick reload (0.9 s) — cut into its three
// moves (`from` / `dur`: a slice of the file) and laid along the 2.6 s reload: the bolt opened, the magazine swapped
// mid-way, the bolt home as it ends. The pump gun loads shell after shell (one every 0.38 s in the file) — it starts at
// the second shell (five heard in the 2.4 s, faded when the pump comes) and the pump racks it as the reload ends; after
// each shot the pump is worked (`after`: a delay behind the report, not after the last shell — the reload racks it).
const SNIPER_RELOAD = {
  refDuration: 2.6,
  maxRate: 1.12,
  cues: [
    { sfx: 'sniper.reload', from: 0.05, dur: 0.37, hit: 0.04, at: 0.03 }, // bolt up and back
    { sfx: 'sniper.reload', from: 0.42, dur: 0.36, hit: 0.05, at: 0.45 }, // the magazine out and in
    { sfx: 'sniper.reload', from: 0.8, dur: 0.75, hit: 0.09, at: 1.0 },   // bolt home = ready
  ],
};
WEAPON_SOUNDS.sniper = { shot: { sfx: 'sniper.shot', pitch: 0.03, vol: 0, voices: 2 }, reload: SNIPER_RELOAD };
WEAPON_SOUNDS.sniper_heavy = { shot: { sfx: 'sniper.shot2', pitch: 0.03, vol: 0, voices: 2 }, reload: SNIPER_RELOAD };
const SHOTGUN_RELOAD = {
  refDuration: 2.4,
  maxRate: 1.12,
  // D205: shell by shell — one shell's click per shell taken (a slice of the recording), the rack at the end
  perShell: { sfx: 'shotgun.reload', from: 0.5, dur: 0.36, hit: 0.13 },
  cues: [
    { sfx: 'shotgun.reload', hit: 0.63, at: 0.05, cut: true }, // the shells, one by one (from the second)
    { sfx: 'shotgun.rack', hit: 0.37, at: 1.0 },               // the pump racked = ready
  ],
};
WEAPON_SOUNDS.shotgun = { shot: { sfx: 'shotgun.shot', pitch: 0.04, vol: 0, voices: 2, after: { sfx: 'shotgun.rack', delay: 0.34, gain: 0.8 } }, reload: SHOTGUN_RELOAD };
// (the semi-automatic AS-12 and the double-barrel work no pump after a shot)
WEAPON_SOUNDS.shotgun_auto = { shot: { sfx: 'shotgun.shot', pitch: 0.04, vol: 0, voices: 2 }, reload: SHOTGUN_RELOAD };
WEAPON_SOUNDS.shotgun_double = WEAPON_SOUNDS.shotgun_auto;

/** Fallback for weapons without own files (user decision 2026-11-09: synthesized, as before). */
export const DEFAULT_WEAPON_SOUNDS = {
  shot: { sfx: 'shot', pitch: 0.08, vol: 0, voices: 3 },
  reload: {
    refDuration: 0, // never sped up
    maxRate: 1,
    cues: [
      { sfx: 'reload', hit: 0, at: 0 },    // magazine out (two clicks)
      { sfx: 'reloadEnd', hit: 0, at: 1 }, // slide racked — exactly when the magazine is full
    ],
  },
};

export function weaponSounds(weaponId) {
  const W = WEAPONS[weaponId];
  const w = WEAPON_SOUNDS[weaponId] || (W && W.base && WEAPON_SOUNDS[W.base]) || {}; // (D167: a variant — its base gun's)
  return { shot: w.shot || DEFAULT_WEAPON_SOUNDS.shot, reload: w.reload || DEFAULT_WEAPON_SOUNDS.reload };
}
