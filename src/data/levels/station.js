// D185 — Istanbul, level 7 "The station" (STORY_DESIGN_D133.md §6, level 7). Laid out from the user's references and
// the objects of their catalogue (props and walls: station.props.js, tools/build-station-layout.py):
//   L07-1 — the station of the Last Light in the diplomatic quarter at night: the front street, the walled garden (the
//   fountain, hedged beds, cypresses, cameras on poles), the marble building's ground floor — the reception hall, the
//   offices on their corridors, the kitchen, the security room, the stair hall in the north-east (the way up);
//   L07-2 — seen from the back (turned 180°): the chief's floor (its own area north of the city: the stairs between) —
//   the radio room, the records, the chief's office with the safe behind a painting, the secretary's anteroom; the back
//   yard (its own area too — the visual audit: the camera looks north, the building's back must face it — laid as in
//   L07-2 mirrored across: the building's back with the garages, the generator, the fire escape along its north, the
//   back wall, the lane out under the boom and the guard booth along its south), the back street where Lyra waits in
//   the silver sedan.
// Section 1 (the garden and the ground floor): [СТЕЛС! без убийств] the guards are the department's own people — only
// knocked out (a kill: the failure); the cameras; the alarm: the failure → [ОБЫСК] the chief's terminal password in the
// offices. Section 2 (the chief's floor and the way out): [СЦЕНА] the access log (Lyra's line used from Vance's
// terminal), the safe — the photo of Vance and Elliot; the safe rings the alarm → [СТЕЛС! на тревоге] the guards search
// for Kane (more of them, wider eyes): seen — the failure; out by the service stair or the fire escape, the yard, the
// lane under the boom — Lyra's car.
import { STATION_PROPS, STATION_WALLS, STATION_SOLIDS, STATION_BEDS } from './station.props.js';
import { doorLeaves } from './placement.js';

const PI = Math.PI;
const W = ([x0, y0, x1, y1, style, gaps]) => ({ x0, y0, x1, y1, style, gaps });

/** A grid of rooms over an open area round its obstacles (rule 14: rooms and openings, no navmesh — as the mansion's garden). */
function gridZones(prefix, rect, nx, ny, blocks, floor, light, extra = {}, clear = 24) {
  const [x0, y0, x1, y1] = rect, cw = (x1 - x0) / nx, ch = (y1 - y0) / ny;
  const zones = [], openings = [];
  const id = (i, j) => `${prefix}${i}_${j}`;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    zones.push({ id: id(i, j), rect: [Math.round(x0 + i * cw), Math.round(y0 + j * ch), Math.round(x0 + (i + 1) * cw), Math.round(y0 + (j + 1) * ch)], floor, light, wallLights: false, ...extra });
  }
  const gap = (px, py) => { let d = Infinity; for (const [a, b, c, e] of blocks) { const dx = Math.max(a - px, 0, px - c), dy = Math.max(b - py, 0, py - e); d = Math.min(d, Math.hypot(dx, dy)); } return d; };
  const best = (pts) => { let m = null, md = clear; for (const p of pts) { const d = gap(p[0], p[1]); if (d > md) { md = d; m = p; } } return m; };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const zx0 = x0 + i * cw, zy0 = y0 + j * ch;
    if (i + 1 < nx) { const x = Math.round(zx0 + cw), p = best(Array.from({ length: 15 }, (_, k) => [x, Math.round(zy0 + ch * (k + 0.5) / 15)])); if (p) openings.push({ x: p[0], y: p[1], zones: [id(i, j), id(i + 1, j)] }); }
    if (j + 1 < ny) { const y = Math.round(zy0 + ch), p = best(Array.from({ length: 15 }, (_, k) => [Math.round(zx0 + cw * (k + 0.5) / 15), y])); if (p) openings.push({ x: p[0], y: p[1], zones: [id(i, j), id(i, j + 1)] }); }
  }
  return { zones, openings, id, at: (x, y) => id(Math.min(nx - 1, Math.max(0, Math.floor((x - x0) / cw))), Math.min(ny - 1, Math.max(0, Math.floor((y - y0) / ch)))) };
}

// the things that stand in the way in the open (the grids' openings round them): the beds, the fountain; in the yard the
// garages, the cars, the crates, the generator, the dumpsters, the booth
/**
 * D200 (the audit B — ST-05: the four garden lamp posts stood 14 off the façade under its sconces): two lamps to the
 * fountain plaza's north corners, the two at the wings gone (the sconces light there). (ST-10, the west camera on the
 * window's top: kept — moving it would change the first task's way past the cameras.)
 */
