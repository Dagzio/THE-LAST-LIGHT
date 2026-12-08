// D177 (Istanbul, level 8 — the chase): the vehicles of the chase drawn — Lyra's car under the hero (he stands in its
// sunroof), the chasers' black SUVs (the gunner in the roof) and their bikes (the rider crouched on it). The car bodies
// are the level atlases' own hulls (render3d/officeBuilds.js `hull` — the same body the parked cars have), turned along
// their way; a bike is a few code-built parts. The car's damage shows: smoke from the bonnet (below 75 %), fire in it
// (below 50 %). A wreck (a chaser down) stays dark where it stopped. Presentation only: it reads the run.
// D186 (user: "the car models, the tyres' effects when braking / cornering, a realistic chase as Smash Cops"): Lyra's
// silver sedan from level 7 rolls in the corners and dips its nose under the brakes (systems/Chase.js latAcc / lonAcc),
// drifts (its body off its way); its headlights light the road ahead, its tail lights glow red (brighter braking); the
// tyres leave black marks and smoke when they slide or lock; a knock throws sparks; the road's traffic (parked, going,
// oncoming, the jam — their own bodies and lights); a rammed SUV rolls over sliding and goes up in fire and black smoke,
// a bike lies on its side. Particles on the game clock (a pause holds them); 7 draw calls besides the bodies.
import * as THREE from '../../lib/three.module.js';
import { VIEW_ATLASES, propViewTexture } from './propViews.js';
import { OFFICE_BUILDS } from './officeBuilds.js';
import { sceneTexture } from './OfficeScene.js';

