// D199 (user: "the cars look bad — give them special attention"): the parked cars as real low-poly models — the chase's
// code-built car (render3d/ChaseCar.js: the body lofted, the cabin, the glass, the lights, the plates, the wheels) in
// each car's own paint and proportions (`car` of data/propModels.js: { paint: [base, hi, lo, dark, flank], kind }).
// D222 (user: "the cars' fronts and backs square, unreal — real models, rounded, real sizes"): every car of the levels
// so (the parking's, the police's, Istanbul's — `car: { look }`, data/carLooks.js), each of its own body kind (a saloon,
// a hatchback, a compact, an estate, an SUV, a van), sized to the prop's catalogue size with round wheels (one scale for
// its length and height — the roof where its height wants it). A prop long along y (its d) is turned so; its nose +x
// (rot 0, a prop long along x) / +y (one long along y), as the old pictures' fronts.
// One instanced mesh per car type (its paint baked in the vertex colours), one shared shiny material. The collision
// stays the prop's box (data/props.js). Presentation only.
import * as THREE from '../../lib/three.module.js';
import { PROP_MODELS } from '../data/propModels.js';
import { PROP_TYPES } from '../data/props.js';
import { CAR_LOOKS } from '../data/carLooks.js';
import { buildCarSized } from './ChaseCar.js';

const geoCache = new Map();
let material = null;

/** A prop type's car spec ({ kind, paint, police }) — its own, or its look's. */
export function carSpecOf(m) {
  const c = m && m.car;
  if (!c) return null;
  return c.look ? CAR_LOOKS[c.look] || null : c;
}

/** One car type's geometry (its foot at the origin, game units, sized as the prop: its length along its long side). */
function carGeometry(type) {
  if (geoCache.has(type)) return geoCache.get(type);
  const spec = carSpecOf(PROP_MODELS[type]), t = PROP_TYPES[type];
  const longZ = t.d > t.w, len = Math.max(t.w, t.d), wide = Math.min(t.w, t.d);
  const r = buildCarSized(spec, len, wide, t.h);
  if (!material) { material = r.material.clone(); material.reflectivity = 0.08; material.shininess = 70; material.envMap = r.sky; }
  else r.sky.dispose();
  r.material.dispose();
  if (longZ) r.geo.rotateY(-Math.PI / 2); // (its nose +x → +y: the old picture's front)
  r.geo.computeBoundingSphere();
  geoCache.set(type, r.geo);
  return r.geo;
}

/** The level's parked cars (propModels `custom: 'car'`) → instanced meshes, one per type ([] when none). */
export function buildParkedCars(props, shadows) {
  const byType = new Map();
  for (const p of props) {
    const m = PROP_MODELS[p.type];
    if (!m || m.custom !== 'car' || !carSpecOf(m) || p.drawn === false) continue;
    if (!byType.has(p.type)) byType.set(p.type, []);
    byType.get(p.type).push(p);
  }
  const out = [];
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1), Pv = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  for (const [type, list] of byType) {
    const mesh = new THREE.InstancedMesh(carGeometry(type), material, list.length);
    list.forEach((p, i) => {
      // (the prop's frame: rot 0 its length as the catalogue's; turned as the props' views turn: −(rot · 90° + yaw))
      Q.setFromAxisAngle(UP, -((p.rot | 0) * Math.PI) / 2 - (p.yaw || 0));
      mesh.setMatrixAt(i, M.compose(Pv.set(p.x, p.elev || 0, p.y), Q, S));
    });
    mesh.castShadow = shadows; mesh.receiveShadow = shadows;
    mesh.userData.sharedGeometry = true; // (kept for the next level that has the same car)
    mesh.computeBoundingSphere();
    out.push(mesh);
  }
  return out;
}
