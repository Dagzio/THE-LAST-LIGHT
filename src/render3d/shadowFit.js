// D226 (the lighting audit SC2–SC4): the sun's shadow camera fitted to what is seen — the maths alone (Renderer3D's
// _fitShadow uses it; tests/d226.test.mjs checks it).

/** Its sides in steps of `step` from `base` (units), `margin` round the floors seen, the normal offset in texels. */
export const SHADOW_FIT = { base: 64, step: 1.08, margin: 24, normalBias: 1.3 };

/**
 * The shadow camera's bounds in the light's frame (SX / SY — its right / up axes, as three's light camera builds them:
 * x = up × the sun's direction, y = that × x) for a camera `viewH` units of ground high (fov°, aspect) tilted `tilt`
 * rad from the vertical, over floors from h0 to h1: the view's corners on both floors projected (asymmetric bounds,
 * not a square round the view), the sides in steps (a smooth zoom no longer moves the texel's size every frame), the
 * middle on a whole texel each way; each axis its own texel; the normal offset in texels.
 * @returns {{left:number, right:number, bottom:number, top:number, texR:number, texU:number, normalBias:number}}
 */
export function shadowBounds(SX, SY, viewH, aspect, fovDeg, tilt, h0, h1, size) {
  const ty = Math.tan((fovDeg * Math.PI) / 360), tx = ty * aspect, d = viewH / 2 / ty, ct = Math.cos(tilt), st = Math.sin(tilt);
  let r0 = Infinity, r1 = -Infinity, u0 = Infinity, u1 = -Infinity;
  for (const nx of [-1, 1]) for (const ny of [-1, 1]) {
    // (the ray through a corner: the camera's back (0, cos, sin), right (1, 0, 0), up (0, sin, −cos); from it on a floor)
    const dx = nx * tx, dy = -ct + ny * ty * st, dz = -st - ny * ty * ct;
    for (const h of [h0, h1]) {
      const t = (h - d * ct) / dy, px = dx * t, pz = d * st + dz * t;
      const r = px * SX.x + h * SX.y + pz * SX.z, u = px * SY.x + h * SY.y + pz * SY.z;
      if (r < r0) r0 = r;
      if (r > r1) r1 = r;
      if (u < u0) u0 = u;
      if (u > u1) u1 = u;
    }
  }
  const F = SHADOW_FIT, step = (w) => F.base * F.step ** Math.ceil(Math.log(Math.max(F.base, w) / F.base) / Math.log(F.step));
  const W = step(r1 - r0 + 2 * F.margin), H = step(u1 - u0 + 2 * F.margin), texR = W / size, texU = H / size;
  const cr = Math.round((r0 + r1) / 2 / texR) * texR, cu = Math.round((u0 + u1) / 2 / texU) * texU;
  return { left: cr - W / 2, right: cr + W / 2, bottom: cu - H / 2, top: cu + H / 2, texR, texU, normalBias: F.normalBias * Math.max(texR, texU) };
}
