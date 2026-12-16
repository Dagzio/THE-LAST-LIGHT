// D205 (user: "make the posts knockable" — the chase): the pavements' lamp posts and bollards (level props marked `knock`,
// left out of the level's merged picture) drawn here — standing, or falling over where the car hit them (systems/Chase.js
// `_walkThings`: the post's obstacle `down`, `downAt`, `fallA`) and lying on the pavement; a standing lamp's glow at its
// head and its light on the ground, gone once it is down. Presentation only: it reads the run.
import * as THREE from '../../lib/three.module.js';
import { PropBuilder, buildProp } from './officeProps.js';
import { propGeometry, viewTextureOf } from './propViews.js';
import { PROP_MODELS } from '../data/propModels.js';
import { LAMP_GLOWS, PROP_LIGHTS } from '../data/lighting.js';
import { LIGHT_KINDS } from './officeLights.js';
import { CAMERA } from '../config/camera.js';

/** The kinds the car knocks down. */
export const KNOCKABLE = new Set(['street_light', 'rs_garden_lamp_lit', 'rs_street_bollard']);
const FALL = { time: 0.5, angle: 1.48 }; // s to lie down, rad (on its side, a little up on its head)
const BUILT_COLOURS = { metalDark: 0x2a2e35, metal: 0x7f858d, lampShade: 0xffe2b0, black: 0x16181c };
const P = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), QY = new THREE.Quaternion(), QF = new THREE.Quaternion();
const M = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), AX = new THREE.Vector3();

