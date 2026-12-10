// D151 (Marseille's rain — STORY_DESIGN_D133: night rain, the downpour, the dawn rain; the user's rain loop): falling
// streaks round the camera's target, drawn only over the open air — a mask of the level's zones under a roof
// (level.indoor: areas / zones; `all` — none of it is open) keeps the rooms dry. Presentation only: one LineSegments,
// the fall computed in its vertex shader from the game clock (a pause holds it); the count follows the quality preset's
// particles (none on low). A level asks for it with level.ambience.rain.
// D165 (Eastern Europe — the winter night, the blizzard): ambience.snow — the same open air, flakes instead of streaks
// (one Points mesh: big slow flakes swaying, carried by the wind, none settling); 'blizzard' — denser, faster, the wind
// hard across.
import * as THREE from '../../lib/three.module.js';
import { openAirMap } from '../core/openAir.js';
import { CAMERA } from '../config/camera.js';

// D200 (the audits FA-14 / VI-18: flakes falling outside by a south wall were seen over the hall / the lobby behind it —
// the tilted camera shows a point h up over the ground h·tan(tilt) north of it): a drop is drawn only where both its own
// ground point and the ground point it is seen over are open
const TAN_TILT = Math.tan((CAMERA.tilt * Math.PI) / 180);

// (D157, user: less rain — fewer drops, fainter; a level may thin it more: ambience.rainDensity)
const RAIN = { drops: 900, box: [1000, 700], top: 420, speed: 820, len: 26, wind: [-38, 10], cell: 16, alpha: 0.26 };
// D165: the snow's flakes (size — units across; sway — units side to side) and the blizzard's
const SNOW = {
  snow: { drops: 650, top: 380, speed: 62, wind: [-70, 20], sway: 14, size: 2.6, alpha: 0.85 },
  blizzard: { drops: 1500, top: 380, speed: 150, wind: [-300, 70], sway: 22, size: 2.2, alpha: 0.75 },
};

export class Rain {
  constructor(scene) {
    this.scene = scene;
    this.mesh = null;
    this.mask = null;
    this.level = null;
  }

