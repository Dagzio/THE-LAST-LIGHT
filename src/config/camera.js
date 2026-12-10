// Top-down 3D camera (user decision: almost vertical with a slight tilt, follows the player, the map is not
// visible at once; visible area like the reference screenshot ≈ 750 units wide).

export const CAMERA = {
  fov: 30,               // vertical field of view, degrees (narrow → little perspective distortion)
  tilt: 24,              // degrees from the vertical (KILL LIST D78: 15 → 24 — people and furniture read better from a 3/4 view)
  minViewWidth: 750,     // world units always visible horizontally (16:9 → 750 × 422)
  minViewHeight: 422,    // world units always visible vertically (wider screens see more to the sides)
  followHalfLife: 0,     // s — smoothing of the follow (0 = rigid). D199 (user: the camera always fixed on the hero): 0.1 → 0
  edgeMargin: 90,        // how far past the map edge the camera may show (the decorative shore) — when clamped
  clampEdges: false,     // D199: the camera never stops at the map's edge (the hero always in the middle; the level's ground goes on)
  near: 20,
  far: 5000,
};

/** D74 (user decision): the mobile version sees the hero closer (≈ 1.28×) — phones are small and wide (20:9 saw
 *  937 × 422 units with the desktop numbers). The same camera otherwise.
 *  D76: +10 % closer again (586 × 330 → 533 × 300). */
export const CAMERA_TOUCH = { ...CAMERA, minViewWidth: 533, minViewHeight: 300 };
