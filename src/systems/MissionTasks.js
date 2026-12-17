// D141 (user: the office becomes story level 1 — STORY_DESIGN_D133.md §3): the sub-tasks of a story level, read from
// its objectives:
//   type 'search' — the item (key card…) lies in one of the level's search spots (pickups of kind 'search' with the
//                   objective's `task` id); which one is picked by the run's seed (rule 19), kept on a restart. Hold E
//                   (the touch button) at a spot with a white dot, in its room (D143: not through a wall); moving or a
//                   hit breaks it off. No hints. D143 (user): `room` — while the hero is outside it the marker points at
//                   `target`; inside — no marker, the handler's `dialogue` once ("in the desk or the cabinets"); the
//                   item found — the other spots go dark (nothing left to search).
//   type 'hold'   — D143 (user): first the computer is started (`activate` — a pickup of kind 'activate', E), then the
//                   progress runs while the hero is inside `zone` (kept while outside); the marker is gone, the per cent
//                   over the desk; its `dialogue` once; enemies `trickle` in (1–2 at a time) until it is full; then the
//                   objective's `gives` fact (the drive → the exit opens, the reinforcements).
// D148 (Marseille, levels 2–3 — STORY_DESIGN_D133.md §4):
//   type 'inspect' — [СЦЕНА] the scene: every spot of the task (pickups of kind 'inspect') is looked at (hold E, like a
//                    search — always "found"), each with its own `dialogue`; all of them → `done`. The marker leads to
//                    the nearest one left.
//   type 'call'    — [ЗВОНОК] its `dialogue` plays at once (the game waits while it is on) and it is done.
//   type 'clear'   — [ЗАЧИСТКА] / the sniper: done once no enemy tagged `tag` stands (those spawned later too);
//                    the marker on the nearest one left, the count in the text.
//   type 'capture' — [ЗАХВАТ ЖИВЫМ] D159 (user: not knocked out from behind — an interaction): the enemy tagged `tag`
//                    reached from any side (running too) and E — "TIE UP": he goes down on his knees, his hands tied
//                    behind him, and stays so. type 'interrogate' — E at the tied man ("INTERROGATE"): its `dialogue`.
//                    (Before D159: taken from behind — the takedown — he went down on his knees,
//                    alive); killed → failure 'targetKilled'; alarmed he runs for `flee` — reached → 'escaped'.
//   type 'defend'  — [ПРИКРЫТИЕ СВЕРХУ] the progress runs `duration` s whatever the hero does (the crew works); enemies
//                    come in `waves` from `spawnPoints` heading for `guard` (a rect); one who stays in it `reachFor` s
//                    → failure 'crew'. Then `gives`.
//   level.searchlights — systems/Searchlights.js (the helicopter on the roofs, the towers of the terminal).
// D165 (Eastern Europe, levels 4–5 — LEVELS_EE_D163.md):
//   `noAlarm` (any objective) — [СТЕЛС!] mandatory stealth: the level's alarm raised while it is on → failure
//                    'alarmRaised' (the retry: from its start — its restart point).
//   `timer` (any objective) — s to complete it from its start; run out → its `blast` points go off (the FX), failure
//                    `timerFail` ('timeout'); the count is its progress. `alarm: true` — the level's alarm rings at its start.
//   type 'photo'   — [НАБЛЮДЕНИЕ] hold E in its `zone` (rect) `hold` s while every one of its `targets` is on the
//                    screen (a point [x, y], { tag } — an enemy, { actor } — a level actor's id) and nobody's meter is
//                    above TASKS.photo.maxSuspicion (nobody fights); broken — it starts over. Then `gives` / `done`.
//   type 'plant'   — [САБОТАЖ] every spot of the task (pickups of kind 'plant', dormant until it) held E (TASKS.plant):
//                    a charge left blinking on it; all of them → `done`.
//   level.snow     — deep snow: prints, slower walkers, guards checking a trail (systems/SnowTracks.js).
//   type 'breach'  — [ШТУРМ КОМНАТЫ] its charge (a 'plant' pickup of the task) set on the `door` (E, TASKS.breach.hold),
//                    the fuse, the blast (the door blown open for good, its lock's fact given, hurt round it), then the
//                    slow motion (TASKS.breach: the game ×scale for `real` s of the screen). Then `done`.
//   `protect` (an enemy's spawn) — a man to be kept alive: the hero's rounds / grenades pass him, a takedown never
//                    takes him; dead all the same → failure 'protectedKilled'.
//   type 'blackout' — [СЦЕНА] the lights go out `duration` s (the game goes on); then the men tagged `kill` lie dead
//                    (the scene's murder — no one's kill) and `done`.
//   type 'search' with `items` > 1 — that many items hidden in its spots (different ones); all found → `gives`.
//   level.blizzard — { sight, noise }: in the open air the guards see ×sight as far and hear ×noise (HumanAISystem).
// D176 (Istanbul, level 6 — STORY_DESIGN_D133.md §6):
//   type 'tail'    — [СЛЕЖКА] the man tagged `tag` walks his way (his spawn's `tail.route`; HumanAISystem) from the
//                    objective's start. The hero keeps him in sight: further than TASKS.tail.far or a wall between longer
//                    than `lose` s → failure 'tailLost' (the count shown, red); his own eyes (his cone, no wall and no
//                    passer-by between) fill his meter (fast nearer than `near`, faster at a run; right behind him he
//                    feels it too) — full, or a shot / the alarm heard → failure 'tailSpotted'. His way's end → `done`
//                    (he is gone down the stairs: `goneTo` — where he waits out of everyone's sight).
//   level.water    — ankle-deep water: slower walkers, the hero's steps heard (systems/Wading.js).
//   `comms: 'off'` (any objective) — from its start the handler is off the line (run.has.commsOff: the HUD's mark).
// D185 (Istanbul, level 7 — the station):
//   level.noKill   — [СТЕЛС! без убийств] a failure's reason: an enemy killed by anything but a takedown (a knock-out).
//   `spotFail` (any objective) — [СТЕЛС! на тревоге] an armed enemy fighting the hero (he was seen) → that failure (the
//                    cameras too: systems/Searchlights.js). `alert` { range, fov } — at its start every guard's eyes
//                    widen (× those) — they search for him (with `alarm: true`: the siren at its start).
// D177 (Istanbul, level 8 — the chase: systems/Chase.js):
//   type 'drive'   — [ПОГОНЯ] the car on its road from `from` (the phase's start: a restart puts it there) until `until`
//                    (its distance along the road) → `done`; its `calls` — [s, dialogue] said as the car passes s. A
//                    `timer` as any (the ferry: `timerFail` its own reason).
// D197 (the Alps, level 9 — the villa's reception):
//   `disguise` (any objective) — [МАСКИРОВКА] the hero in a guard's uniform (run.has.uniform): the guards let him be
//                    (their meter does not fill: HumanAISystem's `disguise` hook) unless he is suspicious — running,
//                    sneaking, a takedown, planting / stealing, a shot of his, in a room the uniform does not cover
//                    (level.restricted); the officers (type `checksPass`) know the faces: up close (TASKS.disguise.check)
//                    their meter fills anyway (× officer). Full — he fights: the objective's `spotFail`.
//   type 'pickpocket' — [КАРМАННАЯ КРАЖА] the man tagged `tag` reached from behind (TASKS.pickpocket: within `reach`,
//                    outside his front `behind`): E held `hold` s while he stays so (he walks on — the hero follows);
//                    then `gives` / `done`.
//   type 'reach' with `zone` — done in that rect too (the gallery's strip of a hall).
// Restart points (D141/D143, user: at the key moments, with exactly what was carried then): every objective's start
// and the computer started — a death restarts from the last one: the guns, rounds and grenades of that moment, the
// facts, who is down, what is open. Pure simulation, game clock only; balance numbers in data/tasks.js / the level.
import { TASKS } from '../data/tasks.js';
import { INTERACT, PLAYER } from '../data/player.js';
import { SeededRandom } from '../core/SeededRandom.js';
import { Searchlights } from './Searchlights.js';
import { SnowTracks } from './SnowTracks.js';
import { Wading } from './Wading.js';
import { LabSecurity } from './LabSecurity.js';
import { Fires } from './Fires.js';
import { Chase } from './Chase.js';
import { Boss } from './Boss.js';
import { Hazards } from './Hazards.js';
import { openAirMap, openAirDistance } from '../core/openAir.js';
import { BLOCK } from './Collision.js';

const inRect = (r, x, y) => x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3];

/** D173: the photo's spot the point stands in (its `spots` rects, else its `zone`) → the spot / the rect, or null. */
export function photoSpotAt(o, x, y) {
  if (o.spots) return o.spots.find((sp) => inRect(sp.rect, x, y)) || null;
  return o.zone && inRect(o.zone, x, y) ? o.zone : null;
}