  /** A new level: its mask of the open air (or nothing — no rain on this level). */
  setLevel(level, quality) {
    this.dispose();
    this.level = level;
    const A = level && level.ambience;
    const F = A && A.snow ? SNOW[A.snow === 'blizzard' ? 'blizzard' : 'snow'] : null; // D165
    const n = Math.round((F ? F.drops : RAIN.drops) * (quality && quality.particles != null ? quality.particles : 1) * ((A && A.rainDensity) || 1));
    if (!A || !(A.rain || F) || A.rainFx === false || n < 50 || (level.indoor && level.indoor.all)) return; // (rainFx false — heard, not drawn)
    // (D156: the cells of the open air — core/openAir.js; a level's own streak height `rainTop`: the flat's are kept
    // under its walls' tops, so the tilted camera never sees them over the rooms behind)
    const air = openAirMap(level);
    if (!air.any) return;
    // (R: open; G: the height it lands on / 2 — D157: the neighbouring houses' roofs)
    const W = air.W, H = air.H, data = new Uint8Array(W * H * 2);
    for (let k = 0; k < W * H; k++) { data[k * 2] = air.open[k] ? 255 : 0; data[k * 2 + 1] = Math.min(255, Math.round(air.base[k] / 2)); }
    const top = A.rainTop || (F ? F.top : RAIN.top);
    this.mask = new THREE.DataTexture(data, W, H, THREE.RGFormat, THREE.UnsignedByteType);
    this.mask.magFilter = this.mask.minFilter = THREE.NearestFilter;
    this.mask.needsUpdate = true;
    if (F) { this._snow(F, n, top, air, W, H, A); return; } // D165
    // each drop: its seed (x, z in the box, the phase of its fall) on both ends of its streak (end 0 / 1)
    const seed = new Float32Array(n * 2 * 3), end = new Float32Array(n * 2);
    let s = 0x9e3779b9;
    const rnd = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; };
    for (let k = 0; k < n; k++) {
      const a = rnd(), b = rnd(), c = rnd();
      for (let e = 0; e < 2; e++) { seed.set([a, b, c], (k * 2 + e) * 3); end[k * 2 + e] = e; }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 2 * 3), 3)); // (unused: the shader places them)
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 3));
    g.setAttribute('end', new THREE.BufferAttribute(end, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 }, uCenter: { value: new THREE.Vector2() }, uMask: { value: this.mask },
        uSize: { value: new THREE.Vector2(W * air.cell, H * air.cell) }, uBox: { value: new THREE.Vector2(...RAIN.box) },
        uAlpha: { value: A.rainAlpha || RAIN.alpha }, uVoid: { value: A.rainVoid === false ? 0 : 1 }, uTan: { value: TAN_TILT },
      },
      vertexShader: `
        attribute vec3 seed; attribute float end;
        uniform float uTime; uniform vec2 uCenter; uniform vec2 uBox; uniform sampler2D uMask; uniform vec2 uSize; uniform float uTan;
        varying vec2 vXZ; varying vec2 vSeen; varying float vEnd;
        void main() {
          float fall = fract(seed.z + uTime * ${(RAIN.speed / top).toFixed(4)});
          float y = ${top.toFixed(1)} * (1.0 - fall);
          vec2 drift = vec2(${RAIN.wind[0].toFixed(1)}, ${RAIN.wind[1].toFixed(1)}) * (1.0 - fall);
          vec2 xz = uCenter + (fract(seed.xy - uCenter / uBox) - 0.5) * uBox + drift;
          vec2 muv = xz / uSize;
          float base = (muv.x < 0.0 || muv.y < 0.0 || muv.x > 1.0 || muv.y > 1.0) ? 0.0 : texture2D(uMask, muv).g * 510.0; // (D157: onto a roof)
          vec3 p = vec3(xz.x, y + base, xz.y);
          if (end > 0.5) p += vec3(${(RAIN.wind[0] * RAIN.len / RAIN.speed).toFixed(3)}, ${RAIN.len.toFixed(1)}, ${(RAIN.wind[1] * RAIN.len / RAIN.speed).toFixed(3)});
          vXZ = xz; vSeen = vec2(xz.x, xz.y - p.y * uTan); vEnd = end;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `
        uniform sampler2D uMask; uniform vec2 uSize; uniform float uAlpha; uniform float uVoid;
        varying vec2 vXZ; varying vec2 vSeen; varying float vEnd;
        float openAt(vec2 w) { vec2 uv = w / uSize; return (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) ? uVoid : texture2D(uMask, uv).r; } // (D156: past the level's edge — its void's rule)
        void main() {
          if (openAt(vXZ) < 0.5 || openAt(vSeen) < 0.5) discard;
          gl_FragColor = vec4(0.78, 0.84, 0.95, uAlpha * (0.35 + 0.65 * vEnd));
        }`,
      transparent: true, depthWrite: false,
    });
    this.mesh = new THREE.LineSegments(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 12;
    this.scene.add(this.mesh);
  }

  /** D165: the flakes — one point each, falling slowly, swaying, carried by the wind; masked to the open air. */
  _snow(F, n, top, air, W, H, A) {
    const seed = new Float32Array(n * 3);
    let s = 0x2545f491;
    const rnd = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; };
    for (let k = 0; k < n * 3; k++) seed[k] = rnd();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); // (unused: the shader places them)
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 3));
    const f = (v) => v.toFixed(3);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 }, uCenter: { value: new THREE.Vector2() }, uMask: { value: this.mask },
        uSize: { value: new THREE.Vector2(W * air.cell, H * air.cell) }, uBox: { value: new THREE.Vector2(...RAIN.box) },
        uAlpha: { value: F.alpha }, uVoid: { value: A.rainVoid === false ? 0 : 1 }, uScale: { value: 400 }, uTan: { value: TAN_TILT },
      },
      vertexShader: `
        attribute vec3 seed;
        uniform float uTime; uniform vec2 uCenter; uniform vec2 uBox; uniform sampler2D uMask; uniform vec2 uSize; uniform float uScale; uniform float uTan;
        varying vec2 vXZ; varying vec2 vSeen;
        void main() {
          float fall = fract(seed.z + uTime * ${f(F.speed / top)} * (0.8 + 0.4 * seed.x));
          float y = ${top.toFixed(1)} * (1.0 - fall);
          float ph = seed.y * 40.0;
          vec2 drift = vec2(${f(F.wind[0])}, ${f(F.wind[1])}) * (1.0 - fall) + vec2(sin(uTime * 1.3 + ph), cos(uTime * 1.05 + ph)) * vec2(${f(F.sway)}, ${f(F.sway * 0.6)});
          vec2 xz = uCenter + (fract(seed.xy - uCenter / uBox) - 0.5) * uBox + drift;
          vec2 muv = xz / uSize;
          float base = (muv.x < 0.0 || muv.y < 0.0 || muv.x > 1.0 || muv.y > 1.0) ? 0.0 : texture2D(uMask, muv).g * 510.0;
          vec4 mv = modelViewMatrix * vec4(xz.x, y + base, xz.y, 1.0);
          vXZ = xz; vSeen = vec2(xz.x, xz.y - (y + base) * uTan);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = max(1.5, ${f(F.size)} * (0.6 + 0.8 * fract(seed.x * 13.7)) * uScale / -mv.z);
        }`,
      fragmentShader: `
        uniform sampler2D uMask; uniform vec2 uSize; uniform float uAlpha; uniform float uVoid;
        varying vec2 vXZ; varying vec2 vSeen;
        float openAt(vec2 w) { vec2 uv = w / uSize; return (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) ? uVoid : texture2D(uMask, uv).r; }
        void main() {
          if (openAt(vXZ) < 0.5 || openAt(vSeen) < 0.5) discard;
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          gl_FragColor = vec4(0.92, 0.95, 1.0, uAlpha * (1.0 - smoothstep(0.15, 0.5, d)));
        }`,
      transparent: true, depthWrite: false,
    });
    this.mesh = new THREE.Points(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 12;
    this.scene.add(this.mesh);
  }

  /** Each frame: the fall at the game clock, round the camera's target (D165: `scale` — the view's px per unit at 1
   * unit away: the flakes' size). */
  sync(time, cx, cy, scale = 0) {
    if (!this.mesh) return;
    const u = this.mesh.material.uniforms;
    u.uTime.value = time;
    u.uCenter.value.set(cx, cy);
    if (scale > 0 && u.uScale) u.uScale.value = scale;
  }

  dispose() {
    if (this.mesh) { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh = null; }
    if (this.mask) { this.mask.dispose(); this.mask = null; }
    this.level = null;
  }
}
