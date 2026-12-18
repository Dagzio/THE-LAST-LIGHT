// Game: owns the runtime (state machine, clock, loop, input, renderers) and exposes domain commands for the UI.
// The UI never changes state directly — it calls these commands.
// Rendering: the menus show the user's still picture (D81, #menuBg — no 3D flyover, nothing drawn per frame); a level
// run is drawn in top-down 3D by three.js (#world3d). KILL LIST (D78): story levels (data/levels) instead of the wave maps.
import { GameStateMachine, STATES } from './GameStateMachine.js';
import { GameClock } from './GameClock.js';
import { GameLoop } from './GameLoop.js';
import { Viewport } from '../platform/Viewport.js';
import { InputManager } from '../platform/InputManager.js';
import { Storage } from '../platform/StorageService.js';
import { Prefs } from '../platform/Prefs.js';
import { Renderer3D } from '../render3d/Renderer3D.js';
import { GameEvents } from './GameEvents.js';
import { MissionRun } from './MissionRun.js';
import { Progress } from './Progress.js';
import { createRunSeed } from './SeededRandom.js';
import { QUALITY_LEVELS, QUALITY_PRESETS, resolveAutoQuality } from '../config/settings.js';
import { getLevel, LEVELS } from '../data/levels/index.js';
import { levelModes, resolveLevel } from '../data/modes.js';
import { AUTO_AIM } from '../data/player.js';
import { AI_TUNING } from '../data/humans.js';
import { nextLevelId, isLastLevel, defaultLevelSelection, isLevelOpen } from '../systems/Campaign.js';
import { CHEATS } from '../config/constants.js';
import { applyCheatFlags, cheatAction, CHEAT_FLAGS } from '../systems/Cheats.js';
import { COMIC_BEFORE, COMIC_ENDING, COMIC_MODES, comicSeenId, comicsOfLevel } from '../data/comics.js';

