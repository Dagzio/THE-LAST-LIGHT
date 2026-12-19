// Music context (vanilla.md §5, transferred without deviations): own AudioContext, shuffled playlist,
// suspend() only for 'hidden'/'blur', every other silence ('orientation', popups) = gain 0,
// rebuild continues from the same position. Starts once on entering the main menu.
// D221: music scenes — 'main' (the shuffled playlist) or one looped track of a scene ('comics', 'stealth', 'boss').
// A scene change fades the playing track out, then the scene's track fades in; back on 'main' the playlist track goes on
// from where it was left. Still one decoded track at a time: the next one is decoded after the old one has stopped.
import { newCtx, closeCtx, loadBuf } from './audioCommon.js';
import { Prefs } from './Prefs.js';
import { AC } from './AudioUnlock.js';

export const Music = (() => {
  let ac = null, gain = null, list = [], i = 0, started = false, on = Prefs.getMusicOn();
  let src = null, cur = null, pend = null, busy = false, retry = false;
  // Only the current track stays decoded (a 3.5-min stereo track is ~77 MB of PCM — two would be too much for phones).
  let cacheUrl = null, cacheBuf = null, last = null;
  let loadingUrl = null, loading = null; // D82: the first track is decoded under the splash (preload)
  // Music bed (2026-11-09): a quiet bass loop under the tracks — same gain node (Hush / switch / suspend apply to it)
  let bed = null, bedBuf = null, bedSrc = null, bedLoading = false;
  // D221: scenes
  let scenes = {}, vols = {}, fades = { out: 1.2, in: 2 };
  const SILENT = 'none';              // D222: the scene of no music (the training ground: its sounds only)
  let scene = 'main', want = 'main';  // the scene of the track that plays (or is being started) / the scene asked for
  let fader = null;                   // the playing track's own gain (its fades)
  let mainAt = null;                  // { url, off } — the playlist track to come back to
  let leaving = 0;                    // tracks still fading out: the next one is decoded after they have stopped
  let fadeNext = false;               // the next track fades in (after a scene change), not a cold start
  const LIFE = ['hidden', 'blur'];
  const Life = new Set(); // page hidden / unfocused → suspend() (only these two reasons!)
  const Hush = new Set(); // 'orientation', 'exitPopup' … → volume 0, context keeps running

  const ctx = () => {
    if (!ac && (ac = newCtx())) { gain = ac.createGain(); gain.connect(ac.destination); }
    return ac;
  };
  const shuffle = (a) => {
    for (let j = a.length - 1; j > 0; j--) { const k = (Math.random() * (j + 1)) | 0; [a[j], a[k]] = [a[k], a[j]]; }
    return a;
  };

  function play(buf, off, url, loop) {
    const s = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime;
    s.buffer = buf;
    s.loop = loop;
    s.connect(g);
    g.connect(gain);
    const vol = scene === 'main' ? 1 : vols[scene] > 0 ? vols[scene] : 1; // D222: a scene track's level (MUSIC_GAIN)
    if (fadeNext) { g.gain.value = 0; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + fades.in); }
    else g.gain.value = vol;
    fadeNext = false;
    // the playlist: the next track; a scene's track loops (should it stop anyway — it starts again)
    s.onended = () => { if (src === s) { src = null; cur = null; fader = null; if (scene === 'main') next(); else sync(); } };
    s.start(0, off);
    src = s; fader = g;
    cur = { buf, at: t, off, url, loop };
  }
  const place = () => {
    if (!cur) return 0;
    const p = cur.off + ac.currentTime - cur.at;
    return cur.loop ? p % cur.buf.duration : p;
  };

  /** A local file → its AudioBuffer, keeping one decoded track: the previous one is released first. */
  async function load(a, url) {
    if (cacheUrl === url && cacheBuf) return cacheBuf;
    if (loadingUrl === url && loading) { const b = await loading; if (b) return b; } // the preload is still decoding it
    cacheUrl = null; cacheBuf = null;
    const b = await loadBuf(a, url);
    if (b && a === ac) { cacheUrl = url; cacheBuf = b; }
    return b;
  }

  async function next() {
    const a = ctx();
    if (!a || busy || list.length === 0) return; // no tracks yet (D10) — nothing to fetch
    busy = true;
    if (i >= list.length) {
      shuffle(list); i = 0;
      if (list.length > 1 && list[0] === last) [list[0], list[1]] = [list[1], list[0]]; // never the same track twice in a row
    }
    const url = list[i];
    const buf = await load(a, url);
    last = url;
    busy = false;
    i++;
    if (!buf || src || a !== ac) return;
    if (want !== 'main') { mainAt = { url, off: 0 }; sync(); return; } // a scene was asked for while it decoded
    play(buf, 0, url, false);
  }

  /** The scene asked for starts: its looped track, or the playlist from where it was left. */
  async function begin() {
    const a = ac, name = want;
    scene = name;
    if (pend) { // a rebuild (iPhone): the same track goes on from the same place
      const p = pend;
      pend = null;
      if (p.scene === name) { play(p.buf, p.off % p.buf.duration, p.url, p.loop); return; }
      if (p.scene === 'main') mainAt = { url: p.url, off: p.off };
    }
    if (name === SILENT) return; // D222: no music here (the playlist's place kept for later)
    const at = name === 'main' ? mainAt : null;
    const url = name === 'main' ? (at && at.url) : scenes[name];
    if (!url) { if (name === 'main') next(); return; }
    busy = true;
    const buf = await load(a, url);
    busy = false;
    if (!buf || src || a !== ac) return;
    if (want !== name) { sync(); return; } // asked for another scene meanwhile
    if (at) mainAt = null;
    play(buf, at ? at.off % buf.duration : 0, url, name !== 'main');
  }

  /** The playing track fades out and stops (the next scene's track starts after it). */
  function leave() {
    const s = src, g = fader, t = ac.currentTime;
    if (scene === 'main' && cur) mainAt = { url: cur.url, off: place() };
    src = null; cur = null; fader = null;
    leaving++;
    fadeNext = true;
    s.onended = () => { leaving = Math.max(0, leaving - 1); if (!leaving) sync(); };
    try {
      g.gain.cancelScheduledValues(t);
      g.gain.setValueAtTime(g.gain.value, t);
      g.gain.linearRampToValueAtTime(0, t + fades.out);
      s.stop(t + fades.out);
    } catch (e) { leaving = Math.max(0, leaving - 1); }
  }

  /** Silent anyway (music off / suspended): the track stops at once, its place kept for 'main'. */
  function cut() {
    if (scene === 'main' && cur) mainAt = { url: cur.url, off: place() };
    const s = src;
    src = null; cur = null; fader = null;
    s.onended = null;
    try { s.stop(); } catch (e) { /* stopped */ }
    fadeNext = true;
  }

  /** Starts the bass loop once per context (decoded once; the AudioBuffer survives an iPhone rebuild). */
  function startBed() {
    const a = ac;
    if (!bed || !a || bedSrc) return;
    if (!bedBuf) {
      if (bedLoading) return;
      bedLoading = true;
      loadBuf(a, bed.file).then((b) => {
        bedLoading = false;
        bedBuf = b;
        if (b && a === ac && on && Life.size === 0) startBed();
      });
      return;
    }
    try {
      const s = a.createBufferSource();
      s.buffer = bedBuf;
      s.loop = true;
      s.loopStart = Math.min(bed.loopStart || 0, bedBuf.duration);
      s.loopEnd = Math.min(bed.loopEnd || bedBuf.duration, bedBuf.duration);
      const g = a.createGain();
      g.gain.value = bed.gain;
      s.connect(g);
      g.connect(gain);
      s.start(0, s.loopStart);
      bedSrc = s;
    } catch (e) { /* no bed is fine */ }
  }

  function level() {
    const t = ac.currentTime;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setTargetAtTime(Hush.size ? 0 : 1, t, 0.05);
  }

  // resume() outside a gesture may fail on iOS → retry on taps until the context runs (rule 8).
  const TAPS = ['pointerdown', 'pointerup', 'touchend', 'click'];
  function disarm() { retry = false; TAPS.forEach((e) => document.removeEventListener(e, onTap, true)); }
  function onTap() { AC.unlock(); if (ac && ac.state === 'running') disarm(); }
  function armRetry() { if (retry) return; retry = true; TAPS.forEach((e) => document.addEventListener(e, onTap, true)); }

  // Single decision point; called on EVERY event, without deduplication (rule 5).
  function sync() {
    if (!started) return;
    const a = ctx();
    if (!a) return;
    level();
    const live = on && Life.size === 0;
    if (src && scene !== want) { if (live && a.state === 'running') leave(); else cut(); }
    if (live) {
      if (a.state === 'suspended' || a.state === 'interrupted') { a.resume().catch(() => {}); armRetry(); }
      if (!src && !busy && !leaving) begin();
      startBed();
    } else if (a.state === 'running') a.suspend().catch(() => {}); // track position is kept
  }

  return {
    ctx,
    sync,
    /**
     * `sceneFiles`: scene → its track's url (D221); `fade`: { out, in } seconds of a scene change; `gains`: scene → its
     * track's level (D222: matched to the playlist's loudness; 1 — the file's own).
     */
    init(tracks, bedCfg = null, sceneFiles = {}, fade = null, gains = {}) {
      list = shuffle(tracks.slice()); i = 0; bed = bedCfg; scenes = { ...sceneFiles }; vols = { ...gains };
      if (fade) fades = { out: Math.max(0.05, fade.out), in: Math.max(0.05, fade.in) };
    },
    /** D221: 'main', 'none' (D222: silence) or a scene of init(); cheap when already asked for (called every frame). */
    setScene(name) {
      const n = name === SILENT || (name !== 'main' && scenes[name]) ? name : 'main';
      if (n === want) return;
      want = n;
      sync();
    },
    get scene() { return want; },
    /** D82: decodes the first (random) track ahead, so the music is there the moment the main menu opens. */
    preload() {
      const a = ctx();
      if (!a || !list.length || cacheBuf || loading) return loading || Promise.resolve();
      loadingUrl = list[0];
      loading = loadBuf(a, loadingUrl).then((b) => {
        if (b && a === ac && !cacheBuf) { cacheUrl = loadingUrl; cacheBuf = b; }
        loading = null; loadingUrl = null;
        return b;
      });
      return loading;
    },
    start() { started = true; sync(); }, // first time — start, then a cheap sync
    pause(r) { (LIFE.includes(r) ? Life : Hush).add(r); sync(); },
    resume(r) { Life.delete(r); Hush.delete(r); sync(); },
    // Rebuild (only from a tap): remember track + position, close the context; sync() makes a new one.
    reset() {
      if (cur) pend = { buf: cur.buf, off: place(), url: cur.url, loop: cur.loop, scene };
      if (src) { src.onended = null; try { src.stop(); } catch (e) { /* stopped */ } src = null; }
      if (bedSrc) { try { bedSrc.stop(); } catch (e) { /* stopped */ } bedSrc = null; } // restarts in the new context
      cur = null; fader = null; leaving = 0; busy = false;
      closeCtx(ac); ac = null; gain = null;
      disarm();
    },
    set(v) { on = !!v; Prefs.setMusicOn(on); sync(); },
    get on() { return on; },
    get started() { return started; },
  };
})();
