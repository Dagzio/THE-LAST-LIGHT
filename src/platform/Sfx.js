// SFX context (vanilla.md §5): never suspended; muted by flags while hidden/blurred/rotated.
// Every play() wakes its own context (rule 9); buffers are reused across rebuilds (rule 1).
// Sounds are synthesized (SfxLibrary) unless a recorded file of the same name is loaded (data/sounds.js) — files are
// decoded once in an OfflineAudioContext, so the AudioBuffers are context-free and survive the iPhone rebuild too.
import { newCtx, closeCtx } from './audioCommon.js';
import { buildSfxBuffer, SFX_NAMES } from './SfxLibrary.js';
import { Prefs } from './Prefs.js';
import { SYNTH_KEEP } from '../data/sounds.js';

const SYNTH_OK = new Set(SYNTH_KEEP); // D87: the only synthesized sounds still played

const decode = (c, data) => new Promise((resolve, reject) => {
  const p = c.decodeAudioData(data, resolve, reject); // callback form for old Safari, promise form elsewhere
  if (p && typeof p.then === 'function') p.then(resolve, reject);
});

export const Sfx = (() => {
  let ac = null;
  let on = Prefs.getSoundOn();
  const muted = new Set(); // reasons: 'focus', 'orientation'
  const bufs = {};
  const files = {};        // name → {trim, gain} of a loaded recorded file
  let warming = false, loading = 0; // D76: background audio work in progress (Sfx.busy)
  const voices = {};       // name → playing [{s, g}] (only for sounds with a voice limit)
  const loops = new Set(); // D56: playing loops (footsteps) — stopped on mute / sound off / rebuild
  const stopLoops = () => { for (const h of [...loops]) h.stop(); };

  const ctx = () => (ac ??= newCtx());
  const wake = () => {
    const a = ctx();
    if (a && a.state !== 'running') a.resume().catch(() => {}); // from 'suspended' and 'interrupted'
  };

  // Voice limit: the oldest copy fades out in ~10 ms (no click) so rapid fire stays crisp instead of a wash.
  function limit(a, name, s, g, max) {
    const list = (voices[name] ??= []);
    const v = { s, g };
    list.push(v);
    s.onended = () => { const i = list.indexOf(v); if (i >= 0) list.splice(i, 1); };
    while (list.length > max) {
      const old = list.shift();
      try {
        old.g.gain.setTargetAtTime(0, a.currentTime, 0.008);
        old.s.stop(a.currentTime + 0.05);
      } catch (e) { /* already stopped */ }
    }
  }

  return {
    ctx,
    wake,
    alive: () => ac,
    /** True if `name` can sound (a loaded file or a synth recipe). */
    has: (name) => !!files[name] || (SYNTH_OK.has(name) && SFX_NAMES.includes(name)),
    /**
     * @param {number} [rate] playbackRate (pitch variation for repeated sounds, GDD §18)
     * @param {{gain?:number, offset?:number, voices?:number, key?:string}} [opts] gain × the file's own gain; offset — seconds
     *   into the sound (after the file's trimmed silence); voices — max copies of this sound at once (of its `key` group);
     *   dur — only this long a slice, faded out over its last `fade` s (0.08 by default); cut — returns a handle to stop it
     */
    play(name, rate = 1, opts = null) {
      const a = ctx();
      if (!on || muted.size > 0 || !a) return;
      if (!files[name] && !SYNTH_OK.has(name)) return; // D87: no synthesized fallback (user request)
      const buf = bufs[name] ?? (bufs[name] = buildSfxBuffer(name, a));
      if (!buf) return;
      const f = files[name];
      const offset = (f ? f.trim : 0) + (opts && opts.offset > 0 ? opts.offset : 0);
      if (offset >= buf.duration) return;
      const gain = (f ? f.gain : 1) * (opts && opts.gain != null ? opts.gain : 1);
      const max = opts && opts.voices > 0 ? opts.voices : 0;
      const cut = !!(opts && opts.cut);
      const dur = opts && opts.dur > 0 ? opts.dur : 0; // D90: only this long a slice (faded out at its end)
      const fadeOut = opts && opts.fade > 0 ? opts.fade : 0.08; // (D206: that fade's length — a lift's slide cut short)
      wake();
      try {
        const s = a.createBufferSource(); // a new node per sound
        s.buffer = buf;
        if (rate !== 1) s.playbackRate.value = rate;
        let g = null;
        if (gain !== 1 || max || cut || dur) {
          g = a.createGain();
          g.gain.value = gain;
          s.connect(g);
          g.connect(a.destination);
          if (max) limit(a, (opts && opts.key) || name, s, g, max); // (D196: `key` — a voice group of its own: the enemies' steps never cut the hero's)
        } else s.connect(a.destination);
        if (dur) {
          const t = a.currentTime, len = dur / (rate || 1), fade = Math.min(fadeOut, len * 0.4);
          g.gain.setValueAtTime(gain, t + len - fade);
          g.gain.linearRampToValueAtTime(0, t + len);
          s.start(0, offset, dur + 0.01);
        } else s.start(0, offset);
        // opts.cut: a handle to fade the sound out early (a long reload clip that must not run past the reload)
        if (cut) return { stop(fade = 0.06) { try { g.gain.setTargetAtTime(0, a.currentTime, fade / 3); s.stop(a.currentTime + fade * 2); } catch (e) { /* ended */ } } };
      } catch (e) { /* SFX never throws */ }
      return null;
    },
    /**
     * D56: a looping recorded file (the keeper's footsteps) from its start. Returns a handle { rate(r), stop(),
     * done } or null (sound off / muted / file not loaded). Mute, sound off and a rebuild stop it.
     */
    loop(name, rate = 1, fadeIn = 0, at = 0, filtered = false) {
      const a = ctx(), buf = bufs[name], f = files[name];
      if (!on || muted.size > 0 || !a || !buf || !f) return null;
      wake();
      try {
        const s = a.createBufferSource(), g = a.createGain();
        s.buffer = buf;
        s.loop = true;
        s.loopStart = f.trim;
        s.loopEnd = buf.duration;
        s.playbackRate.value = rate;
        // (D151: an ambient loop fades in, from a point of its own — rain never restarts at the same drop)
        if (fadeIn > 0) { g.gain.value = 0; g.gain.setTargetAtTime(f.gain, a.currentTime, fadeIn / 3); } else g.gain.value = f.gain;
        // (D155: an ambient loop through a low-pass — muffled under a roof, open outside)
        const lp = filtered ? a.createBiquadFilter() : null;
        if (lp) { lp.type = 'lowpass'; lp.frequency.value = 20000; lp.Q.value = 0.5; s.connect(lp); lp.connect(g); } else s.connect(g);
        g.connect(a.destination);
        s.start(0, f.trim + (at > 0 ? at % Math.max(0.01, buf.duration - f.trim) : 0));
        const h = {
          done: false,
          rate(r) { if (!h.done) s.playbackRate.setTargetAtTime(r, a.currentTime, 0.05); },
          /** D151: its level (× the file's), eased over ~`ease` s. */
          gain(v, ease = 0.4) { if (!h.done) g.gain.setTargetAtTime(f.gain * v, a.currentTime, ease / 3); },
          /** D155: the low-pass's cut-off (Hz; a filtered loop only), eased over ~`ease` s. */
          muffle(hz, ease = 0.4) { if (!h.done && lp) lp.frequency.setTargetAtTime(hz, a.currentTime, ease / 3); },
          stop(fade = 0) { // (D132: fade — seconds of a soft fade-out, the heartbeat)
            if (h.done) return;
            h.done = true;
            loops.delete(h);
            const tc = fade > 0 ? fade / 4 : 0.015;
            try { g.gain.setTargetAtTime(0, a.currentTime, tc); s.stop(a.currentTime + Math.max(0.08, fade * 1.2)); } catch (e) { /* ended */ }
          },
        };
        loops.add(h);
        return h;
      } catch (e) { return null; }
    },
    /**
     * D199 (the chase's engine): a GRANULAR voice of a recorded file — short overlapping grains (`grain` s, triangular,
     * half overlapped: their sum stays level) read round a spot of the file the caller moves (`set(pos, rate)`), each a
     * little off it (`jitter` s: no comb); its level and its low-pass eased. The caller pumps it every frame (grains are
     * scheduled ~0.12 s ahead on the audio clock). Mute, sound off and a rebuild stop it as a loop. Handle or null.
     */
    granular(name, grain = 0.09, jitter = 0.008) {
      const a = ctx(), buf = bufs[name], f = files[name];
      if (!on || muted.size > 0 || !a || !buf || !f) return null;
      wake();
      try {
        const out = a.createGain(), lp = a.createBiquadFilter();
        lp.type = 'lowpass'; lp.frequency.value = 12000; lp.Q.value = 0.5;
        lp.connect(out); out.connect(a.destination);
        out.gain.value = 0;
        const st = { pos: f.trim + 0.5, rate: 1, next: a.currentTime + 0.03 };
        const h = {
          done: false,
          set(pos, rate) { st.pos = pos; st.rate = rate > 0.2 && rate < 4 ? rate : 1; },
          gain(v, ease = 0.1) { if (!h.done) out.gain.setTargetAtTime(f.gain * v, a.currentTime, ease / 3); },
          muffle(hz, ease = 0.1) { if (!h.done) lp.frequency.setTargetAtTime(hz, a.currentTime, ease / 3); },
          pump() {
            if (h.done) return;
            const now = a.currentTime;
            if (st.next < now) st.next = now + 0.01;
            while (st.next < now + 0.12) {
              const r = st.rate, span = grain * r;
              const off = Math.max(f.trim, Math.min(buf.duration - span - 0.01, st.pos - span / 2 + (Math.random() * 2 - 1) * jitter));
              const s = a.createBufferSource(), g = a.createGain();
              s.buffer = buf; s.playbackRate.value = r;
              g.gain.setValueAtTime(0, st.next);
              g.gain.linearRampToValueAtTime(1, st.next + grain / 2);
              g.gain.linearRampToValueAtTime(0, st.next + grain);
              s.connect(g); g.connect(lp);
              s.start(st.next, off);
              s.stop(st.next + grain + 0.01);
              st.next += grain / 2;
            }
          },
          stop(fade = 0) {
            if (h.done) return;
            h.done = true;
            loops.delete(h);
            try { out.gain.setTargetAtTime(0, a.currentTime, Math.max(0.015, fade / 4)); } catch (e) { /* closed */ }
            setTimeout(() => { try { out.disconnect(); } catch (e) { /* gone */ } }, Math.max(200, fade * 1500)); // (audio teardown only — not gameplay timing)
          },
        };
        loops.add(h);
        return h;
      } catch (e) { return null; }
    },
    /** Playable length of a sound in seconds (after its trimmed silence), 0 if not available. */
    duration(name) {
      const buf = bufs[name];
      return buf ? Math.max(0, buf.duration - (files[name] ? files[name].trim : 0)) : 0;
    },
    /**
     * Loads recorded files (data/sounds.js → SFX_FILES). Until a file is decoded (or if it fails) the synthesized
     * sound of the same name — if any — keeps playing, so a missing file never silences the game.
     */
    /** D76: true while sounds are still decoded / synthesized in the background (the menu waits with its beam). */
    get busy() { return warming || loading > 0; },
    async loadFiles(map, dir) {
      loading++;
      try { await this._loadFiles(map, dir); } finally { loading--; }
    },
    async _loadFiles(map, dir) {
      const C = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      let dec = null;
      try { dec = C ? new C(2, 1, 44100) : null; } catch (e) { dec = null; }
      await Promise.all(Object.entries(map).map(async ([name, f]) => {
        try {
          const r = await fetch(dir + f.file);
          if (!r.ok) return;
          const c = dec || ctx();
          if (!c) return;
          const buf = await decode(c, await r.arrayBuffer());
          bufs[name] = buf;
          files[name] = { trim: Math.max(0, f.trim || 0), gain: f.gain > 0 ? f.gain : 1 };
        } catch (e) { /* keep the synth fallback */ }
      }));
    },
    /**
     * Synthesizes every recipe ahead of time, one per idle slice (perf 2026-11-09): a sound used for the first time
     * (first hit, first kill, a boss slam…) was synthesized in the middle of the fight — a visible hitch.
     */
    prewarm(onProgress) {
      const todo = SFX_NAMES.filter((n) => !bufs[n] && SYNTH_OK.has(n)); // D87: only the kept recipes
      const total = todo.length || 1;
      // D77: runs under the splash (after the recorded files), so it may take whole idle slices; resolves when done
      const idle = window.requestIdleCallback ? (fn) => window.requestIdleCallback(fn, { timeout: 50 }) : (fn) => setTimeout(fn, 4);
      warming = true;
      return new Promise((resolve) => {
        const next = () => {
          const name = todo.shift();
          if (!name) { warming = false; resolve(); return; }
          if (!bufs[name]) bufs[name] = buildSfxBuffer(name, null) || undefined;
          if (onProgress) onProgress(1 - todo.length / total);
          idle(next);
        };
        idle(next);
      });
    },
    /** Rebuild: close the context; buffers stay (AudioBuffer plays in any context). */
    reset() { stopLoops(); closeCtx(ac); ac = null; for (const k in voices) voices[k].length = 0; },
    setMuted(reason, value) { if (value) { muted.add(reason); stopLoops(); } else muted.delete(reason); },
    set(value) { on = !!value; if (!on) stopLoops(); Prefs.setSoundOn(on); },
    get on() { return on; },
  };
})();
