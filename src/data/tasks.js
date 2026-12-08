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
    slowMult: 0.72,     // its top speed then
    armor: 0.5,         // D189: the hurt he takes in the car × (its body takes the rest: twice the chasers, the wheel in his hands)
    ram: 12,            // an SUV's ram: the car's damage…
    ramEvery: 2.5,      // …not more often than this (s)
    ramReach: 74,       // units: a swerving SUV this near the car's middle hits it (their bodies touch at ~61 side by side)
    ramShove: 210,      // units/s: the car thrown aside by it (and turned, hit on its rear / front quarter)
    catchUp: { bike: 230, suv: 160 }, // units/s over the car's speed a chaser closes in at
    sight: 760,         // units: a chaser fires at the car this near (and on the screen — D82)
    maxRiding: 7,       // chasers riding at once at most (a road's spawn waits for room) — D189: 6 → 7 (more of them)
    leftBehind: 1400,   // units: a chaser (or a wreck) this far from the car is gone
    // D189 (user: "seat him in the passenger's seat, leaning out of the window"): the hero in the front passenger's
    // window — his place in the car's frame (units: forward of its middle, to its right), his feet's height, his lean
    // out of it (rad, about the car's length); his shots come from there
    seat: { fwd: 4, side: 25, lift: 1, lean: 0.36 },
    // D189 (user: "free driving, no auto-driving — a realistic car: the speed building up, slides, a light drift"):
    // the car is a body on the plane (30 units — a metre): its engine pulls along its nose (the less the faster it
    // goes), its front wheels are turned (the faster, the less lock), each axle's tyres hold a sideways pull up to
    // their grip by their slip angle — beyond it they slide (the rear on the gas in a hard corner, under the hand
    // brake: the drift); the kerbs, the traffic and the chasers knock it by their closing speed (it turns hit off
    // its middle).
    drive: {
      keys: 'car',       // the keyboard: 'car' — W the gas, S the brake / reverse, A / D the wheel; 'screen' — as the phone's
                         // stick (pushed where to go: the wheel and the gas follow)
      top: 470,          // units/s (~56 km/h at the level's scale): the engine's pull is gone at this speed
      accel: 250,        // units/s²: its pull from a stand (× (1 − speed / top))
      revTop: 150, revAccel: 190, // reverse
      brake: 430,        // units/s²
      handBrake: 120,    // …the hand brake's own (the rear wheels locked)
      roll: 26,          // units/s²: rolling on, the gas let go…
      dragK: 0.1,        // …+ this × the speed
      grip: 400,         // units/s²: the sideways pull all four tyres hold together
      rearBias: 1.08,    // the rear axle's part of it × (over 1: the nose pushes wide first — a stable car)
      slipPeak: 0.12,    // rad: a tyre's slip angle at its full grip…
      slideGrip: 0.85,   // …sliding well beyond it it holds this part
      slipEps: 30,       // units/s: (the slip angle's sum at a crawl — no shiver standing)
      handGrip: 0.3,     // the rear's grip under the hand brake ×
      powerSlide: 0.32,  // the rear's grip lost to full gas at its limit (the tail steps out on the gas)
      transfer: 0.15,    // the grip moved to the front axle under full brakes (to the rear on the gas)
      lock: 0.6,         // rad: the front wheels' lock at a crawl…
      lockGrip: 0.85, lockOver: 1, // …at speed: what this part of the grip takes + this many slip peaks (full lock — the front at its peak)
      steerRate: 3.4,    // 1/s: the wheel turned from the keys (to full lock in ~0.3 s)…
      steerBack: 6,      // …and let go
      caster: 0.85,      // the wheel let go follows the front's own way (a slide straightens itself)
      pointGain: 2.4,    // the stick: the wheel's part of its lock per rad between the nose and the stick
      wheelbase: 84, inertia: 2100, // units; units² (its turning about its middle)
      substeps: 4,
      maxDrift: 0.5,     // rad: the body's angle off its way a slide is held within…
      driftHold: 14,     // …1/s² per rad beyond it (it does not spin round by itself)
      len: 140, wide: 58, // the car's body (units)
      kerbBounce: 0.2, kerbRub: 0.35, // a kerb: the speed into it given back ×, the rub along it
      carBounce: 0.2,    // a car hit: the same
      spin: 0.4,         // a knock off its middle turns it × (1 — a free body)
      hit: 0.035,        // hp per unit/s of a knock's closing speed (over `hitFrom`)
      hitFrom: 90,
      ram: 0.055,        // a chaser rammed: its hp per unit/s of the car's speed into it (× its health / 10: an SUV takes two or three good swerves)
      runOver: 90,       // units/s: a man on foot in the car's way goes down from this speed
      rolling: 260,      // units/s: the car's speed at a later phase's start (a restart there); the level's start — a stand
      lane: -62,         // …its place across the road there (our half's middle)
      jumpMin: 300, jumpMax: 420, // units/s: its speed over the pier's end (Lyra floors it; the ferry's deck is short)
    },
    // units: the traffic comes in this far ahead, goes this far behind
    traffic: { ahead: 1500, behind: 900 },
    // D186: the ram (DASH — Space / the button, Smash Cops' lunge): a burst (units/s² up to the top speed ×mult) for
    // `time` s, the ram's hurt ×ram; again in `every` s (its cooldown fills the button's ring)
    boost: { mult: 1.35, accel: 620, time: 0.65, every: 2.8, ram: 1.9 },
  },
};