function fixGarden(props) {
  const out = [];
  for (const p of props) {
    if (gone(p)) continue; // (D203)
    // (D204, user: "the cameras turn with their cone, whole — no gaps": their pictures stood still; drawn now by
    // render3d/LevelFx.js — the pole / the bracket fixed, the head swivelling; the pole still collides)
    if (/^rs_camera_(pole|wall)$/.test(p.type)) { out.push({ ...p, drawn: false }); continue; }
    // (D200, tools/check-props.mjs: the yard's van parked askew collided as an unturned box — along it now; two palms sunk
    // into the hall's walls, a sconce and an alarm bell in doorways — off them)
    if (p.type === 'rs_van_white_off' && p.yaw) { out.push({ ...p, row: 30 }); continue; }
    if (p.type === 'rs_potted_palm' && p.y === 2110 && (p.x === 1072 || p.x === 1144)) { out.push({ ...p, x: p.x < 1100 ? 1078 : 1138 }); continue; }
    if (p.type === 'rs_interior_sconce_lit' && Math.abs(p.x - 1900) < 2 && Math.abs(p.y - 2371) < 2) { out.push({ ...p, x: 1850 }); continue; }
    if (p.type === 'rs_wall_alarm_off' && Math.abs(p.x - 380) < 2 && Math.abs(p.y - 447) < 2) { out.push({ ...p, x: 440 }); continue; }
    if (p.type === 'rs_garden_lamp_lit' && p.y === 2862) { if (p.x === 900) out.push({ ...p, x: 915, y: 2960 }); else if (p.x === 1260) out.push({ ...p, x: 1245, y: 2960 }); continue; }
    out.push(p);
  }
  return out;
}
// D203: the garden's three ways in — doors now (level.stairs): their gaps walled up, their open leaves gone
const SHUT = [[275, 2050, 275, 2838], [1966, 2050, 1966, 2838], [275, 2838, 1966, 2838]];
const shutDoors = (w) => (SHUT.some((q) => q[0] === w.x0 && q[1] === w.y0 && q[2] === w.x1 && q[3] === w.y1) ? { ...w, gaps: [] } : w);
const GONE = [['rs_service_door_open', 315, 2741.6], ['rs_entrance_door_open', 1008.4, 2881], ['rs_entrance_door_open', 1148.4, 2881]];
const gone = (p) => GONE.some(([t, x, y]) => p.type === t && Math.abs(p.x - x) < 1 && Math.abs(p.y - y) < 1);
/**
 * D203 (user: "remodel the offices — real offices, not 20 × 20 m with one desk in the middle; the rugs bigger where
 * they are, in their places; as much furniture as a real room has"): each office furnished as a diplomat's — its
 * desk on a big carpet with two chairs for visitors, its walls lined with bookcases, a corner to sit in (armchairs, a
 * leather sofa, a table, a lamp), plants in their pots, a bust, a globe bar; the hall's lounges and its benches; the
 * corridors' runners long. The desks (the password's places), the guards' ways and the doors kept where they were.
 * MOVE: [type, x, y] → its new fields (null — gone); ADD: new things.
 */
const FURNISH_MOVE = [
  ['rs_office_rug', 470, 2268, { type: 'rs_ottoman_carpet', y: 2246, w: 176, d: 118 }], ['rs_office_rug', 470, 2716, { type: 'rs_ottoman_carpet', y: 2698, w: 176, d: 118 }],
  ['rs_office_rug', 900, 2252, { type: 'rs_ottoman_carpet', x: 902, y: 2238, w: 180, d: 124 }], ['rs_office_rug', 1300, 2252, { type: 'rs_ottoman_carpet', y: 2238, w: 160, d: 118 }],
  ['rs_office_rug', 900, 2625, { type: 'rs_ottoman_carpet', y: 2628, w: 186, d: 124 }], ['rs_ottoman_carpet', 1340, 290, { w: 210, d: 150 }],
  ['rs_reception_armchair', 330, 2300, { x: 318, y: 2318 }], ['rs_round_side_table', 333, 2330, { x: 317, y: 2287 }], ['rs_desk_lamp_lit', 333, 2330, { x: 317, y: 2287 }],
  ...[[900, 2407], [1250, 2407], [1640, 2407], [1080, 2530], [1080, 2770]].map(([x, y]) => ['rs_reception_runner', x, y, { w: 170, d: 30 }]),
  ...[[662, 2160], [662, 2640]].map(([x, y]) => ['rs_reception_runner', x, y, { w: 190, d: 30 }]),
  ...[480, 820, 1160, 1500, 1840].map((x) => ['rs_reception_runner', x, 501, { w: 190, d: 30 }]),
];
const FURNISH_ADD = [
  // west office 1: the visitors' chairs, the bookcases either side, the sideboard under the print, a second armchair,
  // a palm, the bust, a lamp in the corner
  ['rs_desk_chair', 449, 2284, 2], ['rs_desk_chair', 491, 2284, 2], ['rs_bookcase', 398, 2066.5], ['rs_bookcase', 524, 2066.5],
  ['rs_office_sideboard', 602.5, 2150, 1], ['rs_documents', 602, 2140, 1, { elev: 27 }], ['rs_reception_armchair', 318, 2256, 3],
  ['rs_potted_palm', 596, 2082], ['rs_marble_bust', 302, 2092], ['rs_floor_lamp_lit', 300, 2342],
  // west office 3: the visitors', a corner of armchairs on its own carpet, two more bookcases, a palm, a lamp
  ['rs_desk_chair', 449, 2734, 2], ['rs_desk_chair', 491, 2734, 2], ['rs_ottoman_carpet', 470, 2590, 0, { w: 140, d: 92 }],
  ['rs_reception_armchair', 426, 2590, 3], ['rs_reception_armchair', 514, 2590, 1], ['rs_round_coffee_table', 470, 2590], ['rs_cup_saucer', 470, 2589, 0, { elev: 13.8 }],
  ['rs_bookcase', 291.5, 2655, 3], ['rs_bookcase', 291.5, 2693, 3], ['rs_potted_palm', 598, 2815], ['rs_floor_lamp_lit', 598, 2640],
  // office A: two more bookcases, a leather sofa on the east wall with its table, a lamp, a palm, the bust
  ['rs_bookcase', 760, 2066.5], ['rs_bookcase', 940, 2066.5], ['em_leather_sofa', 1031.5, 2236, 1], ['rs_round_coffee_table', 995, 2236],
  ['rs_floor_lamp_lit', 1036, 2186], ['rs_potted_palm', 1030, 2332], ['rs_marble_bust', 736, 2334],
  // office B: a bookcase, an armchair and its table by the west wall, the globe bar, a palm
  ['rs_bookcase', 1340, 2066.5], ['rs_reception_armchair', 1184, 2300, 3], ['rs_round_side_table', 1184, 2332], ['rs_desk_lamp_lit', 1184, 2332, 0, { elev: 18.6 }],
  ['em_globe_bar_open', 1186, 2200], ['rs_potted_palm', 1425, 2082],
  // the hall: the leather benches along the front either side of the door, the south-east corner to sit in
  ['em_leather_sofa', 880, 2813.5, 2], ['em_leather_sofa', 1280, 2813.5, 2], ['rs_ottoman_carpet', 1362, 2760, 0, { w: 130, d: 70 }],
  ['rs_round_coffee_table', 1362, 2760], ['rs_reception_armchair', 1324, 2760, 3],
  // the chief's office: two more bookcases, a leather sofa on its west wall
  ['rs_bookcase', 1210, 96.5], ['rs_bookcase', 1410, 96.5], ['em_leather_sofa', 1134.5, 330, 3],
].map(([type, x, y, rot = 0, extra = {}]) => ({ type, x, y, ...(rot ? { rot } : {}), ...extra }));
/**
 * D203 (user: the doors in their frames, not slabs across the rooms): each doorway's open door — two leaves (a 60-wide
 * picture lay across half the room) hinged at its jambs and swung back against the wall on `side` (+1 east / south,
 * −1 west / north), 160° from shut: they read as doors folded back, the opening clear. [axis of the wall, its line, gap]
 */