const SKIDS = 700, SMOKE = 140, GLOW = 160, CONES = 40, SPARKS = 120;
const P = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), C = new THREE.Color();
const UPV = new THREE.Vector3(0, 1, 0);
const lerpA = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;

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
    this.cars = new Map();   // traffic id → mesh
    // Lyra's car: its turn (yaw) → its body (roll, pitch) → the hull
    this.carYaw = new THREE.Group(); this.carBody = new THREE.Group();
    this.carYaw.add(this.carBody); this.group.add(this.carYaw);
    this.car = this._hull(def.car || 'europe_l05/sedan_silver_lights_on', 0xffffff, 1.15);
    if (this.car) this.carBody.add(this.car);
    this.roll = 0; this.pitch = 0; this.lastTime = -1;
    const soft = softTexture(), wedge = wedgeTexture();
    // the skid marks (a ring of dark strips on the road), the smoke (normal blending: it can be dark), the glows and
    // sparks and fire (added light), the headlights' light on the road
    this.skids = instanced(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x030303, transparent: true, opacity: 0.68, depthWrite: false }), SKIDS, this.group, 1);
    this.skidN = 0; this.skidUsed = 0; this.lastWheel = [null, null];
    this.smoke = new Particles(this.group, SMOKE, THREE.NormalBlending, soft, 6);
    this.fire = new Particles(this.group, SPARKS, THREE.AdditiveBlending, soft, 9);
    this.glows = new Particles(this.group, GLOW, THREE.AdditiveBlending, soft, 10);
    this.cones = instanced(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0.5, 0, 0), new THREE.MeshBasicMaterial({ map: wedge, color: 0xfff0d0, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }), CONES, this.group, 2);
    this.knocks = []; this._unsub = null; this._run = null;
    this.smokeAcc = 0;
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
      g = { geo: out[0], len: W, wide: D, high: H };
      this.geos.set(key, g);
    }
    const mk = `${key}|${tint}|${lift}`;
    let m = this.mats.get(mk);
    if (!m) { m = new THREE.MeshLambertMaterial({ map: propViewTexture(4, atlas), color: tint, alphaTest: 0.5 }); m.color.multiplyScalar(lift); this.mats.set(mk, m); }
    const mesh = new THREE.Mesh(g.geo, m);
    mesh.castShadow = true;
    mesh.userData.size = g;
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
    m.userData.size = { len: 66, wide: 24, high: 40 };
    return m;
  }

  /**
   * @param {import('../core/MissionRun.js').MissionRun} run
   * @param {(e) => {x:number,y:number}} posOf interpolated place of a man (or of a traffic car)
   * @param {{x:number,y:number}} hero interpolated place of the hero
   * @param {THREE.Quaternion} faceCam the camera-facing turn (the puffs)
   * @param {number} alpha the in-between of the last two steps
   */
  sync(run, time, posOf, hero, faceCam, alpha = 1) {
    const ch = run.chase;
    if (!ch) return;
    if (this._run !== run && run.events) { // (the knocks heard: sparks where they happen)
      if (this._unsub) this._unsub();
      this._run = run;
      this._unsub = run.events.on('chaseKnock', (x, y, k) => { if (this.knocks.length < 16) this.knocks.push({ x, y, k }); });
      const u2 = run.events.on('chaseDebris', (x, y, kind) => this._chips(x, y, kind)), u1 = this._unsub; // D186: the debris knocked
      this._unsub = () => { u1(); u2(); };
    }
    const dt = this.lastTime < 0 ? 0 : Math.min(0.1, Math.max(0, time - this.lastTime));
    this.lastTime = time;
    this.glows.begin(faceCam); this.coneN = 0;
    // ---- Lyra's car: along its way, its body rolling / pitching, its drift; its lights
    const hd = lerpA(ch.prevHeading ?? ch.heading, ch.heading, alpha);
    if (this.car) {
      const j = ch.jolt > 0 ? Math.sin(time * 70) * 3 * Math.min(1, ch.jolt / 0.35) : 0;
      this.carYaw.position.set(hero.x + Math.sin(hd) * j, ch.air || 0, hero.y - Math.cos(hd) * j); // (D186: the jump onto the ferry)
      this.carYaw.rotation.y = -hd;
      const kk = Math.min(1, dt * 7);
      this.roll += (Math.max(-0.11, Math.min(0.11, ch.latAcc * 0.00008)) - this.roll) * kk;
      this.pitch += (Math.max(-0.07, Math.min(0.06, ch.lonAcc * 0.00011)) - this.pitch) * kk;
      this.carBody.rotation.set(this.roll, 0, this.pitch);
      this.carYaw.visible = run.player.alive || true;
      this._lights(hero.x, hero.y, hd, this.car.userData.size, 1, ch.braking ? 1 : 0.35, true);
    }
    // ---- D186: the ram's lunge — flames from the exhaust; the debris in the lanes
    if (ch.boosting && dt > 0) for (let i = 0; i < 3; i++) { const c = Math.cos(hd), s = Math.sin(hd), sd = i % 2 ? 1 : -1; this.fire.emit({ x: hero.x - c * 74 - s * sd * 14, y: 9 + (ch.air || 0), z: hero.y - s * 74 + c * sd * 14, vx: -c * 160, vy: 10, vz: -s * 160, s0: 16, s1: 5, life: 0.22, r: 1, gr: 0.62, b: 0.25, a: 0.9 }); }
    this._debris(ch);
    // ---- the traffic
    const seen = this._seenT || (this._seenT = new Set());
    seen.clear();
    for (const c of ch.traffic) {
      seen.add(c.id);
      let v = this.cars.get(c.id);
      if (!v) {
        v = this._hull(c.look || 'marseille_l01/dark_gray_sedan', 0xffffff, 1.25) || this._hull('marseille_l01/dark_gray_sedan', 0xffffff, 1.25);
        if (!v) continue;
        v.rotation.order = 'YXZ';
        this.cars.set(c.id, v);
        this.group.add(v);
      }
      const at = posOf(c), a = lerpA(c.prevA ?? c.a, c.a, alpha);
      v.position.set(at.x, 0, at.y);
      v.rotation.y = -a;
      if (c.dead && !v.userData.dark) { v.userData.dark = true; v.material = v.material.clone(); v.material.color.multiplyScalar(0.62); }
      // (parked by the kerb: dark; standing in the jam: its brake lights; moving: its headlights, its tail lights)
      if (!c.dead) { const parked = c.v === 0 && Math.abs(c.lane) > 140; if (!parked) this._lights(at.x, at.y, a, v.userData.size, c.v !== 0 ? 0.55 : 0, c.v !== 0 ? 0.3 : 0.65, false); }
    }
    for (const [id, v] of this.cars) if (!seen.has(id)) { this.group.remove(v); this.cars.delete(id); }
    // ---- the chasers' vehicles
    const seenE = this._seenE || (this._seenE = new Set());
    seenE.clear();
    for (const e of run.enemies) {
      if (!e.vehicle) continue;
      seenE.add(e.id);
      let v = this.views.get(e.id);
      if (!v) {
        // (D181: the SUV was a black slab — its dark green picture × a grey tint × the dusk: its own colour, lit up)
        v = e.vehicle === 'suv' ? this._hull(this.def.suv || 'europe_l05/suv_green_lights_on', 0xffffff, 2.2) : this._bike();
        if (!v) continue;
        v.rotation.order = 'YXZ';
        this.views.set(e.id, v);
        this.group.add(v);
      }
      const at = posOf(e), W = e.wreck;
      if (!e.alive && !v.userData.wreck) { // a wreck: darker — a bike on its side, an SUV rolling over as it slides
        v.userData.wreck = true; v.userData.downAt = time; v.userData.rollTo = e.vehicle === 'bike' ? 1.35 : (Math.PI * (0.55 + ((e.id * 0.37) % 0.5))) * (e.id % 2 ? 1 : -1);
        v.traverse((o) => { if (o.material && o.material.color) { o.material = o.material.clone(); o.material.color.multiplyScalar(0.5); } });
      }
      let y = 0;
      if (v.userData.wreck) {
        const k = Math.min(1, (time - v.userData.downAt) / 0.7);
        v.rotation.x = v.userData.rollTo * (k * (2 - k));
        y = e.vehicle === 'bike' ? 6 : Math.sin(k * Math.PI) * 26 + Math.abs(Math.sin(v.rotation.x)) * 12;
        if (W && W.burning) this._burn(at.x, at.y, dt, time, e.id);
        if (W && Math.abs(W.spin) > 0.8) this._skidAt(at.x, at.y, e.driveHeading || 0, 26, e.id);
      } else if (e.vehicle === 'suv') this._lights(at.x, at.y, e.driveHeading ?? e.faceAngle, v.userData.size, 0.8, 0.4, false);
      v.position.set(at.x, y, at.y);
      v.rotation.y = -(e.driveHeading ?? e.faceAngle);
    }
    for (const [id, v] of this.views) if (!seenE.has(id)) { this.group.remove(v); this.views.delete(id); }
    // ---- the tyres: marks and smoke while they slide or lock; the sparks of the knocks; the damage's smoke / fire
    this._tyres(ch, hero, hd, dt);
    for (const kn of this.knocks) this._sparks(kn.x, kn.y, kn.k);
    this.knocks.length = 0;
    this._damage(ch, run, hero, hd, dt, time);
    this.smoke.update(dt, faceCam); this.fire.update(dt, faceCam); this.glows.end();
    this.cones.count = this.coneN; this.cones.instanceMatrix.needsUpdate = true;
  }

  /** D186: the debris in the lanes — a crate (planks), a barrel, a fruit stall's box (its oranges on it): tumbling when hit. */
  _debris(ch) {
    if (!this.debrisMat) {
      this.debrisMat = { crate: new THREE.MeshLambertMaterial({ map: sceneTexture('istanbul/wood_planks_dark.webp', 4), color: 0xd9b38a }), barrel: new THREE.MeshLambertMaterial({ color: 0x8a3524 }), fruit: new THREE.MeshLambertMaterial({ color: 0xff8a1e }) };
      this.debrisGeo = { crate: new THREE.BoxGeometry(26, 22, 26).translate(0, 11, 0), barrel: new THREE.CylinderGeometry(10, 10, 28, 12).translate(0, 14, 0), fruit: new THREE.SphereGeometry(13, 8, 6).scale(1, 0.55, 1).translate(0, 22, 0) };
      this.debrisViews = new Map();
    }
    const seen = this._seenD || (this._seenD = new Set());
    seen.clear();
    for (const o of ch.debris) {
      seen.add(o);
      let v = this.debrisViews.get(o);
      if (!v) {
        v = new THREE.Group();
        if (o.kind === 'barrel') v.add(new THREE.Mesh(this.debrisGeo.barrel, this.debrisMat.barrel));
        else { v.add(new THREE.Mesh(this.debrisGeo.crate, this.debrisMat.crate)); if (o.kind === 'fruit') v.add(new THREE.Mesh(this.debrisGeo.fruit, this.debrisMat.fruit)); }
        for (const m of v.children) m.castShadow = true;
        v.rotation.order = 'YXZ';
        this.debrisViews.set(o, v); this.group.add(v);
      }
      v.position.set(o.x, o.z, o.y);
      v.rotation.y = -o.rot; v.rotation.x = o.tilt;
      if (o.hit && o.kind === 'fruit' && v.children[1]) v.children[1].visible = false; // (its fruit flew off)
    }
    for (const [o, v] of this.debrisViews) if (!seen.has(o)) { this.group.remove(v); this.debrisViews.delete(o); }
  }

  /** D186: a knocked crate's splinters / a fruit stall's oranges flying, bouncing. */
  _chips(x, y, kind) {
    const n = kind === 'fruit' ? 14 : 9;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = 80 + Math.random() * 220;
      const fruit = kind === 'fruit' && i % 3 !== 2;
      this.smoke.emit({ x, y: 14, z: y, vx: Math.cos(a) * v, vy: 120 + Math.random() * 180, vz: Math.sin(a) * v, grav: 700, s0: fruit ? 7 : 5, s1: fruit ? 7 : 4, life: 0.9 + Math.random() * 0.5,
        r: fruit ? 1 : 0.42, gr: fruit ? 0.52 : 0.28, b: fruit ? 0.08 : 0.16, a: 1 });
    }
  }

  /** A car's lights: two head glows (+ the light on the road ahead), two tail glows (k — their brightness). */
  _lights(x, y, a, sz, head, tail, own) {
    if (!sz) return;
    const c = Math.cos(a), s = Math.sin(a), L = sz.len / 2, Wd = sz.wide / 2 - 5, h = Math.min(20, sz.high * 0.42);
    for (const sd of [-1, 1]) {
      const lx = -s * sd * Wd, ly = c * sd * Wd;
      if (head > 0) this.glows.put(x + c * (L - 3) + lx, h, y + s * (L - 3) + ly, own ? 16 : 11, 1, 0.94, 0.78, head);
      if (tail > 0) this.glows.put(x - c * (L - 2) + lx, h + 2, y - s * (L - 2) + ly, own ? 13 : 9, 1, 0.12, 0.08, tail);
    }
    if (head > 0 && this.coneN < CONES) { // the light on the road ahead (a wedge from the bumper)
      const len = own ? 330 : 170, wid = own ? 150 : 90;
      P.set(x + c * (L - 6), 0.5, y + s * (L - 6)); Q.setFromAxisAngle(UPV, -a); S.set(len, 1, wid);
      M.compose(P, Q, S); this.cones.setMatrixAt(this.coneN++, M);
    }
  }

  /** The rear tyres' marks (a strip from the last mark) and smoke, while the car slides / its brakes lock. */
  _tyres(ch, hero, hd, dt) {
    const on = ch.slip > 0.22 || ch.braking;
    const c = Math.cos(hd), s = Math.sin(hd);
    for (let w = 0; w < 2; w++) {
      const sd = w ? 1 : -1, x = hero.x - c * 44 - s * sd * 20, y = hero.y - s * 44 + c * sd * 20;
      const last = this.lastWheel[w];
      if (!on) { this.lastWheel[w] = null; continue; }
      if (!last) { this.lastWheel[w] = { x, y }; continue; }
      const d = Math.hypot(x - last.x, y - last.y);
      if (d < 7) continue;
      this._skid(last.x, last.y, x, y, 9);
      this.lastWheel[w] = { x, y };
    }
    if (on && dt > 0) {
      this.smokeAcc += dt * (10 + 40 * ch.slip);
      while (this.smokeAcc >= 1) {
        this.smokeAcc -= 1;
        const sd = Math.random() < 0.5 ? -1 : 1, x = hero.x - c * 46 - s * sd * 20, y = hero.y - s * 46 + c * sd * 20;
        this.smoke.emit({ x, y: 4, z: y, vx: -c * 30 + (Math.random() - 0.5) * 30, vy: 8 + Math.random() * 10, vz: -s * 30 + (Math.random() - 0.5) * 30, s0: 14, s1: 64 + 30 * ch.slip, life: 0.9 + Math.random() * 0.6, r: 0.72, gr: 0.72, b: 0.74, a: 0.34 + 0.25 * ch.slip });
      }
    } else this.smokeAcc = 0;
  }

  /** A wreck spinning on its way: its marks (one per id — its last point). */
  _skidAt(x, y, a, half, id) {
    const m = this._wreckMarks || (this._wreckMarks = new Map()), last = m.get(id);
    if (last && Math.hypot(x - last.x, y - last.y) >= 10) this._skid(last.x, last.y, x, y, half * 0.6);
    if (!last || Math.hypot(x - last.x, y - last.y) >= 10) m.set(id, { x, y });
    void a;
  }

  _skid(x0, y0, x1, y1, w) {
    const i = this.skidN; this.skidN = (this.skidN + 1) % SKIDS; this.skidUsed = Math.min(SKIDS, this.skidUsed + 1);
    const L = Math.hypot(x1 - x0, y1 - y0);
    P.set((x0 + x1) / 2, 0.45, (y0 + y1) / 2); Q.setFromAxisAngle(UPV, -Math.atan2(y1 - y0, x1 - x0)); S.set(L + 1.5, 1, w);
    M.compose(P, Q, S); this.skids.setMatrixAt(i, M);
    this.skids.count = this.skidUsed; this.skids.instanceMatrix.needsUpdate = true;
  }

  /** A knock's sparks: bright, flying off and falling (k — its strength). */
  _sparks(x, y, k) {
    const n = Math.round(6 + 18 * k);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = 120 + Math.random() * 320 * (0.5 + k);
      this.fire.emit({ x, y: 10 + Math.random() * 12, z: y, vx: Math.cos(a) * v, vy: 60 + Math.random() * 140, vz: Math.sin(a) * v, grav: 520, s0: 4 + 4 * k, s1: 1.5, life: 0.25 + Math.random() * 0.35, r: 1, gr: 0.72, b: 0.32, a: 1 });
    }
    if (k > 0.45) for (let i = 0; i < 4; i++) this.smoke.emit({ x: x + (Math.random() - 0.5) * 20, y: 8, z: y + (Math.random() - 0.5) * 20, vx: 0, vy: 16, vz: 0, s0: 20, s1: 70, life: 0.8, r: 0.5, gr: 0.5, b: 0.52, a: 0.4 });
  }

  /** A burning wreck: its flames and their black smoke. */
  _burn(x, y, dt, time, id) {
    const acc = (this._burnAcc || (this._burnAcc = new Map())), k = (acc.get(id) || 0) + dt * 18;
    let n = Math.floor(k);
    acc.set(id, k - n);
    while (n-- > 0) {
      const ox = (Math.random() - 0.5) * 60, oz = (Math.random() - 0.5) * 30;
      this.fire.emit({ x: x + ox, y: 20, z: y + oz, vx: 0, vy: 50 + Math.random() * 40, vz: 0, s0: 18 + Math.random() * 14, s1: 4, life: 0.45 + Math.random() * 0.3, r: 1, gr: 0.5, b: 0.12, a: 0.95 });
      if (Math.random() < 0.6) this.smoke.emit({ x: x + ox, y: 40, z: y + oz, vx: -20, vy: 45, vz: -10, s0: 24, s1: 110, life: 1.6, r: 0.09, gr: 0.09, b: 0.1, a: 0.6 });
    }
    void time;
  }

  /** The car's damage: smoke from the bonnet (stage 1), black smoke and fire (2+). */
  _damage(ch, run, hero, hd, dt, time) {
    const st = ch.stage;
    if (!st || !run.player.alive || dt <= 0) return;
    const c = Math.cos(hd), s = Math.sin(hd), fx = hero.x + c * 52, fy = hero.y + s * 52;
    this.dmgAcc = (this.dmgAcc || 0) + dt * (st >= 2 ? 22 : 12);
    while (this.dmgAcc >= 1) {
      this.dmgAcc -= 1;
      const ox = (Math.random() - 0.5) * 18, oz = (Math.random() - 0.5) * 18;
      const dark = st >= 2 ? 0.12 : 0.6;
      this.smoke.emit({ x: fx + ox, y: 30, z: fy + oz, vx: -c * ch.speed * 0.5, vy: 30, vz: -s * ch.speed * 0.5, s0: 12, s1: 70, life: 1.2, r: dark, gr: dark, b: dark * 1.05, a: 0.55 });
      if (st >= 2 && Math.random() < 0.5) this.fire.emit({ x: fx + ox, y: 34, z: fy + oz, vx: -c * ch.speed * 0.4, vy: 30, vz: -s * ch.speed * 0.4, s0: 14, s1: 4, life: 0.35, r: 1, gr: 0.55, b: 0.15, a: 0.9 });
    }
    void time;
  }

  dispose() {
    if (this._unsub) this._unsub();
    this.scene.remove(this.group);
    for (const { geo } of this.geos.values()) geo.dispose();
    for (const m of this.mats.values()) m.dispose();
    for (const o of [this.skids, this.cones]) { o.geometry.dispose(); if (o.material.map) o.material.map.dispose(); o.material.dispose(); }
    for (const p of [this.smoke, this.fire, this.glows]) p.dispose();
    if (this.debrisGeo) { for (const g of Object.values(this.debrisGeo)) g.dispose(); for (const m of Object.values(this.debrisMat)) m.dispose(); }
  }
}

