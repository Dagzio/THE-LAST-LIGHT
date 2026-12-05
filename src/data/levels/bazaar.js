// D176 — Istanbul, level 6 "The Grand Bazaar" (STORY_DESIGN_D133.md §6, III). Laid out from the user's references and
// the catalogue's own placement of them (props and walls: bazaar.props.js, tools/build-bazaar-layout.py):
//   L06-1 — the covered bazaar at sunset: the street and the gate (the start), the court with the small fountain, the
//   north arcade of shops, the square with the great fountain, the lanes of stalls between the halls, the café court,
//   the east lane and the stair down at the far corner;
//   L06-2 — the Byzantine cistern under it (its own floor: the stairs between them — level.stairs): a forest of columns
//   in ankle-deep water, the wooden walkways along its walls, the stone platform in the middle, the iron grating to the
//   pump room and on to the stair up at the far end (the way out).
// Section 1 (the bazaar): [СЛЕЖКА] follow Sokol, Corvin's courier, at 6–15 m, out of his eyes (he looks back now and
// then; the passers-by hide the hero), the courier's lookouts — the alarm loses him → he goes down the stairs.
// Section 2 (the cistern): [СЦЕНА] Sokol dead, the same token; his phone — the last call from Lyra's line → [ЗВОНОК] Kane
// cuts her off → [ЗАСАДА В ТЕМНОТЕ] torches in the dark, the water talks under his feet; the walkways are quiet — out by
// the far stair.
import { BAZAAR_PROPS, BAZAAR_WALLS, BAZAAR_SOLIDS } from './bazaar.props.js';

const PI = Math.PI;
const W = ([x0, y0, x1, y1, style, gaps]) => ({ x0, y0, x1, y1, style, gaps });

// --- the bazaar (area 'bazaar'): its lanes and courts; the camera a little further out (the courier on the screen)
const BZ = { area: 'bazaar', light: 'day', wallLights: false, zoom: 1.22, zoomTouch: 1.38 };
const bz = (id, rect, floor = 'bz_flag', extra = {}) => ({ id, rect, floor, ...BZ, ...extra });
// --- the cistern (area 'cistern'): the water everywhere but the walkways (blocks: drawn over it), the pump room
const CS = { area: 'cistern', light: 'dark', wallLights: false };
const cs = (id, rect, floor = 'cs_water', extra = {}) => ({ id, rect, floor, ...CS, ...extra });
const CISTERN_ZONES = ['c_w', 'c_m', 'c_e', 'c_f', 'c_ne', 'c_pump', 'c_se'];

// the halls' masses (render: walls inside their collision walls, their terracotta roofs), the city round the bazaar
const HALL = (rect) => ({ rect, h: 95.5, wall: 'bz_ashlar', roof: 'flat', top: 'bz_roof', lip: false });
const CITY = (rect, h = 112) => ({ rect, h, wall: 'bz_stucco', roof: 'flat', top: 'bz_roof' });
// the walkways over the water: wooden decks, iron grating, stone landings (render: low slabs; walked on — dry)
const DECK = (rect) => ({ rect, h: 6, wall: 'cs_wood', roof: 'flat', top: 'cs_planks', lip: false });
const GRATE = (rect) => ({ rect, h: 5, wall: 'cs_steel', roof: 'flat', top: 'cs_grating', lip: false });
const LANDING = (rect) => ({ rect, h: 8, wall: 'cistern', roof: 'flat', top: 'cs_stone', lip: false });
const DECKS = [[205, 2585, 290, 3600], [290, 2585, 2231, 2665], [290, 3515, 1225, 3595]];
const GRATES = [[1525, 3440, 1630, 3520], [1630, 3200, 1710, 3520], [1710, 3200, 2135, 3280], [2135, 2780, 2215, 3280],
  [2215, 2780, 2380, 2850], [2380, 2665, 2440, 2850], [1380, 3597, 1450, 3690], [1365, 3690, 2520, 3765], [2430, 3383, 2505, 3690]];
const LANDINGS = [[1225, 3373, 1525, 3597], [2231, 2420, 2600, 2665], [10, 3600, 300, 3940]];