// ([first jamb's leaf, second's] — its angle from shut, °: 160 folded back on the wall, 90 standing open where folding
// back would put it into the next wall)
const LEAVES = [
  ['y', 620, 2280, 2345, -1, [160, 90]], ['y', 620, 2520, 2590, -1], ['x', 2360, 815, 875, -1], ['x', 2360, 1360, 1415, -1, [160, 90]],
  ['x', 2360, 1480, 1540, -1, [90, 160]], ['y', 1850, 2250, 2310, -1], ['y', 1543, 2720, 2790, 1, null, 'rs_service_door_open'],
];
const OLD_LEAVES = new Set(['rs_office_door_open', 'rs_service_door_open']);
function furnish(props) {
  const out = [];
  for (const p of props) {
    const m = FURNISH_MOVE.find(([t, x, y]) => p.type === t && Math.abs(p.x - x) < 1 && Math.abs(p.y - y) < 1);
    if (!m) { out.push(p); continue; }
    if (m[3]) out.push({ ...p, ...m[3] });
  }
  return [...out.filter((p) => !OLD_LEAVES.has(p.type)), ...FURNISH_ADD, ...doorLeaves(LEAVES, 'rs_office_door_open')];
}
const footOf = (types) => STATION_PROPS.filter((p) => types.includes(p.type)).map((p) => [p.x - 50, p.y - 50, p.x + 50, p.y + 50]);
const GARDEN = gridZones('g', [48, 2838, 2147, 3331], 6, 2, [...STATION_BEDS, ...STATION_SOLIDS], 'rs_paving', 'dark', { area: 'garden' });
const YARD_BLOCKS = [[1398, 1000, 1923, 1173], ...footOf(['rs_sedan_black_off', 'rs_van_white_off', 'rs_stacked_crates', 'rs_diesel_generator', 'rs_dumpster_closed', 'rs_guard_booth'])];
const YARD = gridZones('y', [275, 1000, 1966, 1576], 5, 2, YARD_BLOCKS, 'rs_asphalt', 'dark', { area: 'yard' });

// the ground floor's rooms (area 'ground': its warm light — areaLighting); the garden and the front street (area
// 'garden': the night's); the chief's floor's (area 'upper')
const G = { area: 'ground', wallLights: false };
const GD = { area: 'garden', wallLights: false };
const U = { area: 'upper', wallLights: false };
const g = (id, rect, floor, light = 'warm', extra = {}) => ({ id, rect, floor, light, ...G, ...extra });
const u = (id, rect, floor, light = 'warm', extra = {}) => ({ id, rect, floor, light, ...U, ...extra });
const GROUND_ROOMS = ['w1', 'w2', 'w3', 'wc', 'oa', 'np', 'ob', 'ki', 'ne', 'ne_stair', 'nc', 'hall', 'ec', 'sec'];
const UPPER_ROOMS = ['u_svc', 'u_svc_stair', 'u_rr', 'u_rc', 'u_ch', 'u_sc', 'u_ms_a', 'u_ms_b', 'u_main_stair', 'u_co'];

