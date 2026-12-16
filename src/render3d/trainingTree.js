// D120 → D122 (user: the training ground's tree — the new textures in NEW/tutorial/new sprites/TREE; the crown "worked out
// carefully, real-looking from every side"; the user's crown model TREE.glb is too heavy as it is): the tree as a real
// low-poly model —
//   - the crown: the user's crown model, its foliage thinned offline (tools/build-tree-crown.mjs → tree_crown.bin:
//     ~1 600 of its 11 073 leaves, each as one quad, picked evenly through the crown and grown to keep it as dense), every leaf with the
//     leaf picture of the user's tree atlas and its own tint; foliage lighting (each leaf lit by where it is in the crown
//     — no black backs) — real leaves in 3D from every side, no projected pictures;
//   - the trunk: a tapered cylinder with the atlas bark wrapped round it, a root flare, five limbs up into the crown.
// All the crowns are ONE instanced mesh (the same model, each tree turned and sized a little differently — seeded by its
// spot), all the trunks one mesh. Presentation only — the collision stays in data/props.js.
import * as THREE from '../../lib/three.module.js';
import { TREE_ATLAS as T } from '../data/treeAtlas.js';
import { PROP_MODELS } from '../data/propModels.js';
import { PROP_TYPES } from '../data/props.js';

const HEIGHT = 150;            // units: the tree's height (as before)
const CROWN_ONE = 24;    // D213: up to this many trees — one mesh
const CROWN_BLOCK = 900; // …more: a mesh per block of the map this wide (units)
const CROWN_FILE = 'assets/models/props/tree_crown.bin';
const CROWN_Y = 1.49;          // m: the crown model's origin above the ground (its leaves start at the trunk's top, 1.79 m)
const BARK_LIGHT = 1.9;        // vertex colour of the bark (the tile is dark, the crown shades it)
const LEAF_LIGHT = 1.22;       // …and of the leaves (× their own tint)
const LEAF_WARM = [2.6, 1.15, 0.75]; // D123: the leaves' tone (r, g, b ×) — the yellow-green of the ground's grass
let crownGeo = null, crownLoad = null, barkMat = null, leafMat = null;

function texture() {
  const t = new THREE.TextureLoader().load(T.file);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function materials() {
  if (!barkMat) {
    const t = texture();
    barkMat = new THREE.MeshLambertMaterial({ map: t, vertexColors: true });
    leafMat = new THREE.MeshLambertMaterial({ map: t, vertexColors: true, alphaTest: 0.45, side: THREE.DoubleSide });
    // foliage: both sides of a leaf lit alike (the normal is the leaf's place in the crown, never flipped for its back)
    leafMat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize( vNormal );'); };
  }
  return { barkMat, leafMat };
}

/** Loads the crown (once; a missing file leaves the trees with their trunks only). */
export function preloadTreeCrown() {
  if (!crownLoad) {
    crownLoad = fetch(CROWN_FILE).then((r) => (r.ok ? r.arrayBuffer() : null)).then((b) => { if (b) crownGeo = crownGeometry(b); }).catch(() => null);
  }
  return crownLoad;
}

/** tree_crown.bin → a geometry (metres): the leaves on the atlas' leaf tile, tinted, with foliage normals. */
function crownGeometry(buf) {
  const dv = new DataView(buf), n = dv.getUint32(0, true);
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), UV = new Float32Array(n * 2), CL = new Float32Array(n * 3);
  const [u0, v0, u1, v1] = T.tiles.leaf_upper.uv;
  let o = 4;
  let cx = 0, cy = 0, cz = 0;
  for (let i = 0; i < n; i++) {
    for (let d = 0; d < 3; d++) P[i * 3 + d] = dv.getFloat32(o + d * 4, true);
    for (let d = 0; d < 3; d++) N[i * 3 + d] = dv.getFloat32(o + 12 + d * 4, true);
    const gu = dv.getFloat32(o + 24, true), gv = dv.getFloat32(o + 28, true);
    UV[i * 2] = u0 + (u1 - u0) * gu; UV[i * 2 + 1] = v1 - (v1 - v0) * gv; // (glTF uv: v down)
    for (let d = 0; d < 3; d++) CL[i * 3 + d] = (dv.getUint8(o + 32 + d) / 255) * LEAF_LIGHT;
    cx += P[i * 3]; cy += P[i * 3 + 1]; cz += P[i * 3 + 2];
    o += 36;
  }
  cx /= n; cy /= n; cz /= n;
  // light and colour by the leaf's place (the reference: sunlit yellow-green tips, a shaded inside): higher and further
  // out → lighter and warmer; low and inner → darker
  let ymin = Infinity, ymax = -Infinity, rmax = 0;
  for (let i = 0; i < n; i++) { ymin = Math.min(ymin, P[i * 3 + 1]); ymax = Math.max(ymax, P[i * 3 + 1]); rmax = Math.max(rmax, Math.hypot(P[i * 3] - cx, P[i * 3 + 2] - cz)); }
  for (let i = 0; i < n; i++) {
    const h = (P[i * 3 + 1] - ymin) / (ymax - ymin || 1), out = Math.min(1, Math.hypot(P[i * 3] - cx, P[i * 3 + 2] - cz) / (rmax || 1));
    // D123 (user: more yellow, a tone of sunlight, like the grass and the bushes): the whole crown warmed to their
    // yellow-green, the sunlit top and rim warmer still
    const k = 0.62 + 0.55 * h + 0.3 * out, warm = Math.max(0, h * 0.8 + out * 0.6 - 0.45);
    CL[i * 3] *= k * LEAF_WARM[0] * (1 + warm * 0.9); CL[i * 3 + 1] *= k * LEAF_WARM[1] * (1 + warm * 0.28); CL[i * 3 + 2] *= k * LEAF_WARM[2] * (1 - warm * 0.35);
  }
  // foliage normals: the leaf's own, bent towards where it sits in the crown (out and up) — the crown lit as a volume
  for (let i = 0; i < n; i++) {
    const rx = P[i * 3] - cx, ry = (P[i * 3 + 1] - cy) * 0.8, rz = P[i * 3 + 2] - cz, rl = Math.hypot(rx, ry, rz) || 1;
    const nx = N[i * 3] * 0.25 + (rx / rl) * 0.6, ny = Math.abs(N[i * 3 + 1]) * 0.25 + (ry / rl) * 0.6 + 0.55, nz = N[i * 3 + 2] * 0.25 + (rz / rl) * 0.6;
    const l = Math.hypot(nx, ny, nz) || 1;
    N[i * 3] = nx / l; N[i * 3 + 1] = ny / l; N[i * 3 + 2] = nz / l;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(UV, 2));
  g.setAttribute('color', new THREE.BufferAttribute(CL, 3));
  g.translate(0, CROWN_Y, 0);
  g.computeBoundingSphere();
  return g;
}

