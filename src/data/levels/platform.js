// D212 — the oil platform "Triton", level 11 "The approach and the legs" (STORY_DESIGN_D133.md §6; BOSS_D167.md). Laid
// out after the user's references and the objects of their catalogue (zones, walls, rails, props: platform.props.js,
// tools/build-platform-layout.py):
//   L11-1 — under the platform (the area 'under'): the pontoon the boat leaves him on, the stair up, the west walkway,
//   the two pads (the manifold; the cargo under its tarp) joined by two catwalks round open water, the caged stair up
//   the north-east leg;
//   L11-2 — the main deck (the area 'deck'): the generator hall, the container yard, the pump station (its steam), the
//   open deck the sea washes over, the corner stairs — the north-east landing (up from below), the raised west walkway
//   (the way on up, to the living block).
// Section 1 (the approach): [СТЕЛС!] the catwalks and the deck in the storm — the rain halves every noise, a flash of
// lightning doubles the guards' sight for half a second; seen (a guard's radio, a camera) — "he blows the legs while the
// team is still in the air": the failure. Section 2 (the generator and the legs): [БЛЭКАУТ] the breaker in the hall —
// the light goes, the guards have their torches only, Elliot's cameras go blind → [РАЗМИНИРОВАНИЕ] the four charges on
// the legs in three minutes, any order; the wave over the open deck by its clock, the pump station's steam valves.
// Elliot is not here: his voice on the loudspeakers (the objectives' `say`).
import { PLATFORM_PROPS, PLATFORM_ZONES, PLATFORM_WALLS, PLATFORM_OPENINGS } from './platform.props.js';

const PI = Math.PI;
const UY = 3000; // the area 'under' lies this far south (tools/build-platform-layout.py)
const W = ([x0, y0, x1, y1, style, gaps, extra]) => ({ x0, y0, x1, y1, style, gaps, ...extra });
const HALL = ['gen_w', 'gen_e'];

// the hatches in the north-east leg: under the platform ↔ the deck's landing
const HATCH = (x, y, elev) => ({ x, y, elev, view: 'tp_door_a', face: 'left', w: 35.4, h: 73.5, rot: 0, frame: 0xa88a2e }); // (a safety-yellow frame: seen against the dark leg)
const STAIRS = [
  { id: 'u_up', area: 'under', door: HATCH(2110, UY + 51.5, 60), out: [2110, UY + 104, PI / 2], to: 'd_down', forward: true, leads: ['deck'] },
  { id: 'd_down', area: 'deck', door: HATCH(1925, 201.5, 66), out: [1925, 262, PI / 2], to: 'u_up', down: true, leads: ['under'] },
];
const doorSpot = (s) => ({ id: `door_${s.id}`, kind: 'door', stairs: s.id, x: s.door.x, y: s.door.y, elev: s.door.elev, view: s.door.view, face: s.door.face, w: s.door.w, h: s.door.h, rot: s.door.rot, frame: s.door.frame, label: s.down ? 'hud.goDown' : 'hud.goUp' });

// the four charges on the legs (the two north ones up on the raised walkway / the landing)
const CHARGES = [[1962, 236, 66], [338, 236, 66], [336, 1366, 0], [1964, 1366, 0]]; // (D216: the fourth by its own leg — it lay 145 off it)
// D216 (user: "the charge must sit right on its thing"): each charge on its leg's head (the column's cap at 70 — just
// over the upper deck, chest-high over the lower one; the side towards the deck), 40 in from its middle
const LEG_AT = [[1925, 144], [375, 144], [375, 1462], [1925, 1462]];
const legMount = (x, y, elev, i) => { const [cx, cy] = LEG_AT[i], a = Math.atan2(y - cy, x - cx); return [Math.round(cx + Math.cos(a) * 40), Math.round(cy + Math.sin(a) * 40), 70 - elev, Math.round(a * 1000) / 1000, 0]; };
// Elliot's cameras (dead once the generator is cut): the catwalks' two, the deck's two
const CAM = (x, y, face, sweep, period, during, range = 300, fov = 55) => ({ kind: 'camera', x, y, h: 80, face, sweep, period, range, fov, spot: 1.1, during });
const STORM_LIGHT = { hemi: 0.72, key: 0.74, exposure: 1.08, sky: 0x8fa3c4, ground: 0x15181d, sun: 0xb8c6e0, background: 0x030406, sunDir: [-320, 480, 260] };