/** An instanced mesh of flat quads (none shown at first). */
function instanced(geo, mat, n, parent, order) {
  const m = new THREE.InstancedMesh(geo, mat, n);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.count = 0; m.frustumCulled = false; m.renderOrder = order;
  parent.add(m);
  return m;
}

/**
 * D186: particles turned to the camera with their own colour and alpha each (a small shader on an instanced quad) —
 * the smoke (normal blending: dark smoke shows), the sparks / flames / lamps' glows (added light). On the game clock.
 */
class Particles {
  constructor(parent, max, blending, map, order) {
    this.max = max;
    this.list = [];
    const geo = new THREE.PlaneGeometry(1, 1);
    this.col = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.col.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aColor', this.col);
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: map } },
      vertexShader: 'attribute vec4 aColor; varying vec4 vColor; varying vec2 vUv; void main() { vUv = uv; vColor = aColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform sampler2D map; varying vec4 vColor; varying vec2 vUv; void main() { vec4 t = texture2D(map, vUv); gl_FragColor = vec4(vColor.rgb, vColor.a * t.a); \n#include <colorspace_fragment>\n }',
      transparent: true, depthWrite: false, blending,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.renderOrder = order;
    parent.add(this.mesh);
    this.n = 0;
  }

  emit(o) { o.age = 0; if (this.list.length >= this.max) this.list.shift(); this.list.push(o); }

  /** The moving ones: on with their speed (and gravity `g`), growing s0 → s1, fading out. */
  update(dt, faceCam) {
    let n = 0;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const o = this.list[i];
      o.age += dt;
      if (o.age >= o.life) { this.list.splice(i, 1); continue; }
      o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt;
      if (o.grav) { o.vy -= o.grav * dt; if (o.y < 1) { o.y = 1; o.vy = -o.vy * 0.3; } }
      const k = o.age / o.life, sz = o.s0 + (o.s1 - o.s0) * k;
      P.set(o.x, o.y, o.z); S.set(sz, sz, 1); M.compose(P, faceCam, S);
      this.mesh.setMatrixAt(n, M);
      this.col.setXYZW(n, o.r, o.gr, o.b, o.a * (1 - k) * (1 - k * 0.3));
      n++;
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true; this.col.needsUpdate = true;
  }

  /** The glows of this frame (the lamps — set every frame, not moving). */
  begin(faceCam) { this.n = 0; this._face = faceCam; }
  put(x, y, z, size, r, g, b, a) {
    if (this.n >= this.max) return;
    P.set(x, y, z); S.set(size, size, 1); M.compose(P, this._face, S);
    this.mesh.setMatrixAt(this.n, M); this.col.setXYZW(this.n, r, g, b, a); this.n++;
  }
  end() {
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true; this.col.needsUpdate = true;
  }

  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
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

/** A soft round spot (canvas — no file). */
function softTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 1, 32, 32, 31);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A headlight's light on the road: a wedge from its narrow end (left) widening and fading out (right). */
function wedgeTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 64;
  const g = c.getContext('2d');
  g.filter = 'blur(4px)';
  g.beginPath(); g.moveTo(4, 30); g.lineTo(124, 4); g.lineTo(124, 60); g.lineTo(4, 34); g.closePath();
  const gr = g.createLinearGradient(0, 0, 128, 0);
  gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
