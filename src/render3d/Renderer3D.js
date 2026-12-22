// three.js renderer of a level run (top-down 3D). KILL LIST (D78): the office location (render3d/OfficeScene.js),
// skinned human characters with the user's models + Mixamo clips (render3d/humans.js), pickups, tracers, grenades.
// Reads the 2D simulation state (x, y on the ground → X, Z) and never changes it (rule 12). Follows the H5 3D guide:
// quality presets applied live, shader warm-up + context-loss guard, the paused frame drawn once, adaptive resolution,
// shared materials, instancing for the many small things (draw calls stay low on weak phones).
import * as THREE from '../../lib/three.module.js';
import { createRenderGuard, cpuCanvas } from './render-guard.js';
import { showGlBlocked } from '../platform/GlBlocked.js'; // D229
import { createMaterials } from './materials.js';
import { buildOfficeScene, officeMaterials, preloadOfficeTextures, setOfficeAnisotropy, zoneElev, sceneAreaAt, sceneOutdoor } from './OfficeScene.js';
import { LevelFx } from './LevelFx.js';
import { HazardFx } from './HazardFx.js'; // D210
import { Rain } from './Rain.js';
import { preloadPropModels, bakeImpostors } from './propModels3d.js';
import { preloadTreeCrown } from './trainingTree.js';
import { HumanTemplate, bakeGunGeometry } from './humans.js';
import { parseSkinnedGLB, loadGLB, blobTexture } from './glb.js';
import { HUMAN_MODELS, HUMAN_ANIM, GUN_MODELS, gunModelOf, enemyModelOf } from '../data/humanModels.js';
import { HUMAN_TYPES } from '../data/humans.js';
import { GRENADES, GRENADE_RULES } from '../data/grenades.js';
import { TASKS } from '../data/tasks.js';
import { photoSpotAt } from '../systems/MissionTasks.js';
import { CameraRig, distanceFor } from './CameraRig.js';
import { shadowBounds } from './shadowFit.js'; // D226
import { dodgeOf, AIM_HEIGHT, DOOR_SWING } from '../data/player.js';
import { STEALTH } from '../data/stealth.js';
import { StealthOverlay } from './StealthOverlay.js';
import { BLOCK } from '../systems/Collision.js';
import { PROP_MODELS } from '../data/propModels.js';
import { PROP_TYPES } from '../data/props.js';
import { VIEW_ATLASES, propViewTexture } from './propViews.js';
import { ChaseVehicles } from './ChaseVehicles.js';
import { ChasePosts } from './ChasePosts.js'; // D205
import { ChaseRoad } from './ChaseRoad.js';

// D93 (user: the level showed black with the dialogue on top): the textures still downloading (every TextureLoader goes
// through the default manager) — the level counts as loaded only once none is pending
const TEX = { started: 0, done: 0 };
{
  const LM = THREE.DefaultLoadingManager, start = LM.itemStart, end = LM.itemEnd;
  LM.itemStart = (url) => { TEX.started++; start(url); };
  LM.itemEnd = (url) => { TEX.done++; end(url); };
}

const BLOCK_MOVE = BLOCK.MOVE;
import { CAMERA, CAMERA_TOUCH } from '../config/camera.js';
import { QUALITY_PRESETS, antialiasFor, TOUCH } from '../config/settings.js';

// the key light's fixed offset from what it lights and its shadow camera's axes (texel snapping, D81)
const SUN_DIR = new THREE.Vector3(-260, 820, 300);
const SUN_Z = SUN_DIR.clone().normalize();
const SUN_X = new THREE.Vector3(0, 1, 0).cross(SUN_Z).normalize();
const SUN_Y = SUN_Z.clone().cross(SUN_X);
// D83: the night mood (was 0.9 / 1.6) — the rooms' own lights bring them up. D86 (user: "too dark, the hero is often
// hard to see"): exposure 1.0 → 1.3 (ACES keeps the lamps from blowing out), a brighter fill; the characters get a
// little self-light of their own texture and a rim along the silhouette (hero cool, enemies warm) — readable in any room
const LIGHTING = { hemi: 0.68, key: 1.2, exposure: 1.3 };
// D226 (the audit C3 / C6): the blob shadows — their darkness under no key light (of the full), the contact spot under a
// character with a real shadow (of the blob's darkness, its size); the blobs' room (the crowd, the actors)
const BLOB = { dark: 0.55, contact: 0.5, contactSize: 24, size: 36, max: 64 };
// the colours a level's light leaves out (_applyLight) — the night office's
const LIGHT_COLOURS = { sky: 0xc9d6ec, ground: 0x2b2722, sun: 0xffe6c8, background: 0x07090d };
const MIX_A = new THREE.Color(), MIX_B = new THREE.Color();
/** D224: a light between two (a = 0 … b = 1) — the fade between two light areas (only while it runs). */
function mixLight(a, b, k) {
  const n = (f) => a[f] + (b[f] - a[f]) * k;
  const m = { hemi: n('hemi'), key: n('key'), exposure: n('exposure') };
  for (const c of Object.keys(LIGHT_COLOURS)) m[c] = MIX_A.set(a[c] ?? LIGHT_COLOURS[c]).lerp(MIX_B.set(b[c] ?? LIGHT_COLOURS[c]), k).getHex();
  const da = a.sunDir || SUN_DIR.toArray(), db = b.sunDir || SUN_DIR.toArray();
  m.sunDir = [0, 1, 2].map((i) => da[i] + (db[i] - da[i]) * k);
  return m;
}
// D161 (user, the audit: at night the characters were lost on the dark ground; the enemy types could not be told
// apart): brighter rims and self light; the armoured types (the heavy, the shield trooper) — a red rim at a glance
const CHAR_LOOK = {
  hero: { selfLight: 0.24, rim: 0xcfe6ff, rimStrength: 1.0, rimPower: 2.2 },
  enemy: { selfLight: 0.18, rim: 0xffb48a, rimStrength: 0.72, rimPower: 2.4 },
  armored: { selfLight: 0.18, rim: 0xff4a24, rimStrength: 1.6, rimPower: 1.7 },
};
// D161: the takedown's kick (the clip's time → the takedown's) — the victim goes down on his knees from here
const KICK_T = ((STEALTH.takedown.kickAt - STEALTH.takedown.clipFrom) / (STEALTH.takedown.clipTo - STEALTH.takedown.clipFrom)) * STEALTH.takedown.duration;
const MAX_BULLETS = 200;
const MAX_BARS = 32;
const MAX_POOLS = 40;
const MAX_HL = 12; // D90: highlighted objects of a lesson at once
// (D199: the phone camera's lead D107 and the sniper rifle's lean D173 are gone — the camera stays on the hero)
const TRACER_X = new THREE.Vector3(1, 0, 0), TRACER_DIR = new THREE.Vector3(); // D173: a helicopter round's line
const TILT = (CAMERA.tilt * Math.PI) / 180;
// (D212: a rider's place on his bike — TASKS.chase.rider, render3d/humans.js `rideBike`; D199's BIKE_SEAT is gone)
/**
 * D199 (user: the enemies' hands round the pistol stuck out past it — every level, every model): the Tripo models' hands
 * (their skin, the gloves) are bigger than their bones say, a pistol of the hero's size sank between both of them — the
 * enemies' pistol a size up (their rifles fit already).
 */
const ENEMY_GUN_SCALE = { pistol: 1.32 };
/** D199: the alarm's red pulse — towards these colours by `mix`, `rate` pulses a second; a camera's alarm with no
 * alarm of the level to ring — `flash` s of it. */
// D228 (user: the red read as the hero hurt — softer and lighter): a light warm red, about half as strong (was 0xff2216 /
// 0x5a0804 at 0.62)
const ALARM_RED = { sky: new THREE.Color(0xff8a6c), ground: new THREE.Color(0x7a3a2c), mix: 0.34, rate: 0.85, flash: 6 };
const HT_A = { x: 0, y: 0 }, HT_B = { x: 0, y: 0 }; // (D168: highTargetAt)
const SHOT_FLASH = 0.05;
// D151: the pose state of a render-only person (level.actors): standing still, no gun work (`busy` set per actor)
const ACTOR_ST = { speed: 0, moveRel: 0, shotAge: Infinity, throwAge: Infinity, aim: false, reload: -1, hitAge: Infinity, deadAge: -1, busy: false, unarmed: true }; // (D161: their own arms)
// D92: the fall of the dead — the clips fall forward ~25 units (hips) and lie ~60 long; the turn towards free room
const DEATH_FALL = 62;     // units of floor the fall needs ahead (a band DEATH_WIDE wide: the arms spread)
const DEATH_WIDE = 16;
const DEATH_DRIFT = 0.4;   // rad: the fall drifts to his right (measured: the head ends ~55 ahead, ~24 to the right)
const DEATH_TURN = 0.35;   // s the turn towards free room eases in
const DEATH_TURNS = [0, 0.45, -0.45, 0.9, -0.9, 1.35, -1.35, 1.57, -1.57]; // rad, the smallest first
const DEATH_FADE_AT = 1.1; // s: no room anywhere — he fades out after the fall…
const DEATH_FADE = 0.5;    // …this fast (and every body this fast before the run removes it)
const smooth01 = (v) => (v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v));

// D229 (_warmDepth): the side a caster's depth is drawn with (three's WebGLShadowMap: the far side of a one-sided one)
const SHADOW_SIDE = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide };
// D229 (_shadowPass, Medium): the hero's points whose move redraws the shadow map (hands, head) and how far (≈ a shadow
// texel at 1024: less than that is not seen); the map redrawn at least this often anyway (s)
const SHADOW_MOVE = { bones: ['RightHand', 'LeftHand', 'Head'], dist: 1.5, turn: 0.04, every: 1 };
const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const S = new THREE.Vector3();
const P = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const FLAT_X = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
const FACE_CAM = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -(Math.PI / 2 - TILT));
const WHITE = new THREE.Color(1, 1, 1);
const HERO_TRACER = new THREE.Color(1.6, 1.45, 1.0);
const ENEMY_TRACER = new THREE.Color(1.8, 0.75, 0.35);
const V = new THREE.Vector3();
const NDC = new THREE.Vector2();
const SIZE_NOW = new THREE.Vector2(); // (D229: _resize)
const AIM_PT = { x: 0, y: 0 };
const OBJ_PT = { x: 0, y: 0 };
const colorCache = new Map();
const rgbOf = (hex) => { let c = colorCache.get(hex); if (!c) { c = new THREE.Color(hex); colorCache.set(hex, c); } return c; };