/** A tapered limb from A to B (game units), the bark wrapped round it. */
function limb(A, B, r0, r1, out, seg = 9) {
  const len = A.distanceTo(B);
  const g = new THREE.CylinderGeometry(r1, r0, len, seg, 3, true).toNonIndexed();
  const [bu0, bv0, bu1, bv1] = T.tiles.bark_trunk.uv;
  const uv = g.attributes.uv, p = g.attributes.position;
  for (let i = 0; i < uv.count; i++) {
    const su = uv.getX(i), tv = Math.min(1, Math.max(0, (p.getY(i) + len / 2) / len)); // (the tile once round, along it)
    uv.setXY(i, bu0 + (bu1 - bu0) * (0.03 + 0.94 * su), bv0 + (bv1 - bv0) * (0.03 + 0.94 * tv));
  }
  g.translate(0, len / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
  g.translate(A.x, A.y, A.z);
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(BARK_LIGHT), 3));
  out.push(g);
}

/** The trunk of one tree (its foot at the origin; game frame, units), `s` units per metre. */
function trunkFaces(s, rnd, out) {
  const V = (x, y, z) => new THREE.Vector3(x * s, y * s, z * s); // (glTF / game frame: y up)
  limb(V(0, -0.05, 0), V(0, 0.5, 0), 0.36 * s, 0.19 * s, out, 10);   // the root flare
  limb(V(0, 0.45, 0), V(0.05, 2.9, 0.05), 0.19 * s, 0.1 * s, out);    // the trunk, into the crown
  for (let k = 0; k < 5; k++) {                                      // five limbs spreading up into the crown
    const a = (k / 5) * Math.PI * 2 + rnd() * 0.7, y0 = 2.0 + k * 0.22;
    limb(V(0.03, y0, 0.03), V(Math.cos(a) * 1.5, y0 + 1.1 + rnd() * 0.4, Math.sin(a) * 1.4), 0.075 * s, 0.03 * s, out, 6);
  }
}

/** A small seeded random for one tree (−0.5 … 0.5), the same every load. */
function treeRandom(p) {
  let h = (Math.imul(Math.round(p.x * 19) ^ Math.imul(Math.round(p.y * 7), 0x9e3779b1), 0x85ebca6b) >>> 0) || 3;
  return () => { h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0; return h / 4294967296 - 0.5; };
}

// ---------------------------------------------------------------------------------------------------------------------
// D199 (user: "the flat trees look awful in every level — use our model or make similar ones in each level's style"):
// the levels' trees as real low-poly 3D, built in code and drawn as ONE instanced mesh per kind (each tree turned and
// sized a little differently, seeded by its spot):
//   - conifer — tiers of branches round a trunk (the fir / the pine / the spruce of the references): each tier a cone
//     with a ragged rim (the branch tips out and down), the needles' greens, the snow on the tiers' tops (`snow`);
//   - cypress — a slim column of foliage, its clumps bulging (Istanbul's gardens);
//   - bare — a winter sapling: a slim trunk, its limbs and twigs (the plant's field);
//   - crown — our tree (the training ground's crown model) at the kind's size and tint (the residence's garden);
//   - D200: bush — a leafy clump (snow on its top, flowers dotted in); shrub — bare stems from its foot; grass — a tuft.
// Sizes: the prop's catalogue (data/props.js w / h). Vertex colours only (no textures) — the stylised low-poly look of the
// level atlases. Collision stays in data/props.js.
const CONIFER_DEF = { tiers: 7, seg: 11, snow: 0.6, dark: 0x22382b, green: 0x36593f, tip: 0x4c7a55, snowCol: 0xe4ecf2, bark: 0x4a3426, lift: 0.16 };

const _c = new THREE.Color(), _c2 = new THREE.Color();
const mix = (a, b, k) => _c.set(a).lerp(_c2.set(b), Math.max(0, Math.min(1, k)));