// the stairs between the floors (doors, level.stairs): the ground floor's flight up (the stair hall) ↔ the chief's
// floor's main stair; its service stair ↔ the yard's back door; the radio room's balcony ↔ the fire escape's foot.
// D203 (user: "the offices' building its own zone with its roof — its door closed: E at it, the street gone; and in
// front of the doors a plain way, no flight of steps under a door"): the stair halls level (the flights gone — the
// doors at their floors' level), every door in a wooden casing; the garden and the ground floor joined by their three
// doors (the front's double door, the side doors west and east) — through each: the fade, out of its twin
const DOOR = (x, y, rot, view = 'rs_office_door_closed', extra = {}) => ({ x, y, elev: 0, view, rot, frame: 0x3b2618, ...extra });
const FRONT = { w: 64, h: 80, double: true, frame: 0x6e5a44 };
const STAIRS = [
  { id: 'g_up', area: 'ground', door: DOOR(1908, 2060.75, 0), out: [1908, 2225, PI / 2], to: 'u_down', leads: ['upper', 'yard'] }, // (from the garden: the stairs are reached on foot — no flight leads there)
  { id: 'u_down', area: 'upper', door: DOOR(1921, 90.75, 0), out: [1921, 285, PI / 2], to: 'g_up', leads: ['ground', 'garden'] },
  { id: 'u_svc', area: 'upper', door: DOOR(347, 90.75, 0, 'rs_service_door_closed'), out: [347, 285, PI / 2], to: 'y_back', leads: ['yard'], forward: true },
  { id: 'y_back', area: 'yard', door: { x: 440, y: 1010.75, elev: 6, view: 'rs_service_door_closed', frame: 0x4a4038 }, out: [540, 1100, PI / 2], // (D187: off the yard camera's sweep)
    to: 'u_svc', leads: ['upper', 'ground', 'garden'] },
  { id: 'u_fire', area: 'upper', door: DOOR(705, 90.75, 0, 'rs_service_door_closed'), out: [705, 130, PI / 2], to: 'y_fire', leads: ['yard'] },
  // (the fire escape's foot: its door up on the balcony — E under its flights)
  { id: 'y_fire', area: 'yard', door: { x: 700, y: 1010.75, elev: 120, view: 'rs_service_door_closed' }, out: [770, 1068, PI / 2], to: 'u_fire', leads: ['upper', 'ground', 'garden'] },
  // D203: the garden ↔ the ground floor
  { id: 'g_front', walk: true, area: 'ground', door: DOOR(1080, 2827.25, 2, 'rs_office_door_closed', FRONT), out: [1080, 2772, -PI / 2], to: 'f_front', leads: ['garden'], label: 'hud.goOut' },
  { id: 'f_front', walk: true, area: 'garden', door: DOOR(1080, 2848.75, 0, 'rs_office_door_closed', FRONT), out: [1080, 2904, PI / 2], to: 'g_front', leads: ['ground', 'upper', 'yard'], label: 'hud.goIn' },
  { id: 'g_west', walk: true, area: 'ground', door: DOOR(285.75, 2775, 3, 'rs_service_door_closed'), out: [335, 2775, 0], to: 'f_west', label: 'hud.goOut' },
  { id: 'f_west', walk: true, area: 'garden', door: DOOR(264.25, 2775, 1, 'rs_service_door_closed'), out: [214, 2775, PI], to: 'g_west', label: 'hud.goIn' },
  { id: 'g_east', walk: true, area: 'ground', door: DOOR(1955.25, 2265, 1, 'rs_service_door_closed'), out: [1905, 2265, PI], to: 'f_east', label: 'hud.goOut' },
  { id: 'f_east', walk: true, area: 'garden', door: DOOR(1976.75, 2265, 3, 'rs_service_door_closed'), out: [2027, 2265, 0], to: 'g_east', label: 'hud.goIn' },
];
const doorSpot = (s) => ({ id: `door_${s.id}`, kind: 'door', stairs: s.id, x: s.door.x, y: s.door.y, elev: s.door.elev, view: s.door.view, rot: s.door.rot || 0, w: s.door.w, h: s.door.h, double: s.door.double, frame: s.door.frame, label: s.label || (s.door.elev < 0 || s.area === 'upper' ? 'hud.goDown' : 'hud.goUp') });

// (D203: the stair halls level — the door at the end of each; the flights under the doors gone)
const Z_G_STAIR = g('ne_stair', [1850, 2050, 1966, 2200], 'rs_blocks', 'dim');
const Z_U_SVC = u('u_svc_stair', [275, 80, 420, 250], 'rs_blocks', 'dim');
const Z_U_MAIN = u('u_main_stair', [1876, 80, 1966, 250], 'rs_blocks', 'dim');

// the city round the station: rooftops across the back street, either side of the garden and the yard, south of the
// front street; round the chief's floor (its surroundings — the city at night)
const CITY = (rect, h = 112) => { const w = rect[2] - rect[0], d = rect[3] - rect[1]; return { rect, h, wall: 'bz_stucco', roof: 'gable', ridge: w >= d ? 'x' : 'y', rise: Math.min(80, Math.min(w, d) / 4), tiles: 'bz_tiles' }; };
// D199 (user: "make the road's lamps realistic — where they stand and where their light comes from"): street lights on the
// garden's pavement by the kerb (behind the bollards), their arms out over the road, the light under their heads
const STREET_LIGHTS = [130, 610, 1110, 1560, 2010].map((x) => ({ type: 'street_light', x, y: 3408, rot: 0 }));
const SLAB = (rect, h, top) => ({ rect, h, wall: 'rs_marble', roof: 'flat', top, lip: false });

// the cameras (systems/Searchlights.js kind 'camera'): [x, y, mount height, facing, sweep ± (rad), period s]
const CAM = (x, y, face, sweep, period, during, h = 80, range = 270, fov = 52) => ({ kind: 'camera', x, y, h, face, sweep, period, range, fov, spot: 1.1, during });
const ZONE1 = ['enter', 'password'];

