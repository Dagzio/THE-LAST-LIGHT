// D206 (user files NEW/audio — door open, door close, elevator open: "fitted to the game's animations"): the doors heard
// as the game draws them.
//   - A stairs door (level.stairs; run.doorOpen: its id → the game time it opened; the leaf by DOOR_SWING): the handle's
//     click as the leaf starts to swing, the slam as it meets the frame. A lift (`lift`): the clunk as its doors part,
//     their slide as they close.
//   - An automatic door (core/LevelWorld.js; run.doors: `open` 0…1 easing to `target`): the click as it starts to open
//     from shut; the slam started so that it falls on the moment the leaf shuts — cut short if it opens again first.
// Quieter with the distance from the hero (DOOR_SOUNDS.range / k); a stairs door of another part of the level (its
// `area` — another floor drawn apart, the other side of a building's wall) is not heard; one cue of a kind a frame — the
// nearest (a building's door and its twin across the wall swing together). Presentation only: reads the run, never changes it; the game
// clock (a pause, a dialogue — nothing moves, nothing sounds).
import { Sfx } from './Sfx.js';
import { DOOR_SOUNDS } from '../data/sounds.js';
import { DOOR_SWING } from '../data/player.js';
import { DOOR } from '../core/LevelWorld.js';

const KINDS = new Set(DOOR_SOUNDS.kinds);
const CUES = ['open', 'close', 'liftOpen', 'liftClose'];
const FRESH = 0.25; // s: a door that opened / shut longer ago than this when first seen (a checkpoint, a start) — silent
const QUIET = 0.02; // below this gain — not played

/** Gain of a door at (x, y) heard by the hero p (0 out of range). */
function heard(p, x, y) {
  const d = Math.hypot(x - p.x, y - p.y);
  if (!Number.isFinite(d) || d >= DOOR_SOUNDS.range) return 0;
  return Math.pow(1 - d / DOOR_SOUNDS.range, DOOR_SOUNDS.k);
}

function play(C, gain, offset = C.at, dur = C.dur, cut = false) {
  return Sfx.play(C.sfx, 0.97 + Math.random() * 0.06, { offset, dur, fade: C.fade, gain: gain * (C.gain ?? 1), voices: DOOR_SOUNDS.voices, key: 'doors', cut });
}

/** Wires the door sounds to the game's frames (once, at start). */
export function wireDoorSounds(game) {
  let run = null, stairs = null;  // the run heard; its stairs doors: id → { x, y, lift, area }
  let areas = null, here = null;  // its rooms' parts of the level (zone id → area); the hero's (the last known)
  const swung = new Map();        // stairs door id → { t0, shut } (its opening heard, its closing heard)
  const auto = new Map();         // automatic door (its run state) → { open, target, h } — last frame's; a closing's handle
  const best = { open: 0, close: 0, liftOpen: 0, liftClose: 0 }; // this frame: the loudest of each cue

  game.onFrame(() => {
    const r = game.run;
    if (r !== run) {
      run = r; swung.clear(); auto.clear(); here = null;
      stairs = new Map(); areas = new Map();
      for (const s of (r && r.level.stairs) || []) if (s.door) stairs.set(s.id, { x: s.door.x, y: s.door.y, lift: !!s.lift, area: s.area || null });
      for (const z of (r && r.level.zones) || []) areas.set(z.id, z.area || null);
      if (r && r.doorOpen) for (const [id, t0] of r.doorOpen) swung.set(id, { t0, shut: true }); // (already open: never heard)
    }
    const p = r && r.player;
    if (!p || game.loading) return;
    const now = game.clock.time;
    const zid = r.levelWorld ? r.levelWorld.zoneAt(p.x, p.y) : null;
    if (zid) here = areas.get(zid) || null; // (in a doorway — the part he was in)
    for (const k of CUES) best[k] = 0;
    const cue = (k, x, y) => { const g = heard(p, x, y); if (g > best[k]) best[k] = g; };

    // stairs doors / lifts
    if (r.doorOpen) {
      for (const [id, t0] of r.doorOpen) {
        const s = stairs.get(id);
        if (!s) continue;
        let h = swung.get(id);
        if (here && s.area && s.area !== here) { // (another part — not heard: its opening / closing passes unheard)
          if (!h || h.t0 !== t0) swung.set(id, { t0, shut: true }); else h.shut = true;
          continue;
        }
        const age = now - t0;
        if (!h || h.t0 !== t0) {
          h = { t0, shut: false };
          swung.set(id, h);
          if (age >= 0 && age < FRESH) cue(s.lift ? 'liftOpen' : 'open', s.x, s.y);
        }
        // the slam on the frame the leaf meets the frame (DOOR_SWING: shut at hold + shut); a lift's slide as it starts
        const at = s.lift ? DOOR_SWING.hold : DOOR_SWING.hold + DOOR_SWING.shut - DOOR_SOUNDS.close.hit;
        if (!h.shut && age >= at) { h.shut = true; if (age < at + FRESH) cue(s.lift ? 'liftClose' : 'close', s.x, s.y); }
      }
    }

    // automatic doors
    for (const d of r.doors || []) {
      if (!KINDS.has(d.def.kind)) continue;
      const a = auto.get(d);
      if (!a) { auto.set(d, { open: d.open, target: d.target, h: null }); continue; }
      const closing = d.target < d.open, was = a.target < a.open;
      if (!d.forced) {
        if (a.open === 0 && d.open > 0) cue('open', d.def.x, d.def.y); // starts to open from shut
        if (closing && !was) {
          // its slam (`at` + `hit` s into the file) lands as it shuts — open × openTime s from now
          const C = DOOR_SOUNDS.close, g = heard(p, d.def.x, d.def.y), left = d.open * DOOR.openTime;
          const offset = Math.max(0, C.at + C.hit - left);
          if (g > QUIET) a.h = play(C, g, offset, C.at + C.dur - offset, true);
        }
      }
      if (a.h && (d.target > d.open || d.open >= 1)) { a.h.stop(0.04); a.h = null; } // opening again: no slam
      if (d.open === 0) a.h = null; // shut — its tail plays out
      a.open = d.open; a.target = d.target;
    }

    for (const k of CUES) if (best[k] > QUIET) play(DOOR_SOUNDS[k], best[k]);
  });
}
