// D199 (user: "the cars look bad — give them special attention"): the parked cars as real low-poly models — the chase's
// code-built car (render3d/ChaseCar.js: the body lofted, the cabin, the glass, the lights, the plates, the wheels) in
// each car's own paint and proportions (`car` of data/propModels.js: { paint: [base, hi, lo, dark, flank], kind }):
// a sedan as it is, an SUV / a crossover taller on a longer cabin, a coupe lower — sized to the prop's catalogue size.
// One instanced mesh per car type (its paint baked in the vertex colours), one shared shiny material. The collision
// stays the prop's box (data/props.js). Presentation only.
import * as THREE from '../../lib/three.module.js';
import { PROP_MODELS } from '../data/propModels.js';
import { PROP_TYPES } from '../data/props.js';
import { buildSedan, SEDAN_SIZE, SEDAN_WHEEL } from './ChaseCar.js';

const geoCache = new Map();
let material = null;

/** One car type's geometry (its foot at the origin, its nose +x, game units, sized w × h × d). */
function carGeometry(type) {
  if (geoCache.has(type)) return geoCache.get(type);
  const m = PROP_MODELS[type], t = PROP_TYPES[type], c = m.car, [base, hi, lo, dark, flank] = c.paint;
  const { body, wheel, material: mat } = buildSedan({ base, hi, lo, dark, flank }, false);
  if (!material) { material = mat.clone(); material.reflectivity = 0.08; material.shininess = 70; }
  // the front wheels joined to the body (parked: they do not turn)
  const parts = [body];
  for (const s of [-1, 1]) parts.push(wheel.clone().translate(SEDAN_WHEEL.x, SEDAN_WHEEL.y, s * SEDAN_WHEEL.z));
  let n = 0;
  for (const g of parts) n += g.attributes.position.count;
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3);
  let o = 0;
  for (const g of parts) { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); C.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(C, 3));
  // its own size: the length along x (the prop's w), the height, the width along z (its d); an SUV's cabin sits higher
  const sx = (t.w / SEDAN_SIZE.len), sy = (t.h / SEDAN_SIZE.high), sz = (t.d / SEDAN_SIZE.wide);
  geo.scale(sx, sy, sz);
  geo.computeBoundingSphere();
  for (const g of parts) g.dispose();
  geoCache.set(type, geo);
  return geo;
}

/** The level's parked cars (propModels `custom: 'car'`) → instanced meshes, one per type ([] when none). */
export function buildParkedCars(props, shadows) {
  const byType = new Map();
  for (const p of props) {
    const m = PROP_MODELS[p.type];
    if (!m || m.custom !== 'car' || !m.car || p.drawn === false) continue;
    if (!byType.has(p.type)) byType.set(p.type, []);
    byType.get(p.type).push(p);
  }
  const out = [];
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1), Pv = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  for (const [type, list] of byType) {
    const mesh = new THREE.InstancedMesh(carGeometry(type), material, list.length);
    list.forEach((p, i) => {
      // (the prop's frame: rot 0 its length east–west; the nose east — as the props' views turn: −(rot · 90° + yaw))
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
