// D180 (user: a debug panel with cheats in the game scene: god mode, ammo, weapons, the level passed at once…).
// CHEATS builds only (main.js creates it; config/constants.js CHEATS = false in a release — then nothing of it exists).
// A DEBUG button beside the fullscreen one (PC: also the ` / F2 key) pauses the level and opens the panel (a popup —
// closed with its own button / the same key); its toggles stay on for the session (Game.cheats). The panel calls Game
// commands only (Game.setCheat / cheat / setCheatZoom — systems/Cheats.js does the work). Its texts are the developer's
// (English, not localized): it is a test tool, never shown to players.
import { STATES } from '../core/GameStateMachine.js';
import { HERO_WEAPONS, weaponTitle } from '../data/weapons.js';
import { T } from '../i18n/i18n.js';

const TOGGLES = [
  ['god', 'God mode', 'no damage (the chase car too)'],
  ['ammo', 'Infinite ammo', 'full magazines and reserve, grenades kept at 3'],
  ['ghost', 'Ghost', 'enemies neither see nor hear you'],
  ['oneShot', 'One-shot kills', 'your rounds fell anyone they hit'],
  ['fast', 'Fast run', 'x1.8 speed'],
];
// [action, label, closes the panel first (the level must be running for it)]
const ACTIONS = [
  ['heal', 'Heal', false],
  ['grenades', '+5 grenades', false],
  ['killAll', 'Kill all enemies', true],
  ['teleport', 'Teleport to objective', true],
  ['skip', 'Skip objective', true],
  ['win', 'Win level', true],
  ['lose', 'Fail level', true],
];
const ZOOMS = [[0.6, 'Close'], [1, 'Normal'], [1.6, 'Far'], [2.4, 'Very far']];
const KEYS = new Set(['Backquote', 'F2']);
const BUG_ICON = '<svg class="ico" viewBox="0 0 24 24"><ellipse cx="12" cy="13.5" rx="5" ry="6.5"/><path d="M12 7V20M9 4.5l1.6 2.4M15 4.5l-1.6 2.4M7 11H3.5M20.5 11H17M7 15.5H3.5M20.5 15.5H17M8 19.5l-2.5 2M16 19.5l2.5 2"/></svg>';
const CLOSE_ICON = '<svg class="ico" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';

export class CheatPanel {
  /** @param {import('../core/Game.js').Game} game  @param {import('./UIManager.js').UIManager} ui */
  constructor(game, ui) {
    this.game = game;
    this.ui = ui;
    this.zoom = 1;
    this.statsOn = false;
    this._build();
    window.addEventListener('keydown', (e) => {
      if (!KEYS.has(e.code) || e.repeat) return;
      e.preventDefault();
      if (this.isOpen) this.close(); else this.open();
    });
    // the stats line: 4 times a second while it is on (never per frame in the DOM)
    let acc = 0, frames = 0;
    game.onFrame((dt) => {
      if (!this.statsOn) return;
      acc += dt; frames += 1;
      if (acc < 0.25) return;
      this._stats(Math.round(frames / acc));
      acc = 0; frames = 0;
    });
    game.sm.onChange(() => { this.stats.hidden = !this.statsOn || !game.sm.inMap; });
  }

  get isOpen() { return this.popup.classList.contains('show'); }

