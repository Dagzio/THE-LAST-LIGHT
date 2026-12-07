// D177 (Istanbul, level 8 — the chase): the vehicles of the chase drawn — Lyra's car under the hero (he stands in its
// sunroof), the chasers' black SUVs (the gunner in the roof) and their bikes (the rider crouched on it). The car bodies
// are the level atlases' own hulls (render3d/officeBuilds.js `hull` — the same body the parked cars have), turned along
// their way; a bike is a few code-built parts. The car's damage shows: smoke from the bonnet (below 75 %), fire in it
// (below 50 %). A wreck (a chaser down) stays dark where it stopped. Presentation only: it reads the run.
import * as THREE from '../../lib/three.module.js';
import { VIEW_ATLASES, propViewTexture } from './propViews.js';
import { OFFICE_BUILDS } from './officeBuilds.js';

const PUFFS = 18;

export class ChaseVehicles {
  /** @param {THREE.Scene} scene */
  constructor(scene, def) {
    this.scene = scene;
    this.def = def; // level.chase: { car, suv } — the hull keys ('atlas/view')
    this.group = new THREE.Group();
    scene.add(this.group);
    this.geos = new Map();   // hull key → { geo, len }
    this.mats = new Map();   // key|tint → material
    this.views = new Map();  // enemy id → mesh
    this.car = this._hull(def.car || 'europe_l05/sedan_silver_lights_on', 0xffffff);
    if (this.car) this.group.add(this.car);
    // the smoke / fire of the car's damage: puffs turned to the camera (one instanced mesh)
    const tex = puffTexture();
    this.puffs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.85 }), PUFFS);
    this.puffs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.puffs.count = 0;
    this.puffs.frustumCulled = false;
    this.puffs.renderOrder = 6;
    this.group.add(this.puffs);
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._s = new THREE.Vector3(); this._p = new THREE.Vector3(); this._c = new THREE.Color();
  }

  /** A car body of an atlas' hull (null when the atlas or its hull is not there). */
  _hull(key, tint, lift = 1) {
    const [atlas, view] = key.split('/'), A = VIEW_ATLASES[atlas], item = A && A.items[view];
    if (!item) return null;
    let g = this.geos.get(key);
    if (!g) {
      const [w, d, h] = item.size, W = w * 30, D = d * 30, H = h * 30, out = [];
      OFFICE_BUILDS.hull({ item, A, key }, out, W, D, H);
      if (!out.length) return null;
      g = { geo: out[0], len: W };
      this.geos.set(key, g);
    }
    const mk = `${key}|${tint}|${lift}`;
    let m = this.mats.get(mk);
    if (!m) { m = new THREE.MeshLambertMaterial({ map: propViewTexture(4, atlas), color: tint, alphaTest: 0.5 }); m.color.multiplyScalar(lift); this.mats.set(mk, m); }
    const mesh = new THREE.Mesh(g.geo, m);
    mesh.castShadow = true;
    return mesh;
  }

  /**
   * A bike (its length along +x, 66 long — a real one ~2 m): D181 (the audit: a black brick on fat toy wheels) — a red
   * tank and frame, a black seat, the engine block, a fork and the handlebar, thin tyres on grey rims, the head / tail
   * lights.
   */
  _bike() {
    if (!this._bikeGeo) {
      const parts = [], col = (geo, c) => { const n = geo.attributes.position.count, a = new Float32Array(n * 3), cc = new THREE.Color(c); for (let i = 0; i < n; i++) { a[i * 3] = cc.r; a[i * 3 + 1] = cc.g; a[i * 3 + 2] = cc.b; } geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); parts.push(geo); };
      const B = (w, h, d, x, y, z, c) => col(new THREE.BoxGeometry(w, h, d).translate(x, y, z).toNonIndexed(), c);
      for (const x of [-23, 24]) {
        col(new THREE.CylinderGeometry(10, 10, 3.2, 18).rotateX(Math.PI / 2).translate(x, 10, 0).toNonIndexed(), 0x17181b); // the tyre
        col(new THREE.CylinderGeometry(6.2, 6.2, 3.8, 14).rotateX(Math.PI / 2).translate(x, 10, 0).toNonIndexed(), 0xa9afb8); // the rim
      }
      B(30, 9, 11, 4, 24, 0, 0x9c2027);      // the tank
      B(40, 4, 6, 0, 17, 0, 0x7d1a20);       // the frame under it
      B(17, 11, 10, -1, 12, 0, 0x5c6168);    // the engine
      B(20, 4.5, 11, -13, 29, 0, 0x1d1e21);  // the seat
      B(10, 3, 9, -22, 24, 0, 0x9c2027);     // the tail
      for (const z of [-4, 4]) B(2.4, 18, 2.4, 22, 19, z, 0xb7bdc6); // the fork
      B(3, 3, 26, 19, 33, 0, 0x2a2c30);      // the handlebar
      B(2, 5, 7, 29, 27, 0, 0xfff1c2);       // the headlight
      B(1.6, 3, 7, -27.5, 26, 0, 0xff3b30);  // the tail light
      this._bikeGeo = mergeGeos(parts);
      this._bikeMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    }
    const m = new THREE.Mesh(this._bikeGeo, this._bikeMat);
    m.castShadow = true;
    m.rotation.order = 'YXZ'; // (its heading about y first; a wreck rolls about its own length)
    return m;
  }

  /**
   * @param {import('../core/MissionRun.js').MissionRun} run
   * @param {(e) => {x:number,y:number}} posOf interpolated place of a man
   * @param {{x:number,y:number}} hero interpolated place of the hero
   * @param {THREE.Quaternion} faceCam the camera-facing turn (the puffs)
   */
  sync(run, time, posOf, hero, faceCam) {
    const ch = run.chase;
    if (!ch) return;
    // Lyra's car under the hero, along the road (a ram's jolt shakes it)
    if (this.car) {
      const j = ch.jolt > 0 ? Math.sin(time * 70) * 3 * (ch.jolt / 0.35) : 0;
      this.car.position.set(hero.x + Math.sin(ch.heading) * j, 0, hero.y - Math.cos(ch.heading) * j);
      this.car.rotation.y = -ch.heading;
      this.car.visible = true;
    }
    // the chasers' vehicles
    const seen = this._seen || (this._seen = new Set());
    seen.clear();
    for (const e of run.enemies) {
      if (!e.vehicle) continue;
      seen.add(e.id);
      let v = this.views.get(e.id);
      if (!v) {
        // (D181: the SUV was a black slab — its dark green picture × a grey tint × the dusk: its own colour, lit up)
        v = e.vehicle === 'suv' ? this._hull(this.def.suv || 'europe_l05/suv_green_lights_on', 0xffffff, 2.2) : this._bike();
        if (!v) continue;
        v.rotation.order = 'YXZ';
        this.views.set(e.id, v);
        this.group.add(v);
      }
      const at = posOf(e);
      v.position.set(at.x, v.userData.wreck && e.vehicle === 'bike' ? 6 : 0, at.y);
      v.rotation.y = -(e.driveHeading ?? e.faceAngle);
      if (!e.alive && !v.userData.wreck) { // a wreck: darker, where it stopped — a bike on its side, an SUV sagging
        v.userData.wreck = true;
        v.traverse((o) => { if (o.material && o.material.color) { o.material = o.material.clone(); o.material.color.multiplyScalar(0.55); } });
        v.rotation.x = e.vehicle === 'bike' ? 1.35 : 0.09; // (D181: rolled about its length — was pitched nose-up into the ground)
      }
    }
    for (const [id, v] of this.views) if (!seen.has(id)) { this.group.remove(v); this.views.delete(id); }
    this._puffs(ch, run, time, hero, faceCam);
  }

  /** The car's damage: smoke from the bonnet (stage 1), fire and black smoke (2+). */
  _puffs(ch, run, time, hero, faceCam) {
    const st = ch.stage;
    if (!st || !run.player.alive) { this.puffs.count = 0; return; }
    const n = st >= 2 ? PUFFS : 10, c = Math.cos(ch.heading), s = Math.sin(ch.heading);
    const fx = hero.x + c * 52, fy = hero.y + s * 52; // the bonnet
    for (let i = 0; i < n; i++) {
      const k = ((time * (st >= 2 ? 1.6 : 1.1) + i / n) % 1), seed = Math.sin(i * 12.9898) * 43758.5453;
      const r = seed - Math.floor(seed);
      const back = k * 70; // drifts back as the car goes
      const x = fx - c * back + (r - 0.5) * 14, y = fy - s * back + (r - 0.5) * 14;
      const fire = st >= 2 && i % 3 === 0 && k < 0.35;
      const size = fire ? 10 + k * 18 : 12 + k * 42;
      this._p.set(x, 34 + k * 36, y); this._s.set(size, size, 1);
      this._m.compose(this._p, faceCam, this._s);
      this.puffs.setMatrixAt(i, this._m);
      if (fire) this._c.setRGB(1.0, 0.55 - k, 0.12);
      else { const g = st >= 2 ? 0.16 : 0.62; this._c.setRGB(g, g, g * 1.02).multiplyScalar(1 - k * 0.6); }
      this.puffs.setColorAt(i, this._c);
    }
    this.puffs.count = n;
    this.puffs.instanceMatrix.needsUpdate = true;
    if (this.puffs.instanceColor) this.puffs.instanceColor.needsUpdate = true;
  }

  dispose() {
    this.scene.remove(this.group);
    for (const { geo } of this.geos.values()) geo.dispose();
    for (const m of this.mats.values()) m.dispose();
    this.puffs.geometry.dispose(); this.puffs.material.map.dispose(); this.puffs.material.dispose();
  }
}

/** Non-indexed geometries (position / normal / color) into one. */
function mergeGeos(list) {
  let n = 0;
  for (const g of list) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  for (const g of list) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); col.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; g.dispose(); }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}

/** A soft round puff (canvas — no file). */
function puffTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
