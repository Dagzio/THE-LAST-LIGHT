// D189 (user: "improve the hero's car model — work out its detail"): Lyra's silver sedan built in code (it was the
// level atlas' picture pulled over a hull): a lofted body (the bonnet sloping to the nose, the boot, rounded ends, a
// dark sill), the cabin on it (the windscreen and the rear window sloping, side glass between painted pillars, the
// roof with its rails and aerial) — the front passenger's window open (the hero leans out of it), bumpers, a
// grille, head / tail lights, indicators, number plates, mirrors, door gaps and handles, the bonnet's and the boot's
// shut lines, wipers, an exhaust, the wheel arches and the wheels (tyres on rims; the front pair are their own
// meshes — they turn with the wheel). Vertex colours, one shiny material that mirrors the evening sky (a small
// sky picture drawn in code: the paint's and the glass' sheen — no file): 3 draw calls, ~1 200 triangles.
// Local: x — its nose, y — up, z — its right. Units as the game's (140 long, 58 wide, 44 high).
import * as THREE from '../../lib/three.module.js';

let PAINT = 0xa9b0ba, PAINT_HI = 0xc9cfd8, PAINT_LO = 0x8d949e, PAINT_DARK = 0x4a4e55, FLANK = 0x7c838c; // (D199: a parked car's own paint — buildSedan's `paint`)
const SILVER = { base: PAINT, hi: PAINT_HI, lo: PAINT_LO, dark: PAINT_DARK, flank: FLANK };
const GLASS_HI = 0x101a26, GLASS_LO = 0x05080c, CABIN = 0x07090b;
const TRIM = 0x26282c, BLACK = 0x101113, CHROME = 0xd4d9e0, TYRE = 0x141516, RIM = 0x9aa0a9;
const LAMP = 0xfff3cf, TAIL = 0xb81414, AMBER = 0xff9a1e, PLATE = 0xeef0f2;

// the body along its length: [x, half width, its bottom, its deck (the boot / the belt / the bonnet)]
const BODY = [
  [-70, 21, 13, 24.5], [-67, 25.5, 10, 26.6], [-59, 28, 8, 27.8], [-44, 29, 8, 28.4], [-24, 29, 8, 28.8], [0, 29, 8, 28.8],
  [22, 29, 8, 28.2], [40, 29, 8, 27], [56, 28, 8, 25.4], [66, 25.5, 10, 23.4], [70, 21, 13, 21.4],
];
export const SEDAN_SIZE = { len: 140, wide: 58, high: 44 };
/** The wheels' places: [x, z] of the front pair's middles (the rear's: −x). */
export const SEDAN_WHEEL = { x: 42, z: 25.5, y: 10.5, r: 10.5 };

/** The deck's height at x (between the body's stations). */
function deckY(x) {
  for (let i = 1; i < BODY.length; i++) if (x <= BODY[i][0]) { const a = BODY[i - 1], b = BODY[i], t = (x - a[0]) / (b[0] - a[0]); return a[3] + (b[3] - a[3]) * t; }
  return BODY[BODY.length - 1][3];
}

/**
 * D222 (user: "the cars' fronts and backs square, unreal — real models, rounded, real sizes"): the body kinds of the
 * code-built car — where its cabin begins and ends (the rear window's foot XA, the roof's back X1, the middle pillar XB,
 * the roof's front X2, the windscreen's foot XC), the roof's height YR, the cabin's half width at its foot / top
 * (HB / HT), `lift` — the whole body raised (an SUV, a van: their clearance), the wheels' radius; a van's rear sides
 * and back panels (no glass). In the sedan's own units (140 long); YR is set per car from its real height.
 */
export const CAR_SHAPES = {
  sedan: {},
  hatch: { X1: -51, XA: -64.5, XB: -8, lift: 2 },
  compact: { X1: -49, XA: -64, XB: -8, X2: 12, XC: 30, lift: 2 },
  wagon: { X1: -60, XA: -67.5 },
  coupe: { X1: -27, XA: -50, XB: -4, X2: 6, XC: 29, HT: 19.5 },
  suv: { X1: -58, XA: -67, X2: 13, XC: 30, HT: 22.5, lift: 4, wheelR: 12.5 },
  van: { X1: -67, XA: -69.4, XB: 14, X2: 34, XC: 50, HB: 27.6, HT: 25.8, lift: 5, wheelR: 12, panels: true },
};
const SHAPE0 = { XA: -45, X1: -30, XB: -6, X2: 10, XC: 27, YR: 43.4, HB: 26.6, HT: 20.5, lift: 0, wheelR: SEDAN_WHEEL.r, panels: false, lightbar: false };