  // ---------------- DOM (built once) ----------------
  _build() {
    const btn = document.createElement('button');
    btn.className = 'ring-btn dbg-btn';
    btn.setAttribute('aria-label', 'Debug');
    btn.innerHTML = BUG_ICON;
    btn.addEventListener('click', () => this.open());
    const screen0 = document.getElementById('screen-game'); // (beside the fullscreen button — under it the phone's weapon block)
    if (screen0) screen0.appendChild(btn);

    const pop = document.createElement('div');
    pop.className = 'popup';
    pop.id = 'popup-cheats';
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-modal', 'true');
    pop.innerHTML = `
      <div class="panel cheat-panel">
        <div class="tabs-row cheat-head">
          <b class="cheat-title">DEBUG</b>
          <span class="cheat-info" id="dbgInfo"></span>
          <button class="ring-btn ring-close" id="dbgClose" aria-label="Close">${CLOSE_ICON}</button>
        </div>
        <div class="cheat-body">
          <section class="cheat-sec"><h4>Cheats</h4><div class="cheat-toggles" id="dbgToggles"></div></section>
          <section class="cheat-sec"><h4>Level</h4><div class="cheat-acts" id="dbgActs"></div>
            <h4>Camera</h4><div class="cheat-seg" id="dbgZoom"></div>
            <button class="check-row cheat-row" role="switch" id="dbgStatsBtn"><span class="check"></span><span>Stats<small>fps, draw calls, position</small></span></button>
            <button class="check-row cheat-row" role="switch" id="dbgWallsBtn"><span class="check"></span><span>Wall shadows (test)<small>the walls' faces take shadows — High only</small></span></button>
          </section>
          <section class="cheat-sec cheat-wide"><h4>Weapons <small>(two slots: a pistol + one gun — a new one swaps the gun in its slot)</small></h4><div class="cheat-guns" id="dbgGuns"></div></section>
        </div>
      </div>`;
    document.body.appendChild(pop);
    this.popup = pop;
    this.info = pop.querySelector('#dbgInfo');
    pop.querySelector('#dbgClose').addEventListener('click', () => this.close());

    const toggles = pop.querySelector('#dbgToggles');
    this.toggleBtns = new Map();
    for (const [flag, label, hint] of TOGGLES) {
      const b = document.createElement('button');
      b.className = 'check-row cheat-row';
      b.setAttribute('role', 'switch');
      b.innerHTML = `<span class="check"></span><span>${label}<small>${hint}</small></span>`;
      b.addEventListener('click', () => { this.game.setCheat(flag, !this.game.cheats[flag]); this._refresh(); });
      toggles.appendChild(b);
      this.toggleBtns.set(flag, b);
    }

    const acts = pop.querySelector('#dbgActs');
    for (const [action, label, closes] of ACTIONS) {
      const b = document.createElement('button');
      b.className = 'cheat-btn' + (action === 'win' || action === 'lose' ? ' strong' : '');
      b.textContent = label;
      b.addEventListener('click', () => this._act(action, label, closes));
      acts.appendChild(b);
    }

    const zoom = pop.querySelector('#dbgZoom');
    this.zoomBtns = [];
    for (const [k, label] of ZOOMS) {
      const b = document.createElement('button');
      b.className = 'cheat-btn';
      b.textContent = label;
      b.addEventListener('click', () => { this.zoom = k; this.game.setCheatZoom(k); this._refresh(); });
      zoom.appendChild(b);
      this.zoomBtns.push([k, b]);
    }
    this.statsBtn = pop.querySelector('#dbgStatsBtn');
    this.statsBtn.addEventListener('click', () => { this.statsOn = !this.statsOn; this.stats.hidden = !this.statsOn; this._refresh(); });
    // D227 (the lighting audit S1): the walls' shadows — a test of High (Game.setWallShadowsTest)
    this.wallsOn = false;
    this.wallsBtn = pop.querySelector('#dbgWallsBtn');
    this.wallsBtn.addEventListener('click', () => { this.wallsOn = !this.wallsOn; this.game.setWallShadowsTest(this.wallsOn); this._refresh(); });

    const guns = pop.querySelector('#dbgGuns');
    this.gunBtns = new Map();
    for (const id of HERO_WEAPONS) {
      const b = document.createElement('button');
      b.className = 'cheat-gun';
      b.innerHTML = `<img src="assets/ui/guns/${id}.webp" alt="" draggable="false"><span></span>`;
      b.addEventListener('click', () => { this.game.cheat('weapon', id); this._refresh(); });
      guns.appendChild(b);
      this.gunBtns.set(id, b);
    }

    const st = document.createElement('div');
    st.className = 'dbg-stats';
    st.hidden = true;
    const screen = document.getElementById('screen-game');
    (screen || document.body).appendChild(st);
    this.stats = st;
  }

  // ---------------- open / close (a popup of UIManager: pauses the level, resumes when the last one closes) ----------------
  open() {
    const g = this.game;
    if (this.isOpen || !g.sm.inMap || g.sm.mapOver || g.loading || !g.run) return;
    if (g.sm.is(STATES.RUNNING)) g.pause();
    this.ui._open('cheats');
    this._refresh();
  }

  close() { if (this.isOpen) this.ui._close('cheats'); }

  _act(action, label, closes) {
    if (closes) this.close(); // (the level runs again first: a win / a failure / a jump is seen at once)
    const ok = this.game.cheat(action);
    this.ui.showToast(`${label}: ${ok ? 'done' : 'not available here'}`, 2000);
    if (!closes) this._refresh();
  }

  _refresh() {
    const g = this.game, run = g.run;
    for (const [flag, b] of this.toggleBtns) b.setAttribute('aria-checked', g.cheats[flag] ? 'true' : 'false');
    for (const [k, b] of this.zoomBtns) b.classList.toggle('on', k === this.zoom);
    this.statsBtn.setAttribute('aria-checked', this.statsOn ? 'true' : 'false');
    this.wallsBtn.setAttribute('aria-checked', this.wallsOn ? 'true' : 'false');
    for (const [id, b] of this.gunBtns) {
      b.querySelector('span').textContent = weaponTitle(id, T);
      b.classList.toggle('on', !!run && run.inventory.includes(id));
    }
    if (!run) { this.info.textContent = ''; return; }
    const o = run.objective, objs = run.level.objectives || [];
    const n = o && objs.includes(o) ? `${objs.indexOf(o) + 1}/${objs.length}` : '';
    this.info.textContent = `${run.mapId} · ${run.modeId}${o ? ` · objective ${o.id || ''} ${n}` : ''}`;
  }

  /** The stats line (presentation only: reads the run and the renderer). */
  _stats(fps) {
    const g = this.game, run = g.run, r3 = g.renderer3d;
    if (!run || !r3 || !g.sm.inMap) { this.stats.hidden = true; return; }
    this.stats.hidden = false;
    const i = r3.info(), p = run.player, zone = run.levelWorld.zoneAt(p.x, p.y) || '-';
    const o = run.objective;
    // (D227: the calls / triangles of the whole frame — the shadow pass's included; the preset shown for the device checks)
    this.stats.textContent = `${fps} fps · ${i.calls} draw calls · ${Math.round(i.triangles / 1000)}k tris · pr ${i.pixelRatio.toFixed(2)} · ${r3.quality}\n`
      + `x ${Math.round(p.x)}  y ${Math.round(p.y)} · ${zone} · hp ${Math.ceil(p.hp)}/${p.maxHp} · ${o ? o.id || '' : '-'} · t ${g.clock.time.toFixed(1)}s`;
  }
}