/** A canvas-painted icon texture ('!' / '?' / chevron). */
function iconTexture(draw, w = 64, h = 64) {
  const { canvas, g } = cpuCanvas(w, h);
  draw(g, w, h);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * D117 (user: nicer rings round the targets and the grenade's blast area): ring pictures (white — the material gives
 * the colour; drawn on a 2 × 2 quad = radius 1): 'mark' — a glowing band, a crisp line, a faint inner line and four ticks
 * (highlights, the objective, the crate in reach); 'zone' — the grenade's area: a soft filled disc, a crisp rim, a dashed
 * inner ring and a small centre cross; 'wave' — the blast's shock ring (a bright edge fading inwards).
 */
function ringTexture(kind) {
  return iconTexture((g, S) => {
    const c = S / 2, R = S / 2 - 2;
    const band = (r0, r1, stops) => { const gr = g.createRadialGradient(c, c, r0, c, c, r1); for (const [k, a] of stops) gr.addColorStop(k, `rgba(255,255,255,${a})`); g.fillStyle = gr; g.beginPath(); g.arc(c, c, r1, 0, Math.PI * 2); g.fill(); };
    const line = (r, w, a, dash = null) => { g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = w; g.setLineDash(dash || []); g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.stroke(); g.setLineDash([]); };
    if (kind === 'mark') {
      band(R * 0.7, R, [[0, 0], [0.62, 0.35], [0.72, 0.6], [0.85, 0.2], [1, 0]]);
      line(R * 0.9, S * 0.018, 1);
      line(R * 0.74, S * 0.008, 0.45);
      g.fillStyle = '#fff';
      for (let i = 0; i < 4; i++) { g.save(); g.translate(c, c); g.rotate((i * Math.PI) / 2 + Math.PI / 4); g.fillRect(R * 0.93, -S * 0.012, R * 0.07, S * 0.024); g.restore(); }
    } else if (kind === 'zone') {
      band(0, R, [[0, 0.04], [0.75, 0.12], [0.95, 0.32], [1, 0]]);
      line(R * 0.965, S * 0.016, 1);
      line(R * 0.84, S * 0.008, 0.6, [S * 0.03, S * 0.025]);
      g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = S * 0.008;
      g.beginPath(); g.moveTo(c - R * 0.08, c); g.lineTo(c + R * 0.08, c); g.moveTo(c, c - R * 0.08); g.lineTo(c, c + R * 0.08); g.stroke();
    } else { // 'wave'
      band(R * 0.45, R, [[0, 0], [0.55, 0.15], [0.85, 0.85], [0.93, 1], [1, 0]]);
    }
  }, 256, 256);
}

/** D117 (user: the roll arrow — small, a thin dashed line): white dashes + a small head along +x (the quad is 1 × 1). */
function dashedArrowTexture() {
  return iconTexture((g, W, H) => {
    const y = H / 2, head = W * 0.1;
    g.strokeStyle = '#fff'; g.lineWidth = H * 0.16; g.lineCap = 'round';
    g.setLineDash([W * 0.045, W * 0.035]);
    g.beginPath(); g.moveTo(W * 0.02, y); g.lineTo(W - head - W * 0.02, y); g.stroke();
    g.setLineDash([]);
    g.lineWidth = H * 0.14; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(W - head * 1.6, y - H * 0.38); g.lineTo(W - W * 0.015, y); g.lineTo(W - head * 1.6, y + H * 0.38); g.stroke();
  }, 512, 64);
}

export class Renderer3D {
  /** @param {HTMLCanvasElement} canvas @param {string} quality resolved preset name */
  constructor(canvas, quality) {
    this.canvas = canvas;
    this.quality = quality;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: antialiasFor(quality), powerPreference: 'high-performance', stencil: true }); // D86: stencil — the hero's X-ray
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = LIGHTING.exposure;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x07090d);
    this.camera = new THREE.PerspectiveCamera(CAMERA.fov, 16 / 9, CAMERA.near, CAMERA.far);
    this.rig = new CameraRig(TOUCH ? CAMERA_TOUCH : CAMERA);
    this.mats = createMaterials();

    // office lighting: cool ambient from above + one key light with shadows (follows the camera)
    // D83: the night office — a dimmer fill; the rooms are lit by their baked lamps / ceiling pools (OfficeScene)
    this.hemi = new THREE.HemisphereLight(0xc9d6ec, 0x2b2722, LIGHTING.hemi);
    this.sun = new THREE.DirectionalLight(0xffe6c8, LIGHTING.key); // D79: the key light — the furniture shadows read
    this.sun.shadow.camera.near = 50;
    this.sun.shadow.camera.far = 2000;
    // D226 (the lighting audit SC1 / SC4): PCFSoft takes no `radius` (the softness is the texel's) — the line is gone; a
    // smaller depth bias (the shadows stood off their casters' feet ~3 units under a low sun) and a normal offset of
    // 1.3 texels (_fitShadow: the texel's size there), not one number for every texel and every sun
    this.sun.shadow.bias = -0.0002;
    this.sun.shadow.normalBias = 0.5;
    this.scene.add(this.hemi, this.sun, this.sun.target);

    this._buildDynamic();
    this.assetsReady = this._loadAssets();
    this.office = null;
    this.map = null;
    this.views = new Map();      // enemy id → HumanView
    this.actorViews = [];        // D151: level.actors (render-only people) → HumanView
    this.hero = null;
    this.bodyYaw = undefined;
    this.lastSyncTime = 0;
    this.shakeUntil = 0;
    this.shakeAmp = 0;
    this.shakeDur = 1;
    this.pausedDrawn = false;
    this.sizeDirty = true;
    this.sizeObserved = false;
    if (typeof ResizeObserver !== 'undefined') {
      this.sizeObserver = new ResizeObserver(() => { this.sizeDirty = true; });
      this.sizeObserver.observe(canvas);
      this.sizeObserved = true;
    }
    const markDirty = () => { this.sizeDirty = true; this.pausedDrawn = false; };
    window.addEventListener('resize', markDirty);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', markDirty);
    // D229 (the lighting audit P3 / P4, H5 3d-threejs §3 / §5.4): a phone's render resolution is set once per launch — by
    // the preset it starts with (a buffer made anew mid-game is a weak GPU's moment to crash); a preset switch changes
    // it from the next launch. The PC keeps the live preset resolution and its adaptation (_adapt)
    this.pixelRatio = QUALITY_PRESETS[quality].maxPR;
    this.fpsAcc = 0;
    this.fpsFrames = 0;
    this.shadowDirty = true; // D229: the shadow map to be redrawn on the next frame (Medium: on demand — _shadowPass)
    this.guard = createRenderGuard(THREE, this.renderer, this.scene, this.camera, {
      qualityKey: 'kl.quality',
      onRestored: () => { this.pausedDrawn = false; this.shadowDirty = true; setTimeout(() => this._afterRestore(), 0); },
      onBlocked: (on) => showGlBlocked(on), // D229: the browser refuses WebGL — the splash says so (10 languages)
    });
    this.applyQuality(quality);
  }

  // ---------------- assets (loaded once at start, before TAP TO PLAY) ----------------
  async _loadAssets() {
    const fetchBuf = (url) => fetch(url).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
    const [animRes, heroBuf, enemyBuf, trainingBuf, guns, grenade] = await Promise.all([
      fetch(HUMAN_ANIM.file).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetchBuf(HUMAN_MODELS.hero.file),
      fetchBuf(HUMAN_MODELS.enemy.file),
      fetchBuf(HUMAN_MODELS.enemyTraining.file),
      Promise.all(Object.entries(GUN_MODELS).map(([id, e]) => loadGLB(e.file).then((m) => [id, m]))),
      loadGLB('assets/models/grenade.min.glb'),
      preloadOfficeTextures(),
      preloadPropModels(), // D96: the user's prop models (trees, plants, the executive chair)
      preloadTreeCrown(), // D122: the training trees' crown
    ]);
    this.anims = animRes;
    try { bakeImpostors(this.renderer); } catch (e) { console.error('prop impostors failed (the pictures stay)', e); } // D96
    this.templates = {};
    const make = (key, buf, ref) => this._makeTemplate(key, buf, ref);
    // D81: the clips fit the hero's rig; the enemy's bones are retargeted against the hero's rest pose
    const heroTex = make('hero', heroBuf, null);
    const heroRest = this.templates.hero ? this.templates.hero.rest : null;
    const enemyTex = make('enemy', enemyBuf, heroRest);
    const trainingTex = make('enemyTraining', trainingBuf, heroRest);
    await Promise.all([heroTex, enemyTex, trainingTex]);
    this.gunGeos = {};
    for (const [id, m] of guns) {
      if (!m) continue;
      this.gunGeos[id] = { geometry: bakeGunGeometry(m.geometry, GUN_MODELS[id]), material: new THREE.MeshLambertMaterial({ map: m.texture }), length: GUN_MODELS[id].length };
    }
    // (D207: a gun model that failed to load — its weapons hold the rifle, as gunModelOf's own fallback)
    for (const id of Object.keys(GUN_MODELS)) if (!this.gunGeos[id] && this.gunGeos.rifle) this.gunGeos[id] = this.gunGeos.rifle;
    if (grenade) {
      const g = grenade.geometry;
      g.computeBoundingBox();
      const s = 11 / (g.boundingBox.max.y - g.boundingBox.min.y || 1);
      g.scale(s, s, s);
      g.center();
      this.grenadeMesh.geometry = g;
      this.grenadeMesh.material = new THREE.MeshLambertMaterial({ map: grenade.texture });
    }
    return true;
  }

  /**
   * D175 (user: the scope from above — a round magnifier ×2.5 of the current picture): the lens — the same scene drawn a
   * second time into the scope's circle by a camera whose view is the circle's part of the main one shrunk by the zoom
   * (setViewOffset: the same perspective, only magnified). The circle is cut by the stencil (the disc marks 2 and fills
   * with the background; the scene then only where 2 — locked for every material; the hero's own stencil materials set
   * their func per draw, so they get the lens's test too). The same render target as the main view: no new shader
   * variants, the shadow map reused. Hidden in it: the ground reticle (the lens's own cross), the hero's X-ray (its
   * stencil test). Read-only (render never changes the game).
   */
  _renderLens(frameDt) {
    const S = this.scope, L = S.lens(frameDt);
    if (!L) return;
    const R = this.renderer, W = this.viewW, H = this.viewH, Z = S.zoom || 2.5;
    const cam = this.lensCam || (this.lensCam = new THREE.PerspectiveCamera());
    cam.copy(this.camera, false);
    const rr = L.r / Z;
    cam.setViewOffset(W, H, L.x - rr, L.y - rr, rr * 2, rr * 2);
    if (!this.lensMask) {
      this.lensMaskMat = new THREE.MeshBasicMaterial({
        color: 0x000000, depthTest: false, depthWrite: false, toneMapped: false,
        stencilWrite: true, stencilRef: 2, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp,
      });
      const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 72), this.lensMaskMat);
      disc.position.z = -0.5; disc.frustumCulled = false;
      this.lensMask = new THREE.Scene(); this.lensMask.add(disc);
      this.lensMaskCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    }
    if (this.scene.background && this.scene.background.isColor) this.lensMaskMat.color.copy(this.scene.background);
    const x0 = L.x - L.r, y0 = H - (L.y + L.r), s = L.r * 2;
    const ac = R.autoClear, su = R.shadowMap.autoUpdate;
    R.autoClear = false;
    R.setScissorTest(true); R.setScissor(x0, y0, s, s); R.setViewport(x0, y0, s, s);
    R.clearStencil(); R.clearDepth();
    R.render(this.lensMask, this.lensMaskCam);
    const gl = R.getContext(), st = R.state.buffers.stencil;
    st.setTest(true); st.setFunc(gl.EQUAL, 2, 0xff); st.setOp(gl.KEEP, gl.KEEP, gl.KEEP); st.setLocked(true);
    const mats = this._lensMats || (this._lensMats = []);
    mats.length = 0;
    if (this._stencilMats) for (const m of this._stencilMats.values()) mats.push(m);
    if (this.hero && this.hero.mesh && this.hero.mesh.material && this.hero.mesh.material.stencilWrite) mats.push(this.hero.mesh.material);
    const saved = mats.map((m) => [m.stencilFunc, m.stencilRef, m.stencilZPass, m.stencilFuncMask]);
    for (const m of mats) { m.stencilFunc = THREE.EqualStencilFunc; m.stencilRef = 2; m.stencilZPass = THREE.KeepStencilOp; m.stencilFuncMask = 0xff; }
    const hide = [this.reticle, this.hero && this.hero.xray];
    const was = hide.map((o) => !!(o && o.visible));
    for (const o of hide) if (o) o.visible = false;
    const bg = this.scene.background; // (a colour background clears the target even with autoClear off — the disc is it)
    this.scene.background = null;
    R.shadowMap.autoUpdate = false;
    R.render(this.scene, cam);
    R.shadowMap.autoUpdate = su;
    this.scene.background = bg;
    hide.forEach((o, i) => { if (o) o.visible = was[i]; });
    mats.forEach((m, i) => { [m.stencilFunc, m.stencilRef, m.stencilZPass, m.stencilFuncMask] = saved[i]; });
    st.setLocked(false); st.setTest(false);
    R.setScissorTest(false); R.setViewport(0, 0, W, H);
    R.autoClear = ac;
  }

  /** D88 / D176: the level's (its floor's) light — the fill, the key, the exposure, the colours, the background. */
  _applyLight(Lt) {
    // D176 (the audit: a noon sun over the sunset bazaar): a level's own sun direction (its shadows long and low)
    const d = Lt.sunDir ? new THREE.Vector3(...Lt.sunDir) : SUN_DIR;
    this.sunDir = d; const z = d.clone().normalize(); this.sunX = new THREE.Vector3(0, 1, 0).cross(z).normalize(); this.sunY = z.clone().cross(this.sunX);
    this.hemi.intensity = Lt.hemi; this.sun.intensity = Lt.key; this.renderer.toneMappingExposure = Lt.exposure;
    this.levelExposure = Lt.exposure; // D165: the blackout scene dims it (the HUD stays lit)
    this.hemi.color.set(Lt.sky ?? LIGHT_COLOURS.sky); this.hemi.groundColor.set(Lt.ground ?? LIGHT_COLOURS.ground); this.sun.color.set(Lt.sun ?? LIGHT_COLOURS.sun);
    this.scene.background.set(Lt.background ?? LIGHT_COLOURS.background);
    // D199: the colours the alarm's red pulse returns to
    this._baseSky = this.hemi.color.clone(); this._baseGround = this.hemi.groundColor.clone(); this._baseSun = this.sun.color.clone();
    this._alarmK = 0;
    // D226 (the lighting audit C3: the blob shadows round, still, as dark under any light): a blob lies away from the sun
    // — stretched and moved along its fall on the ground (a man's 60 units: up to 54 more, as much as the key light
    // outweighs the fill); as dark as the key light is strong against the fill — but always a little (the contact)
    const hz = Math.hypot(d.x, d.z), kk = Lt.key / Math.max(1e-3, Lt.key + Lt.hemi), fall = d.y > 1e-3 ? (60 * hz) / d.y : 999;
    const stretch = hz > 1e-3 ? Math.min(54, fall * 0.5) * Math.min(1, kk * 2) : 0, sx = hz > 1e-3 ? -d.x / hz : 1, sz = hz > 1e-3 ? -d.z / hz : 0;
    this._blobLen = 36 + stretch; this._blobDx = sx * stretch * 0.4; this._blobDz = sz * stretch * 0.4;
    (this._blobQ || (this._blobQ = new THREE.Quaternion())).setFromAxisAngle(UP, Math.atan2(-sz, sx)).multiply(FLAT_X);
    this.mats.blob.opacity = BLOB.dark + (1 - BLOB.dark) * Math.min(1, kk * 1.6);
    this.contactMat.opacity = this.mats.blob.opacity * BLOB.contact;
    if (this.rig) this._fitShadow(); // D226: the shadow camera's frame turns with the sun
  }

  /**
   * D199 (user: an alarm starts with its sound and a red light, as in the games): while an alarm rings — the level's
   * (MissionTasks), the stealth mode's, the lab's lockdown, or a camera's / a tower lamp's that raised none (its first
   * ALARM_RED.flash s) — the scene's fill and key pulse towards red (the lamps' pools keep their own colours). Game
   * clock: a pause holds it. Presentation only.
   */
  _alarmTint(run, time) {
    if (!this._baseSky) return;
    const md = run.mode, tasks = md && md.tasks, sec = tasks && tasks.security;
    let since = -1;
    if (sec && sec.tripped) since = sec.tripped.at;
    else if (tasks && tasks.alarm === 'on') since = tasks.alarmAt ?? 0;
    else if (md && Number.isFinite(md.alarmAt)) since = md.alarmAt; // (the stealth mode's; a mission keeps `alarmRaised` on as a switch — not an alarm)
    else if (run.alarmFlashAt >= 0 && time - run.alarmFlashAt < ALARM_RED.flash) since = run.alarmFlashAt;
    let k = 0;
    if (since >= 0 && run.player && run.player.alive !== undefined) {
      const t = Math.max(0, time - since);
      k = Math.min(1, t / 0.25) * (0.5 - 0.5 * Math.cos(t * Math.PI * 2 * ALARM_RED.rate));
      if (!(sec && sec.tripped) && !(tasks && tasks.alarm === 'on') && !(md && Number.isFinite(md.alarmAt))) k *= 1 - Math.max(0, (t - (ALARM_RED.flash - 1)) / 1); // (a camera's flash fades out)
    }
    if (Math.abs(k - this._alarmK) < 0.004) return;
    this._alarmK = k;
    this.hemi.color.copy(this._baseSky).lerp(ALARM_RED.sky, ALARM_RED.mix * k);
    this.hemi.groundColor.copy(this._baseGround).lerp(ALARM_RED.ground, ALARM_RED.mix * k);
    this.sun.color.copy(this._baseSun).lerp(ALARM_RED.sky, ALARM_RED.mix * 0.8 * k);
  }

  /** A character template from a model file's bytes (its body texture arrives after: the promise). */
  _makeTemplate(key, buf, ref) {
    if (!buf || !this.anims) return null;
    try {
      const m = parseSkinnedGLB(buf);
      const tpl = new HumanTemplate(m, this.anims, HUMAN_MODELS[key].height, ref);
      tpl.materials = new Map();
      this.templates[key] = tpl;
      // phones: a 4K body texture is drawn at 2K at most (D139 / D148: the game's models carry 1K textures now)
      return bodyTexture(m.image, TOUCH ? 2048 : 4096).then((t) => { tpl.texture = t; });
    } catch (e) { console.error('character model failed', key, e); return null; }
  }

  /** D148: the enemy types a level brings (its own list; the office / training ground: the first location's three). */
  _levelTypes(level) { return level.enemyTypes || ['thug', 'gunman', 'heavy']; }

  /**
   * D148 (weight: a location's assets load with its levels): the models of the level's enemy types that are not loaded
   * yet (Marseille's cleaners, the sniper) — fetched now, before its warm-up; a missing file leaves the default enemy.
   */
  _loadLevelModels(level) {
    const keys = [...this._levelTypes(level).map((t) => HUMAN_TYPES[t] && HUMAN_TYPES[t].model), ...(level.actors || []).map((a) => a.model), level.disguiseModel]; // (D151: + its actors; D199: + the hero's disguise)
    const want = new Set(keys.filter((k) => k && HUMAN_MODELS[k] && !this.templates[k]));
    // D222: a level with unarmed people (the bazaar's passers-by, the reception's guests, Mirek, the crews…) brings the
    // civil set (assets/anims/civil.json, once) — added to their models' templates (render3d/humans.js addClips)
    const civKeys = this._civilKeys(level);
    const civP = civKeys.size ? this._loadCivil() : Promise.resolve(null);
    const ref = this.templates.hero ? this.templates.hero.rest : null;
    const modelsP = !want.size ? Promise.resolve() : Promise.all([...want].map((k) => fetch(HUMAN_MODELS[k].file).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null)
      .then((buf) => this._makeTemplate(k, buf, ref))));
    return Promise.all([modelsP, civP]).then(([, civ]) => {
      if (!civ) return;
      for (const k of civKeys) if (this.templates[k]) { try { this.templates[k].addClips(civ); } catch (e) { console.error('civil clips failed', k, e); } }
    });
  }

  /** D222: the models of a level's unarmed people (its unarmed types, its actors with no gun). */
  _civilKeys(level) {
    const out = new Set();
    for (const t of this._levelTypes(level)) { const T = HUMAN_TYPES[t]; if (T && T.unarmed && T.model && HUMAN_MODELS[T.model]) out.add(T.model); }
    for (const a of level.actors || []) if (!a.gun && a.model && HUMAN_MODELS[a.model]) out.add(a.model);
    return out;
  }

  /** D222: the civil clip set (fetched once; null if missing — the unarmed keep their old pose). */
  _loadCivil() {
    if (!this._civilP) this._civilP = fetch(HUMAN_ANIM.civilFile).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    return this._civilP;
  }

  /** Shared skinned material per template + tint. */
  _material(tpl, tint = 0xffffff, look = CHAR_LOOK.enemy) {
    const mk = `${tint}:${look.rim}`; // (D161: the armoured types' own rim)
    let m = tpl.materials.get(mk);
    if (!m) {
      // D86: self-light (the texture as emissive, a fraction) + a rim light on the silhouette (fresnel to the camera)
      m = new THREE.MeshLambertMaterial({ map: tpl.texture, color: tint, emissive: 0xffffff, emissiveMap: tpl.texture, emissiveIntensity: look.selfLight });
      const rim = { rimColor: { value: new THREE.Color(look.rim).multiplyScalar(look.rimStrength) }, rimPower: { value: look.rimPower } };
      m.onBeforeCompile = (sh) => {
        if (!sh.fragmentShader.includes('vViewPosition')) return;
        Object.assign(sh.uniforms, rim);
        sh.fragmentShader = 'uniform vec3 rimColor;\nuniform float rimPower;\n' + sh.fragmentShader.replace('#include <opaque_fragment>',
          'outgoingLight += rimColor * pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), rimPower);\n#include <opaque_fragment>');
      };
      tpl.materials.set(mk, m);
    }
    return m;
  }

  _newView(key, tint, gunId, scale = 1, variant = 0, look = null, asHero = false) {
    const tpl = this.templates && this.templates[key];
    if (!tpl) return null;
    const hero = key === 'hero' || asHero; // (D197: the hero in a guard's uniform — that model, the hero's look and stencil)
    const v = tpl.instantiate(this._material(tpl, tint, look || (hero ? CHAR_LOOK.hero : CHAR_LOOK.enemy)), variant, !hero); // D82: enemies mix clip variants
    if (scale !== 1) v.wrap.scale.multiplyScalar(scale);
    for (const [id, g] of Object.entries(this.gunGeos || {})) v.addGun(id, g.geometry, hero ? this._stenciled(g.material) : g.material, hero ? 1 : ENEMY_GUN_SCALE[id] || 1);
    if (hero) this._xray(v);
    const flash = new THREE.Mesh(this.flashGeo, this.flashMat);
    flash.visible = false;
    flash.renderOrder = 7;
    v.attachMuzzle(flash);
    v.flash = flash;
    v.setGun(gunId);
    v.isHero = hero;
    this._castShadow(v);
    this.scene.add(v.group);
    return v;
  }

  /** D86: the hero's pixels mark the stencil (his X-ray silhouette is never drawn over himself). */
  _stenciled(mat) {
    if (mat.userData.stencilOf) return mat;
    this._stencilMats = this._stencilMats || new Map();
    let m = this._stencilMats.get(mat);
    if (!m) {
      m = mat.clone();
      Object.assign(m, { stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
      m.userData.stencilOf = mat;
      this._stencilMats.set(mat, m);
    }
    return m;
  }

  /**
   * D86 (user: "the hero is often hard to see"): his X-ray silhouette — the same skinned mesh in one flat colour, drawn
   * only where something stands in front of him (depth GREATER: a wall, a tall cabinet) and not over his own pixels
   * (stencil) — the hero stays readable behind the walls the tilted camera puts in front of him.
   */
  _xray(v) {
    const mesh = v.mesh;
    Object.assign(mesh.material, { stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
    // drawn after the level's opaque meshes (they sort by material before depth): a wall in front is already there, so
    // the hero's stencil marks only his really visible pixels
    mesh.renderOrder = 5;
    for (const g of Object.values(v.guns)) g.renderOrder = 5;
    if (!this.xrayMat) {
      this.xrayMat = new THREE.MeshBasicMaterial({
        color: 0x8fd0ff, transparent: true, opacity: 0.42, depthWrite: false, depthFunc: THREE.GreaterDepth,
        stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, toneMapped: false,
      });
    }
    const x = new THREE.SkinnedMesh(mesh.geometry, this.xrayMat);
    x.bind(mesh.skeleton, mesh.bindMatrix);
    x.position.copy(mesh.position); x.quaternion.copy(mesh.quaternion); x.scale.copy(mesh.scale);
    x.frustumCulled = false;
    x.castShadow = false;
    x.renderOrder = 20;
    mesh.parent.add(x);
    v.xray = x;
  }

  /**
   * D203 (user: "on the terminal the sniper is not seen" — a dark figure up on the crane over the dark water): a red
   * outline round him — his skinned mesh again, a little larger, its back faces in one unlit colour — shown while he is
   * awake (Renderer3D._sync).
   */
  _outline(v) {
    const mesh = v.mesh;
    if (!mesh || !mesh.isSkinnedMesh) return;
    if (!this.outlineMat) this.outlineMat = new THREE.MeshBasicMaterial({ color: 0xff4a2a, side: THREE.BackSide, transparent: true, opacity: 0.75, depthWrite: false, toneMapped: false });
    const o = new THREE.SkinnedMesh(mesh.geometry, this.outlineMat);
    o.bind(mesh.skeleton, mesh.bindMatrix);
    o.position.copy(mesh.position); o.quaternion.copy(mesh.quaternion); o.scale.copy(mesh.scale).multiplyScalar(1.07);
    o.frustumCulled = false; o.castShadow = false; o.renderOrder = 4; o.visible = false;
    mesh.parent.add(o);
    v.outline = o;
  }

  /** The hero casts a real shadow whenever shadows are on; the enemies only on presets with crowdShadows (High). */
  _castShadow(v) {
    const pr = QUALITY_PRESETS[this.quality];
    const on = !!pr.shadows && !v.noShadow && (v.isHero || !!pr.crowdShadows); // (D176: the bazaar's passers-by — none: the crowd's cost)
    v.mesh.castShadow = on;
    for (const g of Object.values(v.guns)) g.castShadow = on;
    // D227 (the lighting audit S2, user: on High): the people take the shadows falling on them — the walls', the trees',
    // each other's (r166: a uniform, the same shader — no compile; its cost: the shadow map read on their pixels)
    const recv = !!pr.shadows && !!pr.charShadows;
    v.mesh.receiveShadow = recv;
    for (const g of Object.values(v.guns)) g.receiveShadow = recv;
  }

  /**
   * D227 (the lighting audit S1: a test flag of High, as the plan asks): the walls' faces take shadows — the preset's
   * `wallShadows`, or the debug panel's switch (CHEATS) while the preset is High. Their tops always do (OfficeScene).
   */
  setWallShadows(on) { this.wallShadowTest = !!on; this._applyWallShadows(); }

  _applyWallShadows() {
    if (!this.office || !this.office.group) return;
    const pr = QUALITY_PRESETS[this.quality], on = !!pr.shadows && (!!pr.wallShadows || (!!this.wallShadowTest && this.quality === 'high'));
    this.office.group.traverse((o) => { if (o.isMesh && o.userData.wallFace) o.receiveShadow = on; });
    this.pausedDrawn = false;
  }

  /**
   * D226 (the lighting audit C3–C7): a character's mark on the ground, on his floor's height — no real shadow (Low, the
   * crowd on Medium, the civilians, the actors): the blob, stretched away from the sun (_applyLight); a real shadow:
   * a small weak contact spot at his feet (the real one falls off along the sun). `s` — his type's scale.
   */
  _mark(x, gy, z, s, real) {
    if (real) {
      if (this._nContacts >= BLOB.max) return;
      P.set(x, gy + 0.6, z); S.set(BLOB.contactSize * s, BLOB.contactSize * s, 1); M.compose(P, FLAT_X, S);
      this.contacts.setMatrixAt(this._nContacts++, M);
      return;
    }
    if (this._nBlobs >= BLOB.max) return;
    P.set(x + (this._blobDx || 0) * s, gy + 0.6, z + (this._blobDz || 0) * s); S.set((this._blobLen || BLOB.size) * s, BLOB.size * s, 1);
    M.compose(P, this._blobQ || FLAT_X, S);
    this.blobs.setMatrixAt(this._nBlobs++, M);
  }

  /** D226: this frame's ground marks drawn (none — no draw call). */
  _finishMarks() {
    const b = this._nBlobs | 0, c = this._nContacts | 0;
    this.blobs.count = b; this.blobs.visible = b > 0; if (b) this.blobs.instanceMatrix.needsUpdate = true;
    this.contacts.count = c; this.contacts.visible = c > 0; if (c) this.contacts.instanceMatrix.needsUpdate = true;
  }

  // ---------------- scene objects ----------------
  _buildDynamic() {
    const m = this.mats;
    // muzzle flash. D122 (user: smaller, a realistic colour and shape): a painted flame — seen from the side a short
    // white-hot core at the muzzle opening into a yellow-orange cone with ragged tongues (two crossed quads along the
    // barrel), seen from the front a small four-petal star (a quad across the barrel); additive
    const flashTex = iconTexture((g, W, H) => {
      const h = H / 2;
      // side view (left 3/4): the flame cone along +x
      const fw = W * 0.75;
      const cone = g.createLinearGradient(0, 0, fw, 0);
      cone.addColorStop(0, 'rgba(255,255,240,1)'); cone.addColorStop(0.18, 'rgba(255,236,170,0.95)'); cone.addColorStop(0.5, 'rgba(255,170,60,0.7)');
      cone.addColorStop(0.82, 'rgba(230,90,20,0.25)'); cone.addColorStop(1, 'rgba(200,60,10,0)');
      g.fillStyle = cone;
      g.beginPath(); g.moveTo(0, h - H * 0.1);
      for (const [x, y] of [[0.22, -0.3], [0.4, -0.18], [0.55, -0.34], [0.7, -0.12], [0.9, -0.04], [1, 0], [0.9, 0.05], [0.68, 0.14], [0.52, 0.36], [0.38, 0.17], [0.2, 0.29]]) g.lineTo(fw * x, h + H * y);
      g.lineTo(0, h + H * 0.1); g.closePath(); g.fill();
      const core = g.createRadialGradient(fw * 0.08, h, 0, fw * 0.08, h, fw * 0.28);
      core.addColorStop(0, 'rgba(255,255,255,1)'); core.addColorStop(0.5, 'rgba(255,248,215,0.8)'); core.addColorStop(1, 'rgba(255,230,160,0)');
      g.fillStyle = core; g.fillRect(0, 0, fw * 0.45, H);
      // front view (right 1/4): a four-petal star with a white centre
      const cx = fw + (W - fw) / 2, r = (W - fw) / 2;
      g.save(); g.translate(cx, h);
      for (let i = 0; i < 4; i++) {
        g.rotate(Math.PI / 2);
        const pg = g.createLinearGradient(0, 0, r, 0);
        pg.addColorStop(0, 'rgba(255,240,190,0.95)'); pg.addColorStop(1, 'rgba(255,130,30,0)');
        g.fillStyle = pg; g.beginPath(); g.moveTo(0, -r * 0.18); g.lineTo(r, 0); g.lineTo(0, r * 0.18); g.closePath(); g.fill();
      }
      const sc = g.createRadialGradient(0, 0, 0, 0, 0, r * 0.45);
      sc.addColorStop(0, 'rgba(255,255,255,1)'); sc.addColorStop(1, 'rgba(255,220,140,0)');
      g.fillStyle = sc; g.fillRect(-r, -r, 2 * r, 2 * r);
      g.restore();
    }, 256, 64);
    const part = (w, h, u0, u1) => {
      const q = new THREE.PlaneGeometry(w, h);
      const uv = q.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) > 0.5 ? u1 : u0);
      return q;
    };
    const side1 = part(6.5, 3, 0.002, 0.748).translate(3.25, 0, 0), side2 = side1.clone().rotateX(Math.PI / 2);
    const front = part(3.2, 3.2, 0.752, 0.998).rotateY(Math.PI / 2).translate(0.4, 0, 0);
    this.flashGeo = mergeSimple([side1, side2, front]);
    this.flashMat = new THREE.MeshBasicMaterial({
      map: flashTex, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    // tracers
    this.bullets = new THREE.InstancedMesh(new THREE.BoxGeometry(16, 1.1, 1.1), new THREE.MeshBasicMaterial({ color: 0xffffff }), MAX_BULLETS);
    this.bullets.frustumCulled = false;
    this.bullets.setColorAt(0, WHITE);
    this.bullets.count = 0;
    // reticle (D82, user request: a crosshair as in the original game): ring + four ticks + a centre dot, flat on the
    // floor at the aim point, drawn over everything
    const parts = [new THREE.RingGeometry(9, 11.5, 32)];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      parts.push(new THREE.PlaneGeometry(7, 2.2).rotateZ(a).translate(Math.cos(a) * 17, Math.sin(a) * 17, 0));
    }
    parts.push(new THREE.CircleGeometry(2.2, 12));
    const reticleGeo = mergeSimple(parts);
    reticleGeo.rotateX(-Math.PI / 2);
    this.reticle = new THREE.Mesh(reticleGeo, new THREE.MeshBasicMaterial({ color: 0xffe9c2, transparent: true, opacity: 0.9, depthWrite: false, depthTest: false }));
    this.reticle.renderOrder = 12;
    this.reticle.visible = false;
    // grenade aim
    this.aimDots = new THREE.InstancedMesh(new THREE.SphereGeometry(2, 8, 6), m.grenadeAim, GRENADE_RULES.previewDots);
    this.aimDots.frustumCulled = false;
    this.aimDots.visible = false;
    // D117: the rings are pictures on a flat 2 × 2 quad (radius 1) — see ringTexture
    const ringQuad = new THREE.PlaneGeometry(2, 2);
    ringQuad.rotateX(-Math.PI / 2);
    const ringMat = (kind, color, opacity) => new THREE.MeshBasicMaterial({ map: ringTexture(kind), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });
    this.aimRing = new THREE.Mesh(ringQuad, ringMat('zone', 0xff9a4a, 0.9));
    this.aimRing.visible = false;
    this.aimRing.renderOrder = 6;
    // grenades in flight (replaced by the user's model when it loads) + blast rings
    this.grenadeMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(4, 10, 8), new THREE.MeshLambertMaterial({ color: 0x4b5348 }), 8);
    this.grenadeMesh.frustumCulled = false;
    this.grenadeMesh.count = 0;
    const waveMat = ringMat('wave', 0xffb070, 0.95);
    this.blastRings = [0, 1, 2].map(() => {
      const r = new THREE.Mesh(ringQuad, waveMat.clone());
      r.visible = false;
      r.renderOrder = 5;
      return r;
    });
    // HP bars over hurt enemies
    this.hpBack = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), m.hpBack, MAX_BARS);
    this.hpFill = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), m.hpFill, MAX_BARS);
    this.hpBack.frustumCulled = this.hpFill.frustumCulled = false;
    this.hpBack.renderOrder = 10;
    this.hpFill.renderOrder = 11;
    // alert icons above enemies: '?' (searching) and '!' (fighting)
    const iconMat = (draw) => new THREE.MeshBasicMaterial({ map: iconTexture(draw), transparent: true, depthWrite: false, depthTest: false });
    const glyph = (txt, col) => (g) => {
      g.fillStyle = 'rgba(10,12,16,0.75)'; g.beginPath(); g.arc(32, 32, 26, 0, Math.PI * 2); g.fill();
      g.fillStyle = col; g.font = 'bold 44px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 32, 34);
    };
    this.iconAlert = new THREE.InstancedMesh(new THREE.PlaneGeometry(13, 13), iconMat(glyph('?', '#ffd23a')), MAX_BARS);
    this.iconCombat = new THREE.InstancedMesh(new THREE.PlaneGeometry(13, 13), iconMat(glyph('!', '#ff4a3a')), MAX_BARS);
    // D161: a shield by an armoured enemy's bar; handcuffs over a tied man
    this.iconArmor = new THREE.InstancedMesh(new THREE.PlaneGeometry(8, 8), iconMat((g) => {
      g.fillStyle = 'rgba(10,12,16,0.8)'; g.beginPath(); g.arc(32, 32, 30, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ff7a4a'; g.beginPath(); g.moveTo(32, 9); g.lineTo(53, 17); g.lineTo(50, 38); g.quadraticCurveTo(44, 50, 32, 57); g.quadraticCurveTo(20, 50, 14, 38); g.lineTo(11, 17); g.closePath(); g.fill();
    }), MAX_BARS);
    this.iconTied = new THREE.InstancedMesh(new THREE.PlaneGeometry(12, 12), iconMat((g) => {
      g.fillStyle = 'rgba(10,12,16,0.75)'; g.beginPath(); g.arc(32, 32, 28, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#d9e2ec'; g.lineWidth = 5; g.beginPath(); g.arc(22, 36, 10, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(42, 36, 10, 0, Math.PI * 2); g.stroke();
      g.lineWidth = 4; g.beginPath(); g.moveTo(27, 22); g.quadraticCurveTo(32, 14, 37, 22); g.stroke();
    }), MAX_BARS);
    for (const im of [this.iconAlert, this.iconCombat, this.iconArmor, this.iconTied]) { im.frustumCulled = false; im.renderOrder = 14; im.count = 0; }
    this.heroRing = new THREE.Mesh(ringQuad, ringMat('mark', 0xcfe6ff, 0.3));
    this.heroRing.scale.setScalar(17);
    this.heroRing.renderOrder = 3;
    this.heroRing.visible = false;
    // objective marker (a bobbing chevron) + a pulsing ring on the floor under it
    this.objMarker = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), iconMat((g) => {
      g.fillStyle = '#ffcf3a'; g.strokeStyle = '#3a2a00'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(8, 14); g.lineTo(32, 50); g.lineTo(56, 14); g.lineTo(44, 14); g.lineTo(32, 32); g.lineTo(20, 14); g.closePath(); g.fill(); g.stroke();
    }));
    this.objMarker.renderOrder = 15;
    this.objMarker.visible = false;
    this.objRing = new THREE.Mesh(ringQuad, ringMat('mark', 0xffcf3a, 0.6));
    this.objRing.renderOrder = 3;
    this.objRing.visible = false;
    // D90 (user: light up the objects themselves): the training ground's highlights — a glowing frame round a prop
    // (4 bars), a ring under a target / an enemy, a bobbing chevron over each
    const flat = new THREE.PlaneGeometry(1, 1); flat.rotateX(-Math.PI / 2);
    const hlMat = new THREE.MeshBasicMaterial({ color: 0xffcf3a, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending });
    this.hlBars = new THREE.InstancedMesh(flat, hlMat, MAX_HL * 4);
    this.hlRings = new THREE.InstancedMesh(ringQuad, ringMat('mark', 0xffcf3a, 0.95), MAX_HL);
    this.hlArrows = new THREE.InstancedMesh(new THREE.PlaneGeometry(13, 13), this.objMarker.material, MAX_HL);
    for (const im of [this.hlBars, this.hlRings, this.hlArrows]) { im.frustumCulled = false; im.count = 0; im.renderOrder = im === this.hlArrows ? 15 : 3; }
    // D92: a direction arrow painted on the ground (the roll lesson); unit length along +x
    // D117 (user: small, a thin dashed line in the roll's direction — the old wide arrow also looked doubled)
    const arrowGeo = new THREE.PlaneGeometry(1, 1); arrowGeo.rotateX(-Math.PI / 2);
    this.hlGroundArrow = new THREE.Mesh(arrowGeo, new THREE.MeshBasicMaterial({ map: dashedArrowTexture(), color: 0xffd34d, transparent: true, depthWrite: false }));
    this.hlGroundArrow.castShadow = this.hlGroundArrow.receiveShadow = false;
    this.hlGroundArrow.renderOrder = 6; // (over the mats)
    this.hlGroundArrow.visible = false;
    this.scene.add(this.hlGroundArrow);
    // crate "in reach" ring
    this.reachRing = new THREE.Mesh(ringQuad, ringMat('mark', 0x9fe8ff, 0.75));
    this.reachRing.renderOrder = 3;
    this.reachRing.visible = false;
    // blood pools under the dead (dosed: small, dark)
    const pool = iconTexture((g) => {
      const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
      gr.addColorStop(0, 'rgba(90,8,8,0.85)'); gr.addColorStop(0.7, 'rgba(70,6,6,0.6)'); gr.addColorStop(1, 'rgba(60,4,4,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    });
    this.pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: pool, transparent: true, depthWrite: false }), MAX_POOLS);
    this.pools.frustumCulled = false;
    this.pools.renderOrder = 2;
    this.pools.count = 0;
    // D165: the hero's prints in deep snow (MissionTasks → SnowTracks) — a boot's sole each, dark while fresh, filling
    // in (lighter) as they age; one instanced mesh
    const sole = iconTexture((g) => {
      g.fillStyle = '#fff';
      g.beginPath(); g.ellipse(32, 22, 11, 17, 0, 0, Math.PI * 2); g.fill(); // the toe / the ball of the foot (the image's top: forward)
      g.beginPath(); g.ellipse(32, 50, 9, 10, 0, 0, Math.PI * 2); g.fill(); // the heel
    });
    this.prints = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshLambertMaterial({ map: sole, transparent: true, depthWrite: false, opacity: 0.85 }), TASKS.snow.max); // (lit: darker than the snow round them, as dents are)
    this.prints.frustumCulled = false;
    this.prints.renderOrder = 1;
    this.prints.receiveShadow = true; // D226 (the audit M4: in a building's shadow the prints stood lighter than the snow round them)
    this.prints.count = 0;
    this.prints.setColorAt(0, new THREE.Color(1, 1, 1)); // (makes its instance colour buffer)
    this.scene.add(this.prints);
    // blob shadows (Low preset: no shadow map). D226 (the audit C5): drawn after the light pools and the blood (order 2,
    // as the AO) — a lamp's pool drawn later no longer lit them away; room for the crowd and the actors (C7)
    this.blobs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), m.blob, BLOB.max);
    this.blobs.frustumCulled = false;
    this.blobs.renderOrder = 2;
    this.blobs.count = 0;
    // D226 (the audit C6: on High no contact at the feet — the blobs hidden, the real shadow off along the sun): a small
    // weak spot under each character with a real shadow (one draw call while there is one)
    this.contactMat = m.blob.clone();
    this.contacts = new THREE.InstancedMesh(this.blobs.geometry, this.contactMat, BLOB.max);
    this.contacts.frustumCulled = false;
    this.contacts.renderOrder = 2;
    this.contacts.count = 0;
    // D88: rounds on a body (taken by walking over it) — a small glowing magazine bobbing over him
    const magGeo = new THREE.BoxGeometry(4, 9, 2.4);
    magGeo.translate(0, 0, 0);
    this.ammoMarks = new THREE.InstancedMesh(magGeo, new THREE.MeshBasicMaterial({ color: 0xffc04a }), MAX_POOLS);
    this.ammoMarks.frustumCulled = false;
    this.ammoMarks.count = 0;
    this.scene.add(this.ammoMarks);
    // particles (normal blending: dark blood / dust must show on light floors)
    this.particleGeo = new THREE.BufferGeometry();
    this.particlePos = null;
    this.particleCol = null;
    this.particles = new THREE.Points(this.particleGeo, new THREE.PointsMaterial({ size: 4, vertexColors: true, transparent: true, depthWrite: false, sizeAttenuation: true }));
    this.particles.frustumCulled = false;
    this.scene.add(this.bullets, this.reticle, this.aimDots, this.aimRing, this.grenadeMesh, ...this.blastRings, this.hpBack, this.hpFill,
      this.iconAlert, this.iconCombat, this.iconArmor, this.iconTied, this.heroRing, this.objMarker, this.objRing, this.reachRing, this.hlBars, this.hlRings, this.hlArrows, this.pools, this.blobs, this.contacts, this.particles);
    this.fx = new LevelFx(this.scene); // D148: torches, searchlights, the sniper's laser
    this.hazardFx = new HazardFx(this.scene); // D210: the sea's wave, the steam jets
    this.rain = new Rain(this.scene);  // D151: Marseille's rain over the open air
  }

  _ensureParticleBuffers(capacity) {
    if (this.particlePos && this.particlePos.length === capacity * 3) return;
    this.particlePos = new Float32Array(capacity * 3);
    this.particleCol = new Float32Array(capacity * 3);
    this.particleGeo.setAttribute('position', new THREE.BufferAttribute(this.particlePos, 3).setUsage(THREE.DynamicDrawUsage));
    this.particleGeo.setAttribute('color', new THREE.BufferAttribute(this.particleCol, 3).setUsage(THREE.DynamicDrawUsage));
  }

  // ---------------- pickups (crates, medkits, key card, drive) ----------------
  _buildPickups(level) {
    const g = new THREE.Group();
    const mat = (c, basic = false) => (basic ? new THREE.MeshBasicMaterial({ color: c }) : new THREE.MeshLambertMaterial({ color: c }));
    const olive = mat(0x3d4630), trim = mat(0x8c8f86), stripe = mat(0xd9b23a), white = mat(0xeeeeea), red = mat(0xc4231b);
    const card = mat(0x58c8ff, true), drive = mat(0xff9a2a, true), dark = mat(0x1b1e22);
    this.pickupViews = level.pickups.map((def) => {
      const root = new THREE.Group();
      root.position.set(def.x, def.elev || 0, def.y); // (D148: on the watch platform)
      let lid = null, spin = null;
      let dot = null;
      let charge = null;
      if (def.hidden) { /* D88: the training ground's chests — the prop is drawn already */ } else if (def.kind === 'search' || def.kind === 'inspect' || def.kind === 'plant') { // (D148: a scene's spot too; D165: a charge's)
        // D141: a place to search — the white dot over it (the furniture is the level's prop)
        dot = new THREE.Group();
        dot.add(new THREE.Mesh(this._dotGeo || (this._dotGeo = new THREE.SphereGeometry(3.2, 12, 8)), this._dotMat || (this._dotMat = new THREE.MeshBasicMaterial({ color: 0xffffff }))));
        dot.add(new THREE.Mesh(this._haloGeo || (this._haloGeo = new THREE.SphereGeometry(6, 12, 8)), this._haloMat || (this._haloMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, depthWrite: false }))));
        dot.position.y = def.h || 48;
        root.add(dot);
        if (def.kind === 'plant') { // D165: the charge once planted — a dark brick, its red light blinking
          charge = new THREE.Group();
          // (D197: a bug — a tiny black pod, its light a faint green)
          if (def.bug) charge.add(new THREE.Mesh(new THREE.BoxGeometry(4, 1.6, 3).translate(0, 0.8, 0), dark));
          else {
            charge.add(new THREE.Mesh(new THREE.BoxGeometry(12, 6, 8).translate(0, 3, 0), dark));
            charge.add(new THREE.Mesh(new THREE.BoxGeometry(6, 1.2, 4).translate(-1.5, 6.6, 0), olive));
          }
          const blink = new THREE.Mesh(this._dotGeo, new THREE.MeshBasicMaterial({ color: def.bug ? 0x40ff70 : 0xff2a1a }));
          blink.scale.setScalar(def.bug ? 0.32 : 0.55);
          blink.position.set(def.bug ? 1.2 : 3.5, def.bug ? 1.8 : 7.4, 0);
          const glow = new THREE.Mesh(this._haloGeo, new THREE.MeshBasicMaterial({ color: def.bug ? 0x50ff80 : 0xff3a22, transparent: true, opacity: def.bug ? 0.25 : 0.35, depthWrite: false, blending: THREE.AdditiveBlending }));
          glow.scale.setScalar(def.bug ? 0.6 : 1.4);
          glow.position.copy(blink.position);
          charge.add(blink, glow);
          charge.position.y = def.bug ? (def.h || 48) - 12 : def.ch || 0; // (its height on the wagon's side; D197: a bug on the furniture's top)
          // D216 (user: "the charge must sit right on its thing — it hung in the air"): `mount` [x, y, z, face, wall] — the
          // point of the thing's face it is stuck on (z over the spot's own height), the way its front looks; `wall` —
          // stood on a vertical face (its back on it, its light out), else lying on a top
          if (def.mount) {
            const [mx, my, mz, face, wall] = def.mount, n = new THREE.Vector3(Math.cos(face), 0, Math.sin(face)), t = new THREE.Vector3(-Math.sin(face), 0, Math.cos(face)), up = new THREE.Vector3(0, 1, 0);
            charge.position.set(mx - def.x, mz, my - def.y);
            charge.quaternion.setFromRotationMatrix(wall ? new THREE.Matrix4().makeBasis(t, n, up) : new THREE.Matrix4().makeBasis(t, up, n.clone().negate()));
            if (wall) charge.position.y -= 4; // (its 8-high body centred on z)
          }
          charge.userData.blink = [blink, glow];
          charge.visible = false;
          root.add(charge);
        }
      } else if (def.kind === 'crate') {
        const body = new THREE.Mesh(new THREE.BoxGeometry(40, 12, 20).translate(0, 6, 0), olive);
        const band = new THREE.Mesh(new THREE.BoxGeometry(41, 2, 21).translate(0, 8, 0), stripe);
        lid = new THREE.Group();
        lid.position.set(0, 12, -10);
        lid.add(new THREE.Mesh(new THREE.BoxGeometry(40, 4, 20).translate(0, 2, 10), olive));
        lid.add(new THREE.Mesh(new THREE.BoxGeometry(41, 1, 4).translate(0, 4.2, 10), trim));
        for (const s of [-1, 1]) root.add(new THREE.Mesh(new THREE.BoxGeometry(2.4, 13, 21).translate(s * 19, 6.5, 0), trim));
        root.add(body, band, lid);
        root.rotation.y = 0.15;
      } else if (def.kind === 'door') {
        // D150: a stairs door — its leaf (the level's own picture, real size) hinged at its left edge, swinging out when
        // someone comes through; a gold frame round it (the way on lights up)
        const type = def.view || 'mf_door_leaf', m = PROP_MODELS[type], T = PROP_TYPES[type], A = m && VIEW_ATLASES[m.atlas], it = A && A.items[m.view];
        if (it && T) {
          // (D203, user: "the doors — their frames and all the rest, not a door on a bare wall"): `w` / `h` — its own size,
          // `double` — two leaves meeting in the middle, `frame` — a casing round the doorway (its jambs and head
          // standing out of the wall, the leaves set in it)
          const w = def.w || T.w, h = def.h || T.h, two = !!def.double, lw = two ? w / 2 : w, [rx, ry, rw, rh] = it[def.face] || it.front; // (D212: `face` — a leaf whose picture is on another side of its view: the platform's steel hatch)
          const u0 = (rx + 0.5) / A.width, u1 = (rx + rw - 0.5) / A.width, v0 = 1 - (ry + rh - 0.5) / A.height, v1 = 1 - (ry + 0.5) / A.height;
          const leafGeo = (flip) => {
            const geo = new THREE.PlaneGeometry(lw, h).toNonIndexed(), uv = geo.attributes.uv;
            for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) > 0.5) !== flip ? u1 : u0, uv.getY(i) > 0.5 ? v1 : v0);
            return geo.translate(flip ? -lw / 2 : lw / 2, h / 2, 0);
          };
          const leafMat = new THREE.MeshLambertMaterial({ map: propViewTexture(4, m.atlas), alphaTest: 0.5, side: THREE.DoubleSide });
          const hinge = new THREE.Group();
          hinge.position.set(-w / 2, 0, 0.5);
          hinge.add(new THREE.Mesh(leafGeo(false), leafMat));
          let hinge2 = null;
          if (two) { hinge2 = new THREE.Group(); hinge2.position.set(w / 2, 0, 0.5); hinge2.add(new THREE.Mesh(leafGeo(true), leafMat)); root.add(hinge2); }
          // the dark doorway behind the leaf (seen as it opens)
          const gap = new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0.15), this._doorwayMat || (this._doorwayMat = new THREE.MeshBasicMaterial({ color: 0x07080a })));
          const fz = def.frame ? 3.4 : 0.9;
          if (def.frame) {
            const fm = new THREE.MeshLambertMaterial({ color: typeof def.frame === 'number' ? def.frame : 0x3b2618 }), J = 5, D = 3;
            for (const sx of [-1, 1]) root.add(new THREE.Mesh(new THREE.BoxGeometry(J, h + J, D).translate(sx * (w / 2 + J / 2), (h + J) / 2, D / 2), fm));
            root.add(new THREE.Mesh(new THREE.BoxGeometry(w + 2 * J + 4, J + 1, D + 1).translate(0, h + J / 2 + 0.5, (D + 1) / 2), fm)); // (its head a little wider: the cornice)
            root.add(new THREE.Mesh(new THREE.BoxGeometry(w + 2, 1.2, 6).translate(0, 0.6, 1), fm)); // (the threshold)
          }
          // the gold frame — one flat ring round the doorway (one draw call)
          const glow = new THREE.MeshBasicMaterial({ color: 0xffc83a, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide });
          const t = 2.4, ring = new THREE.Shape([new THREE.Vector2(-w / 2 - t, 0), new THREE.Vector2(w / 2 + t, 0), new THREE.Vector2(w / 2 + t, h + t), new THREE.Vector2(-w / 2 - t, h + t)]);
          ring.holes.push(new THREE.Path([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(-w / 2, h), new THREE.Vector2(w / 2, h), new THREE.Vector2(w / 2, 0)]));
          const frame = new THREE.Mesh(new THREE.ShapeGeometry(ring).translate(0, 0, fz), glow);
          const halo = new THREE.Mesh(new THREE.PlaneGeometry(w + 16, h + 12).translate(0, (h + 12) / 2 - 2, fz - 0.6), new THREE.MeshBasicMaterial({ color: 0xffb020, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending }));
          // (D203: a door turned away from the camera — on a room's south wall, on a side wall — is hardly seen from above:
          // its threshold glows on the floor in front of it too)
          const away = ((def.rot | 0) & 3) === 2; // (on a south wall: the wall hides the floor right in front — the glow a step out, where it is seen)
          const sill = new THREE.Mesh(new THREE.PlaneGeometry(w + 10, away ? 30 : 12).rotateX(-Math.PI / 2).translate(0, 0.7, away ? 52 : 8), new THREE.MeshBasicMaterial({ map: this._sillTex || (this._sillTex = iconTexture((g, w, h) => { // (D205, user: a bright slab on the floor — a soft glow fading to its edges)
            const gr = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
            g.fillStyle = gr; g.fillRect(0, 0, w, h);
          }, 64, 32)), color: 0xffb020, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending }));
          root.add(gap, hinge, frame, halo, sill);
          root.rotation.y = -(def.rot | 0) * (Math.PI / 2);
          g.add(root);
          gap.visible = false;
          return { def, root, lid, spin, dot, door: { hinge, hinge2, glow, halo, gap, sill, w: lw } };
        }
      } else if (def.kind === 'medkit') {
        root.add(new THREE.Mesh(new THREE.BoxGeometry(16, 8, 11).translate(0, 4, 0), white));
        root.add(new THREE.Mesh(new THREE.BoxGeometry(9, 0.6, 2.6).translate(0, 8.2, 0), red));
        root.add(new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.6, 9).translate(0, 8.2, 0), red));
      } else if (def.kind === 'keycard') {
        spin = new THREE.Group();
        spin.add(new THREE.Mesh(new THREE.BoxGeometry(11, 0.8, 7), card), new THREE.Mesh(new THREE.BoxGeometry(3, 1, 3).translate(-3, 0, -1), dark));
        spin.position.y = 28;
        root.add(spin);
      } else if (def.kind === 'intel') {
        // D85 stealth: a confidential folder (amber), spinning like the key card
        spin = new THREE.Group();
        spin.add(new THREE.Mesh(new THREE.BoxGeometry(12, 1.2, 9), drive), new THREE.Mesh(new THREE.BoxGeometry(8, 1.4, 1.2).translate(0, 0, -2), white));
        spin.position.y = 28;
        root.add(spin);
      } else if (def.kind === 'drive') {
        spin = new THREE.Group();
        spin.add(new THREE.Mesh(new THREE.BoxGeometry(10, 2.4, 3.6), drive), new THREE.Mesh(new THREE.BoxGeometry(3, 1.6, 2.6).translate(6, 0, 0), trim));
        spin.position.y = 30;
        root.add(spin);
      }
      root.traverse((o) => { if (o.isMesh) o.castShadow = !o.material.transparent; }); // (D226, the audit S3: not a search spot's halo nor a charge's glow — a round shadow bobbed under them)
      g.add(root);
      return { def, root, lid, spin, dot, charge };
    });
    this.pickupGroup = g;
    this.scene.add(g);
  }

  /** D165: the prints in the snow — along his way (each turned to where he went), lighter as they fill in. */
  _syncPrints(run, time) {
    const list = run.mode && run.mode.snowPrints, im = this.prints;
    if (!list || !list.length) { im.count = 0; return; }
    const life = TASKS.snow.life, c = this._printCol || (this._printCol = new THREE.Color()), q = this._printQ || (this._printQ = new THREE.Quaternion());
    const UP = this._up || (this._up = new THREE.Vector3(0, 1, 0));
    let n = 0;
    for (const pr of list) {
      if (n >= im.instanceMatrix.count) break;
      const k = Math.min(1, Math.max(0, (time - pr.t) / life));
      q.setFromAxisAngle(UP, Math.atan2(-Math.cos(pr.a), -Math.sin(pr.a)));
      Q.multiplyQuaternions(q, FLAT_X);
      P.set(pr.x, this._elevAt(run, pr.x, pr.y) + 0.42, pr.y); S.set(7.5, 14, 1);
      M.compose(P, Q, S);
      im.setMatrixAt(n, M);
      c.setRGB(0.42 + 0.48 * k, 0.47 + 0.45 * k, 0.58 + 0.38 * k);
      im.setColorAt(n, c);
      n++;
    }
    im.count = n;
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
  }

  /** D205 (user: "while planting it the hero crouches, searching"): is he holding E at a bug's / a charge's spot now? */
  _planting(run) {
    const T = run.mode && (run.mode.tasks || run.mode), s = T && T.searching;
    return !!(s && s.pk && s.pk.def && s.pk.def.kind === 'plant');
  }

  /** D203: a pickup in the picture shown now (a stairs door: its own area's side of the wall). */
  _pickupShown(def) {
    if (!this._scenes) return true;
    if (def.kind === 'door') { const s = this.map.stairs && this.map.stairs.find((q) => q.id === def.stairs); if (s) return (s.area || '') === this._sceneNow; }
    return this._shown(def.x, def.y);
  }

  _syncPickups(run, time) {
    for (let i = 0; i < this.pickupViews.length; i++) {
      const v = this.pickupViews[i], st = run.pickups[i], was = v.root.visible, lid0 = v.lid ? v.lid.rotation.x : 0, door0 = v.door ? v.door.hinge.rotation.y + v.door.hinge.position.x : 0;
      v.root.visible = !st.taken && this._pickupShown(v.def); // (D203: his scene's — a door: its own side's)
      if (v.dot) { // D141: shown near the hero only, pulsing
        const p = run.player, d = Math.hypot(p.x - v.def.x, p.y - v.def.y);
        v.root.visible = !st.taken && !run.over && d <= TASKS.search.dotRange && this._pickupShown(v.def);
        if (v.root.visible) { const k = 1 + 0.18 * Math.sin(time * 4 + i) + (d < 70 ? 0.25 : 0); v.dot.scale.setScalar(k); v.dot.position.y = (v.def.h || 48) + Math.sin(time * 2.4 + i) * 1.5; }
      }
      if (v.charge) { // D165: planted — the charge stays, its light flashing
        v.charge.visible = (v.def.armed ? !st.planted : !!st.planted) && !v.def.bug; // (D205, user: no blinking bug once it is in — hidden, as a bug is; D210: a charge to be defused — there until it is)
        v.dot.visible = !st.planted && !(v.def.armed && st.taken); // (an armed one waiting for its task: the charge alone, no dot)
        if (v.def.armed) { // D210: set by the enemy — seen from the level's start, blinking, until it is defused
          v.root.visible = !st.planted && this._pickupShown(v.def);
          if (v.root.visible) { const on = ((time + i * 0.37) % TASKS.plant.blink) < 0.16; for (const q of v.charge.userData.blink) q.visible = on; }
        } else if (st.planted) {
          // D216: a `blast` charge — faster as its fuse burns down; gone once it has gone off
          v.root.visible = !st.blown;
          v.charge.visible = !st.blown && !v.def.bug;
          const left = Number.isFinite(st.fuseAt) ? Math.max(0, st.fuseAt - time) : -1;
          const per = left >= 0 ? Math.max(0.16, TASKS.plant.blink * (left / (v.def.fuse ?? TASKS.plant.fuse))) : TASKS.plant.blink;
          const on = ((time - (st.plantedAt || 0)) % per) < Math.min(0.16, per * 0.5);
          for (const b of v.charge.userData.blink) b.visible = on;
        }
      }
      if (v.lid) {
        const k = st.openedAt >= 0 ? Math.min(1, (time - st.openedAt) / 0.35) : 0;
        v.lid.rotation.x = -k * 1.9;
      }
      if (v.spin) { v.spin.rotation.y = time * 2.2; v.spin.position.y = (v.def.kind === 'drive' ? 30 : 28) + Math.sin(time * 3) * 2; }
      if (v.door) { // D150: swings open (0.35 s), stays, closes behind (D152, user: faster — 1.5 s open, shut in 0.18 s); the gold — brighter on the way the marker leads
        const t0 = run.doorOpen ? run.doorOpen.get(v.def.stairs) : undefined, age = t0 === undefined ? Infinity : time - t0;
        const W = DOOR_SWING; // (D206: shared with its sounds — platform/DoorAudio.js)
        let k = age < 0 ? 0 : age < W.open ? age / W.open : age < W.hold ? 1 : age < W.hold + W.shut ? 1 - (age - W.hold) / W.shut : 0;
        k = k * k * (3 - 2 * k);
        if (v.def.lift) v.door.hinge.position.x = -v.door.w / 2 - k * v.door.w * 0.92; // (D197: a lift's doors slide aside)
        else { v.door.hinge.rotation.y = -k * 1.65; if (v.door.hinge2) v.door.hinge2.rotation.y = k * 1.65; } // (D203: a double door — both leaves)
        v.door.gap.visible = k > 0.01; // (the dark doorway only while it stands open)
        const shut = run.doorOpenable && !run.doorOpenable(v.def.stairs); // (D205: not to be gone through yet — no gold on it)
        const lead = !shut && this._leadDoor === v.def.stairs, pulse = shut ? 0 : 0.5 + 0.5 * Math.sin(time * 4.2);
        v.door.glow.visible = v.door.halo.visible = v.door.sill.visible = !shut;
        v.door.glow.opacity = (lead ? 0.65 : 0.38) + (lead ? 0.35 : 0.18) * pulse;
        v.door.halo.material.opacity = (lead ? 0.16 : 0.07) + (lead ? 0.14 : 0.05) * pulse;
        v.door.sill.material.opacity = lead ? 0.3 + 0.25 * pulse : 0; // (D203; D205: only on the way the marker leads — no pale slab by every door)
      }
      // D229 (_shadowPass): a pickup's shadow moves — shown / taken, its lid opening, a stairs door swinging, a turning
      // item in view
      if (v.root.visible !== was || (v.lid && v.lid.rotation.x !== lid0) || (v.door && v.door.hinge.rotation.y + v.door.hinge.position.x !== door0) || (v.spin && v.root.visible && this._onScreen(v.def.x, v.def.y))) this._shMoved = true;
    }
    const it = run.interactTarget;
    const ring = !!it && it.def.kind !== 'door' && it.def.kind !== 'photo'; // (D150: a stairs door has its gold frame instead; D165: the photo is the hero's own spot)
    this.reachRing.visible = ring;
    if (ring) { this._flat(this.reachRing, it.def.x, it.def.y, (it.def.hidden ? 44 : 30) + Math.sin(time * 6) * 2, 1.2, 0.85); } // D88: round the chest prop
    // D90: the lesson's objects lit up (training ground) — instead of the area marker
    const hl = run.mode && run.mode.highlights && !run.over ? run.mode.highlights() : null;
    // D92: the level's pointed supplies (the office's SMG crate) — lit too, the objective marker stays
    const ptr = !run.over && run.pointers ? run.pointers() : null;
    this._syncHighlights(hl && hl.length ? (ptr && ptr.length ? hl.concat(ptr) : hl) : ptr, time);
    // objective marker over the current target (yellow chevron + ring)
    const t = hl && hl.length ? null : run.objectiveTarget(OBJ_PT);
    // D150 (user): towards a stairs door — no ring on the floor, the door lights up gold; the chevron over it stays
    const st = t && t.door && this.map && this.map.stairs ? this.map.stairs.find((q) => q.id === t.door) : null;
    this._leadDoor = st ? st.id : null;
    this.objMarker.visible = !!t && !run.over;
    this.objRing.visible = !!t && !run.over && !st;
    if (t) {
      this.objMarker.position.set(t.x, (st ? st.door.elev + 74 : (t.elev || 0) + 70) + Math.sin(time * 3.2) * 4, t.y); // (D168: over the crane sniper himself)
      this.objMarker.quaternion.copy(FACE_CAM);
      // D126 (user: the office's last ring flickered in the stairs): at 2.6 — over flat floor props (the stairs' steps
      // rise 1 → 2 units; at 1.0 it fought the first step and hid under the others)
      if (!st) this._flat(this.objRing, t.x, t.y, 26 + (time * 18) % 14, 2.6 + (t.elev || 0), 0.65 - ((time * 18) % 14) / 30); // (D150: not under a door)
    }
  }

  /**
   * D128 (user: the range targets — not a HIT banner, they really fall, then stand up again as on a shooting range: a
   * hinge lets a target fall back, a motor raises it): each hit target (the lesson's hit times) tips back about its foot
   * like a falling plate (gravity: faster as it goes), knocks on the stop with a little rebound, lies a moment, then the
   * motor stands it up smoothly. Game time (a pause holds it).
   */
  _syncTargets(run, time) {
    const tg = this.office && this.office.targets;
    if (!tg || !tg.length) return;
    const hits = run.mode && run.mode.targetHits;
    const reset = run.mode && Number.isFinite(run.mode.targetsResetAt) ? run.mode.targetsResetAt : -Infinity;
    const FALL = 0.24, KNOCK = 0.2, DOWN = 1.3, RISE = 0.75, ANGLE = 1.45; // s, s, s, s, rad (≈ 83°: lying back)
    for (const t of tg) {
      const at = hits ? hits.get(t.hitKey || (t.hitKey = `${t.prop.x},${t.prop.y}`)) : undefined; // (D229: the key made once)
      const age = at === undefined ? Infinity : time - at;
      // D130: a new lesson (the next gun) stands a fallen target up at once — right after its fall, if still falling
      let down = DOWN;
      if (at !== undefined && reset >= at) down = Math.min(DOWN, Math.max(0, reset - at - FALL - KNOCK));
      let k = 0;
      if (age >= 0 && age < FALL) k = (age / FALL) ** 2;
      else if (age >= FALL && age < FALL + KNOCK) k = 1 - 0.07 * Math.sin((Math.PI * (age - FALL)) / KNOCK);
      else if (age >= FALL + KNOCK && age < FALL + KNOCK + down) k = 1;
      else if (age >= FALL + KNOCK + down && age < FALL + KNOCK + down + RISE) { const u = (age - FALL - KNOCK - down) / RISE; k = 1 - u * u * (3 - 2 * u); }
      const a = -k * ANGLE; // (back: away from the shooters south of the line — its top towards −z)
      if (t.pivot.rotation.x !== a) { t.pivot.rotation.x = a; this._shMoved = true; } // (D229: its shadow moves — _shadowPass)
    }
  }

  /**
   * D151: the props shown by the run's facts (a prop's `when` — once the fact is true; `unless` — until it is): the
   * bath's panel comes off when the stash is taken, the police cars stand at the door once the shooting is over.
   */
  _syncFlagged(run) {
    const list = this.office && this.office.flagged;
    if (!list || !list.length || !run.has) return;
    const hx = run.player.x, hy = run.player.y;
    for (const f of list) {
      const p = f.prop, r = p.hideInside; // (D160: a container's roof — gone while the hero is in it)
      const on = (!p.when || run.has[p.when] === true) && (!p.unless || run.has[p.unless] !== true) && !(r && hx > r[0] && hx < r[2] && hy > r[1] && hy < r[3]);
      if (f.mesh.visible !== on) { f.mesh.visible = on; this._shMoved = true; } // (D229: its shadow comes / goes)
    }
  }

  /** D92: where a dead enemy falls — the first turn whose floor ahead is free (walls, doors, furniture), else a fade. */
  _planDeath(v, e, run) {
    v.deathOff = 0; v.deathFade = false;
    v.deathFace = e.faceAngle;
    const w = run.world;
    if (!w) return;
    for (const off of DEATH_TURNS) {
      const a = e.faceAngle + off + DEATH_DRIFT;
      if (w.segmentHit(e.x, e.y, e.x + Math.cos(a) * DEATH_FALL, e.y + Math.sin(a) * DEATH_FALL, DEATH_WIDE, null, BLOCK_MOVE) === Infinity) { v.deathOff = off; return; }
    }
    v.deathFade = run.modeId !== 'stealth' && !e.noFade; // (stealth: the body must stay for the guards — no fade; D148: Moro)
  }

  /** D92: a view's opacity (its own copy of the shared material, the same shader program); 0 hides it. */
  _fadeView(v, k) {
    if (k >= 0.999 && !v.fadeMat) return;
    if (!v.fadeMat) {
      const src = v.mesh.material, m = src.clone();
      m.onBeforeCompile = src.onBeforeCompile; // (the rim light: the same program as the shared material)
      m.transparent = true;
      v.mesh.material = m;
      v.fadeMat = m;
    }
    v.fadeMat.opacity = Math.max(0, Math.min(1, k));
    for (const g of Object.values(v.guns)) if (k < 0.6) g.visible = false;
    if (k < 0.6) v.mesh.castShadow = false; // D226 (the audit S4: a body fading away kept its whole shadow — as its gun)
    v.group.visible = v.group.visible && k > 0.01;
  }

  /** D90: frames / rings / chevrons over the highlighted objects (pulsing). */
  _syncHighlights(hl, time) {
    let bars = 0, rings = 0, arrows = 0, groundArrow = false, dots = 0;
    const pulse = 0.55 + 0.45 * Math.sin(time * 5), T = 2.2;
    if (hl) {
      for (const h of hl) {
        if (arrows >= MAX_HL) break;
        if (h.dot) { // D228 (user: the alarm's switch — a blue dot over it, as the search spots' white one; no square frame)
          const d = this._blueDot(dots++);
          if (d) { d.visible = true; d.position.set(h.x, (h.h || 52) + Math.sin(time * 3.2) * 1.5, h.y); }
          continue;
        }
        if (h.arrow) { // D92: the ground arrow (no chevron)
          const [x0, y0, x1, y1] = h.arrow, len = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0);
          const g = this.hlGroundArrow, k = 0.5 + 0.5 * Math.sin(time * 4);
          g.visible = true;
          g.position.set((x0 + x1) / 2, 4, (y0 + y1) / 2);
          g.rotation.set(0, -a, 0);
          g.scale.set(len, 1, 9);
          g.material.opacity = 0.6 + 0.35 * k;
          groundArrow = true;
          continue;
        }
        let top = 34;
        if (h.r) {
          const ex = h.e ? this._lx(h.e) : h.x, ey = h.e ? this._ly(h.e) : h.y;
          const r = h.r + pulse * 3;
          P.set(ex, 1.7, ey); S.set(r, 1, r); M.compose(P, Q.setFromAxisAngle(UP, time * 0.7), S); this.hlRings.setMatrixAt(rings++, M); // D117: its ticks turn slowly
          top = h.e && h.e.alive ? 80 : 30;
          P.set(ex, top + Math.sin(time * 3.2) * 3, ey);
        } else {
          const g = 4 + pulse * 2, w = h.w + g * 2, d = h.d + g * 2;
          for (const [cx, cz, sx, sz] of [[0, -d / 2, w + T, T], [0, d / 2, w + T, T], [-w / 2, 0, T, d], [w / 2, 0, T, d]]) {
            P.set(h.x + cx, 1.7, h.y + cz); S.set(sx, 1, sz); M.compose(P, Q.identity(), S); this.hlBars.setMatrixAt(bars++, M);
          }
          P.set(h.x, top + 20 + Math.sin(time * 3.2) * 3, h.y);
        }
        S.set(1, 1, 1); M.compose(P, FACE_CAM, S); this.hlArrows.setMatrixAt(arrows++, M);
      }
    }
    this.hlBars.count = bars; this.hlRings.count = rings; this.hlArrows.count = arrows;
    if (!groundArrow) this.hlGroundArrow.visible = false;
    for (let i = dots; i < (this._blueDots ? this._blueDots.length : 0); i++) this._blueDots[i].visible = false;
    for (const im of [this.hlBars, this.hlRings, this.hlArrows]) im.instanceMatrix.needsUpdate = true;
    this.hlBars.material.opacity = 0.55 + 0.4 * pulse;
  }

  /** D228: the i-th blue dot (a sphere and its halo — the search spot's, blue; made when first wanted, at most 4). */
  _blueDot(i) {
    const list = this._blueDots || (this._blueDots = []);
    if (i >= 4) return null;
    if (!list[i]) {
      const g = new THREE.Group();
      this._blueMat = this._blueMat || new THREE.MeshBasicMaterial({ color: 0x3fa4ff });
      this._blueHalo = this._blueHalo || new THREE.MeshBasicMaterial({ color: 0x5cb4ff, transparent: true, opacity: 0.28, depthWrite: false });
      g.add(new THREE.Mesh(this._dotGeo || (this._dotGeo = new THREE.SphereGeometry(3.2, 12, 8)), this._blueMat));
      g.add(new THREE.Mesh(this._haloGeo || (this._haloGeo = new THREE.SphereGeometry(6, 12, 8)), this._blueHalo));
      g.visible = false;
      this.scene.add(g);
      list[i] = g;
    }
    return list[i];
  }

  // ---------------- level lifecycle ----------------
  /** Builds the level and returns the shader warm-up promise (no frames until it is ready). */
  loadMap(level, spawnX, spawnY) {
    this.unloadMap();
    this.leadX = 0; this.leadY = 0; // D107
    this.map = level;
    // D93: the load's progress — the scene built (now), the shaders warmed, the textures arrived, the first frames drawn
    const ls = this.loadState = { t0: performance.now(), warmed: false, tex0: TEX.done, texWant: 0, frames: 0 };
    this.bodyYaw = undefined;
    this.gAimAt = undefined;
    this.shakeUntil = 0;
    this.lastSyncTime = 0;
    this.heroDeadAge = 0;
    const pr = QUALITY_PRESETS[this.quality];
    // D88: a level may bring its own light (the training ground is outdoors by day); else the night office
    const Lt = { ...LIGHTING, ...(level.lighting || {}) };
    this._applyLight(Lt);
    // D176: a level of floors may light each its own way (the bazaar at sunset, the dark cistern under it): its
    // `areaLighting` over the level's light — set when the hero's floor changes (the stairs' fade hides the switch)
    this.baseLight = Lt; this.areaLight = level.areaLighting || null; this._litArea = undefined;
    this._litNow = Lt; this._lightFade = null; // D224: the light shown now; the fade to an area's (level.areaLightFade s)
    this._recvAt = null; this._recvH = null; // D226: the floors in sight measured again (_shadowFloors)
    this.shadowDirty = true; this._shSig = null; this._shPend = false; // D229: a new level — its shadow map drawn at once
    // (D228: a level's `scenery` — things drawn only, round the walk: no body, no light in the stealth map)
    this.office = buildOfficeScene(level.scenery ? { ...level, props: level.props.concat(level.scenery) } : level, { aniso: pr.aniso, shadows: true });
    this._sceneNow = undefined; this._sceneOut = true; // D203: a level of scenes — the hero's area shown (_showScene)
    this.zoneById = new Map(level.zones.map((z) => [z.id, z])); // D148: raised platforms, the camera's zoom by zone
    this.zoom = 1; this.rig.setZoom(1); this._heroAt = null;
    this.scene.add(this.office.group);
    this._applyWallShadows(); // D227
    this._buildPickups(level);
    if (level.chase) this.chaseVis = new ChaseVehicles(this.scene, level.chase); // D177: the chase's cars and bikes
    if (level.chase && level.props.some((p) => p.knock)) this.chasePosts = new ChasePosts(this.scene, level); // D205: its knockable posts
    if ((level.chase && level.chase.path) || (level.road && level.road.path)) this.chaseRoad = new ChaseRoad(this.scene, level, this.quality === 'low' ? 2 : 8); // D186: its road along its curves (D197: the Alps' mountain road)
    // D85: the stealth run's view cones / suspicion bars / noise rings
    if (level.modeId === 'stealth' || level.modeId === 'tutorial') this.stealthOverlay = new StealthOverlay(this.scene, FACE_CAM, this.quality === 'low' ? 12 : 24); // D88: the tutorial's stealth yard
    else if (level.modeId === 'mission') this.stealthOverlay = new StealthOverlay(this.scene, FACE_CAM, this.quality === 'low' ? 12 : 20, true); // D161: a story level's sectors, meters, radio calls
    if (this.rain) this.rain.setLevel(level, QUALITY_PRESETS[this.quality]); // D151
    this._resize(true);
    this.rig.snap(spawnX, spawnY, level.width, level.height, !!level.chase); // (D199: the chase's car kept off the void past its road's start)
    this._placeCamera();
    this.pausedDrawn = false;
    ls.texWant = TEX.started - ls.tex0; // (the scene's textures were asked for while it was built)
    return this.assetsReady.then(() => this._loadLevelModels(level)).then(() => {
      if (this.map !== level) return null;
      this.hero = this._newView('hero', 0xffffff, 'pistol');
      return this._warmAll();
    }).then(() => { ls.warmed = true; });
  }

  /** Every material the level may show is compiled now (an enemy view per type, the guns), not on first sight. */
  _warmAll() {
    const warm = [];
    for (const type of this._levelTypes(this.map)) { const v = this._enemyView({ id: -1 - warm.length, typeId: type, type: HUMAN_TYPES[type] || ENEMY_LOOK.thug }); if (v) warm.push(v); }
    for (const v of warm) for (const g of Object.values(v.guns)) g.visible = true;
    return this._warm().then(() => { for (const v of warm) v.dispose(); }); // (D229: the shadows' programs too — before the warm-up views go)
  }

  /** D148: the ground height at a point (a raised platform / a stair of the level), else 0. */
  _elevAt(run, x, y) {
    if (!this.zoneById || !this.map || !this.map.zones.some((z) => z.elev || z.steps)) return 0;
    const id = run.levelWorld.zoneAt(x, y);
    return id ? zoneElev(this.zoneById.get(id), x, y) : 0;
  }

  unloadMap() {
    this.loadState = null; // D93
    if (this.fx) this.fx.hide();
    if (this.rain) this.rain.dispose(); // D151
    if (this.stealthOverlay) { this.stealthOverlay.dispose(); this.stealthOverlay = null; }
    if (this.chaseVis) { this.chaseVis.dispose(); this.chaseVis = null; } // D177
    if (this.chasePosts) { this.chasePosts.dispose(); this.chasePosts = null; } // D205
    if (this.chaseRoad) { this.chaseRoad.dispose(); this.chaseRoad = null; } // D186
    if (this.office) { this.scene.remove(this.office.group); this.office.dispose(); this.office = null; }
    if (this.pickupGroup) {
      this.scene.remove(this.pickupGroup);
      this.pickupGroup.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
      this.pickupGroup = null;
    }
    for (const v of this.views.values()) v.dispose();
    this.views.clear();
    for (const v of this.actorViews) if (v) v.dispose(); // D151
    this.actorViews = [];
    if (this.hero) { this.hero.dispose(); this.hero = null; }
    this.heroWear = 'hero'; // (D197)
    this.map = null;
  }

  /**
   * D151: the level's people who take no part in the fight (level.actors — the ship's crew at their gangway): drawn
   * only, never simulated — standing (or `busy` at their work), unarmed, the gun's arms with no gun.
   */
  _syncActors(run, dt) {
    const list = this.map && this.map.actors;
    if (!list || !list.length) return;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      let v = this.actorViews[i];
      if (!v) {
        if (!this.templates || !this.templates[a.model]) continue;
        // (D161: no gun — their own arms; D212, the QA: the strike team behind its barricade rummaged in the air unarmed —
        // an actor's `gun` (a weapon id): in his hands, held ready — `aim`, down on one knee — `crouch`)
        v = this.actorViews[i] = this._newView(a.model, 0xffffff, a.gun ? gunModelOf(a.gun) : null, 1, 1000 + i);
        if (!v) continue;
      }
      v.group.visible = this._onScreen(a.x, a.y) && this._shown(a.x, a.y);
      if (!v.group.visible) continue;
      ACTOR_ST.busy = !!a.busy; ACTOR_ST.unarmed = !a.gun; ACTOR_ST.aim = !!a.aim; ACTOR_ST.crouch = !!a.crouch;
      ACTOR_ST.act = a.gun ? null : a.act || null; // D222: what he does (the civil set: talking, seated, at his work…)
      v.update(dt, ACTOR_ST);
      const gy = a.elev || this._elevAt(run, a.x, a.y);
      v.group.position.set(a.x, gy, a.y);
      v.group.rotation.y = -(a.angle - v.aimYaw);
      v.settleLegs();
      this._mark(a.x, gy, a.y, 1, v.mesh.castShadow); // D226 (the audit C7: the actors stood on nothing on Low / Medium)
    }
  }

  /** D85: a noise of the run (event 'noise') → an expanding ring on the floor (stealth runs only). */
  noise(x, y, r) { if (this.stealthOverlay && this.map && (this.map.modeId === 'stealth' || this.map.water)) this.stealthOverlay.addNoise(x, y, r, this.lastSyncTime); } // D90: not on the training ground (D176: the cistern's splashes)

  busy() { return this.guard.busy() || !!this._warming; } // (D229: the shadows' programs still building too)

  /**
   * D93: the level's load — progress 0…1 and whether it is ready to play (shaders warmed, no texture downloading,
   * two frames already on screen: the first frame uploads the textures and compiles what the warm-up missed).
   */
  loadProgress() {
    const ls = this.loadState;
    if (!ls) return { p: 1, ready: true };
    const pending = TEX.started - TEX.done, want = Math.max(1, ls.texWant), got = Math.max(0, want - pending);
    const t = (performance.now() - ls.t0) / 1000;
    const warm = ls.warmed ? 1 : Math.min(0.9, t / 2.5);            // (no real progress inside the warm-up: eased on time)
    const p = 0.1 + 0.45 * warm + 0.3 * Math.min(1, got / want) + 0.15 * Math.min(1, ls.frames / 2);
    return { p: Math.min(1, p), ready: ls.warmed && pending === 0 && ls.frames >= 2 };
  }

  // ---------------- quality (applied live, H5 3D guide §3) ----------------
  applyQuality(quality) {
    this.quality = quality;
    const pr = QUALITY_PRESETS[quality];
    // D229 (H5 §3 / §5.4): the PC — the preset's resolution now (the buffer made once, by _resize); a phone keeps the
    // launch's resolution (the new one from the next launch)
    if (!TOUCH) { this.pixelRatio = pr.maxPR; this.sizeDirty = true; }
    this.fpsAcc = 0;
    this.fpsFrames = 0;
    const sh = this.sun.shadow;
    if (sh.map) { sh.map.dispose(); sh.map = null; }
    this.renderer.shadowMap.enabled = pr.shadows;
    this.renderer.shadowMap.autoUpdate = !!pr.liveShadows; // D229: Medium — on demand (_shadowPass)
    this.shadowDirty = true;
    this.sun.castShadow = pr.shadows;
    sh.mapSize.set(pr.shadowSize, pr.shadowSize);
    // (D226: who gets a blob and who a contact spot — each frame by his real shadow: _mark)
    if (this.hero) this._castShadow(this.hero);
    for (const v of this.views.values()) this._castShadow(v);
    for (const v of this.actorViews) if (v) this._castShadow(v); // D226 (the audit S5: the actors kept the old preset's shadow)
    this._applyWallShadows(); // D227
    setOfficeAnisotropy(pr.aniso);
    for (const mat of Object.values(this.mats)) mat.needsUpdate = true;
    const om = officeMaterials();
    for (const mat of Object.values(om)) mat.needsUpdate = true;
    // D226 (the lighting audit C1: the AO under things and along the walls darkened one spot with the real shadow twice
    // over on Medium / High, as dark on Low with no shadows at all): its strength by the preset
    om.aoBox.opacity = pr.ao[0]; om.aoEdge.opacity = pr.ao[1];
    this.pausedDrawn = false;
    return this._warm();
  }

  /** D229: the shaders built off the frame — the main pass's (render-guard, a few objects at a time), then the shadows'. */
  _warm() { return this._afterWarm(this.guard.warmUp()); }

  /** D229: a restored context — the guard rebuilds the main programs (after 1.5 s), then the shadows' here. */
  _afterRestore() { this._afterWarm(this.guard.ready()); }

  _afterWarm(main) {
    const job = main.then(() => this._warmVariants()).then(() => this._warmDepth());
    const w = this._warming = job.catch(() => {}).then(() => { if (this._warming === w) this._warming = null; });
    return w;
  }

  /**
   * D229: the guard warms one object per material — a material shared by two kinds of object (the office's glass: the
   * merged panes and the doors' instanced leaves) needs a program per kind; the other kinds built here, 3 at a time.
   */
  async _warmVariants() {
    const R = this.renderer, first = new Map(), done = new Set(), extra = [];
    if (this.guard.lost()) return;
    this.scene.traverse((o) => {
      if (!o.material) return;
      const kind = o.isSkinnedMesh ? 's' : o.isInstancedMesh ? (o.instanceColor ? 'ic' : 'i') : o.isPoints ? 'p' : o.isLine ? 'l' : 'm';
      for (const m of [].concat(o.material)) {
        if (!first.has(m)) { first.set(m, kind); continue; }
        const key = `${m.uuid}|${kind}`;
        if (first.get(m) !== kind && !done.has(key)) { done.add(key); extra.push(o); }
      }
    });
    for (let i = 0; i < extra.length; i += 3) {
      if (this.guard.lost()) return;
      try { await Promise.all(extra.slice(i, i + 3).map((o) => R.compileAsync(o, this.camera, this.scene))); } catch (e) { /* built on its first frame, as before */ }
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  /**
   * D229 (the lighting audit SC7): the shadow pass's depth programs (plain / skinned / instanced; each side; cut-out
   * pictures) built off the frame as well — compileAsync builds the main pass's only, the depth ones were compiled
   * inside the first frame with shadows (a Low → Medium switch mid-game: a hitch on a weak phone). One stand-in per
   * program variant: the caster's geometry (its skeleton) with the depth material three would give it, compiled as the
   * shadow map draws (into a render target: no tone mapping, linear output — the same program), 3 at a time.
   */
  async _warmDepth() {
    const R = this.renderer;
    if (!R.shadowMap.enabled || !this.sun.castShadow || this.guard.lost()) return;
    const t0 = performance.now(), keys = new Set(), stand = [];
    this.scene.traverse((o) => {
      if (!o.castShadow || !o.isMesh || !o.material || !o.geometry) return;
      for (const m of [].concat(o.material)) {
        // (three's getDepthMaterial: the depth material takes the caster's side, map, alpha map and alpha test — each a
        // program of its own; a cut-out picture gets its own material instance, the rest share one)
        const side = m.shadowSide ?? SHADOW_SIDE[m.side];
        const kind = o.isSkinnedMesh ? 's' : o.isInstancedMesh ? (o.instanceColor ? 'ic' : 'i') : 'm';
        const key = `${kind}|${side}|${m.map ? m.map.channel : '-'}|${m.alphaMap ? m.alphaMap.channel : '-'}|${m.alphaTest > 0}|${Object.keys(o.geometry.morphAttributes).join()}`;
        if (keys.has(key)) continue;
        keys.add(key);
        const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
        dm.side = side; dm.map = m.map; dm.alphaMap = m.alphaMap; dm.alphaTest = m.alphaTest;
        let s;
        if (o.isSkinnedMesh) { s = new THREE.SkinnedMesh(o.geometry, dm); s.bind(o.skeleton, o.bindMatrix); } else if (o.isInstancedMesh) { s = new THREE.InstancedMesh(o.geometry, dm, 1); s.instanceColor = o.instanceColor; } else s = new THREE.Mesh(o.geometry, dm);
        stand.push(s);
      }
    });
    const rt = new THREE.WebGLRenderTarget(1, 1), prev = R.getRenderTarget();
    try {
      for (let i = 0; i < stand.length && performance.now() - t0 < 3000; i += 3) {
        if (this.guard.lost()) break;
        R.setRenderTarget(rt);
        let job;
        try { job = Promise.all(stand.slice(i, i + 3).map((s) => R.compileAsync(s, this.camera, this.scene))); } finally { R.setRenderTarget(prev); }
        try { await job; } catch (e) { /* a failed one is built on its first frame, as before */ }
        await new Promise((r) => setTimeout(r, 0));
      }
    } finally {
      rt.dispose();
      // (a program no material uses is destroyed: the stand-ins are kept till the next warm-up — by then the shadow
      // pass's own materials hold the programs they drew with; the unused ones go with the old stand-ins)
      const old = this._depthStand;
      this._depthStand = stand;
      if (old) for (const s of old) s.material.dispose();
    }
  }

  // ---------------- sizing & camera ----------------
  _resize(force) {
    if (!this.sizeDirty && !force && this.sizeObserved) return;
    // D132 (user: a brown screen after CONTINUE): a level loaded while its screen is still hidden read a 0×0 canvas, kept
    // 1×1 — and the observer never fired (the size was the same before and after the task). Hidden: stay dirty, keep the
    // last size, measure again on the next frame
    const hidden = !(this.canvas.clientWidth > 0 && this.canvas.clientHeight > 0);
    if (hidden) { this.sizeDirty = true; this.pausedDrawn = false; if (this.cssW > 1) return; }
    const w = Math.max(1, this.canvas.clientWidth), h = Math.max(1, this.canvas.clientHeight);
    if (!this.sizeDirty && !force && w === this.cssW && h === this.cssH) return;
    // D229 (H5 3d-threejs §5.4): a new size waits for 150 ms of quiet — a turn, the browser's bars sliding, the full
    // screen come as bursts of events, and every new drawing buffer is a weak GPU's moment to crash (meanwhile the last
    // picture is stretched)
    if (!force && this.cssW > 1 && (w !== this.cssW || h !== this.cssH)) {
      const now = performance.now();
      if (w !== this._sizeW || h !== this._sizeH) { this._sizeW = w; this._sizeH = h; this._sizeAt = now; }
      if (now - this._sizeAt < 150) { this.sizeDirty = true; return; }
    }
    this.cssW = w;
    this.cssH = h;
    const r = this.canvas.getBoundingClientRect();
    this.viewLeft = r.left;
    this.viewTop = r.top;
    this.sizeDirty = hidden;
    this.pausedDrawn = false; // (a new size: a paused frame is drawn again)
    // D229: the buffer made anew only when its size really changes (setPixelRatio + setSize made it twice, each time)
    const R = this.renderer, cur = R.getSize(SIZE_NOW);
    if (cur.x !== w || cur.y !== h || R.getPixelRatio() !== this.pixelRatio) R.setDrawingBufferSize(w, h, this.pixelRatio);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.rig.setAspect(w / h);
    this._fitShadow();
  }

  /**
   * D148: the sun's shadow camera covers the view — after a resize, a zoom, a new sun or new floors in sight. D226 (the
   * lighting audit SC2 / SC3 / SC4): only what is seen — the view's corners on the lowest and the highest floor in
   * sight (_shadowFloors) in the light's frame: asymmetric bounds (was a square round the view + 160: 1.3–4× the texels
   * spent), its sides in steps of 8 % (a smooth zoom kept the texel's size moving — the edges swam; now they jump
   * a whole step now and then), its middle on a whole texel; each axis its own texel (_placeCamera snaps by them);
   * the normal offset 1.3 texels.
   */
  _fitShadow() {
    const sh = this.sun.shadow, sc = sh.camera, cam = this.camera, [h0, h1] = this._recvH || [0, 110];
    const b = shadowBounds(this.sunX || SUN_X, this.sunY || SUN_Y, this.rig.view.h, cam.aspect, cam.fov, TILT, h0, h1, sh.mapSize.x || 1024);
    if (sc.left !== b.left || sc.right !== b.right || sc.bottom !== b.bottom || sc.top !== b.top) this.shadowDirty = true; // D229 (Medium: on demand)
    sc.left = b.left; sc.right = b.right; sc.bottom = b.bottom; sc.top = b.top;
    sc.updateProjectionMatrix();
    sh.normalBias = b.normalBias;
    this._texR = b.texR; this._texU = b.texU;
  }

  /**
   * D226: the lowest and the highest floor round the camera (its zones' heights, a stair's ends; the walls' tops and
   * the props on them over the highest; the scenes' roofs from outside) — in steps of 30 units; a change refits the
   * shadow camera. Checked as the camera goes (every 64 units).
   */
  _shadowFloors(x, z) {
    if (this._recvAt && Math.abs(x - this._recvAt[0]) < 64 && Math.abs(z - this._recvAt[1]) < 64) return;
    this._recvAt = [x, z];
    const L = this.map, v = this.rig.view;
    if (!L) return;
    const x0 = x - v.w / 2 - 200, x1 = x + v.w / 2 + 200, z0 = z - v.h / 2 - 320, z1 = z + v.h / 2 + 200;
    let lo = 0, hi = L.wallHeight || 80;
    for (const zn of L.zones) {
      const r = zn.rect;
      if (r[2] < x0 || r[0] > x1 || r[3] < z0 || r[1] > z1) continue;
      const s = zn.steps, a = s ? Math.min(s.from, s.to) : zn.elev || 0, b = s ? Math.max(s.from, s.to) : zn.elev || 0;
      if (a < lo) lo = a;
      if (b + 40 > hi) hi = b + 40;
    }
    if (L.scenes && L.scenes.shells) for (const s of L.scenes.shells) hi = Math.max(hi, (L.wallHeight || 80) + (s.rise || 0));
    const rec = [Math.floor(lo / 30) * 30, Math.ceil((hi + 30) / 30) * 30];
    if (!this._recvH || rec[0] !== this._recvH[0] || rec[1] !== this._recvH[1]) { this._recvH = rec; this._fitShadow(); }
  }

  _placeCamera(time = -1) {
    const d = distanceFor(this.rig.view.h);
    let x = this.rig.x, z = this.rig.y;
    if (time >= 0 && time < this.shakeUntil) {
      const k = Math.min(1, (this.shakeUntil - time) / this.shakeDur);
      x += Math.sin(time * 73) * this.shakeAmp * k;
      z += Math.cos(time * 61) * this.shakeAmp * k;
    }
    this.camera.position.set(x, d * Math.cos(TILT), z + d * Math.sin(TILT));
    this.camera.lookAt(x, 0, z);
    if (this.renderer.shadowMap.enabled) this._shadowFloors(x, z); // D226
    // D81: the shadow map moves in whole texels (shadow edges no longer crawl / flicker while the camera follows)
    // (D226: each axis by its own texel — the shadow camera is no longer square)
    const tr = this._texR || 1, tu = this._texU || 1;
    const SX = this.sunX || SUN_X, SY = this.sunY || SUN_Y, SD = this.sunDir || SUN_DIR;
    const r = x * SX.x + z * SX.z, u = x * SY.x + z * SY.z;
    const dr = Math.round(r / tr) * tr - r, du = Math.round(u / tu) * tu - u;
    const tx = x + SX.x * dr + SY.x * du, ty = SX.y * dr + SY.y * du, tz = z + SX.z * dr + SY.z * du;
    this.sun.target.position.set(tx, ty, tz);
    this.sun.position.set(tx + SD.x, ty + SD.y, tz + SD.z);
  }

  /** Client (CSS px) → point in world units on the plane at height h (0: the ground; D110: the gun's height for the aim). */
  screenToGround(clientX, clientY, out = {}, h = 0) {
    if (!(this.cssW > 0)) this._resize(true);
    NDC.set(((clientX - this.viewLeft) / Math.max(1, this.cssW)) * 2 - 1, -((clientY - this.viewTop) / Math.max(1, this.cssH)) * 2 + 1);
    V.set(NDC.x, NDC.y, 0.5).unproject(this.camera).sub(this.camera.position).normalize();
    const t = (h - this.camera.position.y) / (V.y || -1e-6);
    out.x = this.camera.position.x + V.x * t;
    out.y = this.camera.position.z + V.z * t;
    return out;
  }

  /**
   * D168: the enemy up high (`elev`: the crane sniper) whose drawn body is under the cursor (client px) — the aim goes to
   * him; null when none (a man on the ground is aimed at through the gun-height plane as before).
   */
  highTargetAt(run, clientX, clientY) {
    const x = clientX - this.viewLeft, y = clientY - this.viewTop;
    let best = null, bd = Infinity;
    for (const e of run.enemies) {
      if (!e.alive || !(e.elev > 0)) continue;
      this.projectToScreen(e.x, e.y, e.elev, HT_A);
      this.projectToScreen(e.x, e.y, e.elev + 70, HT_B);
      const r = Math.max(34, Math.abs(HT_A.y - HT_B.y) * 0.8), d = Math.hypot(x - (HT_A.x + HT_B.x) / 2, y - (HT_A.y + HT_B.y) / 2);
      if (d < r && d < bd) { bd = d; best = e; }
    }
    return best;
  }

  /** World point (x, y on the ground, height h) → CSS px of the canvas. */
  projectToScreen(x, y, h, out = {}) {
    V.set(x, h, y).applyMatrix4(this.camera.matrixWorldInverse);
    out.behind = V.z > -this.camera.near; // D173: behind the camera — its projection is flipped (no screen point)
    V.set(x, h, y).project(this.camera);
    out.x = ((V.x + 1) / 2) * this.viewW;
    out.y = ((1 - V.y) / 2) * this.viewH;
    return out;
  }

  get viewW() { return this.cssW > 0 ? this.cssW : this.canvas.clientWidth; }
  get viewH() { return this.cssH > 0 ? this.cssH : this.canvas.clientHeight; }

  // ---------------- frame ----------------
  /**
   * @param {import('../core/MissionRun.js').MissionRun} run
   * @param {number} frameDt real seconds since the last frame (camera smoothing, the hero's fall)
   * @param {number} time simulation clock (all animation reads it, so a pause freezes everything)
   */
  render(run, frameDt, time, paused, alpha = 1) {
    if (!run || !this.map || !this.hero || this.busy()) return false;
    this._resize(false);
    this.frameDt = frameDt;
    const falling = !run.player.alive && this.heroDeadAge < 3;
    if (paused && this.pausedDrawn && !falling) return false;
    this.alpha = paused ? 1 : Math.min(1, Math.max(0, alpha));
    const p = run.player;
    // D95 (user: the aim drifted while leaning out): leaning out of the corner the camera stays on his spot in cover — the
    // cursor's ground point (the aim) does not slide with the lean, the shots go where he points
    // D199 (user: "the camera must always be fixed on the hero"): the camera's centre is the hero's own spot — no lead
    // ahead of his walk (D107), no zone looking at a point (D148), no lean along the sniper rifle's aim (D173: the
    // scope's magnifier shows the far end), no lean towards the followed courier (D176), no stop at the map's edges
    // (CAMERA.clampEdges); only the chase's car keeps its lead (the road ahead at speed, D189). Zooms stay.
    let fx = p.peek ? p.peek.baseX : this._lx(p), fy = p.peek ? p.peek.baseY : this._ly(p);
    // D177: ahead of the car. D189 (the car is driven now — what is round it matters; going up the screen at speed it
    // sat at the bottom edge, on a phone — below it): the way it goes (it slides), a fifth of the view at most (the
    // view's own height up / down, its width sideways), eased (a spin does not throw the camera about)
    if (run.chase) {
      const ch = run.chase, sp = Math.hypot(ch.vx, ch.vy), v = this.rig.view, k = Math.min(1, sp / 380) * 0.2;
      const lx = sp > 1 ? (ch.vx / sp) * v.w * k : 0, ly = sp > 1 ? (ch.vy / sp) * v.h * k : 0, e = paused ? 0 : Math.min(1, frameDt * 3);
      this.chLeadX = (this.chLeadX || 0) + (lx - (this.chLeadX || 0)) * e; this.chLeadY = (this.chLeadY || 0) + (ly - (this.chLeadY || 0)) * e;
      fx += this.chLeadX; fy += this.chLeadY;
    }
    this.leadX = 0; this.leadY = 0; // (D199: no lead — the camera on the hero)
    // D148: a zone may pull the camera back (the watch platform: the crane and the quay on the screen) — eased
    if (!paused) {
      const zz = this._camZone(run, p) || {};
      let want = (TOUCH && zz.zoomTouch) || zz.zoom || 1; // (D149: a phone sees less — its own zoom)
      if (run.chase) want = (TOUCH ? 1.38 : 1.22) + Math.min(0.36, Math.abs(run.chase.speed) / 1100); // D177: the faster, the further out (D186: a little nearer — the car and its slide in view)
      want *= this.cheatZoom || 1; // D180: the debug panel's camera (CHEATS builds only)
      this.zoom += (want - this.zoom) * Math.min(1, frameDt * 2.2);
      if (Math.abs(this.zoom - this.rig.zoom) > 0.002) { this.rig.setZoom(this.zoom); this._fitShadow(); }
    }
    // D149: the stairs between the floors moved him far at once — the camera is there at once too (under the fade)
    if (this._heroAt && Math.hypot(p.x - this._heroAt.x, p.y - this._heroAt.y) > 150) { this.rig.snap(fx, fy, this.map.width, this.map.height, !!run.chase); this.leadX = 0; this.leadY = 0; }
    this._heroAt = this._heroAt || { x: 0, y: 0 }; this._heroAt.x = p.x; this._heroAt.y = p.y;
    if (!paused || falling) this.rig.follow(fx + (this.leadX || 0), fy + (this.leadY || 0), frameDt, this.map.width, this.map.height, !!run.chase); // (D199: on the hero — the chase's car kept off the void past its road's start)
    this._placeCamera(time);
    this._alarmTint(run, time); // D199
    this._sync(run, time);
    // D227: the frame's own counters, the shadow pass's draws included (three resets them after that pass on its own:
    // the debug stats showed the main pass alone — the shadows' cost unseen; the lens adds its draws)
    this.renderer.info.autoReset = false;
    this.renderer.info.reset();
    this._shadowPass(run); // D229
    this.renderer.render(this.scene, this.camera);
    if (this.scope && this.scope.on) this._renderLens(frameDt); // D175: the scope's magnifier over it
    if (this.loadState && this.loadState.warmed && TEX.started === TEX.done) this.loadState.frames++; // D93
    this.pausedDrawn = paused && !falling;
    if (!paused && !TOUCH) this._adapt(frameDt); // (D229, H5 §3: the adaptive resolution — the PC's only)
    this._shMoved = false;
    return true;
  }

  /**
   * D229 (the lighting audit SC6, H5 3d-threejs §4.3): whether this frame draws the shadow map.
   * - No key light (the cistern under the bazaar: key 0) — never: the depth pass would show nothing.
   * - High (`liveShadows`) — every frame, as before.
   * - Medium — after a change (a new level, preset, light, the light's frame refitted, the context restored), or while
   *   something with a real shadow moves — the light's frame following the camera, the hero (his spot, his turn, his
   *   hands / head further than about a shadow texel since the last redraw: his idle sway is not a move), a door, a
   *   bridge, a pickup's lid / a stairs door, a range target, a prop shown / hidden, the chase's vehicles — at most every
   *   other frame (the map keeps its own light frame: the still shadows stay put between two redraws, a moving one is a
   *   frame late), and once a second anyway.
   * Presentation only: no game state read is changed.
   */
  _shadowPass(run) {
    const sm = this.renderer.shadowMap, pr = QUALITY_PRESETS[this.quality];
    if (!sm.enabled) return;
    const keyOn = this.sun.intensity > 0.01;
    if (keyOn && !this._shKeyOn) this.shadowDirty = true; // (the key light back: the map is old)
    this._shKeyOn = keyOn;
    if (!keyOn) { sm.autoUpdate = false; sm.needsUpdate = false; return; }
    if (pr.liveShadows) { sm.autoUpdate = true; this.shadowDirty = false; return; }
    sm.autoUpdate = false;
    const now = performance.now(), s = this.sun.position, h = this.hero, sig = this._shSig || (this._shSig = { sx: NaN, sy: NaN, sz: NaN, hx: NaN, hz: NaN, yaw: NaN, b: [] });
    let moved = this._shMoved || !!run.chase || s.x !== sig.sx || s.y !== sig.sy || s.z !== sig.sz;
    const g = h && h.group, hm = h && h.mesh && h.mesh.castShadow;
    if (!moved && hm) {
      moved = Math.abs(g.position.x - sig.hx) > SHADOW_MOVE.dist || Math.abs(g.position.z - sig.hz) > SHADOW_MOVE.dist || Math.abs(g.rotation.y - sig.yaw) > SHADOW_MOVE.turn || g.visible !== sig.vis;
      for (let i = 0; !moved && i < SHADOW_MOVE.bones.length; i++) {
        const b = h.bones && h.bones.get(SHADOW_MOVE.bones[i]), e = b && b.matrixWorld.elements, o = sig.b[i];
        if (e && (!o || Math.abs(e[12] - o[0]) > SHADOW_MOVE.dist || Math.abs(e[13] - o[1]) > SHADOW_MOVE.dist || Math.abs(e[14] - o[2]) > SHADOW_MOVE.dist)) moved = true;
      }
    }
    // (a move seen on a frame skipped is drawn on the next one, even if all stands still by then)
    const want = moved || this._shPend;
    this._shTick = (this._shTick || 0) + 1;
    const draw = this.shadowDirty || (want && (this._shTick & 1) === 0) || now - (this._shAt || 0) > SHADOW_MOVE.every * 1000;
    if (!draw) { if (want) this._shPend = true; return; }
    sm.needsUpdate = true;
    this.shadowDirty = false; this._shPend = false; this._shAt = now; this.shadowDraws = (this.shadowDraws || 0) + 1;
    sig.sx = s.x; sig.sy = s.y; sig.sz = s.z;
    if (g) { sig.hx = g.position.x; sig.hz = g.position.z; sig.yaw = g.rotation.y; sig.vis = g.visible; }
    for (let i = 0; h && h.bones && i < SHADOW_MOVE.bones.length; i++) {
      const b = h.bones.get(SHADOW_MOVE.bones[i]);
      if (!b) continue;
      const e = b.matrixWorld.elements, o = sig.b[i] || (sig.b[i] = [0, 0, 0]);
      o[0] = e[12]; o[1] = e[13]; o[2] = e[14];
    }
  }

  /**
   * D148: the zone whose camera the hero's spot takes (`zoom` / `zoomTouch` / `look`); D173: the photo objective's spot
   * he stands in first (the photo taken near the deal: its framing — not the whole hall from the walkway).
   */
  _camZone(run, p) {
    const o = run.objective;
    if (o && o.type === 'photo' && o.spots) { const sp = photoSpotAt(o, p.x, p.y); if (sp && sp.rect) return sp; }
    if (o && o.zoom) return o; // D213 (the QA: Elliot 250 up on the gallery stood above the screen): an objective's own camera distance — the camera stays on the hero
    return this.zoneById && this.zoneById.get(run.levelWorld.zoneAt(p.x, p.y));
  }

  /** Adaptive resolution on top of the preset: avg fps < 45 over 2 s → −0.25 pixel ratio (not below the floor). */
  _adapt(frameDt) {
    if (!(frameDt > 0)) return;
    this.fpsAcc += frameDt;
    this.fpsFrames += 1;
    if (this.fpsAcc < 2) return;
    const fps = this.fpsFrames / this.fpsAcc;
    this.fpsAcc = 0;
    this.fpsFrames = 0;
    this.adaptWindows = (this.adaptWindows || 0) + 1;
    const floor = QUALITY_PRESETS[this.quality].minPR;
    if (fps < 45 && this.pixelRatio > floor) {
      this.pixelRatio = Math.max(floor, this.pixelRatio - 0.25);
      this.sizeDirty = true;
    }
  }

  _lx(o) { return o.prevX === undefined ? o.x : o.prevX + (o.x - o.prevX) * this.alpha; }
  _ly(o) { return o.prevY === undefined ? o.y : o.prevY + (o.y - o.prevY) * this.alpha; }

  /** Is a ground point inside the camera view (+ margin)? Characters off screen skip their animation update. */
  _onScreen(x, y, margin = 140) {
    const v = this.rig.view;
    return Math.abs(x - this.rig.x) < v.w / 2 + margin && Math.abs(y - this.rig.y) < v.h / 2 + margin + 60;
  }

  /**
   * D149: the floor (zone `area`) at a ground point on a level of floors joined by stairs (level.stairs), else null. Only
   * the hero's floor's people are drawn — the floors beside it are cut open for their rooms, out of his reach and sight.
   */
  _areaAt(x, y) {
    const L = this.map;
    if (!L || !(L.stairs || L.scenes)) return null;
    for (const z of L.zones) { const r = z.rect; if (x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3]) return z.area || null; }
    return null;
  }

  /**
   * D224 (user: the office's parking darker than its floor): the key of a ground point's light in `areaLighting` — its
   * zone's `lightArea` (render only: the simulation's floors stay as they are), else its floor (`area`, D176), else none.
   */
  _lightAreaAt(x, y) {
    const L = this.map;
    if (!L) return null;
    const floors = !!(L.stairs || L.scenes);
    for (const z of L.zones) { const r = z.rect; if (x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3]) return z.lightArea || (floors && z.area) || null; }
    return null;
  }

  /**
   * D176 / D224: the light of the hero's area — at once (a level of floors / scenes: the stairs' fade, the scene's cut
   * hide the switch), or faded over `level.areaLightFade` s of frame time (a level of one floor: no cut to hide it).
   */
  _areaLightSync(p) {
    const ar = this._lightAreaAt(p.x, p.y);
    if (ar !== this._litArea) {
      const to = { ...this.baseLight, ...(this.areaLight[ar] || {}) }, dur = this.map.areaLightFade || 0;
      this._lightFade = this._litArea !== undefined && dur > 0 ? { from: this._litNow, to, t: 0, dur } : null;
      this._litArea = ar;
      if (!this._lightFade) { this._litNow = to; this._applyLight(to); }
    }
    const F = this._lightFade;
    if (!F) return;
    F.t = Math.min(1, F.t + (this.frameDt || 0) / F.dur);
    this._litNow = F.t >= 1 ? F.to : mixLight(F.from, F.to, F.t * F.t * (3 - 2 * F.t));
    this._applyLight(this._litNow);
    if (F.t >= 1) this._lightFade = null;
  }

  /**
   * D203 (user: "inside, the guards in the street vanished, only their sight cones went on moving"): is a ground point in
   * the picture shown now — a level of scenes: in the hero's area (in no zone — the open air's); a level of floors: on
   * his floor (D149). Everything drawn of the people, their cones, the effects and the pickups asks it.
   */
  _shown(x, y) {
    if (this._scenes) { const a = sceneAreaAt(this.map, x, y); return a === undefined ? this._sceneOut : a === this._sceneNow; }
    if (!this._floor) return true;
    const a = this._areaAt(x, y);
    return !a || a === this._floor;
  }

  /** D203: the hero's area's picture alone (its rooms / the open air with the buildings' roofs); the road and the rain only outside. */
  _showScene(a) {
    this._sceneNow = a; this._sceneOut = sceneOutdoor(this.map, a);
    this.shadowDirty = true; // (D229: another area's things in the shadow map)
    if (this.office && this.office.show) this.office.show(a);
    if (this.chaseRoad) this.chaseRoad.group.visible = this._sceneOut;
    if (this.rain && this.rain.mesh) this.rain.mesh.visible = this._sceneOut;
  }

  _enemyView(e) {
    let v = this.views.get(e.id);
    if (!v) {
      const L = e.type;
      // D148: a type with its own model (Marseille's cleaners) — else the level's enemy model (the training ground's)
      const own = L.model && L.model !== 'enemy' && this.templates && this.templates[L.model] ? L.model : null;
      const key = own || enemyModelOf(this.map);
      // (D207: the gun he carries — the one he fires with the sound of and drops, D204 — in his hands)
      v = this._newView(this.templates && this.templates[key] ? key : 'enemy', L.tint ?? 0xffffff, gunModelOf(e.carryGun || (e.gun ? e.gun.stats.id : 'enemy_rifle')), L.scale || 1, Math.abs(e.id), L.armor > 0 ? CHAR_LOOK.armored : null);
      if (!v) return null;
      if (L.unarmed && e.id >= 0) v.setGun(null); // D148: the dispatcher carries nothing (D161: and his arms are his own)
      if (e.civilian) { v.noShadow = true; this._castShadow(v); } // D176
      if (L.sniper && e.id >= 0) this._outline(v); // D203 (user: "the sniper is not seen")
      if (e.id >= 0) this.views.set(e.id, v);
    }
    return v;
  }

  _sync(run, time) {
    const p = run.player;
    const dt = Math.min(0.1, Math.max(0, time - this.lastSyncTime));
    this.lastSyncTime = time;
    const pr = QUALITY_PRESETS[this.quality];

    // ---- hero
    const tgt = Number.isFinite(p.bodyAngle) ? p.bodyAngle : p.aimAngle;
    if (this.bodyYaw === undefined || !p.alive) this.bodyYaw = this.bodyYaw ?? tgt;
    if (p.alive) this.bodyYaw += Math.atan2(Math.sin(tgt - this.bodyYaw), Math.cos(tgt - this.bodyYaw)) * Math.min(1, dt * 20);
    const hx = this._lx(p), hy = this._ly(p);
    // D197: the disguise — the hero in the uniform of the level's guards (their model; back to his own after it)
    const wear = p.disguise && this.map.disguiseModel && this.templates && this.templates[this.map.disguiseModel] ? this.map.disguiseModel : 'hero';
    if (wear !== (this.heroWear || 'hero')) {
      const nv = this._newView(wear, wear === 'hero' ? 0xffffff : this.map.disguiseTint ?? 0xffffff, gunModelOf(run.weapon.weaponId), 1, 7, wear === 'hero' ? null : CHAR_LOOK.hero, true);
      if (nv) { this.hero.dispose(); this.hero = nv; this.heroWear = wear; this.heroModelSwapped = true; this.shadowDirty = true; }
    }
    const h = this.hero;
    h.setGun(gunModelOf(run.weapon.weaponId));
    if (this._shGun !== run.weapon.weaponId) { this._shGun = run.weapon.weaponId; this._shMoved = true; } // (D229: another gun's shadow)
    const speed = p.alive && !run.chase ? Math.hypot(p.vx, p.vy) : 0; // (D186, user: in the car he ran on the spot — the car carries him: he stands)
    const moveDir = Math.atan2(p.vy, p.vx);
    const w = run.weapon;
    if (!p.alive) this.heroDeadAge += this.frameDt || 0; else this.heroDeadAge = 0;
    const gAim = run.grenadePreview.active;
    if (gAim && this.gAimAt === undefined) this.gAimAt = time;
    if (!gAim) this.gAimAt = undefined;
    h.update(p.alive ? dt : (this.frameDt || 0), {
      speed: p.dodging ? 0 : Math.min(speed, 200),
      moveRel: speed > 1 ? moveDir - (this.bodyYaw - (p.stance === 'crouch' && !p.cover ? h.aimYaw || 0 : 0)) : 0, // (D183: the sneak — by the model's own facing, its kept aim turn counted)
      aim: run.heroAiming,
      reload: w.reloading ? w.reloadProgress(time) : -1,
      reloadClip: pistolReloadOf(w.reloadStartedAt), // D84: one of the user's two pistol reloads, per reload
      hitAge: time - p.lastHitAt,
      deadAge: p.alive ? -1 : this.heroDeadAge,
      shotAge: time - w.lastShotAt,
      throwAim: gAim,
      throwAimAge: gAim ? time - this.gAimAt : 0,
      throwAge: time - run.grenades.lastThrowAt,
      dodge: p.dodging ? Math.min(1, Math.max(0, (time - p.dodgeStartAt) / Math.max(0.01, p.dodgeEndsAt - p.dodgeStartAt))) : -1, // D82: the roll clip
      dodgeClip: dodgeOf(p).clip,                                                                                                 // D83: which roll
      cover: p.alive && p.cover ? p.cover.kind : null,                                                                            // D83: cover poses
      hero: true, // (D183: the hero's own rules — his sneak keeps its aim turn)
      leftGrip: this.heroWear && this.heroWear !== 'hero', // D205 (user: "the hands hold the pistol wrong"): in a guard's uniform (his model, its own proportions) the left hand onto the pistol's grip, as the guards'
      crouch: p.alive && !p.cover && (p.stance === 'crouch' || this._planting(run)),                                              // D85: stealth crouch (D205: down on his knees planting a bug / a charge)
      peek: p.alive && p.peek ? p.peek.k : 0,                                                                                       // D87: leaning out of the corner
      peekSide: p.peek ? p.peek.side : 0,                                                                                           // D90: +1 his right, −1 his left
      rise: p.alive && p.rise ? p.rise.k : 0, riseUp: !!(p.rise && p.rise.up),                                                     // D110: standing up from low cover
      takedown: p.alive && p.takedown ? Math.min(1, Math.max(0, (time - p.takedown.t0) / STEALTH.takedown.duration)) : -1,         // D85: the takedown clip
      takedownFrom: STEALTH.takedown.clipFrom, takedownTo: STEALTH.takedown.clipTo,
    });
    // D90: in cover the model hugs the object (eased in / out; facing it to fire over low cover — no hug)
    const hugOn = p.alive && p.cover && !p.dodging && !p.peek && (p.cover.kind === 'high' || !run.heroAiming); // (D101: not leaning out)
    const hug = hugOn ? (p.cover.kind === 'low' ? HUMAN_ANIM.coverHugLow : HUMAN_ANIM.coverHugHigh) : 0;
    const hk = Math.min(1, (this.frameDt || 0) * 12);
    this.hugX = (this.hugX || 0) + ((hugOn ? -p.cover.nx * hug : 0) - (this.hugX || 0)) * hk;
    this.hugY = (this.hugY || 0) + ((hugOn ? -p.cover.ny * hug : 0) - (this.hugY || 0)) * hk;
    h.group.position.set(hx + this.hugX, this._elevAt(run, hx, hy), hy + this.hugY); // (D148: up on a platform / a stair; D189 / D204: in the car — below)
    h.group.rotation.y = -(this.bodyYaw - h.aimYaw);
    // D189 (user: "in the passenger's seat, leaning out of the window"): he sits in the window's sill, his body leant
    // out of the car — about its length, whichever way he aims (his legs are inside it)
    let seatYaw = null;
    if (run.chase) {
      const ch = run.chase, th = (ch.prevHeading ?? ch.heading) + Math.atan2(Math.sin(ch.heading - (ch.prevHeading ?? ch.heading)), Math.cos(ch.heading - (ch.prevHeading ?? ch.heading))) * this.alpha;
      // D228 (user: hidden in the car, leaning out to fire): `outK` 0 — upright, down under its roof by the seat's middle;
      // 1 — leant out of the window (as before)
      const H = TASKS.chase.hide, ok = ch.outK ?? 1;
      const lean = TASKS.chase.seat.lean * ok, psi = h.group.rotation.y;
      h.group.rotation.order = 'YXZ';
      h.group.rotation.x = lean * Math.cos(th + psi); h.group.rotation.z = lean * Math.sin(th + psi);
      seatYaw = -th; // (D199: his legs sit along the car)
      // D204: leant from his hips, not his feet — the hips put in the seat by the window (the model turns about its feet:
      // they go where the turned hips come out there — inside the car, under its roof)
      const S = TASKS.chase.seat, hv = this._hipV || (this._hipV = new THREE.Vector3());
      hv.set(0, S.hipUp, 0).applyQuaternion(h.group.quaternion);
      const off = H.hipSide + (S.hipSide - H.hipSide) * ok - S.side, base = this._elevAt(run, hx, hy) + (ch.air || 0) + (ch.walkLift || 0) + S.hip - H.drop * (1 - ok);
      h.group.position.set(hx - Math.sin(th) * off - hv.x, base - hv.y, hy + Math.cos(th) * off - hv.z);
    } else if (h.group.rotation.x || h.group.rotation.z) { h.group.rotation.x = 0; h.group.rotation.z = 0; }
    if (seatYaw !== null) h.seatLegs(seatYaw); // D199 (user: in the car no steps on the spot — seated)
    else h.settleLegs(); // D124: the legs turn on the spot in steps (after the model is placed)
    if (h.xray) h.xray.visible = p.alive && !(this.map && this.map.noXray) && !(run.chase && (run.chase.outK ?? 1) < 0.5); // D86; D90: off where the level says so (D228: not hidden in the car)
    h.flash.visible = p.alive && time - w.lastShotAt >= 0 && time - w.lastShotAt < SHOT_FLASH;
    if (h.flash.visible) h.flash.rotation.x = (w.lastShotAt * 97.3) % (Math.PI * 2);

    // ---- enemies
    let bars = 0, alerts = 0, combats = 0, pools = 0, mags = 0, shields = 0, tieds = 0;
    this._nBlobs = this._nContacts = 0; // D226: the ground marks (_mark) — the enemies, the hero, the actors (_finishMarks)
    const seen = this._seen || (this._seen = new Set());
    seen.clear();
    this._scenes = !!(this.map && this.map.scenes && this.office && this.office.scenes); // D203
    if (this._scenes) { const a = sceneAreaAt(this.map, run.player.x, run.player.y); if (a !== undefined && a !== this._sceneNow) this._showScene(a); }
    this._floor = this._scenes ? null : this._areaAt(run.player.x, run.player.y); // D149
    for (const e of run.enemies) {
      seen.add(e.id);
      const v = this._enemyView(e);
      if (!v) continue;
      const ex = this._lx(e), ey = this._ly(e);
      let vis = this._onScreen(ex, ey) && this._shown(ex, ey); // (D149: his floor's; D203: his scene's)
      if (vis && e.vehicle && this.chaseVis && !this.chaseVis.views.has(e.id)) vis = false; // D200 (the audit CH-03: a gunner hung in the air while his SUV's picture still loaded)
      if (vis && e.vehicle && !e.alive) vis = false; // D204 (user: a rider / a gunner shot — gone at once, no fall)
      if (vis && e.hidden) vis = false; // D210: a boss unseen in the dark (systems/Boss.js: what shows him)
      const gy = vis ? e.elev || this._elevAt(run, ex, ey) : 0; // D212 (the QA: on a raised walkway his bar lay at his feet, his blood under the grating): the floor's height under him
      if (e.boss && v.gunFor !== e.gun.stats.id) { v.gunFor = e.gun.stats.id; v.setGun(gunModelOf(v.gunFor)); } // D210: his phase's gun
      v.group.visible = vis;
      if (v.outline) v.outline.visible = e.alive && !!e.active; // D203: the sniper's outline while he is awake
      if (!e.alive && pools < MAX_POOLS && vis && e.killedBy !== 'takedown') { // (D228, user: no blood under a man taken down silently)
        const age = time - e.deathAt, s = Math.min(1, Math.max(0, (age - 0.8) / 2.5)) * 34;
        if (s > 0.5) { P.set(ex + Math.cos(e.faceAngle) * 16, gy + 0.5, ey + Math.sin(e.faceAngle) * 16); S.set(s, s, 1); M.compose(P, FLAT_X, S); this.pools.setMatrixAt(pools++, M); }
      }
      // (D167, user: no magazine over the bodies — standing on one, the HUD offers his gun: its button and icon)
      if (!vis) continue;
      const g = e.gun, ai = e.ai;
      const sp = e.alive && !e.drive ? Math.hypot(e.vx, e.vy) : 0; // (D199: a rider / a gunner in a vehicle — it carries him: no steps)
      const rides = e.drive && e.vehicle === 'bike' && e.alive; // D199 (user: seat the enemies on their bikes)
      // D161 (user, the audit: the victim just stood, then fell by a random death): held in a takedown — the kick takes
      // him down on his knees (a flinch), the blow — he falls on from there
      const td = run.player.takedown, held = e.alive && td && td.e === e ? time - td.t0 : -1;
      const kicked = held >= KICK_T, unarmed = !!e.type.unarmed;
      v.update(dt, {
        speed: sp,
        moveRel: sp > 1 ? Math.atan2(e.vy, e.vx) - e.faceAngle : 0,
        shotAge: time - g.lastShotAt,
        throwAge: e.thrownAt !== undefined ? time - e.thrownAt : Infinity, // (D213, the QA: the boss's grenade left his hip with no throw — systems/Boss.js)
        aim: !unarmed && e.alive && (ai.mode === 'combat' || ai.mode === 'assault' || time - g.lastShotAt < 1.2), // (D160: the gun up whenever he fights — the elite pistols fired from a lowered gun)
        armsReady: true, // D119: the pistol held two-handed while walking (the hero's arms)
        leftGrip: !unarmed && !rides, // D120: the left hand put on the pistol by IK (their arms differ from the clips' rig; D212: a rider's hands are his pose's)
        unarmed,         // D161: the dispatcher — his own arms, no invisible pistol
        reload: g.reloading ? Math.min(1, (time - g.reloadStartedAt) / Math.max(0.01, g.reloadEndsAt - g.reloadStartedAt)) : -1,
        reloadClip: pistolReloadOf(g.reloadStartedAt + e.id),
        hitAge: kicked ? held - KICK_T : time - e.lastHitAt,
        deadAge: e.alive ? -1 : time - e.deathAt,
        deathFrom: e.killedBy === 'takedown', // D161: he falls on from his knees
        busy: e.alive && sp < 2 && ((!!e.busy && ai.mode === 'idle') || (e.workStops && ((ai.mode === 'patrol' && time < ai.waitUntil) || ai.mode === 'post'))), // D83: going through the files until alerted (D173: a civilian at his work's stops)
        // D212 (user: riders must sit on their bikes properly): a rider no longer kneels in the seat (D199: "Pistol
        // Kneeling Idle" — a knee through the frame, a boot in the rear wheel): his pose is made on the bike (`rideBike`)
        crouch: e.alive && !rides && ((e.crouch && sp < 2) || kicked), // D117: crouched in place (the grenade yard's dummies); D161: kicked down
        kneelAim: !!e.crouch && !e.captured, // D126: …kneeling, the pistol aimed in both hands (D148: a captive just kneels)
        tied: !!e.tied, // D159: the captive's hands tied behind his back
        // D222: an unarmed man's own clips — what he does standing (his spawn's `act`), scared (running to hide / away,
        // terrified where he hides)
        act: !unarmed || !e.alive ? null : ai.mode === 'cast' ? 'pickup' : ai.mode === 'hide' || ai.mode === 'flee' || ai.mode === 'follow' ? null : e.act || null, // (the dispatcher casting off: at the line; freed and following: his idle)
        scared: unarmed && e.alive && (ai.mode === 'hide' || ai.mode === 'flee'),
      });
      // D92 (user: the dead must not fall through walls / furniture / the floor): the fall goes where there is room (a
      // turn of up to 90° eased in while he staggers); with no room he fades out right after the fall. Bodies no
      // longer sink through the floor before the run removes them — they fade (stealth: they stay, the guards find them)
      let yaw = e.faceAngle;
      if (!e.alive) {
        if (v.deathOff === undefined) this._planDeath(v, e, run);
        const age = time - e.deathAt;
        yaw += v.deathOff * smooth01(age / DEATH_TURN);
        let fade = v.deathFade ? 1 - smooth01((age - DEATH_FADE_AT) / DEATH_FADE) : 1;
        if (Number.isFinite(run.bodyFade) && !e.noFade) fade = Math.min(fade, 1 - smooth01((age - (run.bodyFade - DEATH_FADE - 0.3)) / DEATH_FADE));
        if (e.removedAt >= 0) fade = Math.min(fade, 1 - smooth01((time - e.removedAt) / STEALTH.bodyFind.fade)); // D199: taken away after the search
        this._fadeView(v, fade);
      }
      if (rides) {
        // D212 (user: riders must sit on their bikes properly): the model in the bike's own frame — on its ground point,
        // turned as the bike is (render3d/ChaseVehicles.js), not to his aim (he turned round on the seat, legs and
        // all) — and sat on it there: his hips on the seat, his feet on the pegs, a hand on the handlebar, the other
        // with the pistol out at the aim (its turn off the bike's nose)
        const dh = e.driveHeading ?? e.faceAngle;
        v.group.position.set(ex, 0, ey);
        v.group.rotation.y = -dh;
        v.rideBike(TASKS.chase.rider, e.faceAngle - dh, time - g.lastShotAt, time - e.lastHitAt);
      } else {
        v.group.position.set(ex, e.elev || this._elevAt(run, ex, ey), ey); // (D148: the crane sniper up on his walkway)
        v.group.rotation.y = -(yaw - v.aimYaw);
        if (e.drive && e.alive) v.seatLegs(-(e.driveHeading ?? e.faceAngle)); // D199: his legs along his vehicle, never stepping (D212: the SUV's gunner)
        else if (e.scan && e.alive && ai.mode === 'idle' && sp < 2) v.seatLegs(-ai.post.angle, 0.9); // D199: a post looking round — his feet stay put
        else v.settleLegs(); // D124
      }
      v.flash.visible = e.alive && time - g.lastShotAt >= 0 && time - g.lastShotAt < SHOT_FLASH;
      if (v.flash.visible) v.flash.rotation.x = (g.lastShotAt * 91.7) % (Math.PI * 2);
      if (!e.alive) continue;
      const top = gy + 62 * (e.type.scale || 1);
      // D161 (user, the audit: a 45 HP man and a 230 HP one looked alike until hit): an armoured one shows his bar in a
      // fight too, a shield badge at its left end
      const armored = e.type.armor > 0, fighting = ai.mode === 'combat' || ai.mode === 'assault';
      if (!e.boss /* D210: his bar is the HUD's */ && (e.hp < e.maxHp || (armored && fighting)) && bars < MAX_BARS) {
        const bw = 30, fill = Math.max(0, e.hp / e.maxHp), bz = ey - 4;
        P.set(ex, top + 4, bz); S.set(bw + 2, 4.5, 1); M.compose(P, FACE_CAM, S); this.hpBack.setMatrixAt(bars, M);
        P.set(ex - (bw * (1 - fill)) / 2, top + 4.3, bz + 0.2); S.set(Math.max(0.01, bw * fill), 3, 1); M.compose(P, FACE_CAM, S); this.hpFill.setMatrixAt(bars, M);
        bars++;
        if (armored && shields < MAX_BARS) { P.set(ex - bw / 2 - 5, top + 4.3, bz + 0.3); S.set(1, 1, 1); M.compose(P, FACE_CAM, S); this.iconArmor.setMatrixAt(shields++, M); }
      }
      if (e.tied && tieds < MAX_BARS) { P.set(ex, gy + 50 + Math.sin(time * 2.5 + e.id) * 1.2, ey); S.set(1, 1, 1); M.compose(P, FACE_CAM, S); this.iconTied.setMatrixAt(tieds++, M); } // D161: tied
      const icon = ai.mode === 'combat' && ai.sees ? this.iconCombat : (ai.mode === 'alert' || ai.mode === 'search' || ai.mode === 'body' || ai.mode === 'hunt' || (ai.mode === 'combat' && !ai.sees)) ? this.iconAlert : null; // (D199: at a body too)
      if (icon) {
        const n = icon === this.iconCombat ? combats++ : alerts++;
        if (n < MAX_BARS) { P.set(ex, top + 16 + Math.sin(time * 5 + e.id) * 1.5, ey); S.set(1, 1, 1); M.compose(P, FACE_CAM, S); icon.setMatrixAt(n, M); }
      }
      this._mark(ex, gy, ey, e.type.scale || 1, v.mesh.castShadow); // D226
    }
    for (const [id, v] of this.views) if (!seen.has(id)) { v.dispose(); this.views.delete(id); } // bodies removed by the run
    if (p.alive && this.hero) this._mark(hx, this._elevAt(run, hx, hy), hy, 1, this.hero.mesh.castShadow); // (D226, the audit C4: on his floor's height)
    this.hpBack.count = this.hpFill.count = bars;
    this.iconAlert.count = Math.min(MAX_BARS, alerts);
    this.iconCombat.count = Math.min(MAX_BARS, combats);
    this.iconArmor.count = shields; this.iconTied.count = tieds; // D161
    this.iconArmor.visible = shields > 0; this.iconTied.visible = tieds > 0;
    this.iconArmor.instanceMatrix.needsUpdate = this.iconTied.instanceMatrix.needsUpdate = true;
    // D161 (user, the audit: the hero hard to find at night): a soft ring on the floor under him
    this.heroRing.visible = p.alive;
    if (p.alive) this.heroRing.position.set(hx, this._elevAt(run, hx, hy) + 0.7, hy);
    this.pools.count = pools;
    this._syncPrints(run, time); // D165
    this.ammoMarks.count = mags;
    this.ammoMarks.instanceMatrix.needsUpdate = true;
    for (const im of this._barIMs || (this._barIMs = [this.hpBack, this.hpFill, this.iconAlert, this.iconCombat, this.pools])) im.instanceMatrix.needsUpdate = true; // (D229: the list made once)

    // D148: the cleaners' torches, the searchlights, the crane sniper's laser
    // (D229, the lighting audit E5: the callbacks and the points handed over made once — read during the call only)
    const F = this._fxFns || (this._fxFns = this._makeFxFns());
    this._runNow = run;
    if (this.chasePosts && run.chase) this.chasePosts.sync(run, time, FACE_CAM); // D205
    if (this.chaseVis && run.chase) { F.car.x = this._lx(run.chase); F.car.y = this._ly(run.chase); this.chaseVis.sync(run, time, F.posOf, F.car, FACE_CAM, this.alpha); } // D177 (D186: the in-between for the traffic's turn)
    F.hero.x = hx; F.hero.y = hy;
    this.fx.sync(run, time, F.posOf, F.fxShown, /* (D203: his scene's) */ F.elevAt, FACE_CAM, F.hero, this.rig, this.camera); // (D151: the helicopter in the view's corner)
    this.hazardFx.sync(run, time); // D210
    if (this.rain) this.rain.sync(time, this.rig.x, this.rig.y, this.camera.projectionMatrix.elements[5] * this.renderer.domElement.height * 0.5); // D151 (D165: the flakes' px scale)
    if (this.areaLight) this._areaLightSync(p); // D176 (D224: a zone's own light area, faded)
    // D165: the blackout scene — the level's light goes out (the picture's exposure), the HUD stays as it is
    // D210: the level's own dark (its generator cut — a flash of lightning lifts it and whitens the picture a moment)
    const fl = run.mode && run.mode.flash ? run.mode.flash() : 0;
    const bo = Math.max(run.mode && run.mode.blackoutFade ? run.mode.blackoutFade() : 0, (run.mode && run.mode.darkness ? run.mode.darkness() : 0) * (1 - fl));
    if (this.levelExposure) this.renderer.toneMappingExposure = this.levelExposure * (1 - bo) * (1 + 0.85 * fl);

    // ---- level: doors, pickups, objective
    if (this.office.update(run)) this._shMoved = true; // (D229: a door / a bridge moved — _shadowPass)
    this._syncTargets(run, time);
    this._syncPickups(run, time);
    this._syncActors(run, dt); // D151
    this._finishMarks();       // D226
    this._syncFlagged(run);    // D151
    if (this.stealthOverlay) {
      // D87: the cones follow the drawn (interpolated) enemy, not the last simulation step
      this.stealthOverlay.sync(run, time, F.coneShown, F.conePos);
    }

    // ---- reticle (live cursor with this frame's camera)
    // D93 (mobile aim assist): the crosshair sits on the locked target (red while the trigger is held)
    const lock = run.autoFire && p.alive && run.autoAim.target;
    if (lock) {
      const L = lock, lx = L.prevX !== undefined ? this._lx(L) : L.x, ly = L.prevY !== undefined ? this._ly(L) : L.y;
      this.reticle.visible = true;
      this.reticle.position.set(lx, AIM_HEIGHT + (L.elev || 0), ly); // D110: on his chest — where the rounds fly (not at his feet; D168: up on the crane too)
      this.reticle.material.color.setHex(time - run.weapon.lastShotAt < 0.25 ? 0xff5a3c : 0xffe9c2);
      const s = 1.15 + 0.08 * Math.sin(time * 6); this.reticle.scale.set(s, 1, s);
    } else { this.reticle.visible = p.alive && p.hasAim && !run.autoFire; this.reticle.scale.set(1, 1, 1); this.reticle.material.color.setHex(0xffe9c2); }
    if (this.reticle.visible && !lock) {
      const a = this.aimClient && this.aimClient();
      // D110: the reticle on the gun-height plane (the aim point's plane) — right under the cursor, on the rounds' line
      const hi = a && a.active ? this.highTargetAt(run, a.clientX, a.clientY) : null; // D168: on a man up high — on his chest
      if (hi) this.reticle.position.set(this._lx(hi), hi.elev + AIM_HEIGHT, this._ly(hi));
      else if (a && a.active) { this.screenToGround(a.clientX, a.clientY, AIM_PT, AIM_HEIGHT); this.reticle.position.set(AIM_PT.x, AIM_HEIGHT, AIM_PT.y); }
      else this.reticle.position.set(p.aimX, AIM_HEIGHT, p.aimY);
    }

    // ---- tracers
    let b = 0;
    for (const pr0 of run.projectiles.items) {
      if (!pr0.active || b >= MAX_BULLETS) continue;
      Q.setFromAxisAngle(UP, -pr0.angle);
      let th = 41;
      if (pr0.overH1 > 0) { // D168: a shot at / from a man up high climbs along its line
        const dx = pr0.overX1 - pr0.overX0, dy = pr0.overY1 - pr0.overY0, k = Math.min(1, Math.max(0, ((pr0.x - pr0.overX0) * dx + (pr0.y - pr0.overY0) * dy) / Math.max(1e-6, dx * dx + dy * dy)));
        th = pr0.overH0 + (pr0.overH1 - pr0.overH0) * k;
      }
      P.set(pr0.x, th, pr0.y); S.setScalar(1);
      const hg = pr0.fromAir > 0 && this.fx.heliGun;
      if (hg) { // D173 (user: the helicopter's rounds came from below): drawn flying out of its gun down to the hero
        const k = Math.min(1, pr0.travelled / pr0.fromAir);
        P.set(hg[0] + (pr0.x - hg[0]) * k, hg[1] + (th - hg[1]) * k, hg[2] + (pr0.y - hg[2]) * k);
        const sp = Math.hypot(pr0.vx, pr0.vy) || 1, rem = Math.max(0, pr0.fromAir - pr0.travelled); // (its line: from the gun down to the hero's spot)
        const ex = pr0.x + (pr0.vx / sp) * rem, ez = pr0.y + (pr0.vy / sp) * rem;
        TRACER_DIR.set(ex - hg[0], th - hg[1], ez - hg[2]).normalize();
        Q.setFromUnitVectors(TRACER_X, TRACER_DIR);
        S.set(2.2, 1, 1);
      }
      M.compose(P, Q, S);
      this.bullets.setColorAt(b, pr0.hostile ? ENEMY_TRACER : HERO_TRACER);
      this.bullets.setMatrixAt(b++, M);
    }
    this.bullets.count = b;
    this.bullets.instanceMatrix.needsUpdate = true;
    if (b > 0 && this.bullets.instanceColor) this.bullets.instanceColor.needsUpdate = true;

    this._syncGrenades(run, time);

    // ---- particles (decorative)
    const parts = run.particles.items;
    this._ensureParticleBuffers(parts.length);
    let k = 0;
    for (const q of parts) {
      if (!q.active) continue;
      const fade = q.life / q.maxLife;
      const c = rgbOf(q.color);
      this.particlePos[k * 3] = q.x; this.particlePos[k * 3 + 1] = 30 * fade + 4; this.particlePos[k * 3 + 2] = q.y;
      this.particleCol[k * 3] = c.r; this.particleCol[k * 3 + 1] = c.g; this.particleCol[k * 3 + 2] = c.b;
      k++;
    }
    this.particleGeo.setDrawRange(0, k);
    this.particleGeo.attributes.position.needsUpdate = true;
    this.particleGeo.attributes.color.needsUpdate = true;
    this.particles.visible = pr.particles > 0;
  }

  /**
   * D229 (the audit E5): the callbacks _sync hands the effects each frame, made once. Their points are read inside the
   * call only (LevelFx, ChaseVehicles, StealthOverlay keep none), so one each is reused; the run — the frame's (_runNow).
   */
  _makeFxFns() {
    const fxAt = { x: 0, y: 0 }, coneAt = { x: 0, y: 0 };
    return {
      car: { x: 0, y: 0 }, hero: { x: 0, y: 0 },
      posOf: (e) => { fxAt.x = this._lx(e); fxAt.y = this._ly(e); return fxAt; },
      fxShown: (x, y) => this._onScreen(x, y, 120) && this._shown(x, y),
      elevAt: (x, y) => this._elevAt(this._runNow, x, y),
      coneShown: (x, y) => this._onScreen(x, y, 60) && this._shown(x, y),
      conePos: (e) => { coneAt.x = this._lx(e); coneAt.y = this._ly(e); return coneAt; },
    };
  }

  _syncGrenades(run, time) {
    const pv = run.grenadePreview, gs = run.grenades, p = run.player;
    this.aimDots.visible = this.aimRing.visible = pv.active;
    if (pv.active) {
      const G = GRENADES[gs.selected] || GRENADES.frag;
      this._flat(this.aimRing, pv.x, pv.y, G.radius, 1.5, 0.55 + 0.25 * Math.sin(time * 10));
      // D116: the dots along the real way (its bounces), spread by the time it takes
      const n = GRENADE_RULES.previewDots, w = pv.way, T = w.dt.reduce((a, b) => a + b, 0) || 1;
      Q.identity(); S.setScalar(1);
      for (let i = 0; i < n; i++) {
        grenadeAt(w.pts, w.dt, ((i + 1) / (n + 1)) * T, P);
        M.compose(P, Q, S);
        this.aimDots.setMatrixAt(i, M);
      }
      this.aimDots.count = n;
      this.aimDots.instanceMatrix.needsUpdate = true;
    }
    let k = 0;
    for (const g of gs.flying) {
      if (k >= 8) break;
      if (g.pts) {
        grenadeAt(g.pts, g.dt, Math.max(0, time - g.t0), P);
      } else {
        const t = Math.min(1, Math.max(0, (time - g.t0) / (g.t1 - g.t0)));
        P.set(g.x0 + (g.x1 - g.x0) * t, 40 + 4 * GRENADE_RULES.arcHeight * t * (1 - t) - 36 * t, g.y0 + (g.y1 - g.y0) * t);
      }
      Q.setFromAxisAngle(UP, time * 9); S.setScalar(1);
      M.compose(P, Q, S);
      this.grenadeMesh.setMatrixAt(k++, M);
    }
    this.grenadeMesh.count = k;
    this.grenadeMesh.visible = k > 0;
    if (k) this.grenadeMesh.instanceMatrix.needsUpdate = true;
    for (const r of this.blastRings) r.visible = false;
    let bi = 0;
    for (const bl of gs.blasts) {
      const f = (time - bl.at) / 0.45;
      if (f < 0 || f >= 1 || bi >= this.blastRings.length) continue;
      this._flat(this.blastRings[bi++], bl.x, bl.y, bl.r * (0.35 + 0.8 * f), 2.5, 0.95 * (1 - f));
    }
  }

  _flat(mesh, x, y, scale, h, opacity) {
    mesh.visible = true;
    mesh.position.set(x, h, y);
    mesh.scale.set(scale, 1, scale);
    mesh.material.opacity = opacity;
  }

  /** Light camera shake (explosions, hits on the hero). On the game clock — pause freezes it. */
  shake(amount, duration) {
    const t = this.lastSyncTime || 0;
    if (t + duration < this.shakeUntil && amount <= this.shakeAmp) return;
    this.shakeAmp = amount;
    this.shakeDur = duration;
    this.shakeUntil = t + duration;
  }

  /**
   * Level-select preview: a real top-down render of the level's 3D scene into a 2D canvas (off-screen, then copied).
   * @returns {HTMLCanvasElement|null}
   */
  renderMapPreview(level, size = 640) {
    if (this.busy() || this.office) return null;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0c0f14);
    scene.add(new THREE.HemisphereLight(0xe2ebff, 0x2b2722, 1.7));
    const sun = new THREE.DirectionalLight(0xfff1de, 1.2);
    sun.position.set(level.width / 2 - 300, 1200, level.height / 2 + 500);
    sun.target.position.set(level.width / 2, 0, level.height / 2);
    scene.add(sun, sun.target);
    const office = buildOfficeScene(level, { aniso: 4, shadows: false });
    scene.add(office.group);
    const half = Math.max(level.width, level.height) / 2 * 0.86;
    const cx = level.width / 2 + 40, cz = level.height / 2 + 50;
    const cam = new THREE.OrthographicCamera(-half, half, half, -half, 10, 4000);
    cam.position.set(cx, 1500, cz + 250);
    cam.lookAt(cx, 0, cz);
    const prevShadow = this.renderer.shadowMap.enabled;
    this.renderer.shadowMap.enabled = false;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(size, size, false);
    this.renderer.render(scene, cam);
    const out = document.createElement('canvas');
    out.width = out.height = size;
    out.getContext('2d').drawImage(this.renderer.domElement, 0, 0);
    this.renderer.shadowMap.enabled = prevShadow;
    this.sizeDirty = true; // (D229: _resize makes the view's buffer again, once — its ratio with it)
    this.cssW = this.cssH = -1;
    office.dispose();
    this.pausedDrawn = false;
    return out;
  }

  /** Diagnostics for the debug overlay. */
  info() {
    const r = this.renderer.info.render;
    return { calls: r.calls, triangles: r.triangles, pixelRatio: this.pixelRatio };
  }
}