export class Game {
  /** @param {HTMLCanvasElement} canvas2d input surface of the menus @param {HTMLCanvasElement} canvas3d level run */
  constructor(canvas2d, canvas3d) {
    this.sm = new GameStateMachine(STATES.BOOT);
    this.clock = new GameClock();
    const savedQuality = Prefs.getQuality() || 'auto';
    this.qualitySetting = savedQuality === 'auto' || QUALITY_LEVELS.includes(savedQuality) ? savedQuality : 'auto';
    this.quality = this._resolveQuality();
    this.viewport = new Viewport(canvas2d, () => QUALITY_PRESETS[this.quality].dprCap);
    this.input = new InputManager(this.viewport);
    this.renderer3d = null;
    try {
      this.renderer3d = new Renderer3D(canvas3d, this.quality);
      this.renderer3d.aimClient = () => this.input.aim; // live cursor / finger for the reticle (read-only)
      // D75: mobile aim assist — only at an enemy already on the screen (as of the last drawn frame; read-only).
      // D108: the whole body (feet and head) well inside; `keep` (the locked target) — just inside the screen
      const r3 = this.renderer3d, pt = { x: 0, y: 0 }, A = AUTO_AIM;
      const inside = (ix, iy) => pt.x >= ix && pt.x <= r3.viewW - ix && pt.y >= iy && pt.y <= r3.viewH - iy;
      this.inView = (x, y, keep = false, elev = 0) => { // (D168: elev — a man up high, his drawn body)
        const W = r3.viewW, H = r3.viewH, ix = (keep ? A.keepInset : A.viewInsetX) * W, iy = (keep ? A.keepInset : A.viewInsetY) * H;
        r3.projectToScreen(x, y, elev, pt);
        if (!inside(ix, iy)) return false;
        r3.projectToScreen(x, y, elev + A.bodyHeight, pt);
        return inside(ix, iy);
      };
      // D82: enemies open fire only from the screen (the whole body inside, a little margin)
      const aiInset = AI_TUNING.onScreenInset;
      this.inViewAI = (x, y) => {
        r3.projectToScreen(x, y, 0, pt);
        if (pt.x < aiInset || pt.x > r3.viewW - aiInset || pt.y > r3.viewH - aiInset) return false;
        r3.projectToScreen(x, y, 56, pt);
        return pt.y >= aiInset;
      };
    } catch (e) {
      console.error('WebGL renderer could not be created', e); // the menus keep working; a level cannot start
    }
    this.loop = new GameLoop({ update: (dt) => this.update(dt), render: (a, fdt) => this.render(a, fdt) });
    this.loop.fpsCap = QUALITY_PRESETS[this.quality].fpsCap;

    this.presentationTime = 0;   // real time for menu decoration only (not simulation)
    /** @type {((run: MissionRun, time: number) => void) | null} set by main.js: called after every simulation step */
    this.onSimStep = null;
    this.selectedMapId = LEVELS[0].id;
    this._modeId = Prefs.getMode() || 'mission'; // D85: the last chosen mode (a UI preference)
    this.modeId = 'mission';
    this.mapId = null;
    this.events = new GameEvents();  // presentation hooks: sound, particles, HUD
    this.run = null;                 // MissionRun of the current level attempt
    this.dialogueOpen = false;       // D88: set by ui/DialogueView while a dialogue is on screen (no simulation step)
    this.comicOpen = false;          // D220: a story comic on screen (ui/ComicView) — no simulation step, no pause
    /** @type {((ids: string[], done: (shown: boolean) => void, opts?: object) => boolean) | null} set by ui/ComicView */
    this.comicPlayer = null;
    this.frameListeners = new Set();
    this.progress = new Progress();  // the only owner of the profile
    this.economy = this.progress;    // (legacy name read by a few UI parts: loadStatus)
    // D180: the debug panel's toggles (CHEATS builds only; kept for the session, never saved)
    this.cheats = Object.fromEntries(CHEAT_FLAGS.map((k) => [k, false]));

    // Defeat / victory are reported once by the run; the profile is updated first, then the state changes.
    this.events.on('mapDefeat', () => {
      if (this.run) this.progress.recordLevelResult(this.run);
      this.sm.set(STATES.MAP_DEFEAT);
    });
    this.events.on('mapVictory', () => this._onVictory());

    this.sm.onChange((next) => {
      if (next === STATES.RUNNING) this.input.clearPressed(); // edge presses made while frozen must not fire on resume
      if (next === STATES.PAUSED) this.input.releaseAll();
      if (next !== STATES.RUNNING && this.run) this.run.cancelGrenadeAim();
      if (next !== STATES.RUNNING) this.setTimeScale(1);
      if (this.renderer3d) this.renderer3d.pausedDrawn = false;
    });
  }

