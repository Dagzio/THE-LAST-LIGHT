// Hero base stats. D79: the user's run clips are in — the speed is back at 95 (the run clip's own pace ≈ 92). While he
// shoots / aims (and a moment after) he moves × aimMoveMult: the strafe / back clips are slow, faster they would slide.

export const PLAYER = {
  radius: 15,
  maxHp: 100,
  moveSpeed: 95,            // units/s
  aimMoveMult: 0.75,        // × while shooting / aiming
  scopeMoveMult: 0.42,      // D216 (user: "let him move in the scope — a slow walk"): × of the walk with the sniper scope up (no running)
  // D82 (user request): Space = a dive roll (the user's clips). Moving: rolls where he moves; standing: where his arms
  // point. The hero travels along the clip's own path (curve: travelled fraction at every 1/13 of the roll, measured
  // from the clip's Hips — no foot sliding), cannot shoot meanwhile and is untouchable while diving / rolling.
  // D83: two rolls ("Dodge", "Dodge 2"), one picked at random (seeded) for every roll; both clips played × 1.37.
  dodge: {
    cooldown: 2.5,          // s, counted from the roll start
    variants: [
      {
        clip: 'dodge',
        duration: 0.95,         // s (the 1.3 s clip)
        distance: 105,          // units (the clip's 193 cm at the hero's size)
        curve: [0, 0.038, 0.116, 0.229, 0.374, 0.516, 0.640, 0.725, 0.795, 0.860, 0.915, 0.963, 0.992, 1],
        invulnerableFrom: 0.33, // fraction of the roll: from the dive…
        invulnerableTo: 0.8,    // …until he gets up
      },
      {
        clip: 'dodge2',
        duration: 1.1,          // s (the 1.5 s clip)
        distance: 131,          // units (242 cm)
        curve: [0, 0.092, 0.218, 0.368, 0.527, 0.686, 0.792, 0.836, 0.890, 0.924, 0.954, 0.977, 0.993, 1],
        invulnerableFrom: 0.31,
        invulnerableTo: 0.73,
      },
    ],
    // D126 (user): with the pistol only the roll over the shoulder ("Dodge"; "Dodge 2" is the long dive on both hands)
    pistolVariants: [0],
  },
  hitInvulnerability: 0.08, // s after a hit (bullets: no long i-frames)
  // D128 (user: health as in Call of Duty — no medkits): the wounds heal by themselves once he takes no damage for
  // `delay` s, `rate` HP/s back to full (100 HP: ~3.3 s); the blood frame (HUD) shows below `frameFrom` of his health,
  // full at `frameFull`
  regen: { delay: 4, rate: 30, frameFrom: 0.6, frameFull: 0.2 },
};

/** The roll variant (data) of a player's current / last roll. */
export const dodgeOf = (p) => PLAYER.dodge.variants[p && p.dodgeVariant | 0] || PLAYER.dodge.variants[0];

/** Travelled fraction of a roll (variant v) at a fraction k (0…1) of its time. */
export function dodgeTravel(k, v = PLAYER.dodge.variants[0]) {
  const c = v.curve, n = c.length - 1;
  if (!(k > 0)) return 0;
  if (k >= 1) return 1;
  const f = k * n, i = Math.floor(f), t = f - i;
  return c[i] + (c[i + 1] - c[i]) * t;
}

/**
 * Cover (D82; D83 user design): near an object one can hide behind, the COVER button (touch) / Q (PC) appears; pressed,
 * the hero steps up to it and takes cover — kneeling behind low cover (desks, counters, boxes: data/props.js cover
 * 'low'), back to it behind high cover (walls, cabinets, shelves, racks: 'high'). Chairs and small things are never
 * cover. In cover he moves only along the object (crouched / sneaking sideways) and stops at its end. Kneeling, the low
 * objects stop the enemy rounds and hide him; shooting from it (kneeling fire) exposes him for popUp s. Q / the button
 * again, pushing away from the object for a moment or a roll leaves the cover.
 */
export const COVER = {
  reach: 14,                // units between the body's edge and the object's surface: the button / Q appears
  snapTime: 0.2,            // s to step up to the object
  crouchSpeedMult: 0.45,    // × speed moving along low cover (kneeling strafe)
  sneakSpeedMult: 0.5,      // × speed moving along high cover (back to it)
  exitDot: 0.6,             // pushing away from the object this directly…
  exitHold: 0.3,            // …for this long leaves the cover
  popUp: 0.5,               // s he stays exposed after a shot from low cover
  // D110 (user): firing from low cover he stands up first, then fires; after the last shot / for a reload he sits back
  riseIn: 0.4,              // s to stand up from behind low cover (no shot before he is up)
  sitIn: 0.4,               // s to sit back down
  riseHold: 0.5,            // s he stays up after the last shot
  // D87 (user request): behind HIGH cover he can shoot only from its corner — he leans out past the edge ("Female Peek
  // And Aim"), really exposed there; away from an edge the trigger does nothing (a hint says so). Low cover: over it.
  // D90 (user): the corner is his limit — moving along, he stops when his centre is edgeStop from the end of the face
  // (his body's edge about at the corner; the model is drawn hugging the object: render3d coverHug)
  edgeStop: 13,
  edgeProbe: 16,            // units along the cover: no cover there (or only its corner) → he stands at an edge
  peekOut: 24,              // units he leans out past the edge (his body clears the corner — and can be hit)
  frontDot: 0.34,           // D105: from the cover spot he fires only at an aim this far in front (cos ≥ 0.34: ≤ 70° off)
  clearShot: 70,            // D100: in high cover he fires only if this much of the line to the aim is free of walls
  peekIn: 0.34,             // s to lean out / back (D97, user: 0.16 was a jerk)
  peekHold: 0.45,           // s he stays out after the last shot
  edgeHintEvery: 1.5,       // s between the "move to the edge" hints
};

