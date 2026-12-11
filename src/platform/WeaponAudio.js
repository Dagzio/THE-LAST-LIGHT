// Weapon sounds (user request 2026-11-09): every weapon sound follows what the keeper actually does.
// - Shot: on the 'shot' event (the frame the round leaves), small random pitch/volume spread, voice limit.
// - Reload: cues are laid on the REAL reload of this weapon (base × upgrades × perks) and fired by the SIMULATION clock
//   after each step, so they freeze with pause / shop / tutorial / hidden tab, never run ahead of the reload ring and
//   the last cue lands exactly when the magazine is full. A cue that falls between two steps starts that much into
//   its file, so the timing stays exact at any frame rate. A cancelled reload (new run, re-equip) drops its cues.
// Presentation only: reads the weapon state, never changes it. Math.random is cosmetic here (not gameplay).
import { Sfx } from './Sfx.js';
import { weaponSounds, DEFAULT_WEAPON_SOUNDS } from '../data/sounds.js';

const spread = (k) => (k > 0 ? (Math.random() * 2 - 1) * k : 0);

export class WeaponAudio {
  /** @param {import('../core/GameEvents.js').GameEvents} events */
  constructor(events) {
    this.cur = null; // reload being voiced: {w, start, rate, cues:[{sfx, startAt, offset}], next}
    events.on('shot', (x, y, angle, weaponId) => this.shot(weaponId));
  }

  /** Sounds of a weapon; a set whose file is missing falls back to the synthesized one (never silent). */
  sounds(weaponId) {
    const s = weaponSounds(weaponId);
    return {
      shot: Sfx.has(s.shot.sfx) ? s.shot : DEFAULT_WEAPON_SOUNDS.shot,
      reload: s.reload.cues.every((c) => Sfx.has(c.sfx)) ? s.reload : DEFAULT_WEAPON_SOUNDS.reload,
    };
  }

  shot(weaponId) {
    const s = this.sounds(weaponId).shot;
    // Only ever quieter than the file level (no clipping on overlaps); pitch both ways.
    Sfx.play(s.sfx, (s.rate || 1) * (1 + spread(s.pitch)), { gain: (s.gain ?? 1) * (1 - Math.random() * (s.vol || 0)), voices: s.voices });
    // D199: a sound after the report (the pump worked) — timed on the simulation clock (update), so a pause holds it
    this.after = s.after && Sfx.has(s.after.sfx) ? { a: s.after, weaponId, due: NaN } : null;
  }

  /** Reload plan: where each cue starts on this reload's timeline (s from its start) and from where in its file. */
  plan(w) {
    const duration = Math.max(0, w.reloadEndsAt - w.reloadStartedAt);
    const r = this.sounds(w.weaponId).reload;
    const rate = r.refDuration > 0 && duration > 0 ? Math.min(r.maxRate || 1, Math.max(1, r.refDuration / duration)) : 1;
    // D205: a shotgun's shells one by one — a click per shell it takes, spread over the time before the rack
    const n = r.perShell && w.reloadShells > 0 && Number.isFinite(w.reloadShells) ? w.reloadShells : 0;
    const src = n ? [...Array.from({ length: n }, (_, k) => ({ ...r.perShell, at: (duration - 0.45) * ((k + 0.5) / n) / Math.max(0.01, duration) })), ...r.cues.filter((q) => q.at >= 1)] : r.cues;
    const cues = src.map((q) => {
      const startAt = q.at * duration - q.hit / rate; // the key click lands at `at` of the reload
      const from = q.from > 0 ? q.from : 0; // (D199: a slice of the file — `from` s into it, `dur` s long)
      const c = startAt >= 0 ? { sfx: q.sfx, startAt, offset: from } : { sfx: q.sfx, startAt: 0, offset: from - startAt * rate };
      c.end = q.dur > 0 ? from + q.dur : Infinity;
      c.cut = !!q.cut;
      return c;
    }).filter((c) => c.offset < c.end).sort((a, b) => a.startAt - b.startAt);
    // a `cut` clip fades out when the next cue starts (the shotgun shells stop when the pump comes)
    for (let i = 0; i < cues.length; i++) cues[i].stopAt = cues[i].cut && i + 1 < cues.length ? cues[i + 1].startAt : Infinity;
    return { w, start: w.reloadStartedAt, rate, cues, next: 0, live: [] };
  }

  /** Fades out the cut clips still sounding (a cancelled reload must not keep clicking). */
  _stopLive(c, t = Infinity) {
    for (let i = c.live.length - 1; i >= 0; i--) {
      if (t >= c.live[i].stopAt) { c.live[i].h.stop(); c.live.splice(i, 1); }
    }
  }

  /** Called after every simulation step (Game.update). */
  update(run, time) {
    const w = run ? run.weapon : null;
    const af = this.after;
    if (af) { // D199: the pump after a shot — not if he put the gun away, ran dry (the reload racks it) or reloads
      if (!Number.isFinite(af.due)) af.due = time + af.a.delay;
      if (!w || w.weaponId !== af.weaponId || w.reloading || w.ammo <= 0) this.after = null;
      else if (time >= af.due) { this.after = null; Sfx.play(af.a.sfx, 0.97 + Math.random() * 0.06, { gain: af.a.gain ?? 1, voices: 1 }); }
    }
    if (w && w.reloading && (!this.cur || this.cur.w !== w || this.cur.start !== w.reloadStartedAt)) {
      if (this.cur) this._stopLive(this.cur);
      this.cur = this.plan(w);
    }
    const c = this.cur;
    if (!c) return;
    if (c.w !== w || c.start !== w.reloadStartedAt) { this._stopLive(c); this.cur = null; return; } // another run / reload
    const t = time - c.start;
    while (c.next < c.cues.length && c.cues[c.next].startAt <= t) {
      const q = c.cues[c.next++];
      const off = q.offset + (t - q.startAt) * c.rate;
      if (off >= q.end) continue; // (its slice already over)
      const h = Sfx.play(q.sfx, c.rate, { offset: off, cut: q.cut, dur: Number.isFinite(q.end) ? q.end - off : 0 });
      if (h) c.live.push({ h, stopAt: q.stopAt });
    }
    this._stopLive(c, t);
    // Kept until the reload is over (all cues done or not): dropping it earlier would plan the same reload again.
    if (!w.reloading) { this._stopLive(c); this.cur = null; } // the end step has just fired the last cues
  }
}