  start() {
    this.input.attach();
    // Coming back from a hidden tab must not apply the accumulated time (04_ARCH §5).
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.loop.resetTiming(); });
    this.loop.start();
  }

  get canPlay() { return !!this.renderer3d; }

  // ---------------- simulation ----------------
  update(dt) {
    if (this.loading) return; // D93: the level is still loading (its loading screen is up) — nothing moves yet
    // D132: a failed run may go on a moment after its end (run.liveUntil — the failure screen fading in over it)
    if (!(this.sm.simulating || this._afterLive()) || this.dialogueOpen || this.comicOpen) return; // D88 / D220: a dialogue / a comic on screen — the game waits
    if (this.renderer3d && this.renderer3d.busy()) return; // shaders compiling / context lost: the game waits
    this.clock.advance(dt);
    if (this.run) {
      this.run.autoFire = !!this.touchMode && !(this.scope && this.scope.on); // D74: the mobile version shoots by itself (D174: not through the scope — its cross aims)
      this.run.tapFire = !!this.touchMode;                // D174: a quick tap still fires one shot (the scope's too)
      this.run.autoAim.inView = this.inView || null;      // D75: at enemies on the screen only
      this.run.ai.inView = this.inViewAI || null;         // D82: enemies fire only from the screen
      if (this.run.mode && 'inView' in this.run.mode) this.run.mode.inView = this.inViewAI || null; // D85: survival spawns off screen
      if (CHEATS) applyCheatFlags(this.run, this.cheats); // D180
      this.run.update(this.input, dt, this.clock.time);
      // D165: a breach's slow motion — the run's own game speed (the next steps shorter, smooth)
      const ts = this.run.mode && this.run.mode.timeScale ? this.run.mode.timeScale(this.clock.time) : 1;
      if (ts !== this._runScale) { this._runScale = ts; this.setTimeScale(ts); }
      if (this.onSimStep) this.onSimStep(this.run, this.clock.time);
    }
  }

  // ---------------- presentation (reads state only) ----------------
  render(alpha, frameDt) {
    this.presentationTime += frameDt;
    if (this.sm.inMap && this.run && this.renderer3d) {
      this.renderer3d.render(this.run, frameDt, this.clock.time, !this.loading && ((!this.sm.is(STATES.RUNNING) && !this._afterLive()) || !!this.dialogueOpen || this.comicOpen), alpha);
      if (this.loading) this._pollLoading();
    } else {
      this.viewport.ensure(); // menus: the still picture is CSS (#menuBg); only the input surface follows the size
    }
    for (const fn of this.frameListeners) fn(frameDt);
  }

  onFrame(fn) { this.frameListeners.add(fn); return () => this.frameListeners.delete(fn); }

  /** D132: the level is over (a defeat) but its run still steps a moment (run.liveUntil, game time). */
  _afterLive() { return this.sm.is(STATES.MAP_DEFEAT) && !!this.run && this.clock.time < this.run.liveUntil; }

  // ---------------- quality ----------------
  _resolveQuality() { return this.qualitySetting === 'auto' ? resolveAutoQuality() : this.qualitySetting; }

  /** @param {'auto'|'low'|'medium'|'high'} setting — applied live, the run continues */
  setQuality(setting) {
    if (setting !== 'auto' && !QUALITY_LEVELS.includes(setting)) return;
    this.qualitySetting = setting;
    const prev = this.quality;
    this.quality = this._resolveQuality();
    Prefs.setQuality(setting);
    this.viewport.invalidate();
    this.loop.fpsCap = QUALITY_PRESETS[this.quality].fpsCap;
    if (this.run) this.run.particles.setQualityFactor(QUALITY_PRESETS[this.quality].particles);
    if (this.renderer3d && prev !== this.quality) this.renderer3d.applyQuality(this.quality);
  }

  // ---------------- commands (called by UI) ----------------
  enterMainMenu() { return this.sm.set(STATES.MAIN_MENU); }

  showTapToPlay() { return this.sm.set(STATES.TAP_TO_PLAY); }

  /** Level select opens on the newest unlocked, not yet cleared level (H5 §11). */
  openMapSelect() {
    this.selectedMapId = defaultLevelSelection(this.progress.profile);
    return this.sm.set(STATES.MAP_SELECT);
  }

  backToMenu() { return this.sm.set(STATES.MAIN_MENU); }

  isMapUnlocked(id) { return isLevelOpen(this.progress.profile, getLevel(id)); } // D88 / D90

  isMapCleared(id) { return this.progress.profile.completedLevels.includes(id); }

  /** D128: dialogues read or skipped once never play again (the profile keeps them). */
  isDialogueSeen(id) { return this.progress.isDialogueSeen(id); }
  markDialoguesSeen(ids) { return this.progress.markDialoguesSeen(ids); }

  /** The level won: the profile first, then (D220: after the finale's comic, by the choice made) the results. */
  _onVictory() {
    if (this.run) this.progress.recordLevelResult(this.run);
    const r = this.run, end = r && COMIC_MODES.includes(r.modeId) ? (COMIC_ENDING[r.mapId] || {})[r.stats.ending] : null;
    this._showComics(end ? [end] : [], () => this.sm.set(STATES.MAP_VICTORY), { ending: true });
  }

  /** D220: the comics due before a level — its story mode only, the ones never shown (kept in the same seen list). */
  comicsBefore(levelId, modeId) {
    if (!COMIC_MODES.includes(modeId)) return [];
    return (COMIC_BEFORE[levelId] || []).filter((id) => !this.isDialogueSeen(comicSeenId(id)));
  }

  /** D220: the comics a level's card can show again (STORY): the ones already seen. */
  comicsSeen(levelId) { return comicsOfLevel(levelId).filter((id) => this.isDialogueSeen(comicSeenId(id))); }

  /** D220: the level card's STORY — its comics seen before, shown again; level select stays. */
  replayComics(levelId) {
    if (this.comicOpen || !this.sm.is(STATES.MAP_SELECT)) return false;
    const ids = this.comicsSeen(levelId);
    return ids.length > 0 && this._showComics(ids, () => true, { replay: true });
  }

  /**
   * D220: comic pages on screen (ui/ComicView) — the game waits; `then` once they have faded out (the black still up:
   * the screen changes under it). None due / no view → `then` at once (its result returned).
   */
  _showComics(ids, then, opts = null) {
    const replay = !!(opts && opts.replay);
    const list = replay ? ids : ids.filter((id) => !this.isDialogueSeen(comicSeenId(id)));
    if (!list.length || !this.comicPlayer || this.comicOpen) return then();
    this.comicOpen = true;
    this.input.releaseAll();
    const ok = this.comicPlayer(list, (shown) => {
      this.comicOpen = false;
      if (shown && !replay) this.markDialoguesSeen(list.map(comicSeenId)); // read or skipped: never again (STORY replays)
      this.input.releaseAll();
      this.loop.resetTiming();
      if (this.renderer3d) this.renderer3d.pausedDrawn = false;
      then();
    }, opts);
    return ok !== false;
  }

  /** D165 (CHEATS only): a grey mock-up level (data/levels/index.js DEV_LEVELS) started from the main menu. */
  startDevLevel(id) {
    const level = CHEATS ? getLevel(id) : null;
    if (!level || !level.dev) return false;
    this.openMapSelect();
    return this._startRun(level, 'mission');
  }

  /** Test cheat (CHEATS): main menu logo tap → every level opens. @returns {boolean} something changed */
  cheatUnlockAllMaps() { return CHEATS && this.progress.cheatUnlockAll() > 0; }

  /** D180 (CHEATS only): a debug panel toggle (systems/Cheats.js CHEAT_FLAGS) on / off — applied at once. */
  setCheat(flag, on) {
    if (!CHEATS || !(flag in this.cheats)) return false;
    this.cheats[flag] = !!on;
    if (this.run) applyCheatFlags(this.run, this.cheats);
    return true;
  }

  /** D180 (CHEATS only): a debug panel action on the running level (heal, weapon, skip, win…). */
  cheat(action, arg) {
    if (!CHEATS || !this.run || this.loading || !this.sm.inMap || this.sm.mapOver) return false;
    return cheatAction(this.run, action, arg);
  }

  /** D180 (CHEATS only): the camera pulled in / out (×k of the level's own zoom; presentation only). */
  setCheatZoom(k) {
    if (!CHEATS || !this.renderer3d || !(k > 0)) return false;
    this.renderer3d.cheatZoom = k;
    return true;
  }

  selectMap(id) { if (getLevel(id) && this.isMapUnlocked(id)) this.selectedMapId = id; }

  /** D85: the modes the selected level offers, and the chosen one (a UI preference, kept in Prefs). */
  availableModes(levelId = this.selectedMapId) { return levelModes(getLevel(levelId)); }

  get selectedModeId() {
    const modes = this.availableModes();
    return modes.includes(this._modeId) ? this._modeId : modes[0];
  }

  selectMode(modeId) {
    if (!this.availableModes().includes(modeId)) return false;
    this._modeId = modeId;
    Prefs.setMode(modeId);
    return true;
  }

  /** Starts the selected (unlocked) level with a fresh run in the selected mode. Guarded against a double start. */
  beginMap() {
    const level = getLevel(this.selectedMapId);
    if (this.comicOpen || !this.sm.is(STATES.MAP_SELECT) || !level || !this.renderer3d || !this.isMapUnlocked(level.id)) return false;
    const modeId = this.selectedModeId;
    // D220: the story so far as a comic first (once); the level loads after it, under its black
    return this._showComics(this.comicsBefore(level.id, modeId), () => this.sm.is(STATES.MAP_SELECT) && this._startRun(level, modeId));
  }

  /**
   * CONTINUE after a victory (not the last level). D126 (user): the next level starts at once (its selected / only
   * mode); were it not open, level select with it selected.
   */
  continueCampaign() {
    if (this.comicOpen || !this.sm.is(STATES.MAP_VICTORY) || !this.run) return false;
    const next = nextLevelId(this.run.mapId);
    const open = !!next && this.isMapUnlocked(next);
    const go = () => {
      if (!this.sm.is(STATES.MAP_VICTORY)) return false;
      this.exitToMenu();
      this.selectedMapId = open ? next : defaultLevelSelection(this.progress.profile);
      if (!this.sm.set(STATES.MAP_SELECT)) return false;
      return open ? this.beginMap() || true : true;
    };
    // D220: the next level's comic over the results (then level select and the start, all under its black)
    const modes = open ? this.availableModes(next) : [];
    return this._showComics(open ? this.comicsBefore(next, modes.includes(this._modeId) ? this._modeId : modes[0]) : [], go);
  }

  /**
   * D126 (user): the results' MAIN MENU button leads to level select (not the main menu) — after a victory the next
   * level selected (D212: the newest open one), after a defeat the same one.
   */
  resultToMapSelect() {
    if (!this.sm.mapOver || !this.run) return false;
    // D212 (GitLab #3: after a victory level select showed the level just completed): the next level was selected only
    // AFTER the screen had changed — the carousel is built on that change and had read the old one. The level is now
    // chosen before the change; after a victory it is the newest open level not completed yet (H5 §11: the last opened
    // level, not the last played — all completed: the last one), after a defeat the same one
    return this.exitToMapSelect(this.run.victory ? defaultLevelSelection(this.progress.profile) : this.mapId);
  }

  /** Read-only summary of the finished level for the results screen (recording happened once already). */
  resultSummary() {
    const r = this.run;
    if (!r || !r.over) return null;
    const mb = (this.progress.profile.modeBests[r.mapId] || {})[r.modeId] || null;
    return {
      won: r.victory, reason: r.defeat, mapId: r.mapId, mapNameKey: r.level.nameKey, modeId: r.modeId,
      time: r.stats.time, kills: r.stats.kills, shots: r.stats.shotsFired, hits: r.stats.hits,
      damageTaken: Math.round(r.stats.damageTaken), ghost: !r.stats.spotted,
      ending: r.stats.ending || null, // D210: the final choice (ui/ResultsView.js: its line)
      best: r.modeId === 'mission' ? this.progress.profile.bestTimes[r.mapId] || 0 : mb ? mb.time : 0,
      last: r.victory && isLastLevel(r.mapId) && r.modeId !== 'survival',
      // D85: stealth — medals, intel, takedowns; survival — threat, best kills, a new record
      medals: r.modeId === 'stealth' && r.mode ? r.mode.medals() : null,
      intel: r.intel, intelTotal: r.level.pickups.filter((p) => p.kind === 'intel').length,
      takedowns: r.stats.takedowns || 0, threat: r.stats.threat || 0,
      bestKills: mb ? mb.kills || 0 : 0, newRecord: !!(this.progress.lastResult && this.progress.lastResult.run === r && this.progress.lastResult.newRecord),
      checkpoint: r.defeat ? r.checkpoint || null : null, // D116: a lesson failed — its restart point
    };
  }

  /**
   * RETRY / PLAY AGAIN after the level is over: a completely fresh run of the same level (and mode). D116: a run that
   * failed at a checkpoint (the training ground's stealth lesson) starts again from that checkpoint.
   */
  retryMap() {
    const level = getLevel(this.mapId);
    if (!this.sm.mapOver || !level) return false;
    // (D141: a story level's death — from its current objective's start, MissionTasks)
    const cp = this.run && this.run.defeat ? this.run.checkpoint || this.run.restartPoint || null : null;
    return this._startRun(level, this.modeId || 'mission', cp);
  }

  /** Game speed (1 = normal). Presentation-side controller, the simulation stays fixed-step. */
  setTimeScale(k) { this.loop.timeScale = Number.isFinite(k) && k > 0 ? Math.min(1, k) : 1; }

  /** G / the grenade button: arm a frag grenade (a second press puts it away). */
  armGrenade(type = 'frag') { return !!(this.run && this.sm.is(STATES.RUNNING) && this.run.armGrenade(type)); }

  /** Q / the HUD weapon block: the next carried weapon. */
  switchWeapon(id = null) { return !!(this.run && this.sm.is(STATES.RUNNING) && this.run.switchWeapon(id)); }

  /** D83: the COVER button / the Q label: take the cover here, or leave it (Q itself goes through the input). */
  toggleCover() { return !!(this.run && this.sm.is(STATES.RUNNING) && this.run.toggleCover(this.clock.time)); }

  /** E / the touch button / the label: open the crate in reach. */
  interact() { return !!(this.run && this.sm.is(STATES.RUNNING) && this.run.interact(this.clock.time)); }

  _startRun(level, modeId = 'mission', checkpoint = null) {
    this.mapId = level.id;
    this.modeId = modeId;
    this.clock.reset();
    this._disposeRun();
    const resolved = resolveLevel(level, modeId); // D85: the level as the mode has it (same office, other job)
    this.run = new MissionRun(resolved, createRunSeed(), this.events);
    if (checkpoint && this.run.mode && this.run.mode.applyCheckpoint) this.run.mode.applyCheckpoint(checkpoint); // D116
    this.run.particles.setQualityFactor(QUALITY_PRESETS[this.quality].particles);
    this.renderer3d.loadMap(resolved, this.run.player.x, this.run.player.y); // warm-up: no step until shaders are ready
    // D168 (user: the crane sniper could not be hit — up 228, his ground point at the gun's height lies far off his drawn
    // body on the screen): the cursor on a man up high aims at him (`elev`: the shot climbs to him); grenades (h 0) do not
    this.input.pointerMapper = (cx, cy, out, h = 0) => {
      if (this.scope && this.scope.on) { cx = this.scope.cx; cy = this.scope.cy; } // D175: the scope's lens centre (its sway, its recoil)
      this.renderer3d.screenToGround(cx, cy, out, h);
      out.elev = 0;
      const e = h > 0 && this.run ? this.renderer3d.highTargetAt(this.run, cx, cy) : null;
      if (e) { out.x = e.x; out.y = e.y; out.elev = e.elev; }
      return out;
    };
    this.input.releaseAll();
    this.loop.resetTiming();
    document.body.dataset.mode = resolved.modeId; // D88: the training ground → 'tutorial'
    // D93 (user: black screen + the dialogue first): the level loads behind its loading screen; the run (and its first
    // dialogue) starts once everything is on screen (_pollLoading)
    this.loading = true;
    this.loadP = 0;
    const ok = this.sm.set(STATES.RUNNING);
    if (ok) this.events.emit('mapLoading', level.id, resolved.modeId);
    else this.loading = false;
    return ok;
  }

  /** D93: the level's load, each frame while it runs: progress for the loading screen; once ready — the run starts. */
  _pollLoading() {
    const r3 = this.renderer3d, st = r3 ? r3.loadProgress() : { p: 1, ready: true };
    this.loadP = Math.max(this.loadP, st.p);
    this.events.emit('mapLoadProgress', this.loadP);
    if (!st.ready || !this.run) return;
    this.loading = false;
    this.input.releaseAll();
    this.loop.resetTiming();
    this.events.emit('mapLoadProgress', 1);
    this.events.emit('mapStarted', this.mapId, this.modeId);
  }

  /** Pause from the level; resume returns there (02_SPEC §2, C3). */
  pause() { return !this.comicOpen && this.sm.set(STATES.PAUSED); } // (D220: never under a comic)

  resume() { return this.sm.set(STATES.RUNNING); }

  /** Leaves the level (after the exit confirmation). The run is discarded. */
  exitToMenu() {
    if (!this.sm.inMap) return false;
    this.mapId = null;
    this._disposeRun();
    if (this.renderer3d) this.renderer3d.unloadMap();
    this.input.pointerMapper = null;
    this.clock.reset();
    this.viewport.invalidate();
    return this.sm.set(STATES.MAIN_MENU);
  }

  /**
   * Pause → EXIT (confirmed): leave the level straight to level select, the same level stays selected (D212: `id` —
   * the level to select there instead, set before the screen changes).
   */
  exitToMapSelect(id = this.mapId) {
    if (!this.exitToMenu()) return false;
    this.selectedMapId = id && this.isMapUnlocked(id) ? id : defaultLevelSelection(this.progress.profile);
    return this.sm.set(STATES.MAP_SELECT);
  }

  _disposeRun() {
    this.loading = false; // D93
    if (this.run) this.run.dispose();
    this.run = null;
  }

  /** H5 §10: erase all game data (settings stay) and restart as a first launch (splash → TAP TO PLAY). */
  resetProgress() {
    Storage.clearProgress();
    location.reload();
  }
}
