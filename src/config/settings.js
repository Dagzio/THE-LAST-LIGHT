// Graphics quality presets (04_ARCH §6/§9.2 + H5 guide engines/3d-threejs.md §3).
// The setting is like Sound/Music: own key, survives a progress reset. All presets show the SAME game —
// lower ones trim only what costs GPU time; gameplay signals (enemies, bullets, telegraphs) are never removed.
// Default (setting "auto"): desktop → high, phone → medium, weak phone (≤ 2 GB or ≤ 2 cores) → low.

export const QUALITY_LEVELS = ['low', 'medium', 'high'];

// D229 (the lighting audit P2, H5 3d-threejs §3 / vanilla.md §8.1): a phone / tablet — index.html's isHandheld() (several
// signs, asked once: window.HANDHELD), not the media query alone (Samsung Internet reports `hover: hover` on a touch
// screen — such a phone got the PC's presets: a 2048 shadow map, MSAA, no fps cap, a live-changing resolution)
const mq = (q) => typeof matchMedia === 'function' && matchMedia(q).matches;
export const TOUCH = typeof window !== 'undefined' && typeof window.HANDHELD === 'boolean' ? window.HANDHELD : mq('(hover: none) and (pointer: coarse)');
const DPR = typeof devicePixelRatio === 'number' ? Math.max(1, devicePixelRatio) : 1;
/** A weak phone (≤ 2 GB or ≤ 2 cores): Low until the player picks a preset. */
export const WEAK = TOUCH && typeof navigator !== 'undefined' && ((navigator.deviceMemory || 4) <= 2 || (navigator.hardwareConcurrency || 4) <= 2);

export const QUALITY_PRESETS = {
  high: {
    dprCap: 1.5,                                   // 2D menu canvas
    maxPR: Math.min(DPR, TOUCH ? 1.5 : 2), minPR: 1, // 3D render resolution (max / floor of the PC's adaptation)
    shadows: true, shadowSize: TOUCH ? 1024 : 2048,
    liveShadows: true,  // D229: the shadow map redrawn every frame
    crowdShadows: true, // D52: enemies cast real shadows (the textured grunt doubles its triangles in the shadow pass)
    charShadows: true,  // D227 (the lighting audit S2, user: on High): the people take the shadows falling on them (a uniform — no new shader)
    wallShadows: false, // D227 (S1: a test flag, as the plan asks — the debug panel's switch; D81: the walls' faces drew moving stripes)
    ao: [0.45, 0.4],    // D226 (the lighting audit C1): the contact shadows under things / along walls — lighter where real shadows fall
    particles: 1.0, aniso: TOUCH ? 4 : 8, fpsCap: TOUCH ? 60 : 0, // (D228: PC — the furniture's side pictures sharper at the camera's slant)
  },
  medium: {
    dprCap: 1.25,
    maxPR: Math.min(DPR, 1.25), minPR: 0.8,
    shadows: true, shadowSize: 1024,
    // D229 (the lighting audit SC6, H5 §4.3): the shadow map redrawn only when something with a real shadow moves — the
    // hero, a door, a vehicle, the light's frame — at most every other frame (Renderer3D._shadowPass)
    liveShadows: false,
    crowdShadows: false, // D52: the hero keeps his shadow, the enemy crowd gets blob shadows
    ao: [0.45, 0.4],
    particles: 0.65, aniso: 2, fpsCap: 60,
  },
  low: {
    dprCap: 1.0,
    maxPR: Math.min(DPR, 0.9), minPR: 0.6,
    shadows: false, shadowSize: 512,   // no shadow map — blob shadows under characters instead
    liveShadows: false,
    crowdShadows: false,
    ao: [0.78, 0.6],    // (no shadow map: the contact shadows carry the depth — H5's Low: a stronger AO)
    particles: 0.35, aniso: 1, fpsCap: 60,
  },
};
// (D229, the audit P1: `trails`, `lantern`, `texturedCrowd` gone — nothing read them)

/** Hard ceiling for the 2D menu canvas drawing buffer area (pixels). */
export const MAX_BUFFER_PIXELS = 2560 * 1440;

/** AUTO (H5 §3): a PC — High, a phone / tablet — Medium, a weak phone — Low. */
export function resolveAutoQuality() {
  if (!TOUCH) return 'high';
  return WEAK ? 'low' : 'medium';
}

/** MSAA is chosen once, when the WebGL context is created: desktops always, phones only on High with DPR < 2. */
export const antialiasFor = (quality) => !TOUCH || (quality === 'high' && DPR < 2);