/**
 * Muzzle of each gun in the hero's frame with the aim pose: f forward, s right, h height (game units). Measured from
 * the user's model + the aim poses (render3d/humans.js HumanTemplate.muzzle, gun lengths of data/humanModels.js),
 * so the bullets start where the renderer draws the barrel tip. Enemies use the same table.
 */
export const MUZZLE = {
  pistol: { f: 15, s: 6.6, h: 41.4 },  // D80: real-size guns held at their grips (Pistol Idle pose)
  smg: { f: 17.7, s: 7.2, h: 40.5 },   // standing Firing Rifle pose
  rifle: { f: 24, s: 7.2, h: 41.7 },   // (enemies' rifles)
};
export const muzzleOf = (gun) => MUZZLE[gun] || MUZZLE.pistol;
/** D110: the height the rounds fly at (≈ the muzzles above) — the mouse aim and its reticle use this plane. */
export const AIM_HEIGHT = 41;

/**
 * D82: the barrel runs beside the body's centre (mz.s to the right), so a body turned straight at the aim point would
 * aim the gun past it. The body turns left by this angle: the barrel line then goes through the aim point at distance d.
 */
export function barrelOffsetAngle(mz, d) {
  if (!(d > 1)) return 0;
  const k = mz.s / d;
  return Math.asin(k > 0.5 ? 0.5 : k < -0.5 ? -0.5 : k);
}

/**
 * D76 (kept): the hero walks front first — the body faces the movement direction and turns to the aim while shooting /
 * aiming a grenade (and a moment after the last shot); standing, he faces the aim. alwaysAimMouse — D82 option (off):
 * with a mouse the body would face the reticle even while walking.
 */
export const FACING = {
  aimHold: 0.6,             // s the body keeps facing the aim after the trigger is let go
  alwaysAimMouse: true,     // D85 (user request): with a mouse the hero faces the cursor while moving too (strafe / back legs)
};

/** D74 / D75 (kept): the mobile version aims and shoots by itself at the nearest visible enemy on the screen. */
export const AUTO_AIM = {
  rangeFactor: 0.9,
  switchRatio: 0.7,
  lineOfSight: true,
  // D108 (user: it locked enemies still off the screen — the feet point 12 px inside, the body out / under the HUD): a
  // new lock only with the whole body (feet and head) inside the screen by this part of its width / height; a locked
  // target is kept until its body leaves the screen by keepInset (no flicker at the border)
  viewInsetX: 0.08,
  viewInsetY: 0.1,
  keepInset: 0.02,
  bodyHeight: 56,           // units: the head point checked with the feet
};

/** Interaction (crates, pickups) and the hero's own noise. */
export const INTERACT = {
  radius: 46,               // units from the hero's centre to a crate's centre (E / the touch button)
  pickupRadius: 30,         // key card, drive, intel: picked up by walking over them (D128: no medkits)
};

/** D150: through a stairs door (core/MissionRun.js useStairs) — s of the fade to black, the black, the fade back; the walk's pace. */
export const TRANSIT = { out: 0.42, hold: 0.12, in: 0.55, walk: 0.55 };
/**
 * D150 / D152: a stairs door's leaf (a lift's doors) once opened (run.doorOpen) — swings open in `open` s, stands open
 * till `hold` s, shuts in `shut` s (render3d/Renderer3D.js draws it, D206: platform/DoorAudio.js times its sounds by it).
 */
export const DOOR_SWING = { open: 0.35, hold: 1.5, shut: 0.18 };
/**
 * D152 (user: the hero leaving through a door in a fight — they come after him, one, sometimes two, with a pause; never
 * more than two through at once — the next waits till one of them is down): the enemies of his floor who know of him
 * (combat / alert / search), nearest the door first, at most `max`; the first `first` s after his arrival, the next
 * `gap` s after, with `pair` chance a second right behind (`pairGap` s); `maxIn` alive through the door at once, a
 * pause `after` s once one of them falls.
 */
export const FOLLOW = { max: 4, first: [1.2, 2.2], gap: [1.8, 3.2], pair: 0.3, pairGap: 0.7, maxIn: 2, after: 1.5, doorLead: 0.45 };