export class MissionTasks {
  /** @param {import('../core/MissionRun.js').MissionRun} run */
  constructor(run) {
    this.run = run;
    this.rng = new SeededRandom((run.runSeed ^ 0x5ea4c4e1) >>> 0); // its own stream: the other rolls stay as they were
    run.enemies.forEach((e, i) => { e.spawnIdx = i; });
    this.killed = new Set(); // spawn indices of the level's enemies down (bodies fade — the record stays)
    this._unsub = run.events.on('kill', (e) => { if (e && e.spawnIdx !== undefined) this.killed.add(e.spawnIdx); });
    // where each search task's item lies: its spots (the level's 'search' pickups of that task), one picked
    this.hidden = {};
    for (const o of run.level.objectives) {
      if (o.type !== 'search') continue;
      const spots = run.level.pickups.filter((p) => p.kind === 'search' && p.task === o.id);
      if (!spots.length) continue;
      const n = Math.min(o.items || 1, spots.length); // (D165: several items — different spots)
      if (n <= 1) { this.hidden[o.id] = spots[Math.floor(this.rng.next() * spots.length) % spots.length].id; continue; }
      const pool = spots.map((q) => q.id), pick = [];
      while (pick.length < n) pick.push(pool.splice(Math.floor(this.rng.next() * pool.length) % pool.length, 1)[0]);
      this.hidden[o.id] = pick;
    }
    this.searching = null;      // { pk, t0, progress }
    this.searchNote = null;     // { x, y, found, until } the last search's result over its spot
    this.saidRoom = false;      // the search room's dialogue played
    this.activated = false;     // the hold's computer started
    this.holdProgress = 0;      // s done of the current hold
    this.nextTrickleAt = Infinity;
    this.trickleCalled = false; // D193: the hold's call before its first men was made
    this.lastIndex = -1;
    this.snapshot = null;
    // D146 (STORY_DESIGN_D133.md §3.2 — stealth by choice): level.alarm — a guard who has seen the hero calls it in after
    // `radio` s (downed before that: no alarm); the alarm brings enemies in, 1–2 at a time, until it is cut at one of
    // its panels (E). Only during the objectives it lists (the download / the escape have their own enemies).
    this.alarm = null;           // null — quiet, 'on', 'off' (cut: for good)
    this.nextAlarmAt = Infinity;
    this.alarmSpawned = [];
    // D148: the facts the level's objectives complete / give (the run itself knows keycard / drive / copy)
    for (const o of run.level.objectives) for (const k of [o.done, o.gives]) if (k && !(k in run.has)) run.has[k] = false;
    for (const pk of run.level.pickups) if (pk.kind === 'plant' && pk.gives && !(pk.gives in run.has)) run.has[pk.gives] = false; // D213: a charge's own fact (a mast down)
    this.inspected = new Set();  // the scene's spots looked at (pickup ids)
    this.pending = [];           // D150: an objective's enemies still to come (through a door, one after another)
    this.defendTime = 0;         // s done of a 'defend'
    this.nextWaveAt = Infinity;
    this.waveIdx = 0;
    this.atGuard = new Map();    // enemy → s he has stood at the guarded spot
    this.lights = run.level.searchlights ? new Searchlights(run, this) : null;
    // D165: deep snow (its prints, the walkers slowed); a photo held; the charges planted; an objective's time limit
    this.snow = run.level.snow ? new SnowTracks(run) : null;
    if (this.snow) { const g = (x, y) => this.snow.speedAt(x, y); run.ai.groundMult = g; run.controller.groundMult = g; }
    // D176: the cistern's water (slower, every step heard); the tail's count lost from view
    this.water = run.level.water ? new Wading(run) : null;
    if (this.water) { const g = (x, y) => this.water.speedAt(x, y); run.ai.groundMult = g; run.controller.groundMult = g; }
    this.tailLost = 0;
    // D198: the lab's security (its beams, its plates) and the villa's fire (its flames burn, its smoke hides)
    this.security = run.level.security ? new LabSecurity(run) : null;
    this.blaze = run.level.fire ? new Fires(run) : null;
    // D197: the disguise (the guards' meter while he is in the uniform); the pickpocket's hold
    this.disguised = false;
    this.suspect = null;         // why he looks suspicious now (a HUD text key) or null
    this.steal = null;           // { pk, e, t0, progress }
    run.ai.disguise = (e, p) => this._disguiseK(e, p);
    // D177: the chase (Lyra's car on its road); the words said along it (its objectives' `calls`)
    this.chase = run.level.chase ? new Chase(run) : null;
    this.said = new Set();
    this.photo = null;           // { pk, t0, progress, blocked }
    this.planted = new Set();    // the charges' spots planted (pickup ids)
    this.timerEnd = Infinity;
    this.fuseAt = Infinity;       // a breach's blast
    this.slowFrom = -Infinity;    // the slow motion's start (game time)
    this.blackoutAt = -Infinity;  // the blackout's start; its end — the scene
    this.blackoutDone = true;
    // D165: the blizzard over the open air (the guards' sight / hearing there)
    if (run.level.blizzard) {
      const air = openAirMap(run.level, true), B = run.level.blizzard;
      run.ai.weather = { sight: B.sight ?? 0.8, noise: B.noise ?? 0.5, open: (x, y) => openAirDistance(air, x, y) === 0 };
    }
    // D210 (the platform, the lighthouse — STORY_DESIGN_D133.md levels 11–13): the storm's lightning (level.storm:
    // { every: [a, b], flash, sight, noise } — a flash shows everything: the guards see × sight for `flash` s; the rain
    // covers noise ×); the dark once the generator is cut (level.dark: { when: <fact>, level, sight, torches });
    // the sea's wave and the steam (systems/Hazards.js); the upload (level.upload); the bosses (systems/Boss.js); the
    // words said on the air without a pause (an objective's `say`: [[s after its start, speaker, locale key]…])
    const SL = run.level.storm, DK = run.level.dark;
    this.storm = SL ? { nextAt: SL.first ?? 5, until: -Infinity, at: -Infinity } : null;
    this.dark = false;
    if (DK && !(DK.when in run.has)) run.has[DK.when] = false;
    if (SL || DK) {
      const T = this;
      run.ai.weather = {
        open: () => true, noise: (SL && SL.noise) || 1,
        get sight() { return (T.flashing(run.lastTime) ? (SL && SL.sight) || 1 : 1) * (T.dark ? DK.sight ?? 1 : 1); },
      };
    }
    this.hazards = run.level.hazards ? new Hazards(run) : null;
    this.upload = run.level.upload ? { t: 0, boost: 1 } : null;
    this.boss = run.level.objectives.some((o) => o.type === 'boss') ? new Boss(run, this) : null;
    this.says = [];
    this._unsubs = [
      run.events.on('escaped', (e) => { if (e && e.capture && !run.over) run._setDefeat('escaped'); }),
      run.events.on('kill', (e) => { if (e && e.capture && !e.captured && !run.over) run._setDefeat('targetKilled'); }),
      run.events.on('kill', (e) => { if (e && e.protect && !run.over) run._setDefeat(typeof e.protect === 'string' ? e.protect : 'protectedKilled'); }), // D165 (D198: its own reason)
      run.events.on('kill', (e) => { if (e && e.civilian && run.level.noCivilianKills && !run.over) run._setDefeat('civilianKilled'); }), // QA D176
      run.events.on('kill', (e) => { if (e && run.level.noKill && e.killedBy !== 'takedown' && !e.harmless && !run.over) run._setDefeat(run.level.noKill); }), // D185
    ];
  }

  get alarmOn() { return this.alarm === 'on'; }

  /** The alarm's rules apply now (the level has one, the objective is one it covers). */
  _alarmWatch() {
    const A = this.run.level.alarm, o = this.objective;
    return !!A && !!o && (A.during.includes(o.id) || !!o.noAlarm); // (D165: a mandatory-stealth one is watched too)
  }