/** A code-built prop at the origin as one geometry in its plain colours. */
function builtGeometry(type) {
  const b = new PropBuilder();
  buildProp(b, { type, x: 0, y: 0, rot: 0 });
  const pos = [], nor = [], col = [], c = new THREE.Color();
  for (const [k, list] of b.parts) {
    c.set(BUILT_COLOURS[k] ?? 0x7f858d);
    for (const g of list) {
      const p = g.attributes.position, n = g.attributes.normal;
      for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(c.r, c.g, c.b); }
      g.dispose();
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

function softTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 1, 32, 32, 31);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export class ChasePosts {
  /** @param {THREE.Scene} scene @param {object} level */
  constructor(scene, level) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.items = [];
    level.props.forEach((p, i) => { if (p.knock && KNOCKABLE.has(p.type)) this.items.push({ p, i }); });
    this.meshes = new Map(); // type → { mesh, atlas, list }
    for (const it of this.items) {
      let e = this.meshes.get(it.p.type);
      if (!e) { e = { list: [], mesh: null, atlas: (PROP_MODELS[it.p.type] || {}).atlas || null }; this.meshes.set(it.p.type, e); }
      e.list.push(it);
    }
    const tex = softTexture();
    const lit = this.items.filter((it) => LAMP_GLOWS[it.p.type]);
    const pooled = this.items.filter((it) => PROP_LIGHTS[it.p.type]);
    const mk = (n, mat, order) => { const g = new THREE.PlaneGeometry(1, 1), im = new THREE.InstancedMesh(g, mat, Math.max(1, n)); im.frustumCulled = false; im.renderOrder = order; im.count = 0; this.group.add(im); return im; };
    this.glows = mk(lit.length * 2, new THREE.MeshBasicMaterial({ map: tex, color: 0xffd9a8, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), 6);
    this.pools = mk(pooled.length, new THREE.MeshBasicMaterial({ map: tex, color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }), 1);
    this.pools.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, pooled.length) * 3), 3);
    this.lampGain = level.lampGain ?? 1;
    this.tilt = (CAMERA.tilt * Math.PI) / 180;
    this.obs = null; this.obsN = -1;
  }

  /** Builds a type's instanced mesh once its picture is there (an atlas still loading — the next frame). */
  _mesh(type, e) {
    if (e.mesh) return e.mesh;
    let geo, mat;
    if (e.atlas) {
      const tex = viewTextureOf(e.atlas);
      if (!tex) return null;
      geo = propGeometry(type);
      if (!geo) return null;
      mat = new THREE.MeshLambertMaterial({ map: tex, vertexColors: !!geo.attributes.color, alphaTest: 0.5, side: THREE.DoubleSide });
    } else { geo = builtGeometry(type); mat = new THREE.MeshLambertMaterial({ vertexColors: true }); }
    e.mesh = new THREE.InstancedMesh(geo, mat, e.list.length);
    e.mesh.frustumCulled = false; e.mesh.castShadow = true;
    this.group.add(e.mesh);
    return e.mesh;
  }

  /** The prop's front (its quarter turns + its own turn), as OfficeScene's glows read it. */
  static front(p) {
    const rot = (p.rot | 0) & 3, B = (rot * Math.PI) / 2 + (p.yaw || 0);
    return p.yaw ? [-Math.sin(B), Math.cos(B)] : [[0, -1, 0, 1][rot], [1, 0, -1, 0][rot]];
  }

  sync(run, time, faceCam) {
    const obs = run.chase && run.chase.walkObs;
    if (obs && obs.length !== this.obsN) { this.obsN = obs.length; this.obs = new Map(obs.filter((o) => o.pi >= 0).map((o) => [o.pi, o])); }
    let ng = 0, np = 0;
    // D213 (the QA: ~450 thousand triangles at the chase's start — every post of the whole road was drawn each frame, an
    // instanced mesh is not culled by the view): only the posts near the car are given to the mesh (the camera rides on
    // it; the view's reach with a margin)
    const cx = run.chase.x ?? run.player.x, cy = run.chase.y ?? run.player.y, NEAR = 1250 * 1250;
    for (const [type, e] of this.meshes) {
      const mesh = this._mesh(type, e);
      let k = 0;
      e.list.forEach((it) => {
        const p = it.p, o = this.obs && this.obs.get(it.i), down = o && o.down;
        if ((p.x - cx) * (p.x - cx) + (p.y - cy) * (p.y - cy) > NEAR) return;
        const t = down ? Math.min(1, Math.max(0, (time - o.downAt) / FALL.time)) : 0, a = t * t * FALL.angle;
        QY.setFromAxisAngle(UP, -(((p.rot | 0) & 3) * Math.PI) / 2 - (p.yaw || 0));
        if (a > 0) { const cx = Math.cos(o.fallA), cz = Math.sin(o.fallA); AX.set(cz, 0, -cx).normalize(); QF.setFromAxisAngle(AX, a); Q.multiplyQuaternions(QF, QY); } else Q.copy(QY);
        if (mesh) { P.set(p.x, p.elev || 0, p.y); S.set(1, 1, 1); M.compose(P, Q, S); mesh.setMatrixAt(k++, M); }
        if (down) return;
        const G = LAMP_GLOWS[type];
        if (G) {
          const [f, sd, hy, size, kind] = G, K = LIGHT_KINDS[kind], [fx, fz] = ChasePosts.front(p);
          const x = p.x + fx * f - fz * sd, z = p.y + fz * f + fx * sd, y = (p.elev || 0) + hy;
          for (const [sz, kk] of [[size, 0.5], [size * 0.32, 1.1]]) {
            if (ng >= this.glows.instanceMatrix.count) break;
            P.set(x, y + Math.cos(this.tilt) * 8, z + Math.sin(this.tilt) * 8); S.set(sz, sz, 1); M.compose(P, faceCam, S); this.glows.setMatrixAt(ng, M);
            this.glows.setColorAt(ng, new THREE.Color(K.color[0] * kk * this.lampGain, K.color[1] * kk * this.lampGain, K.color[2] * kk * this.lampGain)); ng++;
          }
        }
        const L = PROP_LIGHTS[type];
        if (L && np < this.pools.instanceMatrix.count) {
          const [kind, f, s2, sx, sz] = L[0], K = LIGHT_KINDS[kind], [fx, fz] = ChasePosts.front(p), R = K.radius * 2;
          P.set(p.x + fx * f - fz * s2, 0.36, p.y + fz * f + fx * s2); Q.setFromAxisAngle(AX.set(1, 0, 0), -Math.PI / 2); S.set(R * sx, R * sz, 1); M.compose(P, Q, S); this.pools.setMatrixAt(np, M);
          const k2 = K.power * 0.9 * this.lampGain * 0.5; this.pools.instanceColor.setXYZ(np, K.color[0] * k2, K.color[1] * k2, K.color[2] * k2); np++;
        }
      });
      if (mesh) { mesh.count = k; mesh.instanceMatrix.needsUpdate = true; }
    }
    this.glows.count = ng; this.pools.count = np;
    this.glows.instanceMatrix.needsUpdate = this.pools.instanceMatrix.needsUpdate = true;
    if (this.glows.instanceColor) this.glows.instanceColor.needsUpdate = true;
    this.pools.instanceColor.needsUpdate = true;
  }

  dispose() {
    for (const c of [...this.group.children]) { c.geometry.dispose(); c.material.dispose(); this.group.remove(c); }
    this.scene.remove(this.group);
  }
}