// the stairs between the floors: the bazaar's flight down (north, at the east lane's top) → the cistern's south-west
// landing (its door on the south wall)
const STAIRS = [
  { id: 'b_down', area: 'bazaar', door: { x: 2690, y: 10.75, elev: -60, view: 'ib_service_door_closed' }, out: [2690, 60, PI / 2], to: 'c_up', down: true, forward: true, leads: ['cistern'] },
  { id: 'c_up', area: 'cistern', door: { x: 110, y: 3939.25, elev: 8, view: 'ib_service_door_closed', rot: 2 }, out: [110, 3880, -PI / 2], to: 'b_down', leads: ['bazaar'] },
];
const doorSpot = (s) => ({ id: `door_${s.id}`, kind: 'door', stairs: s.id, x: s.door.x, y: s.door.y, elev: s.door.elev, view: s.door.view, rot: s.door.rot || 0, label: s.down ? 'hud.goDown' : 'hud.goUp' });

/** The passers-by: [type, x, y, look, patrol?] — they stand in twos and threes (a walker goes his round), hide when it starts. */
const PASSERS = [
  // the north-west court, round its fountain (the courier stops there and looks back)
  ['passerA', 300, 430, -PI / 2], ['passerB', 345, 445, -PI / 2 - 0.5], ['passerC', 430, 400, PI],
  // the north arcade, at the shops
  ['passerB', 1010, 290, -PI / 2], ['passerA', 1050, 300, -PI / 2 - 0.4],
  // the square, round the great fountain
  ['passerC', 1400, 640, 0.3], ['passerA', 1440, 610, PI + 0.4], ['passerB', 1820, 790, -PI / 2],
  // the café court
  ['passerA', 2330, 1180, PI], ['passerC', 2190, 1240, 0],
  // walkers: the middle lane, the east lane
  ['passerB', 700, 950, 0, [[700, 950, 2, 0], [1866, 990, 3, PI]]], ['passerC', 2660, 700, PI / 2, [[2660, 700, 2, PI / 2], [2660, 1380, 3, -PI / 2]]],
];
const HIDE = [[120, 140], [760, 120], [1310, 640], [2300, 900], [700, 1300], [2700, 500]]; // (behind stalls and pillars)
const nearestHide = (x, y) => HIDE.reduce((b, h) => (Math.hypot(h[0] - x, h[1] - y) < Math.hypot(b[0] - x, b[1] - y) ? h : b));

// Sokol's way through the bazaar: [x, y, wait s, look] — a look back at the court's fountain, at a shop, at the square,
// at the café, a last one at the top of the stair; then down the steps to the door
const ROUTE = [
  [180, 1120, 0], [180, 700, 0], [190, 440, 0], [300, 300, 3.5, PI / 2], [560, 320, 0], [820, 250, 0], [1240, 285, 4, -PI / 2],
  [1700, 280, 0], [1720, 600, 3, PI], [1800, 920, 0], [2250, 1100, 5, PI], [2650, 1100, 0], [2650, 450, 0],
  [2690, 250, 2.5, PI / 2], [2690, 40, 0],
];

const COLUMN_LAMPS = BAZAAR_PROPS.filter((p) => p.type === 'ib_cistern_column').filter((_, i) => i % 2 === 0)
  .map((p) => ({ x: p.x, y: p.y + 14, kind: 'lamp', sx: 1.15, sz: 1.05 }));