class Mesher {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.c = new THREE.Color(); }

  /** A triangle (its normal by its corners' order — turned to look away from `from`), a colour per corner. */
  tri(a, b, c, ca, cb, cc, from = null, normals = null) {
    let nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]);
    let ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    let nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-7) return;
    nx /= l; ny /= l; nz /= l;
    let flip = false;
    if (from) { const mx = (a[0] + b[0] + c[0]) / 3 - from[0], my = (a[1] + b[1] + c[1]) / 3 - from[1], mz = (a[2] + b[2] + c[2]) / 3 - from[2]; flip = nx * mx + ny * my + nz * mz < 0; }
    if (flip) { nx = -nx; ny = -ny; nz = -nz; }
    const order = flip ? [[a, ca, 0], [c, cc, 2], [b, cb, 1]] : [[a, ca, 0], [b, cb, 1], [c, cc, 2]];
    for (const [p, col, k] of order) {
      this.pos.push(p[0], p[1], p[2]);
      const n = normals ? normals[k] : null;
      if (n) this.nor.push(n[0], n[1], n[2]); else this.nor.push(nx, ny, nz);
      this.c.set(col); this.col.push(this.c.r, this.c.g, this.c.b);
    }
  }

  quad(a, b, c, d, ca, cb = ca, cc = ca, cd = ca, from = null) { this.tri(a, b, c, ca, cb, cc, from); this.tri(a, c, d, ca, cc, cd, from); }

  /** A box (w along x, h up, d along z) round (x, y, z). */
  box(w, h, d, x, y, z, col) {
    const x0 = x - w / 2, x1 = x + w / 2, y0 = y - h / 2, y1 = y + h / 2, z0 = z - d / 2, z1 = z + d / 2, o = [x, y, z];
    const P = (i, j, k) => [i ? x1 : x0, j ? y1 : y0, k ? z1 : z0];
    for (const f of [[P(0, 0, 0), P(0, 1, 0), P(0, 1, 1), P(0, 0, 1)], [P(1, 0, 0), P(1, 1, 0), P(1, 1, 1), P(1, 0, 1)], [P(0, 0, 0), P(1, 0, 0), P(1, 0, 1), P(0, 0, 1)],
      [P(0, 1, 0), P(1, 1, 0), P(1, 1, 1), P(0, 1, 1)], [P(0, 0, 0), P(1, 0, 0), P(1, 1, 0), P(0, 1, 0)], [P(0, 0, 1), P(1, 0, 1), P(1, 1, 1), P(0, 1, 1)]]) this.quad(f[0], f[1], f[2], f[3], col, col, col, col, o);
  }

  /** A geometry's triangles (non-indexed position / normal) in one colour. */
  add(geo, col) {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position.array, n = g.attributes.normal.array;
    this.c.set(col);
    for (let i = 0; i < p.length; i += 3) { this.pos.push(p[i], p[i + 1], p[i + 2]); this.nor.push(n[i], n[i + 1], n[i + 2]); this.col.push(this.c.r, this.c.g, this.c.b); }
    g.dispose(); if (g !== geo) geo.dispose();
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere();
    return g;
  }
}

/** A wheel round its own middle (its axle along z): the tyre, the rim's two faces, the hub (D222: `r` its radius). */
function wheelParts(M, x, y, z, r = SEDAN_WHEEL.r) {
  const k = r / SEDAN_WHEEL.r;
  M.add(new THREE.CylinderGeometry(r, r, 9, 18).rotateX(Math.PI / 2).translate(x, y, z), TYRE);
  M.add(new THREE.CylinderGeometry(6.6 * k, 6.6 * k, 9.5, 14).rotateX(Math.PI / 2).translate(x, y, z), RIM);
  M.add(new THREE.CylinderGeometry(2.2 * k, 2.2 * k, 10, 8).rotateX(Math.PI / 2).translate(x, y, z), TRIM);
  for (let n = 0; n < 5; n++) { // the spokes' gaps (dark, on both faces)
    const a = (n / 5) * Math.PI * 2, sx = Math.cos(a) * 4.3 * k, sy = Math.sin(a) * 4.3 * k;
    for (const sd of [-1, 1]) M.box(1.7 * k, 1.7 * k, 0.4, x + sx, y + sy, z + sd * 4.75, BLACK);
  }
}

/**
 * → { body: BufferGeometry, wheel: BufferGeometry (a front wheel round its own middle), material }. D199: `paint` — the body's
 * colours ({ base, hi, lo, dark, flank }: a parked car's own), `openWindow` — the front passenger's window down (Lyra's).
 */
