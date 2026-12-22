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

/**
 * D228: the body's numbers at x — [x, half width, bottom, deck] eased between its stations (Catmull-Rom: no corners
 * where two stations meet).
 */
function prof(x) {
  const B = BODY, n = B.length;
  x = Math.max(B[0][0], Math.min(B[n - 1][0], x));
  let i = 1;
  while (i < n - 1 && x > B[i][0]) i++;
  const p0 = B[Math.max(0, i - 2)], p1 = B[i - 1], p2 = B[i], p3 = B[Math.min(n - 1, i + 1)], L = p2[0] - p1[0] || 1, t = (x - p1[0]) / L;
  const t2 = t * t, t3 = t2 * t, out = [x];
  for (let k = 1; k < 4; k++) {
    const m1 = ((p2[k] - p0[k]) / (p2[0] - p0[0] || 1)) * L, m2 = ((p3[k] - p1[k]) / (p3[0] - p1[0] || 1)) * L;
    out.push((2 * t3 - 3 * t2 + 1) * p1[k] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[k] + (t3 - t2) * m2);
  }
  return out;
}

/** The deck's height at x (D228: on the eased body). */
function deckY(x) { return prof(x)[3]; }

/** D228: the body's stations along its length — denser at the rounded nose and tail. */
function bodyStations(n = 18) {
  const out = [];
  for (let i = 0; i <= n; i++) out.push(prof(70 * Math.sin((i / n - 0.5) * Math.PI)));
  return out;
}

/**
 * D228: the body's section from the sill up to the deck's middle: [z / half width, y / its height] — the sill tucked
 * under, the flank, its soft tumble to the shoulder, the deck's crown; and each point's shade (0 the sill's dark … 4 the
 * deck's light — the light lies on it).
 */
const BODY_SECTION = [[0.84, 0], [0.94, 0.05], [0.99, 0.14], [1, 0.3], [1, 0.56], [0.993, 0.74], [0.975, 0.85], [0.935, 0.925], [0.855, 0.975], [0.7, 1.0], [0.46, 1.016], [0.22, 1.024], [0, 1.027]];
const BODY_SHADE = [0, 0, 1, 1, 2, 2, 3, 3, 3, 3, 4, 4, 4];

/**
 * D228 (user: "more rounding, realistic"): the cabin — a loft on the deck from the rear window's foot (XA) to the
 * windscreen's (XC): its top line rising from the deck to the roof (the rear window, a little convex), the roof, falling
 * to the deck (the windscreen); each section from the belt up the side (leaning in: HB → HT) round its rounded corner to
 * the roof's crown. Its stations at the pillars' edges and its section's points at the windows' edges: each triangle one
 * kind — the roof and the pillars painted, the glass (a gradient up it), the open window dark (`openWindow`: the front
 * passenger's, Lyra's car). Smooth normals.
 */
