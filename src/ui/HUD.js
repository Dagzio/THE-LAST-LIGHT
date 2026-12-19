// In-level HUD (KILL LIST D78, Underlords layout kept): top centre — the current objective; bottom-right — action bar
// (dash, grenade), weapon block (tap = next weapon), HP plate with the carried key items; an arrow at the screen edge
// towards an off-screen objective; "E · OPEN" above the crate in reach; event banners and the phone-call card
// (briefing / the level's turn). DOM is written only when a value changes. Reads state only; buttons call Game
// commands through UIManager.
import { T, onLanguageChange } from '../i18n/i18n.js';
import { STATES } from '../core/GameStateMachine.js';
import { gunIcon } from '../data/icons.js';
import { slotOf, weaponTitle } from '../data/weapons.js';
import { PLAYER } from '../data/player.js';
import { TASKS } from '../data/tasks.js';
import { SPEAKERS } from '../data/dialogues.js'; // D210: the face of a line on the air
import { coversHud, invalidateHudBlockers } from './hudBlockers.js';

// D172 (the audit: "E · OPEN" drawn under "E · START" at a server / an alarm panel): the interactables whose context
// label (_stealthHud) names them — the crate label stays off for them (D141 search, D150 door, D159 person, D165 photo
// / charge, D167 gun; D143 the computer / the alarm panel, the terminal, D148 a scene's spot)
const OWN_LABEL = new Set(['search', 'door', 'person', 'photo', 'plant', 'weapon', 'activate', 'terminal', 'inspect']);
const BANNER_CLASS = 'show';
const CALL_SECONDS = 7;     // s a phone-call card stays (game clock: a pause freezes it)
const PT = { x: 0, y: 0 };
const HERO_PT = { x: 0, y: 0 };
const WAY_TILT = Math.cos((24 * Math.PI) / 180); // D173: the ground's depth on the screen (config/camera.js tilt)
const OBJ = { x: 0, y: 0 };
const OBJ2 = { x: 0, y: 0 };

/** D91: the HUD things a control's tag must not cover. */
/**
 * D161: a story level's alert now — [level 0…3, its words]: the alarm ringing (3); a fight (2 — a radio call to the
 * alarm on: "RADIO CALL"); a guard looking for the hero / a meter rising (1); calm (0).
 */
function missionAlert(run) {
  const m = run.mode, t = run.lastTime;
  if (m.alarmOn) return [3, 'alert.alarm'];
  let fight = false, call = false, search = false, sus = false;
  for (const e of run.enemies) {
    if (!e.alive || e.captured) continue;
    const ai = e.ai;
    if (m.radioCall && m.radioCall(e, t) >= 0) call = true;
    if (ai.mode === 'combat' || ai.mode === 'assault') fight = true;
    else if (ai.mode === 'alert' || ai.mode === 'search' || ai.mode === 'hunt' || ai.mode === 'flee' || ai.investigate) search = true; // (D218: the hunt)
    else if ((ai.suspicion || 0) > 0.05) sus = true;
  }
  if (call) return [2, 'alert.radio'];
  if (fight) return [2, 'alert.combat'];
  if (search) return [1, 'alert.search'];
  return sus ? [1, 'alert.suspicious'] : [0, 'alert.calm'];
}

const TAG_OBSTACLES = '.ring-btn, .hud-objective, .stealth-hud, .hud-plate, .hud-weapon, .act-btn, .neon-btn, .touch-stick, .kiosk-prompt';

/** D90: the HUD element of each control lit up by the training ground: [keyboard, touch] selectors. */
const TUT_UI = {
  interact: ['#cratePrompt', '#interactBtn'],
  fire: [null, '#touchFireZone'], // D93: touch — the right half of the screen is the trigger
  weapon: ['#hudWeapon', '#hudWeapon'],
  reload: ['#hudWeapon', '[data-touch-action="reload"]'],
  cover: ['#coverPrompt', '#coverBtn'],
  takedown: ['#ctxPrompt', '#interactBtn'],
  grenade: ['#hudGrenade', '#grenadeBtn'],
  dash: ['.hud-actions .act-dash', '[data-touch-action="dash"]'],
};