export const STATION = {
  id: 'station',
  nameKey: 'level.station.name',
  descKey: 'level.station.desc',
  location: 'istanbul',
  requires: 'bazaar',
  preview: 'assets/ui/previews/station.webp',
  width: 2200,
  height: 3600,
  wallHeight: 96,
  wallThickness: 20,
  outdoor: true,
  noKill: 'agentKilled', // [СТЕЛС! без убийств] the department's own people: a kill (not a knock-out) — the failure
  playerSpawn: { x: 373, y: 3470, angle: -PI / 2 }, // in the front street, at the garden's gate
  menuModes: ['mission'],
  modes: { mission: {} },
  loadout: { weapons: ['pistol_sd'], grenades: { frag: 0 } },
  enemyTypes: ['stationAgent', 'tacticalAgent'],
  sounds: [],
  outside: 'cobble', // D199 (user: the street's empty black stretch at the start — the road goes on past the map's edges)
  indoor: { areas: ['upper'], zones: GROUND_ROOMS },
  // D191 (the audit against the references: the garden and the yard stood cold blue-grey — the night there is lit warm by
  // lamps on pale stone): a softer, less blue night; warm lamps along the front, the garden's wall, the garages
  // (the ground's colour is the stone's own bounce onto the walls' faces: they stood dark)
  // D199 (user: the light by the time of the story — night darker, dusk / sunset a little darker and warm, rain darker; indoors the lamps keep theirs, the rest darker): night (the user: more dark)
  lighting: { hemi: 0.7, key: 0.42, exposure: 1.08, /* D203 (user: the night levels a little lighter) */ sky: 0x8a92ac, ground: 0x4a4036, sun: 0xb4c0da, background: 0x03050a, sunDir: [-300, 520, 220] },
  // D224 (the lighting audit L4: the key too weak for shadows — the rooms flat): indoors a near-vertical key from the
  // ceiling (short soft shadows under the furniture and the people), the fill −10 %
  areaLighting: {
    ground: { hemi: 0.56, key: 0.28, exposure: 1.04, sky: 0xffe2c2, ground: 0xa88a66, sun: 0xffd8b0, background: 0x04060a, sunDir: [-60, 900, 80] },
    upper: { hemi: 0.54, key: 0.26, exposure: 1.04, sky: 0xffe0bc, ground: 0xa08660, sun: 0xffd6a8, background: 0x020203, sunDir: [-60, 900, 80] },
    yard: { hemi: 0.7, key: 0.42, exposure: 1.08, sky: 0x8a90a8, ground: 0x3e3c3a, sun: 0xb4bcd4, background: 0x020306 },
  },
  stairs: STAIRS,
  // D203: each area its own picture (the hero's alone); from the street the house is its walls under its roof
  scenes: {
    inside: ['ground', 'upper'],
    shells: [{ rect: [275, 2050, 1966, 2838], rise: 74, ridge: 'x', tiles: 'bz_tiles', gable: 'rs_marble' }, { rect: [275, 80, 1966, 544], rise: 74, ridge: 'x', tiles: 'bz_tiles', gable: 'rs_marble' }],
  },
  doorHeight: 74, // D203: the walls go on over the doorways (their lintels), a wooden casing round each
  doorCasing: { max: 110 },
  blocks: [
    // the garden: its beds (lawn), the plaza's star tiles round the fountain, the lawn strips under the cypresses,
    // the entrance's apron; the hall's mosaic
    ...STATION_BEDS.map((r) => SLAB(r, 0.6, 'rs_lawn')),
    SLAB([976, 2981, 1186, 3191], 0.3, 'rs_star'), SLAB([48, 2050, 112, 3331], 0.6, 'rs_lawn'), SLAB([2084, 2050, 2147, 3331], 0.6, 'rs_lawn'),
    SLAB([945, 2838, 1215, 2872], 0.3, 'rs_marble'), SLAB([985, 2580, 1175, 2740], 0.2, 'rs_star'),
    // the yard: the loading dock at the service door; the closed garages' block (its roof); the station behind its back
    // wall (two storeys, its tiled roof)
    SLAB([366, 1010, 504, 1085], 6, 'rs_concrete'),
    { rect: [1529, 1010, 1913, 1163], h: 84, wall: 'rs_stone', roof: 'flat', top: 'rs_concrete', lip: false },
    { rect: [275, 760, 1966, 990], h: 150, wall: 'rs_back', roof: 'gable', ridge: 'x', rise: 60, tiles: 'bz_tiles' }, // (D191: its barred lit windows)
    // the city round the yard, the garden and the chief's floor (none on their open ground)
    CITY([-600, 560, 2800, 750], 150), CITY([-600, 750, 265, 1566]), CITY([1976, 750, 2800, 1566]), CITY([-600, 1566, 0, 1770]), CITY([2200, 1566, 2800, 1770]), /* (D200, the audit ST-09: the houses stood over the back street's walkable ends) */ CITY([-600, 1770, 2800, 2040], 112),
    CITY([-600, 2040, 40, 3340]), CITY([2156, 2040, 2800, 3340]), CITY([-600, 3610, 2800, 4200], 104),
    CITY([-600, -600, 2800, 60], 150), CITY([-600, 60, 262, 560], 150), CITY([1980, 60, 2800, 560], 150),
  ],

  zones: [
    // --- the ground floor
    g('w1', [275, 2050, 620, 2360], 'rs_walnut'), g('w2', [275, 2360, 620, 2470], 'rs_walnut', 'dim'), g('w3', [275, 2470, 620, 2838], 'rs_walnut'),
    g('wc', [620, 2050, 705, 2838], 'rs_blocks'), g('oa', [705, 2050, 1056, 2360], 'rs_walnut'), g('np', [1056, 2050, 1160, 2360], 'rs_blocks', 'dim'),
    g('ob', [1160, 2050, 1446, 2360], 'rs_walnut'), g('ki', [1446, 2050, 1850, 2360], 'rs_tile'),
    Z_G_STAIR, g('ne', [1850, 2200, 1966, 2360], 'rs_blocks', 'dim'),
    g('nc', [705, 2360, 1966, 2455], 'rs_blocks'), g('hall', [705, 2455, 1446, 2838], 'rs_marble'),
    g('ec', [1446, 2455, 1543, 2838], 'rs_blocks', 'dim'), g('sec', [1543, 2455, 1966, 2838], 'rs_concrete', 'cool'),
    // --- the garden: its grid, the side walks along the building, the front street
    ...GARDEN.zones,
    { id: 'g_w', rect: [48, 2050, 275, 2838], floor: 'rs_paving', light: 'dark', ...GD },
    { id: 'g_e', rect: [1966, 2050, 2147, 2838], floor: 'rs_paving', light: 'dark', ...GD },
    { id: 'f_street', rect: [0, 3331, 2200, 3600], floor: 'cobble', light: 'dark', ...GD },
    // --- the back yard and the back street
    ...YARD.zones,
    { id: 'y_street', rect: [0, 1576, 2200, 1760], floor: 'cobble', light: 'dark', area: 'yard', wallLights: false },
    // --- the chief's floor
    Z_U_SVC, u('u_svc', [275, 250, 420, 458], 'rs_blocks', 'dim'),
    u('u_rr', [420, 80, 770, 458], 'rs_planks', 'dim'), u('u_rc', [770, 80, 1110, 458], 'rs_tile', 'dim'),
    u('u_ch', [1110, 80, 1570, 458], 'rs_walnut'), u('u_sc', [1570, 80, 1790, 458], 'rs_walnut'),
    u('u_ms_a', [1790, 80, 1876, 458], 'rs_blocks'), Z_U_MAIN, u('u_ms_b', [1876, 250, 1966, 458], 'rs_blocks'),
    u('u_co', [275, 458, 1966, 544], 'rs_blocks'),
  ],

  walls: [
    ...STATION_WALLS.map(W).map(shutDoors),
    // the main stair's well on the chief's floor (its side open to the hall below it)
    W([1876, 80, 1876, 250, 'rs_stucco', []]),
  ],
  doors: [],
  openings: [
    // the ground floor
    { x: 620, y: 2312, zones: ['w1', 'wc'] }, { x: 620, y: 2415, zones: ['w2', 'wc'] }, { x: 620, y: 2555, zones: ['w3', 'wc'] },
    { x: 705, y: 2407, zones: ['wc', 'nc'] }, // (D203: the side doors — level.stairs)
    { x: 845, y: 2360, zones: ['oa', 'nc'] }, { x: 1108, y: 2360, zones: ['np', 'nc'] }, { x: 1387, y: 2360, zones: ['ob', 'nc'] },
    { x: 1510, y: 2360, zones: ['ki', 'nc'] }, { x: 1908, y: 2360, zones: ['ne', 'nc'] }, { x: 1850, y: 2280, zones: ['ki', 'ne'] },
    { x: 1908, y: 2200, zones: ['ne', 'ne_stair'] },
    { x: 1095, y: 2455, zones: ['nc', 'hall'] }, { x: 1494, y: 2455, zones: ['nc', 'ec'] }, { x: 1543, y: 2755, zones: ['ec', 'sec'] },
    // the garden
    ...GARDEN.openings,
    { x: 160, y: 2838, zones: ['g_w', GARDEN.at(160, 2850)] }, { x: 2056, y: 2838, zones: ['g_e', GARDEN.at(2056, 2850)] },
    { x: 373, y: 3331, zones: [GARDEN.at(373, 3300), 'f_street'] },
    // the yard
    ...YARD.openings,
    { x: 1188, y: 1576, zones: [YARD.at(1188, 1560), 'y_street'] },
    // the chief's floor
    { x: 347, y: 250, zones: ['u_svc', 'u_svc_stair'] }, { x: 347, y: 458, zones: ['u_svc', 'u_co'] }, { x: 420, y: 335, zones: ['u_rr', 'u_svc'] },
    { x: 595, y: 458, zones: ['u_rr', 'u_co'] }, { x: 935, y: 458, zones: ['u_rc', 'u_co'] }, { x: 1110, y: 215, zones: ['u_rc', 'u_ch'] },
    { x: 1570, y: 365, zones: ['u_ch', 'u_sc'] }, { x: 1685, y: 458, zones: ['u_sc', 'u_co'] },
    { x: 1830, y: 458, zones: ['u_ms_a', 'u_co'] }, { x: 1920, y: 458, zones: ['u_ms_b', 'u_co'] }, { x: 1876, y: 350, zones: ['u_ms_a', 'u_ms_b'] },
    { x: 1921, y: 250, zones: ['u_ms_b', 'u_main_stair'] },
  ],

  props: [
    ...furnish(fixGarden(STATION_PROPS)), // (D203: the offices furnished)
    ...STREET_LIGHTS, // D199
    // the fire escape's two flights zigzagging up the building's back (the landing and the balcony: station.props.js)
    { type: 'rs_flight_fire', x: 695, y: 1025, w: 30, d: 90, h: 60, elev: 0, rot: 3, steps: 6 },
    { type: 'rs_flight_fire', x: 635, y: 1025, w: 30, d: 90, h: 60, elev: 60, rot: 1, steps: 6 },
  ],

  decals: [{ t: 'scuff', x: 1080, y: 2900, w: 140 }, { t: 'dirt', x: 1188, y: 1540, w: 160 }, { t: 'scuff', x: 440, y: 1100, w: 120 }],
  lights: [
    // the yard's floodlights (their poles, the building's wall lamps), the booth, the car's headlights; the stair halls
    { x: 532, y: 1480, kind: 'flood', sx: 1.1, sz: 1.1 }, { x: 1787, y: 1480, kind: 'flood', sx: 1.1, sz: 1.1 },
    { x: 1350, y: 1625, kind: 'lamp', sx: 0.8, sz: 0.7 }, { x: 1580, y: 1668, kind: 'street', sx: 1.3, sz: 0.7 },
    { x: 1908, y: 2130, kind: 'dim', sx: 0.7, sz: 0.9 }, { x: 1921, y: 170, kind: 'dim', sx: 0.7, sz: 0.9 }, { x: 347, y: 170, kind: 'dim', sx: 0.7, sz: 0.9 }, // (the audit: the stairs washed out)
    { x: 1081, y: 3086, kind: 'lamp', sx: 1.6, sz: 1.5 }, // the fountain lit from its rim
    // (D199, user: the street's lamps real, their light where their heads are — the pools that lit the road from nothing
    // gone: the street lights in the props bring theirs)
    // D191: warm lamps — along the building's front (either side of its door), inside the garden's wall, on the paths'
    // corners; the yard: over the garages' doors, along the building's back, the back street
    // (D200, the audit B ST-03: the garden's pools with no lamp — along the front, inside the garden's wall, by its west
    // and east lawns — gone: its sconces, lanterns and lamp posts light it, the rest is night)
    ...[1580, 1676, 1772, 1868].map((x) => ({ x, y: 1196, kind: 'lamp', sx: 0.7, sz: 0.8 })),
    ...[330, 860, 1080, 1300].map((x) => ({ x, y: 1040, kind: 'lamp', sx: 0.9, sz: 0.8 })),
    ...[300, 800, 2000].map((x) => ({ x, y: 1672, kind: 'street', sx: 1, sz: 0.7 })),
  ],

  enemies: [
    // --- the garden (5): the front walk, the side walks, the entrance's sentry, round the fountain
    { type: 'stationAgent', x: 520, y: 3150, angle: 0, patrol: [[520, 3150, 3, -PI / 2], [1700, 3150, 3, -PI / 2]] },
    { type: 'stationAgent', x: 170, y: 2160, angle: PI / 2, patrol: [[170, 2160, 4, 0], [170, 2700, 2, PI / 2]] }, // (D199, user: the first task unseen was impossible — he paces the strip's north half: the side door's moment is when his back is turned)
    { type: 'stationAgent', x: 2030, y: 3120, angle: -PI / 2, patrol: [[2030, 3120, 3, PI], [2030, 2160, 3, PI]] },
    { type: 'tacticalAgent', x: 1150, y: 2884, angle: PI / 2, patrol: [[1150, 2884, 4, PI / 2], [1151, 2884, 3, PI / 2 + 0.7]] },
    { type: 'stationAgent', x: 960, y: 2940, angle: 0, patrol: [[960, 2940, 2, 0], [1205, 2940, 2, PI / 2], [1205, 3240, 2, PI], [960, 3240, 2, -PI / 2]] },
    // --- the ground floor (7): the long corridor, the west corridor, the reception, the hall, the security room's
    // operator at his screens, the kitchen, north office B
    { type: 'stationAgent', x: 760, y: 2407, angle: 0, patrol: [[760, 2407, 3, PI / 2], [1900, 2407, 3, PI / 2]] },
    { type: 'stationAgent', x: 662, y: 2130, angle: PI / 2, patrol: [[662, 2130, 3, PI / 2], [662, 2780, 3, -PI / 2]] },
    { type: 'stationAgent', x: 1300, y: 2560, angle: PI / 2 },
    { type: 'tacticalAgent', x: 780, y: 2520, angle: 0, patrol: [[780, 2520, 3, 0], [985, 2545, 0], [1040, 2700, 3, PI / 2], [780, 2790, 3, -PI / 2]] }, // (D187: round the lounge's armchairs)
    { type: 'stationAgent', x: 1760, y: 2542, angle: -PI / 2 },
    { type: 'stationAgent', x: 1620, y: 2300, angle: -PI / 2, patrol: [[1620, 2300, 6, -PI / 2], [1790, 2290, 4, 0]] },
    { type: 'stationAgent', x: 1300, y: 2300, angle: PI / 2, patrol: [[1300, 2300, 5, -PI / 2], [1220, 2120, 4, PI]] },
    // --- the chief's floor (4): the corridor, the records, the secretary's anteroom, the radio operator
    { type: 'stationAgent', x: 340, y: 483, angle: 0, patrol: [[340, 483, 3, -PI / 2], [1900, 483, 3, PI]] }, // (D187: looking west at his east stop — not up the stairwell)
    { type: 'stationAgent', x: 870, y: 400, angle: 0, patrol: [[870, 400, 3, -PI / 2], [1076, 400, 3, -PI / 2], [1076, 300, 2, PI], [870, 300, 2, 0]] },
    { type: 'stationAgent', x: 1730, y: 390, angle: PI, patrol: [[1730, 390, 5, PI], [1730, 140, 4, PI / 2]] },
    { type: 'stationAgent', x: 610, y: 200, angle: PI * 0.8 }, // (D187, the audit: facing the fire door he caught every escape by it)
    // --- the yard (3): by the lane (watching the yard), a patrol between the cars, the garages
    { type: 'tacticalAgent', x: 1330, y: 1520, angle: -PI / 2, patrol: [[1330, 1520, 5, -PI / 2], [1331, 1520, 4, -PI / 2 - 0.8]] },
    { type: 'tacticalAgent', x: 560, y: 1450, angle: 0, patrol: [[560, 1450, 3, -PI / 2], [1480, 1420, 3, -PI / 2], [1480, 1260, 2, PI], [560, 1360, 2, 0]] },
    { type: 'stationAgent', x: 1700, y: 1240, angle: PI / 2, patrol: [[1700, 1240, 3, PI / 2], [1900, 1420, 3, PI]] },
  ],

  pickups: [
    ...STAIRS.map(doorSpot),
    // the password: one of the offices' desks (by the run's seed) — W1, W3, office A, office B, the security room's desk
    ...[[470, 2240], [470, 2690], [900, 2225], [1300, 2225], [1680, 2690]].map(([x, y], i) => ({ id: `pw${i}`, kind: 'search', task: 'password', x, y: y - 22 })),
    // the scene: the chief's terminal (the access log), the safe behind the painting (the photo)
    { id: 'insp_log', kind: 'inspect', task: 'log', x: 1334, y: 232, h: 30, dialogue: 'st.log' },
    { id: 'insp_safe', kind: 'inspect', task: 'safe', x: 1310, y: 112, h: 48, dialogue: 'st.safe' },
    { id: 'ammo_kitchen', kind: 'crate', item: 'ammo', count: 1, x: 1700, y: 2330 },
  ],

  // [СТЕЛС!] the agents' radio (a guard who saw Kane and is still up when his call ends — the alarm: the failure while
  // mandatory; the safe rings it for good). No waves: the station's own people are all there is.
  alarm: { radio: 3, first: 999, every: [999, 999], group: [0, 0], maxAlive: 0, types: ['stationAgent'], from: { yard: { x: 1188, y: 1600 } }, during: [] },
  // the cameras: on poles in the garden, on the front of the building, on the back (the yard)
  searchlights: [
    CAM(180, 3290, -1.1, 0.4, 8, ZONE1), CAM(902, 3077, -PI / 2, 0.7, 9, ZONE1), CAM(2030, 3080, -PI / 2 - 0.3, 0.55, 8, ZONE1), // (D199: the first on the west lawn — the gate's inner side past its reach)
    CAM(330, 2849, PI / 2 - 0.2, 0.6, 9, ZONE1), CAM(1915, 2849, PI / 2 + 0.2, 0.6, 9, ZONE1),
    CAM(380, 1010.6, PI / 2 - 0.25, 0.6, 9, ['out']), CAM(1290, 1010.6, PI / 2, 0.65, 10, ['out']),
  ],

  objectives: [
    { id: 'enter', type: 'reach', room: GROUND_ROOMS, noAlarm: true, alarmFail: 'stationAlarm', textKey: 'obj.rs.enter', target: [1080, 2838], done: 'inside' },
    { id: 'password', type: 'search', items: 1, gives: 'password', noAlarm: true, alarmFail: 'stationAlarm', textKey: 'obj.rs.password', done: 'password', startDialogue: 'st.inside' }, // (D203, user: its point stood on bare floor where nothing happens — none: the desks' white dots show the places)
    { id: 'log', type: 'inspect', noAlarm: true, alarmFail: 'stationAlarm', textKey: 'obj.rs.log', target: [1334, 232], done: 'logSeen', startDialogue: 'st.password' },
    { id: 'safe', type: 'inspect', noAlarm: true, alarmFail: 'stationAlarm', textKey: 'obj.rs.safe', target: [1310, 112], done: 'safeOpen' },
    {
      id: 'out', type: 'reach', room: ['y_street'], alarm: true, alert: { range: 1.25, fov: 1.2 }, spotFail: 'stationSpotted',
      textKey: 'obj.rs.out', target: [1188, 1576], done: 'outside', startDialogue: 'st.alarm',
      // [СТЕЛС! на тревоге] more of them: up on the floor, round the stairs' feet, in the yard
      spawn: [
        { type: 'tacticalAgent', x: 1900, y: 519, angle: PI, patrol: [[1900, 519, 2, PI], [340, 519, 2, 0]] }, // (D187: his own line)
        { type: 'stationAgent', x: 600, y: 400, angle: -PI / 2, patrol: [[600, 400, 3, -PI / 2], [520, 250, 3, PI]] }, // (D187: not at the fire door)
        { type: 'tacticalAgent', x: 760, y: 1360, angle: 0, patrol: [[760, 1360, 3, -PI / 2], [1200, 1300, 3, PI / 2], [1050, 1130, 0], [600, 1130, 2, 0]] }, // (D187: round the sedan — he jammed on it)
        { type: 'tacticalAgent', x: 1600, y: 1460, angle: PI, patrol: [[1600, 1460, 3, -PI / 2], [1000, 1460, 3, -PI / 2]] }, // (D187: clear of the booth's guard)
      ],
    },
    { id: 'exit', textKey: 'obj.rs.exit', target: 'exit', startDialogue: 'st.lyra' },
  ],
  exit: { rect: [1590, 1586, 1770, 1636], x: 1680, y: 1612 },
};
