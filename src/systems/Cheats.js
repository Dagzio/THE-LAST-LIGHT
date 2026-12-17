// D180 (user: a debug panel with cheats in the game scene) — the test cheats' simulation side. Only a build with
// config/constants.js CHEATS = true calls these (Game.setCheat / Game.cheat → ui/CheatPanel.js); a release never does.
// Toggles (applied before every simulation step, kept for the session): god — no damage; ammo — the magazines and the
// reserve always full, frag grenades topped up; ghost — the enemies neither see nor hear the hero (the courier's eyes,
// the searchlights too); oneShot — the hero's rounds fell anyone they hit; fast — he runs ×FAST.
// Actions (once): heal, a weapon, grenades, every enemy down, the objective skipped, a jump to it, the level won / lost.
import { WEAPONS } from '../data/weapons.js';

export const CHEAT_FLAGS = Object.freeze(['god', 'ammo', 'ghost', 'oneShot', 'fast']);
const FAST = 1.8;
const GRENADES_KEEP = 3;   // frag grenades kept in stock while `ammo` is on
const GRENADES_GIVE = 5;   // the GRENADES button

/** The toggles on the run, each simulation step (before it steps). */
export function applyCheatFlags(run, c) {
  if (!run || !c) return;
  const p = run.player;
  p.god = !!c.god;
  p.ghost = !!c.ghost;
  run.ai.ghost = !!c.ghost;
  run.projectileSystem.oneShot = !!c.oneShot;
  run.controller.speedMult = c.fast ? FAST : 1;
  if (!c.ammo) return;
  for (const id of run.inventory) {
    const w = run.weaponStates[id];
    if (!w) continue;
    const S = w.stats;
    if (w.reloading) w.reloading = false;
    w.ammo = S.magazineSize;
    if (Number.isFinite(w.reserve)) w.reserve = Math.max(w.reserve, S.reserveMax ?? S.reserve ?? S.magazineSize * 4);
  }
  const g = run.grenades;
  if ('frag' in g.stock && g.stock.frag < GRENADES_KEEP) g.add('frag', GRENADES_KEEP - g.stock.frag);
}

/** Who a "kill all" spares: the story's people (civilians, the courier, the man to protect / take alive), dummies. */
const spared = (e) => e.civilian || e.tail || e.protect || e.capture || e.captured || e.tied || e.dummy || e.bulletProof;

/** One cheat action on the run. → true if it did something. */
export function cheatAction(run, action, arg) {
  if (!run || run.over) return false;
  const p = run.player, t = run.lastTime;
  switch (action) {
    case 'heal':
      if (!p.alive) return false;
      p.hp = p.maxHp;
      return true;
    case 'weapon': {
      const W = WEAPONS[arg];
      if (!W || W.hostile || !p.alive) return false;
      run.giveWeapon(arg, true);
      return true;
    }
    case 'grenades': return run.grenades.add('frag', GRENADES_GIVE) > 0;
    case 'killAll': {
      let n = 0;
      for (const e of run.enemies) {
        if (!e.alive || spared(e)) continue;
        if (e.applyDamage(e.hp + 1, t)) { run.events.emit('kill', e, t); n++; }
      }
      return n > 0;
    }
    case 'skip': return skipObjective(run, t);
    case 'teleport': return teleportToObjective(run);
    case 'win': run._setVictory(); return true;
    case 'lose': run._setDefeat('player'); return true;
    default: return false;
  }
}

/**
 * The current objective done as if played (its own sub-task finished the way the level would: the breach blown, the
 * lights back, the charges set, the courier gone down, the man tied) — then its facts; the exit — the level won.
 */
function skipObjective(run, t) {
  const m = run.mode, o = run.objective;
  if (run.modeId === 'tutorial') { // (the training ground's lessons; the last one is the way out)
    if (!o || o.id === 'exit') { run._setVictory(); return true; }
    if (!m || !m._done) return false;
    m._done();
    return true;
  }
  if (!o) return false;
  if (o.target === 'exit') { run._setVictory(); return true; }
  const tasks = m && m.tasks;
  if (tasks) {
    tasks.timerEnd = Infinity; // (its time limit never runs out now)
    if (o.type === 'breach') { tasks._breach(o, t); return true; }
    // D213: the final choice — the first of its switches taken (the level's end: the campaign's last one is walked by skips too)
    if (o.type === 'choice') { const pk = run.pickups.find((q) => q.def.task === o.id); if (pk) { tasks._choose(pk, o, t); return true; } }
    if (o.type === 'blackout' && !tasks.blackoutDone) { tasks._afterBlackout(o, t); return true; }
    if (o.type === 'tail') { const c = tasks._tailOf(o); if (c) { c.ai.tailDone = true; tasks._tailGone(o, c); } }
    if (o.type === 'capture') { const e = tasks._captureTarget(o); if (e && e.alive && !e.captured) tasks.capture(e); }
    if (o.type === 'inspect') for (const pk of tasks._spots(o)) { pk.taken = true; tasks.inspected.add(pk.def.id); }
    if (o.type === 'plant') for (const pk of tasks._plants(o)) { pk.planted = true; pk.plantedAt = t; pk.taken = true; tasks.planted.add(pk.def.id); if (pk.def.gives) run.give(pk.def.gives, t); } // (D213: each charge's own fact too)
    if (o.type === 'hold' && o.activate) tasks.activated = true;
  }
  if (o.gives) run.give(o.gives, t);
  const key = o.done || o.target;
  if (typeof key !== 'string') return false;
  if (!run.give(key, t)) run.has[key] = true; // (a fact of the run — its own turn; else the objective's flag)
  return true;
}

/** The hero put by the objective's marker (or its stairs door, another floor's), pushed out of anything solid. */
function teleportToObjective(run) {
  const p = run.player;
  if (!p.alive || p.dodging || p.takedown || run.transit || run.chase) return false;
  const o = run.objectiveTarget({});
  if (!o || !Number.isFinite(o.x) || !Number.isFinite(o.y)) return false;
  p.x = p.prevX = o.x; p.y = p.prevY = o.y + 30; p.vx = 0; p.vy = 0;
  p.cover = null; p.peek = null; p.crouched = false;
  run.world.pushOut(p);
  return true;
}
