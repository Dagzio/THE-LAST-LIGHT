// Skinned human characters (D78 / D79) — the user's Tripo models with their Mixamo skeleton, animated by the user's
// Mixamo clips (assets/anims/human.json, tools/convert-anims.mjs). Presentation only: a HumanView reads the state it is
// given each frame and never touches the simulation.
//
// The models share the animation rig, so every bone's local rotation is copied as is; only the Hips (world rotation +
// position in cm in the files) is converted into the model's own Hips parent frame and scaled by its Hips height.
// Layers (D79):
//  - legs: idle / walk / run / walk back / strafe left / strafe right, mixed by the movement direction relative to the
//    facing (pistol: its own walk / run legs);
//  - upper body, two weapon sets — rifle (rifle, SMG) and pistol: relaxed (idle / run), aim (Firing Rifle held still /
//    Pistol Idle), reload (Reloading; D84 the pistol: "Pistol Reload" / "Pistol Reloading Idle"), hit, grenade toss
//    (the gun goes to the left hand while the right arm throws — works with both sets);
//  - full body: death, the rolls (D82 / D83), cover (Crouch Idle, kneeling fire, wall sneaks), busy, the takedown (D85);
//    moving crouched (D86): the legs of Crouched Sneaking / Crouch Walking, the arms of the crouch idle with the gun.
// D86: the locomotion clips play in step (one gait phase, offset by each clip's left-foot swing); the torso keeps the
// orientation the upper-body clips give it over whatever hips the legs' clip has (strafes turn them up to ±95°).
// D82: standing, the legs + hips come from the aim clip itself, and the body is turned by the barrel's measured yaw —
// the gun points exactly at the aim; the enemies pick random variants of idle / run / hit / reload / death.
// The node tree is cloned per character; geometry, texture, material and clips are shared.
import * as THREE from '../../lib/three.module.js';
import { HUMAN_ANIM } from '../data/humanModels.js';

const LOWER = new Set(['Hips', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'LeftToe_End',
  'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase', 'RightToe_End']);
const clean = (n) => (n || '').replace(/^mixamorig:?/, '');
// D151: the user's Blender rig (23 bones, no fingers) names its two upper spine bones its own way — Mixamo's names here
const RIG_ALIAS = { Chest: 'Spine1', UpperChest: 'Spine2' };
const setOf = (gunId) => (gunId === 'pistol' ? 'pistol' : 'rifle');
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a, b, v) => { const k = clamp01((v - a) / (b - a)); return k * k * (3 - 2 * k); };

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4();
const _axis = new THREE.Vector3();
const _tq = new THREE.Quaternion(), _tp = new THREE.Quaternion();
const _q3 = new THREE.Quaternion();
// D161: the tied pose's own scratch (the IK helpers reuse the ones above), the zip tie round his wrists
const _tw = new THREE.Quaternion(), _ta = new THREE.Vector3(), _tb = new THREE.Vector3(), _tc = new THREE.Vector3(), _td = new THREE.Vector3();
const _te = new THREE.Vector3(), _tf = new THREE.Vector3(), _tg = new THREE.Vector3(), _th = new THREE.Vector3(), _ti = new THREE.Vector3();
const X_AXIS = new THREE.Vector3(1, 0, 0);
// D212 (user: riders must sit on their bikes properly): the rider's pose's own scratch (the IK helpers reuse the ones above)
const _ra = new THREE.Vector3(), _rb = new THREE.Vector3(), _rc = new THREE.Vector3(), _rd = new THREE.Vector3(), _re = new THREE.Vector3();
const _rf = new THREE.Vector3(), _rh = new THREE.Vector3(), _ri = new THREE.Vector3(), _rj = new THREE.Vector3(), _rk = new THREE.Vector3();
const _rg = new THREE.Quaternion(), _rw = new THREE.Quaternion(), _rp = new THREE.Quaternion(), _rq = new THREE.Quaternion();
const _lq = new THREE.Quaternion(), _la = new THREE.Quaternion(), _lb = new THREE.Quaternion(); // (a limb: its parent's world turn, its two bones')
const RIDE_SIDES = [['Left', -1], ['Right', 1]]; // (a side's bones, its sign across the bike: + = its right)
const RIDE_Q = [0, 1, 2, 3, 4, 5].map(() => new THREE.Quaternion()); // (the world turns of the pelvis, the spine's bones, the neck, the head)
let _cb = null, _cq = null; // (the chain so far: the bone last put from the rest pose, its world turn)
let TIE_GEO = null, TIE_MAT = null;
const FOOTFALLS = [0.25, 0.75]; // D90: gait phases where a foot comes down (0 = the left foot's mid-swing)
const RAD2DEG = 180 / Math.PI, DEG2RAD = Math.PI / 180;
const UPW = new THREE.Vector3(0, 1, 0);
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** D124: V turned about the vertical through P by a (three's yaw); V itself, changed. */
function rotY(V, P, a) {
  const x = V.x - P.x, z = V.z - P.z, c = Math.cos(a), s = Math.sin(a);
  V.x = P.x + x * c + z * s; V.z = P.z - x * s + z * c;
  return V;
}
/** D124: a turn clip's turn (deg) at time t. */
function yawAt(TI, t, fps) {
  const y = TI.yaw, f = Math.max(0, Math.min(y.length - 1, t * fps)), i = Math.min(y.length - 2, Math.floor(f));
  return y[i] + (y[i + 1] - y[i]) * (f - i);
}
/** D124: where turn-clip steps stop — the landing (or the clip's end) past `from`° nearest the turn wanted. */
function stopFor(TI, from, want) {
  let best = TI.deg;
  for (const c of [...TI.steps, TI.deg]) if (c > from + 1 && Math.abs(c - want) < Math.abs(best - want)) best = c;
  return best;
}
/** D123: the time (s) in a turn clip at which it has turned `deg` (its per-frame turn table, never going back). */
function turnTime(TI, deg, fps) {
  const y = TI.yaw, n = y.length;
  if (deg <= y[0]) return 0;
  if (deg >= y[n - 1]) return TI.dur * 0.999;
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (y[m] < deg) lo = m; else hi = m; }
  const f = lo + (deg - y[lo]) / Math.max(1e-6, y[hi] - y[lo]);
  return Math.min(TI.dur * 0.999, f / fps);
}

/** One loaded model (hero / enemy): skeleton, clips for that skeleton, gun mounts. */
export class HumanTemplate {
  /**
   * @param {{root: THREE.Object3D, mesh: THREE.SkinnedMesh, bones: Map<string, THREE.Bone>}} model parseSkinnedGLB()
   * @param {object} anims assets/anims/human.json
   * @param {number} height game units
   */
  constructor(model, anims, height, ref = null) {
    this.root = model.root;
    this.mesh = model.mesh;
    const own = !model.bones.has('Spine1') && model.bones.has('Chest'); // D151: the user's own rig
    this.root.traverse((o) => { o.name = clean(o.name); if (own && RIG_ALIAS[o.name]) o.name = RIG_ALIAS[o.name]; });
    this.skeleton = this.mesh.skeleton;
    this.bones = own ? new Map([...model.bones].map(([n, b]) => [RIG_ALIAS[n] || n, b])) : model.bones;
    this.mesh.frustumCulled = false;
    this.root.updateMatrixWorld(true);
    // rest pose (world + local rotation per bone): the reference other models are retargeted against
    this.rest = { world: new Map(), local: new Map() };
    for (const [name, b] of this.bones) { this.rest.world.set(name, b.getWorldQuaternion(new THREE.Quaternion())); this.rest.local.set(name, b.quaternion.clone()); }
    // the top of the head: the Mixamo end bone, else (D151: a rig without it) the skin's highest point at rest
    let headTop = 1;
    if (this.bones.get('HeadTop_End')) headTop = this.bones.get('HeadTop_End').getWorldPosition(_v).y;
    else if (own) {
      const g = this.mesh.geometry;
      g.computeBoundingBox();
      headTop = new THREE.Vector3(0, g.boundingBox.max.y, 0).applyMatrix4(this.mesh.matrixWorld).y - 0.02;
    }
    this.scale = height / (headTop + 0.02);
    this.height = height;
    this.anims = anims;
    this.ref = ref;
    this.clips = this._buildClips(anims, ref);
    // ground speed of each clip (units/s): its travel, or (D86, "In Place" clips) the speed its planted foot implies;
    // gait — the phase of the left foot's swing (looping clips are played in step by it)
    this.rootSpeed = {};
    this.gait = {};
    this._measure(anims);
    this.mounts = { rifle: this._mount('rifle'), pistol: this._mount('pistol') };
    this.mount = this.mounts.rifle; // (dev viewer info)
  }

  _measure(anims) {
    const unitsPerCm = this.hipsK * this.scale;
    for (const id in anims.clips) {
      const c = anims.clips[id];
      this.rootSpeed[id] = (c.rootSpeed > 1 ? c.rootSpeed : (c.stride || 0) * HUMAN_ANIM.strideK) * unitsPerCm;
      if (Number.isFinite(c.off)) this.gait[id] = c.off;
    }
  }

  /**
   * D222: another clip set on the same rig (assets/anims/civil.json — the unarmed people's), added to this template once
   * (retargeted as the main set). The views made from now on — and the ones already out (HumanView._civil) — use it.
   */
  addClips(anims) {
    if (!anims || !anims.clips || anims.fps !== this.anims.fps) return false;
    const fresh = Object.fromEntries(Object.entries(anims.clips).filter(([id]) => !this.clips[id]));
    if (!Object.keys(fresh).length) return false;
    const set = { ...anims, clips: fresh };
    Object.assign(this.clips, this._buildClips(set, this.ref));
    this._measure(set);
    return true;
  }

  /**
   * D81: per-bone rest correction against a reference model whose bones match the clips (the hero): C = Rref⁻¹ · Rthis
   * (world rest rotations). null when every bone matches (then the clip rotations are copied as is).
   */
  _corrections(ref) {
    if (!ref) return null;
    const out = new Map();
    let differs = false;
    for (const [name, w] of this.rest.world) {
      const r = ref.world.get(name);
      if (!r) continue;
      const c = r.clone().invert().multiply(w);
      if (2 * Math.acos(Math.min(1, Math.abs(c.w))) > 0.035) differs = true; // > 2°
      out.set(name, c);
    }
    return differs ? out : null;
  }

  /**
   * Retargets one clip onto this skeleton (D81: the enemy's right arm bones are rolled up to 166° against the hero's):
   * the clip's world rotations on the reference rig (S) carry this rig's rest offset: T = S · C, local = Tparent⁻¹ · T
   * (Hips: into its parent frame). → name → Float32Array of local quaternions.
   */
  _retarget(c, corr, ref, pqInv) {
    const n = c.frames, hips = this.bones.get('Hips');
    const order = [];
    const visit = (b) => { order.push(b); for (const ch of b.children) if (ch.isBone) visit(ch); };
    visit(hips);
    const S = new Map(), T = new Map(), out = {};
    for (const b of order) { S.set(b.name, new THREE.Quaternion()); T.set(b.name, new THREE.Quaternion()); if (c.q[b.name]) out[b.name] = new Float32Array(n * 4); }
    const lq = new THREE.Quaternion(), loc = new THREE.Quaternion(), I = new THREE.Quaternion();
    for (let i = 0; i < n; i++) {
      for (const b of order) {
        const name = b.name, tr = c.q[name];
        if (tr) lq.fromArray(tr, i * 4); else lq.copy(ref.local.get(name) || this.rest.local.get(name) || I);
        const s = S.get(name), t = T.get(name);
        if (b === hips) s.copy(lq); else s.copy(S.get(b.parent.name)).multiply(lq);
        t.copy(s).multiply(corr.get(name) || I);
        if (!tr) continue;
        if (b === hips) loc.copy(pqInv).multiply(t); else loc.copy(T.get(b.parent.name)).invert().multiply(t);
        loc.toArray(out[name], i * 4);
      }
    }
    return out;
  }

