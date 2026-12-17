// D148 (Marseille, levels 2–3): light effects of the story levels — presentation only, read from the run each frame:
//   - the cleaners' gun torches: a soft light wedge on the floor ahead of each (one instanced mesh);
//   - searchlights (systems/Searchlights.js): the lit circle on the ground and its beam from the helicopter / the tower
//     top (reddening as it locks on the hero);
//   - the crane sniper: the scope's glint (brighter and faster as the shot nears — D203, user: no laser on any sniper rifle).
// Additive, no shadows, no depth writes; 4 draw calls at most, none when the level has none of these.
import * as THREE from '../../lib/three.module.js';
import { cpuCanvas } from './render-guard.js';
import { propGeometry, viewTextureOf } from './propViews.js';

const MAX_CONES = 24, MAX_LIGHTS = 8, MAX_LASERS = 9; // (D173: + the hero's; D198: + the lab's beams, the turrets' tracers)
// D173: the police light bars — their height (units), the strobes' offset across the roof, a strobe's glow size, the
// blue light's disc on the ground round the car
const MAX_STROBES = 16;
const FLASHERS = { mf_police_car: { h: 49, across: 11, size: 34, pool: 230 }, mf_police_van: { h: 75, across: 14, size: 38, pool: 260 } };
// D185: the station's alarm lamps — a red pulse on each and its red light on the floor in front, while the alarm rings
const ALARM_LAMPS = { rs_wall_alarm_off: { h: 70.5, size: 30, pool: 170, ahead: 46 }, rs_wall_alarm_on: { h: 70.5, size: 30, pool: 170, ahead: 46 } };
// D173: fires — the flames' foot height, their size, the light's disc on the ground (units)
const MAX_FIRES = 26, MAX_FLAMES = 78; // (D198: the villa on fire; D200, the audit LB-07: more of it)
const FIRES = { ee_brazier: { h: 30, size: 16, pool: 210 }, al_fire: { h: 2, size: 74, pool: 360 }, al_fire_small: { h: 2, size: 40, pool: 250 } };
// D198: the villa's smoke — dark soft puffs drifting up over its rects (`level.fire.smoke`), a few each; the lab's beams'
// height over the floor; the departing helicopter's strobes (`level.heliAway`)
const MAX_SMOKE = 48, SMOKE = { per: 6, size: [110, 230], rise: 16, life: 7, alpha: 0.58 }; // (D200, the audit LB-07: thicker, higher)
const BEAM_H = 9;
const P = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), M = new THREE.Matrix4();
const EUL = new THREE.Euler(); // D199: a camera head's turn
const UP = new THREE.Vector3(0, 1, 0), DIR = new THREE.Vector3(), C = new THREE.Color();
const CONE = { len: 230, width: 150, y: 0.9 };   // the torch's wedge on the floor (units)
const BEAM_FROM = { heli: [-260, 620, 300], sweep: null }; // the helicopter's lamp: up there, south-west of its circle
// D151 (the user's helicopter): it hangs at the top-left corner of the view, `h` up — its nose over the ground point
// `at` (parts of the view from its corner), its body off the screen's edge — so it never covers the fight; it drifts
// after the camera (`follow` 1/s), turns its nose to the lit circle (its tail kept off-screen: yaw in `yaw`), and its
// lamp is where the beam comes from
const HELI = { h: 230, at: [0.16, 0.13], nose: 165, lamp: 10, rotorY: 83, rotorZ: 91, rotorSpin: 26, bob: 4, follow: 1.4, yaw: [0.2, 1.35] };