function buildCabin(M, S, openWindow, REAR, REAR_HI, mid) {
  const { XA, X1, XB, X2, XC, YR, HB, HT } = S;
  const slope = (x, from, to) => { const y0 = deckY(from) - 0.4, t = Math.min(1, Math.max(0, (x - from) / (to - from || 1))); return y0 + (YR - y0) * Math.sin((t * Math.PI) / 2); };
  const topY = (x) => (x <= X1 ? slope(x, XA, X1) : x >= X2 ? slope(x, XC, X2) : YR);
  const xs = new Set(), span = (a, b, n) => { for (let i = 0; i <= n; i++) xs.add(+(a + ((b - a) * i) / n).toFixed(3)); };
  span(XA, X1, 4); span(X1, X1 + 1.6, 1); span(X1 + 1.6, XB - 2, 3); span(XB - 2, XB + 2, 1); span(XB + 2, X2 - 1.2, 3); span(X2 - 1.2, X2, 1); span(X2, XC, 4);
  const X = [...xs].sort((a, b) => a - b);
  const sec = X.map((x) => {
    const y0 = deckY(x) - 0.4, y1 = Math.max(y0 + 0.05, topY(x)), h = y1 - y0, k = Math.min(1, h / Math.max(1, YR - y0)), ht = HB + (HT - HB) * k, low = Math.min(1.2, h * 0.5);
    const side = [[HB, 0], [HB - 0.05, low], [ht + 0.3, Math.max(low, h - 1.6)], [ht - 0.6, h - 0.6], [ht - 2.4, h + 0.2 * k], [ht * 0.5, h + 0.75 * k], [0, h + 0.9 * k]].map(([z, y]) => [x, y0 + y, z]);
    return [...side, ...side.slice(0, -1).reverse().map(([a, b, c]) => [a, b, -c])];
  });
  const NR = sec.length, NJ = sec[0].length;
  const N = sec.map((r, i) => r.map((p, j) => {
    const a = sec[Math.max(0, i - 1)][j], b = sec[Math.min(NR - 1, i + 1)][j], c = r[Math.max(0, j - 1)], d = r[Math.min(NJ - 1, j + 1)];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - c[0], vy = d[1] - c[1], vz = d[2] - c[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    if (nx * (p[0] - mid[0]) * 0.2 + ny * (p[1] - mid[1] + 14) + nz * p[2] < 0) { nx = -nx; ny = -ny; nz = -nz; }
    return [nx, ny, nz];
  }));
  const glassAt = (y, y0, y1) => new THREE.Color(GLASS_HI).lerp(new THREE.Color(GLASS_LO), Math.min(1, Math.max(0, (y - y0) / Math.max(1, y1 - y0))));
  const kindOf = (cx, cy, cz) => {
    const az = Math.abs(cz), y0 = deckY(cx) - 0.4, y1 = topY(cx);
    if (cx > X1 + 0.5 && cx < X2 - 0.5 && cy > y1 - 0.3) return 'paint';                       // the roof
    if (cx >= X2 && az < HB - 3) return 'glass';                                               // the windscreen
    if (cx <= X1 && az < HB - 3) return 'rear';                                                // the rear window
    if (cy > y0 + 1.1 && cy < y1 - 1.5 && cx > X1 + 1.6 && cx < X2 - 1.2 && !(cx > XB - 2 && cx < XB + 2)) { // the side windows
      if (openWindow && cz > 0 && cx > XB + 2) return 'open';
      return cx < XB && S.panels ? 'paint' : 'glass';
    }
    return 'paint';
  };
  const colourOf = (kind, p) => {
    const y0 = deckY(p[0]) - 0.4, y1 = topY(p[0]);
    if (kind === 'glass') return glassAt(p[1], y0, y1);
    if (kind === 'rear') return S.panels ? REAR : glassAt(p[1], y0, y1);
    if (kind === 'open') return CABIN;
    return p[1] > y1 - 0.2 && Math.abs(p[2]) < HT - 3 ? PAINT_HI : PAINT;
  };
  const face = (a, b, c, na, nb, nc) => {
    const kind = kindOf((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3);
    // (the glass flat — a pane: its long triangles' smooth normals drew the sky's sheen across them in diagonal stripes)
    M.tri(a, b, c, colourOf(kind, a), colourOf(kind, b), colourOf(kind, c), [(a[0] + b[0] + c[0]) / 3, mid[1] - 14, 0], kind === 'paint' ? [na, nb, nc] : null);
  };
  for (let i = 0; i + 1 < NR; i++) for (let j = 0; j + 1 < NJ; j++) {
    const a = sec[i][j], b = sec[i + 1][j], c = sec[i + 1][j + 1], d = sec[i][j + 1];
    face(a, b, c, N[i][j], N[i + 1][j], N[i + 1][j + 1]);
    face(a, c, d, N[i][j], N[i + 1][j + 1], N[i][j + 1]);
  }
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

/**
 * A wheel round its own middle (its axle along z): the tyre, the rim, the hub (D222: `r` its radius). D228: rounder —
 * the tread and its shoulder (a ring a little smaller, wider), the sidewall; `side` ±1 — only its outer face (a wheel
 * in the body: its inner face is never seen from above — half its triangles), 0 — both (the front wheels' own mesh).
 */
function wheelParts(M, x, y, z, r = SEDAN_WHEEL.r, side = 0) {
  const k = r / SEDAN_WHEEL.r, faces = side ? [side] : [-1, 1];
  M.add(new THREE.CylinderGeometry(r, r, 7.4, 18, 1, true).rotateX(Math.PI / 2).translate(x, y, z), TYRE);
  M.add(new THREE.CylinderGeometry(r - 0.9 * k, r - 0.9 * k, 9, 18, 1, true).rotateX(Math.PI / 2).translate(x, y, z), TYRE);
  for (const f of faces) {
    const flip = (g) => (f < 0 ? g.rotateY(Math.PI) : g);
    M.add(flip(new THREE.RingGeometry(6.6 * k, r - 0.9 * k, 18)).translate(x, y, z + f * 4.5), TYRE);   // the sidewall
    M.add(flip(new THREE.CircleGeometry(6.6 * k, 16)).translate(x, y, z + f * 4.75), RIM);              // the rim's face
    M.add(flip(new THREE.CircleGeometry(2.2 * k, 8)).translate(x, y, z + f * 4.95), TRIM);              // the hub
    for (let n = 0; n < 5; n++) { // the spokes' gaps (dark)
      const a = (n / 5) * Math.PI * 2;
      M.add(flip(new THREE.PlaneGeometry(1.7 * k, 1.7 * k)).translate(x + Math.cos(a) * 4.3 * k, y + Math.sin(a) * 4.3 * k, z + f * 4.9), BLACK);
    }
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
  // ---- the body: rings along its length, smooth. D228 (user: "the cars too low-poly — more rounding, realistic"): its
  // stations eased between the body's numbers (Catmull-Rom, denser at the rounded ends), each ring a rounded section
  // (the sill tucked under, the flank's tumble, a soft shoulder, the deck's crown)
  const ring = ([x, hw, yb, yt]) => {
    const h = yt - yb, side = BODY_SECTION.map(([z, y]) => [x, yb + y * h, z * hw]);
    return [...side, ...side.slice(0, -1).reverse().map(([px, py, pz]) => [px, py, -pz])];
  };
  const R = bodyStations().map(ring), NR = R.length, NJ = R[0].length;
  // (the sill dark, the flanks a shade down, the shoulders the paint, the deck's middle lighter: the light lies on it)
  const half = BODY_SECTION.map((_, j) => BODY_SHADE[j]), ringCol = [...half, ...half.slice(0, -1).reverse()].map((k) => [PAINT_DARK, FLANK, PAINT_LO, PAINT, PAINT_HI][k]);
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
    const c = [r[0][0], (r[0][1] + r[(NJ - 1) >> 1][1]) / 2, 0];
    for (let j = 0; j + 1 < NJ; j++) M.tri(c, r[j], r[j + 1], PAINT, ringCol[j], ringCol[j + 1], [c[0] - sg * 10, c[1], 0]);
  }
  // ---- the cabin on it. D228: a loft too — the rear window and the windscreen curving down onto the deck, the roof's
  // corners rounded, the sides leaning in (tumblehome); its triangles each one colour (crisp glass / pillars / roof)
  const { XA, X1, XB, X2, XC, YR, HB, HT } = S, mid = [-8, (YR + 24) / 2, 0];
  const REAR = S.panels ? PAINT_LO : GLASS_LO, REAR_HI = S.panels ? PAINT : GLASS_HI; // (D222: a van's back doors, its load sides — panels)
  buildCabin(M, S, openWindow, REAR, REAR_HI, mid);
  for (const s of [-1, 1]) M.box(X2 - X1 - 3, 0.5, 1.2, (X1 + X2) / 2, YR + 0.55, s * (HT - 1.6), 0x8f959d); // the roof's rails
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
    wheelParts(M, -SEDAN_WHEEL.x, WR, s * SEDAN_WHEEL.z, WR, s);                                          // the rear wheels
    if (opts.wheelsAll) wheelParts(M, SEDAN_WHEEL.x, WR, s * SEDAN_WHEEL.z, WR, s);                       // (parked: the front pair too)
  }
  const body = M.build();
  PAINT = SILVER.base; PAINT_HI = SILVER.hi; PAINT_LO = SILVER.lo; PAINT_DARK = SILVER.dark; FLANK = SILVER.flank; // (the module's own silver back)
  const W = new Mesher();
  wheelParts(W, 0, 0, 0, WR);
  const wheel = W.build();
  const sky = skyTexture();
  // (D228, user: "work over their look too": a glossier clear coat — a tighter highlight, more of the sky in the paint)
  const material = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 120, specular: 0x5a616a, envMap: sky, combine: THREE.MixOperation, reflectivity: 0.18 });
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
