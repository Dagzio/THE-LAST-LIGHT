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
    fuse: 5,            // D216: s from set to the blast of a charge that brings its thing down (`blast`: a relay mast)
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
  // D197 (the Alps, level 9): the guard's uniform — a run faster than `run` × his walk, his shot within `shotFor` s are
  // suspicious; an officer within `check` units fills his meter × `officer` all the same (he knows the faces)
  // (D205, user: "in the uniform running is not suspicious — only a shot, a crouch, or standing right in a guard's face
  // ~1.5 s"): `face` — that near, in front of him (within `faceCone` rad of where he looks), `faceFor` s
  disguise: { run: 0.8, shotFor: 2, check: 170, officer: 0.5, face: 46, faceCone: 0.8, faceFor: 1.5 },
  // D198 (the Alps, level 10): the lab's beams — lit `on` s, dark `off` s, each the next one `stagger` s later; a plate —
  // stepped on within `plate` units of its middle; the lockdown — the world goes on `lockdownFor` s under the failure
  lab: { laser: { on: 2.0, off: 1.6, stagger: 0.7 }, plate: 20, lockdownFor: 1.4 },
  // D198: the man led out (Mirek) — keeps within `keep` units of the hero, runs beyond `run`; his walk / run (units/s)
  escort: { keep: 70, run: 220, walkSpeed: 62, runSpeed: 92, arrive: 320 }, // (arrive: an objective's place reached with him this near)
  // D198: the villa's fire — `dps` to whoever stands in the flames (checked every `every` s; × `protectMult` for the man
  // led out), the smoke — the guards see × `smokeSight` of the hero in it
  fire: { dps: 14, every: 0.25, protectMult: 1.5, smokeSight: 0.55 },
  // D197: the pickpocket — within `reach` units of the man, outside his front (`behind` rad off his facing), E held `hold` s
  pickpocket: { reach: 34, behind: 1.9, hold: 1.1 },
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
    armor: 0.325,       // D189: the hurt he takes in the car × (its body takes the rest: twice the chasers, the wheel in his hands);
                        // D190 (user: "very hard — 35 % easier"): 0.5 → 0.325
    ram: 12,            // an SUV's ram: the car's damage…
    ramEvery: 2.5,      // …not more often than this (s)
    ramReach: 84,       // units: a swerving SUV this near the car's middle hits it (their bodies touch at ~61 side by side)
    ramShove: 210,      // units/s: the car thrown aside by it (and turned, hit on its rear / front quarter)
    catchUp: { bike: 230, suv: 160 }, // units/s over the car's speed a chaser closes in at
    sight: 760,         // units: a chaser fires at the car this near (and on the screen — D82)
    maxRiding: 7,       // chasers riding at once at most (a road's spawn waits for room) — D189: 6 → 7 (more of them)
    leftBehind: 1400,   // units: a chaser (or a wreck) this far from the car is gone
    // D189 (user: "seat him in the passenger's seat, leaning out of the window"): the hero in the front passenger's
    // window — his place in the car's frame (units: forward of its middle, to its right), his feet's height, his lean
    // out of it (rad, about the car's length); his shots come from there
    // D204 (user: "fix the hero's look in the car" — he stood beside it, all of him outside): his hips in the seat by the
    // window (`hipSide` to the right, `hip` up), his body leant out from them (`hipUp` — the hips' height in his model) —
    // his shoulders, head and arms out of the window, his legs inside under the roof; `side` — where he aims and is hit
    seat: { fwd: 4, side: 29, hipSide: 18, hip: 23, hipUp: 30, lean: 0.78 },
    // D228 (user: "he hides in the car and leans out to shoot — hidden, the rounds hit the car a quarter weaker; out, as
    // now"): out while he fires and `hold` s after his last shot — out in `out` s, back in `in` s; hidden the rounds he
    // takes × `damage` (the knocks and the rams as ever); his picture down in the car (`hipSide` / `drop`: the hips by the
    // middle of the seat, `drop` lower — under the roof)
    hide: { damage: 0.75, hold: 0.9, out: 0.22, in: 0.45, hipSide: 8, drop: 21 },
    // D212 (user: riders must sit on their bikes properly — he knelt in the seat, his legs through the frame, both
    // hands on the pistol, none near the handlebar): a chaser astride his bike. Places in the bike's own frame — units
    // for a man 56 tall: [forward of the bike's middle, up from the road, out to a side]; turns in rad.
    // render3d/humans.js `rideBike` makes the pose from them, render3d/ChaseVehicles.js `_bike` puts the handlebar and
    // the pegs where his hands and feet are (his arms are 13 long: the bar stood 32 ahead of the seat's middle)
    rider: {
      hips: [-6, 34.6],          // his hips over the seat (its top 31 up), by the tank
      lean: 0.74,                // the chest leant forward to the handlebar…
      spine: [0.3, 0.55, 0.8],   // …this part of it in the pelvis, the first and the second spine bones (a rounded back)
      foot: [-4.5, 20, 7.6],     // an ankle over its peg (under the hips: the thighs lie forward, the knees well bent)
      sole: 4.1,                 // …the peg's top this far under it
      knee: [1, 0.3, 0.3],       // the knees' way: forward, a little up and out (they hold the tank)
      toe: [1, -0.75, 0.15],     // the foot's line (ankle → toes): its sole level
      grip: [9.4, 40.4, 8.6],    // a wrist over the handlebar's grip
      palm: [1.6, 2.2],          // …the bar under the palm: forward of the wrist, below it
      elbow: [-0.3, -1, 0.75],   // the elbows' way: down and out
      // the gun hand — the one on the aim's side (the other keeps the handlebar); reloading, it is back on its grip
      aim: {
        max: 2.8,                // how far round from the bike's nose it aims (behind him — as far as he can turn)
        swap: 0.25,              // the aim this clear of his front / his back (its sine) to the other side: the gun changes hands
        rate: 10,                // 1/s: the arm raised / lowered, the aim followed
        reach: 0.95,             // of the arm's length: held out from the shoulder
        up: 1.5,                 // units: the gun's hand over the shoulder's height
      },
      twist: { gain: 0.45, max: 0.85, spine: [0.3, 0.65] }, // the chest turned to the aim: × the aim, at most; the part of it in the two spine bones below
      head: { turn: 0.85, max: 1.25, neck: 0.5, pitch: 0.1 }, // the head to the aim: × it, at most; the neck's part of the lean; the head's nod
      flinch: 0.28,              // hit: the chest jerked back up by this
    },
    // D189 (user: "free driving — a realistic car: the speed building up, slides, a light drift") / D190 (user: "it
    // drives on by itself with a dynamic speed — a real car's pick-up, gear changes, slowing; re-check its physics:
    // give it the numbers of a real car, a feel of its weight"): the car is a body on the plane with a real sedan's
    // numbers (30 units — a metre; the pulls below are units/s² — the force over its 1.45 t). The engine drives the
    // rear wheels through five gears (each: its pull by the revs, a gap in the pull while it changes); the weight
    // moves to the nose under the brakes, to the tail on the gas, off the tyres a little in a hard corner; each
    // axle's tyres hold mu × g × their share of the weight — along (the drive, the brakes) and sideways together
    // (the grip's circle): the gas in a low gear leaves the tail little sideways grip (it steps out), full brakes
    // leave the nose little (it pushes wide). The driver's foot is Lyra's (`auto…`): flat out on the straight, off
    // the gas and on the brakes before a bend by its radius; the player has the wheel (A / D; the phone's wheel),
    // the brake (S — standing: reverse), the hand brake (Space; D194: was Shift) and the gas kept down through a bend (W).
    drive: {
      // ---- the body
      len: 140, wide: 58, // units (4.7 × 1.9 m)
      wheelbase: 84,     // 2.8 m
      frontShare: 0.54,  // the weight on the front axle standing (the engine in the nose)
      cgHeight: 17,      // its weight's centre over the road (0.57 m): how much moves under the brakes / on the gas
      inertia: 1750,     // units²: its turning about its middle (a radius of 1.4 m). D190 (user: "turning it a little easier"): 2050 → 1750
      substeps: 4,
      // ---- the tyres
      g: 294,            // 9.8 m/s²
      mu: 1.12,          // their grip: an axle holds mu × g × its share of the weight (D190, user — easier turning: 1.0 → 1.12)
      rearBias: 1.06,    // the rear's × (over 1: the nose pushes wide first — a stable car)
      loadLoss: 0.1,     // the grip lost at 1 g sideways (the outer tyres overloaded)
      slipPeak: 0.12,    // rad: a tyre's slip angle at its full grip…
      slideGrip: 0.84,   // …sliding well beyond it it holds this part
      slipEps: 30,       // units/s: (the slip angle's sum at a crawl — no shiver standing)
      driveUse: 0.9,     // the drive takes this part of the rear's grip at most (more pull: the wheels spin)
      brakeFront: 0.65,  // the brakes' part on the front axle
      brakeUse: 0.6,     // …how much of that counts against the sideways grip (the anti-lock lets it steer)
      // D199 (user: "work the hand brake on Space out — so the car slides"): the rear all but free sideways under it (0.3 →
      // 0.12), the wheel kicking the tail out (`handYaw` 1/s² × the wheel, at speed), less of a stop (100 → 60) — a slide,
      // not a stop; let go, the slide is held a moment wider (`driftAfter` s at `handDrift` rad) for the counter-steer
      handGrip: 0.12,    // the rear's sideways grip under the hand brake ×
      handYaw: 2.2,      // 1/s² × the wheel: the tail kicked out
      handDrift: 0.95,   // rad: the slide's angle held after it…
      driftAfter: 0.9,   // …this many s
      // ---- the engine and its box: [the gear's top speed (units/s), its pull at the torque's peak (units/s²)]
      gears: [[105, 225], [190, 168], [285, 120], [385, 80], [480, 54]],
      torqueLow: 0.5, torquePeak: 0.62, torqueTop: 0.76, // the pull by the revs: × at idle, the revs of its peak (part of the gear), × at the red line
      shiftUp: 0.92, shiftDown: 0.6, // the revs it changes up at; down — below this part of the lower gear's top speed
      kickUp: 0.985, kickDown: 0.88, // …the same with the gas floored (W): the gear held to the red line, a kick-down
      shiftTime: 0.22,   // s without pull while it changes (the nose nods)
      revTop: 150, revPull: 130, // reverse
      engineBrake: 46,   // units/s²: off the gas at the red line in first (less by the revs and the gear)
      roll: 10,          // units/s²: rolling
      drag: 1.0e-4,      // …+ this × speed² (the air: ~23 at the top speed)
      brake: 300,        // units/s² (1 g: all the tyres have)
      handBrake: 60,     // …the hand brake's own (the rear wheels locked). D199: 100 → 60
      // D199 (user: "let it drive up onto the kerbs"): a wheel over a kerb — this part of the speed lost and a jolt; the
      // body up the kerb's height (the pavements' top, render3d/ChaseRoad.js WALK_Y) and leant to the low side
      kerbLoss: 0.035, kerbH: 4, kerbLean: 0.05,
      knockFrom: 70, knockLoss: 0.08, // D205: a lamp post / a bollard knocked down from this speed (units/s), the speed it costs
      // ---- the driver's foot (Lyra's)
      autoGrip: 0.62,    // she takes a bend at this part of the tyres' grip (D190, user — easier: 0.74 → 0.62: slower into the bends)…
      autoBrake: 190,    // …braking for it at this (units/s²)…
      autoLook: 640,     // …seeing it this far ahead (units)
      // ---- the wheel
      lock: 0.6,         // rad: the front wheels' lock at a crawl…
      lockGrip: 0.9, lockOver: 1.1, // …at speed: what this part of the grip takes + this many slip peaks (full lock — the front at its peak)
      steerRate: 3.4,    // 1/s: the wheel turned from the keys (to full lock in ~0.3 s)…
      steerBack: 5,      // …and let go
      wheelRate: 7,      // …the phone's wheel followed (it is turned by hand already)
      caster: 0.85,      // the wheel let go follows the front's own way (a slide straightens itself)
      maxDrift: 0.5,     // rad: the body's angle off its way a slide is held within…
      driftHold: 14,     // …1/s² per rad beyond it (it does not spin round by itself)…
      driftDamp: 3,      // …and its turning further out is damped (1/s)
      // ---- the body on its springs (what is seen: it leans out of a bend, dips under the brakes, sits back on the gas, nods at a gear change)
      bodyFreq: 1.45,    // Hz
      bodyDamp: 0.34,    // (under 1: it sways once before it settles)
      rollPerG: 0.085, pitchPerG: 0.06, // rad at 1 g
      // ---- the knocks
      kerbBounce: 0.12, kerbRub: 0.4, // a kerb: the speed into it given back ×, the rub along it
      carBounce: 0.12,   // a car hit: the same (heavy bodies: they crumple, hardly bounce)
      spin: 0.28,        // a knock off its middle turns it × (1 — a free body; a heavy car: less)
      hit: 0.035,        // hp per unit/s of a knock's closing speed (over `hitFrom`)
      hitFrom: 90,
      ram: 0.055,        // a chaser rammed: its hp per unit/s of the car's speed into it (× its health / 10: an SUV takes two or three good swerves)
      ramSide: 85,       // units/s: the car's own speed across the road into a chaser beside it that is a ram (less — a lane change: a shove)
      runOver: 90,       // units/s: a man on foot in the car's way goes down from this speed
      rolling: 260,      // units/s: the car's speed at a later phase's start (a restart there); the level's start — a stand
      lane: -62,         // …its place across the road there (our half's middle)
      jumpMin: 300, jumpMax: 420, // units/s: its speed over the pier's end (the ferry's deck is short)
      speedo: 0.3,       // the HUD's km/h per unit/s (the dial reads as a chase does — not the map's scale)
    },
    // units: the traffic comes in this far ahead, goes this far behind
    traffic: { ahead: 1500, behind: 900 },
    // D186: the ram (Smash Cops' lunge) — D194 (user): the nitro, on Shift / the DASH button. D195 (user: "longer, with
    // a reserve spent while held"): a tank — `tank` s of it when full, burnt while held (its push: units/s² up to the
    // top speed ×mult; the ram's hurt ×ram); a press burns `tap` s at least; let go, it fills again after `wait` s —
    // from dry to full in `refill` s (as much of the time on as before: 3 / (3 + 9) against 0.65 / 2.8); dry, it
    // lights again from `min` s in the tank. The button's ring is the tank.
    boost: { mult: 1.3, accel: 420, tank: 3, refill: 9, wait: 0.7, min: 0.75, tap: 0.45, ram: 1.9 },
  },
};