export function buildSedan(paint = SILVER, openWindow = true) { return buildCar(paint, { openWindow }); }

/**
 * D222: a car of any body kind (CAR_SHAPES; `shape` — its numbers over the sedan's), `wheelsAll` — the front wheels in the
 * body too (a parked car). → { body, wheel, material, sky, high } (`high` — its roof's top, its own units).
 */
export function buildCar(paint = SILVER, opts = {}) {
  const S = { ...SHAPE0, ...(opts.shape || {}) }, openWindow = !!opts.openWindow, lift = S.lift || 0, WR = S.wheelR;
  PAINT = paint.base; PAINT_HI = paint.hi; PAINT_LO = paint.lo; PAINT_DARK = paint.dark; FLANK = paint.flank;
  const M = new Mesher();
  // ---- the body: rings along its length, smooth
  const ring = ([x, hw, yb, yt]) => [
    [x, yb, hw * 0.9], [x, yb + 4, hw], [x, yt - 6, hw], [x, yt - 1.5, hw * 0.96], [x, yt, hw * 0.62], [x, yt + 0.5, 0],
    [x, yt, -hw * 0.62], [x, yt - 1.5, -hw * 0.96], [x, yt - 6, -hw], [x, yb + 4, -hw], [x, yb, -hw * 0.9],
  ];
  const R = BODY.map(ring), NR = R.length, NJ = R[0].length;
  // (the sill dark, the flanks a shade down, the shoulders the paint, the deck's middle lighter: the light lies on it)
  const ringCol = [PAINT_DARK, FLANK, PAINT_LO, PAINT, PAINT, PAINT_HI, PAINT, PAINT, PAINT_LO, FLANK, PAINT_DARK];
  // smooth normals: each point's, from its neighbours along and round the ring
  const N = R.map((r, i) => r.map((p, j) => {
    const a = R[Math.max(0, i - 1)][j], b = R[Math.min(NR - 1, i + 1)][j], c = r[Math.max(0, j - 1)], d = r[Math.min(NJ - 1, j + 1)];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - c[0], vy = d[1] - c[1], vz = d[2] - c[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    if (nx * 0 + ny * (p[1] - 18) + nz * p[2] < 0) { nx = -nx; ny = -ny; nz = -nz; }
    return [nx, ny, nz];
  }));
  for (let i = 0; i + 1 < NR; i++) for (let j = 0; j + 1 < NJ; j++) {
    const a = R[i][j], b = R[i + 1][j], c = R[i + 1][j + 1], d = R[i][j + 1], from = [(a[0] + b[0]) / 2, 18, 0];
    M.tri(a, b, c, ringCol[j], ringCol[j], ringCol[j + 1], from, [N[i][j], N[i + 1][j], N[i + 1][j + 1]]);
    M.tri(a, c, d, ringCol[j], ringCol[j + 1], ringCol[j + 1], from, [N[i][j], N[i + 1][j + 1], N[i][j + 1]]);
  }
  for (const [r, sg] of [[R[0], -1], [R[NR - 1], 1]]) { // the nose's and the tail's ends
    const c = [r[0][0], (r[0][1] + r[5][1]) / 2, 0];
    for (let j = 0; j + 1 < NJ; j++) M.tri(c, r[j], r[j + 1], PAINT, ringCol[j], ringCol[j + 1], [c[0] - sg * 10, c[1], 0]);
  }
  // ---- the cabin on it
  const { XA, X1, XB, X2, XC, YR, HB, HT } = S, mid = [-8, (YR + 24) / 2, 0];
  const base = (x, s) => [x, deckY(x) - 0.4, s * HB], top = (x, s) => [x, YR, s * HT], crown = (x) => [x, YR + 0.9, 0];
  const REAR = S.panels ? PAINT_LO : GLASS_LO, REAR_HI = S.panels ? PAINT : GLASS_HI; // (D222: a van's back doors, its load sides — panels)
  for (const s of [-1, 1]) {
    M.quad(top(X1, s), top(X2, s), crown(X2), crown(X1), PAINT, PAINT, PAINT_HI, PAINT_HI, mid);      // the roof (its crown)
    M.quad(top(X2, s), [XC, deckY(XC) - 0.4, s * HB], [XC, deckY(XC) - 0.4, 0], crown(X2), GLASS_LO, GLASS_HI, GLASS_HI, GLASS_LO, mid); // the windscreen
    M.quad(top(X1, s), [XA, deckY(XA) - 0.4, s * HB], [XA, deckY(XA) - 0.4, 0], crown(X1), REAR, REAR_HI, REAR_HI, REAR, mid); // the rear window
    M.tri(base(XA, s), base(X1, s), top(X1, s), PAINT, PAINT, PAINT, mid);                                // the rear pillar
    const open = openWindow && s > 0; // (the front passenger's window: down — the hero in it)
    M.quad(base(X1, s), base(XB - 2, s), top(XB - 2, s), top(X1, s), REAR_HI, REAR_HI, REAR, REAR, mid); // the rear door's glass
    M.quad(base(XB - 2, s), base(XB + 2, s), top(XB + 2, s), top(XB - 2, s), PAINT, PAINT, PAINT, PAINT, mid);     // the middle pillar
    M.quad(base(XB + 2, s), base(X2, s), top(X2, s), top(XB + 2, s), open ? CABIN : GLASS_HI, open ? CABIN : GLASS_HI, open ? CABIN : GLASS_LO, open ? CABIN : GLASS_LO, mid);
    M.tri(base(X2, s), base(XC, s), top(X2, s), open ? CABIN : GLASS_HI, open ? CABIN : GLASS_HI, open ? CABIN : GLASS_LO, mid);
    // the windscreen's and the rear window's pillars: painted strips along their edges
    for (const [xt, xb] of [[X2, XC], [X1, XA]]) {
      const a = top(xt, s), b = [xb, deckY(xb) - 0.4, s * HB], lift = (p, k) => [p[0] + (xb > xt ? 0.25 : -0.25), p[1] + 0.3, p[2] - s * k];
      M.quad(lift(a, 0), lift(b, 0), lift(b, 2.6), lift(a, 2.2), PAINT, PAINT, PAINT, PAINT, mid);
    }
    M.box(X2 - X1 + 1, 0.5, 1.4, (X1 + X2) / 2, YR + 0.25, s * (HT - 0.2), 0x8f959d); // the roof's rail
  }
  M.add(new THREE.CylinderGeometry(0.45, 0.45, 9, 5).rotateZ(0.5).translate(-25, YR + 5, 7), BLACK); // the aerial
  // ---- the details
  for (const s of [-1, 1]) {
    M.box(2.6, 5.2, 11, 68.3, 20.6, s * 19, LAMP); M.box(2.2, 3, 3.2, 67.2, 20.8, s * 25.6, AMBER);      // head lights, indicators
    M.box(2.2, 5, 12.5, -69.2, 22.6, s * 19.5, TAIL); M.box(1.8, 2.4, 3, -68.6, 22.8, s * 26, AMBER);   // tail lights
    M.box(4.6, 3.6, 5.2, 21.5, 30.6, s * 31.2, PAINT); M.box(0.5, 2.6, 4.2, 19.1, 30.6, s * 31.2, GLASS_LO); // a mirror
    for (const x of [27.5, -5.5, -31.5]) M.box(0.7, 15, 0.35, x, 18.6, s * 29.12, PAINT_DARK);            // the doors' gaps
    for (const x of [12, -19]) M.box(3.4, 1, 0.6, x, 24.6, s * 29.3, CHROME);                            // handles
    M.box(104, 3, 0.5, -1, 9.6, s * 28.9, TRIM);                                                         // the sill
    for (const x of [SEDAN_WHEEL.x, -SEDAN_WHEEL.x]) { // the arches (dark half rounds on the sides)
      const g = new THREE.CircleGeometry(WR + 2.9, 14, 0, Math.PI);
      if (s < 0) g.rotateY(Math.PI);
      M.add(g.translate(x, SEDAN_WHEEL.y - 1, s * 29.16), BLACK);
    }
    M.box(0.8, 0.45, 15, 25.4, deckY(25.4) + 0.75, s * 9.5, BLACK);                                      // a wiper
  }
  M.box(4.4, 7, 55, 68.4, 12.4, 0, TRIM); M.box(1.2, 5.4, 22, 70.3, 19.2, 0, BLACK); M.box(1, 2.6, 30, 70.6, 10.6, 0, BLACK); // the front bumper, the grille, the intake
  M.box(0.5, 3.4, 13, 71, 14.6, 0, PLATE); M.box(0.6, 0.7, 20, 70.9, 22.2, 0, CHROME);
  M.box(4.4, 7, 55, -68.4, 12.4, 0, TRIM); M.box(0.5, 3.4, 13, -71, 16, 0, PLATE); M.box(0.6, 0.8, 24, -70.6, 26.4, 0, CHROME); // the rear bumper, its plate
  M.add(new THREE.CylinderGeometry(1.7, 1.7, 5, 8).rotateZ(Math.PI / 2).translate(-70.5, 8.6, -15), CHROME); // the exhaust
  M.box(0.7, 0.35, 52, 28.4, deckY(28.4) + 0.15, 0, PAINT_DARK);   // the bonnet's back edge (the scuttle)
  M.box(0.6, 0.35, 44, 63.5, deckY(63.5) + 0.15, 0, PAINT_DARK);   // …its front edge
  if (XA > -50) M.box(0.6, 0.35, 50, -46.5, deckY(-46.5) + 0.15, 0, PAINT_DARK); // the boot's lid (a saloon's)
  M.box(0.6, 0.35, 46, -66, deckY(-66) + 0.2, 0, PAINT_DARK);
  if (S.lightbar) { // D222: a police car's light bar across its roof (its lamps flash: render3d/LevelFx.js)
    M.box(9, 2.6, 34, -6, YR + 2.2, 0, TRIM);
    for (const s of [-1, 1]) M.box(7.4, 2.4, 13, -6, YR + 2.6, s * 8.6, 0x1d4fd8);
  }
  // D222: a body on longer legs (an SUV, a van) — all of it raised, its wheels bigger
  if (lift) for (let i = 1; i < M.pos.length; i += 3) M.pos[i] += lift;
  for (const s of [-1, 1]) {
    wheelParts(M, -SEDAN_WHEEL.x, WR, s * SEDAN_WHEEL.z, WR);                                             // the rear wheels
    if (opts.wheelsAll) wheelParts(M, SEDAN_WHEEL.x, WR, s * SEDAN_WHEEL.z, WR);                          // (parked: the front pair too)
  }
  const body = M.build();
  PAINT = SILVER.base; PAINT_HI = SILVER.hi; PAINT_LO = SILVER.lo; PAINT_DARK = SILVER.dark; FLANK = SILVER.flank; // (the module's own silver back)
  const W = new Mesher();
  wheelParts(W, 0, 0, 0, WR);
  const wheel = W.build();
  const sky = skyTexture();
  const material = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 90, specular: 0x4c525a, envMap: sky, combine: THREE.MixOperation, reflectivity: 0.12 });
  return { body, wheel, material, sky, high: YR + lift + 0.9 };
}