  _buildClips(anims, ref) {
    const hips = this.bones.get('Hips');
    const parent = hips.parent;
    parent.updateMatrixWorld(true);
    const pInv = parent.matrixWorld.clone().invert();
    const pqInv = parent.getWorldQuaternion(new THREE.Quaternion()).invert();
    this.hipsUp = new THREE.Vector3(0, 1, 0).applyQuaternion(pqInv).normalize(); // D86: the vertical in the Hips' parent frame
    this.hipsK = hips.getWorldPosition(_v).y / HUMAN_ANIM.srcHipsCm;
    const corr = this._corrections(ref);
    this.retargeted = !!corr;
    this.hipsLocal = this.hipsLocal || {}; // (D222: additive — a second set joins the first)
    this.hipsPos = this.hipsPos || {};
    this.localQ = this.localQ || {};
    const out = {};
    for (const [id, c] of Object.entries(anims.clips)) {
      const n = c.frames;
      const times = new Float32Array(n);
      for (let i = 0; i < n; i++) times[i] = Math.min(c.duration, i / anims.fps);
      const full = [], upper = [], lower = [];
      const re = corr ? this._retarget(c, corr, ref, pqInv) : null;
      this.localQ[id] = {};
      for (const [name, vals] of Object.entries(c.q)) {
        if (!this.bones.has(name)) continue;
        const values = re ? re[name] : Float32Array.from(vals);
        if (name === 'Hips' && !re) for (let i = 0; i < n; i++) _q.fromArray(values, i * 4).premultiply(pqInv).toArray(values, i * 4);
        // keep each track on one hemisphere (no flips when the mixer interpolates)
        for (let i = 1; i < n; i++) {
          const d = values[i * 4] * values[i * 4 - 4] + values[i * 4 + 1] * values[i * 4 - 3] + values[i * 4 + 2] * values[i * 4 - 2] + values[i * 4 + 3] * values[i * 4 - 1];
          if (d < 0) for (let k = 0; k < 4; k++) values[i * 4 + k] = -values[i * 4 + k];
        }
        this.localQ[id][name] = values;
        if (name === 'Hips') this.hipsLocal[id] = values;
        const tr = new THREE.QuaternionKeyframeTrack(`${name}.quaternion`, times, values);
        full.push(tr);
        (LOWER.has(name) ? lower : upper).push(tr);
      }
      const pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        _v.set(c.hips[i * 3], c.hips[i * 3 + 1], c.hips[i * 3 + 2]).multiplyScalar(this.hipsK).applyMatrix4(pInv);
        _v.toArray(pos, i * 3);
      }
      this.hipsPos[id] = pos;
      const hp = new THREE.VectorKeyframeTrack('Hips.position', times, pos);
      full.push(hp);
      lower.push(hp);
      out[id] = {
        full: new THREE.AnimationClip(id, c.duration, full),
        upper: new THREE.AnimationClip(`${id}.upper`, c.duration, upper),
        lower: new THREE.AnimationClip(`${id}.lower`, c.duration, lower),
        duration: c.duration,
        turn: c.turn || 0, // D114: degrees the clip turns (its Hips' turn taken out by the converter)
        turnYaw: c.turnYaw || null, turnSteps: c.turnSteps || [], // D123: the turn so far per frame (deg), the feet's landings
      };
    }
    return out;
  }

  /** Poses this template's own skeleton at a clip time (one-off measurements). Returns a restore function. */
  _pose(id, time) {
    const c = this.anims.clips[id];
    const f = Math.max(0, Math.min(c.frames - 1, Math.round(time * this.anims.fps)));
    const rest = [];
    for (const b of this.skeleton.bones) rest.push([b, b.quaternion.clone(), b.position.clone()]);
    for (const [name, vals] of Object.entries(this.localQ[id])) {
      const b = this.bones.get(name);
      b.quaternion.fromArray(vals, f * 4);
      if (name === 'Hips') b.position.fromArray(this.hipsPos[id], f * 3);
    }
    this.root.updateMatrixWorld(true);
    return () => { for (const [b, q, p] of rest) { b.quaternion.copy(q); b.position.copy(p); } this.root.updateMatrixWorld(true); };
  }

  _palm(side, out) {
    const hand = this.bones.get(`${side}Hand`), mid = this.bones.get(`${side}HandMiddle1`);
    hand.getWorldPosition(out);
    if (mid) out.lerp(mid.getWorldPosition(_v2), 0.55);
    return out;
  }

  /**
   * Gun mount of a weapon set: grip at the right palm, the barrel (rifle: right palm → left palm in the "fire" pose;
   * pistol: along the forearm in the "pIdle" pose), level-ish. → { pos, quat } local to RightHand, the same gun moved to
   * the LEFT hand while the right arm throws a grenade (carry: { pos, quat } local to LeftHand, at the toss hand-off
   * moment), `yaw` — the barrel's angle vs the facing in the aim pose (sim angle, + = right side), grip / dir in the
   * character frame (+X forward, game units).
   */
  _mount(set) {
    const R = this.bones.get('RightHand'), L = this.bones.get('LeftHand'), RF = this.bones.get('RightForeArm');
    if (!R || !L || !RF) return null;
    const pose = set === 'pistol' ? 'pIdle' : 'fire';
    let restore = this._pose(pose, 0.33);
    const gripR = this._palm('Right', new THREE.Vector3());
    const barrel = new THREE.Vector3();
    if (set === 'pistol') barrel.copy(R.getWorldPosition(new THREE.Vector3())).sub(RF.getWorldPosition(_v2));
    else barrel.copy(this._palm('Left', new THREE.Vector3())).sub(gripR);
    barrel.y *= set === 'pistol' ? 0.15 : 0.25;
    barrel.normalize();
    const side = new THREE.Vector3().crossVectors(barrel, new THREE.Vector3(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(side, barrel).normalize();
    const gunWorldQ = new THREE.Quaternion().setFromRotationMatrix(_m.makeBasis(barrel, up, side));
    const quat = R.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(gunWorldQ);
    const pos = gripR.clone().applyMatrix4(R.matrixWorld.clone().invert());
    const s = this.scale;
    const out = {
      pos, quat,
      yaw: Math.atan2(-barrel.x, barrel.z),
      grip: { f: gripR.z * s, s: -gripR.x * s, h: gripR.y * s },
      dir: { f: barrel.z, s: -barrel.x, h: barrel.y },
      up: { f: up.z, s: -up.x, h: up.y },
    };
    restore();
    // the left-hand carry for the grenade toss: the gun keeps its direction of the hand-off moment, and the LEFT palm
    // holds it (D81) — a pistol by its grip, a long gun by the fore-end — in LeftHand space
    restore = this._pose('throw', HUMAN_ANIM.throwHandOff);
    const one = new THREE.Vector3(1, 1, 1);
    const gunM = new THREE.Matrix4().compose(pos, quat, one).premultiply(R.matrixWorld);
    const gq = new THREE.Quaternion().setFromRotationMatrix(_m.extractRotation(gunM));
    const barrelW = new THREE.Vector3(1, 0, 0).applyQuaternion(gq);
    const held = this._palm('Left', new THREE.Vector3()).addScaledVector(barrelW, -(set === 'pistol' ? 0 : HUMAN_ANIM.carryForeEnd) / this.scale);
    gunM.compose(held, gq, one);
    const local = L.matrixWorld.clone().invert().multiply(gunM);
    const cp = new THREE.Vector3(), cq = new THREE.Quaternion(), cs = new THREE.Vector3();
    local.decompose(cp, cq, cs);
    out.carry = { pos: cp, quat: cq };
    restore();
    return out;
  }

  /**
   * D212 (user: riders must sit on their bikes properly): a set's gun in the LEFT hand held as the right one holds it
   * (a rider fires from the hand on the car's side, the other keeps the handlebar) — the right hand's mount mirrored
   * across the body in the rest pose: the body is the same on both sides, whatever the two hands' own bone axes are.
   * → { pos, quat } local to LeftHand (made once).
   */
  leftMount(set) {
    const m = this.mounts[set], R = this.bones.get('RightHand'), L = this.bones.get('LeftHand');
    if (!m || !R || !L) return null;
    if (!m.left) {
      this.root.updateMatrixWorld(true);
      const one = new THREE.Vector3(1, 1, 1), gun = new THREE.Matrix4().compose(m.pos, m.quat, one).premultiply(R.matrixWorld);
      const x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(), p = new THREE.Vector3().setFromMatrixPosition(gun);
      gun.extractBasis(x, y, z);
      x.normalize(); y.normalize();
      x.x = -x.x; y.x = -y.x; p.x = -p.x; // (the barrel, the gun's up and its place mirrored; its side follows them — the gun itself is not mirrored)
      z.crossVectors(x, y);
      const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
      const local = L.matrixWorld.clone().invert().multiply(new THREE.Matrix4().compose(p, q, one));
      const lp = new THREE.Vector3(), lq = new THREE.Quaternion();
      local.decompose(lp, lq, new THREE.Vector3());
      m.left = { pos: lp, quat: lq };
    }
    return m.left;
  }

  /** Muzzle of a gun (tip { x along the barrel, y up } in its baked frame) in the character frame, aim-compensated. */
  muzzle(gunId, tip) {
    const m = this.mounts[setOf(gunId)];
    if (!m) return { f: 20, s: 4, h: 34 };
    const t = typeof tip === 'number' ? { x: tip, y: 0 } : tip;
    const f = m.grip.f + m.dir.f * t.x + m.up.f * t.y, sd = m.grip.s + m.dir.s * t.x + m.up.s * t.y, h = m.grip.h + m.dir.h * t.x + m.up.h * t.y;
    const c = Math.cos(-m.yaw), sn = Math.sin(-m.yaw);
    return { f: f * c - sd * sn, s: f * sn + sd * c, h };
  }

  /**
   * A new character: its own bones + mixer, shared geometry / clips. @param {THREE.Material} material
   * @param {number} variant per-character number; with `mixed` (enemies, D82) it picks random clip variants
   */
  instantiate(material, variant = 0, mixed = false) {
    const root = this.root.clone(true);
    const byName = new Map();
    let mesh = null;
    root.traverse((o) => { if (o.isBone) byName.set(o.name, o); if (o.isSkinnedMesh) mesh = o; });
    const bones = this.skeleton.bones.map((b) => byName.get(b.name));
    mesh.bind(new THREE.Skeleton(bones, this.skeleton.boneInverses), mesh.bindMatrix);
    mesh.material = material;
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    const v = new HumanView(this, root, mesh, byName, pickClips(this.clips, variant, mixed));
    v.variant = variant; // (D222: his idle / walk among the civil set's)
    return v;
  }
}

/**
 * D82: the clip of each role for one character. The hero (mixed = false) keeps the base set; every enemy gets a random
 * (per-character, stable) pick among the user's variants of the same action.
 */
function pickClips(C, variant, mixed) {
  const base = { walk: 'walk', idle: 'idle', run: 'run', hit: 'hit', reload: 'reload', die: 'die', turnR: 'turnR', turnL: 'turnL' };
  if (!mixed) return base;
  let h = (Math.imul(Math.abs(variant | 0) + 1, 2654435761) >>> 0);
  const pick = (list) => { const id = list[h % list.length]; h = (Math.imul(h ^ (h >>> 15), 2246822519) >>> 0) + 7; return C[id] ? id : list[0]; };
  return {
    walk: C.rwalk ? 'rwalk' : 'walk', // D83 (user request): the enemies walk with "Rifle Walk"
    idle: pick(['idle', 'idle2']),
    run: pick(['run', 'run2', 'run3']),
    hit: pick(['hit', 'hit2']),
    reload: pick(['reload', 'reload2']),
    die: pick(['die', 'die2', 'die3']),
    // D123 (user's clips, signed for the enemies): their own turn on the spot
    turnR: C.eTurnR ? 'eTurnR' : 'turnR', turnL: C.eTurnL ? 'eTurnL' : 'turnL',
  };
}

/**
 * D222 (the user's clips for the unarmed — need.txt): what a man without a gun does standing (`act` of his spawn / actor
 * data) → the civil set's clip (assets/anims/civil.json). Standing idle — one of the idles; walking / running scared —
 * the set's own gaits; hiding — terrified; turning on the spot — the turn clips.
 */
export const CIVIL_ACTS = {
  talk: 'cTalk', talk2: 'cTalk2', talk3: 'cTalk3', argue: 'cArgue', no: 'cNo', point: 'cPoint', text: 'cText', phone: 'cPhone',
  phonePace: 'cPhonePace', pickup: 'cPickup', drink: 'cDrink', greet: 'cGreet', clap: 'cClap', look: 'cLook',
  sit: 'cSitIdle', sitTalk: 'cSitTalk', sitClap: 'cSitClap', terrified: 'cTerrified',
};
const CIVIL_IDLES = ['cIdle', 'cIdle2', 'cLook', 'cIdle'];
const CIVIL_WALKS = ['cWalk', 'cWalk2'];
const CIVIL_IDS = [...new Set([...Object.values(CIVIL_ACTS), ...CIVIL_IDLES, ...CIVIL_WALKS, 'cRun', 'cvTurnL', 'cvTurnR'])];
const CIVIL_GAITS = new Set([...CIVIL_WALKS, 'cRun']);

// leg / upper-body layers by ROLE (the clip of a role comes from pickClips); the rest are fixed clips
const LEGS = ['back', 'backRun', 'strafeL', 'strafeR', 'pWalk', 'pRun', 'pStrafeL', 'pStrafeR'];
const UPPER = ['fire', 'throw', 'pIdle', 'pWalk', 'pRun'];
const FIRE_POSE_T = 0.33;   // the aim pose = "Firing Rifle" held at this time (the gun mount is measured on it)
const _pt = new THREE.Vector3();
// D229 (the lighting audit E5: ~10 vectors and 2 turns made per armed man per frame): the two-bone IK's own scratch —
// _leftGrip and _reach only (never one inside the other; _rotateWorld uses none of them; a caller's target is not one)
const _ikA = new THREE.Vector3(), _ikB = new THREE.Vector3(), _ikC = new THREE.Vector3(), _ikT = new THREE.Vector3();
const _ikBA = new THREE.Vector3(), _ikBC = new THREE.Vector3(), _ikN = new THREE.Vector3(), _ikC2 = new THREE.Vector3();
const _ikAT = new THREE.Vector3(), _ikAx = new THREE.Vector3(), _ikE = new THREE.Vector3();
const _ikRQ = new THREE.Quaternion(), _ikHQ = new THREE.Quaternion();

/**
 * One character on screen. update(dt, st) — st: { speed (units/s), moveRel (movement direction minus facing, rad, sim
 * convention: + = to the right), aim (bool), reload (0…1 progress, < 0 = no), hitAge (s since the last hit), deadAge
 * (s since death, < 0 = alive), shotAge (s since the last shot), throwAim (bool: a grenade is being aimed), throwAge
 * (s since the last throw, Infinity = none), dodge (0…1 roll progress, < 0 = none), crouch (bool: behind low cover) }.
 */
export class HumanView {
  constructor(tpl, root, mesh, bones, pick) {
    this.tpl = tpl;
    this.mesh = mesh;
    this.bones = bones;
    this.group = new THREE.Group();   // placed and turned by the renderer (faces +X)
    this.wrap = new THREE.Group();
    this.wrap.rotation.y = Math.PI / 2;
    this.wrap.scale.setScalar(tpl.scale);
    this.wrap.add(root);
    this.group.add(this.wrap);
    this.hand = bones.get('RightHand');
    this.leftHand = bones.get('LeftHand');
    this.mixer = new THREE.AnimationMixer(root);
    const C = tpl.clips;
    this.pick = pick;
    // every action + its clip id (D86: the torso fix reads the hips of the clips driving the upper body)
    this.acts = [];
    this.idOf = new Map();
    const act = (clip) => {
      const a = this.mixer.clipAction(clip); a.play(); a.setEffectiveWeight(0);
      const m = /^(.*?)(\.(upper|lower))?$/.exec(clip.name);
      this.acts.push(a); this.idOf.set(a, m[1]); a.upperDriver = m[3] !== 'lower';
      return a;
    };
    this.L = {};
    for (const k of LEGS) if (C[k]) this.L[k] = act(C[k].lower);
    this.L.walk = act(C[pick.walk].lower);
    this.L.idle = act(C[pick.idle].lower);
    this.L.run = act(C[pick.run].lower);
    // D82: standing while aiming, the legs + hips come from the aim clip itself (Pistol Idle / Firing Rifle) — mixed
    // with another clip's hips the torso turned away and the gun pointed 40–45° off the aim
    this.L.pIdle = act(C.pIdle.lower);
    this.L.fire = act(C.fire.lower);
    this.L.fire.timeScale = 0;
    this.L.fire.time = FIRE_POSE_T;
    this.U = {};
    for (const k of UPPER) if (C[k]) this.U[k] = act(C[k].upper);
    this.U.idle = act(C[pick.idle].upper);
    this.U.run = act(C[pick.run].upper);
    this.U.hit = act(C[pick.hit].upper);
    this.U.reload = act(C[pick.reload].upper);
    this.reloadDur = C[pick.reload].duration;
    for (const k of ['reload', 'hit', 'throw', 'fire']) if (this.U[k]) this.U[k].timeScale = 0; // time set from the state
    // D161 (user, the audit: the unarmed — the dispatcher, the ship's crew — held an invisible pistol): the torso of the
    // plain walk / run (their arms are put by _looseArms: every clip of the set holds a gun)
    if (C.walk && C.run3) {
      this.U.uWalk = act(C.walk.upper.clone()); this.U.uRun = act(C.run3.upper.clone()); this.U.uStand = act(C.walk.upper.clone());
      for (const a of [this.U.uWalk, this.U.uRun, this.U.uStand]) a.timeScale = 0;
    }
    this.dieId = pick.die; // D161: a takedown's victim falls on from his knees (HUMAN_ANIM.takedownDeath)
    if (this.U.fire) this.U.fire.time = FIRE_POSE_T;
    // full-body layers: the death, the rolls (D82 / D83), cover (D83), busy idle (D83)
    const once = (id) => { const a = act(C[id].full); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.timeScale = 0; return a; };
    const held = (id, t = 0) => { if (!C[id]) return null; const a = act(C[id].full); a.timeScale = 0; a.time = t; return a; };
    const loop = (id) => (C[id] ? act(C[id].full) : null);
    this.die = once(pick.die);
    this.dieDur = C[pick.die].duration;
    this.dodges = {};
    for (const id of ['dodge', 'dodge2']) if (C[id]) this.dodges[id] = { a: once(id), dur: C[id].duration };
    this.dodge = this.dodges.dodge ? this.dodges.dodge.a : null; // (dev viewer)
    // cover (D83): low — kneeling (rifle: Idle Crouching, pistol: Pistol Kneeling Idle), kneeling fire (Crouch Rapid
    // Fire held / Pistol Kneeling Idle), kneeling strafes along it; high — back to it, the gun up (Peek And Aim held at
    // its start), sneaking sideways (Left / Right Cover Sneak); Stand To Crouch / Crouch To Standing between them
    this.cv = {
      // D85 (user): crouched in cover — "Crouch Idle" (both guns), moving along — the "Crouch Walk Strafe" clips
      // D88 (user): only the Cover/Crouch clips, for both guns (Pistol Kneeling Idle is gone)
      lowIdle: loop('crouchIdle2'), lowFire: held('crouchFire', 0.3),
      pKneel: loop('pKneel'), // D102 (user): firing over low cover with the pistol — Pistol Kneeling Idle
      // D86: moving crouched — the LEGS of "Crouched Sneaking Left / Right" (sideways) and "Crouch Walking" (forward /
      // back); the arms keep the gun as in the crouch idle (the sneaks are unarmed clips)
      lowL: C.crouchL ? act(C.crouchL.lower) : null, lowR: C.crouchR ? act(C.crouchR.lower) : null,
      walk: C.crouchWalk ? act(C.crouchWalk.lower) : null,
      upRifle: C.crouchIdle2 ? act(C.crouchIdle2.upper) : null,
      // D90 (user): behind LOW cover — back to it in "Male Crouch Pose", moving along it — the whole "Crouched Sneaking
      // Left / Right" clips (the stealth crouch out of cover keeps the clips above)
      coverIdle: held('crouchPose', 0),
      coverSL: C.crouchL ? act(C.crouchL.full) : null, coverSR: C.crouchR ? act(C.crouchR.full) : null,
      // D90: leaning out of high cover — the user's left / right takes (by the side of the corner)
      peekL: held('peekL', 0), peekR: held('peekR', 0), highL: loop('coverL'), highR: loop('coverR'),
      toCrouch: held('toCrouch'), toStand: held('toStand'),
    };
    // D106: the lower half of each full-body cover clip (the legs kept while the upper body reloads in cover)
    this.coverLower = new Map();
    const coverIds = { coverIdle: 'crouchPose', lowIdle: 'crouchIdle2', lowFire: 'crouchFire', pKneel: 'pKneel', coverSL: 'crouchL', coverSR: 'crouchR', peekL: 'peekL', peekR: 'peekR', highL: 'coverL', highR: 'coverR' };
    for (const [k, id] of Object.entries(coverIds)) {
      const a = this.cv[k];
      if (!a || !C[id]) continue;
      const lo = act(C[id].lower); lo.timeScale = 0;
      this.coverLower.set(a, lo);
    }
    // D108: restored (lost in the D106 edit — the takedown clip never played)
    this.takedownAct = C.takedown ? held('takedown') : null; // D85 stealth: the takedown from behind
    this.takedownDur = C.takedown ? C.takedown.duration : 1;
    // D110: the legs of the stand ↔ kneel clips — standing up from low cover with the pistol (its arms on top)
    const lower = (id) => { if (!C[id]) return null; const a = act(C[id].lower); a.timeScale = 0; return a; };
    this.riseLo = { up: lower('toStand'), down: lower('toCrouch') };
    // D114 (user): turning on the spot — the legs of the user's turn clips (standing / crouched, right / left)
    // D123: the hero's / the enemies' own standing turns (pickClips), the crouch turns for both
    const turnIds = { R: pick.turnR, L: pick.turnL, cR: 'cTurnR', cL: 'cTurnL' };
    this.turnActs = {};
    this.turnInfo = {};
    for (const [k, id] of Object.entries(turnIds)) {
      this.turnActs[k] = lower(id);
      if (C[id] && C[id].turnYaw && C[id].turnYaw.length > 1) {
        const y = C[id].turnYaw;
        this.turnInfo[k] = { dur: C[id].duration, deg: y[y.length - 1], yaw: y, steps: C[id].turnSteps };
      }
    }
    // D124: the legs' own facing (three's world yaw; null = with the body), the steps under way, how this one steps
    this.legYaw = null;
    this.legSeq = null;      // { key (clip) | ik, from, to, … } — two steps turning the legs
    this.legQuiet = 0;       // s since the body last turned against the legs
    this.lastBodyYaw = null;
    this.turnKey = '';
    this.stepClips = pick.turnR !== 'turnR'; // the enemies step with their own clips; the hero from his stance (IK)
    this.legsOk = false; this.legsCrouch = false; this.legsDt = 0;
    this.turnStepping = false;
    this.crouchIdle = this.cv.lowIdle; this.crouchWalk = null; // (dev viewer)
    this.trans = null;       // { a: action, from, to (clip s), dur (s), age (s) } — a stand ↔ kneel transition playing
    this.lowWas = false;
    this.busy = loop('files'); // D83: a posted enemy going through the files (until alerted)
    this.w = { move: 0, run: 0, aim: 0, reload: 0, dead: 0, throw: 0, dodge: 0, low: 0, high: 0, lowAim: 0, busy: 0, coverReload: 0, turn: 0, f: 1, b: 0, l: 0, r: 0, tied: 0, civ: 0 }; // (D222: civ — the civil set's share)
    this.dodgeId = 'dodge';
    // D84: the user's two pistol reloads ("Pistol Reload" with a step, "Pistol Reloading Idle" in place): upper body +
    // its own legs while standing (no twist against Pistol Idle's hips); the time follows the reload's progress
    this.pRel = {};
    for (const id of ['pReload', 'pReload2']) {
      if (!C[id]) continue;
      const u = act(C[id].upper), l = act(C[id].lower);
      u.timeScale = l.timeScale = 0;
      this.pRel[id] = { u, l, dur: C[id].duration };
    }
    this.pRelId = this.pRel.pReload2 ? 'pReload2' : 'pReload';
    this.guns = {};
    this.gun = null;
    this.gunId = '';
    this.set = 'rifle';
    this.inLeft = false;
    this.muzzle = null;
    this.aimYaw = 0;
    this.phase = Math.random(); // D86: the shared gait phase (cycles) of the locomotion clips (presentation only)
    // D86: the bones turned after the mixer (torso fix, recoil) and their last mixer-given rotation
    // (D120: + the left arm — the pistol's two-handed grip is set by IK after the mixer)
    // (D124: + the hips and the legs — turned / put by IK in settleLegs)
    this.touched = ['Spine', 'Neck', 'Head', 'RightArm', 'RightHand', 'RightForeArm', 'LeftArm', 'LeftForeArm', 'LeftHand', 'Hips', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'].filter((n) => bones.get(n)).map((n) => [bones.get(n), bones.get(n).quaternion.clone()]); // (D159: + RightArm — the tied arms; D161: + Neck, Head — his head hung)
    this.torsoTwist = 0;        // D86: the last torso fix (rad, dev / checks)
    this.gaitHz = 0;            // D87: the legs' cadence (gait cycles/s) this frame — the footsteps follow it
    this.footfalls = 0;         // D90: feet put down so far (the footstep one-shots follow it)
  }

  /**
   * D86: every looping locomotion clip in `list` is played IN STEP — one shared phase (advanced by the weighted cadence
   * of the clips at this ground speed), each clip offset by its own left-foot swing — so forward + strafe (diagonals),
   * walk ↔ run and the crouch set blend without the feet crossing. `back` plays the given clips in reverse.
   */
  _gaitStep(dt, sp, list, back) {
    const R = this.tpl.rootSpeed, G = this.tpl.gait, A = HUMAN_ANIM;
    let wsum = 0, fsum = 0;
    for (const a of list) {
      if (!a) continue;
      const w = a.getEffectiveWeight();
      if (w < 1e-3) continue;
      const id = this.idOf.get(a), dur = a.getClip().duration;
      const max = /run|Run/.test(id) ? A.runRateMax : A.walkRateMax;
      // D95 (user: feet sliding after a stop): standing (he has stopped, the walk only fading out) the legs hold still
      const rate = sp < 2 ? 0 : Math.min(max, Math.max(0.6, sp / (R[id] || 30)));
      fsum += (w * rate) / dur;
      wsum += w;
    }
    if (wsum > 0) {
      // D90: a foot comes down at a quarter cycle after each foot's mid-swing (phase 0 = the left foot's) — counted
      // for the footstep sounds that follow the legs (main.js)
      const p0 = this.phase, p1 = p0 + (dt * fsum) / wsum;
      for (const at of FOOTFALLS) if ((p0 < at && p1 >= at) || (p0 < at + 1 && p1 >= at + 1)) this.footfalls += 1;
      this.phase = p1 % 1;
      this.gaitHz = Math.max(this.gaitHz, fsum / wsum); // D87: the cadence (cycles/s) — the footsteps' pace
    }
    for (const a of list) {
      if (!a) continue;
      a.timeScale = 0;
      const id = this.idOf.get(a), dur = a.getClip().duration;
      const ph = (back && back.has(a) ? 1 - this.phase : this.phase) + (G[id] || 0);
      a.time = (ph - Math.floor(ph)) * dur * 0.999;
    }
  }

  /**
   * D86: the torso keeps the pose of the clips that drive the upper body, whatever the legs' hips do — the strafe /
   * back / crouch-sneak clips turn the hips up to ±55°, and the aim pose rides on them (the gun swung off the aim, then
   * the whole body was turned back by it and the legs walked crooked). The hips' yaw against the weighted hips of the
   * upper-body clips (at their current times) is taken off the Spine.
   */
  _torsoFix() {
    const tpl = this.tpl, fps = tpl.anims.fps, up = tpl.hipsUp;
    let sx = 0, sy = 0, sz = 0, sw = 0, tw = 0;
    for (const a of this.acts) {
      if (!a.upperDriver) continue;
      const w = a.getEffectiveWeight();
      if (w < 1e-3) continue;
      const id = this.idOf.get(a), arr = tpl.hipsLocal[id];
      if (!arr) continue;
      const n = arr.length / 4, f = Math.max(0, Math.min(n - 1, Math.round(a.time * fps))) * 4;
      let x = arr[f], y = arr[f + 1], z = arr[f + 2], qw = arr[f + 3];
      if (tw > 0 && x * sx + y * sy + z * sz + qw * sw < 0) { x = -x; y = -y; z = -z; qw = -qw; }
      sx += x * w; sy += y * w; sz += z * w; sw += qw * w; tw += w;
    }
    const hips = this.bones.get('Hips'), spine = this.bones.get('Spine');
    if (tw < 1e-3 || !hips || !spine) { this.torsoTwist = 0; return; }
    _q.set(sx, sy, sz, sw).normalize();                        // the reference hips (parent frame)
    _q2.copy(_q).multiply(_tq.copy(hips.quaternion).invert()); // C = ref · now⁻¹ (parent frame)
    let ang = 2 * Math.atan2(_q2.x * up.x + _q2.y * up.y + _q2.z * up.z, _q2.w); // (its turn about the vertical, checks)
    this.torsoTwist = -Math.atan2(Math.sin(ang), Math.cos(ang));
    if (1 - Math.abs(_q2.w) < 1e-6) return;
    // the whole correction (turn + lean), not only the yaw: the spine's world rotation gets C (taken to the world)
    hips.parent.updateMatrixWorld(true);
    hips.parent.getWorldQuaternion(_tp);
    _q2.premultiply(_tp).multiply(_tq.copy(_tp).invert());     // Cw = P · C · P⁻¹
    hips.updateMatrixWorld(true);
    spine.getWorldQuaternion(_q).premultiply(_q2);             // the spine's corrected world rotation
    hips.getWorldQuaternion(_tq);
    spine.quaternion.copy(_tq.invert().multiply(_q));
  }

  /**
   * D222: the unarmed's own clips (the civil set — once the template has it: render3d/Renderer3D.js loads it with a level
   * that has unarmed people) — made on first use; null without the set (the old way: the walk's torso, his own arms).
   */
  _civil() {
    if (this.civ) return this.civ;
    const C = this.tpl.clips;
    if (!C.cIdle) return null;
    const acts = {}, w = {}, h = (Math.imul(Math.abs(this.variant | 0) + 3, 2654435761) >>> 0);
    for (const id of CIVIL_IDS) {
      if (!C[id]) continue;
      const a = this.mixer.clipAction(C[id].full);
      a.play(); a.setEffectiveWeight(0);
      a.time = (((h >>> 3) % 997) / 997) * C[id].duration; // (each one somewhere else in his take — the crowds never in step)
      this.acts.push(a); this.idOf.set(a, id); a.upperDriver = true;
      acts[id] = a; w[id] = 0;
    }
    const idle = CIVIL_IDLES[h % CIVIL_IDLES.length], walk = CIVIL_WALKS[(h >>> 5) % CIVIL_WALKS.length];
    this.civ = { acts, w, idle: acts[idle] ? idle : 'cIdle', walk: acts[walk] ? walk : 'cWalk', yaw: null, turnT: 0, turnDir: 1 };
    w[this.civ.idle] = 1;
    return this.civ;
  }

  /**
   * D222: the civil set's clip of this moment, crossfaded in — walking / running (scared or fast: the run), terrified
   * where he hides, a step round on the spot while he turns, his `act` (talking, the phone, a drink, seated…) or his idle;
   * `total` — the weight the layers leave it.
   */
  _civilStep(dt, st, sp, total, k) {
    const c = this.civ, yaw = this.group.rotation.y;
    const dy = c.yaw === null ? 0 : wrapA(yaw - c.yaw);
    c.yaw = yaw;
    const rate = dt > 1e-4 ? dy / dt : 0;
    if (Math.abs(rate) > 1.1 && sp < 4 && !st.scared) { c.turnT = 0.4; c.turnDir = Math.sign(rate); } else c.turnT = Math.max(0, c.turnT - Math.max(0, dt));
    const actId = st.act ? CIVIL_ACTS[st.act] : null;
    let target;
    if (sp > 4) target = (st.scared || sp > HUMAN_ANIM.runFrom) && c.acts.cRun ? 'cRun' : c.walk;
    else if (st.scared && c.acts.cTerrified) target = 'cTerrified';
    else if (c.turnT > 0 && c.acts.cvTurnL && !(actId && /^cSit/.test(actId))) target = c.turnDir > 0 ? 'cvTurnL' : 'cvTurnR';
    else target = actId && c.acts[actId] ? actId : c.idle;
    const a = Math.min(1, k * 1.4);
    for (const id in c.acts) {
      c.w[id] += ((id === target ? 1 : 0) - c.w[id]) * a;
      c.acts[id].setEffectiveWeight(c.w[id] * total);
    }
    // the gaits in step with the ground speed (the other takes run at their own pace)
    const gaits = [];
    for (const id of CIVIL_GAITS) if (c.acts[id] && c.w[id] > 1e-3) gaits.push(c.acts[id]);
    if (gaits.length) this._gaitStep(dt, sp, gaits);
    for (const id of CIVIL_GAITS) if (c.acts[id] && c.w[id] <= 1e-3) c.acts[id].timeScale = 0;
  }

  /** Adds a gun model (shared geometry, baked: grip at 0, barrel +X, game units) for weapon key `id`. */
  addGun(id, geometry, material, k = 1) {
    if (!this.hand) return;
    const g = new THREE.Mesh(geometry, material);
    g.scale.setScalar(k / this.tpl.scale); // (D199: `k` — an enemy's pistol a size up)
    g.castShadow = true;
    g.visible = false;
    g.userData.tip = geometry.userData.tip || { x: 10, y: 0 };
    this.hand.add(g);
    this.guns[id] = g;
  }

  _mountGun(left) {
    const g = this.gun, m = this.tpl.mounts[this.set];
    if (!g || !m) return;
    const hand = left ? this.leftHand : this.hand;
    if (g.parent !== hand) hand.add(g);
    const t = left ? m.carry : m;
    g.position.copy(t.pos);
    g.quaternion.copy(t.quat);
    this.inLeft = left;
  }

  setGun(id) {
    const g = this.guns[id] || null;
    if (g === this.gun && id === this.gunId) return;
    if (this.gun) this.gun.visible = false;
    this.gun = g;
    this.gunId = id;
    this.set = setOf(id);
    if (g) {
      g.visible = true;
      this._mountGun(false);
      if (this.muzzle) { g.add(this.muzzle); this.muzzle.position.set(g.userData.tip.x + 0.6, g.userData.tip.y, 0); }
    }
  }

  /** A flash object that sits on the muzzle of the current gun. */
  attachMuzzle(obj) {
    this.muzzle = obj;
    if (this.gun) { this.gun.add(obj); obj.position.set(this.gun.userData.tip.x + 0.6, this.gun.userData.tip.y, 0); }
  }

  update(dt, st) {
    const A = HUMAN_ANIM, w = this.w, tpl = this.tpl, L = this.L, U = this.U, R = tpl.rootSpeed;
    const k = Math.min(1, Math.max(0, dt) * A.blendRate);
    const dead = st.deadAge >= 0;
    const unarmed = !!st.unarmed && !!this.U.uWalk; // D161: no gun in his hands — his own arms
    const civ = unarmed ? this._civil() : null;     // D222: …and his own clips (the civil set), once it is there
    const pistol = this.set === 'pistol' && !unarmed;
    const ease = (key, target, rate = 1) => { w[key] += (target - w[key]) * Math.min(1, k * rate); return w[key]; };

    // ---- full-body layers: death, the rolls (D82 / D83), cover (D83), busy idle (D83)
    const live = 1 - ease('dead', dead ? 1 : 0, 1.2);
    const rollId = st.dodgeClip && this.dodges[st.dodgeClip] ? st.dodgeClip : 'dodge';
    const rolling = !dead && st.dodge >= 0 && !!this.dodges[rollId];
    if (rolling) { w.dodge = 1; this.dodgeId = rollId; } else ease('dodge', 0, 2.5); // starts at once, blends out as he gets up
    // D85: the takedown — a full-body clip like the roll (its time follows the takedown's progress)
    const tdOn = !dead && st.takedown >= 0 && !!this.takedownAct;
    if (tdOn) w.td = 1; else ease('td', 0, 2.5);
    const dg = 1 - (1 - (this.dodges[this.dodgeId] ? w.dodge : 0)) * (1 - (w.td || 0));
    const cv = this.cv;
    const lowOn = !dead && !rolling && !tdOn && (st.cover === 'low' || !!st.crouch) && !!cv.lowIdle;
    // D110 (user): firing from low cover he stands up ("Crouch To Standing With Rifle"), fires standing and sits back
    // ("Stand To Crouch"); st.rise 0 kneeling … 1 standing drives the clip's time. The kneeling layers fade out as the clip
    // comes in, the standing layers (aim) take over at the top; the pistol keeps the clip's legs and its own arms
    const riseK = lowOn && st.cover === 'low' && st.rise > 0 ? Math.min(1, st.rise) : 0;
    const riseClipW = riseK > 0 && riseK < 1 ? smooth(0, 0.12, riseK) * (1 - smooth(0.88, 1, riseK)) : 0;
    const kneelK = 1 - smooth(0, 0.12, riseK);
    // D87: aiming in high cover = leaning out of its corner ("Female Peek And Aim" by the lean, st.peek 0…1)
    const peekK = st.cover === 'high' ? st.peek || 0 : 0;
    // D101 (user video: the peek looked awful — the Peek And Aim clips lean / aim sideways and down while the rounds fly
    // to the aim behind the wall): back to the wall he holds the cover pose; leaning out it fades away (by the lean)
    // into the plain standing aim pose while the body turns to the aim through the open side (MissionRun)
    const highOn = !dead && !rolling && st.cover === 'high' && (!st.aim || peekK > 0) && !!(cv.peekL || cv.peekR);
    const lowW = ease('low', lowOn ? 1 : 0, 1.3) * (1 - dg) * kneelK;
    const highW = ease('high', highOn ? 1 : 0, 1.3) * (1 - dg) * (1 - lowW) * (1 - smooth(0, 1, peekK));
    const busyW = ease('busy', st.busy && !(civ && st.act) && !dead && this.busy ? 1 : 0, 0.8) * (1 - dg) * (1 - lowW) * (1 - highW); // (D222: a civilian's own work clip instead)
    // stand ↔ kneel: the user's transition clips, a short part of each, blended over the layers
    if (lowOn !== this.lowWas) {
      this.lowWas = lowOn;
      const a = lowOn ? cv.toCrouch : cv.toStand;
      this.trans = a && !rolling && !dead ? (lowOn ? { a, from: 0.3, to: 1.15, dur: 0.5, age: 0 } : { a, from: 0.1, to: 0.8, dur: 0.45, age: 0 }) : null;
    }
    let tr = 0;
    if (this.trans) {
      const T = this.trans;
      T.age += Math.max(0, dt);
      const q = T.age / T.dur;
      if (q >= 1 || rolling || dead || riseK > 0) { T.a.setEffectiveWeight(0); this.trans = null; } else {
        tr = (1 - smooth(0.55, 1, q)) * live * (1 - dg);
        T.a.time = T.from + (T.to - T.from) * smooth(0, 1, q);
      }
    }
    const fullW = lowW + highW + busyW;
    const left0 = live * (1 - dg) * (1 - fullW) * (1 - tr) * (1 - riseClipW); // what is left for the leg + upper-body layers
    // D222: an unarmed man (the civil set loaded) — his own full-body clips take it all (not crouched, tied, rolling, at
    // his files)
    const civOn = !!civ && !dead && !rolling && !tdOn && !st.tied && !lowOn && !highOn && !(st.busy && !st.act);
    const civK = civ ? ease('civ', civOn ? 1 : 0, 1.2) : 0;
    const civW = left0 * civK, normal = left0 * (1 - civK);

    // ---- legs: direction weights (forward / back / left / right) and walk → run by speed
    const sp = dead ? 0 : st.speed;
    this.gaitHz = 0; // (set by the gait steps below)
    const move = ease('move', Math.min(1, sp / 12));
    const rel = Number.isFinite(st.moveRel) ? st.moveRel : 0;
    const cf = Math.cos(rel), sr = Math.sin(rel);
    let f = Math.max(0, cf), b = Math.max(0, -cf), r = Math.max(0, sr), l = Math.max(0, -sr);
    const sum = f + b + r + l || 1;
    f = ease('f', f / sum); b = ease('b', b / sum); r = ease('r', r / sum); l = ease('l', l / sum);
    const run = ease('run', smooth(A.runFrom, A.runTo, sp));
    const fwdWalk = pistol ? L.pWalk : L.walk, fwdRun = pistol ? L.pRun : L.run;
    // D86: the user's strafes per gun (Pistol Strafe / Rifle Strafe), running backwards — Rifle Run Backwards
    const sideL = (pistol && L.pStrafeL) || L.strafeL, sideR = (pistol && L.pStrafeR) || L.strafeR;
    const backRun = L.backRun || null;
    for (const a of Object.values(L)) a.setEffectiveWeight(0);
    // standing: the pistol stance always; with a long gun the aim stance while aiming (aim weight from last frame)
    const stand = (1 - move) * normal;
    // D84: which pistol reload clip this reload plays (picked per reload by the renderer), its legs while standing
    // D95 (user: running, reloading and stopping slid the feet): the reload clip's own legs only for a reload begun
    // standing still; begun on the move he keeps the pistol stance's planted legs
    // D125 (user: reloading on the spot SOMETIMES stepped in place): "Pistol Reload" is a reload on the walk (its feet
    // step all through) — the renderer's random pick gave it to a standing reload half the time, its legs walking on the
    // spot. Begun standing still, a reload now always plays the in-place "Pistol Reloading Idle"; on the move either (the
    // walk's legs under it) — kept for the whole reload. Its legs stand still in the clip but apart from the stance's:
    // blending them in / out slid the feet — the stance's planted legs stay (HUMAN_ANIM.reloadLegs = 0; the torso fix
    // keeps the reload's arms on the stance's hips)
    if (st.reload >= 0 && !this.wasReloading) {
      this.relStill = sp < 2;
      const pickId = this.relStill && this.pRel.pReload2 ? 'pReload2' : st.reloadClip;
      if (pickId && this.pRel[pickId]) this.pRelId = pickId;
    }
    this.wasReloading = st.reload >= 0;
    const PR = this.pRel[this.pRelId];
    for (const r0 of Object.values(this.pRel)) { r0.u.setEffectiveWeight(0); r0.l.setEffectiveWeight(0); }
    const wr = PR ? w.reload : 0; // the reload weight of the last frame (like w.aim below)
    const relLegs = PR && this.relStill ? wr * A.reloadLegs : 0;
    if (pistol) { L.pIdle.setEffectiveWeight(stand * (1 - relLegs)); if (PR) PR.l.setEffectiveWeight(stand * relLegs); }
    else { L.fire.setEffectiveWeight(stand * w.aim); L.idle.setEffectiveWeight(stand * (1 - w.aim)); }
    fwdWalk.setEffectiveWeight(move * f * (1 - run) * normal);
    fwdRun.setEffectiveWeight(move * f * run * normal);
    if (L.back) L.back.setEffectiveWeight(move * b * (backRun ? 1 - run : 1) * normal);
    if (backRun) backRun.setEffectiveWeight(move * b * run * normal);
    if (sideL) sideL.setEffectiveWeight(move * l * normal);
    if (sideR) sideR.setEffectiveWeight(move * r * normal);
    // D86: all the leg clips in step (one gait phase, offset per clip by its left-foot swing)
    this._gaitStep(dead ? 0 : dt, sp, [fwdWalk, fwdRun, L.back, backRun, sideL, sideR]);
    // D114 (user: the turn clips, the enemies too): turning on the spot — the turn clip's legs (right / left; crouched in
    // the stealth crouch), its time following the body's own turn (the clip's degrees over its length, looped); the
    // stance legs fade meanwhile, the upper body keeps its gun pose
    // D124 (user: the D123 turns looked like the body just sliding round on the spot — the body turns far faster than a
    // step): the LEGS lag behind the body and catch up in steps (settleLegs, after the renderer places the model): the
    // torso twists over them up to `start`°, then two steps turn the legs under it. The enemies step with their own turn
    // clips (at the clips' own pace, the legs turned by the clip's frame — the planted foot stays put), the hero from his
    // own stance (procedural, the feet put by IK); crouched — the crouch turn clips. Here: the clip's weight and frame
    const TS = A.turnSteps;
    const crouchTurn = lowOn && !!st.crouch;
    this.legsOk = !dead && !rolling && !tdOn && sp < TS.below && st.cover !== 'low' && st.cover !== 'high' && !this.trans && riseK <= 0 && civK < 0.5; // (D222: a civilian's own clips step for him)
    this.legsCrouch = crouchTurn;
    this.legsDt = Math.max(0, dt);
    if (!this.legsOk && this.legSeq) this.legSeq = null;
    const sq = this.legSeq;
    for (const a of Object.values(this.turnActs)) if (a) a.setEffectiveWeight(0);
    const clipOn = !!(sq && sq.key && sq.crouch === crouchTurn);
    const tw = ease('turn', clipOn ? 1 : 0, clipOn ? TS.blendIn : TS.blendOut);
    if (clipOn) { this.turnKey = sq.key; this.turnActs[sq.key].time = sq.time; }
    const turnA = this.turnKey && (this.turnKey[0] === 'c') === crouchTurn ? this.turnActs[this.turnKey] : null;
    const turnLegs = (wa) => { if (turnA) turnA.setEffectiveWeight(wa * tw); };
    if (tw > 0.001 && !crouchTurn && turnA) {
      for (const a of [L.pIdle, L.fire, L.idle, PR && PR.l]) if (a) a.setEffectiveWeight(a.getEffectiveWeight() * (1 - tw));
      turnLegs(stand);
    }

    // D222: the civil set's clip (its weight — what the layers above leave)
    if (civ) this._civilStep(dt, st, sp, civW, k);

    // ---- upper body
    const reloading = !dead && st.reload >= 0;
    const throwing = !dead && (st.throwAim || st.throwAge < A.throwRelease);
    const thr = ease('throw', throwing ? 1 : 0, 1.6);
    const rl = ease('reload', reloading ? 1 : 0, 1.5) * (1 - thr);
    const am = ease('aim', !dead && st.aim && !reloading ? 1 : 0) * (1 - rl) * (1 - thr);
    const hit = !dead && st.hitAge < A.hitTime ? Math.sin((st.hitAge / A.hitTime) * Math.PI) : 0;
    const relaxed = Math.max(0, 1 - rl - am - thr);
    const up = normal * (1 - hit * 0.8);
    for (const a of Object.values(U)) a.setEffectiveWeight(0);
    if (pistol) {
      // pistol: Pistol Idle is the ready / aim pose; walking and running swing the arms of their clips; the reload is
      // the user's clip (D84), its time following the reload's progress
      // D119 (user: the enemies' left hand stuck out forward with the pistol): `armsReady` — walking / running he keeps the
      // two-handed ready pose of Pistol Idle (as the hero does), not the clips' raised gun and swinging left arm
      const moving = st.armsReady ? 0 : move * f;
      U.pIdle.setEffectiveWeight((am + (PR ? 0 : rl) + relaxed * (1 - moving)) * up);
      if (PR) {
        PR.u.setEffectiveWeight(rl * up);
        if (reloading) { PR.u.time = PR.l.time = Math.min(0.999, st.reload) * PR.dur; }
      }
      U.pWalk.setEffectiveWeight(relaxed * moving * (1 - run) * up);
      U.pRun.setEffectiveWeight(relaxed * moving * run * up);
      U.pWalk.timeScale = U.pRun.timeScale = 0; // the arms swing in step with the legs (D86)
      U.pWalk.time = fwdWalk.time;
      U.pRun.time = fwdRun.time;
    } else if (unarmed) {
      // D161: unarmed — the torso of the walk / run in step with the legs (the arms: _looseArms after the mixer)
      const moving = move * f;
      U.uStand.setEffectiveWeight(relaxed * (1 - moving) * up);
      U.uWalk.setEffectiveWeight(relaxed * moving * (1 - run) * up);
      U.uRun.setEffectiveWeight(relaxed * moving * run * up);
      U.uStand.time = 0;
      this._inStep(U.uWalk); this._inStep(U.uRun);
    } else {
      const moving = move * f * run;
      U.idle.setEffectiveWeight(relaxed * (1 - moving) * up);
      U.run.setEffectiveWeight(relaxed * moving * up);
      U.run.timeScale = 0;
      U.run.time = fwdRun.time;
      U.fire.setEffectiveWeight(am * up);       // held still at FIRE_POSE_T: a steady aim (the kick is procedural)
      U.reload.setEffectiveWeight(rl * up);
      if (reloading) U.reload.time = Math.min(0.999, st.reload) * this.reloadDur;
    }
    U.hit.setEffectiveWeight(hit * normal);
    if (hit > 0) U.hit.time = A.hitFrom + Math.min(1, st.hitAge / A.hitTime) * A.hitSpan;
    // grenade toss: while aiming, the arm winds up and holds; on the throw the clip plays on from the hold
    let tossT = -1;
    if (thr > 0.001) {
      tossT = st.throwAim && !(st.throwAge < A.throwRelease) ? Math.min(A.throwHold, A.throwStart + (st.throwAimAge || 0)) : A.throwHold + Math.max(0, st.throwAge);
      tossT = Math.min(tpl.clips.throw.duration * 0.999, tossT);
      U.throw.time = tossT;
      U.throw.setEffectiveWeight(thr * up);
    }
    // full body
    this.die.setEffectiveWeight(1 - live);
    if (dead) this.die.time = Math.min(this.dieDur, st.deadAge + (st.deathFrom ? A.takedownDeath[this.dieId] || 0 : 0)); // (D161: a takedown — on from his knees)
    for (const [id, d] of Object.entries(this.dodges)) {
      d.a.setEffectiveWeight(id === this.dodgeId ? (this.dodges[this.dodgeId] ? w.dodge : 0) * (1 - (w.td || 0)) * live : 0);
      if (rolling && id === rollId) d.a.time = Math.min(0.999, st.dodge) * d.dur;
    }
    if (this.takedownAct) {
      this.takedownAct.setEffectiveWeight((w.td || 0) * live);
      if (tdOn) { const a = st.takedownFrom ?? 0, b = st.takedownTo ?? this.takedownDur; this.takedownAct.time = Math.min(this.takedownDur * 0.999, a + (b - a) * st.takedown); }
    }
    // cover: kneeling / kneeling fire / kneeling strafes; back to it / sneaking sideways (in place clips: own pace)
    const lowAim = ease('lowAim', lowOn && st.aim ? 1 : 0, 1.5);
    const cm = Math.min(1, sp / 10), lr = l + r || 1, shL = l / lr, shR = r / lr;
    const fw = (a, v) => { if (a) a.setEffectiveWeight(a.getEffectiveWeight() + v); };
    for (const a of Object.values(cv)) if (a) a.setEffectiveWeight(0);
    for (const a of this.coverLower.values()) a.setEffectiveWeight(0);
    const lw = lowW * live * (1 - tr), hw = highW * live * (1 - tr);
    const inLow = st.cover === 'low' && !!cv.coverIdle;
    // D126 (user): the grenade yard's crouched dummies with a pistol (st.kneelAim) kneel aiming it in both hands —
    // "Pistol Kneeling Idle" — not the rifle's crouch idle
    const kneelAim = !inLow && (!!st.kneelAim || !!st.tied) && !!cv.pKneel && (pistol || !!st.tied); // (D159: a captive kneels — one knee down, his arms tied over the clip's)
    fw(inLow ? cv.coverIdle : kneelAim ? cv.pKneel : cv.lowIdle, lw * (1 - cm) * (1 - lowAim)); // D90: back to low cover — Male Crouch Pose
    if (crouchTurn && tw > 0.001 && turnA && !inLow && cv.lowIdle) {
      // D114: crouched and turning (the stealth crouch) — the crouch turn's legs, the crouch idle's arms
      const wa = cv.lowIdle.getEffectiveWeight();
      cv.lowIdle.setEffectiveWeight(wa * (1 - tw));
      turnLegs(wa); // (D123: both ways, crossfaded)
      if (cv.upRifle) cv.upRifle.setEffectiveWeight(cv.upRifle.getEffectiveWeight() + wa * tw);
    }
    // D88: the Cover/Crouch firing clip for the long guns; D102 (user): the pistol fires kneeling (Pistol Kneeling Idle)
    const lowFireA = pistol && cv.pKneel ? cv.pKneel : cv.lowFire;
    fw(lowFireA, lw * (1 - cm) * lowAim);
    let crouchBack = null;
    if (inLow) {
      // D90: along low cover (back to it) — the whole Crouched Sneaking Left / Right clips; firing over it — kneeling fire
      fw(cv.coverSL, lw * cm * shL * (1 - lowAim)); fw(cv.coverSR, lw * cm * shR * (1 - lowAim));
      fw(lowFireA, lw * cm * lowAim);
    } else if (cv.walk) {
      // D85 stealth crouch (not in cover): forward / back — the crouch walk (backwards played in reverse), sideways —
      // D86 "Crouched Sneaking Left / Right"
      const fb = f + b, side = l + r, tot = fb + side || 1;
      fw(cv.walk, lw * cm * (fb / tot));
      fw(cv.lowL, lw * cm * (l / tot)); fw(cv.lowR, lw * cm * (r / tot));
      if (b > f) crouchBack = this._backSet || (this._backSet = new Set([cv.walk]));
      fw(cv.upRifle, lw * cm); // the gun-holding arms over the crouched legs (D88: Crouch Idle's, both guns)
    }
    // D90: high cover — back to it; leaning out of the corner plays the user's take for that side (st.peekSide: +1 his
    // right, −1 his left)
    const peekA = (st.peekSide < 0 ? cv.peekL : cv.peekR) || cv.peekL || cv.peekR;
    fw(peekA, hw * (1 - cm));
    if (peekA) peekA.time = 0; // D101: only its first frame — back to the wall, the gun up (the lean is the aim pose)
    fw(cv.highL, hw * cm * shL); fw(cv.highR, hw * cm * shR);
    // the crouch / cover set in step too (its own clips; the stand clips are idle while it plays)
    if (lw + hw > 1e-3) this._gaitStep(dt, sp, [cv.walk, cv.lowL, cv.lowR, cv.coverSL, cv.coverSR, cv.highL, cv.highR], crouchBack);
    // D106 (user): reloading in cover (not leaning out) — the cover pose keeps its legs (its lower half), the upper body
    // plays the gun's reload clip (eased in / out)
    const rc = ease('coverReload', !dead && st.reload >= 0 && (st.cover === 'low' || st.cover === 'high') && !(peekK > 0) ? 1 : 0, 2);
    if (rc > 0.001 && lw + hw > 1e-3) {
      for (const [a, lo] of this.coverLower) {
        const wa = a.getEffectiveWeight();
        if (wa < 1e-4) continue;
        a.setEffectiveWeight(wa * (1 - rc)); lo.setEffectiveWeight(wa * rc); lo.time = a.time;
      }
      const RU = pistol ? PR && PR.u : U.reload;
      if (RU) {
        RU.setEffectiveWeight(RU.getEffectiveWeight() + rc * (lw + hw));
        if (st.reload >= 0) RU.time = Math.min(0.999, st.reload) * (pistol ? PR.dur : this.reloadDur);
      }
    }
    if (this.trans) this.trans.a.setEffectiveWeight(tr);
    // D110: standing up from / sitting back behind low cover (the clip's time from the rise; the pistol: legs + its arms)
    for (const a of Object.values(this.riseLo)) if (a) a.setEffectiveWeight(0);
    if (riseClipW > 0) {
      const R = A.rise, up = !!st.riseUp, a = up ? cv.toStand : cv.toCrouch, lo = up ? this.riseLo.up : this.riseLo.down;
      const t = up ? R.upFrom + (R.upTo - R.upFrom) * riseK : R.downFrom + (R.downTo - R.downFrom) * (1 - riseK);
      if (pistol && lo && U.pIdle) {
        lo.time = t; lo.setEffectiveWeight(riseClipW * live);
        U.pIdle.setEffectiveWeight(U.pIdle.getEffectiveWeight() + riseClipW * live);
      } else if (a) { a.time = t; a.setEffectiveWeight(riseClipW * live); }
    }
    if (this.busy) this.busy.setEffectiveWeight(busyW * live);
    // D86: the mixer writes a bone only when its blended value CHANGED since the last frame — a held pose (the rifle aim
    // is one still frame) would keep (and pile up) last frame's procedural turns. So the bones touched after the mixer
    // get the mixer's own values back first.
    for (const [b, q] of this.touched) b.quaternion.copy(q);
    this.mixer.update(Math.max(0, dt));
    for (const [b, q] of this.touched) q.copy(b.quaternion);
    if (!dead) this._torsoFix(); // D86: the torso keeps the upper-body clips' pose over the legs' hips

    // the gun goes to the left hand while the right arm throws
    const left = thr > 0.5 && tossT >= A.throwHandOff && tossT < A.throwHandBack;
    if (left !== this.inLeft) this._mountGun(left);

    // D120 (user: the enemies' left hand stuck out forward, not on the pistol — their arms are proportioned unlike the
    // rig the clips were made on): `leftGrip` — the left hand is brought onto the pistol grip (two-bone IK), whatever the
    // pistol clip (stance, walk, run, strafes, kneeling), except while reloading / throwing / rolling / taking down
    if (st.leftGrip && pistol && !dead && !this.inLeft) {
      // (D126: + kneeling with the pistol aimed — the grenade yard's dummies)
      const k = Math.min(1, normal + (st.kneelAim ? lowW * live : 0)) * (1 - rl) * (1 - thr) * (1 - (w.dodge || 0)) * (1 - (w.td || 0));
      if (k > 0.02) this._leftGrip(k);
    }

    // D82: where the barrel points in THIS pose (relative to the body's facing) — the renderer turns the body by it,
    // so the gun itself points at the aim whatever the legs do (walking / strafing hips sway the torso)
    const aimW = Math.max(am * normal, lowAim * lowW * live * (1 - Math.min(1, sp / 10)), highW * live * smooth(0.3, 1, peekK)); // D86: kneeling aim only (the sneaks are no aim pose); D87: the peek
    const yawNow = aimW > 0.001 && this.gun && !this.inLeft ? this._barrelYaw() : 0;

    // ---- procedural layer (after the clips): recoil
    if (!dead && normal > 0.05) this._procedural(st, pistol);
    // D161: unarmed — his arms at his sides, swinging in step (before the tied arms: those take over from here)
    if (unarmed && !dead && normal > 0.02) this._looseArms(normal, move, run);
    // D159: a captive — his arms behind his back (eased in as he goes down)
    const tk = ease('tied', st.tied && !dead ? 1 : 0, 0.5);
    if (tk > 0.01) this._tied(tk); else if (this._tie) this._tie.visible = false;
    // D86: eased — the leftover sway of the stride no longer rocks the whole body from side to side
    // D183 (user: the crouched hero turned to the sides by himself): sneaking along (the stealth crouch, aiming, not in
    // cover) the kneeling aim's turn is kept — it was dropped at every step and taken again at every stop (the torso
    // swung ~25°, the legs stepped ~45° after it, and back); the legs walk by the model's own facing (Renderer3D moveRel)
    const sneakHold = !!st.hero && !!st.crouch && !st.cover && !!st.aim && sp >= 10 && !dead;
    if (!sneakHold) this.aimYaw += (yawNow * aimW - this.aimYaw) * Math.min(1, Math.max(0, dt) * A.aimYawRate);
  }

  /** The barrel's yaw relative to the body's facing (sim convention: + = to the right). */
  _barrelYaw() {
    this.group.updateMatrixWorld(true);
    const d = _pt.set(1, 0, 0).transformDirection(this.gun.matrixWorld);
    d.applyQuaternion(this.group.getWorldQuaternion(_q2).invert());
    return Math.atan2(d.z, d.x);
  }

  /**
   * D159 (user: the dispatcher left tied, in a fitting pose): his hands tied behind his back — each upper arm hangs down
   * and back, its forearm reaches in across the small of the back. Directions in his own frame (forward +z, left +x,
   * up +y), turned to the world; each bone swung from where the clip put it (any rig's bone axes), blended by k.
   */
  _tied(k) {
    this.group.updateMatrixWorld(true);
    const wq = _tw.copy(this.wrap.getWorldQuaternion(_tq)); // (its own copy: the helpers reuse the scratch ones)
    const s = this.tpl.height / 56;
    // D161 (user, the audit: on one knee he looked about to spring up; elbows out like wings, the hands apart): down on
    // both knees — each thigh straight down from the hips, each shin back along the floor
    for (const [side, sx] of [['Left', 1], ['Right', -1]]) {
      const up = this.bones.get(`${side}UpLeg`), leg = this.bones.get(`${side}Leg`), foot = this.bones.get(`${side}Foot`);
      if (!up || !leg || !foot) continue;
      this._aimBone(up, leg, _ta.set(sx * 0.12, -1, 0.08).normalize().applyQuaternion(wq), k);
      this._aimBone(leg, foot, _ta.set(sx * 0.05, -0.1, -1).normalize().applyQuaternion(wq), k);
    }
    // the head hung
    const across = _ta.set(1, 0, 0).applyQuaternion(wq);
    this._rotateWorld(this.bones.get('Neck'), across, 0.3 * k);
    this._rotateWorld(this.bones.get('Head'), across, 0.22 * k);
    // the wrists together at the small of his back (two-bone IK), the elbows back and a little out
    const hips = this.bones.get('Hips');
    if (!hips) return;
    hips.updateMatrixWorld(true);
    const small = _tc.set(0, 4 * s, -7 * s).applyQuaternion(wq).add(hips.getWorldPosition(_tb));
    for (const [sd, sx] of [['Left', 1], ['Right', -1]]) {
      const UA = this.bones.get(`${sd}Arm`), FA = this.bones.get(`${sd}ForeArm`), HD = this.bones.get(`${sd}Hand`);
      if (!UA || !FA || !HD) continue;
      const T = _td.set(sx * 1.4 * s, 0, 0).applyQuaternion(wq).add(small);
      this._reach(UA, FA, HD, T, k);
      // the pole: the elbow swung round the shoulder → wrist line towards his back and a little out
      const A = UA.getWorldPosition(_te), axis = _tf.copy(T).sub(A).normalize();
      const E = FA.getWorldPosition(_tg).sub(A), P = _th.set(sx * 0.45, -0.1, -1).applyQuaternion(wq);
      E.addScaledVector(axis, -E.dot(axis)); P.addScaledVector(axis, -P.dot(axis));
      if (E.lengthSq() > 1e-6 && P.lengthSq() > 1e-6) this._rotateWorld(UA, axis, (Math.sign(axis.dot(_ti.crossVectors(E, P))) || 1) * E.angleTo(P) * k);
    }
    // the zip tie round the wrists
    const lh = this.leftHand, rh = this.hand;
    if (!lh || !rh) return;
    if (!this._tie) {
      if (!TIE_GEO) { TIE_GEO = new THREE.BoxGeometry(1, 1.3, 1.5); TIE_MAT = new THREE.MeshLambertMaterial({ color: 0x15171a }); }
      this._tie = new THREE.Mesh(TIE_GEO, TIE_MAT);
      this.group.add(this._tie);
    }
    const a = lh.getWorldPosition(_tb), b = rh.getWorldPosition(_tc);
    const gq = this.group.getWorldQuaternion(_tq).invert();
    const dir = _te.copy(b).sub(a).applyQuaternion(gq), len = dir.length();
    this._tie.position.copy(this.group.worldToLocal(_td.copy(a).add(b).multiplyScalar(0.5)));
    if (len > 1e-4) this._tie.quaternion.setFromUnitVectors(X_AXIS, dir.multiplyScalar(1 / len));
    this._tie.scale.set(Math.max(2.2, len + 1.6), 1, 1);
    this._tie.visible = k > 0.6;
  }

  /**
   * D161: an unarmed man's arms — down at his sides, a little out, the elbows a little bent; moving (mv 0…1, run 0…1)
   * each swings forward and back against the leg of its side (the gait phase: 0 — the left foot's mid-swing), running
   * the elbows bend more. Directions in his own frame (forward +z, left +x, up +y), blended by k.
   */
  _looseArms(k, mv, rn) {
    const LA = HUMAN_ANIM.looseArms;
    this.group.updateMatrixWorld(true);
    const wq = _tw.copy(this.wrap.getWorldQuaternion(_tq));
    const amp = mv * (LA.walk + (LA.run - LA.walk) * rn), bend = LA.bend + (LA.runBend - LA.bend) * rn * mv;
    const sw = Math.sin(this.phase * Math.PI * 2);
    for (const [side, sx, sg] of [['Left', 1, -1], ['Right', -1, 1]]) {
      const UA = this.bones.get(`${side}Arm`), FA = this.bones.get(`${side}ForeArm`), HD = this.bones.get(`${side}Hand`);
      if (!UA || !FA || !HD) continue;
      const a = sg * sw * amp; // + forward
      this._aimBone(UA, FA, _ta.set(sx * 0.17, -Math.cos(a), Math.sin(a)).normalize().applyQuaternion(wq), k);
      const b = a + bend + Math.max(0, a) * 0.5;
      this._aimBone(FA, HD, _ta.set(sx * 0.06, -Math.cos(b), Math.sin(b)).normalize().applyQuaternion(wq), k);
    }
  }

  /** D161: an upper-body layer in step with the legs (the shared gait phase, offset by its clip's left-foot swing). */
  _inStep(a) {
    const id = this.idOf.get(a), ph = this.phase + (this.tpl.gait[id] || 0);
    a.time = (ph - Math.floor(ph)) * a.getClip().duration * 0.999;
  }

  /** D159: turns `bone` so the line to its `child` points along the world direction `dir` (blended by k). */
  _aimBone(bone, child, dir, k) {
    bone.updateMatrixWorld(true);
    const a = bone.getWorldPosition(_pt), b = child.getWorldPosition(_v2);
    const cur = b.sub(a).normalize();
    _q3.setFromUnitVectors(cur, dir);
    if (k < 1) _q3.slerp(_tp.identity(), 1 - k);
    bone.parent.getWorldQuaternion(_q2);
    bone.getWorldQuaternion(_q);
    _q.premultiply(_q3);
    bone.quaternion.copy(_q2.invert().multiply(_q));
    bone.updateMatrixWorld(true);
  }

  /** Rotates a bone about a world axis (keeps its parent chain). */
  _rotateWorld(bone, axisW, angle) {
    if (!bone || !angle) return;
    bone.parent.updateMatrixWorld(true);
    bone.parent.getWorldQuaternion(_q2);
    bone.getWorldQuaternion(_q);
    _q.premultiply(_q3.setFromAxisAngle(axisW, angle));
    bone.quaternion.copy(_q2.invert().multiply(_q));
    bone.updateMatrixWorld(true);
  }

  /**
   * D120: the left hand on the pistol — the left wrist goes to the right wrist's left side (the support hand cupping
   * the grip): two-bone IK on LeftArm → LeftForeArm → LeftHand (the elbow bends in its own plane), blended by k; the
   * left hand then takes the right hand's turn (palms together round the grip).
   */
  _leftGrip(k) {
    const UA = this.bones.get('LeftArm'), FA = this.bones.get('LeftForeArm'), H = this.leftHand, R = this.hand;
    if (!UA || !FA || !H || !R) return;
    this.group.updateMatrixWorld(true);
    const gq = this.group.getWorldQuaternion(_q2);
    // the target: the right wrist, moved to the character's left (−Z of its frame) and a little down / back
    const s = this.tpl.height / 56;
    const T = R.getWorldPosition(_ikT).add(_v.set(-1.3 * s, -1.3 * s, -2.1 * s).applyQuaternion(gq)); // (D199: lower and further back — cupping the grip under the right hand, the slide clear)
    const A = UA.getWorldPosition(_ikA), B = FA.getWorldPosition(_ikB), C = H.getWorldPosition(_ikC);
    T.lerp(C, 1 - k);
    const a = A.distanceTo(B), b = B.distanceTo(C), d = Math.min(a + b - 1e-3, Math.max(Math.abs(a - b) + 1e-3, A.distanceTo(T)));
    // 1) the elbow: its angle for that reach
    const BA = _ikBA.copy(A).sub(B), BC = _ikBC.copy(C).sub(B);
    const cur = BA.angleTo(BC), want = Math.acos(Math.min(1, Math.max(-1, (a * a + b * b - d * d) / (2 * a * b))));
    const n = _ikN.crossVectors(BA, BC);
    if (n.lengthSq() < 1e-8) n.set(0, 1, 0).applyQuaternion(gq);
    this._rotateWorld(FA, n.normalize(), want - cur);
    // 2) the upper arm: the wrist onto the target
    const C2 = H.getWorldPosition(_ikC2), AC = C2.sub(A), AT = _ikAT.copy(T).sub(A);
    const ax = _ikAx.crossVectors(AC, AT);
    if (ax.lengthSq() > 1e-10) this._rotateWorld(UA, ax.normalize(), AC.angleTo(AT));
    // 2b) D160 (user: the elite enemies' arms with the pistol — the left arm crossed into the chest / vest): the elbow
    // swung round the shoulder → wrist line towards his left and down (the hand stays on the grip), out of the torso
    {
      const axis = _ikAT.copy(T).sub(A).normalize(), E = FA.getWorldPosition(_ikE).sub(A);
      const P = _pt.set(0, -1, -1.3).applyQuaternion(this.group.getWorldQuaternion(_tp)); // (his frame: −Z — his left; gq's _q2 is reused by _rotateWorld)
      E.addScaledVector(axis, -E.dot(axis)); P.addScaledVector(axis, -P.dot(axis));
      if (E.lengthSq() > 1e-6 && P.lengthSq() > 1e-6) {
        const sgn = Math.sign(axis.dot(_v2.crossVectors(E, P))) || 1;
        this._rotateWorld(UA, axis, sgn * E.angleTo(P) * k);
      }
    }
    // 3) the hand: turned as the right one (blended)
    const rq = R.getWorldQuaternion(_ikRQ), hq = H.getWorldQuaternion(_ikHQ);
    hq.slerp(rq, 0.6 * k);
    H.parent.updateMatrixWorld(true);
    H.quaternion.copy(H.parent.getWorldQuaternion(_q3).invert().multiply(hq));
    H.updateMatrixWorld(true);
  }

  /** D124: two-bone IK — the end of A → B → C (thigh → shin → foot, …) onto the world point T, blended by k. */
  _reach(UA, FA, H, T, k) {
    const A = UA.getWorldPosition(_ikA), B = FA.getWorldPosition(_ikB), C = H.getWorldPosition(_ikC);
    const tgt = _ikT.copy(T).lerp(C, 1 - k); // (D229: the IK's scratch — T, the caller's, is not changed)
    const a = A.distanceTo(B), b = B.distanceTo(C), d = Math.min(a + b - 1e-3, Math.max(Math.abs(a - b) + 1e-3, A.distanceTo(tgt)));
    const BA = _ikBA.copy(A).sub(B), BC = _ikBC.copy(C).sub(B);
    const cur = BA.angleTo(BC), want = Math.acos(Math.min(1, Math.max(-1, (a * a + b * b - d * d) / (2 * a * b))));
    const n = _ikN.crossVectors(BA, BC);
    if (n.lengthSq() > 1e-8) this._rotateWorld(FA, n.normalize(), want - cur); // (the joint bends in its own plane)
    const C2 = H.getWorldPosition(_ikC2), AC = C2.sub(A), AT = tgt.sub(A);
    const ax = _ikAx.crossVectors(AC, AT);
    if (ax.lengthSq() > 1e-10) this._rotateWorld(UA, ax.normalize(), AC.angleTo(AT));
  }

  /**
   * D124 (user: the turns looked like sliding round on the spot; the enemies with their own turn clips, the hero from
   * his own stance, two natural steps): called by the renderer once the model is placed for the frame. The legs keep
   * their own facing (legYaw) while the torso twists over them (the upper body stays on the aim); twisted past
   * TS.start° — or the body still with the legs off by TS.square° — two steps turn the legs under the body:
   *  - with a turn clip (the enemies; anyone crouched): the clip from its start at its own pace, the legs turned by the
   *    clip's own turn at each frame (its Hips turn was taken out by the converter) — the planted foot stays put; it
   *    stops on the landing nearest the twist (one step or both); twisted further → on to the next landing;
   *  - the hero standing: from his own stance — the pelvis turns, the foot on the turn's side steps first, then the
   *    other; each foot put by IK (the planted one where it stood, the stepping one along a low arc to its new place).
   */
  settleLegs() {
    const TS = HUMAN_ANIM.turnSteps, dt = this.legsDt, gY = this.group.rotation.y;
    const hips = this.bones.get('Hips'), spine = this.bones.get('Spine');
    if (!hips || !spine) return;
    this.group.updateMatrixWorld(true);
    const bodyTurn = this.lastBodyYaw === null ? 0 : wrapA(gY - this.lastBodyYaw);
    this.lastBodyYaw = gY;
    if (this.legYaw === null) this.legYaw = gY;
    let seq = this.legSeq;
    if (!this.legsOk || (seq && seq.key && seq.crouch !== this.legsCrouch) || (seq && seq.ik && this.legsCrouch)) this.legSeq = seq = null;
    if (!this.legsOk) {
      this.legYaw = gY + wrapA(this.legYaw - gY) * Math.max(0, 1 - dt * TS.release); // (walking off: back under the body)
    } else if (seq && seq.key) this.legYaw = seq.from + seq.dir * seq.shown * DEG2RAD; // (the clip's frame shown now)
    else if (seq && seq.ik) {
      // the body still turning the same way early in the steps: they reach further (a quick 90° = one pair of steps)
      const want = wrapA(gY - seq.from) * seq.dir, have = (seq.to - seq.from) * seq.dir, most = TS.ikMax * DEG2RAD;
      if (seq.u < 0.4 && want > have + 0.02 && have < most) {
        const amount = Math.min(most, want);
        seq.to = seq.from + seq.dir * amount;
        for (const f of ['Left', 'Right']) seq.E[f] = rotY(seq.S[f].clone(), seq.P, seq.dir * amount);
      }
      seq.u = Math.min(1, seq.u + dt / seq.dur); this.legYaw = seq.from + (seq.to - seq.from) * smooth(0, 0.9, seq.u); }
    // never twisted past TS.max (a fast spin drags the legs round)
    const mx = TS.max * DEG2RAD, tw0 = wrapA(gY - this.legYaw);
    if (Math.abs(tw0) > mx) {
      const sh = tw0 - Math.sign(tw0) * mx;
      this.legYaw += sh;
      if (seq) { seq.from += sh; seq.to += sh; if (seq.ik) for (const f of ['Left', 'Right']) { rotY(seq.S[f], seq.P, sh); rotY(seq.E[f], seq.P, sh); seq.Sq[f].premultiply(_q3.setFromAxisAngle(UPW, sh)); } }
    }
    // the legs turned to their own facing, the torso turned back (the upper body as the clips have it)
    const off = wrapA(this.legYaw - gY);
    if (Math.abs(off) > 1e-4) { this._rotateWorld(hips, UPW, off); this._rotateWorld(spine, UPW, -off); }
    if (!this.legsOk) { this.turnStepping = false; return; }
    // the hero's steps: the feet put by IK
    if (seq && seq.ik) this._ikSteps(seq);
    // what next
    const twist = wrapA(gY - this.legYaw); // (+ = the body turned to the legs' left — three's yaw)
    if (Math.abs(bodyTurn) > TS.still * dt) this.legQuiet = 0; else this.legQuiet += dt;
    if (seq && seq.ik && seq.u >= 1) { this.legYaw = seq.to; this.legSeq = seq = null; }
    if (seq && seq.key) this._clipSteps(seq, twist, dt);
    else if (!seq) {
      const need = Math.abs(twist) > TS.start * DEG2RAD || (this.legQuiet > TS.settle && Math.abs(twist) > TS.square * DEG2RAD);
      if (need) this.legSeq = this._startSteps(twist);
    }
    this.turnStepping = !!this.legSeq;
  }

  /**
   * D199 (user: in the car, when it turned, he stepped round on his legs and ended up out at its side): seated — the
   * legs held to `yaw` (the car's own heading, three's yaw), never stepping; the torso turned over them towards the aim,
   * as far as `max` rad (an aim further round turns the whole of him: his legs stay inside the car).
   */
  seatLegs(yaw, max = 1.75) {
    const hips = this.bones.get('Hips'), spine = this.bones.get('Spine');
    this.legSeq = null; this.turnStepping = false;
    if (!hips || !spine) return;
    this.group.updateMatrixWorld(true);
    const gY = this.group.rotation.y;
    let off = wrapA(yaw - gY);
    if (Math.abs(off) > max) off = Math.sign(off) * max;
    this.legYaw = gY + off; this.lastBodyYaw = gY; this.legQuiet = 0;
    if (Math.abs(off) > 1e-4) { this._rotateWorld(hips, UPW, off); this._rotateWorld(spine, UPW, -off); }
  }

  /**
   * D212 (user: riders must sit on their bikes properly — he knelt in the seat with a knee through the frame and a boot
   * in the rear wheel, bolt upright, both hands on the pistol, none near the handlebar; aiming back he turned round on
   * the seat, legs and all): astride a bike. Called by the renderer once the model's group is put on the bike's own
   * ground point and turned as the bike is (+x its nose, +z its right): the whole pose is made here, after the clips, in
   * that frame — glued to the bike however it turns. From the rig's rest pose (nothing of the clips' legs or stance is
   * left: no step, no sway): the hips pinned over the seat, the pelvis and the spine leant forward (more and more up
   * the back), the thighs forward along the tank with the knees bent and out, the feet on the pegs, a hand on each
   * grip of the handlebar (two-bone IK). Aiming, the hand on the aim's side holds the pistol out along it (`aim` rad
   * off the bike's nose, + = to his right; behind him — as far as he can turn), the chest and the head turned part of
   * the way; the other hand keeps the handlebar. The aim gone over to his other side, the arm comes down onto its grip
   * and the gun changes hands. Reloading (the aim's weight of `update`), both hands are on the handlebar.
   * @param {object} S TASKS.chase.rider  @param {number} shotAge s since his last shot  @param {number} hitAge …hit
   */
  rideBike(S, aim, shotAge = Infinity, hitAge = Infinity) {
    const tpl = this.tpl, H = HUMAN_ANIM, AM = S.aim, TW = S.twist, HD = S.head, s = tpl.height / 56, rest = tpl.rest.local;
    const B = (n) => this.bones.get(n), hips = B('Hips');
    this.legSeq = null; this.turnStepping = false; this.legQuiet = 0;
    this.legYaw = this.lastBodyYaw = this.group.rotation.y;
    if (!hips) return;
    // ---- which hand has the gun, how far up it is, where it points (eased; presentation only)
    const a = wrapA(Number.isFinite(aim) ? aim : 0), rate = Math.min(1, this.legsDt * AM.rate);
    if (this.rideSide === undefined) { this.rideSide = a < 0 ? -1 : 1; this.rideUp = 0; this.rideAim = Math.min(AM.max, Math.abs(a)); }
    const want = Math.abs(Math.sin(a)) > AM.swap ? (a < 0 ? -1 : 1) : this.rideSide; // (near his front / his back: the hand it is in)
    this.rideUp += ((want === this.rideSide && this.gun ? this.w.aim : 0) - this.rideUp) * rate;
    if (want !== this.rideSide && this.rideUp < 0.06) this.rideSide = want; // (the arm is down on its grip: the other one takes the gun)
    else if (want === this.rideSide) this.rideAim += (Math.min(AM.max, Math.max(0, a * want)) - this.rideAim) * rate;
    const sg = this.rideSide, up = smooth(0, 1, this.rideUp);
    const g = this.gun, gunHand = sg < 0 ? this.leftHand : this.hand;
    if (g && gunHand && g.parent !== gunHand) {
      const t = sg < 0 ? tpl.leftMount(this.set) : tpl.mounts[this.set];
      if (t) { gunHand.add(g); g.position.copy(t.pos); g.quaternion.copy(t.quat); }
    }
    // ---- the bike's frame (the group's); the hips onto the seat (the model moved in its group by what they are off it)
    this.wrap.position.set(0, 0, 0);
    hips.updateWorldMatrix(true, false);
    const gq = this.group.getWorldQuaternion(_rg), wq = _rw.copy(gq).multiply(this.wrap.quaternion); // (the model's own turn in the world)
    hips.parent.matrixWorld.decompose(_ra, _lq, _rb);
    this.group.worldToLocal(_ra.setFromMatrixPosition(hips.matrixWorld));
    this.wrap.position.set(S.hips[0] * s - _ra.x, S.hips[1] * s - _ra.y, -_ra.z);
    // ---- the pelvis, the spine and the head put from the rest pose: leant forward, turned to the aim
    const flinch = hitAge >= 0 && hitAge < H.hitTime ? Math.sin((hitAge / H.hitTime) * Math.PI) : 0;
    const lean = S.lean - S.flinch * flinch;
    const twist = sg * Math.min(TW.max, this.rideAim * TW.gain) * up; // (+ = to his right)
    const look = sg * Math.min(HD.max, this.rideAim * HD.turn) * up;
    _cb = hips.parent; _cq = _lq;
    this._fromRest(hips, wq, -lean * S.spine[0], 0, false, RIDE_Q[0]);
    this._fromRest(B('Spine'), wq, -lean * S.spine[1], -twist * TW.spine[0], false, RIDE_Q[1]);
    this._fromRest(B('Spine1'), wq, -lean * S.spine[2], -twist * TW.spine[1], false, RIDE_Q[2]);
    this._fromRest(B('Spine2'), wq, -lean, -twist, false, RIDE_Q[3]);
    this._fromRest(B('Neck'), wq, -lean * HD.neck, -(twist + look) / 2, true, RIDE_Q[4]);
    this._fromRest(B('Head'), wq, -HD.pitch, -look, true, RIDE_Q[5]);
    // ---- the legs: each ankle over its peg, the knee forward and out, the sole level
    for (const [name, sd] of RIDE_SIDES) {
      const ul = B(`${name}UpLeg`), ll = B(`${name}Leg`), ft = B(`${name}Foot`), toe = B(`${name}ToeBase`);
      if (!ul || !ll || !ft) continue;
      ul.quaternion.copy(rest.get(ul.name)); ll.quaternion.copy(rest.get(ll.name)); ft.quaternion.copy(rest.get(ft.name));
      const sc = this._limbRoot(ul);
      if (!this._limb(ul, ll, ft, sc, this.group.localToWorld(_rb.set(S.foot[0] * s, S.foot[1] * s, sd * S.foot[2] * s)), _rc.set(S.knee[0], S.knee[1], sd * S.knee[2]).applyQuaternion(gq)) || !toe) continue;
      _rp.copy(_lb).multiply(ft.quaternion); // (the foot's world turn: its line — ankle → toes — onto the sole's level one)
      _rp.premultiply(_q3.setFromUnitVectors(_ri.copy(toe.position).normalize().applyQuaternion(_rp), _rd.set(S.toe[0], S.toe[1], sd * S.toe[2]).normalize().applyQuaternion(gq)));
      ft.quaternion.copy(_lb).invert().multiply(_rp);
    }
    // ---- the arms: a wrist over each grip; the gun hand's — held out from its shoulder along the aim
    const kick = shotAge >= 0 && shotAge < H.recoilTime ? (1 - shotAge / H.recoilTime) ** 2 : 0;
    for (const [name, sd] of RIDE_SIDES) {
      const ua = B(`${name}Arm`), fa = B(`${name}ForeArm`), hd = sd < 0 ? this.leftHand : this.hand;
      if (!ua || !fa || !hd) continue;
      ua.quaternion.copy(rest.get(ua.name)); fa.quaternion.copy(rest.get(fa.name)); hd.quaternion.copy(rest.get(hd.name));
      const sc = this._limbRoot(ua), out = sd === sg && g ? up : 0;
      const T = this.group.localToWorld(_rb.set(S.grip[0] * s, S.grip[1] * s, sd * S.grip[2] * s));
      const D = _rd.set(Math.cos(this.rideAim), 0, Math.sin(this.rideAim) * sg).applyQuaternion(gq), upv = _rj.set(0, 1, 0).applyQuaternion(gq);
      if (out > 0.001) T.lerp(_ri.copy(_re).addScaledVector(D, (fa.position.length() + hd.position.length()) * sc * AM.reach).addScaledVector(upv, (AM.up + kick) * s), out);
      if (!this._limb(ua, fa, hd, sc, T, _rc.set(S.elbow[0], S.elbow[1], sd * S.elbow[2]).applyQuaternion(gq)) || out <= 0.001) continue;
      // the pistol's barrel along the aim (a shot kicks it up), the gun upright: the arm rolled about its own line
      // (shoulder → wrist, `_rf`) to it, the wrist takes the rest
      D.addScaledVector(upv, Math.tan(H.recoilPistol * kick)).normalize();
      const sideV = _rk.crossVectors(D, upv).normalize(), up2 = _ri.crossVectors(sideV, D);
      const hq = _rp.setFromRotationMatrix(_m.makeBasis(D, up2, sideV)).multiply(_rq.copy(g.quaternion).invert()); // the hand's turn that holds it so
      const cur = _rq.copy(_lb).multiply(hd.quaternion);                                                            // …its turn now
      _q.copy(hq).multiply(_q2.copy(cur).invert());
      _q3.setFromAxisAngle(_rf, wrapA(2 * Math.atan2(_q.x * _rf.x + _q.y * _rf.y + _q.z * _rf.z, _q.w)) * out);
      _la.premultiply(_q3); _lb.premultiply(_q3); cur.premultiply(_q3);
      ua.quaternion.copy(_lq).invert().multiply(_la);
      hd.quaternion.copy(_lb).invert().multiply(cur.slerp(hq, out));
    }
  }

  /**
   * D212: a bone put from the rig's rest pose, turned in the model's frame (`wq` — its turn in the world; +z his front,
   * +x his left) about its side by `pitch` (− = forward) and about its up by `yaw` (− = to his right): the yaw first
   * (a spine bone turns about the back's own leant line); `level` — the pitch first (the head turned stays level).
   * Its world turn goes to `out`; its parent's is the last bone's put so (`_cb`, `_cq` — the chain up the back: no
   * matrices then), else asked of the scene.
   */
  _fromRest(bone, wq, pitch, yaw, level, out) {
    const r = bone && this.tpl.rest.world.get(bone.name);
    if (!r) return;
    _rq.setFromAxisAngle(X_AXIS, -pitch); _rp.setFromAxisAngle(UPW, yaw);
    out.copy(wq).multiply(level ? _rp : _rq).multiply(level ? _rq : _rp).multiply(r);
    bone.quaternion.copy(bone.parent === _cb ? _cq : bone.parent.getWorldQuaternion(_q2)).invert().multiply(out);
    _cb = bone; _cq = out;
  }

  /** D212: a limb's root — its place in the world (→ `_re`), its parent's world turn (→ `_lq`); → the world's scale of its bones. */
  _limbRoot(UA) {
    const P = UA.parent;
    P.updateWorldMatrix(true, false);
    P.matrixWorld.decompose(_re, _lq, _rf);
    _re.copy(UA.position).applyMatrix4(P.matrixWorld);
    return _rf.x;
  }

  /**
   * D212: two-bone IK with a pole, by the bones' own turns (no world matrices: a rider's four limbs every frame) — the
   * end of A → B → C (thigh → shin → foot, arm → forearm → hand) onto the world point T (as near as the limb reaches),
   * the joint B bent towards the world direction `pole`. After `_limbRoot(UA)` (the root's place `_re`, its parent's
   * turn `_lq`, the scale `sc`). → false: nothing to do; else the world turns of A (`_la`) and B (`_lb`), the limb's
   * line root → end (`_rf`).
   */
  _limb(UA, FA, H, sc, T, pole) {
    const a = FA.position.length() * sc, b = H.position.length() * sc;
    const u = _rf.copy(T).sub(_re), d0 = u.length();
    if (d0 < 1e-4 || a < 1e-6 || b < 1e-6) return false;
    u.multiplyScalar(1 / d0);
    const d = Math.min(a + b - 1e-3, Math.max(Math.abs(a - b) + 1e-3, d0));
    const ca = Math.min(1, Math.max(-1, (a * a + d * d - b * b) / (2 * a * d)));
    const p = _rh.copy(pole).addScaledVector(u, -pole.dot(u));
    if (p.lengthSq() < 1e-8) p.set(u.y, -u.x, 0).addScaledVector(u, -p.dot(u)); // (the pole along the limb: any way across it)
    p.normalize();
    const K = _ri.copy(u).multiplyScalar(a * ca).addScaledVector(p, a * Math.sqrt(1 - ca * ca)); // the joint, from the root
    const E = _rk.copy(u).multiplyScalar(d).sub(K).normalize();                                  // …the end's way from the joint
    K.normalize();
    // each bone's line (to the next one's place in it) onto its way
    _la.copy(_lq).multiply(UA.quaternion);
    _la.premultiply(_q3.setFromUnitVectors(_rh.copy(FA.position).normalize().applyQuaternion(_la), K));
    _lb.copy(_la).multiply(FA.quaternion);
    _lb.premultiply(_q3.setFromUnitVectors(_rh.copy(H.position).normalize().applyQuaternion(_lb), E));
    UA.quaternion.copy(_lq).invert().multiply(_la);
    FA.quaternion.copy(_la).invert().multiply(_lb);
    return true;
  }

  /** D124: two steps begin — by the turn clip (the enemies / crouched) or from the stance (the hero). */
  _startSteps(twist) {
    const TS = HUMAN_ANIM.turnSteps, dir = twist > 0 ? 1 : -1, deg = Math.abs(twist) * RAD2DEG;
    if (this.stepClips || this.legsCrouch) {
      const key = (this.legsCrouch ? 'c' : '') + (dir > 0 ? 'L' : 'R'), TI = this.turnInfo[key];
      if (!TI || !this.turnActs[key]) return null;
      return { key, crouch: this.legsCrouch, dir, from: this.legYaw, to: this.legYaw, time: 0, shown: 0, stopAt: stopFor(TI, 0, deg), hold: 0 };
    }
    const amount = Math.min(TS.ikMax, deg) * DEG2RAD;
    const hips = this.bones.get('Hips');
    const P = hips.getWorldPosition(new THREE.Vector3());
    const S = {}, E = {}, Sq = {};
    for (const f of ['Left', 'Right']) {
      const b = this.bones.get(f + 'Foot');
      if (!b || !this.bones.get(f + 'UpLeg') || !this.bones.get(f + 'Leg')) return null;
      S[f] = b.getWorldPosition(new THREE.Vector3());
      Sq[f] = b.getWorldQuaternion(new THREE.Quaternion());
      E[f] = rotY(S[f].clone(), P, dir * amount);
    }
    return { ik: true, dir, from: this.legYaw, to: this.legYaw + dir * amount, u: 0, dur: Math.min(0.62, Math.max(0.34, TS.ikDur * (0.6 + (amount * RAD2DEG) / 150))), first: dir < 0 ? 'Right' : 'Left', P, S, E, Sq, landed: {} };
  }

  /** D124: the clip steps go on — its frame at its own pace up to the landing chosen, then held / extended / ended. */
  _clipSteps(seq, twist, dt) {
    const TS = HUMAN_ANIM.turnSteps, TI = this.turnInfo[seq.key], fps = this.tpl.anims.fps;
    const left = twist * seq.dir * RAD2DEG; // (the twist still to turn, along the clip's way)
    if (seq.shown >= seq.stopAt - 1e-3) {
      // on a landing: more twist the same way → on to the next landing (past the clip's end: its start again)
      if (left > TS.square) {
        if (seq.stopAt < TI.deg - 1e-3) seq.stopAt = stopFor(TI, seq.shown, seq.shown + left);
        else if (left > TS.start * 0.6) { this.legSeq = { ...seq, from: this.legYaw, time: 0, shown: 0, stopAt: stopFor(TI, 0, left), hold: 0 }; return; }
      } else if (left < -TS.start) { this.legSeq = null; return; } // the other way: ended (a new pair of steps follows)
      seq.hold += dt;
      if (seq.hold > TS.settle && this.legQuiet > TS.settle * 0.5) { this.legSeq = null; return; } // done: back to the stance
    }
    if (seq.shown < seq.stopAt - 1e-3) {
      seq.hold = 0;
      const pace = left > 35 ? TS.clipPaceMax : TS.clipPace; // (D128: the twist stops at 50° now)
      const tEnd = turnTime(TI, seq.stopAt, fps);
      const t1 = Math.min(tEnd, seq.time + dt * pace);
      const a1 = t1 >= tEnd ? seq.stopAt : Math.min(seq.stopAt, yawAt(TI, t1, fps));
      for (const at of TI.steps) if (seq.shown < at && a1 >= at) this.footfalls += 1; // a foot put down
      seq.time = t1; seq.shown = a1;
    }
  }

  /** D124: the hero's two steps from his stance — each foot to its place by IK (after the legs were turned). */
  _ikSteps(seq) {
    const TS = HUMAN_ANIM.turnSteps, u = seq.u, k = 1 - smooth(0.9, 1, u), lift = this.tpl.height * TS.lift;
    for (const f of ['Left', 'Right']) {
      const v = f === seq.first ? clamp01(u / 0.5) : clamp01((u - 0.42) / 0.5);
      if (v >= 1 && !seq.landed[f]) { seq.landed[f] = true; this.footfalls += 1; } // put down
      const sv = smooth(0, 1, v);
      const T = seq.S[f].clone().lerp(seq.E[f], sv);
      T.y += lift * Math.sin(Math.PI * v);
      const UA = this.bones.get(f + 'UpLeg'), FA = this.bones.get(f + 'Leg'), H = this.bones.get(f + 'Foot');
      this._reach(UA, FA, H, T, k);
      // the foot keeps its own turn on the ground (turned with its step), not the pelvis'
      const want = _q.copy(seq.Sq[f]).premultiply(_q3.setFromAxisAngle(UPW, (seq.to - seq.from) * sv));
      const now = H.getWorldQuaternion(_tq);
      now.slerp(want, k);
      H.parent.updateMatrixWorld(true);
      H.quaternion.copy(H.parent.getWorldQuaternion(_tp).invert().multiply(now));
      H.updateMatrixWorld(true);
    }
  }

  /** The procedural kick of a shot (after the clips). D84: the pistol reload is the user's clip now (no IK). */
  _procedural(st, pistol) {
    const A = HUMAN_ANIM;
    const kick = st.shotAge >= 0 && st.shotAge < A.recoilTime ? 1 - st.shotAge / A.recoilTime : 0;
    if (!kick) return;
    this.group.updateMatrixWorld(true);
    // the character's right-side axis in the world (+Z of the group frame): a positive turn lifts the muzzle
    _axis.set(0, 0, 1).applyQuaternion(this.group.getWorldQuaternion(_q2)).normalize();
    const B = (n) => this.bones.get(n);
    const kk = kick * kick;
    this._rotateWorld(B('RightHand'), _axis, (pistol ? A.recoilPistol : A.recoilRifle) * kk);
    this._rotateWorld(B('RightForeArm'), _axis, (pistol ? 0.08 : 0.04) * kk);
  }

  dispose() {
    if (this.fadeMat) { this.fadeMat.dispose(); this.fadeMat = null; } // D92: a fading body's own material
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.mixer.getRoot());
    if (this.group.parent) this.group.parent.remove(this.group);
  }
}

/**
 * Gun model → baked geometry (game units): barrel along +X, up +Y, the palm point (entry.hand) at the origin, scaled to
 * its real size (entry.size). geometry.userData.tip = the muzzle { x, y } in that frame.
 */
export function bakeGunGeometry(geometry, entry) {
  geometry.rotateY(entry.rotY);
  const [gx, gy, gz] = entry.grip, [tx, ty] = entry.tip;
  geometry.translate(-gx, -gy, -gz);
  geometry.rotateZ(-Math.atan2(ty - gy, tx - gx));
  const s = entry.length / Math.hypot(tx - gx, ty - gy);
  geometry.scale(s, s, s);
  const [hx, hy] = entry.hand || [0, 0], k = entry.size || 1;
  geometry.translate(-hx, -hy, 0);
  geometry.scale(k, k, k);
  geometry.computeBoundingSphere();
  geometry.userData.tip = { x: (entry.length - hx) * k, y: -hy * k };
  return geometry;
}