/**
 * D116: a grenade's spot (x, height, z) `t` s after the throw along its legs (pts: [x, y, …], dts: s per leg) — a low
 * lob from the hand, each bounce lower and shorter; presentation only.
 */
function grenadeAt(pts, dts, t, out) {
  const legs = dts.length;
  let k = 0;
  while (k < legs - 1 && t > dts[k]) { t -= dts[k]; k++; }
  const f = dts[k] > 0 ? Math.min(1, Math.max(0, t / dts[k])) : 1;
  const x0 = pts[k * 2], y0 = pts[k * 2 + 1], x1 = pts[k * 2 + 2], y1 = pts[k * 2 + 3];
  const len = Math.hypot(x1 - x0, y1 - y0), last = k === legs - 1;
  const hs = k === 0 ? 40 : 22 * Math.pow(0.5, k - 1), he = last ? 4 : 22 * Math.pow(0.5, k);
  const bump = k === 0 ? Math.min(GRENADE_RULES.arcHeight, 8 + 0.1 * len) : Math.min(10, 0.12 * len) * Math.pow(0.6, k - 1);
  return out.set(x0 + (x1 - x0) * f, hs + (he - hs) * f + 4 * bump * f * (1 - f), y0 + (y1 - y0) * f);
}

/** D84: which of the user's two pistol reload clips a reload plays — from its start time (stable, presentation only). */
function pistolReloadOf(startedAt) {
  return (Math.floor((Number(startedAt) || 0) * 997) & 1) ? 'pReload' : 'pReload2';
}