function texture(paint, size = 128) {
  const { canvas, g } = cpuCanvas(size, size);
  paint(g, size);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class LevelFx {
  constructor(scene) {
    this.scene = scene;
    this.heli = null; // D151: the helicopter (built on first use)
    const add =(o) => { o.frustumCulled = false; o.count = 0; o.castShadow = o.receiveShadow = false; scene.add(o); return o; };
    // the torch's wedge: brightest a little ahead of the gun, soft at its far end and sides
    const wedge = texture((g, n) => {
      g.filter = 'blur(5px)';
      g.beginPath(); g.moveTo(6, n / 2 - 4); g.lineTo(n - 6, 10); g.lineTo(n - 6, n - 10); g.lineTo(6, n / 2 + 4); g.closePath();
      const gr = g.createRadialGradient(4, n / 2, 2, 4, n / 2, n);
      gr.addColorStop(0, 'rgba(255,255,255,0.05)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.7, 'rgba(255,255,255,0.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fill();
    });
    const cg = new THREE.PlaneGeometry(1, 1); cg.rotateX(-Math.PI / 2); cg.translate(0.5, 0, 0);
    this.cones = add(new THREE.InstancedMesh(cg, new THREE.MeshBasicMaterial({ map: wedge, color: 0xfff0cf, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }), MAX_CONES));
    this.cones.renderOrder = 2;
    // a searchlight's circle on the ground
    const disc = texture((g, n) => {
      const gr = g.createRadialGradient(n / 2, n / 2, 2, n / 2, n / 2, n / 2 - 1);
      gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.7)'); gr.addColorStop(0.85, 'rgba(255,255,255,0.25)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, n, n);
    });
    const dg = new THREE.PlaneGeometry(1, 1); dg.rotateX(-Math.PI / 2);
    this.discs = add(new THREE.InstancedMesh(dg, new THREE.MeshBasicMaterial({ map: disc, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }), MAX_LIGHTS));
    this.discs.renderOrder = 2;
    this.discs.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_LIGHTS * 3).fill(1), 3);
    // its beam: an open cone from the lamp to the circle, fading upwards
    const fade = texture((g, n) => {
      const gr = g.createLinearGradient(0, 0, 0, n);
      gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0.85)');
      g.fillStyle = gr; g.fillRect(0, 0, n, n);
    }, 64);
    const bg = new THREE.CylinderGeometry(0.05, 1, 1, 20, 1, true); bg.translate(0, 0.5, 0);
    this.beams = add(new THREE.InstancedMesh(bg, new THREE.MeshBasicMaterial({ map: fade, color: 0xfff3dc, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), MAX_LIGHTS));
    this.beams.renderOrder = 8;
    // the sniper's laser (a thin bar along +x) and the glint of his scope (a star turned to the camera by the caller)
    const lg = new THREE.BoxGeometry(1, 0.7, 0.7); lg.translate(0.5, 0, 0);
    this.lasers = add(new THREE.InstancedMesh(lg, new THREE.MeshBasicMaterial({ color: 0xff2a1e, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }), MAX_LASERS));
    this.lasers.renderOrder = 9;
    const star = texture((g, n) => {
      const c = n / 2, gr = g.createRadialGradient(c, c, 0, c, c, c);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.15, 'rgba(255,240,220,0.9)'); gr.addColorStop(0.4, 'rgba(255,200,160,0.25)'); gr.addColorStop(1, 'rgba(255,200,160,0)');
      g.fillStyle = gr; g.fillRect(0, 0, n, n);
      g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(c - 1.5, 4, 3, n - 8); g.fillRect(4, c - 1.5, n - 8, 3);
    }, 64);
    this.glints = add(new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: star, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }), MAX_LASERS));
    this.glints.renderOrder = 16;
    // D213 (the UX review: the boss's shot came with no warning — his glint is up on the gallery, off the hero's screen;
    // no laser — the user's D203): a red ring on the ground round the hero closing in while a boss sniper aims at him
    const rg = new THREE.RingGeometry(0.86, 1, 40); rg.rotateX(-Math.PI / 2);
    this.aimRing = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: 0xff3020, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
    this.aimRing.frustumCulled = false; scene.add(this.aimRing); // (a plain mesh — not the instanced helper)
    this.aimRing.renderOrder = 9; this.aimRing.visible = false;
    // D173 (user: the police cars' flashers): the light bars' strobes (camera-facing glows) and their blue light on the
    // ground round each car (flat discs) — coloured per instance
    const soft = texture((g, n) => {
      const c = n / 2, gr = g.createRadialGradient(c, c, 0, c, c, c);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.12, 'rgba(255,255,255,0.85)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, n, n);
    }, 64);
    this.strobes = add(new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), MAX_STROBES));
    this.strobes.renderOrder = 15;
    this.strobes.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_STROBES * 3).fill(1), 3);
    this.strobePools = add(new THREE.InstancedMesh(dg, new THREE.MeshBasicMaterial({ map: disc, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }), MAX_STROBES));
    this.strobePools.renderOrder = 2;
    this.strobePools.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_STROBES * 3).fill(1), 3);
    // D173 (user: "add fire and a light to match" — the braziers glowed only in their picture): tongues of flame over
    // each fire (camera-facing, flickering) and its warm flickering light on the ground round it
    const flame = texture((g, n) => {
      const c = n / 2;
      g.filter = 'blur(2px)';
      g.beginPath(); g.moveTo(c, 4); g.bezierCurveTo(c + n * 0.28, n * 0.42, c + n * 0.36, n * 0.8, c, n - 6); g.bezierCurveTo(c - n * 0.36, n * 0.8, c - n * 0.28, n * 0.42, c, 4); g.closePath();
      const gr = g.createLinearGradient(0, n, 0, 0);
      gr.addColorStop(0, 'rgba(255,250,215,1)'); gr.addColorStop(0.3, 'rgba(255,190,70,0.95)'); gr.addColorStop(0.65, 'rgba(255,95,25,0.7)'); gr.addColorStop(1, 'rgba(200,40,10,0)');
      g.fillStyle = gr; g.fill();
    }, 64);
    const fg = new THREE.PlaneGeometry(1, 1); fg.translate(0, 0.5, 0); // (its foot at the fire)
    this.flames = add(new THREE.InstancedMesh(fg, new THREE.MeshBasicMaterial({ map: flame, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), MAX_FLAMES));
    this.flames.renderOrder = 14;
    this.firePools = add(new THREE.InstancedMesh(dg, new THREE.MeshBasicMaterial({ map: disc, color: 0xff8a3a, transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending }), MAX_FIRES));
    this.firePools.renderOrder = 2;
    // D198: the smoke's puffs (camera-facing, dark, soft — normal blending: they darken what is under them)
    this.smoke = add(new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: soft, color: 0x1c1a1a, transparent: true, opacity: SMOKE.alpha, depthWrite: false }), MAX_SMOKE));
    this.smoke.renderOrder = 13;
  }

  /** D198: the villa's smoke — each rect's puffs rise and swell, looping (game clock), while its fire burns. */
  _smoke(run, time, faceCam, onScreen) {
    let n = 0;
    const F = run.level && run.level.fire;
    if (F && F.smoke && (!F.on || run.has[F.on] === true)) {
      for (let r = 0; r < F.smoke.length; r++) {
        const [x0, y0, x1, y1] = F.smoke[r];
        for (let i = 0; i < SMOKE.per && n < MAX_SMOKE; i++) {
          const seed = r * 7.13 + i * 3.71, k = ((time / SMOKE.life) + (seed % 1)) % 1;
          const x = x0 + (x1 - x0) * ((Math.sin(seed * 12.9) + 1) / 2), y = y0 + (y1 - y0) * ((Math.sin(seed * 78.2) + 1) / 2);
          if (!onScreen(x, y)) continue;
          const sz = SMOKE.size[0] + (SMOKE.size[1] - SMOKE.size[0]) * k;
          P.set(x + Math.sin(time * 0.3 + seed) * 20, 30 + k * SMOKE.rise * SMOKE.life, y); S.set(sz, sz, 1);
          M.compose(P, faceCam, S); this.smoke.setMatrixAt(n++, M);
        }
      }
    }
    this.smoke.count = n;
    if (n) this.smoke.instanceMatrix.needsUpdate = true;
  }

  /**
   * D198: the lab's beams (lit ones: a red bar between their emitters) and, on the lockdown, the turrets' bursts — a
   * flash at each turret, flickering — `lasers` / `glints` from their counts on. D199 (user: a jerking laser on the hero
   * from nowhere): no tracer lines to him any more — the alarm's red light and its sound say it (Renderer3D._alarmTint).
   */
  _lab(run, time, faceCam, hero, counts) {
    const sec = run.mode && run.mode.tasks && run.mode.tasks.security;
    if (!sec) return;
    // D205 (user: "it is not clear what loses it — the corridor looks empty"): a beam that is off is still seen — a faint
    // line between its emitters; the half second before it lights it flickers (the warning); lit — the bright line
    if (!this.beamsDim) {
      const lg = new THREE.BoxGeometry(1, 0.7, 0.7); lg.translate(0.5, 0, 0);
      this.beamsDim = new THREE.InstancedMesh(lg, new THREE.MeshBasicMaterial({ color: 0xff3a2a, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending }), 8);
      this.beamsDim.frustumCulled = false; this.beamsDim.renderOrder = 9; this.scene.add(this.beamsDim);
    }
    let dim = 0;
    const live = sec.live();
    for (const b of sec.beams) {
      P.set(b.x0, BEAM_H, b.y0); DIR.set(b.x1 - b.x0, 0, b.y1 - b.y0);
      const len = DIR.length(); DIR.normalize(); Q.setFromUnitVectors(X_AXIS, DIR);
      const soon = !b.on && live && sec.lit(b, time + 0.5);
      if (b.on || (soon && Math.sin(time * 70) > 0)) {
        if (counts.lasers >= MAX_LASERS) continue;
        S.set(len, b.on ? 1.4 : 0.9, b.on ? 1.4 : 0.9); M.compose(P, Q, S); this.lasers.setMatrixAt(counts.lasers++, M);
      } else if (live && dim < 8) { S.set(len, 1.2, 1.2); M.compose(P, Q, S); this.beamsDim.setMatrixAt(dim++, M); }
    }
    this.beamsDim.count = dim; this.beamsDim.instanceMatrix.needsUpdate = true;
    const T = sec.tripped, turrets = (run.level.security && run.level.security.turrets) || [];
    if (!T || time - T.at > 1.6) return;
    for (let i = 0; i < turrets.length; i++) {
      const [tx, ty] = turrets[i], on = Math.sin(time * 40 + i * 2) > 0;
      if (!on) continue;
      if (counts.glints < MAX_LASERS) { P.set(tx, 26, ty); S.setScalar(30); M.compose(P, faceCam, S); this.glints.setMatrixAt(counts.glints++, M); }
    }
  }

  /**
   * D199 (user: "the cameras on the walls have no models — only their cone"): every security camera of the level
   * (run.mode.cameras) gets its head drawn, turned with its sweep (the cone's own facing), its lens forward, a red light
   * blinking while it watches. D204 (user: "the cameras on their poles turn side to side with their cone, every model
   * whole — no gaps"): what holds it stays put — its pole (its own, or the level's camera pole there), or a bracket
   * out of the wall behind it (found once: the first wall within 40 back from it); the head swivels on the bracket's
   * end. Three instanced meshes (heads, brackets / plates, poles) + the lights as glints.
   */
  _cameraHeads(run, time, faceCam, onScreen, counts) {
    const cams = run.mode && run.mode.cameras;
    if (!cams || !cams.length) { if (this.camHeads) this.camHeads.count = this.camMounts.count = this.camPoles.count = 0; return; }
    if (!this.camHeads) {
      const parts = [], col = (g, c) => { const cl = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = cl.r; a[i * 3 + 1] = cl.g; a[i * 3 + 2] = cl.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
      const body = new THREE.BoxGeometry(13, 5.5, 6.5); body.translate(8, 0, 0); parts.push(col(body.toNonIndexed(), 0xd4d8dc));   // the housing (+x: its view; its swivel at 0)
      const hood = new THREE.BoxGeometry(14, 1.2, 8); hood.translate(9, 3.3, 0); parts.push(col(hood.toNonIndexed(), 0xb8bcc2));   // its sun hood
      const lens = new THREE.CylinderGeometry(2.2, 2.4, 2, 10); lens.rotateZ(Math.PI / 2); lens.translate(15.4, -0.3, 0); parts.push(col(lens.toNonIndexed(), 0x15181c));
      const knuckle = new THREE.BoxGeometry(3.4, 4, 3.4); knuckle.translate(0.6, 1.2, 0); parts.push(col(knuckle.toNonIndexed(), 0x3a3e44)); // the swivel
      let n = 0; for (const g of parts) n += g.attributes.position.count;
      const P3 = new Float32Array(n * 3), N3 = new Float32Array(n * 3), C3 = new Float32Array(n * 3);
      let o = 0; for (const g of parts) { P3.set(g.attributes.position.array, o * 3); N3.set(g.attributes.normal.array, o * 3); C3.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; g.dispose(); }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(P3, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N3, 3)); geo.setAttribute('color', new THREE.BufferAttribute(C3, 3));
      const mk = (g, mat, max) => { const im = new THREE.InstancedMesh(g, mat, max); im.frustumCulled = false; im.castShadow = false; im.count = 0; this.scene.add(im); return im; };
      const steel = new THREE.MeshLambertMaterial({ color: 0x3a3e44 });
      this.camHeads = mk(geo, new THREE.MeshLambertMaterial({ vertexColors: true }), 24);
      this.camMounts = mk(new THREE.BoxGeometry(1, 1, 1), steel, 72);                         // brackets, wall plates, pole feet
      this.camPoles = mk(new THREE.CylinderGeometry(2.1, 2.6, 1, 10).translate(0, 0.5, 0), steel, 24); // poles (height by their scale)
    }
    if (this.camLevel !== run.level) { this.camLevel = run.level; this.camMount = new Map(); }
    let n = 0, m = 0, np = 0;
    const box = (x, y, z, sx, sy, sz, yaw) => { if (m >= 72) return; P.set(x, y, z); Q.setFromAxisAngle(UP, -yaw); S.set(sx, sy, sz); M.compose(P, Q, S); this.camMounts.setMatrixAt(m++, M); };
    for (const c of cams) {
      if (c.def.turret || n >= 24 || !onScreen(c.x, c.y)) continue;
      let mt = this.camMount.get(c);
      if (!mt) { mt = this._camMountOf(run.level, c); this.camMount.set(c, mt); }
      const h = (c.elev || 80) - 4, [vx, vy] = mt.pivot;
      if (mt.pole) {
        const [px, py] = mt.pole;
        P.set(px, 0, py); Q.identity(); S.set(1, h + 1, 1); M.compose(P, Q, S); this.camPoles.setMatrixAt(np++, M);
        box(px, 0.6, py, 9, 1.2, 9, 0);                                                   // its foot
        box(px, h + 2.4, py, 6.4, 2.2, 6.4, 0);                                           // its cap
      }
      const fx = mt.pole || mt.wall, L = Math.hypot(vx - fx[0], vy - fx[1]), ya = Math.atan2(vy - fx[1], vx - fx[0]);
      if (L > 0.5) box((vx + fx[0]) / 2, h + 1.4, (vy + fx[1]) / 2, L + 1.6, 1.8, 1.8, ya); // the bracket to the swivel
      if (mt.wall) box(mt.wall[0], h + 1.4, mt.wall[1], 1.4, 7, 6, ya);                    // its plate on the wall
      const a = c.faceAngle;
      P.set(vx, h, vy);
      Q.setFromEuler(EUL.set(0, -a, -0.38, 'YXZ')); S.set(1, 1, 1); // (its nose down over its cone)
      M.compose(P, Q, S); this.camHeads.setMatrixAt(n++, M);
      const on = c.alive && Math.sin(time * 5 + c.x) > 0.2; // the red light while it watches
      if (on && counts.glints < MAX_LASERS) {
        P.set(vx + Math.cos(a) * 8, h + 3.5, vy + Math.sin(a) * 8);
        S.setScalar(7); M.compose(P, faceCam, S); this.glints.setMatrixAt(counts.glints++, M);
      }
    }
    this.camHeads.count = n; this.camMounts.count = m; this.camPoles.count = np;
    for (const im of [this.camHeads, this.camMounts, this.camPoles]) im.instanceMatrix.needsUpdate = true;
  }

  /**
   * D204: what holds a camera — the level's camera pole within 24 of it (its pole there), else the first wall within 40
   * behind it (its bracket from that wall's face), else a pole of its own a little behind it. → { pole | wall, pivot }:
   * ground points; the head swivels at `pivot` (the camera's own spot).
   */
  _camMountOf(level, c) {
    const f = c.def.face ?? c.faceAngle, dx = Math.cos(f), dy = Math.sin(f);
    const pole = (level.props || []).find((p) => /camera_pole|cctv_mast/.test(p.type) && Math.hypot(p.x - c.x, p.y - c.y) < 24);
    if (pole) return { pole: [pole.x, pole.y], pivot: [pole.x + dx * 5, pole.y + dy * 5] };
    const h = (level.wallThickness || 20) / 2;
    let best = 40;
    for (const w of level.walls || []) {
      if (w.style === 'edge' || w.style === 'glass') continue;
      const horiz = w.y0 === w.y1, x0 = (horiz ? Math.min(w.x0, w.x1) : w.x0) - h, x1 = (horiz ? Math.max(w.x0, w.x1) : w.x0) + h;
      const y0 = (horiz ? w.y0 : Math.min(w.y0, w.y1)) - h, y1 = (horiz ? w.y0 : Math.max(w.y0, w.y1)) + h;
      // the ray back from the camera (−facing) against the wall's box: where it enters it
      let t0 = 0, t1 = best;
      for (const [o, d, lo, hi] of [[c.x, -dx, x0, x1], [c.y, -dy, y0, y1]]) {
        if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) { t0 = Infinity; break; } continue; }
        let a = (lo - o) / d, b = (hi - o) / d;
        if (a > b) [a, b] = [b, a];
        t0 = Math.max(t0, a); t1 = Math.min(t1, b);
      }
      if (t0 <= t1 && t0 < best) best = t0;
    }
    if (best < 40) { const wx = c.x - dx * best, wy = c.y - dy * best, L = Math.max(4, best); return { wall: [wx, wy], pivot: [wx + dx * L, wy + dy * L] }; }
    return { pole: [c.x - dx * 5, c.y - dy * 5], pivot: [c.x, c.y] };
  }

  /** D173: the fires' flames and their light (game clock: a pause holds them). */
  _fires(run, time, faceCam, onScreen) {
    let n = 0, pools = 0;
    const props = run.level && run.level.props;
    if (props) {
      for (const p of props) {
        const F = FIRES[p.type];
        if (!F || pools >= MAX_FIRES || n + 3 > MAX_FLAMES || !onScreen(p.x, p.y)) continue;
        const LF = run.level.fire; if (LF && LF.on && run.has && run.has[LF.on] !== true && FIRES[p.type] && p.type.startsWith('al_')) continue; // (D198: not before it catches)
        const ph = (p.x * 0.37 + p.y * 0.71) % 6.28;
        for (let i = 0; i < 3; i++) {
          const t = time * (7 + i * 2.3) + ph + i * 2.1;
          const k = 0.75 + 0.18 * Math.sin(t) + 0.1 * Math.sin(t * 2.7 + 1.3);
          const ox = [0, -4, 4][i] + Math.sin(t * 0.8) * 1.5, oz = [0, 2, -2][i];
          P.set(p.x + ox, (p.elev || 0) + F.h - 2, p.y + oz);
          S.set(F.size * (i ? 0.62 : 0.85) * (0.9 + 0.15 * Math.sin(t * 1.3)), F.size * (i ? 1.15 : 1.6) * k, 1);
          M.compose(P, faceCam, S); this.flames.setMatrixAt(n++, M);
        }
        const fl = 0.86 + 0.09 * Math.sin(time * 9 + ph) + 0.05 * Math.sin(time * 23 + ph * 2);
        P.set(p.x, 0.8 + (p.elev || 0), p.y); Q.identity(); S.set(F.pool * fl, 1, F.pool * fl);
        M.compose(P, Q, S); this.firePools.setMatrixAt(pools++, M);
      }
    }
    this.flames.count = n; this.firePools.count = pools;
    if (n) this.flames.instanceMatrix.needsUpdate = true;
    if (pools) this.firePools.instanceMatrix.needsUpdate = true;
  }

  /**
   * D173: the police cars' light bars — two blue strobes across the roof, each a double flash in turn (0.8 s), and their
   * light on the wet street round the car; only while the car is shown (its `when` fact). Game clock: a pause holds them.
   */
  _strobes(run, time, faceCam, onScreen) {
    let n = 0, pools = 0;
    const props = run.level && run.level.props;
    const alarm = !!(run.mode && run.mode.alarmOn); // D185
    if (props && run.has) {
      for (const p of props) {
        const A = alarm ? ALARM_LAMPS[p.type] : null;
        if (A && n < MAX_STROBES && pools < MAX_STROBES && onScreen(p.x, p.y)) { // D185: the alarm lamps
          const k = Math.pow(0.5 + 0.5 * Math.sin(time * 7.5 + (p.x % 5)), 2), r = (p.rot | 0) & 3;
          const fx = [0, -1, 0, 1][r], fy = [1, 0, -1, 0][r];
          P.set(p.x + fx * 3, (p.elev || 0) + A.h, p.y + fy * 3); S.setScalar(A.size * (0.6 + 0.8 * k)); M.compose(P, faceCam, S); this.strobes.setMatrixAt(n, M);
          C.setRGB(1, 0.18 + 0.2 * k, 0.12).multiplyScalar(0.35 + 1.2 * k); this.strobes.setColorAt(n, C); n++;
          P.set(p.x + fx * A.ahead, 0.9 + (p.elev || 0), p.y + fy * A.ahead); Q.identity(); S.set(A.pool, 1, A.pool);
          M.compose(P, Q, S); this.strobePools.setMatrixAt(pools, M);
          C.setRGB(1, 0.12, 0.08).multiplyScalar(0.15 + 0.75 * k); this.strobePools.setColorAt(pools, C); pools++;
          continue;
        }
        const F = FLASHERS[p.type];
        if (!F || (p.when && run.has[p.when] !== true) || n + 2 > MAX_STROBES || !onScreen(p.x, p.y)) continue;
        const along = ((p.rot | 0) & 1) === 1, ax = along ? 0 : 1, ay = along ? 1 : 0; // (the bar runs across the car)
        const t = (time + (p.x % 7) * 0.11) % 0.8, pulse = (c) => Math.exp(-(((t - c) / 0.035) ** 2));
        const kl = Math.max(pulse(0.05), pulse(0.2)), kr = Math.max(pulse(0.45), pulse(0.6));
        let glow = 0;
        for (const [s, k] of [[-1, kl], [1, kr]]) {
          const x = p.x + ax * s * F.across + (along ? 0 : 0), y = p.y + ay * s * F.across;
          P.set(x, (p.elev || 0) + F.h, y);
          S.setScalar(F.size * (0.45 + 1.25 * k)); M.compose(P, faceCam, S); this.strobes.setMatrixAt(n, M);
          C.setRGB(0.18 + 0.35 * k, 0.38 + 0.45 * k, 1).multiplyScalar(0.3 + 1.3 * k); this.strobes.setColorAt(n, C); n++;
          glow = Math.max(glow, k);
        }
        P.set(p.x, 0.9 + (p.elev || 0), p.y); Q.identity(); S.set(F.pool, 1, F.pool);
        M.compose(P, Q, S); this.strobePools.setMatrixAt(pools, M);
        C.setRGB(0.15, 0.32, 1).multiplyScalar(0.25 + 0.85 * glow); this.strobePools.setColorAt(pools, C); pools++;
      }
    }
    // D198: the departing helicopter — its red and white strobes going off up into the dark (`level.heliAway`)
    const HA = run.level && run.level.heliAway;
    if (HA && run.has && run.has[HA.when] === true && n + 2 <= MAX_STROBES) {
      if (this._heliRun !== run) { this._heliRun = run; this._heliAt = undefined; } // (presentation's own clock of it: render never writes the run)
      const t0 = this._heliAt ?? (this._heliAt = time), k = Math.min(1, (time - t0) / HA.dur);
      if (k < 1) {
        const x = HA.from[0] + (HA.to[0] - HA.from[0]) * k, z = HA.from[1] + (HA.to[1] - HA.from[1]) * k, h = 160 + 380 * k;
        for (const [ox, col, ph] of [[-16, [1, 0.15, 0.1], 0], [16, [1, 1, 1], 0.5]]) {
          const pulse = Math.exp(-((((((time + ph) % 1) - 0.1) / 0.06)) ** 2));
          P.set(x + ox, h, z); S.setScalar(18 + 30 * pulse); M.compose(P, faceCam, S); this.strobes.setMatrixAt(n, M);
          C.setRGB(col[0], col[1], col[2]).multiplyScalar(0.25 + 1.2 * pulse); this.strobes.setColorAt(n, C); n++;
        }
      }
    }
    this.strobes.count = n; this.strobePools.count = pools;
    if (n) { this.strobes.instanceMatrix.needsUpdate = true; this.strobes.instanceColor.needsUpdate = true; }
    if (pools) { this.strobePools.instanceMatrix.needsUpdate = true; this.strobePools.instanceColor.needsUpdate = true; }
  }

  /**
   * @param {object} run  the mission run
   * @param {number} time game clock
   * @param {(e:object)=>{x:number,y:number}} posOf interpolated enemy position
   * @param {(x:number,y:number)=>boolean} onScreen
   * @param {(x:number,y:number)=>number} elevAt ground height at a point
   * @param {THREE.Quaternion} faceCam the camera-facing turn (glints)
   * @param {{x:number,y:number}} hero interpolated hero position
   */
  sync(run, time, posOf, onScreen, elevAt, faceCam, hero, rig = null, cam = null) {
    let cones = 0, lasers = 0, glints = 0, lights = 0, aimK = 0;
    for (const e of run.enemies) {
      if (!e.alive) continue;
      const t = e.type;
      if ((t.flashlight || e.torch) && cones < MAX_CONES) { // (D176: or his spawn's torch — the cistern)
        const at = posOf(e);
        if (onScreen(at.x, at.y)) {
          const flick = 1 + 0.03 * Math.sin(time * 23 + e.id); // a torch, not a lamp: a little life in it
          P.set(at.x + Math.cos(e.faceAngle) * 10, CONE.y + elevAt(at.x, at.y), at.y + Math.sin(e.faceAngle) * 10);
          Q.setFromAxisAngle(UP, -e.faceAngle); S.set(CONE.len * flick, 1, CONE.width);
          M.compose(P, Q, S); this.cones.setMatrixAt(cones++, M);
        }
      }
      if (t.sniper && e.active && glints < MAX_LASERS) { // (up high: his ground point may be off the screen while he is on it)
        const at = posOf(e), ai = e.ai, eh = (e.elev || 0) + 44;
        if (e.boss && ai.sees && ai.aim > aimK) aimK = ai.aim; // D213: his aim on the hero — the ring
        // (D203, user: "remove the laser pointer on all the sniper rifles": no beam — the glint warns)
        // the glint: always there once he is awake (where he is), brighter and faster as he aims
        const k = ai.aim > 0 ? 0.6 + 0.4 * Math.abs(Math.sin(time * (6 + ai.aim * 14))) : Math.max(0, Math.sin(time * 2.6 + e.id)) ** 6;
        if (k > 0.02) {
          P.set(at.x + Math.cos(e.faceAngle) * 12, eh + 3, at.y + Math.sin(e.faceAngle) * 12);
          S.setScalar(16 + k * 26); M.compose(P, faceCam, S); this.glints.setMatrixAt(glints++, M);
        }
      }
    }
    const L = run.mode && run.mode.searchlights;
    let heli = false;
    if (L) {
      for (const s of L) {
        if (!s.on || lights >= MAX_LIGHTS || (s.def.kind !== 'heli' && !onScreen(s.x, s.y))) continue; // (D203: a scene's own)
        const r = s.r, hot = s.hot;
        P.set(s.x, 1.2 + elevAt(s.x, s.y), s.y); Q.identity(); S.set(r * 2.3, 1, r * 2.3);
        M.compose(P, Q, S); this.discs.setMatrixAt(lights, M);
        C.setRGB(1, 1 - 0.55 * hot, 1 - 0.7 * hot); this.discs.setColorAt(lights, C);
        // the beam: from the lamp (the helicopter up south-west, the tower's top) down to the circle
        const D = s.def;
        let src = D.kind === 'heli' ? [s.x + BEAM_FROM.heli[0], BEAM_FROM.heli[1], s.y + BEAM_FROM.heli[2]] : [D.x, D.top || 320, D.y];
        if (D.kind === 'heli' && !heli && rig && cam) { const lamp = this._placeHeli(s, time, rig, cam); if (lamp) { heli = true; src = lamp; } } // D151
        DIR.set(src[0] - s.x, src[1], src[2] - s.y);
        const len = DIR.length(); DIR.normalize();
        P.set(s.x, 0, s.y); Q.setFromUnitVectors(UP, DIR); S.set(r * 0.85, len, r * 0.85);
        M.compose(P, Q, S); this.beams.setMatrixAt(lights, M);
        lights++;
      }
    }
    if (!heli && this.heli) this.heli.group.visible = false;
    if (!heli) this.heliGun = null;
    this._strobes(run, time, faceCam, onScreen); // D173
    this._fires(run, time, faceCam, onScreen);   // D173
    this._smoke(run, time, faceCam, onScreen);   // D198
    const counts = { lasers, glints };
    this._lab(run, time, faceCam, hero, counts); // D198
    this._cameraHeads(run, time, faceCam, onScreen, counts); // D199
    lasers = counts.lasers; glints = counts.glints;
    this.cones.count = cones; this.lasers.count = lasers; this.glints.count = glints;
    this.aimRing.visible = aimK > 0.02 && !!hero;
    if (this.aimRing.visible) { const r = 52 - 34 * aimK; this.aimRing.position.set(hero.x, 1.6 + elevAt(hero.x, hero.y), hero.y); this.aimRing.scale.set(r, 1, r); this.aimRing.material.opacity = 0.35 + 0.6 * aimK * (0.75 + 0.25 * Math.sin(time * (8 + aimK * 16))); }
    this.discs.count = this.beams.count = lights;
    for (const im of [this.cones, this.lasers, this.glints, this.discs, this.beams]) im.instanceMatrix.needsUpdate = true;
    if (lights) this.discs.instanceColor.needsUpdate = true;
  }

  /**
   * D151: the police helicopter (the user's pictures, data/propModels.js mf_heli) hovering at its lamp — its nose at
   * the beam's source, turned to the lit circle, its blurred main rotor spinning; built the first time (the flat's
   * atlas loaded). Game clock: a pause holds the rotor. → true when shown.
   */
  _placeHeli(s, time, rig, cam) {
    const tex = viewTextureOf('marseille_l02');
    if (!tex) return null;
    if (!this.heli) {
      const body = propGeometry('mf_heli'), rotor = propGeometry('mf_heli_rotor');
      if (!body || !rotor) return null;
      const group = new THREE.Group();
      const bm = new THREE.Mesh(body, new THREE.MeshLambertMaterial({ map: tex, vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide }));
      const spin = new THREE.Group();
      const rm = new THREE.Mesh(rotor, new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }));
      rm.renderOrder = 8;
      spin.position.set(0, HELI.rotorY, HELI.rotorZ);
      spin.add(rm);
      group.add(bm, spin);
      group.frustumCulled = false;
      this.scene.add(group);
      this.heli = { group, spin, mats: [bm.material, rm.material] };
    }
    const H = this.heli;
    for (const m of H.mats) if (m.map !== tex) { m.map = tex; m.needsUpdate = true; } // (the level's atlas, reloaded)
    // the point under the camera's ray through the view's corner spot, at its height (the camera's own perspective)
    const v = rig.view, C = cam.position, k = Math.max(0.05, (C.y - HELI.h) / C.y);
    const gx = rig.x - v.w / 2 + v.w * HELI.at[0], gz = rig.y - v.h / 2 + v.h * HELI.at[1];
    const nx = C.x + (gx - C.x) * k, nz = C.z + (gz - C.z) * k;
    const dt = H.t === undefined ? 1 : Math.min(0.25, Math.max(0, time - H.t)), f = 1 - Math.exp(-dt * HELI.follow);
    H.t = time;
    if (!H.nose || dt >= 1) H.nose = [nx, nz]; else { H.nose[0] += (nx - H.nose[0]) * f; H.nose[1] += (nz - H.nose[1]) * f; }
    const yaw = Math.min(HELI.yaw[1], Math.max(HELI.yaw[0], Math.atan2(s.x - H.nose[0], s.y - H.nose[1])));
    const y = HELI.h + Math.sin(time * 1.7) * HELI.bob;
    H.group.position.set(H.nose[0] - Math.sin(yaw) * HELI.nose, y - HELI.lamp, H.nose[1] - Math.cos(yaw) * HELI.nose);
    H.group.rotation.set(0.06, yaw, Math.sin(time * 0.9) * 0.03, 'YXZ'); // (the nose a little down, a slight sway)
    H.spin.rotation.y = (time * HELI.rotorSpin) % (Math.PI * 2);
    H.group.visible = true;
    // D173: its gun — under the nose (the rounds drawn flying out of it: Renderer3D tracers)
    this.heliGun = [H.nose[0], y - HELI.lamp - 6, H.nose[1]];
    return [H.nose[0], y - HELI.lamp, H.nose[1]];
  }

  hide() {
    this.cones.count = this.lasers.count = this.glints.count = this.discs.count = this.beams.count = 0; this.aimRing.visible = false;
    if (this.camHeads) this.camHeads.count = this.camMounts.count = this.camPoles.count = 0; // (D199; D204)
    if (this.beamsDim) this.beamsDim.count = 0; // (D205)
    if (this.heli) this.heli.group.visible = false;
    this.heliGun = null;
    this.strobes.count = this.strobePools.count = 0;
    this.flames.count = this.firePools.count = 0;
    this.smoke.count = 0; // (D198)
  }
}

const X_AXIS = new THREE.Vector3(1, 0, 0);
