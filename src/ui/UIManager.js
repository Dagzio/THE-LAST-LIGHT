// UIManager: shows the screen for the current state, manages popups and routes button actions
// to Game commands. It never computes game rules and never touches storage directly.
import { STATES } from '../core/GameStateMachine.js';
import { T, applyTranslations, onLanguageChange } from '../i18n/i18n.js';
import { LEVELS as MAPS } from '../data/levels/index.js';
import { MODES, resolveLevel } from '../data/modes.js';
import { Sfx } from '../platform/Sfx.js';
import { Music } from '../platform/Music.js';
import { AC } from '../platform/AudioUnlock.js';
import { toggleFullscreen, initFullscreenButtons } from '../platform/Fullscreen.js';
import { SPLASH_TAP_DELAY_MS, CHEATS } from '../config/constants.js';
import { SettingsView } from './SettingsView.js';
import { ResultsView } from './ResultsView.js';

const SCREEN_BY_STATE = {
  BOOT: 'splash',
  TAP_TO_PLAY: 'splash',
  MAIN_MENU: 'menu',
  MAP_SELECT: 'mapSelect',
  RUNNING: 'game',
  PAUSED: 'game',
  MAP_DEFEAT: 'game',
  MAP_VICTORY: 'game',
};

const CONFIRM_TEXT = { reset: 'confirm.reset', exit: 'confirm.exit' };

const SAVE_NOTICE = { 'restored-backup': 'save.restored', 'reset-corrupt': 'save.reset', repaired: 'save.repaired' };

export class UIManager {
  /** @param {import('../core/Game.js').Game} game */
  constructor(game) {
    this.game = game;
    this.settings = new SettingsView(game);
    this.toast = document.getElementById('toast');
    this.openPopups = [];          // stack of open popup names (top = last)
    this.confirmKind = null;       // 'reset' | 'exit'
    this.confirmText = document.getElementById('confirmText');
    this.results = new ResultsView(game);

    document.addEventListener('click', (e) => this._onClick(e));
    document.body.classList.toggle('cheats', CHEATS); // makes the cheat taps reachable (styles/game.css)
    document.getElementById('confirmYes').addEventListener('click', () => this._confirm(true));
    document.getElementById('confirmNo').addEventListener('click', () => this._confirm(false));
    initFullscreenButtons([...document.querySelectorAll('[data-fs]')]);

    game.sm.onChange((state) => this._syncScreen(state));
    // D53: the map-select previews are rendered in the background as soon as the main menu is up (one per tick),
    // so turning the carousel shows the finished picture at once
    game.sm.onChange((state) => { if (state === STATES.MAIN_MENU) this._prerenderThumbs(); });
    onLanguageChange(() => this._refreshDynamicText());
    // D131: a turned / resized screen fits the level card's tabs and facts again (they shrink, never cut)
    window.addEventListener('resize', () => { if (game.sm.is(STATES.MAP_SELECT)) requestAnimationFrame(() => this._showMapCard()); });
    this._buildMapCards();
    applyTranslations();
    this._syncScreen(game.sm.state);
  }

  // ---------------- splash / TAP TO PLAY (H5 §1 + 3D guide §7: only after 100% loaded) ----------------
  /** @param {{loaded: Promise<void>, shownAt: number}} boot */
  runSplash({ loaded, shownAt }) {
    const el = document.getElementById('screen-splash');
    const prompt = document.getElementById('tapPrompt');
    requestAnimationFrame(() => el.querySelectorAll('.fade').forEach((n) => n.classList.add('show')));
    loaded.then(() => {
      const wait = Math.max(250, SPLASH_TAP_DELAY_MS - (performance.now() - shownAt)); // 100% stays readable a moment
      setTimeout(() => {
        this.game.showTapToPlay();
        prompt.classList.add('show');
        el.classList.add('ready-tap');
      }, wait);
    });
    const enter = () => {
      if (!el.classList.contains('ready-tap')) return; // early tap = no-op
      el.removeEventListener('click', enter);
      AC.unlock();               // first real gesture unlocks audio (D53: no sound on TAP TO PLAY — user decision)
      this.game.enterMainMenu();
      Music.start();             // once, on entering the main menu; never restarted
      // D165: a cheat build opens a mock-up straight away (index.html?dev=eeProto4)
      const dev = CHEATS ? new URLSearchParams(location.search).get('dev') : null;
      if (dev) this.game.startDevLevel(dev);
      const notice = SAVE_NOTICE[this.game.economy.loadStatus];
      if (notice) this.showToast(T(notice)); // damaged save: say what happened (02_SPEC §15)
    };
    el.addEventListener('click', enter);
  }