/** Looks of the enemy types for the warm-up views (the run's enemies carry their own type). */
const ENEMY_LOOK = {
  thug: { tint: 0xffffff, scale: 1 },
  gunman: { tint: 0xc9d2e0, scale: 1 },
  heavy: { tint: 0x8c8f96, scale: 1.08 },
};

/** Merges simple indexed geometries (position / normal / uv) into one non-indexed geometry. */
function mergeSimple(list) {
  const flat = list.map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0;
  for (const g of flat) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  let o = 0;
  for (const g of flat) {
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    uv.set(g.attributes.uv.array, o * 2);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
}

/** The body texture from the GLB image, drawn at most `max` px (phones: 2048) — the file itself is unchanged. */
async function bodyTexture(blob, max) {
  if (!blob) return null;
  try {
    const probe = await createImageBitmap(blob);
    let bmp = probe;
    if (probe.width > max || probe.height > max) {
      const k = max / Math.max(probe.width, probe.height);
      bmp = await createImageBitmap(blob, { resizeWidth: Math.round(probe.width * k), resizeHeight: Math.round(probe.height * k), resizeQuality: 'high' });
      probe.close();
    }
    const tex = new THREE.Texture(bmp);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.flipY = false;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  } catch (e) {
    return blobTexture(blob);
  }
}
