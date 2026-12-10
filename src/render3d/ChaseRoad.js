// D186 (user: "rework the whole chase — its textures, its look, its layout"): the chase's road drawn as its own ribbon
// along its curves (level.chase.path — the axis-aligned floors can't bend): the road's surface with its lanes painted
// (tools/build-chase-road.py: the city's asphalt, the bridge's dark deck), the pavements either side on their kerbs
// (none on the bridge or the pier: level.chase.noWalk), the bridge's suspension cables and hangers between its towers.
// Presentation only; built once per level — 5 draw calls.
import * as THREE from '../../lib/three.module.js';
import { sceneTexture } from './OfficeScene.js';

const ROAD_Y = 0.2;      // the road's surface over the land's floor (under the lights' pools at 0.35, the marks at 0.45)
const WALK_Y = 4;        // the pavements' top (the kerb's height)
const ALONG = 720;       // units of road one picture of it covers
/** The road's pictures (the chase's Istanbul; D197: a level.road names its own). */
const ROAD_TEX = { road: 'istanbul/road_city.webp', deck: 'istanbul/road_bridge.webp', walk: 'istanbul/paving_grey.webp', kerb: 'istanbul/kerb_stone_grey.webp' };

export class ChaseRoad {
  /** @param {THREE.Scene} scene @param {object} level */
  constructor(scene, level, aniso = 4) {
    // (D197: the Alps' mountain road too — level.road: its path, half-width, shoulders and its own pictures `tex`)
    const C = level.chase || level.road, P = C.path, HALF = C.half || 180, WALK = C.walk ?? 90, T = { ...ROAD_TEX, ...(C.tex || {}) };
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.disposables = [];
    // the frame along the road: s, the left normal (its heading from its neighbours)
    const n = P.length, cum = new Float32Array(n), nx = new Float32Array(n), ny = new Float32Array(n);
    for (let i = 1; i < n; i++) cum[i] = cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
    for (let i = 0; i < n; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], h = Math.atan2(b[1] - a[1], b[0] - a[0]);
      nx[i] = Math.sin(h); ny[i] = -Math.cos(h);
    }
    this.frame = { P, cum, nx, ny };
    const [b0, b1] = C.bridge || [Infinity, -Infinity];
    const noRoad = (i) => (C.noRoad || []).some(([s0, s1]) => cum[i] >= s0 && cum[i] <= s1);
    const inBridge = (i) => cum[i] >= b0 && cum[i] <= b1 && !noRoad(i);
    const noWalk = (i) => (C.noWalk || []).some(([s0, s1]) => cum[i] >= s0 && cum[i] <= s1);
    // the road: the city's stretches, the bridge's (their own pictures)
    const city = this._mat(sceneTexture(T.road, aniso)), deck = this._mat(sceneTexture(T.deck, aniso));
    this._add(this._strip((i) => !inBridge(i) && !noRoad(i), HALF, -HALF, ROAD_Y, ROAD_Y, 0, 1, C.along || ALONG), city);
    if (C.bridge) this._add(this._strip(inBridge, HALF, -HALF, ROAD_Y, ROAD_Y, 0, 1, ALONG), deck);
    // D200 (the audit CH-09: the bridge read as a causeway lying on the water): the deck's shadow on the water along both
    // its edges — its height read from above
    if (C.bridge) {
      const shade = new THREE.MeshBasicMaterial({ color: 0x02060c, transparent: true, opacity: 0.4, depthWrite: false });
      this.disposables.push(shade);
      const m = this._add(merge([this._strip(inBridge, HALF + 72, HALF + 14, 0.12, 0.12, 0, 1, 60), this._strip(inBridge, -HALF - 14, -HALF - 72, 0.12, 0.12, 0, 1, 60)]), shade);
      if (m) { m.renderOrder = 1; m.receiveShadow = false; }
    }
    // the pavements (their top: the grey paving, a picture a 72 units; the kerb's face to the road: the kerb stone)
    const pave = this._mat(sceneTexture(T.walk, aniso), true), kerb = this._mat(sceneTexture(T.kerb, aniso), true);
    const walkOk = (i) => WALK > 0 && !noWalk(i);
    const tops = [this._strip(walkOk, HALF + WALK, HALF, WALK_Y, WALK_Y, 0, WALK / 72, 72), this._strip(walkOk, -HALF, -HALF - WALK, WALK_Y, WALK_Y, 0, WALK / 72, 72)];
    this._add(merge(tops), pave);
    const faces = [this._strip(walkOk, HALF, HALF, WALK_Y, ROAD_Y, 0, 0.12, 60), this._strip(walkOk, -HALF, -HALF, ROAD_Y, WALK_Y, 0, 0.12, 60),
      this._strip(walkOk, HALF + WALK, HALF + WALK, 0, WALK_Y, 0, 0.12, 60), this._strip(walkOk, -HALF - WALK, -HALF - WALK, WALK_Y, 0, 0, 0.12, 60)];
    this._add(merge(faces), kerb);
    // D189: guard rails along the hill's road (level.chase.rails: [from s, to s]) — a steel band on the pavements' outer
    // edges, its posts
    // (D200: a run may name its side — +1 the road's left, −1 its right — the Alps' road railed on its bends' outer side;
    // with no pavement the posts stand on the road's edge)
    if (C.rails && C.rails.length) {
      const railOk = (i, sd) => C.rails.some(([s0, s1, side]) => cum[i] >= s0 && cum[i] <= s1 && (!side || side === sd));
      const rail = new THREE.MeshLambertMaterial({ color: 0xc3c8ce, side: THREE.DoubleSide });
      this.disposables.push(rail);
      const R = HALF + WALK - 3, foot = WALK > 0 ? WALK_Y : ROAD_Y, parts = [this._strip((i) => railOk(i, 1), R, R, 9, 17, 0, 1, 60), this._strip((i) => railOk(i, -1), -R, -R, 9, 17, 0, 1, 60)];
      for (let i = 0; i < P.length; i += 3) for (const sd of [-1, 1]) if (railOk(i, sd)) parts.push(new THREE.BoxGeometry(2.4, 19 - foot, 2.4).translate(P[i][0] + nx[i] * sd * (R + 1.4), foot + (19 - foot) / 2, P[i][1] + ny[i] * sd * (R + 1.4)));
      const m = this._add(merge(parts.map((g) => { if (g && g.attributes.uv) g.deleteAttribute('uv'); return g; })), rail);
      if (m) m.castShadow = true;
    }
    if (C.span) this._cables(C.span);
  }

  _mat(map, world = false) {
    const m = new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide }); // (no depth offset: the lamps' pools and the headlights lie on it)
    if (world) m.userData.world = true;
    this.disposables.push(m);
    return m;
  }

  _add(geo, mat) {
    if (!geo) return null;
    const m = new THREE.Mesh(geo, mat);
    m.receiveShadow = true;
    m.renderOrder = 0;
    this.group.add(m);
    this.disposables.push(geo);
    return m;
  }

  /**
   * A strip along the road between two offsets across it (+ left), its two edges at their heights (a wall's face when
   * the offsets are the same); u across (u0 → u1), v along (s / vScale). Only where `keep(i)` (the runs of points kept).
   */
  _strip(keep, off0, off1, y0, y1, u0, u1, vScale) {
    const { P, cum, nx, ny } = this.frame, pos = [], uv = [], idx = [];
    let prev = -1;
    for (let i = 0; i < P.length; i++) {
      if (!keep(i)) { prev = -1; continue; }
      const base = pos.length / 3, v = cum[i] / vScale;
      pos.push(P[i][0] + nx[i] * off0, y0, P[i][1] + ny[i] * off0, P[i][0] + nx[i] * off1, y1, P[i][1] + ny[i] * off1);
      uv.push(u0, v, u1, v);
      if (prev >= 0) idx.push(prev, prev + 1, base, prev + 1, base + 1, base);
      prev = base;
    }
    if (!idx.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    // (a flat strip: its normals straight up whichever way its triangles wind — lit from above)
    if (y0 === y1) { const nr = g.attributes.normal; for (let k = 0; k < nr.count; k++) nr.setXYZ(k, 0, 1, 0); }
    return g;
  }

  /** The bridge's two main cables (anchored at its ends, over the towers' tops, sagging between) and their hangers. */
  _cables(S) {
    const mat = new THREE.MeshLambertMaterial({ color: 0xd9d2c2 });
    this.disposables.push(mat);
    const [t0, t1] = S.towers, top = S.top, deckY = 14;
    const cableY = (x) => {
      if (x <= t0) { const k = (x - S.x0) / (t0 - S.x0); return deckY + (top - deckY) * k * k; }
      if (x >= t1) { const k = (S.x1 - x) / (S.x1 - t1); return deckY + (top - deckY) * k * k; }
      const k = (x - (t0 + t1) / 2) / ((t1 - t0) / 2); return 70 + (top - 70) * k * k;
    };
    const parts = [];
    for (const sd of [-1, 1]) {
      const z = S.y + sd * (S.side - 6), pts = [];
      for (let k = 0; k <= 60; k++) { const x = S.x0 + ((S.x1 - S.x0) * k) / 60; pts.push(new THREE.Vector3(x, cableY(x), z)); }
      parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 2.6, 5, false).toNonIndexed());
      for (let x = S.x0 + 120; x < S.x1 - 60; x += 140) {
        if (Math.abs(x - t0) < 50 || Math.abs(x - t1) < 50) continue;
        const h = cableY(x) - deckY;
        if (h < 8) continue;
        parts.push(new THREE.BoxGeometry(1.4, h, 1.4).translate(x, deckY + h / 2, z).toNonIndexed());
      }
    }
    for (const g of parts) { if (g.attributes.uv) g.deleteAttribute('uv'); }
    const g = merge(parts);
    const m = new THREE.Mesh(g, mat);
    m.castShadow = true;
    this.group.add(m);
    this.disposables.push(g);
    // D200 (the audit CH-09: the cables unlit at night — the Bosphorus bridges' strings of light): warm lamps along both
    // main cables, the towers' red warning lamps on their tops (unlit: they glow)
    const warm = [], red = [];
    for (const sd of [-1, 1]) {
      const z = S.y + sd * (S.side - 6);
      for (let x = S.x0 + 60; x < S.x1 - 30; x += 95) if (Math.abs(x - t0) > 30 && Math.abs(x - t1) > 30) warm.push(new THREE.SphereGeometry(3.2, 6, 4).translate(x, cableY(x) + 3, z));
      for (const t of [t0, t1]) red.push(new THREE.SphereGeometry(4.5, 6, 4).translate(t, top + 8, S.y + sd * S.side));
    }
    for (const [list, color] of [[warm, 0xffd59a], [red, 0xff3b2a]]) {
      const lg = merge(list.map((q) => { q.deleteAttribute('uv'); return q; }));
      const lm = new THREE.MeshBasicMaterial({ color });
      this.disposables.push(lg, lm);
      this.group.add(new THREE.Mesh(lg, lm));
    }
  }

  dispose() {
    this.scene.remove(this.group);
    for (const d of this.disposables) d.dispose();
  }
}

/** Geometries (indexed or not; position / normal / uv when all have it) into one non-indexed. */
function merge(list) {
  const gs = list.filter(Boolean).map((g) => (g.index ? g.toNonIndexed() : g));
  if (!gs.length) return null;
  const hasUv = gs.every((g) => g.attributes.uv);
  let n = 0;
  for (const g of gs) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = hasUv ? new Float32Array(n * 2) : null;
  let o = 0;
  for (const g of gs) {
    if (!g.attributes.normal) g.computeVertexNormals();
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
    if (uv) uv.set(g.attributes.uv.array, o * 2);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (uv) out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.computeBoundingSphere();
  return out;
}