  // ---------------- screens ----------------
  _syncScreen(state) {
    const id = SCREEN_BY_STATE[state] || 'splash';
    if (document.body.dataset.screen !== id) {
      document.querySelectorAll('.screen.active').forEach((s) => s.classList.remove('active'));
      document.getElementById(`screen-${id}`).classList.add('active');
      document.body.dataset.screen = id;
    }
    document.body.classList.toggle('paused', state === STATES.PAUSED);
    const over = state === STATES.MAP_DEFEAT || state === STATES.MAP_VICTORY;
    document.body.classList.toggle('defeat', state === STATES.MAP_DEFEAT);
    document.body.classList.toggle('victory', state === STATES.MAP_VICTORY);
    document.body.classList.toggle('map-over', over);
    if (over) {
      this._closeAll();
      this.results.show();
    } else this.results.hide();
    if (state === STATES.MAP_SELECT) { this._rebuildMapCards(); this._refreshMapSelect(); }
  }

  // ---------------- popups (close only with their own button, H5 §4) ----------------
  _open(name) {
    const el = document.getElementById(`popup-${name}`);
    if (!el || el.classList.contains('show')) return;
    el.classList.add('show');
    this.openPopups.push(name);
  }

  _close(name) {
    const el = document.getElementById(`popup-${name}`);
    if (!el) return;
    el.classList.remove('show');
    this.openPopups = this.openPopups.filter((n) => n !== name);
    // Back to the game exactly as it was, only when nothing else is open.
    if (this.openPopups.length === 0 && this.game.sm.is(STATES.PAUSED)) this.game.resume();
  }

  _closeAll() {
    for (const name of [...this.openPopups]) document.getElementById(`popup-${name}`).classList.remove('show');
    this.openPopups = [];
  }

  openSettings() {
    if (this.game.comicOpen) return; // D220: no pause under a comic
    const inGame = this.game.sm.inMap;
    if (inGame) this.game.pause();
    this.settings.prepare({ inGame });
    this._open('settings');
  }

  /** Page hidden / focus lost / phone rotated: a real pause, the same path as the Pause button (H5 §5, C3). */
  autoPause() {
    const sm = this.game.sm;
    if (this.game.comicOpen) return; // D220: a comic waits by itself (its typing stops with the frames)
    if (sm.is(STATES.RUNNING)) this.openSettings();
  }