  _alarmUpdate(time) {
    const run = this.run, A = run.level.alarm;
    if (!A) return;
    if (this.alarm === null && this._alarmWatch()) {
      // his call starts the moment he first sees the hero (combat); it goes through if he still stands when it ends —
      // whether or not he still sees him (lost sight, he searches — the call is already on the air)
      for (const e of run.enemies) {
        if (!e.alive) continue;
        if (!(e.alarmAt > 0)) { if (e.ai.mode === 'combat' || e.ai.aware) e.alarmAt = time + A.radio; continue; } // (aware: saw him / heard the shots)
        if (time >= e.alarmAt) { this._raiseAlarm(time); break; }
      }
    }
    if (this.alarm !== 'on' || !this._alarmWatch() || time < this.nextAlarmAt) return;
    this.nextAlarmAt = time + A.every[0] + this.rng.next() * (A.every[1] - A.every[0]);
    this.alarmSpawned = this.alarmSpawned.filter((e) => e.alive);
    if (this.alarmSpawned.length >= A.maxAlive) return;
    // the nearest entry point that is not close to the hero (they come in, not appear beside him — nor a minute away);
    // none far enough: the farthest
    const p = run.player, minD = A.minDist || 700;
    let pt = null, near = Infinity, far = null, farD = -1;
    for (const q of Object.values(A.from)) {
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d >= minD && d < near) { near = d; pt = q; }
      if (d > farD) { farD = d; far = q; }
    }
    if (!pt) pt = far;
    const n = Math.min(A.maxAlive - this.alarmSpawned.length, A.group[0] + Math.floor(this.rng.next() * (A.group[1] - A.group[0] + 1)));
    for (let i = 0; i < n; i++) {
      const type = A.types[Math.floor(this.rng.next() * A.types.length) % A.types.length];
      const e = run._spawnEnemy({ type, x: pt.x + (i ? 24 : 0), y: pt.y, angle: Math.atan2(p.y - pt.y, p.x - pt.x) }, true);
      if (e) this.alarmSpawned.push(e);
    }
    run.events.emit('alarmWave', n);
  }

  _raiseAlarm(time) {
    const run = this.run, A = run.level.alarm;
    if (!A || this.alarm !== null) return;
    this.alarm = 'on';
    run.stats.alarm = true;
    this.nextAlarmAt = time + A.first;
    this.alarmAt = time; // D199: its red light pulses from here (Renderer3D._alarmTint)
    run.events.emit('alarm');
    // D165: [СТЕЛС!] raised during a mandatory-stealth objective — it failed (the retry: from its start)
    if (this.objective && this.objective.noAlarm) { run._setDefeat(this.objective.alarmFail || 'alarmRaised'); return; } // (D176: the objective's own reason)
    if (A.dialogue) run.events.emit('dialogue', A.dialogue);
    // D148: a man to be taken alive runs for his way out
    for (const e of run.enemies) if (e.alive && e.capture && !e.captured) run.ai.flee(e, time);
  }

  _cutAlarm(pk) {
    const run = this.run, A = run.level.alarm;
    this.alarm = 'off';
    for (const q of run.pickups) if (q.def.task === 'alarm') q.taken = true;
    run.events.emit('alarmOff');
    if (A.offDialogue) run.events.emit('dialogue', A.offDialogue);
    this._save(); // a key moment: the alarm is down
  }

  /**
   * D161 (user, the audit: the radio call was invisible in a story level): this enemy's call to the alarm in progress,
   * 0…1 (the red bar over him, the HUD's scale), or −1 — no call on (none, the alarm already up or cut, not watched now).
   */
  radioCall(e, time) {
    const A = this.run.level.alarm;
    if (!A || this.alarm !== null || !e.alive || !(e.alarmAt > 0) || !this._alarmWatch()) return -1;
    return Math.min(1, Math.max(0, 1 - (e.alarmAt - time) / A.radio));
  }

  /** The alarm panels to point at while it rings (the run's pointers: a frame + the second arrow). */
  alarmPanels() {
    if (this.alarm !== 'on') return null;
    return this.run.pickups.filter((q) => q.def.task === 'alarm' && !q.taken);
  }

  dispose() {
    if (this._unsub) { this._unsub(); this._unsub = null; }
    for (const u of this._unsubs || []) u();
    this._unsubs = [];
    if (this.security && this.security._unsub) { this.security._unsub(); this.security._unsub = null; } // D198
  }

  get objective() { return this.run.level.objectives[this.run.objectiveIndex] || null; }

  /** D148: the living enemies of a tag (a 'clear' / 'capture' objective's). */
  _tagged(tag) { return this.run.enemies.filter((e) => e.alive && e.tag === tag); }
  /** D148: the scene's spots of an 'inspect' objective. */
  _spots(o) { return this.run.pickups.filter((pk) => pk.def.kind === 'inspect' && pk.def.task === o.id); }
  /** D165: the charges' spots of a 'plant' objective. */
  _plants(o) { return this.run.pickups.filter((pk) => pk.def.kind === 'plant' && pk.def.task === o.id); }

  /**
   * D212 (the UX review: the clock was a bare number in the sentence, the charges left unseen; three tasks with the same
   * words): what the HUD's `{n}` shows — a timed task's own count beside its clock (the charges done / all), a task's
   * `step` ("1/3") — or ''.
   */
  objectiveCount() {
    const o = this.objective;
    if (!o) return '';
    if (o.type === 'plant') { const s = this._plants(o); return `${s.filter((pk) => this._plantCounts(pk)).length}/${s.length}`; }
    return o.step || '';
  }

  /** The HUD's progress of the current objective (a hold: its per cent, once started; D148: left / seen / %), or null. */
  objectiveProgress() {
    const o = this.objective;
    if (!o) return null;
    if (o.timer > 0 && Number.isFinite(this.timerEnd)) return Math.max(0, Math.ceil(this.timerEnd - this.run.lastTime)); // D165: the s left
    if (o.type === 'plant') { const s = this._plants(o); return `${s.filter((pk) => this._plantCounts(pk)).length}/${s.length}`; } // D165
    if (o.type === 'search' && Array.isArray(this.hidden[o.id])) return `${this._foundOf(o.id)}/${this.hidden[o.id].length}`; // D165
    if (o.type === 'clear') return this._tagged(o.tag).length + this.pending.filter((q) => q.s.tag === o.tag).length;
    if (o.type === 'inspect') { const s = this._spots(o); return `${s.filter((pk) => pk.taken).length}/${s.length}`; }
    if (o.type === 'defend') return Math.min(100, Math.floor((this.defendTime / o.duration) * 100));
    if (o.type === 'capture') { const t = this._captureTarget(o); return t && t.ai.mode === 'cast' ? Math.max(0, Math.ceil(t.ai.castUntil - this.run.lastTime)) : null; } // D150
    if (o.type === 'drive' && this.chase) return Math.max(0, Math.round((Math.min(this.chase.length, o.until ?? this.chase.length) - this.chase.s) / 150) * 5); // D177: the m left of the phase (D189: by 5 — the HUD's line is not rewritten every step)
    if (o.type === 'tail') { // D176: his distance (m); lost from view — the s left (red)
      const c = this._tailOf(o), p = this.run.player;
      if (!c) return null;
      if (this.tailLost > 0.25) return Math.max(0, Math.ceil((o.lose || TASKS.tail.lose) - this.tailLost));
      return Math.round(Math.hypot(c.x - p.x, c.y - p.y) / 30); // (m — the text has its unit)
    }
    if (o.type !== 'hold' || !this.activated) return null;
    return Math.min(100, Math.floor((this.holdProgress / o.duration) * 100));
  }

  /** D165: how many of a search's items are found (their spots searched). */
  _foundOf(task) {
    const h = this.hidden[task];
    return Array.isArray(h) ? h.filter((id) => { const pk = this.run.pickups.find((q) => q.def.id === id); return pk && pk.taken; }).length : 0;
  }

  /** D210: a lightning flash is on (everything shown). */
  flashing(time) { return !!this.storm && time < this.storm.until; }

  /** D210: the flash's brightness for the picture (0…1: two strokes, the second weaker). */
  flash() {
    const S = this.storm, D = this.run.level.storm;
    if (!S || !D) return 0;
    const k = (this.run.lastTime - S.at) / D.flash;
    if (k < 0 || k >= 1) return 0;
    return k < 0.25 ? 1 - k * 2 : k < 0.4 ? 0.15 : k < 0.6 ? 0.8 - (k - 0.4) * 2 : Math.max(0, 0.4 * (1 - k) / 0.4);
  }

  /** D210: how dark the level is now (the generator cut) — the picture's own darkness, 0…1. */
  darkness() { const D = this.run.level.dark; return this.dark && D ? D.level ?? 0.7 : 0; }

  /** D210: a line on the air (no pause: the HUD's call card) — the speaker (data/dialogues.js SPEAKERS), its locale key. */
  radio(who, key, secs = 0) { this.run.events.emit('radio', who, key, secs); }

  /** D210: the boss's bar for the HUD (systems/Boss.js view) or null. */
  bossView() { return this.boss ? this.boss.view() : null; }

  /** D210: the upload for the HUD — { frac 0…1, fast } or null (none on the level / not running). */
  uploadView() {
    const U = this.run.level.upload, u = this.upload;
    if (!U || !u || !this._uploadOn()) return null;
    const V = this._upView || (this._upView = { frac: 0, fast: false });
    V.frac = Math.max(0, Math.min(1, u.t / U.duration)); V.fast = u.boost > 1;
    V.speed = u.boost; V.left = Math.max(0, (U.duration - u.t) / (u.boost || 1)); // (D213: the time left at its speed now)
    return V;
  }

  _uploadOn() {
    const U = this.run.level.upload, has = this.run.has;
    return !!U && !(U.from && has[U.from] !== true) && !(U.until && has[U.until] === true);
  }

  /** D165: the game's speed now — a breach's slow motion (game time ×scale for `real` s of the screen), else 1. */
  timeScale(time) {
    const B = TASKS.breach;
    return time >= this.slowFrom && time < this.slowFrom + B.real * B.scale ? B.scale : 1;
  }

  /** D165: the blackout's darkness of the screen — a flicker as it goes, the dark, the lights back at its end. */
  blackoutFade() {
    if (this.blackoutDone) return 0;
    const o = this.objective, D = (o && o.duration) || TASKS.blackout.duration, dark = TASKS.blackout.dark;
    const k = this.run.lastTime - this.blackoutAt;
    if (k < 0) return 0;
    if (k < 0.55) return [dark, 0.15, dark, 0.3, dark][Math.min(4, Math.floor(k / 0.11))];
    return k < D - 0.35 ? dark : dark * Math.max(0, (D - k) / 0.35);
  }

  /** D165: the objective's count is urgent (its time running out) — the HUD shows it red. */
  objectiveUrgent() {
    const o = this.objective;
    if (o && o.type === 'tail') return this.tailLost > 0.25; // D176: lost from view — the count red
    return !!o && o.timer > 0 && Number.isFinite(this.timerEnd) && this.timerEnd - this.run.lastTime <= TASKS.timer.warnAt;
  }

  /** The objective's text now (a hold not started yet has its own: "start the download"). */
  objectiveTextKey() {
    const o = this.objective;
    if (o && o.type === 'capture') { // D150: he runs — "stop him"; at his boat — "N s left"
      const t = this._captureTarget(o);
      return t && !t.captured ? (t.ai.mode === 'flee' ? o.chaseKey : t.ai.mode === 'cast' ? o.castKey : null) || null : null;
    }
    if (o && o.type === 'tail' && this.tailLost > 0.25) return o.lostKey || null; // D176: "don't lose him"
    return o && o.type === 'hold' && o.activate && !this.activated ? o.activateKey : null;
  }

  /** D176: the courier of a 'tail' objective. */
  _tailOf(o) { return this.run.enemies.find((e) => e.tail && e.tag === o.tag && e.alive) || null; }

  /**
   * D176: [СЛЕЖКА] the courier walks (HumanAISystem), the hero keeps him in sight and out of his eyes. His meter is his
   * ai.suspicion (the story level's meter over him shows it).
   */
  _tailUpdate(o, dt, time) {
    const run = this.run, p = run.player, c = this._tailOf(o), C = TASKS.tail;
    if (!c) { if (!run.over) run._setDefeat('sokolKilled'); return; } // (QA D176: killed — the trail to the buyer is gone)
    c.tailGo = true;
    c.eyes = c.eyes || { range: C.range, fov: C.fov }; // (his cone drawn: the tail's own eyes)
    if (c.ai.tailDone) { this._tailGone(o, c); if (o.done) run.has[o.done] = true; return; }
    if (time - (c.ai.heardAt ?? -Infinity) < 0.6) { run._setDefeat('tailSpotted'); return; } // (a shot heard: he bolts)
    const w = run.levelWorld.world, dx = p.x - c.x, dy = p.y - c.y, d = Math.hypot(dx, dy);
    // lost from view: too far, or a wall between
    const inSight = d <= (o.far || C.far) && w.clear(p.x, p.y, c.x, c.y, null, BLOCK.SIGHT);
    this.tailLost = inSight ? 0 : this.tailLost + dt;
    if (this.tailLost >= (o.lose || C.lose)) { run._setDefeat('tailLost'); return; }
    // his eyes: his cone, no wall nor passer-by between
    let rate = 0;
    const a = Math.atan2(dy, dx) - c.faceAngle, off = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
    if (p.ghost) rate = 0; // (D180: the test cheat)
    else if (d <= C.range && off <= (C.fov * Math.PI) / 360 && w.clear(c.x, c.y, p.x, p.y, null, p.lowProfile ? BLOCK.SIGHT | BLOCK.LOW : BLOCK.SIGHT) && !this._crowdBetween(c, p)) {
      rate = d < C.near ? C.seeNear : C.see;
      if (Math.hypot(p.vx || 0, p.vy || 0) > 80 && p.stance !== 'crouch') rate *= C.running;
    } else if (d < C.feel) rate = C.feelRate;
    const ai = c.ai;
    ai.suspicion = rate > 0 ? Math.min(1, ai.suspicion + rate * dt) : Math.max(0, ai.suspicion - C.fade * dt);
    ai.seenAt = rate > 0 ? time : ai.seenAt;
    if (ai.suspicion >= 1) run._setDefeat('tailSpotted');
  }

  /** D177: the chase's phase — its words along the road, done at its end. */
  _driveUpdate(o) {
    const run = this.run, ch = this.chase;
    if (!ch) return;
    for (const [s, id] of o.calls || []) if (ch.s >= s && !this.said.has(id)) { this.said.add(id); run.events.emit('dialogue', id); }
    if (ch.s >= Math.min(o.until ?? ch.length, ch.length - 1) && o.done) run.has[o.done] = true; // (D186: the road's own end at most — its points rounded)
  }

  /** D176: a passer-by (an unarmed civilian) stands on the line between the courier and the hero (hides him). */
  _crowdBetween(c, p) {
    const vx = p.x - c.x, vy = p.y - c.y, L2 = vx * vx + vy * vy, R = TASKS.tail.crowd;
    if (L2 < 1) return false;
    for (const e of this.run.enemies) {
      if (!e.alive || !e.civilian) continue;
      const k = ((e.x - c.x) * vx + (e.y - c.y) * vy) / L2;
      if (k <= 0.05 || k >= 0.95) continue;
      const qx = c.x + vx * k - e.x, qy = c.y + vy * k - e.y;
      if (qx * qx + qy * qy <= (R + e.radius) * (R + e.radius)) return true;
    }
    return false;
  }

  /** D176: the courier went down the stairs — out of everyone's sight (`goneTo`: a spot no one sees), still. */
  _tailGone(o, c) {
    if (c.gone || !o.goneTo) return;
    c.gone = true;
    c.x = c.prevX = o.goneTo[0]; c.y = c.prevY = o.goneTo[1]; c.vx = 0; c.vy = 0; c.ai.suspicion = 0;
  }

  /** D150: the man of a 'capture' objective. */
  _captureTarget(o) { return this.run.enemies.find((e) => e.capture && e.tag === o.tag) || null; }

  /** The per cent over the hold's computer (HUD label): { x, y, p, paused } or null. */
  holdLabel() {
    const o = this.objective;
    if (!o || o.type !== 'hold' || !this.activated || this.run.over) return null;
    const pc = this.run.level.pickups.find((p) => p.id === o.activate);
    if (!pc) return null;
    return { x: pc.x, y: pc.y, p: this.objectiveProgress(), paused: !inRect(o.zone, this.run.player.x, this.run.player.y) };
  }

  /**
   * D159: the man of a capture / interrogate objective as the interaction in reach (run.interactTarget when no pickup
   * is): "TIE UP" while he is free (standing, running, casting off), "INTERROGATE" once tied. → a target or null.
   */
  personTarget() {
    const run = this.run, o = this.objective, p = run.player;
    if (o && o.type === 'photo' && !run.over && p.alive) return this._photoTarget(o); // D165
    if (o && o.type === 'pickpocket' && !run.over && p.alive) return this._stealTarget(o); // D197
    if (!o || run.over || !p.alive || (o.type !== 'capture' && o.type !== 'interrogate')) return null;
    const t = run.enemies.find((e) => e.capture && e.tag === o.tag && e.alive && (o.type === 'capture' ? !e.captured : e.captured));
    const d = t ? Math.hypot(t.x - p.x, t.y - p.y) : Infinity;
    if (d > INTERACT.radius + p.radius) return null;
    if (d > 40 && run.levelWorld.zoneAt(p.x, p.y) !== run.levelWorld.zoneAt(t.x, t.y)) return null; // (D160: not through a wall — his room, or right by him)
    const P = this._person || (this._person = { def: { id: 'person', kind: 'person', x: 0, y: 0, label: '' }, taken: false, openedAt: -1 });
    P.def.x = t.x; P.def.y = t.y; P.def.label = o.type === 'capture' ? 'hud.tie' : 'hud.interrogate'; P.e = t; P.o = o;
    return P;
  }

  /**
   * D165: the photo's interaction — in its zone (the hero's own spot: "E · PHOTO"), or null. D173 (the audit: shot from
   * 47 m across the whole hall): `spots` — the places it is taken from (rects; the first the marker's), else `zone`.
   */
  _photoTarget(o) {
    const p = this.run.player;
    if (!photoSpotAt(o, p.x, p.y)) { this.photo = null; return null; }
    const P = this._photoPk || (this._photoPk = { def: { id: 'photo', kind: 'photo', x: 0, y: 0, label: 'hud.photo' }, taken: false, openedAt: -1 });
    P.def.x = p.x; P.def.y = p.y; P.o = o;
    return P;
  }

  /**
   * D197: the pickpocket's man in reach from behind (his back to the hero, not fighting) — "E · STEAL", or null. While E
   * is held the target stays his even a step past the reach (he walks on: the hero keeps after him).
   */
  _stealTarget(o) {
    const run = this.run, p = run.player, C = TASKS.pickpocket;
    const t = run.enemies.find((e) => e.alive && e.tag === o.tag);
    if (!t || t.ai.mode === 'combat' || t.ai.aware) { this.steal = null; return null; }
    const holding = !!this.steal && this.steal.e === t, d = Math.hypot(t.x - p.x, t.y - p.y);
    const a = Math.atan2(p.y - t.y, p.x - t.x) - t.faceAngle, back = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
    if (d > C.reach * (holding ? 1.35 : 1) + p.radius || back < C.behind * (holding ? 0.85 : 1)) { this.steal = null; return null; }
    const P = this._stealPk || (this._stealPk = { def: { id: 'steal', kind: 'person', x: 0, y: 0, label: 'hud.steal' }, taken: false, openedAt: -1 });
    P.def.x = t.x; P.def.y = t.y; P.e = t; P.o = o;
    return P;
  }

  /** D197: E held at his back — the key comes out of his pocket over `hold` s; let go / out of reach: it starts over. */
  _stealHold(pk, input, dt, time) {
    const run = this.run, o = pk.o;
    if (!input.isDown('interact')) { this.steal = null; this.searching = null; return; }
    input.consumePressed('interact');
    if (!this.steal || this.steal.e !== pk.e) this.steal = { pk, e: pk.e, t0: time, progress: 0 };
    const s = this.steal;
    this.searching = s; // (the HUD's per cent)
    s.progress = Math.min(1, s.progress + dt / TASKS.pickpocket.hold);
    if (s.progress < 1) return;
    this.steal = null; this.searching = null;
    this.searchNote = { x: pk.e.x, y: pk.e.y, found: true, text: 'hud.stolen', until: time + TASKS.search.resultFor };
    run.events.emit('pickpocket', o.id);
    if (o.gives) run.give(o.gives, time);
    if (o.done) run.has[o.done] = true;
  }

  /**
   * D197: the disguise now — in the uniform on an objective that asks for it; why he looks suspicious (a HUD key) or
   * null: a takedown, planting a bug / stealing, a room not his (level.restricted), his own shot just now, sneaking,
   * running.
   */
  _disguiseUpdate(o, time) {
    const run = this.run, p = run.player, C = TASKS.disguise;
    this.disguised = !!(o && o.disguise && run.has.uniform && p.alive);
    p.disguise = this.disguised; // (the renderer: the guard's uniform on him)
    if (!this.disguised) { this.suspect = null; return; }
    const zone = run.levelWorld.zoneAt(p.x, p.y), w = run.weapon;
    const busy = !!this.searching && !!this.searching.pk && (this.searching.pk.def.kind === 'plant' || this.searching.pk.def.id === 'steal');
    // D205: right in a guard's face (near, in front of him) — suspicious once he has stood there `faceFor` s
    const dt = Math.max(0, Math.min(0.1, time - (this._faceT ?? time))); this._faceT = time;
    const inFace = run.enemies.some((e) => e.alive && !e.civilian && !e.type.unarmed && Math.hypot(e.x - p.x, e.y - p.y) <= C.face
      && Math.abs(Math.atan2(Math.sin(Math.atan2(p.y - e.y, p.x - e.x) - e.faceAngle), Math.cos(Math.atan2(p.y - e.y, p.x - e.x) - e.faceAngle))) <= C.faceCone);
    this.faceFor = inFace ? (this.faceFor || 0) + dt : 0;
    this.suspect = p.takedown ? 'hud.suspTakedown'
      : busy ? 'hud.suspHands'
        : (run.level.restricted || []).includes(zone) ? 'hud.suspRoom'
          : w && time - (w.lastShotAt ?? -Infinity) < C.shotFor ? 'hud.suspShot'
            : p.stance === 'crouch' ? 'hud.suspSneak'
              : this.faceFor >= C.faceFor ? 'hud.suspClose' : null; // (D205: running is not suspicious in the uniform)
  }

  /** D198: the man led out (`escort` — his tag) is with the hero (within TASKS.escort.arrive), or none is asked for. */
  _escorted(o) {
    if (!o.escort) return true;
    const p = this.run.player, e = this.run.enemies.find((q) => q.alive && q.tag === o.escort);
    return !!e && Math.hypot(e.x - p.x, e.y - p.y) <= TASKS.escort.arrive;
  }

  /** D197: how much of his meter a guard fills seeing the hero now (HumanAISystem): 1 — as ever. */
  _disguiseK(e, p) {
    if (!this.disguised || this.suspect) return 1;
    if (e.type.checksPass) return Math.hypot(e.x - p.x, e.y - p.y) <= TASKS.disguise.check ? TASKS.disguise.officer : 0;
    return 0;
  }

  /** D165: a target of a photo now → { x, y } or null (gone). */
  _targetPoint(t) {
    if (Array.isArray(t)) return { x: t[0], y: t[1] };
    if (t.tag) return this.run.enemies.find((e) => e.alive && e.tag === t.tag) || null;
    if (t.actor) return (this.run.level.actors || []).find((a) => a.id === t.actor) || null;
    return null;
  }

  /**
   * D165: the photo can be taken now — every target on the screen, nobody suspicious (nor fighting). D173 (the audit):
   * → null when it can, else why not (a HUD text key): 'hud.photoSeen' — a guard near (`o.watch` units) is suspicious
   * or fighting (the old check looked at the whole level: a yard guard 50 m away spoiled the shot); 'hud.photoFrame' — a
   * target off the screen; 'hud.photoFar' — further than `o.maxDist`; 'hud.photoBlocked' — no line of sight to it;
   * 'hud.photoWait' — a man to be shot at his work is walking (`atWork`: the hold waits, it does not start over).
   */
  photoBlock(o) {
    const run = this.run, inView = run.ai.inView, p = run.player, W = o.watch || Infinity;
    for (const e of run.enemies) if (e.alive && !e.harmless && Math.hypot(e.x - p.x, e.y - p.y) < W && (e.ai.mode === 'combat' || (e.ai.suspicion || 0) > TASKS.photo.maxSuspicion)) return 'hud.photoSeen';
    for (const t of o.targets || []) {
      const q = this._targetPoint(t);
      if (!q || (inView && !inView(q.x, q.y))) return 'hud.photoFrame';
      if (o.maxDist && Math.hypot(q.x - p.x, q.y - p.y) > o.maxDist) return 'hud.photoFar';
      if (o.maxDist && !run.levelWorld.world.clear(p.x, p.y, q.x, q.y, null, BLOCK.SIGHT)) return 'hud.photoBlocked';
      if (t.atWork && q.ai && !(q.ai.mode === 'patrol' && run.lastTime < q.ai.waitUntil)) return 'hud.photoWait';
    }
    return null;
  }

  photoReady(o) { return this.photoBlock(o) === null; }

  /** D165: holding E for the photo — moved, hit or the shot spoiled: it starts over (D173: a man not at his work yet — it waits). */
  _photoHold(pk, input, dt, time) {
    const run = this.run, p = run.player, o = pk.o;
    if (!input.isDown('interact')) { this.photo = null; this.searching = null; return; }
    input.consumePressed('interact');
    if (!this.photo || this.photo.pk !== pk) this.photo = { pk, t0: time, progress: 0, blocked: false, reason: null };
    const s = this.photo;
    this.searching = s; // (the HUD's per cent)
    const why = this.photoBlock(o);
    s.reason = why;
    if (why === 'hud.photoWait' && Math.hypot(p.vx, p.vy) <= TASKS.search.stillBelow && !(p.lastHitAt > s.t0)) { s.blocked = true; return; }
    if (why || Math.hypot(p.vx, p.vy) > TASKS.search.stillBelow || p.lastHitAt > s.t0) { s.t0 = time; s.progress = 0; s.blocked = !!why; return; }
    s.blocked = false;
    s.progress = Math.min(1, s.progress + dt / (o.hold || TASKS.photo.hold));
    if (s.progress < 1) return;
    this.photo = null; this.searching = null;
    this.searchNote = { x: p.x, y: p.y, found: true, text: 'hud.photoTaken', until: time + TASKS.search.resultFor };
    run.events.emit('photo', o.id);
    if (o.gives) run.give(o.gives, time);
    if (o.done) run.has[o.done] = true;
  }

  /** Before the hero moves: holding E at a search spot; E at the hold's computer. */
  preUpdate(input, dt, time) {
    const run = this.run, p = run.player, pk = run.interactTarget;
    const o = this.objective;
    if (!p.alive || p.takedown || !pk || run.over) { this.searching = null; return; }
    if (pk.def.kind === 'person' && pk.o && pk.o.type === 'pickpocket') { this._stealHold(pk, input, dt, time); return; } // D197
    if (pk.def.kind === 'person') { // D159: tie him up / interrogate him
      this.searching = null;
      if (!input.consumePressed('interact') || pk.o !== o) return;
      if (o.type === 'capture') { this.capture(pk.e); run.stats.captures = (run.stats.captures || 0) + 1; return; }
      // D183 (user: INTERROGATE showed nothing on a second play — its words were seen once): the questioning always plays
      // its conversation (SKIP closes it) — the player asked for it
      if (o.dialogue) run.events.emit('dialogue', o.dialogue, true);
      if (o.gives) run.give(o.gives, time);
      if (o.done) run.has[o.done] = true;
      return;
    }
    if (pk.def.kind === 'photo') { this._photoHold(pk, input, dt, time); return; } // D165
    if (pk.def.kind === 'activate') {
      this.searching = null;
      if (o && o.type === 'choice' && pk.def.task === o.id) { if (input.consumePressed('interact')) this._choose(pk, o, time); return; } // D210
      if (pk.def.task === 'alarm') { if (this.alarm === 'on' && input.consumePressed('interact')) this._cutAlarm(pk); return; } // D146
      if (o && o.type === 'hold' && o.activate === pk.def.id && !this.activated && input.consumePressed('interact')) this._activate(pk, time);
      return;
    }
    const plant = pk.def.kind === 'plant'; // D165: a charge's spot — held like a scene's
    const inspect = pk.def.kind === 'inspect' || plant; // D148: the scene's spots — held like a search
    if (pk.def.kind !== 'search' && !inspect) { this.searching = null; return; }
    const S = TASKS.search;
    if (!input.isDown('interact')) { this.searching = null; return; }
    if (!this.searching || this.searching.pk !== pk) this.searching = { pk, t0: time, progress: 0 };
    const s = this.searching;
    // moved off the spot or hit: it starts over
    if (Math.hypot(p.vx, p.vy) > S.stillBelow || p.lastHitAt > s.t0) { s.t0 = time; s.progress = 0; return; }
    const breachHold = plant && o && o.type === 'breach' && o.id === pk.def.task ? TASKS.breach.hold : 0; // D165
    s.progress = Math.min(1, s.progress + dt / (pk.def.hold || breachHold || (plant ? TASKS.plant.hold : inspect ? TASKS.inspect.hold : S.hold)));
    input.consumePressed('interact');
    if (s.progress < 1) return;
    // the search is done: the spot is empty or holds the task's item
    pk.taken = true;
    this.searching = null;
    if (plant) { this._planted(pk, time); return; } // D165
    if (inspect) { this._inspected(pk); return; }
    const task = pk.def.task, h = this.hidden[task];
    const found = !!task && (Array.isArray(h) ? h.includes(pk.def.id) : h === pk.def.id) && o && o.id === task; // (D165: one of several)
    this.searchNote = { x: pk.def.x, y: pk.def.y, found, until: time + S.resultFor };
    run.events.emit('searched', pk.def.id, found);
    if (!found) return;
    if (Array.isArray(h) && this._foundOf(task) < h.length) return; // D165: more to find
    // D143 (user): found — the other places of this task are not searched any more (their dots go)
    for (const q of run.pickups) if (q.def.kind === 'search' && q.def.task === task) q.taken = true;
    if (o.gives) run.give(o.gives, time);
  }

  /**
   * D165: a charge planted — it blinks there; the last one completes the objective. D216 (user: "the mast blew up the
   * moment the charge was set, and the charge stayed in the air blinking"): a charge that brings its thing down
   * (`blast`: a relay mast) burns its fuse first (`fuse` s, TASKS.plant.fuse) — blinking faster, ticking — then goes off
   * (_detonate): the blast, the thing down, the charge gone.
   */
  _planted(pk, time) {
    const run = this.run, o = this.objective;
    pk.planted = true;
    pk.plantedAt = time;
    this.planted.add(pk.def.id);
    run.events.emit('planted', pk.def.id);
    if (pk.def.blast) { pk.fuseAt = time + (pk.def.fuse ?? TASKS.plant.fuse); pk.blown = false; run.events.emit('chargeArmed', pk.def.id, pk.fuseAt - time); return; }
    if (o && o.type === 'breach' && o.id === pk.def.task) { this.fuseAt = time + (o.fuse || TASKS.breach.fuse); run.events.emit('breachArmed', pk.def.id); return; } // D165
    this._plantDone(pk, time);
  }

  /** D216: a charge's work done (planted — or, a `blast` one, gone off): its fact, the objective once all are. */
  _plantDone(pk, time) {
    const run = this.run, o = this.objective;
    if (pk.def.gives && pk.def.kind === 'plant') run.give(pk.def.gives, time); // D213: the mast it brought down (its picture: `when` / `unless`)
    if (o && o.type === 'plant' && o.id === pk.def.task && this._plants(o).every((q) => this._plantCounts(q))) {
      if (o.gives) run.give(o.gives, time);
      if (o.done) run.has[o.done] = true;
    }
  }

  /** D216: a spot counted as done — planted; a `blast` charge only once it has gone off. */
  _plantCounts(pk) { return !!pk.planted && (!pk.def.blast || !!pk.blown); }

  /** D216: a `blast` charge's fuse burnt — the blast at its place, the thing down, the upload set back, the words. */
  _detonate(pk, time) {
    const run = this.run;
    pk.blown = true; pk.fuseAt = Infinity;
    const m = pk.def.mount;
    run.events.emit('grenadeBlast', 'frag', m ? m[0] : pk.def.x, m ? m[1] : pk.def.y, 120);
    // D210: a relay mast blown — the upload falls back (the lighthouse); its words
    // (D213, the UX review: blown early the setback was lost at 0 — it is banked: the upload starts again from below 0)
    if (pk.def.rollback > 0 && this.upload) { this.upload.t = Math.max(-3 * pk.def.rollback, this.upload.t - pk.def.rollback); run.events.emit('uploadBack', pk.def.id); }
    // (D213, the UX review: the lines follow how many are down, not which one — `#` the count)
    if (pk.def.say) this.radio(pk.def.say[0], pk.def.say[1].replace('#', String(run.pickups.filter((q) => q.def.kind === 'plant' && q.def.task === pk.def.task && this._plantCounts(q)).length)));
    this._plantDone(pk, time);
  }

  /** D148: a spot of the scene looked at — its words; the last one completes the objective. */
  _inspected(pk) {
    const run = this.run, o = this.objective;
    this.inspected.add(pk.def.id);
    run.events.emit('inspected', pk.def.id);
    if (pk.def.dialogue) run.events.emit('dialogue', pk.def.dialogue);
    if (o && o.type === 'inspect' && o.id === pk.def.task && this._spots(o).every((q) => q.taken)) {
      if (o.gives) run.give(o.gives, run.lastTime); // (D198: a reader — its door unlocked)
      if (o.done) run.has[o.done] = true;
    }
  }

  /**
   * D148: the enemies an objective brings at its start (`spawn`: hunting the hero with `hunt`, else on their posts).
   * D150 (user: the first ones in the flat came out of thin air): `door` — they come through that stairs door (it swings
   * open a moment before each), `delay` — s after the start, one after another.
   */
  _spawnFor(o) {
    const t = this.run.lastTime;
    this.pending = [];
    for (const s of o.spawn || []) {
      if (s.door || s.delay > 0) this.pending.push({ s, at: t + (s.delay || 0), opened: false });
      else this._spawnOne(s);
    }
  }

  _spawnOne(s) {
    const run = this.run, e = run._spawnEnemy(s, !!s.hunt);
    if (e && s.assault) run.ai.assault(e, s.assault[0], s.assault[1], run.lastTime);
  }

  /** D150: the pending ones — the door opens, then he steps through it. */
  _pendingUpdate(time) {
    for (let i = this.pending.length - 1; i >= 0; i--) {
      const q = this.pending[i];
      if (q.s.door && !q.opened && time >= q.at - TASKS.doorLead) { q.opened = true; this.run.openDoor(q.s.door, time); }
      if (time < q.at) continue;
      this.pending.splice(i, 1);
      this._spawnOne(q.s);
    }
  }

  /** D165: the breach's blast — the door blown open for good (its lock's fact), the men by it hurt, the slow motion. */
  _breach(o, time) {
    const run = this.run, B = TASKS.breach;
    this.fuseAt = Infinity;
    const dr = run.doors.find((d) => d.id === o.door);
    if (dr) { dr.locked = false; dr.forced = true; dr.open = 1; dr.target = 1; dr.shape.on = false; run.events.emit('doorUnlocked', dr.id); }
    const x = dr ? dr.def.x : run.player.x, y = dr ? dr.def.y : run.player.y;
    for (const pk of this._plants(o)) { pk.planted = false; this.planted.delete(pk.def.id); } // (the charge is spent)
    // the blast — through the open doorway (walls still shield); the hero too if he stayed by it
    run.grenades.blasts.push({ type: 'frag', x, y, r: B.radius, at: time });
    for (const e of run.enemies) {
      if (!e.alive || e.tied || e.protect) continue;
      const d = Math.hypot(e.x - x, e.y - y);
      if (d > B.radius + e.radius || !run.world.clear(x, y, e.x, e.y)) continue;
      const killed = e.applyDamage(B.damage * (1 - 0.5 * Math.min(1, d / B.radius)), time);
      run.events.emit('hit', e.x, e.y, B.damage, false, e, 0);
      if (killed) run.events.emit('kill', e, time);
    }
    const p = run.player, dp = Math.hypot(p.x - x, p.y - y);
    if (p.alive && dp <= B.radius + p.radius && run.world.clear(x, y, p.x, p.y)) {
      const applied = p.applyDamage(B.damage * (1 - 0.5 * Math.min(1, dp / B.radius)), time);
      if (applied > 0) run.events.emit('playerHit', p.x, p.y, applied, 'breach', Math.atan2(p.y - y, p.x - x));
    }
    run.events.emit('grenadeBlast', 'frag', x, y, B.radius); // (the FX, the noise: the men inside turn to it)
    if (o.gives) run.give(o.gives, time);
    this.slowFrom = time;
    run.events.emit('breach', o.id);
    if (o.done) run.has[o.done] = true;
  }

  /** D165: the lights back — the scene: the men tagged `kill` lie dead (no one's kill: no stats, no failure). */
  _afterBlackout(o, time) {
    const run = this.run;
    this.blackoutDone = true;
    for (const e of run.enemies) {
      if (!e.alive || !o.kill || e.tag !== o.kill) continue;
      e.protect = false; e.tied = false; e.captured = false;
      e.hp = 0; e.state = 'DEAD'; e.deathAt = time; e.vx = 0; e.vy = 0;
      e.reported = true; e.noFade = true; e.noDrop = true;
      if (e.spawnIdx !== undefined) this.killed.add(e.spawnIdx);
      run.events.emit('sceneDeath', e);
    }
    run.events.emit('lightsBack', o.id);
    if (o.done) run.has[o.done] = true;
  }

  /** D165: an objective's time is out — its blast (the charges go off), the failure. */
  _timeOut(o) {
    const run = this.run;
    this.timerEnd = Infinity;
    for (const [x, y] of o.blast || []) run.events.emit('grenadeBlast', 'frag', x, y, 140);
    run.events.emit('timerOut', o.id);
    run._setDefeat(o.timerFail || 'timeout');
  }

  /** D148: a 'defend' objective's next group — from one of its points, heading for the guarded spot. */
  _wave(o, time) {
    const run = this.run, W = o.waves;
    this.nextWaveAt = time + W.every[0] + this.rng.next() * (W.every[1] - W.every[0]);
    const alive = this._tagged('attacker').length;
    if (alive >= (W.maxAlive || 6)) return;
    const from = W.from[this.waveIdx++ % W.from.length], pt = o.spawnPoints[from];
    if (!pt) return;
    const n = Math.min((W.maxAlive || 6) - alive, W.group[0] + Math.floor(this.rng.next() * (W.group[1] - W.group[0] + 1)));
    const g = o.guard, gx = (g[0] + g[2]) / 2, gy = (g[1] + g[3]) / 2;
    for (let i = 0; i < n; i++) {
      const type = W.types[Math.floor(this.rng.next() * W.types.length) % W.types.length];
      const e = run._spawnEnemy({ type, x: pt.x + (i ? 26 : 0), y: pt.y + (i ? 10 : 0), angle: Math.atan2(gy - pt.y, gx - pt.x), tag: 'attacker' }, false);
      if (e) run.ai.assault(e, gx + (this.rng.next() - 0.5) * (g[2] - g[0]) * 0.6, gy + (this.rng.next() - 0.5) * (g[3] - g[1]) * 0.6, time);
    }
    run.events.emit('taskWave', n, pt);
  }

  /** D210: [ВЫБОР] the final decision — one of the choice's two switches pressed: the run's ending, the objective done. */
  _choose(pk, o, time) {
    const run = this.run;
    run.ending = pk.def.ending || pk.def.id;
    run.stats.ending = run.ending;
    for (const q of run.pickups) if (q.def.task === o.id) q.taken = true;
    run.events.emit('ending', run.ending);
    if (pk.def.gives) run.give(pk.def.gives, time);
    if (o.done) run.has[o.done] = true;
    if (o.victory) run._setVictory();
  }

  /** D210: the storm's lightning; the dark; the upload; the words due on the air. */
  _weatherUpdate(dt, time) {
    const run = this.run, S = this.storm, SL = run.level.storm, D = run.level.dark;
    if (S && time >= S.nextAt && (!SL.when || run.has[SL.when] === true)) { // (D212: `when` — the storm is the open air's: from the fact that he is out in it)
      S.at = time; S.until = time + SL.flash;
      S.nextAt = time + SL.every[0] + this.rng.next() * (SL.every[1] - SL.every[0]);
      run.events.emit('lightning');
    }
    const dark = !!D && run.has[D.when] === true && !(D.until && run.has[D.until] === true); // (`until`: a fact that ends it — the lamp room's own light)
    if (dark && !this.dark) run.events.emit('lightsOut');
    this.dark = dark;
    if (dark && D.torches !== false) for (const e of run.enemies) if (e.alive && !e.torch && !e.boss && !e.type.unarmed && !e.civilian) e.torch = true; // (their torches on — those who come later too)
    const U = run.level.upload, u = this.upload;
    if (u && this._uploadOn()) {
      u.t += dt * u.boost;
      // D213: the level's warnings as it nears its end (each once a run — a restart below its mark hears it again)
      for (const [k, who, key] of U.warn || []) { const f = `upWarn${k}`; if (u.t >= U.duration * k && !this[f]) { this[f] = true; this.radio(who, key); } else if (u.t < U.duration * k - 5) this[f] = false; }
      if (u.t >= U.duration) { run._setDefeat(U.fail || 'published'); return; }
    }
    for (let i = this.says.length - 1; i >= 0; i--) if (time >= this.says[i].at) { const q = this.says.splice(i, 1)[0]; this.radio(q.who, q.key); }
    // D213: the men behind a door still shut — unseen (and their cones) until its fact is given
    for (const e of run.enemies) if (e.behind) { const shut = run.has[e.behind] !== true; if (shut) { e.hidden = true; e.noCone = true; } else { e.hidden = false; e.noCone = false; e.behind = null; } }
  }

  _activate(pk, time) {
    const run = this.run, o = this.objective;
    this.activated = true;
    pk.taken = true;
    this.holdProgress = 0;
    const T = o.trickle;
    this.nextTrickleAt = T ? time + T.first : Infinity;
    run.events.emit('taskStarted', o.id);
    if (o.dialogue) run.events.emit('dialogue', o.dialogue);
    this._save(); // a key moment: the download started
  }

  /** After the AI: the search room's words, the hold's progress and its trickle; a new objective — a restart point. */
  update(dt, time) {
    const run = this.run, p = run.player;
    if (run.objectiveIndex !== this.lastIndex) { this.lastIndex = run.objectiveIndex; this._onObjective(); }
    const o = this.objective;
    if (!o || run.over || !p.alive) return;
    if (this.snow) this.snow.update(dt, time); // D165
    if (this.water) this.water.update(dt, time); // D176
    if (this.security) this.security.update(dt, time); // D198
    if (this.blaze) this.blaze.update(dt, time); // D198
    this._weatherUpdate(dt, time); // D210
    if (this.hazards) this.hazards.update(dt, time); // D210
    if (run.over) return;
    if (time >= this.timerEnd && !(this.chase && (this.chase.inAir || this.chase.landed))) { this._timeOut(o); return; } // D165 (QA D190: not in the air over the water — the jump is made)
    if (time >= this.fuseAt) this._breach(o, time); // D165
    for (const pk of this.run.pickups) if (pk.fuseAt <= time && !pk.blown) this._detonate(pk, time); // D216: a charge's fuse burnt
    if (!this.blackoutDone && time >= this.blackoutAt + (o.duration || TASKS.blackout.duration)) this._afterBlackout(o, time); // D165
    this._alarmUpdate(time); // D146
    this._disguiseUpdate(o, time); // D197
    if (run.over) return; // (D165: a mandatory-stealth objective failed)
    if (o.spotFail && this._fighting()) { run._setDefeat(o.spotFail); return; } // D185: seen on the alarm
    if (this.lights) this.lights.update(dt, time); // D148
    if (this.pending.length) this._pendingUpdate(time); // D150
    if (o.type === 'boss') { if (this.boss) this.boss.update(dt, time); return; } // D210: a phase of his fight
    if (o.type === 'choice') return; // D210: done by E at one of its switches (preUpdate)
    // D145: 'reach' — done once the hero is in its room (the parking crossed: on the service stairs)
    if (o.type === 'reach' && ((o.room && [].concat(o.room).includes(run.levelWorld.zoneAt(p.x, p.y))) || (o.zone && inRect(o.zone, p.x, p.y))) && this._escorted(o)) { run.has[o.done] = true; return; } // (D169: or any of a list — the hall's grid of rooms; D197: or its rect; D198: with the man led out)
    // D148: the other sub-tasks of Marseille
    if (o.type === 'call') { if (o.gives) run.give(o.gives, time); if (o.done) run.has[o.done] = true; return; } // (its words played at its start)
    if (o.type === 'clear') { if (!this._tagged(o.tag).length && !this.pending.length && o.done) { if (o.gives && !run.has[o.gives]) run.give(o.gives, time); run.has[o.done] = true; } return; } // (D212: its `gives` — a door it opens: Elliot's cabin once the mess hall is cleared)
    if (o.type === 'capture') {
      const t = run.enemies.find((e) => e.capture && e.tag === o.tag);
      if (t && t.captured && o.done) run.has[o.done] = true;
      return;
    }
    if (o.type === 'interrogate') return; // D159: done by E at the tied man (preUpdate)
    if (o.type === 'defend') { this._defendUpdate(o, dt, time); return; }
    if (o.type === 'tail') { this._tailUpdate(o, dt, time); return; } // D176
    if (o.type === 'drive') { this._driveUpdate(o); return; } // D177
    if (o.type === 'search' && !this.saidRoom && o.room && run.levelWorld.zoneAt(p.x, p.y) === o.room) {
      this.saidRoom = true;
      if (o.dialogue) run.events.emit('dialogue', o.dialogue);
    }
    if (o.type !== 'hold' || !this.activated) return;
    if (inRect(o.zone, p.x, p.y)) this.holdProgress = Math.min(o.duration, this.holdProgress + dt);
    const T = o.trickle;
    // D193 (user): the handler's call `lead` s before the first of them comes in (the game waits while it is read)
    if (T && T.call && !this.trickleCalled && time >= this.nextTrickleAt - (T.call.lead || 1) && this.holdProgress < o.duration) {
      this.trickleCalled = true;
      run.events.emit('dialogue', T.call.dialogue);
    }
    if (T && time >= this.nextTrickleAt && this.holdProgress < o.duration) {
      this.nextTrickleAt = time + T.every[0] + this.rng.next() * (T.every[1] - T.every[0]);
      const pt = (o.spawnPoints || {})[T.from[Math.floor(this.rng.next() * T.from.length) % T.from.length]];
      // (D193: its own men alive — not every enemy left on the level: the guards he sneaked past held them all back)
      const room = (T.maxAlive || 6) - this._tagged('trickle').length;
      const n = Math.min(room, T.group[0] + Math.floor(this.rng.next() * (T.group[1] - T.group[0] + 1)));
      if (pt && n > 0) {
        for (let i = 0; i < n; i++) {
          const type = T.types[Math.floor(this.rng.next() * T.types.length) % T.types.length];
          run._spawnEnemy({ type, x: pt.x + (i ? 24 * i : 0), y: pt.y, angle: Math.atan2(p.y - pt.y, p.x - pt.x), tag: 'trickle' }, true);
        }
        run.events.emit('taskWave', n, pt);
      }
    }
    if (this.holdProgress >= o.duration && o.gives) run.give(o.gives, time);
  }

  /** D185: an armed enemy fighting the hero now (he was seen). */
  _fighting() {
    for (const e of this.run.enemies) if (e.alive && !e.harmless && !e.captured && e.ai.mode === 'combat') return true;
    return false;
  }

  /** D185: the guards search for him — every one's eyes wider (his own copy of his type's view). */
  _alert(a) {
    for (const e of this.run.enemies) {
      if (!e.alive || e.harmless || e.alerted) continue;
      const V = e.type.view;
      e.type = { ...e.type, view: { ...V, range: V.range * (a.range || 1), fov: Math.min(360, V.fov * (a.fov || 1)) } };
      e.alerted = true;
    }
  }

  /** The HUD arrow / the marker: a search outside its room → its point; inside — none; a hold → its computer until started. */
  objectiveTarget(out = {}) {
    const run = this.run, o = this.objective;
    if (!o) return null;
    out.elev = 0; // D168: a target up high (the crane sniper) — the marker over his drawn body
    if (o.type === 'search' && o.room && run.levelWorld.zoneAt(run.player.x, run.player.y) === o.room) return null;
    // D148: the scene — the nearest spot left; a clear — its `via` supply first (the tower's rifle), then the nearest
    // one left; a capture — the man himself until he is down
    const p = run.player, nearest = (list, xy) => {
      let best = null, bd = Infinity;
      for (const q of list) { const [x, y] = xy(q), d = Math.hypot(x - p.x, y - p.y); if (d < bd) { bd = d; best = [x, y]; } }
      if (best) { out.x = best[0]; out.y = best[1]; }
      return best ? out : null;
    };
    if (o.type === 'inspect') { const r = nearest(this._spots(o).filter((pk) => !pk.taken), (pk) => [pk.def.x, pk.def.y]); if (r) return r; }
    if (o.type === 'boss') { // D210: the boss himself — while he can be seen
      const e = this.boss && this.boss.e;
      if (!e || !e.alive || e.hidden) return null;
      out.x = e.x; out.y = e.y; out.elev = e.elev || 0;
      return out;
    }
    if (o.type === 'choice') { const r = nearest(run.pickups.filter((pk) => pk.def.task === o.id && !pk.taken), (pk) => [pk.def.x, pk.def.y]); if (r) return r; } // D210
    if (o.type === 'plant' || (o.type === 'breach' && !Number.isFinite(this.fuseAt))) { const r = nearest(this._plants(o).filter((pk) => !pk.planted), (pk) => [pk.def.x, pk.def.y]); if (r) return r; } // D165
    if (o.type === 'photo' && photoSpotAt(o, p.x, p.y)) return null; // D165: in its zone — no marker (D173: or a spot)
    if (o.type === 'clear') {
      const via = o.via && run.pickups.find((pk) => pk.def.id === o.via);
      if (via && !via.taken && via.openedAt < 0) { out.x = via.def.x; out.y = via.def.y; return out; }
      const r = nearest(this._tagged(o.tag), (e) => [e.x, e.y]);
      if (r) { const e = this._tagged(o.tag).find((q) => q.x === r.x && q.y === r.y); out.elev = (e && e.elev) || 0; return r; }
    }
    if (o.type === 'tail') { const c = this._tailOf(o); if (c && !c.gone) { out.x = c.x; out.y = c.y; return out; } } // D176: the courier himself
    if (o.type === 'drive') return null; // D177: the car knows its way (no marker)
    if (o.type === 'capture' || o.type === 'interrogate') { // (D159: the tied man to be questioned too)
      const t = run.enemies.find((e) => e.capture && e.tag === o.tag && e.alive && (o.type === 'capture' ? !e.captured : e.captured));
      if (t) { out.x = t.x; out.y = t.y; return out; }
    }
    if (o.type === 'hold' && o.activate) {
      if (this.activated) return null;
      const pc = run.level.pickups.find((p) => p.id === o.activate);
      if (pc) { out.x = pc.x; out.y = pc.y; return out; }
    }
    if (Array.isArray(o.target)) { out.x = o.target[0]; out.y = o.target[1]; return out; }
    return undefined; // (the run's own rules: the exit…)
  }

  // ---------------- restart points ----------------
  _onObjective() {
    this.holdProgress = 0; this.activated = false; this.nextTrickleAt = Infinity; this.trickleCalled = false; this.searching = null; this.saidRoom = false; this.photo = null;
    this._enterObjective();
    // D218 (user: "level 12 — its first checkpoint after all the charges at its start are blown"): `noSave` — an objective
    // that is no restart point (a death in it starts from the one before)
    const o = this.objective;
    if (!(o && o.noSave)) this._save();
    this._startObjective();
  }

  /** D148: what an objective's start sets up before its restart point is taken (its scene's spots, the woken sniper). */
  _enterObjective() {
    const run = this.run, o = this.objective;
    this.defendTime = 0; this.nextWaveAt = Infinity; this.waveIdx = 0; this.atGuard.clear();
    this.tailLost = 0;
    if (!o) return;
    if (o.comms === 'off') run.has.commsOff = true; // D176: Kane switched the handler off
    if (o.type === 'drive' && this.chase) this.chase.startAt(o.from || 0); // D177: the phase's start (a restart: the car there)
    // the scene's spots wait (dormant) until their objective — then the white dots come up
    if (o.type === 'inspect') for (const pk of this._spots(o)) if (!this.inspected.has(pk.def.id)) pk.taken = false;
    if (o.type === 'plant' || o.type === 'breach') for (const pk of this._plants(o)) if (!pk.planted) pk.taken = false; // D165
    if (o.type === 'choice') for (const pk of run.pickups) if (pk.def.task === o.id) pk.taken = false; // D210: its two switches
    this.fuseAt = Infinity;
    for (const e of run.enemies) if (e.wakeOn === o.id) e.active = true; // (the crane's sniper: from his duel on)
    for (const pk of run.pickups) if (pk.def.wakeOn === o.id && pk.openedAt < 0) pk.taken = false; // (the bath's stash: after the call)
  }

  /** D148: what an objective's start brings after its restart point (enemies, words) — a restart brings them again. */
  _startObjective() {
    const run = this.run, o = this.objective;
    if (!o) return;
    this._spawnFor(o);
    if (this.boss) { if (o.type === 'boss') this.boss.begin(o); else this.boss.rest(run.objectiveIndex); } // D210
    this.says = (o.say || []).map(([d, who, key]) => ({ at: run.lastTime + d, who, key })); // D210: its words on the air
    this.timerEnd = o.timer > 0 ? run.lastTime + o.timer : Infinity; // D165: its time limit (again on a restart)
    if (o.type === 'blackout') { this.blackoutAt = run.lastTime; this.blackoutDone = false; run.events.emit('blackout', o.id); } // D165
    if (o.alarm && this.alarm === null && run.level.alarm) this._raiseAlarm(run.lastTime); // D165: the siren at its start
    if (o.alert) this._alert(o.alert); // D185: they search for him (its spawn too)
    if (o.type === 'call' && o.dialogue) run.events.emit('dialogue', o.dialogue);
    if (o.startDialogue) run.events.emit('dialogue', o.startDialogue);
    if (o.type === 'defend') this.nextWaveAt = run.lastTime + o.waves.first;
  }

  /** D148: the guarded spot — the crew's time runs; an attacker who stands in it long enough ends it. */
  _defendUpdate(o, dt, time) {
    const run = this.run;
    this.defendTime = Math.min(o.duration, this.defendTime + dt);
    if (time >= this.nextWaveAt && this.defendTime < o.duration - (TASKS.defend.lastWave || 8)) this._wave(o, time);
    const g = o.guard;
    for (const e of this._tagged('attacker')) {
      const inside = inRect(g, e.x, e.y), t = inside ? (this.atGuard.get(e) || 0) + dt : 0;
      this.atGuard.set(e, t);
      if (t >= (o.reachFor || 3)) { run._setDefeat('crew'); return; }
    }
    if (this.defendTime >= o.duration && o.gives) run.give(o.gives, time);
  }

  _save() {
    this.snapshot = this._snap();
    this.run.restartPoint = this.snapshot;
    this.run.events.emit('checkpoint');
  }

  /** What a restart from here needs (plain data, the moment it is taken). */
  _snap() {
    const run = this.run, p = run.player;
    return {
      kind: 'mission',
      objectiveIndex: run.objectiveIndex,
      at: [Math.round(p.x), Math.round(p.y), p.aimAngle],
      weapons: run.inventory.map((id) => [id, run.weaponStates[id].ammo, run.weaponStates[id].reserve]),
      current: run.weapon.weaponId,
      grenades: { ...run.grenades.stock },
      has: { ...run.has },
      dead: [...this.killed],
      taken: run.pickups.filter((pk) => pk.taken || pk.openedAt >= 0).map((pk) => pk.def.id),
      unlocked: run.doors.filter((d) => d.def.lock && !d.locked).map((d) => d.id),
      reinforced: run.reinforced,
      hidden: { ...this.hidden },
      activated: this.activated,
      saidRoom: this.saidRoom,
      alarm: this.alarm, // D146: ringing / cut at that moment
      inspected: [...this.inspected], // D148: the scene's spots looked at
      captured: run.enemies.filter((e) => e.captured).map((e) => e.spawnIdx), // D148: the dispatcher on his knees
      lights: this.lights ? this.lights.snap() : null,
      planted: [...this.planted], // D165: the charges left on the wagons
      forced: run.doors.filter((d) => d.forced).map((d) => d.id), // D165: the doors blown open
      upload: this.upload ? this.upload.t : null, // D210: how far the upload had got
    };
  }

  /** A fresh run continues from a restart point (Game.retryMap after a death) — exactly as it was saved. */
  applyCheckpoint(cp) {
    if (!cp || cp.kind !== 'mission') return;
    const run = this.run, p = run.player;
    this.hidden = { ...cp.hidden };
    for (const i of cp.dead) this.killed.add(i);
    run.enemies = run.enemies.filter((e) => !this.killed.has(e.spawnIdx));
    [p.x, p.y] = cp.at; p.prevX = p.x; p.prevY = p.y;
    p.aimAngle = p.bodyAngle = cp.at[2]; p.facingX = Math.cos(cp.at[2]); p.facingY = Math.sin(cp.at[2]);
    // the guns of that moment only (a fresh run carries its start loadout — what was not carried then goes)
    run.inventory = run.inventory.filter((id) => cp.weapons.some(([w]) => w === id));
    for (const [id, ammo, reserve] of cp.weapons) {
      if (!run.weaponStates[id]) run.giveWeapon(id, false);
      const w = run.weaponStates[id];
      if (w) { w.ammo = ammo; w.reserve = reserve; w.reloading = false; }
    }
    const LO = run.level.loadout || {};
    if (LO.infiniteAmmo) for (const id of run.inventory) run.weaponStates[id].reserve = Infinity; // D189: the chase's guns (a saved ∞ is no number)
    run.weapon = run.weaponStates[cp.current] || run.weaponStates[run.inventory[0]];
    run.weaponStats = run.weapon.stats;
    for (const t of Object.keys(run.grenades.stock)) run.grenades.stock[t] = cp.grenades[t] | 0;
    if (LO.fullGrenades) for (const [t, n] of Object.entries(LO.grenades || {})) run.grenades.stock[t] = Math.max(run.grenades.stock[t] | 0, n); // D189 (user): the chase — all of them again at a restart
    Object.assign(run.has, cp.has);
    for (const pk of run.pickups) if (cp.taken.includes(pk.def.id)) { pk.taken = true; pk.openedAt = 0; }
    for (const d of run.doors) if (cp.unlocked.includes(d.id)) d.locked = false;
    if (cp.reinforced) run.callReinforcements();
    run.objectiveIndex = cp.objectiveIndex;
    this.lastIndex = cp.objectiveIndex; // (its start is this restart point — not saved over at once)
    this.snapshot = cp;
    run.restartPoint = cp;
    this.saidRoom = !!cp.saidRoom;
    // D146: the alarm as it was (ringing again from the restart — its next group a moment later; cut — its panels gone)
    this.alarm = cp.alarm || null;
    if (this.alarm === 'on') { this.nextAlarmAt = (run.level.alarm || {}).first || 5; run.stats.alarm = true; }
    if (this.alarm === 'off') for (const q of run.pickups) if (q.def.task === 'alarm') q.taken = true;
    if (cp.activated) {
      const o = this.objective, pc = o && run.pickups.find((k) => k.def.id === o.activate);
      if (pc) { this.activated = true; this.holdProgress = 0; this.nextTrickleAt = o.trickle ? o.trickle.first : Infinity; }
    }
    // D148: the scene's spots seen, the dispatcher taken, the woken sniper; the objective's own enemies come again
    for (const id of cp.inspected || []) this.inspected.add(id);
    for (const d of run.doors) if ((cp.forced || []).includes(d.id)) { d.locked = false; d.forced = true; d.open = 1; d.shape.on = false; } // D165
    for (const pk of run.pickups) if ((cp.planted || []).includes(pk.def.id)) { pk.planted = true; pk.plantedAt = 0; pk.taken = true; this.planted.add(pk.def.id); if (pk.def.blast) { pk.blown = true; pk.fuseAt = Infinity; } } // D165 (D216: a blast one saved — gone off)
    for (const e of run.enemies) if ((cp.captured || []).includes(e.spawnIdx)) this.capture(e);
    for (let i = 0; i <= cp.objectiveIndex; i++) { const o = run.level.objectives[i]; for (const e of run.enemies) if (o && e.wakeOn === o.id) e.active = true; }
    for (let i = 0; i < cp.objectiveIndex; i++) { const o = run.level.objectives[i]; const c = o && o.type === 'tail' && this._tailOf(o); if (c) { c.ai.tailDone = true; this._tailGone(o, c); } } // (D176: the tail behind — Sokol already gone down)
    if (this.lights && cp.lights) this.lights.restore(cp.lights);
    // D210; D213 (the UX review: a retry after the list was published began at its last per cent — lost again at once): a
    // restart never begins past `retryCap` of the upload
    if (this.upload && Number.isFinite(cp.upload)) { const U = this.run.level.upload; this.upload.t = Math.min(cp.upload, U.duration * (U.retryCap ?? 1)); }
    this._enterObjective();
    for (const pk of run.pickups) if (pk.def.kind === 'inspect' && this.inspected.has(pk.def.id)) pk.taken = true;
    this._startObjective();
  }

  /** D148: the man to be taken alive goes down on his knees (D159: tied — his hands behind him; a restart from after it). */
  capture(e) {
    e.captured = true;
    e.tied = true;
    e.harmless = true;
    e.crouch = true;
    e.ai.mode = 'grabbed'; // (held where he is: never moved, never pushed)
    e.vx = 0; e.vy = 0;
    this.run.events.emit('captured', e);
  }
}