/** A conifer's geometry (game units; foot at the origin): height H, radius R; vertex colours. */
function coniferGeometry(H, R, o, rnd) {
  const pos = [], col = [];
  const tri = (a, b, c, ca, cb, cc) => { pos.push(...a, ...b, ...c); col.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b); };
  // the trunk (6 sides, up into the tiers)
  const tr = Math.max(1.6, R * 0.09), th = H * 0.62, bark = new THREE.Color(o.bark);
  for (let i = 0; i < 6; i++) {
    const a0 = (i / 6) * Math.PI * 2, a1 = ((i + 1) / 6) * Math.PI * 2;
    const p0 = [Math.cos(a0) * tr, 0, Math.sin(a0) * tr], p1 = [Math.cos(a1) * tr, 0, Math.sin(a1) * tr];
    const q0 = [Math.cos(a0) * tr * 0.5, th, Math.sin(a0) * tr * 0.5], q1 = [Math.cos(a1) * tr * 0.5, th, Math.sin(a1) * tr * 0.5];
    const k = 0.75 + 0.35 * Math.cos(a0 - 0.8);
    const cb = bark.clone().multiplyScalar(k);
    tri(p0, q0, p1, cb, cb, cb); tri(p1, q0, q1, cb, cb, cb);
  }
  // the tiers: from the lowest (widest) up to the top
  const n = o.tiers, base = H * o.lift;
  for (let t = 0; t < n; t++) {
    const u = t / (n - 1);                                      // 0 the lowest … 1 the top
    const y0 = base + (H - base) * 0.92 * Math.pow(u, 0.92);    // the tier's rim height
    const r = R * Math.pow(1 - u * 0.93, 1.05) * (0.94 + 0.12 * (rnd() + 0.5));
    const h = (H - base) * (0.26 - 0.1 * u);                    // its cone's rise
    const apex = [0, Math.min(H, y0 + h), 0];
    const seg = Math.max(7, Math.round(o.seg * (0.75 + 0.35 * (1 - u))));
    const off = rnd() * Math.PI;
    const rim = [];
    for (let i = 0; i < seg * 2; i++) {
      const a = off + (i / (seg * 2)) * Math.PI * 2, tipK = i % 2 === 0;
      const rr = r * (tipK ? 1 : 0.7) * (0.92 + 0.16 * (rnd() + 0.5));
      const dy = tipK ? -h * 0.18 : h * 0.06;                  // the tips droop, the gaps between them lie higher
      rim.push([Math.cos(a) * rr, y0 + dy, Math.sin(a) * rr, tipK]);
    }
    for (let i = 0; i < rim.length; i++) {
      const A = rim[i], B = rim[(i + 1) % rim.length];
      // the tier's top: snow lies on it (whiter towards the trunk and on the upper tiers), green at the tips
      const snowA = o.snow * (A[3] ? 0.35 : 0.85) * (0.75 + 0.5 * (rnd() + 0.5)), snowB = o.snow * (B[3] ? 0.35 : 0.85) * (0.75 + 0.5 * (rnd() + 0.5));
      const ca = mix(A[3] ? o.tip : o.green, o.snowCol, snowA).clone(), cb = mix(B[3] ? o.tip : o.green, o.snowCol, snowB).clone();
      const cApex = mix(o.green, o.snowCol, o.snow * 0.9).clone().multiplyScalar(0.92 + 0.1 * u);
      tri([A[0], A[1], A[2]], apex, [B[0], B[1], B[2]], ca, cApex, cb);
      // its underside, back in to the trunk (dark — seen from the low camera at the near side)
      const inner = [A[0] * 0.25, A[1] + h * 0.22, A[2] * 0.25], innerB = [B[0] * 0.25, B[1] + h * 0.22, B[2] * 0.25];
      const dk = _c.set(o.dark).clone();
      tri([A[0], A[1], A[2]], [B[0], B[1], B[2]], inner, dk, dk, dk);
      tri([B[0], B[1], B[2]], innerB, inner, dk, dk, dk);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** A cypress: a slim column of foliage (a lathe of bulging clumps), H tall, R wide. */
function cypressGeometry(H, R, o, rnd) {
  const rings = 14, seg = 10, pos = [], col = [];
  const P = [];
  const trunkH = H * 0.06;
  for (let j = 0; j <= rings; j++) {
    const v = j / rings, y = trunkH + (H - trunkH) * v;
    const prof = Math.pow(Math.sin(Math.PI * Math.min(1, v * 0.92 + 0.04)), 0.55) * (1 - 0.35 * v);
    const row = [];
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2 + j * 0.31, r = R * prof * (0.82 + 0.3 * (rnd() + 0.5));
      row.push([Math.cos(a) * r, y + (rnd() * 0.04) * H, Math.sin(a) * r]);
    }
    P.push(row);
  }
  const C = (j, i) => { const k = 0.7 + 0.45 * (j / rings) + 0.25 * (rnd() + 0.5); return mix(o.dark, o.tip, k * 0.7).clone(); };
  for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) {
    const a = P[j][i], b = P[j][(i + 1) % seg], c = P[j + 1][i], d = P[j + 1][(i + 1) % seg];
    const ca = C(j, i), cb = C(j, i + 1), cc = C(j + 1, i), cd = C(j + 1, i + 1);
    pos.push(...a, ...c, ...b, ...b, ...c, ...d);
    for (const q of [ca, cc, cb, cb, cc, cd]) col.push(q.r, q.g, q.b);
  }
  // the cap and the short trunk
  const top = [0, H, 0], ct = mix(o.tip, o.tip, 0).clone();
  for (let i = 0; i < seg; i++) { const a = P[rings][i], b = P[rings][(i + 1) % seg]; pos.push(...a, ...b, ...top); for (let k = 0; k < 3; k++) col.push(ct.r, ct.g, ct.b); }
  const bark = new THREE.Color(o.bark), tr = R * 0.12;
  for (let i = 0; i < 5; i++) {
    const a0 = (i / 5) * Math.PI * 2, a1 = ((i + 1) / 5) * Math.PI * 2;
    const p0 = [Math.cos(a0) * tr, 0, Math.sin(a0) * tr], p1 = [Math.cos(a1) * tr, 0, Math.sin(a1) * tr], q0 = [p0[0], trunkH * 1.6, p0[2]], q1 = [p1[0], trunkH * 1.6, p1[2]];
    pos.push(...p0, ...q0, ...p1, ...p1, ...q0, ...q1); for (let k = 0; k < 6; k++) col.push(bark.r, bark.g, bark.b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** A bare winter sapling: a slim trunk, its limbs and their twigs (tapered 5-sided tubes), H tall. */
function bareGeometry(H, R, o, rnd) {
  const pos = [], col = [], bark = new THREE.Color(o.bark), light = new THREE.Color(o.tip);
  const tube = tubeAdder(pos, col);
  const tr = Math.max(1.1, H * 0.022);
  tube([0, 0, 0], [0, H * 0.96, 0], tr, tr * 0.25, light);
  const limbs = 7;
  for (let k = 0; k < limbs; k++) {
    const y = H * (0.32 + 0.55 * (k / limbs)) + rnd() * H * 0.05, a = (k / limbs) * Math.PI * 2 * 1.618 + rnd(), L = R * (1.15 - 0.55 * (k / limbs));
    const B = [Math.cos(a) * L, y + L * (0.65 + 0.3 * rnd()), Math.sin(a) * L];
    tube([0, y, 0], B, tr * 0.45, tr * 0.12, bark);
    for (let s = 0; s < 2; s++) { // two twigs off it
      const f = 0.45 + 0.3 * s, P = [B[0] * f, y + (B[1] - y) * f, B[2] * f], b2 = a + (s ? 0.7 : -0.7);
      tube(P, [P[0] + Math.cos(b2) * L * 0.4, P[1] + L * 0.35, P[2] + Math.sin(b2) * L * 0.4], tr * 0.18, tr * 0.06, bark);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** A tapered 5-sided tube from A to B (radii r0 → r1) into pos / col (D200: shared by the bare kinds). */
function tubeAdder(pos, col) {
  return (A, B, r0, r1, c) => {
    const d = new THREE.Vector3(B[0] - A[0], B[1] - A[1], B[2] - A[2]), L = d.length();
    if (L < 1e-3) return;
    d.normalize();
    const u = Math.abs(d.y) < 0.9 ? new THREE.Vector3(0, 1, 0).cross(d).normalize() : new THREE.Vector3(1, 0, 0).cross(d).normalize(), w = d.clone().cross(u);
    const ring = (P, r) => { const o5 = []; for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; o5.push([P[0] + (u.x * Math.cos(a) + w.x * Math.sin(a)) * r, P[1] + (u.y * Math.cos(a) + w.y * Math.sin(a)) * r, P[2] + (u.z * Math.cos(a) + w.z * Math.sin(a)) * r]); } return o5; };
    const a = ring(A, r0), b = ring(B, r1);
    for (let i = 0; i < 5; i++) {
      const j = (i + 1) % 5, k = 0.75 + 0.3 * Math.cos((i / 5) * Math.PI * 2);
      const cc = c.clone().multiplyScalar(k);
      pos.push(...a[i], ...b[i], ...a[j], ...a[j], ...b[i], ...b[j]);
      for (let q = 0; q < 6; q++) col.push(cc.r, cc.g, cc.b);
    }
  };
}

/** A stable 0…1 hash of a point (the same for a vertex shared by two faces — no cracks where it is jittered). */
const hash3 = (x, y, z) => { const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return s - Math.floor(s); };

/**
 * D200 (the audit: the shrubs, the bushes, the grass were flat cards too): a leafy bush — clumps of jittered low-poly
 * balls round a middle one, darker inside / below, lighter on top; `snow` whitens the tops (the Alps, the mansion's
 * garden), `flower` dots some faces in its colour (the residence's flowering shrubs). H tall, R wide.
 */
function bushGeometry(H, R, o, rnd) {
  const pos = [], col = [], dark = new THREE.Color(o.dark), tip = new THREE.Color(o.tip), snowC = new THREE.Color(o.snowCol);
  const flower = o.flower != null ? new THREE.Color(o.flower) : null, n = o.clumps || 6;
  const unit = new THREE.IcosahedronGeometry(1, 1), up = unit.attributes.position;
  const tmp = new THREE.Color();
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + rnd(), d = k === 0 ? 0 : R * (0.32 + 0.16 * (rnd() + 0.5));
    const r = R * (k === 0 ? 0.62 : 0.46 + 0.1 * (rnd() + 0.5)), ry = Math.min(r, H * (k === 0 ? 0.47 : 0.36));
    const cx = Math.cos(a) * d, cz = Math.sin(a) * d, cy = k === 0 ? H - ry : ry * 1.05 + H * 0.08 * (rnd() + 0.5);
    const P = [];
    for (let i = 0; i < up.count; i++) {
      const x = up.getX(i), y = up.getY(i), z = up.getZ(i), j = 0.8 + 0.38 * hash3(x + k, y, z);
      P.push([cx + x * r * j, Math.max(0, cy + y * ry * j), cz + z * r * j]);
    }
    for (let f = 0; f < P.length; f += 3) {
      const A = P[f], B = P[f + 1], C = P[f + 2];
      const e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
      const ny = e1[2] * e2[0] - e1[0] * e2[2], len = Math.hypot(e1[1] * e2[2] - e1[2] * e2[1], ny, e1[0] * e2[1] - e1[1] * e2[0]) || 1;
      const top = ny / len, yk = (A[1] + B[1] + C[1]) / (3 * H), h = hash3(A[0] + C[0], A[1] + k, B[2]);
      tmp.copy(dark).lerp(tip, Math.max(0, Math.min(1, 0.2 + 0.6 * yk + 0.35 * top + 0.25 * (h - 0.5))));
      if (o.snow && top > 0.35) tmp.lerp(snowC, Math.min(1, o.snow * (top - 0.2) * 1.6));
      if (flower && h < (o.flowerRate ?? 0.22) && top > -0.2) tmp.copy(flower).multiplyScalar(0.85 + 0.3 * h);
      pos.push(...A, ...B, ...C);
      for (let q = 0; q < 3; q++) col.push(tmp.r, tmp.g, tmp.b);
    }
  }
  unit.dispose();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** …a bare winter shrub: a dozen thin stems fanning up from its foot, a twig off each (the plant's field). */
function shrubGeometry(H, R, o, rnd) {
  const pos = [], col = [], bark = new THREE.Color(o.bark), light = new THREE.Color(o.tip);
  const tube = tubeAdder(pos, col), n = o.stems || 12, tr = Math.max(0.5, H * 0.03);
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + rnd() * 0.8, L = R * (0.6 + 0.4 * (rnd() + 0.5)), top = H * (0.6 + 0.4 * (rnd() + 0.5));
    const A = [Math.cos(a) * R * 0.08, 0, Math.sin(a) * R * 0.08], B = [Math.cos(a) * L, top, Math.sin(a) * L];
    tube(A, B, tr, tr * 0.25, k % 3 ? bark : light);
    const f = 0.5 + 0.2 * (rnd() + 0.5), P = [A[0] + (B[0] - A[0]) * f, top * f, A[2] + (B[2] - A[2]) * f], b2 = a + (k % 2 ? 0.8 : -0.8);
    tube(P, [P[0] + Math.cos(b2) * L * 0.35, P[1] + top * 0.3, P[2] + Math.sin(b2) * L * 0.35], tr * 0.5, tr * 0.15, bark);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** …a tuft of dry grass: thin blades leaning out from its foot, both faces, dark at the root, straw at the tips. */
function grassGeometry(H, R, o, rnd) {
  const pos = [], col = [], root = new THREE.Color(o.bark), tipC = new THREE.Color(o.tip), n = o.blades || 11;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + rnd(), r0 = R * 0.15 * (rnd() + 0.5), L = R * (0.6 + 0.5 * (rnd() + 0.5)), h = H * (0.65 + 0.45 * (rnd() + 0.5));
    const c = Math.cos(a), s = Math.sin(a), w = Math.max(0.6, R * 0.12);
    const A = [c * r0 - s * w, 0, s * r0 + c * w], B = [c * r0 + s * w, 0, s * r0 - c * w], T = [c * L, h, s * L];
    const ct = tipC.clone().multiplyScalar(0.85 + 0.3 * (rnd() + 0.5));
    pos.push(...A, ...B, ...T, ...B, ...A, ...T);
    for (const q of [root, root, ct, root, root, ct]) col.push(q.r, q.g, q.b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * D203 (user: "the potted plants must not be 2D — real models"): a plant in its pot — a tapered pot (its rim rolled out,
 * `pot` its colour, `band` a ring round it), its soil, and on it `plant`: 'palm' — a trunk of rings, arching fronds of
 * leaflets either side of their stems; 'ficus' — a thin stem, a leafy crown of jittered balls (bushGeometry's way);
 * 'fern' — low arching fronds from the soil. H tall (with its pot), R wide (its leaves).
 */
function pottedGeometry(H, R, o, rnd) {
  const pos = [], col = [], potC = new THREE.Color(o.pot ?? 0x9a5a3c), rimC = potC.clone().multiplyScalar(1.15), soilC = new THREE.Color(0x2e2118);
  const band = o.band != null ? new THREE.Color(o.band) : null;
  const ph = o.potH ?? Math.min(H * 0.34, 22), pr = o.potR ?? Math.min(R * 0.55, 11);
  // the pot: a lathe of rings (foot → body → rim), 12 sides
  const N = 12, prof = [[pr * 0.68, 0], [pr * 0.74, ph * 0.08], [pr * 0.9, ph * 0.72], [pr * 0.96, ph * 0.86], [pr * 1.08, ph * 0.9], [pr * 1.08, ph], [pr * 0.92, ph]];
  for (let k = 0; k + 1 < prof.length; k++) {
    const [r0, y0] = prof[k], [r1, y1] = prof[k + 1], c = k >= 3 ? rimC : band && k === 1 ? band : potC;
    for (let i = 0; i < N; i++) {
      const a0 = (i / N) * Math.PI * 2, a1 = ((i + 1) / N) * Math.PI * 2, sh = 0.8 + 0.25 * Math.cos(a0 + 0.6);
      const A = [Math.cos(a0) * r0, y0, Math.sin(a0) * r0], B = [Math.cos(a1) * r0, y0, Math.sin(a1) * r0], C = [Math.cos(a1) * r1, y1, Math.sin(a1) * r1], D = [Math.cos(a0) * r1, y1, Math.sin(a0) * r1];
      pos.push(...A, ...D, ...B, ...B, ...D, ...C);
      for (let q = 0; q < 6; q++) col.push(c.r * sh, c.g * sh, c.b * sh);
    }
  }
  const sy = ph * 0.93, sr = pr * 0.9; // the soil inside the rim
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * Math.PI * 2, a1 = ((i + 1) / N) * Math.PI * 2;
    pos.push(0, sy, 0, Math.cos(a1) * sr, sy, Math.sin(a1) * sr, Math.cos(a0) * sr, sy, Math.sin(a0) * sr);
    for (let q = 0; q < 3; q++) col.push(soilC.r, soilC.g, soilC.b);
  }
  const dark = new THREE.Color(o.dark ?? 0x24461f), tip = new THREE.Color(o.tip ?? 0x5a8f3a), trunkC = new THREE.Color(o.bark ?? 0x6a5136);
  const tube = tubeAdder(pos, col), leafTri = (A, B, C, c) => { pos.push(...A, ...B, ...C, ...B, ...A, ...C); for (let q = 0; q < 6; q++) col.push(c.r, c.g, c.b); };
  const frond = (base, a, L, rise, droop, leaflets, w) => { // a stem arching out and down, leaflets either side
    const pts = [];
    for (let k = 0; k <= 8; k++) { const t = k / 8, d = L * t; pts.push([base[0] + Math.cos(a) * d, base[1] + rise * Math.sin(Math.PI * 0.55 * t) * 1.15 - droop * t * t, base[2] + Math.sin(a) * d]); }
    const sc = dark.clone().lerp(tip, 0.3);
    for (let k = 0; k < 8; k++) tube(pts[k], pts[k + 1], 0.45, 0.3, sc);
    const cx = -Math.sin(a), cz = Math.cos(a);
    for (let k = 1; k < 8; k++) {
      const t = k / 8, P = pts[k], Q = pts[k + 1], lw = w * Math.sin(Math.PI * (0.15 + 0.85 * t)) * (leaflets ? 1 : 0.6);
      const c = dark.clone().lerp(tip, 0.35 + 0.5 * t + 0.15 * (rnd() + 0.5) - 0.07);
      for (const sd of [-1, 1]) {
        const T = [P[0] + cx * sd * lw + (Q[0] - P[0]) * 0.6, P[1] - lw * 0.35, P[2] + cz * sd * lw + (Q[2] - P[2]) * 0.6];
        leafTri(P, Q, T, c);
      }
    }
  };
  const kind = o.plant || 'palm';
  if (kind === 'palm') {
    const th = H - ph - (o.crown ?? H * 0.22), top = [0, ph + th, 0];
    for (let k = 0; k < 6; k++) tube([0, ph + (th * k) / 6, 0], [0, ph + (th * (k + 1)) / 6, 0], 1.6 - k * 0.12, 1.5 - k * 0.12, trunkC.clone().multiplyScalar(k % 2 ? 0.8 : 1.05));
    const n = o.fronds || 9;
    for (let k = 0; k < n; k++) frond(top, (k / n) * Math.PI * 2 + rnd() * 0.5, R * (0.85 + 0.25 * (rnd() + 0.5)), H * 0.16, H * 0.42, true, R * 0.22);
  } else if (kind === 'fern') {
    const n = o.fronds || 12;
    for (let k = 0; k < n; k++) frond([0, ph, 0], (k / n) * Math.PI * 2 + rnd() * 0.4, R * (0.8 + 0.3 * (rnd() + 0.5)), (H - ph) * 1.1, (H - ph) * 0.95, true, R * 0.16);
  } else { // ficus: a stem, a leafy crown
    const cy = ph + (H - ph) * 0.62, cr = R * 0.75;
    tube([0, ph, 0], [0, cy, 0], 1.3, 0.9, trunkC);
    const bush = bushGeometry(H - cy + cr * 0.5, cr, { dark: o.dark ?? 0x2a4a22, tip: o.tip ?? 0x5e8e3e, clumps: o.clumps || 7, flower: o.flower, flowerRate: o.flowerRate, snow: o.snow, snowCol: o.snowCol ?? 0xe8eef2 }, rnd); // (D205: its flowers, its snow outdoors)
    const bp = bush.attributes.position, bc = bush.attributes.color, base = cy - cr * 0.5;
    for (let i = 0; i < bp.count; i++) { pos.push(bp.getX(i), bp.getY(i) + base, bp.getZ(i)); col.push(bc.getX(i), bc.getY(i), bc.getZ(i)); }
    bush.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** D205: a lathe of rings (radius, height) — `sides` round, coloured by `col(k)` per band, into pos / col. */
function latheInto(pos, col, prof, sides, colOf, cx = 0, cz = 0) {
  for (let k = 0; k + 1 < prof.length; k++) {
    const [r0, y0] = prof[k], [r1, y1] = prof[k + 1], c = colOf(k);
    for (let i = 0; i < sides; i++) {
      const a0 = (i / sides) * Math.PI * 2, a1 = ((i + 1) / sides) * Math.PI * 2, sh = 0.82 + 0.22 * Math.cos(a0 + 0.6);
      const A = [cx + Math.cos(a0) * r0, y0, cz + Math.sin(a0) * r0], B = [cx + Math.cos(a1) * r0, y0, cz + Math.sin(a1) * r0];
      const C = [cx + Math.cos(a1) * r1, y1, cz + Math.sin(a1) * r1], D = [cx + Math.cos(a0) * r1, y1, cz + Math.sin(a0) * r1];
      pos.push(...A, ...D, ...B, ...B, ...D, ...C);
      for (let q = 0; q < 6; q++) col.push(c.r * sh, c.g * sh, c.b * sh);
    }
  }
}

/**
 * D205 (user: "the statue must not be 2D — a real model"): a garden statue in pale stone — a square plinth with its
 * mouldings, a robed figure on it (the robe a lathe flaring to the hem, the torso, the shoulders), its head, an arm
 * raised holding an urn on its shoulder, the other down along the robe; `snow` whitens what faces up.
 */
function statueGeometry(H, R, o) {
  const pos = [], col = [], stone = new THREE.Color(o.stone ?? 0xc4beb2), dark = stone.clone().multiplyScalar(0.78), snowC = new THREE.Color(0xeef2f6);
  const ph = H * 0.3, pr = R * 0.95;
  latheInto(pos, col, [[pr, 0], [pr, ph * 0.12], [pr * 0.84, ph * 0.16], [pr * 0.8, ph * 0.86], [pr * 0.92, ph * 0.9], [pr * 0.92, ph], [0, ph]], 4, (k) => (k === 5 && o.snow ? snowC : k % 2 ? dark : stone));
  const fh = H - ph, R0 = R * 0.42;
  latheInto(pos, col, [[R0, ph], [R0 * 0.92, ph + fh * 0.1], [R0 * 0.72, ph + fh * 0.42], [R0 * 0.6, ph + fh * 0.55], [R0 * 0.72, ph + fh * 0.7], [R0 * 0.62, ph + fh * 0.8], [R0 * 0.22, ph + fh * 0.83], [0, ph + fh * 0.83]], 12, (k) => (k === 6 && o.snow ? snowC : stone));
  latheInto(pos, col, [[0, ph + fh * 0.83], [R0 * 0.2, ph + fh * 0.84], [R0 * 0.34, ph + fh * 0.89], [R0 * 0.3, ph + fh * 0.97], [0, ph + fh]], 10, (k) => (k === 3 && o.snow ? snowC : stone)); // the head
  const tube = tubeAdder(pos, col), sy = ph + fh * 0.78;
  tube([R0 * 0.62, sy, 0], [R0 * 0.95, sy + fh * 0.12, R0 * 0.2], R0 * 0.16, R0 * 0.13, stone); // the raised arm
  latheInto(pos, col, [[0, sy + fh * 0.1], [R0 * 0.22, sy + fh * 0.12], [R0 * 0.3, sy + fh * 0.18], [R0 * 0.16, sy + fh * 0.24], [R0 * 0.22, sy + fh * 0.27], [0, sy + fh * 0.27]], 8, () => dark, R0 * 1.0, R0 * 0.22); // the urn on the shoulder
  tube([-R0 * 0.62, sy, 0], [-R0 * 0.72, ph + fh * 0.5, R0 * 0.25], R0 * 0.15, R0 * 0.12, stone); // the other arm down
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** D205: a stone urn (its foot, its belly, its lip) with a clipped topiary ball in it; `snow` on the ball's top. */
function urnGeometry(H, R, o, rnd) {
  const pos = [], col = [], stone = new THREE.Color(o.stone ?? 0xa9a39a), dark = stone.clone().multiplyScalar(0.75);
  const uh = H * 0.48, ur = R * 0.62;
  latheInto(pos, col, [[ur * 0.5, 0], [ur * 0.55, uh * 0.06], [ur * 0.3, uh * 0.16], [ur * 0.36, uh * 0.24], [ur * 0.92, uh * 0.55], [ur, uh * 0.8], [ur * 0.86, uh * 0.9], [ur * 1.04, uh * 0.96], [ur * 1.04, uh], [ur * 0.9, uh]], 14, (k) => (k % 3 === 0 ? dark : stone));
  const ball = bushGeometry(H - uh * 0.85, R * 0.82, { dark: o.dark ?? 0x1e3a22, tip: o.tip ?? 0x3f6e40, clumps: 6, snow: o.snow ?? 0, snowCol: 0xe8eef2 }, rnd);
  const bp = ball.attributes.position, bc = ball.attributes.color;
  for (let i = 0; i < bp.count; i++) { pos.push(bp.getX(i), bp.getY(i) + uh * 0.85, bp.getZ(i)); col.push(bc.getX(i), bc.getY(i), bc.getZ(i)); }
  ball.dispose();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

let kindMat = null;
/** The kinds' material: vertex colours, lit (shadows cast by the caller's flag). */
function kindMaterial() { return kindMat || (kindMat = new THREE.MeshLambertMaterial({ vertexColors: true })); }

/**
 * D199: the levels' 3D trees (propModels `custom: 'tree'` with `tree: { kind, … }`) → one instanced mesh per type (its
 * geometry built once for the type's size; each tree turned and sized ±8 % by its spot).
 */
function buildKindTrees(props, shadows) {
  const byType = new Map();
  for (const p of props) {
    const m = PROP_MODELS[p.type];
    if (!m || m.custom !== 'tree' || !m.tree || m.tree.kind === 'crown' || p.drawn === false) continue;
    if (!byType.has(p.type)) byType.set(p.type, []);
    byType.get(p.type).push(p);
  }
  const out = [];
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), Pv = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  for (const [type, list] of byType) {
    const m = PROP_MODELS[type], t = PROP_TYPES[type] || { w: 40, d: 40, h: 80 }, o = { ...CONIFER_DEF, ...m.tree };
    const H = t.h, R = Math.max(t.w, t.d) / 2;
    let seed = 7; for (const ch of type) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
    const rnd = treeRandom({ x: seed % 997, y: seed % 571 });
    const build = { cypress: cypressGeometry, bare: bareGeometry, bush: bushGeometry, shrub: shrubGeometry, grass: grassGeometry, potted: pottedGeometry, statue: statueGeometry, urn: urnGeometry }[o.kind] || coniferGeometry; // (D200: bush, shrub, grass; D203: a plant in its pot)
    const geo = build(H, R, o, rnd);
    const mesh = new THREE.InstancedMesh(geo, kindMaterial(), list.length);
    list.forEach((p, i) => {
      const r = treeRandom(p), s = (p.scale || 1) * (0.92 + 0.16 * (r() + 0.5));
      mesh.setMatrixAt(i, M.compose(Pv.set(p.x, p.elev || 0, p.y), Q.setFromAxisAngle(UP, (r() + 0.5) * Math.PI * 2), S.set(s, s * (0.95 + 0.1 * (r() + 0.5)), s)));
    });
    mesh.castShadow = shadows; mesh.receiveShadow = false;
    mesh.computeBoundingSphere();
    out.push(mesh);
  }
  return out;
}

/** Every tree of a level (data/propModels.js custom: 'tree') → [trunks mesh, crowns instanced mesh] ([] when none). */
export function buildTrees(props, shadows) {
  const kinds = buildKindTrees(props, shadows); // D199
  const trees = props.filter((p) => { const m = PROP_MODELS[p.type]; return m && m.custom === 'tree' && (!m.tree || m.tree.kind === 'crown') && p.drawn !== false; });
  if (!trees.length) return kinds;
  const { barkMat: bm, leafMat: lm } = materials();
  const parts = [], places = [];
  for (const p of trees) {
    const rnd = treeRandom(p), own = [], mt = PROP_MODELS[p.type].tree;
    const s = ((mt && PROP_TYPES[p.type] ? PROP_TYPES[p.type].h : HEIGHT) / T.size[2]) * (p.scale || 1) * (0.92 + 0.16 * (rnd() + 0.5)); // (D199: a crown kind — its own height)
    const yaw = (rnd() + 0.5) * Math.PI * 2;
    trunkFaces(s, rnd, own);
    for (const g of own) { g.rotateY(yaw); g.translate(p.x, p.elev || 0, p.y); parts.push(g); }
    places.push({ p, s, yaw, tint: mt && mt.leaf });
  }
  const out = [];
  let n = 0;
  for (const g of parts) n += g.attributes.position.count;
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), UV = new Float32Array(n * 2), CL = new Float32Array(n * 3);
  let o = 0;
  for (const g of parts) {
    const c = g.attributes.position.count;
    P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); UV.set(g.attributes.uv.array, o * 2); CL.set(g.attributes.color.array, o * 3);
    o += c; g.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(UV, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(CL, 3));
  geo.computeBoundingSphere();
  const trunks = new THREE.Mesh(geo, bm);
  trunks.castShadow = shadows; trunks.receiveShadow = shadows; trunks.matrixAutoUpdate = false;
  out.push(trunks);
  if (crownGeo) {
    // D213 (the QA: ~450 thousand triangles at the chase's start — its hundred trees' crowns were ONE instanced mesh, never
    // culled: every crown of the whole road drawn each frame, and again for the shadows): a long level's trees are cut
    // into blocks of the map (CROWN_BLOCK units), each its own instanced mesh with its own bounds — only the blocks in
    // the view are drawn. A level of few trees keeps its one mesh.
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), Pv = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
    const tinted = places.some((q) => q.tint), C = new THREE.Color();
    const blocks = new Map();
    for (const q of places) { const k = places.length > CROWN_ONE ? `${Math.floor(q.p.x / CROWN_BLOCK)},${Math.floor(q.p.y / CROWN_BLOCK)}` : ''; let l = blocks.get(k); if (!l) blocks.set(k, l = []); l.push(q); }
    for (const list of blocks.values()) {
      const crowns = new THREE.InstancedMesh(crownGeo, lm, list.length);
      list.forEach(({ p, s, yaw }, i) => crowns.setMatrixAt(i, M.compose(Pv.set(p.x, p.elev || 0, p.y), Q.setFromAxisAngle(UP, yaw), S.set(s, s, s))));
      if (tinted) list.forEach((q, i) => crowns.setColorAt(i, C.set(q.tint || 0xffffff))); // (D199: a kind's own leaf tint)
      crowns.castShadow = shadows; crowns.receiveShadow = false;
      if (blocks.size > 1) { crowns.instanceMatrix.needsUpdate = true; crowns.computeBoundingSphere(); crowns.computeBoundingBox(); } else crowns.frustumCulled = false;
      crowns.userData.sharedGeometry = true; // (the crown model is kept for the next level)
      out.push(crowns);
    }
  }
  return kinds.length ? [...kinds, ...out] : out;
}