export const BAZAAR = {
  id: 'bazaar',
  nameKey: 'level.bazaar.name',
  descKey: 'level.bazaar.desc',
  location: 'istanbul',
  requires: 'mansion',
  preview: 'assets/ui/previews/bazaar.webp',
  width: 2800,
  height: 3960,
  wallHeight: 96,
  wallThickness: 20,
  outdoor: true,
  playerSpawn: { x: 275, y: 1720, angle: -PI / 2 }, // in the street, at the bazaar's gate
  menuModes: ['mission'],
  modes: { mission: {} },
  loadout: { weapons: ['pistol_sd', 'smg'], grenades: { frag: 2 } },
  enemyTypes: ['courierMan', 'rifleman', 'courier', 'passerA', 'passerB', 'passerC'],
  sounds: [],
  // the bazaar at sunset (warm, long light); the cistern under it — near dark (its few lamps)
  lighting: { hemi: 0.95, key: 1.05, exposure: 1.0, sky: 0xffdcb0, ground: 0x4a3426, sun: 0xffc27e, background: 0x140d08 },
  areaLighting: { cistern: { hemi: 0.5, key: 0.3, exposure: 0.98, sky: 0x6a7a90, ground: 0x0c0e12, sun: 0x9aaac4, background: 0x010203 } },
  water: { rects: [[0, 2410, 2258, 3950], [2258, 2410, 2700, 2905], [2258, 3383, 2700, 3950]], dry: [...DECKS, ...GRATES, ...LANDINGS] },
  stairs: STAIRS,
  blocks: [
    HALL([369, 479, 1143, 651]), HALL([603, 1035, 1989, 1131]), HALL([2007, 345, 2493, 551]),
    HALL([2565, 9, 2611, 161]), HALL([2769, 9, 2791, 161]),
    CITY([-600, -600, 3400, -9]), CITY([-600, -9, -9, 2000]), CITY([2809, -9, 3400, 2000]), CITY([769, 1539, 2809, 2000], 104), CITY([-9, 1809, 769, 2000], 120),
    ...DECKS.map(DECK), ...GRATES.map(GRATE), ...LANDINGS.map(LANDING),
  ],

  zones: [
    // --- the bazaar
    bz('b_street', [0, 1530, 760, 1800], 'cobble', { light: 'dim' }),
    bz('b_sw', [0, 1026, 594, 1530]),
    bz('b_west', [0, 470, 360, 1026]),
    bz('b_nw', [0, 0, 630, 470], 'bz_rose'),
    bz('b_north', [630, 0, 2556, 336]),
    bz('b_carpet', [630, 336, 1152, 470]),
    bz('b_plaza', [1152, 336, 1998, 876], 'bz_rose'),
    bz('b_mid', [360, 660, 1152, 1026]),
    bz('b_mid2', [1152, 876, 1998, 1026]),
    bz('b_south', [594, 1140, 1998, 1530]),
    bz('b_se', [1998, 560, 2502, 1530], 'bz_tile'),
    bz('b_east', [2502, 336, 2800, 1530]),
    bz('b_stair', [2556, 170, 2800, 336]),
    bz('b_steps', [2620, 0, 2760, 170], 'bz_tile', { steps: { axis: 'y', from: -60, to: 0, n: 8 }, side: 'bz_ashlar' }),
    // --- the cistern
    cs('c_w', [0, 2410, 560, 3950]),
    cs('c_m', [560, 2410, 1120, 3950]),
    cs('c_e', [1120, 2410, 1660, 3950]),
    cs('c_f', [1660, 2410, 2258, 3950]),
    cs('c_ne', [2258, 2410, 2700, 2905]),
    cs('c_pump', [2258, 2905, 2700, 3383], 'cs_stone', { light: 'dim' }),
    cs('c_se', [2258, 3383, 2700, 3950]),
    cs('c_exit', [2440, 2310, 2550, 2410], 'cs_stone', { steps: { axis: 'y', from: 40, to: 0, n: 6 }, side: 'cistern' }),
  ],

  walls: [
    ...BAZAAR_WALLS.map(W),
    // the slots beside the flight down closed
    W([2556, 170, 2620, 170, 'bz_ashlar', []]), W([2760, 170, 2800, 170, 'bz_ashlar', []]),
  ],
  doors: [],
  openings: [
    // the bazaar
    { x: 275, y: 1530, zones: ['b_street', 'b_sw'] },
    { x: 180, y: 1026, zones: ['b_sw', 'b_west'] }, { x: 477, y: 1026, zones: ['b_sw', 'b_mid'] },
    { x: 180, y: 470, zones: ['b_west', 'b_nw'] }, { x: 360, y: 900, zones: ['b_west', 'b_mid'] },
    { x: 630, y: 283, zones: ['b_nw', 'b_north'] }, { x: 630, y: 400, zones: ['b_nw', 'b_carpet'] },
    { x: 890, y: 336, zones: ['b_north', 'b_carpet'] }, { x: 1575, y: 336, zones: ['b_north', 'b_plaza'] },
    { x: 1152, y: 403, zones: ['b_carpet', 'b_plaza'] }, { x: 1152, y: 768, zones: ['b_plaza', 'b_mid'] },
    { x: 1575, y: 876, zones: ['b_plaza', 'b_mid2'] }, { x: 1998, y: 718, zones: ['b_plaza', 'b_se'] },
    { x: 1152, y: 951, zones: ['b_mid', 'b_mid2'] }, { x: 1998, y: 951, zones: ['b_mid2', 'b_se'] },
    { x: 594, y: 1335, zones: ['b_sw', 'b_south'] }, { x: 1998, y: 1335, zones: ['b_south', 'b_se'] },
    { x: 2502, y: 1100, zones: ['b_se', 'b_east'] }, { x: 2502, y: 1430, zones: ['b_se', 'b_east'] },
    { x: 2556, y: 268, zones: ['b_north', 'b_stair'] }, { x: 2678, y: 336, zones: ['b_east', 'b_stair'] },
    { x: 2690, y: 170, zones: ['b_stair', 'b_steps'] },
    // the cistern (between the rows of columns)
    { x: 560, y: 2715, zones: ['c_w', 'c_m'] }, { x: 560, y: 3312, zones: ['c_w', 'c_m'] },
    { x: 1120, y: 2715, zones: ['c_m', 'c_e'] }, { x: 1120, y: 3312, zones: ['c_m', 'c_e'] },
    { x: 1660, y: 2715, zones: ['c_e', 'c_f'] }, { x: 1660, y: 3312, zones: ['c_e', 'c_f'] },
    { x: 2258, y: 2620, zones: ['c_f', 'c_ne'] }, { x: 2258, y: 3155, zones: ['c_f', 'c_pump'] }, { x: 2258, y: 3630, zones: ['c_f', 'c_se'] },
    { x: 2450, y: 2905, zones: ['c_ne', 'c_pump'] }, { x: 2465, y: 3383, zones: ['c_pump', 'c_se'] },
    { x: 2495, y: 2410, zones: ['c_ne', 'c_exit'] },
  ],

  props: [
    ...BAZAAR_PROPS,
    // the cistern's two shut doors of the pump room (its west one stands open: the gap); the stair's doors are drawn as
    // the stairs' own leaves
    { type: 'ib_service_door_closed', x: 2450, y: 2915.75, rot: 0 }, { type: 'ib_service_door_closed', x: 2465, y: 3372.25, rot: 2 },
  ],
  solids: BAZAAR_SOLIDS,

  decals: [{ t: 'dirt', x: 275, y: 1560, w: 140 }, { t: 'scuff', x: 1548, y: 880, w: 160 }, { t: 'scuff', x: 2690, y: 300, w: 110 }],
  // the cistern's few lamps over the water (besides its work lamps): a pool on the platform, at the pump room's door, at the far stair
  lights: [{ x: 1375, y: 3470, kind: 'lamp', sx: 1.3, sz: 1.2 }, { x: 2250, y: 3155, kind: 'lamp', sx: 0.9, sz: 0.9 }, { x: 2495, y: 2460, kind: 'lamp', sx: 1.1, sz: 1 },
    // the cistern's warm lamps at the feet of every other column (pools of light — the dark between them to sneak through)
    ...COLUMN_LAMPS],

  enemies: [
    // --- Sokol: his way through the bazaar (MissionTasks 'tail'); his body in the cistern (found there — section 2)
    { type: 'courier', x: 275, y: 1390, angle: -PI / 2, tag: 'sokol', tail: { route: ROUTE } }, // (seen through the gate at the start; his cone: the tail's eyes)
    { type: 'courier', x: 1360, y: 3470, angle: 2.6, dead: true, tag: 'body' },
    // --- the courier's lookouts (the alarm loses him): the court's corner, the north arcade, the east lane
    { type: 'courierMan', x: 90, y: 110, angle: 0.8, patrol: [[90, 110, 4, 0.8], [91, 110, 3, PI / 2]] },
    { type: 'courierMan', x: 2150, y: 300, angle: PI, patrol: [[2150, 300, 3, PI], [2400, 300, 3, PI]] },
    { type: 'courierMan', x: 2730, y: 760, angle: PI / 2, patrol: [[2730, 760, 3, PI / 2], [2730, 1380, 3, -PI / 2]] },
    // --- the passers-by
    ...PASSERS.map(([type, x, y, angle, patrol]) => ({ type, x, y, angle, patrol, noCone: true, civilian: { hide: nearestHide(x, y), hideFace: angle, calm: 10, near: 520 } })),
  ],

  pickups: [
    ...STAIRS.map(doorSpot),
    // the scene: Sokol's body (the token on his chest), his phone in the water by his hand
    { id: 'insp_token', kind: 'inspect', task: 'body', x: 1360, y: 3485, h: 12, dialogue: 'bz.token' },
    { id: 'insp_phone', kind: 'inspect', task: 'body', x: 1408, y: 3452, h: 10, dialogue: 'bz.phone' },
    { id: 'ammo_platform', kind: 'crate', item: 'ammo', count: 2, x: 1490, y: 3560 },
    { id: 'grenades_pump', kind: 'crate', item: 'grenades', count: 2, x: 2640, y: 3330 },
    { id: 'ammo_bazaar', kind: 'crate', item: 'ammo', count: 1, x: 120, y: 1290 },
  ],

  // the courier's lookouts radio the alarm (the tail lost — its restart)
  alarm: { radio: 3, first: 4, every: [8, 12], group: [1, 2], maxAlive: 3, types: ['courierMan'], from: { gate: { x: 275, y: 1700 } }, during: [] },

  objectives: [
    { id: 'tail', type: 'tail', tag: 'sokol', noAlarm: true, alarmFail: 'courierAlarm', goneTo: [-400, -400], textKey: 'obj.ist.tail', lostKey: 'obj.ist.tailLost', done: 'tailDone' }, // (its words: the level's start — LEVEL_DIALOGUES)
    { id: 'down', type: 'reach', room: CISTERN_ZONES, textKey: 'obj.ist.down', target: [2690, 40], done: 'inCistern', startDialogue: 'bz.down' },
    { id: 'body', type: 'inspect', textKey: 'obj.ist.body', target: [1375, 3470], done: 'bodySeen', startDialogue: 'bz.dark' },
    { id: 'call', type: 'call', dialogue: 'bz.call', comms: 'off', textKey: 'obj.ist.call', done: 'called' },
    {
      id: 'out', textKey: 'obj.ist.out', target: 'exit', startDialogue: 'bz.ambush',
      spawn: [
        // torches in the dark: along the north walkway, on the grating, at the pump room, wading the columns; one comes
        // down the stair behind him
        { type: 'rifleman', x: 2300, y: 2625, angle: PI, patrol: [[2300, 2625, 2, PI], [900, 2625, 2, 0]] },
        { type: 'courierMan', x: 1750, y: 3240, angle: 0, torch: true, patrol: [[1750, 3240, 2, 0], [2100, 3240, 2, PI]] },
        { type: 'courierMan', x: 2468, y: 3520, angle: -PI / 2, torch: true, patrol: [[2468, 3520, 2, -PI / 2], [2468, 3720, 2, PI / 2]] },
        { type: 'rifleman', x: 2420, y: 3150, angle: PI },
        { type: 'courierMan', x: 820, y: 2900, angle: PI / 2, torch: true, patrol: [[820, 2900, 2, PI / 2], [820, 3420, 2, -PI / 2]] },
        { type: 'rifleman', x: 110, y: 3880, angle: -PI / 2, hunt: true, delay: 9 },
      ],
    },
  ],
  exit: { rect: [2440, 2310, 2550, 2410], x: 2495, y: 2345 },
};