export class HUD {
  /** @param {import('../core/Game.js').Game} game */
  constructor(game) {
    this.game = game;
    const $ = (id) => document.getElementById(id);
    this.el = {
      blood: $('bloodFrame'), stairFade: $('stairFade'), ammo: $('hudAmmo'), mag: $('hudMag'), weaponName: $('hudWeaponName'),
      gun: $('hudGun'), weapon: $('hudWeapon'), reloadFill: $('hudReloadFill'), slots: $('hudSlots'),
      objKicker: $('hudObjKicker'), objText: $('hudObjText'), objective: $('hudObjective'), levelName: $('hudLevelName'),
      items: $('hudItems'),
      banner: $('waveBanner'), bannerText: $('waveBannerText'), screen: $('screen-game'),
      sub: $('subtitle'), subName: $('subName'), subText: $('subText'), // D215
      call: $('introCard'), callKicker: $('introKicker'), callTitle: $('introTitle'), callText: $('introText'), callFace: $('introFace'),
      bossBar: $('bossBar'), bossName: $('bossName'), bossFill: $('bossFill'), bossMarks: $('bossMarks'), bossNote: $('bossNote'), // D210
      uploadBar: $('uploadBar'), uploadFill: $('uploadFill'), uploadPct: $('uploadPct'),
      crate: $('cratePrompt'), crateText: $('cratePromptText'), arrow: $('objArrow'), arrow2: $('objArrow2'), interactBtn: $('interactBtn'),
      coverPrompt: $('coverPrompt'), coverBtn: $('coverBtn'), sneakBtn: $('sneakBtn'), sneak: $('hudSneak'), disguise: $('hudDisguise'), gear: $('hudGear'), kmh: $('hudKmh'),
      // D85 stealth
      stealth: $('stealthHud'), alertLabel: $('alertLabel'), vis: $('visLabel'), visText: $('visText'),
      ctx: $('ctxPrompt'), ctxKey: $('ctxKey'), ctxText: $('ctxText'), ctxIcon: $('ctxIcon'), // (D167: a gun's icon)
      dl: $('dlPrompt'), dlText: $('dlText'), // D143: the download's per cent over its computer
      gBtns: [[$('grenadeBtn'), $('grenadeBtnCount')], [$('hudGrenade'), $('hudGrenadeCount')]].filter((b) => b[0]),
    };
    this.labelSize = new Map();
    const dirty = () => { invalidateHudBlockers(); this.labelSize.clear(); };
    window.addEventListener('resize', dirty);
    onLanguageChange(dirty);
    game.sm.onChange(dirty);
    this._resetCache();
    this.banner = null;
    this.call = null;     // { kicker, title, text keys } on screen
    this.callUntil = 0;
    this.radioQ = [];     // D210: lines on the air waiting for the card ({ who, key, secs })
    this.sub = null;      // D215: the line on the air shown as a subtitle ({ who, key })
    this.subUntil = 0;
    onLanguageChange(() => {
      this._resetCache();
      if (this.banner) this.el.bannerText.textContent = T(this.banner.key, this.banner.params);
      if (this.call) this._fillCall(this.call);
      if (this.sub) this._fillSub(this.sub);
    });
    const ev = game.events;
    // D88: the handler's calls are dialogues now (ui/DialogueView.js); the call card stays unused
    // D85: the modes' events
    ev.on('alarm', () => this._showBanner('banner.alarm'));
    ev.on('alarmOff', () => this._showBanner('banner.alarmOff')); // D146: the alarm cut at a panel
    ev.on('bodyFound', () => this._showBanner('banner.bodyFound'));
    ev.on('radioCheck', () => this._showBanner('banner.radioCheck'));     // D87
    ev.on('witness', () => this._showBanner('banner.witness'));
    ev.on('copyDone', () => this._showBanner('banner.copyDone'));
    // (D128 (user): no HIT banner — the range targets fall back and rise again by themselves, render3d/rangeTargets.js)
    ev.on('ambush', () => this._showBanner('banner.contact'));
    ev.on('tutorialHint', (key) => this._showBanner(key)); // D89: "rounds won't do — sneak up" / "use a grenade"
    ev.on('threatLevel', (n) => { if (n > 1) this._showBanner('banner.threat', { n }); });
    ev.on('survivalSpawn', () => { if (game.run && game.run.mode && game.run.mode.spawnLog.length === 1) this._showBanner('banner.contact'); });
    ev.on('pickupSpawned', (pk) => { if (pk.def.kind === 'crate') this._showBanner('banner.supplies'); });
    ev.on('pickup', (kind) => {
      if (kind === 'keycard') this._showBanner('banner.keycard');
      else if (kind === 'drive') this._showBanner('banner.drive');
      else if (kind === 'intel' && game.run) this._showBanner('banner.intel', { n: game.run.intel, total: game.run.level.pickups.filter((p) => p.kind === 'intel').length });
    });
    ev.on('crateOpened', (item, count) => {
      const key = { smg: 'banner.smg', rifle: 'banner.rifle', grenades: 'banner.grenades' }[item];
      if (key) this._showBanner(key, { n: count });
    });
    // D88: rounds taken (a body, a box), the gun empty with nothing to switch to
    ev.on('ammoPickup', (type, n) => this._showBanner('banner.ammo', { n }));
    ev.on('noAmmo', () => this._showBanner('banner.noAmmo'));
    // D161: rounds stopping on the sniper's armoured cab — what gets through (once in a while, not every round)
    let reachNote = -Infinity;
    ev.on('outOfReach', () => { const t = performance.now(); if (t - reachNote > 6000) { reachNote = t; this._showBanner('banner.armoredCab'); } });
    // D216 (user: "no DOOR UNLOCKED on a door opening — it is the training ground's only"): its gates teach the lessons
    ev.on('doorUnlocked', (id) => { if (id !== 'exit' && this.game.run && this.game.run.level.id === 'training') this._showBanner('banner.doorOpen'); });
    // D210: a line on the air — the game goes on (one at a time, in order); D215: shown as a subtitle
    ev.on('radio', (who, key, secs) => { if (this.radioQ.length < 4) this.radioQ.push({ who, key, secs }); });
    ev.on('mapStarted', () => {
      this.radioQ.length = 0; this._hideCall(); this._hideSub();
      // D212 (the reviews: Elliot's first line came with an empty frame — his picture was fetched only then): the faces
      // of whoever speaks on this level's air, loaded with it
      const L = this.game.run && this.game.run.level, seen = this._faces || (this._faces = new Map());
      for (const o of (L && L.objectives) || []) for (const [, who] of o.say || []) { const sp = SPEAKERS[who]; if (sp && sp.portrait && !seen.has(sp.portrait)) { const im = new Image(); im.src = sp.portrait; seen.set(sp.portrait, im); } }
    });
    ev.on('objective', () => { this.radioQ.length = 0; }); // (the next task's words — not the last one's still waiting)
    ev.on('bossPhaseEnd', (id, phase, dead) => { if (dead) this._showBanner('banner.bossDown'); });
    ev.on('uploadBack', () => this._showBanner('banner.uploadBack'));
    ev.on('waveComing', () => this._showBanner('banner.seaWave')); // D212: the sea is about to come over the deck he stands on
    let shieldNote = -Infinity;
    ev.on('bossShielded', () => { const t = performance.now(); if (t - shieldNote > 7000) { shieldNote = t; this._showBanner('banner.bossCover'); } });
    game.sm.onChange(() => { if (!game.sm.inMap) { this._hideBanner(); this._hideCall(); this._hideSub(); } });
    this.el.banner.addEventListener('animationend', () => this._hideBanner());
    game.onFrame(() => this.update());
    // desktop action bar: buttons with data-hold-action act like their key while pressed (DASH = Space)
    for (const btn of document.querySelectorAll('#hudActions [data-hold-action]')) {
      const action = btn.dataset.holdAction;
      const up = () => { btn.classList.remove('pressed'); game.input.setSourceAction('hud', action, false); };
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (!game.sm.is(STATES.RUNNING)) return;
        btn.classList.add('pressed');
        game.input.setSourceAction('hud', action, true);
      });
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointercancel', up);
      btn.addEventListener('pointerleave', up);
    }
  }

  _resetCache() {
    for (const el of this._tutEls || []) { el.classList.remove('tut-focus'); const tag = el.querySelector(':scope > .tut-tag'); if (tag) tag.remove(); if (el.dataset.tutPos) { el.style.position = ''; delete el.dataset.tutPos; } } // D90
    this._tutEls = [];
    this.cache = {
      hp: -1, maxHp: -1, ammo: -1, mag: -1, weaponId: '', reloading: null, reloadPct: -1, hurt: null, lowAmmo: null,
      hitFlash: null, lastHitAt: null, objKey: '', objIdx: -1, levelKey: '', items: '', slots: '', gKey: '', dashPct: -1,
      dashCooling: false, crateOn: null, cx: -1, cy: -1, arrowOn: null, ax: -1, ay: -1, aa: -1, interact: null,
      coverOn: null, kx: -1, ky: -1, coverBtn: '', crateLabel: '', tutKey: '',
      alert: -1, alertKey: '', vis: '', ctxKey: '', cxx: -1, cxy: -1, crouch: null, survKey: '',
      bossKey: '', bossPct: -1, bossState: null, upPct: -2, upFast: null, // D210
    };
  }

  _showBanner(key, params = null) {
    const el = this.el.banner;
    this.banner = { key, params };
    this.el.bannerText.textContent = T(key, params);
    el.classList.remove(BANNER_CLASS);
    // D172 (the audit: the banner lay over the objective's plate, its arrow, the level's name): just under the plate,
    // narrow enough to keep off the side blocks (its font shrinks to fit), the scene's arrow hidden while it shows
    // (D213, the UX review: under the boss's / the upload's bars and a line's card at the top too — it lay on them)
    const top = document.querySelector('#screen-game .hud-top'), r = top && top.getBoundingClientRect();
    let low = r && r.height ? r.bottom : 0;
    if (this.call && this.el.call) { const q = this.el.call.getBoundingClientRect(); if (q.height > 1 && q.top < window.innerHeight * 0.5) low = Math.max(low, q.bottom); }
    el.style.top = low ? `${Math.round(Math.max(low + 10, window.innerHeight * (this.game.touchMode ? 0.2 : 0.28)))}px` : '';
    const st = el.querySelector('.stamp');
    if (st) {
      st.style.fontSize = '';
      el.classList.add(BANNER_CLASS); // (laid out to be measured)
      const max = window.innerWidth * 0.62; // (the corner buttons and the HUD's side blocks stay clear)
      let fs = parseFloat(getComputedStyle(st).fontSize);
      while (fs > 16 && st.getBoundingClientRect().width > max) { fs -= 1; st.style.fontSize = `${fs}px`; }
      el.classList.remove(BANNER_CLASS);
    }
    void el.offsetWidth; // restart the CSS animation
    el.classList.add(BANNER_CLASS);
    document.body.classList.add('banner-on');
  }

  _hideBanner() { this.banner = null; this.el.banner.classList.remove(BANNER_CLASS); document.body.classList.remove('banner-on'); }

  _fillCall(c) {
    this.el.callKicker.textContent = T(c.kicker);
    this.el.callTitle.textContent = c.title ? T(c.title) : '';
    this.el.callText.textContent = T(c.text);
    // D210: a line on the air — the speaker's face instead of the phone
    this.el.call.classList.toggle('radio', !!c.face);
    if (this.el.callFace) { this.el.callFace.hidden = !c.face; if (c.face && this.el.callFace.getAttribute('src') !== c.face) this.el.callFace.src = c.face; }
  }

  /**
   * D210: the next line on the air — as long as its words need (3–7 s of the game clock). D215 (user: "the characters'
   * lines, not the dialogues, as plain lines centred at the bottom of the screen — as in Call of Duty"): a subtitle —
   * the speaker's name in his colour and his line; no card, no portrait.
   */
  _showRadio(q) {
    this.sub = { who: SPEAKERS[q.who] ? q.who : 'handler', key: q.key };
    this.subUntil = this.game.clock.time + (q.secs > 0 ? q.secs : Math.min(7, Math.max(2.6, 1.6 + T(q.key).length * 0.055)));
    this._fillSub(this.sub);
    this.el.sub.classList.remove('show'); void this.el.sub.offsetWidth; this.el.sub.classList.add('show');
  }

  _fillSub(s) {
    this.el.sub.dataset.who = s.who;
    this.el.subName.textContent = `${T(SPEAKERS[s.who].nameKey)}:`;
    this.el.subText.textContent = T(s.key);
  }

  _hideSub() { this.sub = null; if (this.el.sub) this.el.sub.classList.remove('show'); }

  _showCall(c) {
    this.call = c;
    this.callUntil = this.game.clock.time + CALL_SECONDS;
    this._fillCall(c);
    this.callPlaced = false; // placed under the objective header on the next HUD frame (its text is filled by then)
  }

  _placeCall() {
    this.callPlaced = true;
    if (this.game.touchMode) this.el.call.style.top = '';
    else {
      const top = document.querySelector('#screen-game .hud-top'); // (D210: under the boss's / the upload's bars too)
      this.el.call.style.top = `${Math.round((top ? top.getBoundingClientRect().bottom : 90) + 12)}px`;
    }
    this.el.call.classList.add('show');
  }

  _hideCall() { this.call = null; this.el.call.classList.remove('show'); }

  /** D210: a boss's bar (his health, the phases' ticks, open / in cover) and the upload's bar — written on a change only. */
  _bossHud(run) {
    const c = this.cache, el = this.el, m = run.mode;
    if (!el.bossBar || !el.uploadBar) return;
    const bv = m && m.bossView ? m.bossView() : null, key = bv ? bv.nameKey : '';
    if (key !== c.bossKey) {
      c.bossKey = key; c.bossPct = -1; c.bossState = null;
      this.callPlaced = false; // (a line on the air moves down under the bar)
      el.bossBar.classList.toggle('on', !!bv);
      document.body.classList.toggle('boss-on', !!bv); // D212: the alert's chip is hidden while his bar is up
      if (bv) {
        el.bossName.textContent = T(key);
        el.bossMarks.textContent = '';
        for (const k of bv.marks || []) { const i = document.createElement('i'); i.style.left = `${k * 100}%`; el.bossMarks.appendChild(i); }
      }
    }
    if (bv) {
      const pct = Math.round(bv.frac * 200) / 2;
      if (pct !== c.bossPct) { c.bossPct = pct; el.bossFill.style.width = `${pct}%`; }
      const st = bv.rest ? '' : bv.open ? 'open' : bv.shielded ? 'shield' : ''; // (D213: between his phases — no "in cover")
      if (st !== c.bossState) { c.bossState = st; el.bossBar.dataset.state = st; el.bossNote.textContent = st === 'open' ? T('boss.open') : st === 'shield' ? T('boss.cover') : ''; }
    }
    // (D213, the UX review: a bare per cent said nothing of the time — the time left at its speed now, m:ss; × its speed
    // while Elliot runs it by hand)
    const uv = m && m.uploadView ? m.uploadView() : null, up = uv ? Math.floor(uv.frac * 100) : -1, left = uv ? Math.ceil(uv.left) : -1;
    const upKey = uv ? `${up}|${left}|${uv.speed}` : '';
    if (upKey !== c.upKey) {
      if (!!uv !== !!c.upKey) this.callPlaced = false;
      c.upKey = upKey; c.upPct = up;
      el.uploadBar.classList.toggle('on', !!uv);
      if (uv) { el.uploadFill.style.width = `${up}%`; el.uploadPct.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}${uv.speed > 1 ? ` ×${uv.speed}` : ''}`; el.uploadBar.classList.toggle('late', up >= 75); }
    }
    const fast = !!uv && uv.fast;
    if (fast !== c.upFast) { c.upFast = fast; el.uploadBar.classList.toggle('fast', fast); }
  }

  /** Would a label (centred on x, its top at y + dy × its height) cover a HUD block / leave the screen? */
  _underHud(el, x, y, dy) {
    let size = this.labelSize.get(el);
    if (!size || !size.w) { size = { w: el.offsetWidth, h: el.offsetHeight }; this.labelSize.set(el, size); }
    if (!size.w) return false;
    const t = y + dy * size.h, l = x - size.w / 2, r = x + size.w / 2, r3 = this.game.renderer3d;
    if (t < 0 || l < 0 || r > r3.viewW || t + size.h > r3.viewH) return true;
    return coversHud(l, t, r, t + size.h);
  }

  /** "E · OPEN" above the crate in reach (a button: tap opens it). */
  /** The crate's label ("E · OPEN"); the kinds with a label of their own (the context label) never show it too. */
  _crateLabel(run, running) {
    const c = this.cache, el = this.el.crate, r3 = this.game.renderer3d, it = run.interactTarget;
    let on = running && !!it && !!r3 && !OWN_LABEL.has(it.def.kind) && !(it.def.kind === 'crate' && run.swapsGun && run.swapsGun(it.item)); // (D165: the photo / a charge — their own label; D167: a gun) // (D159: a person has his own label)// (D141: a search spot has its own label — _stealthHud; D150: a door too)
    if (on) {
      r3.projectToScreen(it.def.x, it.def.y, 40, PT);
      on = !this._underHud(el, PT.x, PT.y, -1);
    }
    if (on !== c.crateOn) { c.crateOn = on; el.classList.toggle('on', on); el.classList.toggle('near', on); }
    if (!on) return;
    // D88: what the crate holds ("TAKE SMG", "TAKE M4A1", the medkit…) — else OPEN
    const label = it.def.label || 'hud.open';
    if (label !== c.crateLabel) { c.crateLabel = label; if (this.el.crateText) this.el.crateText.textContent = T(label); this.labelSize.delete(el); }
    const x = Math.round(PT.x), y = Math.round(PT.y);
    if (x !== c.cx || y !== c.cy) { c.cx = x; c.cy = y; el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`; }
  }

  /** D85 stealth: the alert scale, the visibility eye, "F · TAKEDOWN" / "E · COPY" over the target, the crouch toggle. */
  _stealthHud(run, running) {
    const c = this.cache, el = this.el, m = run.mode, p = run.player, r3 = this.game.renderer3d;
    if (run.modeId === 'stealth') { // (D88: the tutorial uses only the context label and the crouch button)
      if (m.level !== c.alert) {
        c.alert = m.level;
        el.stealth.dataset.level = String(m.level);
        el.alertLabel.textContent = T(['alert.calm', 'alert.suspicious', 'alert.search', 'alert.alarm'][m.level]);
      }
      const v = m.heroVisibility, vis = v < 0.38 ? 'hidden' : v < 0.7 ? 'dim' : 'lit';
      if (vis !== c.vis) { c.vis = vis; el.vis.dataset.vis = vis; el.visText.textContent = T(`vis.${vis}`); }
    } else if (run.modeId === 'mission') { // D161 (user, the audit): a story level's scale — shown while it is not calm
      const [lv, lk] = missionAlert(run);
      if (lk !== c.alertKey) {
        c.alertKey = lk;
        el.stealth.dataset.level = String(lv);
        el.stealth.classList.toggle('on', lv > 0);
        el.alertLabel.textContent = T(lk);
      }
    }
    // the context label over the target
    let key = '', x = 0, y = 0, h = 66;
    const it = run.interactTarget;
    if (running && m.takedownTarget && !this.game.touchMode) { key = m.takedownTarget.capture ? 'capture' : 'takedown'; x = r3._lx(m.takedownTarget); y = r3._ly(m.takedownTarget); } // (D148: the dispatcher — taken alive)
    else if (running && it && it.def.kind === 'terminal') { key = m.copying ? `copy:${Math.floor(run.copyProgress * 100)}` : 'copy'; x = it.def.x; y = it.def.y; h = 40; }
    else if (running && it && it.def.kind === 'activate') { key = `activate:${it.def.id}`; x = it.def.x; y = it.def.y; h = 44; } // D143: "E · START" (D213, the UX review: each switch its own key — walking from one to the other the words stayed the first one's: the wrong ending named)
    else if (running && it && it.def.kind === 'door') { key = 'door'; x = it.def.x; y = it.def.y; h = (it.def.elev || 0) + 68; } // D150: "E · GO DOWN"
    else if (running && it && it.def.kind === 'person') { // D159: "E · TIE UP" / "E · INTERROGATE" (D197: "E · STEAL THE KEY" / its per cent)
      const s = m.searching;
      key = s && s.pk === it && it.def.id === 'steal' ? `stealing:${Math.floor(s.progress * 100)}` : `person:${it.def.label}`; x = r3._lx(it.e); y = r3._ly(it.e); h = it.e.tied ? 46 : 66;
    }
    else if (running && it && (it.def.kind === 'weapon' || (it.def.kind === 'crate' && run.swapsGun && run.swapsGun(it.item)))) { // D167: "E · [icon] TAKE / SWAP name"
      key = `gun:${run.slotHolder(it.item) ? 'swap' : 'take'}:${it.item}`; x = it.def.x; y = it.def.y; h = 44;
    } else if (running && it && it.def.kind === 'photo') { // D165: "E · PHOTO" over the hero / "FOCUSING 40%" / "NO SHOT"
      const s = m.searching;
      key = s && s.pk === it ? (s.blocked ? `photo:no:${s.reason || 'hud.photoNoShot'}` : `photo:${Math.floor(s.progress * 100)}`) : 'photo'; // (D173: why not)
      x = run.player.x; y = run.player.y; h = 78; // (D184, user: no PHOTO prompt — D173 left this behind its comment: the label stood at the map's 0, 0)
    } else if (running && it && (it.def.kind === 'search' || it.def.kind === 'inspect' || it.def.kind === 'plant')) { // D141: "E · SEARCH" / "SEARCHING 60%" over the spot (D148: "E · EXAMINE"; D165: "E · PLANT CHARGE")
      const s = m.searching, ins = it.def.kind === 'inspect' ? 'inspect' : it.def.kind === 'plant' ? (it.def.bug ? 'bug' : 'plant') : null; // (D197: a bug)
      key = s && s.pk === it ? `${ins ? `${ins}ing` : 'searching'}:${Math.floor(s.progress * 100)}` : ins || 'search'; x = it.def.x; y = it.def.y; h = (it.def.h || 48) + 10;
      // D212 (the UX review: "PLANT CHARGE" on a charge to defuse, "EXAMINE" on a breaker to switch off): a spot's own
      // words (its `label`) — and its per cent after them while it is held
      if (ins && it.def.label) key = `own:${it.def.label}:${s && s.pk === it ? Math.floor(s.progress * 100) : ''}`;
    } else if (running && m.searchNote && run.lastTime < m.searchNote.until) { // …and what it gave: empty / found (D165: the photo taken)
      key = m.searchNote.text ? `note:text:${m.searchNote.text}` : m.searchNote.found ? 'note:found' : 'note:empty'; x = m.searchNote.x; y = m.searchNote.y; h = 58;
    }
    if (key !== c.ctxKey) {
      c.ctxKey = key;
      el.ctx.classList.toggle('on', !!key);
      el.ctx.classList.toggle('near', !!key);
      el.ctx.classList.toggle('takedown', key === 'takedown' || key === 'capture');
      el.ctx.classList.toggle('note', key.startsWith('note:'));
      el.ctx.classList.toggle('found', key === 'note:found' || key.startsWith('note:text:'));
      if (el.ctxIcon) el.ctxIcon.hidden = !key.startsWith('gun:'); // D167: the offered gun's icon
      if (key.startsWith('gun:')) {
        const [, how, id] = key.split(':');
        el.ctxKey.textContent = 'E';
        el.ctxText.textContent = T(how === 'swap' ? 'hud.gunSwap' : 'hud.gunTake'); // D168 (user): only the gun's icon, no name
        if (el.ctxIcon) el.ctxIcon.src = gunIcon(id);
      } else if (key === 'takedown') { el.ctxKey.textContent = 'E'; el.ctxText.textContent = T('hud.takedown'); } // (D222: E, not F)
      else if (key === 'capture') { el.ctxKey.textContent = 'E'; el.ctxText.textContent = T('hud.capture'); } // D148
      else if (key.startsWith('own:')) { const [, lk, pc] = key.split(':'); el.ctxKey.textContent = 'E'; el.ctxText.textContent = pc ? `${T(lk)} ${pc}%` : T(lk); } // D212
      else if (key === 'inspect') { el.ctxKey.textContent = 'E'; el.ctxText.textContent = T('hud.inspect'); }
      else if (key === 'plant') { el.ctxKey.textContent = 'E'; el.ctxText.textContent = T('hud.plant'); } // D165
      else if (key.startsWith('planting:')) { el.ctxKey.textContent = 'E'; el.ctxText.textContent = T('hud.planting', { p: key.slice(9) }); }
      else if (key === 'bug') { el.ctxKey.textContent = 'E'; el.ctxText.textContent = T('hud.bug'); } // D197
      else if (key.startsWith('buging:')) { el.ctxKey.textContent = 'E'; el.ctxText.textContent = T('hud.bugging', { p: key.slice(7) }); }
      else if (key.startsWith('stealing:')) { el.ctxKey.textContent = 'E'; el.ctxText.textContent = T('hud.stealing', { p: key.slice(9) }); }
      else if (key === 'photo') { el.ctxKey.textContent = 'E'; el.ctxText.textContent = T('hud.photo'); }
      else if (key.startsWith('photo:no')) { el.ctxKey.textContent = 'E'; el.ctxText.textContent = T(key.slice(9) || 'hud.photoNoShot'); }
      else if (key.startsWith('photo:')) { el.ctxKey.textContent = 'E'; el.ctxText.textContent = T('hud.photographing', { p: key.slice(6) }); }
      else if (key.startsWith('note:text:')) { el.ctxKey.textContent = ''; el.ctxText.textContent = T(key.slice(10)); }
      else if (key.startsWith('inspecting:')) { el.ctxKey.textContent = 'E'; el.ctxText.textContent = T('hud.inspecting', { p: key.slice(11) }); }
      else if (key === 'search') { el.ctxKey.textContent = 'E'; el.ctxText.textContent = T('hud.search'); }
      else if (key.startsWith('activate:')) { el.ctxKey.textContent = 'E'; el.ctxText.textContent = T((it && it.def.label) || 'hud.activate'); } // (D146: the alarm panel's own words)
      else if (key === 'door') { el.ctxKey.textContent = 'E'; el.ctxText.textContent = T((it && it.def.label) || 'hud.goUp'); }
      else if (key.startsWith('person:')) { el.ctxKey.textContent = 'E'; el.ctxText.textContent = T(key.slice(7)); } // D159
      else if (key.startsWith('searching:')) { el.ctxKey.textContent = 'E'; el.ctxText.textContent = T('hud.searching', { p: key.slice(10) }); }
      else if (key.startsWith('note:')) { el.ctxKey.textContent = ''; el.ctxText.textContent = T(key === 'note:found' ? 'hud.searchFound' : 'hud.searchEmpty'); }
      else if (key) { el.ctxKey.textContent = 'E'; el.ctxText.textContent = m.copying ? T('hud.copying', { p: Math.floor(run.copyProgress * 100) }) : T('hud.copy'); }
    }
    if (key && r3) {
      r3.projectToScreen(x, y, h, PT);
      // D212 (the UX review: on a phone the alert's chip lay over the prompt of a spot just north of the hero): the prompt
      // stays under the top HUD's band (the objective plate, the alert, the boss's bar — measured by the arrows' code)
      this._measureHud(r3);
      const rx = Math.round(PT.x), ry = Math.max(Math.round(PT.y), Math.round((this._band || 0) + (el.ctx.offsetHeight || 40) + 8));
      if (rx !== c.cxx || ry !== c.cxy) { c.cxx = rx; c.cxy = ry; el.ctx.style.transform = `translate(${rx}px, ${ry}px) translate(-50%, -100%)`; }
    }
    // D143 (user): the download's per cent over its computer (dim while the hero is out of the room)
    const dl = running && m.holdLabel ? m.holdLabel() : null, dk = dl ? `${dl.p}|${dl.paused}` : '';
    if (el.dl && dk !== c.dlKey) {
      c.dlKey = dk;
      el.dl.classList.toggle('on', !!dl);
      el.dl.classList.toggle('paused', !!dl && dl.paused);
      if (dl) el.dlText.textContent = T('hud.download', { p: dl.p });
    }
    if (dl && r3 && el.dl) {
      r3.projectToScreen(dl.x, dl.y, 46, PT);
      const rx = Math.round(PT.x), ry = Math.round(PT.y);
      if (rx !== c.dlx || ry !== c.dly) { c.dlx = rx; c.dly = ry; el.dl.style.transform = `translate(${rx}px, ${ry}px) translate(-50%, -100%)`; }
    }
  }

  /** D83: "Q · COVER" over the hero while an object to hide behind is in reach (a button: click takes cover). */
  _coverLabel(run, want) {
    const c = this.cache, el = this.el.coverPrompt, r3 = this.game.renderer3d, p = run.player;
    if (!el) return;
    let on = want && !!r3;
    if (on) {
      r3.projectToScreen(r3._lx(p), r3._ly(p), 66, PT);
      on = !this._underHud(el, PT.x, PT.y, -1);
    }
    if (on !== c.coverOn) { c.coverOn = on; el.classList.toggle('on', on); el.classList.toggle('near', on); }
    if (!on) return;
    const x = Math.round(PT.x), y = Math.round(PT.y);
    if (x !== c.kx || y !== c.ky) { c.kx = x; c.ky = y; el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`; }
  }

  /**
   * D90 (user: every control shown as the lesson needs it): the HUD controls of the lesson glow, with a tag — the PC key
   * (the keyboard) or "TAP" (touch). The touch / PC element of each control (only the visible one shows).
   */
  _tutFocus(ui) {
    const c = this.cache, touch = !!this.game.touchMode, key = ui ? `${touch}|${Object.entries(ui).join(';')}` : '';
    if (key === c.tutFocusKey) return;
    c.tutFocusKey = key;
    // D93: the slot of the gun the lesson wants pulses too (touch: tap that very button)
    this._tutSlot = ui && ui.weapon && touch ? +ui.weapon : 0;
    c.slots = '';
    for (const el of this._tutEls || []) { el.classList.remove('tut-focus'); const tag = el.querySelector(':scope > .tut-tag'); if (tag) tag.remove(); if (el.dataset.tutPos) { el.style.position = ''; delete el.dataset.tutPos; } }
    this._tutEls = [];
    if (!ui) return;
    for (const [ctl, k] of Object.entries(ui)) {
      const sel = TUT_UI[ctl] && TUT_UI[ctl][touch ? 1 : 0];
      const el = sel && document.querySelector(sel);
      if (!el) continue;
      el.classList.add('tut-focus');
      if (getComputedStyle(el).position === 'static') { el.style.position = 'relative'; el.dataset.tutPos = '1'; } // (the tag's anchor)
      const tag = document.createElement('span');
      tag.className = 'tut-tag';
      tag.textContent = touch ? T('tut.tap') : k.startsWith('key.') ? T(k) : k;
      el.append(tag);
      this._tutEls.push(el);
    }
  }

  /**
   * D91 (mobile: readable): the objective never ends in "…" — its font shrinks to fit (down to 12 px), then it may
   * take a second line.
   */
  _fitObjective() {
    const t = this.el.objText;
    this.cache.objW = innerWidth;
    t.style.fontSize = ''; t.classList.remove('wrap');
    let fs = parseFloat(getComputedStyle(t).fontSize);
    while (fs > 12 && t.scrollWidth > t.clientWidth + 1) { fs -= 0.5; t.style.fontSize = `${fs}px`; }
    if (t.scrollWidth > t.clientWidth + 1) t.classList.add('wrap');
  }

  /**
   * D91 (mobile: nothing overlaps): each lit control's tag goes above it — or to its left / right / below, the first
   * side where it stays on the screen and covers no other HUD control (the buttons beside it, the HP plate).
   */
  _placeTags() {
    const W = innerWidth, H = innerHeight, sides = ['', 'at-left', 'at-right', 'at-below'];
    const obst = [];
    for (const o of document.querySelectorAll(TAG_OBSTACLES)) {
      const r = o.getBoundingClientRect();
      if (r.width > 1 && r.height > 1 && o.offsetParent !== null && getComputedStyle(o).visibility !== 'hidden') obst.push({ o, r });
    }
    for (const el of this._tutEls) {
      const tag = el.querySelector(':scope > .tut-tag');
      if (!tag) continue;
      for (const side of sides) {
        tag.classList.remove('at-left', 'at-right', 'at-below');
        if (side) tag.classList.add(side);
        if (el.classList.contains('kiosk-prompt')) break; // over a world prompt: always above it
        const r = tag.getBoundingClientRect();
        const inside = r.left >= 2 && r.top >= 2 && r.right <= W - 2 && r.bottom <= H - 2;
        const hits = obst.some(({ o, r: q }) => o !== el && !o.contains(el) && !el.contains(o)
          && Math.min(r.right, q.right) - Math.max(r.left, q.left) > 1 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 1);
        if (inside && !hits) break;
      }
    }
  }

  /**
   * An arrow pointing at the objective while it is off screen. D91 (mobile: nothing overlaps): it circles the hero (an
   * ellipse round him, clear of the top HUD and the screen edges) instead of sitting on the screen edge — there it went
   * under the objective plate / the corner buttons, or right over the target at the edge.
   */
  _objectiveArrow(run, running) {
    const r3 = this.game.renderer3d;
    const t = running && r3 ? run.objectiveTarget(OBJ) : null;
    const a = this._arrow(run, this.el.arrow, t, 'main', 1);
    // D92 (user): a second, smaller pointer at a supply the level shows (the office's SMG crate) — inside the main one
    const t2 = running && r3 && run.pointerTarget ? run.pointerTarget(OBJ2) : null;
    this._arrow(run, this.el.arrow2, t2, 'alt', a !== null && t2 && Math.abs(Math.atan2(Math.sin(a - this._angOf(run, t2)), Math.cos(a - this._angOf(run, t2)))) < 0.6 ? 0.62 : 1);
  }

  _angOf(run, t) {
    const r3 = this.game.renderer3d, p = run.player;
    r3.projectToScreen(t.x, t.y, 30, PT); r3.projectToScreen(p.x, p.y, 30, HERO_PT);
    return Math.atan2(PT.y - HERO_PT.y, PT.x - HERO_PT.x);
  }

  /** D172 / D212: the top HUD's band and the bottom HUD's boxes on the screen, measured now and then (the arrows and the prompt keep clear of them). */
  _measureHud(r3) {
    const now = performance.now();
    if (now >= (this._bandAt || 0)) { // the top HUD band (objective plate, corner buttons), measured now and then
      this._bandAt = now + 250;
      let b = 0;
      for (const q of document.querySelectorAll('#hudObjective, #screen-game .corner .ring-btn, #stealthHud, #waveBanner.show .stamp, #bossBar.on, #uploadBar.on')) { const r = q.getBoundingClientRect(); if (r.height > 1) b = Math.max(b, r.bottom); }
      // D212 (the UX review: on a PC the arrow hid behind the card of a line on the air — just when he is sent on):
      // the card under the top band is part of it
      if (this.call && this.el.call) { const r = this.el.call.getBoundingClientRect(); if (r.height > 1 && r.top < r3.viewH * 0.5) b = Math.max(b, r.bottom); }
      this._band = b;
      // D172 (the audit: on a small phone the arrow lay on the stick / the weapon block): the bottom HUD's boxes
      this._blocks = [...document.querySelectorAll('#touchStick, #hudWeapon, #hudActions, #screen-game .touch-controls .neon-btn, #subtitle.show')]
        .map((q) => q.getBoundingClientRect()).filter((r) => r.width > 1 && r.height > 1);
    }
  }

  /** One off-screen arrow round the hero towards t (null hides it); k scales its ellipse. → its angle, or null. */
  _arrow(run, el, t, key, k) {
    if (!el) return null;
    const c = this.cache.arrows || (this.cache.arrows = {}), st = c[key] || (c[key] = { on: null, x: -1, y: -1, a: -1 });
    const r3 = this.game.renderer3d;
    let on = false, x = 0, y = 0, ang = 0;
    if (t) {
      r3.projectToScreen(t.x, t.y, 30, PT);
      const W = r3.viewW, H = r3.viewH;
      const inside = !PT.behind && PT.x > 12 && PT.x < W - 12 && PT.y > 12 && PT.y < H - 12; // D91: on the screen at all → no arrow (D173: not behind the camera)
      if (!inside) {
        const p = run.player;
        r3.projectToScreen(p.x, p.y, 30, HERO_PT);
        this._measureHud(r3);
        // D173 (the audit: from the plant's hall it pointed north — the exit far south lay behind the camera and its
        // projection flipped): the way on the map (the camera has no yaw). D203 (user: "the pointer must always point
        // straight at the target" — the rooms' route made it swing away as he came near): straight at it (on another
        // floor / in another building — at the door there: run.objectiveTarget)
        ang = Math.atan2((t.y - p.y) * WAY_TILT, t.x - p.x);
        const s = Math.sin(ang), up = s < 0;
        const rx = Math.min(W * 0.28, 230) * k;
        const ry = Math.max(40, Math.min(H * 0.3, up ? HERO_PT.y - (this._band || 0) - 28 : H - 28 - HERO_PT.y)) * k;
        x = HERO_PT.x + Math.cos(ang) * rx; y = HERO_PT.y + s * ry;
        // (D172: drawn over a HUD block — pulled in towards the hero until clear)
        const hit = (px, py) => (this._blocks || []).some((r) => px > r.left - 24 && px < r.right + 24 && py > r.top - 24 && py < r.bottom + 24);
        for (let f = 0.85; f >= 0.35 && hit(x, y); f -= 0.1) { x = HERO_PT.x + Math.cos(ang) * rx * f; y = HERO_PT.y + s * ry * f; }
        on = true;
      }
    }
    if (on !== st.on) { st.on = on; el.classList.toggle('on', on); }
    if (!on) return null;
    const rx = Math.round(x), ry = Math.round(y), ra = Math.round(ang * 100) / 100;
    if (rx !== st.x || ry !== st.y || ra !== st.a) {
      st.x = rx; st.y = ry; st.a = ra;
      el.style.transform = `translate(${rx}px, ${ry}px) translate(-50%, -50%) rotate(${ra}rad)`;
    }
    return ang;
  }

  update() {
    const run = this.game.run;
    if (!run || !this.game.sm.inMap) return;
    const c = this.cache, el = this.el, p = run.player, w = run.weapon;
    const time = this.game.clock.time;
    const running = this.game.sm.is(STATES.RUNNING);

    // D128 (user: health as in Call of Duty — no HP bar): the blood frame shows the wounds — none above
    // PLAYER.regen.frameFrom of his health, full at frameFull; it fades as the wounds heal (only on a change of 1 %)
    const R = PLAYER.regen, frac = p.alive ? p.hp / p.maxHp : 0;
    const k = Math.min(1, Math.max(0, (R.frameFrom - frac) / (R.frameFrom - R.frameFull)));
    const blood = Math.round(k * k * (3 - 2 * k) * 100);
    if (blood !== c.hp) { c.hp = blood; if (el.blood) { el.blood.style.opacity = String(blood / 100); el.blood.classList.toggle('on', blood > 0); } }
    if (w.weaponId !== c.weaponId) {
      c.weaponId = w.weaponId;
      el.weaponName.textContent = weaponTitle(w.weaponId, T); // (D167: a variant's own name)
      el.gun.src = gunIcon(w.weaponId);
    }
    if (w.ammo !== c.ammo) { c.ammo = w.ammo; el.ammo.textContent = String(w.ammo); }
    // D87: a gun with counted rounds shows the reserve after the slash (else the magazine size, as before)
    // D189 (user: the chase — "infinite rounds, the infinity sign"): rounds not counted — ∞
    const mag = Number.isFinite(w.reserve) ? w.reserve : '∞';
    if (mag !== c.mag) { c.mag = mag; el.mag.textContent = String(mag); el.mag.classList.toggle('inf', mag === '∞'); }
    // D167 (user): two slots — 1 the pistol, 2 the other gun (an empty one shown dim)
    const slotIds = [run.slotWeapon(0) || 'pistol', run.slotWeapon(1) || 'smg'];
    const slotN = (id) => slotOf(id) + 1; // (its key: 1 / 2)
    const slots = slotIds.map((id) => (run.inventory.includes(id) ? (id === w.weaponId ? `[${slotN(id)}]` : String(slotN(id))) : '')).join(' ') + `|${this._tutSlot || 0}`;
    if (slots !== c.slots) {
      c.slots = slots;
      el.slots.replaceChildren(...slotIds.map((id, i) => {
        const s = document.createElement('i');
        s.textContent = String(slotN(id));
        s.dataset.weapon = id; // D91: a tap on a slot takes that weapon (UIManager)
        s.className = `slot${run.inventory.includes(id) ? '' : ' none'}${id === w.weaponId ? ' on' : ''}${this._tutSlot === i + 1 && id !== w.weaponId ? ' tut-slot' : ''}`; // D93
        return s;
      }));
      el.weapon.classList.toggle('multi', run.inventory.length > 1);
    }
    // (D128: the low-health edge pulse is the blood frame now)
    const hitFlash = p.alive && time - p.lastHitAt < 0.5;
    if (hitFlash && p.lastHitAt !== c.lastHitAt) { el.screen.classList.remove('keeper-hit'); void el.screen.offsetWidth; el.screen.classList.add('keeper-hit'); c.hitFlash = true; }
    else if (hitFlash !== c.hitFlash) { c.hitFlash = hitFlash; el.screen.classList.toggle('keeper-hit', hitFlash); }
    c.lastHitAt = p.lastHitAt;
    const lowAmmo = !w.reloading && w.ammo <= Math.max(1, Math.ceil(w.stats.magazineSize * 0.25));
    if (lowAmmo !== c.lowAmmo) { c.lowAmmo = lowAmmo; el.weapon.classList.toggle('low-ammo', lowAmmo); }
    if (w.reloading !== c.reloading) { c.reloading = w.reloading; el.weapon.classList.toggle('reloading', w.reloading); }
    if (w.reloading) {
      const pct = Math.round(w.reloadProgress(time) * 100);
      if (pct !== c.reloadPct) { c.reloadPct = pct; el.reloadFill.style.width = `${pct}%`; }
    }

    // D85 survival: the header is the threat level + the clock and kills (written once per second)
    if (run.modeId === 'survival') {
      const tt = Math.floor(run.stats.time);
      const key = `${run.mode.threat}|${tt}|${run.stats.kills}`;
      if (key !== c.survKey) {
        c.survKey = key; c.objKey = ''; c.objIdx = -1;
        el.objKicker.textContent = T('hud.survive', { n: run.mode.threat });
        el.objText.textContent = T('hud.survTime', { t: `${Math.floor(tt / 60)}:${String(tt % 60).padStart(2, '0')}`, k: run.stats.kills });
      }
    }
    // D85 stealth: the alert scale, the visibility eye, the context label (takedown / copy), the crouch button
    if ((run.modeId === 'stealth' || run.modeId === 'tutorial' || run.modeId === 'mission') && run.mode) this._stealthHud(run, running); // D118: the mission's takedown label
    // objective + level name
    const o = run.objective;
    const objKey = o ? o.textKey : '';
    if (run.modeId === 'tutorial') {
      // D88: the lesson — "TRAINING 3/17", its text with the progress, the PC keys as chips
      const m = run.mode, key = `${m.index}|${o ? o.n : ''}|${!!this.game.touchMode}`;
      if (key !== c.tutKey) {
        const fresh = !c.tutKey.startsWith(`${m.index}|`);
        c.tutKey = key;
        el.objKicker.textContent = T('hud.tutorial', { n: Math.min(m.index + 1, m.steps.length), total: m.steps.length });
        const tk = o && this.game.touchMode && o.touchKey ? o.touchKey : o && o.textKey; // D93: the phone's own text
        el.objText.replaceChildren(document.createTextNode(o ? T(tk, { n: o.n, of: o.of }) : ''));
        if (o && !this.game.touchMode) for (const k of o.keys) { const b = document.createElement('kbd'); b.className = 'obj-key'; b.textContent = k.startsWith('key.') ? T(k) : k; el.objText.append(' ', b); }
        this._fitObjective();
        if (fresh) { el.objective.classList.remove('pop'); void el.objective.offsetWidth; el.objective.classList.add('pop'); invalidateHudBlockers(); }
      }
      this._tutFocus(m.uiFocus);
      const now = performance.now();
      if (this._tutEls.length && now >= (this._tagAt || 0)) { this._tagAt = now + 300; this._placeTags(); } // D91
    } else if (run.modeId !== 'survival') {
      // D141: a hold shows its per cent in the text ("… (45%)") — rewritten only when it changes
      const pr = run.mode && run.mode.objectiveProgress ? run.mode.objectiveProgress() : null;
      const urgent = !!(run.mode && run.mode.objectiveUrgent && run.mode.objectiveUrgent()); // D165: the time running out
      if (urgent !== c.objUrgent) { c.objUrgent = urgent; el.objective.classList.toggle('urgent', urgent); }
      const tk = (run.mode && run.mode.objectiveTextKey && run.mode.objectiveTextKey()) || objKey; // D143: "start the download" first
      const cnt = run.mode && run.mode.objectiveCount ? run.mode.objectiveCount() : ''; // D212: `{n}` — its count, `{t}` — its clock as m:ss
      const fullKey = `${tk}|${pr}|${cnt}`;
      if (fullKey !== c.objKey || run.objectiveIndex !== c.objIdx) {
        const fresh = run.objectiveIndex !== c.objIdx || !c.objKey.startsWith(`${tk}|`);
        c.objKey = fullKey; c.objIdx = run.objectiveIndex;
        el.objKicker.textContent = T('hud.objective', { n: Math.min(run.objectiveIndex + 1, run.level.objectives.length), total: run.level.objectives.length });
        el.objText.textContent = o ? T(tk, { p: pr ?? 0, n: cnt, t: typeof pr === 'number' ? `${Math.floor(pr / 60)}:${String(pr % 60).padStart(2, '0')}` : '' }) : '';
        // D189: an objective's own keys as chips (the chase: the driving keys) — the PC only
        if (o && o.keys && !this.game.touchMode) for (const k of o.keys) { const b = document.createElement('kbd'); b.className = 'obj-key'; b.textContent = k.startsWith('key.') ? T(k) : k; el.objText.append(' ', b); }
        this._fitObjective();
        if (fresh) { el.objective.classList.remove('pop'); void el.objective.offsetWidth; el.objective.classList.add('pop'); invalidateHudBlockers(); }
      }
    }
    if (innerWidth !== c.objW) this._fitObjective(); // D91: a resize / turn refits the objective
    const levelKey = run.level.nameKey;
    if (levelKey !== c.levelKey) { c.levelKey = levelKey; el.levelName.textContent = T(levelKey); }
    const items = `${run.has.keycard ? 'k' : ''}${run.has.drive ? 'd' : ''}`;
    if (items !== c.items) {
      c.items = items;
      el.items.replaceChildren(...[...items].map((k) => { const i = document.createElement('i'); i.className = k === 'k' ? 'item-keycard' : 'item-drive'; return i; }));
    }

    // grenade buttons: count, armed glow, dim when empty
    const gs = run.grenades, armed = run.grenadeArmed;
    const gKey = `${gs.stock.frag},${armed}`;
    if (gKey !== c.gKey) {
      c.gKey = gKey;
      for (const [btn, cnt] of el.gBtns) {
        cnt.textContent = String(gs.stock.frag | 0);
        btn.classList.toggle('empty', gs.total() === 0);
        btn.classList.toggle('armed', !!armed);
      }
    }
    // dash cooldown ring
    // D195: in the car the ring is the nitro's tank (shown while it is not full; the button dims only when it cannot be lit)
    const cdLeft = p.dodgeReadyAt - time, nitro = run.chase ? Math.round(run.chase.nitroLevel * 100) : -1;
    const cooling = nitro >= 0 ? p.alive && nitro < 100 : p.alive && cdLeft > 0 && p.dodgeCooldown > 0;
    const dashPct = nitro >= 0 ? nitro : cooling ? Math.round((1 - cdLeft / p.dodgeCooldown) * 100) : 100;
    const nitroOut = nitro >= 0 && !run.chase.nitroReady;
    if (nitroOut !== c.nitroOut) { c.nitroOut = nitroOut; el.screen.classList.toggle('nitro-out', nitroOut); }
    if (dashPct !== c.dashPct) { c.dashPct = dashPct; el.screen.style.setProperty('--dash', String(dashPct)); }
    if (cooling !== c.dashCooling) {
      if (c.dashCooling && !cooling) { el.screen.classList.remove('dash-ready-pop'); void el.screen.offsetWidth; el.screen.classList.add('dash-ready-pop'); }
      c.dashCooling = cooling;
      el.screen.classList.toggle('dash-cooling', cooling);
    }
    // touch interact button: while a crate / the terminal is in reach (D85: or an enemy to take down)
    const canInteract = running && (run.canInteract || !!(run.mode && run.mode.takedownTarget));
    if (canInteract !== c.interact) { c.interact = canInteract; if (el.interactBtn) el.interactBtn.classList.toggle('on', canInteract); }

    // D83 cover: touch — the button (shown next to cover, lit in cover); PC — "Q · COVER" over the hero
    const offer = running ? run.coverOffer : null;
    const btnKey = offer || '';
    if (btnKey !== c.coverBtn && el.coverBtn) { c.coverBtn = btnKey; el.coverBtn.classList.toggle('on', !!offer); el.coverBtn.classList.toggle('active', offer === 'leave'); }
    this._coverLabel(run, offer === 'take' && !this.game.touchMode && !run.interactTarget);
    // D150: through a stairs door — the screen's black follows the run's fade (smooth out and in)
    const fd = running || run.transit ? Math.round((run.transitFade || 0) * 100) : 0;
    if (fd !== c.fade && el.stairFade) { c.fade = fd; el.stairFade.style.opacity = String(fd / 100); }
    // D149: sneaking — the touch button lit, the "C · SNEAKING" tag on the HUD plate
    // D189: in the car — no sneaking: its button / its tag are not shown
    const inCar = !!run.chase;
    if (inCar !== c.inCar) { c.inCar = inCar; el.screen.classList.toggle('in-car', inCar); }
    // D190: the car's gear (R / 1…5) and speed (by 5 km/h — written only when they change)
    if (inCar && el.gear) {
      const ch = run.chase, gear = ch.gear < 0 ? 'R' : String(ch.gear), kmh = Math.round((Math.abs(ch.speed) * TASKS.chase.drive.speedo) / 5) * 5;
      if (gear !== c.gear) { c.gear = gear; el.gear.textContent = gear; }
      if (kmh !== c.kmh) { c.kmh = kmh; el.kmh.textContent = String(kmh); }
    }
    // D197: in the guard's uniform — "IN UNIFORM", or why he looks suspicious now (red)
    const md = run.mode, dz = running && md && md.disguised ? md.suspect || 'hud.disguise' : '';
    if (dz !== c.disguise && el.disguise) {
      c.disguise = dz;
      el.disguise.classList.toggle('on', !!dz);
      el.disguise.classList.toggle('susp', !!dz && dz !== 'hud.disguise');
      if (dz) el.disguise.firstChild.textContent = T(dz);
    }
    const sneak = running && run.modeId === 'mission' && !!run.player.sneak;
    if (sneak !== c.sneak) { c.sneak = sneak; if (el.sneakBtn) el.sneakBtn.classList.toggle('active', sneak); if (el.sneak) el.sneak.classList.toggle('on', sneak); }

    this._crateLabel(run, running);
    this._objectiveArrow(run, running && !run.over);
    this._bossHud(run);
    if (!this.sub && this.radioQ.length && running && !this.game.dialogueOpen) this._showRadio(this.radioQ.shift()); // D210 (D215: a subtitle)
    if (this.sub && time >= this.subUntil) this._hideSub();
    if (this.call && !this.callPlaced) this._placeCall();
    if (this.call && time >= this.callUntil) this._hideCall();
  }
}