export const PLATFORM = {
  id: 'platform',
  nameKey: 'level.platform.name',
  descKey: 'level.platform.desc',
  location: 'platform',
  requires: 'lab',
  preview: 'assets/ui/previews/platform.webp',
  width: 2300,
  height: 4300,
  wallHeight: 78,
  wallThickness: 20,
  doorHeight: 66, doorCasing: { max: 110, mat: 'frameSteel' }, // (user: "every doorway — its frame, realistic": the cladding's steel door frames, the wall over each doorway (D216))
  outdoor: true,
  playerSpawn: { x: 520, y: UY + 1085, angle: PI }, // on the pontoon
  menuModes: ['mission'],
  modes: { mission: {} },
  loadout: { weapons: ['pistol_sd', 'rifle'], grenades: { frag: 2 } },
  enemyTypes: ['shadow', 'shadowMarksman'],
  indoor: { zones: HALL },
  ambience: { rain: true },
  sounds: ['rainLoop'],
  lighting: STORM_LIGHT,
  outside: 'tp_sea',
  // each area its own picture; the sea far below the deck, close under the catwalks
  scenes: { inside: [], outY: { deck: -150, under: -40 } },
  stairs: STAIRS,
  spriteWalls: { rail: 'tp_guardrail' },
  // the storm: a flash every 8–15 s — for half a second the guards see twice as far; the rain halves every noise
  storm: { first: 6, every: [8, 15], flash: 0.5, sight: 2, noise: 0.5 },
  // the generator cut: the picture's dark, the guards see half as far (their torches on), the cameras dead
  dark: { when: 'lightsOut', level: 0.45, sight: 0.55 }, // (D212, the UX review: at 0.6 the hero was lost on the black deck)
  hazards: {
    // the sea over the open south-east deck (the rail's gap): in from the south; a container's / the tarp's lee saves
    waves: [{ rect: [1110, 1060, 1850, 1400], every: 16, warn: 2.4, sweep: 1.4, damage: 18, push: [0, -1], first: 9 }],
    // the pump station's valves: across the ways round it
    steam: [
      { x: 1594, y: 770, angle: 0, len: 200, width: 44, on: 1.6, off: 3.2, phase: 0, dps: 26 },
      { x: 1366, y: 840, angle: PI, len: 200, width: 44, on: 1.6, off: 3.2, phase: 2.4, dps: 26 },
      { x: 1480, y: 732, angle: -PI / 2, len: 150, width: 44, on: 1.4, off: 3.6, phase: 1.2, dps: 26 },
    ],
  },
  // the deck's steel hull over the sea (render only), the pontoon's float
  blocks: [
    { rect: [300, 200, 2000, 1400], h: -0.5, wall: 'tp_steel', roof: 'flat', top: 'tp_deck', lip: false },
    { rect: [330, UY + 1020, 650, UY + 1150], h: -30.5, wall: 'tp_corroded', roof: 'flat', top: 'tp_checker', lip: false },
  ],

  zones: PLATFORM_ZONES.map((z) => ({ light: 'dark', wallLights: false, ...z })),
  walls: PLATFORM_WALLS.map(W),
  doors: [],
  openings: PLATFORM_OPENINGS,
  props: PLATFORM_PROPS,

  decals: [
    { t: 'hazard', x: 690, y: 716, w: 70, d: 18 }, { t: 'hazard', x: 1047, y: 576, w: 50, d: 16 },
    // the steam valves' reach marked on the deck (hazard paint), the edge the sea comes over
    { t: 'hazard', x: 1694, y: 770, w: 200, d: 40 }, { t: 'hazard', x: 1266, y: 840, w: 200, d: 40 }, { t: 'hazard', x: 1480, y: 657, w: 150, d: 40, r: PI / 2 },
    { t: 'hazard', x: 1375, y: 1390, w: 530, d: 14 },
  ],
  lights: [
    // the hall's own light; the red glow at the legs
    { x: 735, y: 420, kind: 'ceiling', sx: 1.8, sz: 1.4 }, { x: 1045, y: 380, kind: 'dim', sx: 0.8, sz: 1.2 },
    // (D212, the QA: a pool is drawn on the ground — under a raised landing it hung over the sea: only the deck-level ones)
    { x: 375, y: 1330, kind: 'red', sx: 0.9, sz: 0.9 }, { x: 1925, y: 1330, kind: 'red', sx: 0.9, sz: 0.9 }, { x: 380, y: UY + 160, kind: 'red', sx: 0.8, sz: 0.8 },
  ],

  enemies: [
    // --- under the platform (3): the loop's walker (round the two catwalks), the east pad's watch, the west walkway's
    { type: 'shadow', x: 880, y: UY + 375, angle: 0, patrol: [[880, UY + 375, 2.5, PI], [1700, UY + 395, 3, PI / 2], [1700, UY + 575, 2.5, 0], [880, UY + 595, 3, -PI / 2]] },
    { type: 'shadow', x: 1890, y: UY + 395, angle: PI, patrol: [[1890, UY + 395, 4, PI], [2020, UY + 395, 3.5, 0]] },
    { type: 'shadow', x: 380, y: UY + 180, angle: PI / 2, patrol: [[380, UY + 180, 4, PI / 2], [380, UY + 380, 3, -PI / 2]] },
    // --- the deck (6): the yard's walker, the pump station's (its west side), the two of the open deck, the hall's
    // door watch, the man inside it
    { type: 'shadow', x: 1300, y: 470, angle: 0, patrol: [[1300, 470, 3, PI / 2], [1640, 490, 3, PI]] },
    { type: 'shadow', x: 1140, y: 640, angle: PI / 2, patrol: [[1140, 640, 3, PI], [1140, 990, 3, 0]] }, // (D212: clear of the west valve's jet)
    { type: 'shadow', x: 560, y: 960, angle: 0, patrol: [[560, 960, 3.5, -PI / 2], [1000, 960, 3.5, PI / 2]] },
    { type: 'shadowMarksman', x: 1925, y: 900, angle: PI, patrol: [[1925, 900, 4, PI], [1925, 1300, 4, PI]] }, // (D212: on the east walkway — off the deck the sea washes)
    { type: 'shadow', x: 700, y: 1260, angle: -PI / 2, patrol: [[700, 1260, 4, -PI / 2], [1000, 1280, 3, 0]] },
    { type: 'shadow', x: 730, y: 600, angle: PI }, // (D212: side on to both doors — the south one was a trap: a camera over it and his eyes on it)
  ],
  searchlights: [
    // (D212: each on its mast / its arm on a wall — tools/build-platform-layout.py)
    CAM(536, UY + 346, PI / 4, 0.55, 7, ['under']), CAM(1576, UY + 346, PI * 0.3, 0.6, 8, ['under']),
    CAM(752, 714, PI / 2, 0.6, 7, ['sneak']), CAM(1124, 232, PI * 0.25, 0.55, 8, ['sneak']),
  ],
  pickups: [
    ...STAIRS.map(doorSpot),
    { id: 'switch', kind: 'inspect', task: 'genny', x: 705, y: 246, h: 44, label: 'hud.switchOff', dormant: true },
    ...CHARGES.map(([x, y, elev], i) => ({ id: `leg${i}`, kind: 'plant', task: 'defuse', x, y, elev, h: 40, ch: 0, mount: legMount(x, y, elev, i), hold: 3, armed: true, label: 'hud.defuse', dormant: true })),
    { id: 'ammo_pad', kind: 'crate', item: 'ammo', count: 2, x: 1600, y: UY + 560 },
    { id: 'ammo_gen', kind: 'crate', item: 'ammo', count: 2, x: 1060, y: 250 },
    { id: 'ammo_yard', kind: 'crate', item: 'ammo', count: 2, x: 1780, y: 250 },
    { id: 'grenades_mid', kind: 'crate', item: 'grenades', count: 2, x: 500, y: 760 },
  ],
  // seen — the alarm: with `noAlarm` the level is lost at once; later (the charges) it only brings more of them
  alarm: { radio: 3, first: 4, every: [9, 13], group: [1, 2], maxAlive: 3, types: ['shadow'], from: { yard: { x: 1780, y: 520 }, south: { x: 520, y: 1340 } }, during: [] },

  objectives: [
    {
      id: 'under', type: 'reach', room: ['d_nel', 'd_nes', 'd_e'], noAlarm: true, alarmFail: 'platformSeen', textKey: 'obj.pf.under', target: [2110, UY + 60], done: 'onDeck',
      // (D213: the pointer along the catwalks — not straight over the water)
      way: [[380, UY + 1060], [380, UY + 465], [560, UY + 465], [720, UY + 375], [1700, UY + 375], [1900, UY + 395], [2110, UY + 395], [2110, UY + 110]],
      say: [[1.5, 'handler', 'radio.pf.storm'], [14, 'elliot', 'radio.pf.e0']],
    },
    {
      id: 'sneak', type: 'reach', room: HALL, noAlarm: true, alarmFail: 'platformSeen', textKey: 'obj.pf.sneak', target: [1047, 560], done: 'inGen',
      say: [[1.2, 'handler', 'radio.pf.deck'], [9, 'elliot', 'radio.pf.e1']],
    },
    { id: 'genny', type: 'inspect', textKey: 'obj.pf.genny', gives: 'lightsOut', done: 'gennyOff', say: [[0.6, 'handler', 'radio.pf.genny']] },
    {
      id: 'defuse', type: 'plant', timer: 180, timerFail: 'platformLost', blast: CHARGES.map(([x, y]) => [x, y]),
      textKey: 'obj.pf.defuse', done: 'defused',
      say: [[0.8, 'handler', 'radio.pf.legs'], [7, 'elliot', 'radio.pf.e2'], [60, 'elliot', 'radio.pf.e3']],
      spawn: [
        { type: 'shadow', x: 1780, y: 520, angle: PI, hunt: true, delay: 5 }, { type: 'shadow', x: 520, y: 1340, angle: 0, hunt: true, delay: 14 },
        { type: 'shadowMarksman', x: 1780, y: 1300, angle: PI, hunt: true, delay: 40 }, { type: 'shadow', x: 1200, y: 300, angle: PI / 2, hunt: true, delay: 75 },
      ],
    },
    { id: 'exit', textKey: 'obj.pf.exit', target: 'exit', say: [[0.6, 'hero', 'radio.pf.k1']] },
  ],
  exit: { rect: [320, 205, 430, 300], x: 375, y: 250 },
};
