// D141 (STORY_DESIGN_D133.md §3): the story levels' sub-tasks — the defaults; a level's objective may override them.
export const TASKS = {
  search: {
    hold: 1.2,          // s of holding E (the touch button) at a spot with a white dot
    stillBelow: 12,     // units/s: moving faster than this breaks the search off (and a hit does)
    dotRange: 180,      // units (~6 m): the white dot shows within this distance of the hero
    resultFor: 1.4,     // s the "empty" / "found" note stays over the spot
  },
  hold: {
    waveWarn: 2,        // s: a wave's entry point is marked this long before it comes in
  },
  // D148 (Marseille): a scene's spot is looked at faster than a search (nothing to dig through)
  inspect: {
    hold: 0.9,
  },
  // D148: [ПРИКРЫТИЕ СВЕРХУ] — no new group in the last seconds (the crew is nearly done)
  defend: {
    lastWave: 10,
  },
  // D150: an objective's enemies through a stairs door — it swings open this long before each one steps through
  doorLead: 0.45,
  // D150 (user: the dispatcher got away the moment he reached the pier): at his boat he casts off for `cast` s — still
  // to be taken (from behind) meanwhile; on the alarm he first freezes `startle` s
  capture: {
    cast: 8,
    startle: 1.1,
  },
  // D165 (Eastern Europe, levels 4–5 — LEVELS_EE_D163.md): the new sub-tasks' defaults
  photo: {
    hold: 3,            // [НАБЛЮДЕНИЕ] s of holding E in its zone, its targets on the screen
    maxSuspicion: 0.5,  // …while nobody's meter is above this (and nobody fights)
  },
  plant: {
    hold: 2.5,          // [САБОТАЖ] s of holding E at a charge's spot
    blink: 1.1,         // s between the planted charge's flashes
  },
  timer: {
    warnAt: 10,         // [ОТХОД ПОД ТАЙМЕР] the last s — the objective's count turns red
  },
  // [ШТУРМ КОМНАТЫ] the charge on the door: its fuse, then the slow motion (game time ×scale for `real` s on screen)
  breach: {
    hold: 2,            // s of holding E to set the charge on the door
    fuse: 2,            // s from set to the blast
    scale: 0.35,        // the game's speed meanwhile
    real: 3,            // s of the screen the slow motion lasts
    damage: 60,         // the blast's damage at the door (falls off to half at `radius`)
    radius: 110,
  },
  // [СЦЕНА] the lights go out
  blackout: {
    duration: 5,        // s of the dark (the game goes on)
    dark: 0.86,         // how dark the screen goes
  },
  // deep snow (level.snow): the hero's prints, the walkers slowed, a guard checks a fresh trail
  snow: {
    slow: 0.85,         // speed in deep snow (the hero and the enemies)
    every: 24,          // units walked between two prints (a step)
    side: 5,            // units off his line (left / right foot)
    life: 40,           // s a print stays
    max: 60,            // prints at most (the oldest goes)
    look: 0.85,         // × a guard's view range: how far he notices a print
    again: 10,          // s before the same guard follows a trail again
    suspicion: 0.45,    // his meter as he goes to check (not a fight)
    scan: 0.4,          // s between the guards' looks at the prints
  },
};