  /** Short notice at the bottom (not a gameplay timer — presentation only). */
  showToast(text, ms = 5000) {
    this.toast.textContent = text;
    this.toast.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => this.toast.classList.remove('show'), ms);
  }

  _ask(kind) {
    this.confirmKind = kind;
    if (kind === 'exit' && this.game.sm.inMap) this.game.pause();
    this.confirmText.textContent = T(CONFIRM_TEXT[kind] || 'confirm.exit');
    this._open('confirm');
  }

  _confirm(yes) {
    const kind = this.confirmKind;
    this.confirmKind = null;
    if (!yes) { this._close('confirm'); return; }
    if (kind === 'reset') {
      this._closeAll();
      this.game.resetProgress();
    } else if (kind === 'exit') {
      this._closeAll();
      this.game.exitToMapSelect(); // D46: back to map select, not the main menu
    }
  }

  // ---------------- actions ----------------
  _onClick(e) {
    // Test cheats (constants.js → CHEATS): handled before the button below (the HUD coin badge sits inside the shop button)
    const cheat = CHEATS && e.target.closest('[data-cheat]');
    if (cheat) { this._cheat(cheat.dataset.cheat); return; }
    const btn = e.target.closest('button');
    if (!btn) return;
    if (!('nosfx' in btn.dataset)) Sfx.play('click'); // every tap gives feedback (H5 §14); gameplay buttons have own sounds
    const action = btn.dataset.action;
    switch (action) {
      case 'newGame': this.game.openMapSelect(); break;
      case 'backToMenu': this.game.backToMenu(); break;
      case 'beginMap': this.game.beginMap(); break;
      case 'replayStory': this.game.replayComics(btn.dataset.mapId); break; // D220: the level card's STORY
      case 'openSettings': this.openSettings(); break;
      case 'closeSettings': this._close('settings'); break;
      case 'openCredits': this._open('credits'); break;
      case 'closeCredits': this._close('credits'); break;
      case 'askReset': this._ask('reset'); break;
      case 'askExit': this._ask('exit'); break;
      case 'fullscreen': toggleFullscreen(); break;
      case 'selectMap': this.game.selectMap(btn.dataset.mapId); this._refreshMapSelect(); break;
      case 'selectMode': this.game.selectMode(btn.dataset.mode); this._refreshMapSelect(); break;
      case 'mapPrev': this._turnMap(-1); break;
      case 'mapNext': this._turnMap(1); break;
      case 'retryMap': this.game.retryMap(); break;
      case 'continueCampaign': this.game.continueCampaign(); break;
      case 'resultMenu': this.game.resultToMapSelect(); break; // the level is already over: no confirmation. D126: → level select
      case 'interact': if (!this.game.interact()) Sfx.play('deny'); break;
      case 'toggleCover': if (!this.game.toggleCover()) Sfx.play('deny'); break;
      case 'armGrenade': Sfx.play(this.game.armGrenade('frag') ? 'click' : 'deny'); break;
      case 'switchWeapon': { // D91: a tap on a slot chip takes that weapon; elsewhere on the block — the next one
        const slot = e.target.closest('.slot[data-weapon]');
        const id = slot && !slot.classList.contains('none') ? slot.dataset.weapon : null;
        if (this.game.switchWeapon(id)) Sfx.play('click');
        break;
      }
      default: break;
    }
  }

  _cheat(kind) {
    if (kind === 'maps' && this.game.sm.is(STATES.MAIN_MENU)) Sfx.play(this.game.cheatUnlockAllMaps() ? 'buy' : 'click');
  }

  // ---------------- map select: carousel (user decision D45) ----------------
  // One big card at a time, ◀ ▶ arrows, dots for the whole campaign. Unlocked maps can be chosen; the NEXT locked map
  // is shown as a dark card with a lock (the goal); later maps stay hidden (H5 §11: no list of locked content).
  _buildMapCards() {
    this.thumbs = new Map(); // map id → painted preview canvas (painted once)
    this.viewIndex = 0;      // index in MAPS of the card on screen
    this._rebuildMapCards();
  }

  /** Maps the carousel shows (D46): the whole campaign — locked maps are browsable, but dark with a lock. */
  _visibleMaps() { return MAPS; }

  /**
   * Card preview: a real top-down render of the map's 3D scene (D46), cached per map. D53: never the painted 2D
   * sketch first and the 3D picture a moment later — a card that is not pre-rendered yet is rendered right away; the
   * 2D sketch stays only as the fallback without WebGL.
   */
  _thumb(map) {
    let c = this.thumbs.get(map.id);
    if (!c) {
      c = document.createElement('canvas');
      c.width = c.height = Math.min(640, Math.round(320 * Math.min(2, window.devicePixelRatio || 1)));
      this.thumbs.set(map.id, c);
    }
    if (!c.dataset.ready && !this._render3dThumb(map, c) && !c.dataset.painted) {
      const g = c.getContext('2d'); // no 3D renderer (or busy): a plain dark card
      g.fillStyle = '#10141b'; g.fillRect(0, 0, c.width, c.height);
      c.dataset.painted = '1';
    }
    return c;
  }

  /** D90: the card art of a level (loaded once; the card on screen is redrawn when it arrives). */
  _previewImage(map) {
    const imgs = this.previewImgs || (this.previewImgs = new Map());
    let im = imgs.get(map.id);
    if (!im) {
      im = new Image();
      im.decoding = 'async';
      im.onload = () => { if (MAPS[this.viewIndex] === map && document.getElementById('mapGrid')) this._showMapCard(); };
      im.src = map.preview;
      imgs.set(map.id, im);
    }
    return im;
  }

  /** Draws the 3D preview into the card canvas once. False when the renderer cannot do it now. */
  _render3dThumb(map, c) {
    // D90 (user): a level with its own card art shows it (cover-fit), not the 3D render
    if (map.preview) {
      const im = this._previewImage(map);
      if (!im.complete || !im.naturalWidth) return false;
      const g = c.getContext('2d'), s = Math.max(c.width / im.naturalWidth, c.height / im.naturalHeight);
      const w = im.naturalWidth * s, h = im.naturalHeight * s;
      g.clearRect(0, 0, c.width, c.height);
      g.drawImage(im, (c.width - w) / 2, (c.height - h) / 2, w, h);
      c.dataset.ready = '1';
      return true;
    }
    const r3 = this.game.renderer3d;
    if (!r3 || this.game.sm.inMap) return false;
    const img = r3.renderMapPreview(map, c.width);
    if (!img) return false;
    const g = c.getContext('2d');
    g.clearRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    c.dataset.ready = '1';
    return true;
  }

  /**
   * D53: renders every map preview in the background (one per tick, menus only); stops when a map starts.
   * D77: called under the splash (warm-up) — resolves when done; `onProgress(0…1)` per map. Opening the main menu
   * calls it again: a no-op when every preview is ready (a preview the renderer could not draw is retried there).
   */
  _prerenderThumbs(onProgress) {
    if (this.prerendering) return this.prerendering;
    if (MAPS.every((m) => this.thumbs.get(m.id) && this.thumbs.get(m.id).dataset.ready)) return Promise.resolve();
    let finish;
    this.prerendering = new Promise((res) => { finish = res; });
    const done = () => { this.prerendering = null; finish(); };
    let i = 0;
    const next = () => {
      if (onProgress) onProgress(i / MAPS.length);
      if (this.game.sm.inMap) { done(); return; } // resumes the next time the menu opens
      while (i < MAPS.length && this.thumbs.get(MAPS[i].id) && this.thumbs.get(MAPS[i].id).dataset.ready) i++;
      if (i >= MAPS.length) { done(); return; }
      const map = MAPS[i++];
      let c = this.thumbs.get(map.id);
      if (!c) {
        c = document.createElement('canvas');
        c.width = c.height = Math.min(640, Math.round(320 * Math.min(2, window.devicePixelRatio || 1)));
        this.thumbs.set(map.id, c);
      }
      this._render3dThumb(map, c);
      setTimeout(next, 40);
    };
    setTimeout(next, 200); // after the menu's first frames
    return this.prerendering;
  }

  /** Rebuilt when map select opens / the language changes: starts on the game's selected (unlocked) map. */
  _rebuildMapCards() {
    const sel = MAPS.findIndex((m) => m.id === this.game.selectedMapId);
    if (sel >= 0) this.viewIndex = sel;
    const dots = document.getElementById('mapDots');
    dots.replaceChildren();
    for (let i = 0; i < MAPS.length; i++) dots.appendChild(document.createElement('i'));
    this._showMapCard();
  }

  _turnMap(dir) {
    const vis = this._visibleMaps();
    const next = Math.max(0, Math.min(vis.length - 1, this.viewIndex + dir));
    if (next === this.viewIndex) return;
    this.viewIndex = next;
    const map = MAPS[next];
    if (this.game.isMapUnlocked(map.id)) this.game.selectMap(map.id);
    this._showMapCard();
  }

  _showMapCard() {
    const vis = this._visibleMaps();
    this.viewIndex = Math.max(0, Math.min(vis.length - 1, this.viewIndex));
    const map = MAPS[this.viewIndex];
    const locked = !this.game.isMapUnlocked(map.id);
    const cleared = this.game.isMapCleared(map.id);

    const grid = document.getElementById('mapGrid');
    const card = document.createElement('div');
    card.className = `map-card selected${locked ? ' locked' : ''}`;
    const name = document.createElement('span');
    name.className = 'map-card-name';
    name.textContent = T(map.nameKey);
    card.append(this._thumb(map), name); // (D132 (user): no level number on the card any more)
    if (locked) {
      const lock = document.createElement('span');
      lock.className = 'map-card-lock';
      lock.innerHTML = '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="1.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
      card.append(lock);
    } else if (cleared) {
      const badge = document.createElement('span');
      badge.className = 'map-card-badge';
      badge.textContent = T('map.cleared');
      card.append(badge);
    }
    // D220: the level's story comic seen before — STORY shows it again
    if (!locked && this.game.comicsSeen(map.id).length) {
      const story = document.createElement('button');
      story.className = 'map-card-story';
      story.dataset.action = 'replayStory';
      story.dataset.mapId = map.id;
      story.setAttribute('aria-label', T('aria.story'));
      story.title = T('aria.story');
      story.innerHTML = '<svg viewBox="0 0 24 24"><path d="M3 5.6c3-1.3 6-1.1 9 .9 3-2 6-2.2 9-.9V19c-3-1.3-6-1.1-9 .9-3-2-6-2.2-9-.9z"/><path d="M12 6.5v13.4"/></svg>';
      const label = document.createElement('span');
      label.textContent = T('map.story');
      story.append(label);
      card.append(story);
    }
    grid.replaceChildren(card);
    // the name stays on one line: long names / languages shrink (H5: shrink, never wrap a label)
    name.style.fontSize = '';
    let fs = parseFloat(getComputedStyle(name).fontSize);
    while (fs > 13 && name.scrollWidth > name.clientWidth + 1) { fs -= 1; name.style.fontSize = `${fs}px`; }

    // arrows + dots
    document.querySelector('[data-action="mapPrev"]').disabled = this.viewIndex <= 0;
    document.querySelector('[data-action="mapNext"]').disabled = this.viewIndex >= vis.length - 1;
    const dots = document.getElementById('mapDots').children;
    for (let i = 0; i < dots.length; i++) {
      const m = MAPS[i];
      dots[i].className = [
        i === this.viewIndex ? 'on' : '',
        this.game.isMapCleared(m.id) ? 'cleared' : this.game.isMapUnlocked(m.id) ? 'open' : '',
      ].join(' ');
    }

    // info panel + BEGIN
    const state = document.getElementById('mapState');
    const prev = MAPS[this.viewIndex - 1];
    state.textContent = locked ? T('map.stateLocked', { map: prev ? T(prev.nameKey) : '' }) : T(cleared ? 'map.stateCleared' : 'map.stateNew');
    state.classList.toggle('cleared', cleared);
    state.classList.toggle('locked', locked);
    // D85: the mode tabs (only the level's modes; hidden when it has the mission only) + the mode's texts / best
    const modes = this.game.availableModes(map.id), modeId = modes.includes(this.game.selectedModeId) ? this.game.selectedModeId : modes[0];
    const tabs = document.getElementById('modeTabs');
    tabs.hidden = modes.length < 2;
    for (const b of tabs.querySelectorAll('.mode-tab')) {
      const on = b.dataset.mode === modeId;
      b.hidden = !modes.includes(b.dataset.mode);
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    }
    // D91 (mobile): the tab labels stay whole — one font size for all, shrunk until the longest fits (H5: shrink, never cut)
    if (!tabs.hidden) {
      const list = [...tabs.querySelectorAll('.mode-tab:not([hidden])')];
      const over = () => list.some((b) => { const s = b.querySelector('span'); return s && s.scrollWidth > s.clientWidth + 1; });
      const fit = () => {
        for (const b of list) b.style.fontSize = '';
        let fs = list.length ? parseFloat(getComputedStyle(list[0]).fontSize) : 0;
        while (fs - 0.5 >= 12 && over()) { fs -= 0.5; for (const b of list) b.style.fontSize = `${fs}px`; }
      };
      tabs.classList.remove('compact');
      fit();
      if (over()) { tabs.classList.add('compact'); fit(); } // still too long at 12 px: the labels without their icons
    }
    const clock =(v) => `${Math.floor(v / 60)}:${String(Math.round(v) % 60).padStart(2, '0')}`;
    const mode = MODES[modeId];
    document.getElementById('mapName').textContent = T(map.nameKey);
    // D216: a mission's description is its story so far (what came before it) — a locked one's would tell the plot ahead
    document.getElementById('mapDesc').textContent = T(locked ? 'map.descLocked' : modeId === 'mission' ? map.descKey : mode.descKey);
    const resolved = resolveLevel(map, modeId);
    document.getElementById('mapWaves').textContent = modeId === 'survival' ? T(mode.nameKey) : T('map.objectives', { n: resolved.objectives.length });
    const mb = (this.game.progress.profile.modeBests[map.id] || {})[modeId];
    const best = this.game.progress.profile.bestTimes[map.id];
    const bestFact = document.getElementById('mapBoss');
    bestFact.textContent = modeId === 'mission' ? (best ? T('map.best', { t: clock(best) }) : '')
      : !mb ? T('map.noRecord') : modeId === 'stealth' ? T('map.bestStealth', { t: clock(mb.time), m: mb.medals }) : T('map.bestSurvival', { t: clock(mb.time), k: mb.kills });
    bestFact.hidden = !bestFact.textContent;
    document.querySelector('[data-action="beginMap"]').disabled = locked;
    this._fitMapInfo();
  }

  /**
   * D131 (user: no text cut anywhere, in any language): the level's info panel keeps every fact chip — when its texts
   * do not fit (long languages on a phone), the description's font shrinks first (down to 11 px), then the chips', and
   * only then the description gives up lines (never a fact chip).
   */
  _fitMapInfo() {
    const info = document.querySelector('#screen-mapSelect .map-info'), desc = document.getElementById('mapDesc');
    if (!info || !desc || !info.offsetParent) return;
    // D172 (the audit: fr COMMENCER ran 15 px from the screen's edge): the START label within its column and ≥ 30 px
    // off the edge (H5) — its font shrinks
    const cta = document.querySelector('#screen-mapSelect .brush-cta');
    if (cta) {
      cta.style.fontSize = '';
      let fs = parseFloat(getComputedStyle(cta).fontSize);
      const edge = window.innerWidth - 30;
      while (fs > 18 && (cta.scrollWidth > cta.clientWidth + 1 || cta.getBoundingClientRect().right > edge)) { fs -= 1; cta.style.fontSize = `${fs}px`; }
    }
    const facts = [...info.querySelectorAll('.map-info-facts li')];
    desc.style.fontSize = ''; desc.style.display = ''; desc.style.webkitLineClamp = ''; desc.style.webkitBoxOrient = ''; desc.style.overflow = '';
    for (const li of facts) li.style.fontSize = '';
    const over = () => info.scrollHeight > info.clientHeight + 1;
    if (!over()) return;
    let fs = parseFloat(getComputedStyle(desc).fontSize);
    while (fs - 0.5 >= 11 && over()) { fs -= 0.5; desc.style.fontSize = `${fs}px`; }
    let ff = facts.length ? parseFloat(getComputedStyle(facts[0]).fontSize) : 0;
    while (ff - 0.5 >= 11 && over()) { ff -= 0.5; for (const li of facts) li.style.fontSize = `${ff}px`; }
    if (!over()) return;
    desc.style.display = '-webkit-box'; desc.style.webkitBoxOrient = 'vertical'; desc.style.overflow = 'hidden';
    for (const n of [4, 3, 2, 1]) { desc.style.webkitLineClamp = String(n); if (!over()) return; }
  }

  _refreshMapSelect() { this._showMapCard(); }

  _refreshDynamicText() {
    this._showMapCard(); // keeps the card on screen (also a locked one) — only its texts change
    if (this.confirmKind) this.confirmText.textContent = T(CONFIRM_TEXT[this.confirmKind] || 'confirm.exit');
  }
}
