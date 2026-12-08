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
  // D176 [СЛЕЖКА] (Istanbul, level 6): the courier walks his way; the hero keeps him in sight and out of his eyes
  tail: {
    far: 540,           // units (18 m): further than this — he is lost from view (QA D176: more forgiving than his eyes)
    lose: 10,           // s lost from view (too far / a wall between) → failure 'tailLost'
    range: 420,         // units: how far the courier's own eyes reach
    fov: 110,           // ° of his eyes
    near: 180,          // units (6 m): seen nearer than this — his meter rises fast
    see: 0.55,          // his meter /s while he sees the hero (further than `near`)
    seeNear: 1.6,       // …nearer than `near`
    running: 1.5,       // × while the hero runs (a hurrying man is noticed)
    feel: 110,          // units: right behind him he feels someone (no eyes needed)…
    feelRate: 0.35,     // …this /s
    fade: 0.18,         // his meter /s back down while he sees nothing
    crowd: 18,          // units: a passer-by this close to his line of sight hides the hero behind him
    glance: [7, 12],    // s between his looks back over his shoulder while walking…
    glanceFor: 1.4,     // …each this long (he stops to look)
    speed: 34,          // his walk (units/s)
  },
  // D176: ankle-deep water (level.water: rects minus the walkways): the walkers slowed, every step heard
  water: {
    slow: 0.82,         // speed in the water (the hero and the enemies)
    step: 0.42,         // s between two splashes of a walking hero
    walk: 230,          // units: a walking step heard this far…
    run: 360,           // …a running one
    sneak: 150,         // …a sneaking one (slow, but the water still talks)
  },
  // D177 (Istanbul, level 8 — the chase): Lyra's car; its health is the hero's (the HUD's bar)
  chase: {
    smoke: 0.75,        // part of the health below which the car smokes…
    fire: 0.5,          // …burns…
    slow: 0.25,         // …and loses speed
    slowMult: 0.65,     // its speed then
    accel: 1.6,         // 1/s: how fast the car takes its road's speed
    ram: 12,            // an SUV's ram: the car's damage…
    ramEvery: 2.5,      // …not more often than this (s)
    ramReach: 64,       // units: a swerving SUV this near the car hits it
    catchUp: { bike: 230, suv: 160 }, // units/s over the car's speed a chaser closes in at
    sight: 760,         // units: a chaser fires at the car this near (and on the screen — D82)
    ride: 26,           // the hero's height in the sunroof (presentation)
    maxRiding: 6,       // chasers riding at once at most (a road's spawn waits for room)
    leftBehind: 1400,   // units: a chaser (or a wreck) this far from the car is gone
    // D186 (user: "the driving physics as in Smash Cops" — on rails, but driven): the stick / keys steer across the road
    // and work the throttle (Lyra keeps her lane plan when they are let go); the tyres' grip, the slide, the knocks
    drive: {
      steer: 330,        // units/s: the sideways speed the stick asks for (full)
      grip: 820,         // units/s²: the sideways pull the tyres hold…
      slideGrip: 560,    // …while sliding
      cornerGrip: 0.29,  // a corner's pull beyond this part of the grip slides the car outward (a hairpin at ~290 units/s: the
                         // road's 250 holds, the gas drifts it)
      drift: 0.0035,     // rad of the body's drift per unit/s² of that excess
      boost: 0.32,       // the stick forward: the road's speed × (1 + this)
      brakeTo: 0.5,      // the stick back: down to the road's speed × this
      accel: 300, brake: 760, // units/s²
      edge: 34,          // the car's half width + a little: how near the road's edge it comes
      bounce: 0.38,      // a kerb hit: the sideways speed back ×
      scrape: 0.93,      // …the speed ×
      maxDrift: 0.62,    // rad: the body's angle off its way in a slide at most
      len: 140, wide: 58, // the car's body (units)
      hit: 0.035,        // hp per unit/s of a knock's closing speed (over `hitFrom`)
      hitFrom: 90,
      ram: 0.11,         // a chaser rammed: its hp per unit/s of the closing speed
      lyraSteer: 3.2,    // 1/s: Lyra's pull back to her lane plan
    },
    // units: the traffic comes in this far ahead, goes this far behind; a knocked car's share of the push
    traffic: { ahead: 1500, behind: 900, kick: 0.9 },
    // D186: the ram (DASH — Space / the button, Smash Cops' lunge): the speed ×mult (units/s² to it) for `time` s, the ram's
    // hurt ×ram; again in `every` s (its cooldown fills the button's ring)
    boost: { mult: 1.65, accel: 900, time: 0.65, every: 2.8, ram: 1.9 },
  },
};
