// D210 (BOSS_D167.md; STORY_DESIGN_D133.md levels 12–13): the bosses — Varga (the commander of Elliot's men: the
// platform's helipad, one phase) and Elliot (the lighthouse: three phases). A boss is an enemy of the level (his tag)
// fought through objectives of type 'boss' (systems/Boss.js) — one objective a phase: its start is a restart point.
// Numbers only (rule 8); what a phase does is in its objective (the level's data).
//   hp      — his health (a common enemy: 45–70; Varga ≈ six of them, Elliot ≈ twelve)
//   marks   — the fractions of his health where a phase ends (the HUD bar's ticks)
//   guard   — damage × by where the round comes from: `front` (his armour), `side`, `back`; while he is OPEN (the window
//             after his attack: reloading) the front counts ×1 too
//   turn    — × the AI's turn rate in a fight / while open: slow enough to be circled (the hero runs 95 units/s)
export const BOSSES = {
  varga: {
    nameKey: 'boss.varga',
    hp: 380,
    marks: [],
    guard: { front: 0.4, side: 1.5, back: 1.5 },
    turn: { fight: 0.3, open: 0.07 },
  },
  elliot: {
    nameKey: 'boss.elliot',
    hp: 760,
    marks: [0.65, 0.3],
    guard: { front: 0.4, side: 1.5, back: 1.5 },
    turn: { fight: 0.55, open: 0.2 },
  },
};

/**
 * The phases' own numbers (an objective of type 'boss' names its `mode`; it may override any of these):
 *   sniper — he stands up high with his rifle and sees the hero only in the light (the lighthouse's beam): his laser, the
 *            shot; `window` s after it he works the bolt — only then can he be hit (else the gallery's parapet stops it);
 *            `hint` s without a hit on him — the handler says how.
 *   hunter — the dark: he sees `thermal` units round him; knows about where the hero is every `know` s (± `err` units);
 *            after `burst` rounds he runs for another of the phase's `spots` (at least `away` from the hero) — `open`
 *            s of it he is open and does not fire. Shown only by lightning, his own muzzle flash (`flash` s), within
 *            `near` units of the hero, and for `ping.show` s every `ping.every` s (the handler talks to him: his answer
 *            gives him away).
 *   duel   — he fights as a heavy man does; reloading he stands still and is open. `grenade`: one thrown every `every`
 *            s at a hero he sees further than `min` units (its fuse `fuse` s); `dash` — at that part of his health he
 *            runs for the console and starts the upload by hand (× `boost`), open from every side.
 */
export const BOSS_MODES = {
  sniper: { window: 2.2, hint: 14 },
  hunter: { thermal: 200, know: 1.6, err: 70, burst: 8, away: 260, open: 1.3, relocate: 4.5, flash: 0.3, near: 105, ping: { every: 8, show: 2.4 } },
  duel: { grenade: { every: [6.5, 9.5], min: 100, fuse: 1.5, damage: 34 }, dash: { at: 0.1, boost: 5 } },
};