/**
 * D222: a car's geometry sized as a real one — `spec` { kind, paint: [base, hi, lo, dark, flank], police }, `len` / `wide` /
 * `high` in game units (1 m ≈ 30): one scale for its length and height (round wheels), its width its own; the roof put
 * where its height wants it. Its nose +x, its foot at y 0, all four wheels in it. → { geo, material, sky }.
 */
export function buildCarSized(spec, len, wide, high) {
  const k = len / SEDAN_SIZE.len, sh = { ...(CAR_SHAPES[spec.kind] || {}) };
  if (spec.police) sh.lightbar = true;
  const lift = sh.lift || 0;
  sh.YR = Math.max(lift + 30, high / k - lift - 0.9); // (its roof: the real height over the scale)
  const [base, hi, lo, dark, flank] = spec.paint;
  const r = buildCar({ base, hi, lo, dark, flank }, { shape: sh, wheelsAll: true });
  r.wheel.dispose();
  r.body.scale(k, k, wide / SEDAN_SIZE.wide);
  r.body.computeBoundingSphere();
  return { geo: r.body, material: r.material, sky: r.sky };
}

/**
 * The evening sky the car's paint and glass mirror (a small picture round it, drawn in code): blue overhead paling to
 * a warm horizon, the low sun's glow on one side, the dark ground below.
 */
function skyTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  const up = g.createLinearGradient(0, 0, 0, 64);
  up.addColorStop(0, '#4a6aa2'); up.addColorStop(0.6, '#8ea6c8'); up.addColorStop(1, '#d6ccbf');
  g.fillStyle = up; g.fillRect(0, 0, 256, 64);
  const dn = g.createLinearGradient(0, 64, 0, 128);
  dn.addColorStop(0, '#6f675e'); dn.addColorStop(0.3, '#3d3a37'); dn.addColorStop(1, '#262524');
  g.fillStyle = dn; g.fillRect(0, 64, 256, 64);
  const sun = g.createRadialGradient(70, 46, 2, 70, 46, 60);
  sun.addColorStop(0, 'rgba(255,244,214,1)'); sun.addColorStop(0.25, 'rgba(255,224,170,0.55)'); sun.addColorStop(1, 'rgba(255,214,150,0)');
  g.fillStyle = sun; g.fillRect(0, 0, 256, 80);
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
