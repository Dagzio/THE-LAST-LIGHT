// D169 — Eastern Europe, level 4 "Corvin's plant" (LEVELS_EE_D163.md, STORY_DESIGN_D133.md §6). Laid out from the
// user's references and the catalogue's placement of them (NEW/eastern-europe/L04/catalog.json):
//   L04-1.png — the freight yard: three tracks (boxcars; the shunter and the gondolas; the pipe wagons), the watchtowers
//   with their searchlights at the ends of the north track, braziers, stacks of pipes / sleepers / blocks, drums, the
//   concrete fence with barbed wire (broken in the south-west: the way in), the checkpoint's barrier and the guard booth
//   (south-east: the way out), the trodden roads round the yard and to the hall's gate;
//   L04-2.png — the shipping hall (brick, 60 × 35 m) north of the yard: the walkway along its west wall (the photo is
//   taken from its north end), the machines, the conveyor, the glass office, the server crates and the forklift, the
//   deal's folding table, the siding with two open boxcars at the east wall.
// A reference pixel → the world by the two mappings below (the yard 2.2 units a pixel, the hall 1.295 / 1.29 — both at
// the catalogue's real sizes: a boxcar 14 m = 420 units). Data only (world units).
//
// Section 1 (the yard): [СТЕЛС!] reach the hall unseen — the alarm restarts it; the searchlights sweep the yard, the
// patrols walk the trodden roads; the hero's prints in the deep snow give him away.
// Section 2 (the hall): [НАБЛЮДЕНИЕ] the photo of the deal from the walkway → [САБОТАЖ] three charges → [ОТХОД ПОД
// ТАЙМЕР] 45 s across the yard to the checkpoint, the siren on.
const W = (x0, y0, x1, y1, style, gaps = [], extra = {}) => ({ x0, y0, x1, y1, style, gaps, ...extra });
const FACE_S = 0, FACE_W = 1, FACE_N = 2, FACE_E = 3; // prop `rot`: where its front faces (catalogue 0 / 90 / 180 / 270° → S / W / N / E)
const PI = Math.PI;
const OFFICE_SILL = { sill: 34, sillStyle: 'factory_brick' }; // D173: the glass office's half wall

/** L04-1 (the yard) → world. */
const Y1 = (px, py) => [Math.round(40 + (px - 60) * 2.2), Math.round(1130 + (py - 110) * 2.2)];
/** L04-2 (the hall) → world. */
const H2 = (px, py) => [Math.round(842 + (px - 128) * 1.295), Math.round(90 + (py - 60) * 1.29)];
/** A prop at a reference point. */
const at = (map, type, px, py, o = {}) => { const [x, y] = map(px, py); return { type, x, y, ...o }; };

// the yard's three tracks (their centres; the bed's strips on the texture's 102-unit tile) and what stands on them
const TRACK = [1479, 1785, 2091];
const WAGONS = [
  // [type, x, track] (along x)
  ['ee_boxcar', 669, 0], ['ee_boxcar', 1096, 0], ['ee_boxcar', 1536, 0], ['ee_boxcar', 2178, 0], ['ee_boxcar', 2610, 0], ['ee_boxcar', 3042, 0],
  ['ee_shunter', 823, 1], ['ee_gondola', 1419, 1], ['ee_gondola', 2211, 1], ['ee_gondola', 2768, 1],
  ['ee_pipe_wagon', 693, 2], ['ee_pipe_wagon', 1320, 2], ['ee_pipe_wagon', 2258, 2], ['ee_pipe_wagon', 2845, 2],
];
const LEN = { ee_boxcar: 420, ee_shunter: 330, ee_gondola: 390, ee_pipe_wagon: 390 };
const footprint = ([type, x, t]) => [x - LEN[type] / 2, TRACK[t] - 45, x + LEN[type] / 2, TRACK[t] + 45];

// the trodden roads (no prints, the patrols' ways): round the yard, down the middle to the hall's gate, to the breach,
// out through the checkpoint
const PATHS = [
  [270, 1230, 3250, 1320], [270, 1230, 360, 2690], [3160, 1230, 3250, 2530], [270, 2440, 3250, 2530],
  [1850, 1130, 1950, 2530], [2620, 2530, 2780, 3020], [270, 2690, 360, 3020], // (D200, the audit FA-02: the breach's track on to the field's edge — it ended cut off in the snow)
];
/** D200 (the audit FA-01): the roads that cross the tracks — a level crossing on each (x0, x1). */
const CROSSINGS = [[270, 360], [1850, 1950], [3160, 3250]];
/**
 * D173: a trodden road's plough banks — low strips of deep snow along its long sides (render only), broken where
 * another road or a track bed crosses them.
 */
function berms(r) {
  const [x0, y0, x1, y1] = r, alongX = x1 - x0 >= y1 - y0, B = 26;
  const cuts = [...PATHS.filter((q) => q !== r), ...TRACK.map((y) => [-900, y - 51, 4400, y + 51])];
  const out = [];
  for (const e of alongX ? [y0, y1] : [x0, x1]) {
    const c = e + (e === (alongX ? y0 : x0) ? -6 : 6); // (D200: the bank's crest just outside the road's edge)
    const strip = alongX ? [x0, c - B / 2, x1, c + B / 2] : [c - B / 2, y0, c + B / 2, y1];
    const gaps = cuts.filter((q) => q[0] < strip[2] && q[2] > strip[0] && q[1] < strip[3] && q[3] > strip[1])
      .map((q) => (alongX ? [q[0], q[2]] : [q[1], q[3]])).sort((a, b) => a[0] - b[0]);
    let a = alongX ? x0 : y0;
    const end = alongX ? x1 : y1;
    for (const [g0, g1] of [...gaps, [end, end]]) {
      if (g0 - a > 20) out.push(alongX ? [a, c, g0] : [a, c, g0]);
      a = Math.max(a, g1);
    }
  }
  // D200 (the audit FA-02: 12 wide, 3.2 high, the roof's texture — read as dark kerbs): a rounded bank — three steps of
  // the deep snow (26 / 16 / 8 wide, 1.2 / 2.4 / 3.4 high)
  return out.flatMap(([a, c, b]) => [[26, 1.2], [16, 2.4], [8, 3.4]].map(([w, h]) => ({
    rect: alongX ? [a, c - w / 2, b, c + w / 2] : [c - w / 2, a, c + w / 2, b], h, wall: 'snow_roof', roof: 'flat', top: 'snow', lip: false,
  })));
}
// the hall's big things (its grid's way-finding goes round them)
const HALL_BLOCKS = [[1370, 135, 1590, 225], [1680, 270, 1730, 880], [1260, 660, 1445, 720], [2173, 80, 2425, 320], [2477, 174, 2567, 1038], [2050, 300, 2275, 760],
  // (D173: the hall dressed — the second machines' row, the receiving's crates, the stores by the south wall, the north strip)
  [1090, 275, 1210, 325], [1100, 538, 1200, 582], [1720, 990, 1772, 1062], [2020, 965, 2158, 1012], [1288, 1022, 1472, 1088], [1985, 130, 2064, 170], [2055, 122, 2150, 160], [1615, 122, 1665, 160]]; // (D200: the north forklift up to its crates)

/**
 * A rect as a grid of rooms for the enemies' way-finding (rule 14: rooms and their openings, no navmesh): nx × ny
 * cells; two neighbours joined where their shared edge has the widest gap between the blocks (D149, the terminal).
 */
function gridZones(prefix, rect, nx, ny, blocks, floor, light, clear = 26) {
  const [x0, y0, x1, y1] = rect, cw = (x1 - x0) / nx, ch = (y1 - y0) / ny;
  const zones = [], openings = [];
  const id = (i, j) => `${prefix}${i}_${j}`;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    zones.push({ id: id(i, j), rect: [Math.round(x0 + i * cw), Math.round(y0 + j * ch), Math.round(x0 + (i + 1) * cw), Math.round(y0 + (j + 1) * ch)], floor, light, wallLights: false });
  }
  const gap = (px, py) => { let d = Infinity; for (const [a, b, c, e] of blocks) { const dx = Math.max(a - px, 0, px - c), dy = Math.max(b - py, 0, py - e); d = Math.min(d, Math.hypot(dx, dy)); } return d; };
  const best = (pts) => { let m = null, md = clear; for (const p of pts) { const d = gap(p[0], p[1]); if (d > md) { md = d; m = p; } } return m; };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const zx0 = x0 + i * cw, zy0 = y0 + j * ch;
    if (i + 1 < nx) { const x = Math.round(zx0 + cw), p = best(Array.from({ length: 15 }, (_, k) => [x, Math.round(zy0 + ch * (k + 0.5) / 15)])); if (p) openings.push({ x: p[0], y: p[1], zones: [id(i, j), id(i + 1, j)] }); }
    if (j + 1 < ny) { const y = Math.round(zy0 + ch), p = best(Array.from({ length: 15 }, (_, k) => [Math.round(zx0 + cw * (k + 0.5) / 15), y])); if (p) openings.push({ x: p[0], y: p[1], zones: [id(i, j), id(i, j + 1)] }); }
  }
  return { zones, openings, id };
}
const YARD = gridZones('y', [0, 1130, 3500, 2520], 7, 4, WAGONS.map(footprint), 'snow', 'dark');
const HALL = gridZones('h', [902, 90, 2642, 1110], 4, 3, HALL_BLOCKS, 'factory', 'dim');
const HALL_ROOMS = HALL.zones.map((z) => z.id);
/** D200: where the hall's light grid puts its pools (rows; x of the lamps hanging over them — data/lighting.js MOODS). */
const HALL_LAMP_ROWS = [260, 600, 940], HALL_LAMP_X = [1119.5, 1445.75, 1663.25, 1880.75, 2098.25, 2315.75];
// D172 (the audit: the hall too dark — crates, drums, the men in dark clothes lost on its floor): lit as a working
// shop (warm lamps) but its west strip under the walkway — the photo's way — left dim (the light counts for the stealth)
for (const z of HALL.zones) if (!z.id.startsWith('h0_')) z.light = 'warm';

/** The fence's panels along y 2690 (the cast concrete, the barbed wire on top), the breach and the checkpoint apart. */
function fencePanels() {
  const out = [];
  for (let x = 45; x < 3500; x += 90) {
    if (x > 255 && x < 375) continue;          // the breach (its broken panel)
    if (x > 2585 && x < 2795) continue;        // the checkpoint
    if (x > 2995 && x < 3305) continue;        // the guard booth's wall
    out.push({ type: 'ee_fence', x, y: 2690, rot: FACE_S });
  }
  out.push({ type: 'ee_fence_broken', x: 315, y: 2690, rot: FACE_S });
  out.push({ type: 'ee_fence', x: 2990, y: 2690, rot: FACE_S, w: 40, h: 78 }); // (D200, the audit FA-15: the 40 up to the booth's wall had no panel)
  // D173 (user: "extend the wall" — it ended in the open snow at the map's edge): on past both ends (drawn only)
  for (let x = -45; x > -900; x -= 90) out.push({ type: 'ee_fence', x, y: 2690, rot: FACE_S, solid: false });
  for (let x = 3555; x < 4400; x += 90) out.push({ type: 'ee_fence', x, y: 2690, rot: FACE_S, solid: false }); // (D200 FA-15: 3545 overlapped the last real panel — a z-fight)
  return out;
}

/** The trees and the dry grass round the plant (the references' edges; off the fence and the roads). */
const GREEN = [
  // south of the fence (the field)
  ...[[104, 845], [207, 894], [371, 853], [466, 842], [616, 853], [750, 836], [869, 850], [1002, 847], [1150, 850], [1254, 847], [1516, 842], [1581, 837]].map(([x, y]) => at(Y1, 'ee_grass', x, y)),
  ...[[117, 869], [438, 876], [639, 873], [905, 872], [987, 872], [1123, 875], [1183, 889], [1588, 873]].map(([x, y]) => at(Y1, 'ee_sapling', x, y)),
  ...[[46, 865], [234, 876], [507, 885], [592, 885], [751, 863], [839, 883], [948, 893], [1050, 878], [1222, 859], [1504, 863], [1540, 890]].map(([x, y]) => at(Y1, 'ee_shrub', x, y)),
  // the yard's own (the reference's few by the stacks)
  ...[[652, 635], [362, 618], [564, 176], [1100, 195], [1408, 208], [1494, 600]].map(([x, y]) => at(Y1, 'ee_grass', x, y)),
  // its west and east edges (the wood beyond)
  ...[1180, 1620, 2010, 2380].map((y) => ({ type: 'ee_sapling', x: 18, y })), ...[1340, 1900, 2250].map((y) => ({ type: 'ee_shrub', x: 22, y })),
  ...[1250, 1640, 2000, 2420].map((y) => ({ type: 'ee_sapling', x: 3482, y })), ...[1420, 1840, 2300].map((y) => ({ type: 'ee_shrub', x: 3478, y })),
];

/**
 * D203 (user: "a building its own zone — its door shut: E at it, the street gone; on every level"): the hall (its
 * walkway, its stairs, the glass office) is its own area, the yard and the fields another; between them the hall's gate
 * is shut — a roller door, a wicket door in it to go through (the alarm's men from the hall too: core/LevelWorld.js walk)
 */
const HALL_AREA = new Set([...HALL_ROOMS, 'office', 'walk_n', 'walk', 'stair_n', 'stair_s']);
const GDOOR = (y, rot) => ({ x: 1899, y, elev: 0, view: 'ee_door_open', rot, frame: 0x34383c });
const STAIRS = [
  { id: 'h_gate', walk: true, area: 'hall', door: GDOOR(1109.25, 2), out: [1899, 1058, -PI / 2], to: 'y_gate', leads: ['yard'], label: 'hud.goOut' },
  { id: 'y_gate', walk: true, area: 'yard', door: GDOOR(1133.75, 0), out: [1899, 1186, PI / 2], to: 'h_gate', leads: ['hall'], label: 'hud.goIn' },
];
const doorSpot = (s) => ({ id: `door_${s.id}`, kind: 'door', stairs: s.id, x: s.door.x, y: s.door.y, elev: 0, view: s.door.view, rot: s.door.rot, frame: s.door.frame, label: s.label });

export const FACTORY = {
  id: 'factory',
  nameKey: 'level.factory.name',
  descKey: 'level.factory.desc',
  location: 'europe',
  requires: 'terminal',
  preview: 'assets/ui/previews/factory.webp',
  width: 3500,
  height: 3020,
  wallHeight: 96,
  wallThickness: 20,
  doorHeight: 74, doorCasing: { max: 110, mat: 'frameSteel' }, // (user: "every doorway — its frame, realistic": the plant's steel door frames, the wall over each doorway (D216))
  outdoor: true,
  buildingRect: [842, 90, 2642, 1110], // (the hall)
  playerSpawn: { x: 315, y: 2930, angle: -PI / 2 }, // in the field south of the fence, before its breach
  menuModes: ['mission'],
  modes: { mission: {} },
  loadout: { weapons: ['pistol_sd', 'smg'], grenades: { frag: 2 } },
  enemyTypes: ['mercenary', 'gunner', 'enforcer'],
  sounds: ['snowSteps', 'bombTick'], // D199: steps in the snow, the planted charges' tick
  ambience: { snow: true },
  indoor: { zones: [...HALL_ROOMS, 'office', 'booth', 'walk_n', 'walk', 'stair_n', 'stair_s'] },
  stairs: STAIRS, // D203
  scenes: { inside: ['hall'], shells: [{ rect: [832, 80, 2652, 1120], rise: 130, ridge: 'x', tiles: 'snow_roof', gable: 'factory_brick' }] },
  outside: 'snow',
  // (a winter night: the snow is white — the light kept low and cold, the lamps' pools warm)
  lighting: { hemi: 0.66, key: 0.7, exposure: 0.92, /* D203 (user: the night levels a little lighter) */ sky: 0x8ea4cc, ground: 0x1c2029, sun: 0xb8c8e6, background: 0x04060a },
  // D224 (the lighting audit L3/L4: the hall was lit by the moon outside): its lamps' cold light from the roof — a
  // near-vertical key, the fill as it was; the exposure as outside
  areaLighting: { hall: { hemi: 0.66, key: 0.4, exposure: 0.92, sky: 0xb4c0d4, ground: 0x2a2c30, sun: 0xd8e0ee, sunDir: [-60, 900, 80] } },
  // the deep snow: the yard and the field but the trodden roads (no prints there — the patrols' ways)
  snow: { deep: [[0, 1130, 3500, 3020]], paths: PATHS },
  // the plant round the level (render only): its other shops west and east of the hall, behind it; the tracks' beds on
  // past the map; the trodden roads drawn over the snow (slabs of their own texture, a hair over it)
  blocks: [
    { rect: [-900, -500, 822, 1110], h: 120, wall: 'factory_brick', roof: 'flat', top: 'snow_roof' },
    { rect: [822, -500, 2662, 70], h: 126, wall: 'factory_brick', roof: 'flat', top: 'snow_roof' },
    { rect: [2662, -500, 4400, 1110], h: 112, wall: 'factory_brick', roof: 'flat', top: 'snow_roof' },
    ...PATHS.map((r) => ({ rect: r, h: 0.3, wall: 'masonry', roof: 'flat', top: 'snow_path', lip: false })),
    ...PATHS.flatMap(berms), // (D173, user: "improve the roads" — their hard edges: the snow ploughed into low banks along them)
    ...TRACK.map((y) => ({ rect: [-900, y - 51, 4400, y + 51], h: 0.5, wall: 'masonry', roof: 'flat', top: 'track_bed', lip: false })),
    // D199 (user: "the road crossing the railway — an awful overlay of textures"): a level crossing — the road's own way
    // over the tracks on concrete crossing panels (no gravel, no sleepers under the wheels), the rails running on across
    // it in steel (the bed's two rails, ±28 off its middle)
    // D200 (the audit FA-01): on all three roads that cross them; the rails in steel the whole way (never lost under a slab)
    ...CROSSINGS.flatMap(([x0, x1]) => TRACK.map((y) => ({ rect: [x0, y - 51, x1, y + 51], h: 0.6, wall: 'masonry', roof: 'flat', top: 'snow_concrete', lip: false }))),
    ...TRACK.flatMap((y) => [-28, 28].map((o) => ({ rect: [-900, y + o - 1.4, 4400, y + o + 1.4], h: 1.6, wall: 'painted_steel', roof: 'flat', top: 'chequer', lip: false }))),
  ],

  zones: ([
    // D173: the glass office — its own room (before the hall's cells it lies in: found first), its floor theirs
    { id: 'office', rect: [2183, 90, 2415, 310], floor: 'factory', light: 'warm', wallLights: false, noFloor: true },
    // --- the hall (its grid of rooms), the walkway along its west wall (raised) and its two stairs
    ...HALL.zones,
    { id: 'stair_n', rect: [842, 90, 902, 200], floor: 'ee_grating', light: 'dim', wallLights: false, steps: { axis: 'y', from: 0, to: 70, n: 6 }, flight: 'ee_stair' }, // (D200, the audit FA-07: drawn once — by its steel flight)
    { id: 'walk_n', rect: [842, 200, 902, 500], floor: 'ee_grating', light: 'dim', wallLights: false, elev: 70, side: 'corrugated', zoom: 1.45, zoomTouch: 1.55 }, // (D173: an overlook — the photo is taken by the deal now)
    { id: 'walk', rect: [842, 500, 902, 1000], floor: 'ee_grating', light: 'dim', wallLights: false, elev: 70, side: 'corrugated' },
    { id: 'stair_s', rect: [842, 1000, 902, 1110], floor: 'ee_grating', light: 'dim', wallLights: false, steps: { axis: 'y', from: 70, to: 0, n: 6 }, flight: 'ee_stair' },
    // --- the yard (its grid), its south strip, the guard booth; the field outside the fence
    ...YARD.zones,
    { id: 'yard_s', rect: [0, 2520, 3010, 2690], floor: 'snow', light: 'dark', wallLights: false },
    { id: 'booth', rect: [3010, 2520, 3290, 2690], floor: 'factory', light: 'dark', wallLights: false },
    { id: 'yard_se', rect: [3290, 2520, 3500, 2690], floor: 'snow', light: 'dark', wallLights: false },
    { id: 'field_w', rect: [0, 2690, 2600, 3020], floor: 'snow', light: 'dark', wallLights: false },
    { id: 'gate', rect: [2600, 2690, 2780, 3020], floor: 'snow', light: 'dark', wallLights: false },
    { id: 'field_e', rect: [2780, 2690, 3500, 3020], floor: 'snow', light: 'dark', wallLights: false },
  ]).map((z) => ({ ...z, area: HALL_AREA.has(z.id) ? 'hall' : 'yard' })), // (D203: the hall's scene, the yard's)

  walls: [
    // the hall: its brick walls (the gate to the yard), the yard's north wall on along the other shops
    W(832, 80, 2652, 80, 'factory_brick'), W(832, 80, 832, 1120, 'factory_brick'), W(2652, 80, 2652, 1120, 'factory_brick'),
    W(0, 1120, 3500, 1120, 'factory_brick'), // (D203: the hall's gate shut — its wicket door: level.stairs)
    // the walkway's railing (up on it) and its stairs'
    W(902, 200, 902, 1000, 'rail', [], { elev: 70 }),
    W(902, 130, 902, 200, 'rail'), W(902, 1000, 902, 1070, 'rail'),
    // the glass office in the hall's north-east corner (its door at the south-west)
    W(2173, 80, 2173, 320, 'glass', [], OFFICE_SILL), W(2425, 80, 2425, 320, 'glass', [], OFFICE_SILL), W(2173, 320, 2425, 320, 'glass', [[2185, 2245]], OFFICE_SILL), // (D173: on a brick half wall)
    // the concrete fence (drawn by its panels: data/props ee_fence) — the breach, the checkpoint; the guard booth on it
    W(0, 2690, 3010, 2690, 'cfence', [[270, 360], [2600, 2790]]), W(3290, 2690, 3500, 2690, 'cfence'), // (D200, the audit FA-15: the gap to the panels — 10 of wall drawn by none)
    W(3010, 2520, 3290, 2520, 'factory_brick'), W(3010, 2520, 3010, 2690, 'factory_brick', [[2590, 2654]]),
    W(3290, 2520, 3290, 2690, 'factory_brick'), W(3010, 2690, 3290, 2690, 'factory_brick'),
  ],
  doors: [],
  openings: [
    ...HALL.openings, ...YARD.openings,
    { x: 872, y: 200, zones: ['stair_n', 'walk_n'] }, { x: 872, y: 500, zones: ['walk_n', 'walk'] }, { x: 872, y: 1000, zones: ['walk', 'stair_s'] },
    { x: 902, y: 110, zones: ['stair_n', HALL.id(0, 0)] }, { x: 902, y: 1090, zones: ['stair_s', HALL.id(0, 2)] },
    // (D203: the hall's gate — its wicket door: level.stairs)
    { x: 2215, y: 320, zones: ['office', HALL.id(3, 0)], sides: [-1, 1] }, // (D173: the glass office's door — the office north of it)
    ...[[0, 250], [1, 750], [2, 1250], [3, 1750], [4, 2250], [5, 2750]].map(([i, x]) => ({ x, y: 2520, zones: [YARD.id(i, 3), 'yard_s'] })),
    { x: 3400, y: 2520, zones: [YARD.id(6, 3), 'yard_se'] }, { x: 3010, y: 2622, zones: ['yard_s', 'booth'] },
    { x: 315, y: 2690, zones: ['yard_s', 'field_w'] }, { x: 2690, y: 2690, zones: ['yard_s', 'gate'] },
    { x: 2600, y: 2860, zones: ['field_w', 'gate'] }, { x: 2780, y: 2860, zones: ['gate', 'field_e'] },
  ],

  props: [
    // ===================== the yard (L04-1) =====================
    ...WAGONS.map(([type, x, t]) => ({ type, x, y: TRACK[t], rot: x % 2 ? FACE_S : FACE_N })),
    // the watchtowers at the north track's ends, their searchlights (systems/Searchlights.js sweeps their beams)
    { type: 'ee_tower', x: 179, y: TRACK[0] }, { type: 'ee_tower', x: 3316, y: TRACK[0] },
    { type: 'ee_searchlight', x: 200, y: TRACK[0] + 20, elev: 270, rot: FACE_E, yaw: 0.45 }, { type: 'ee_searchlight', x: 3295, y: TRACK[0] + 20, elev: 270, rot: FACE_W, yaw: -0.45 }, // (D181: on the tower's top — it sank 8 in)
    // braziers, stacks of blocks / pipes / sleepers, drums (the reference's)
    at(Y1, 'ee_brazier', 1055, 201), at(Y1, 'ee_brazier', 392, 662),
    // (D173, user: "a model in the air" — the top block stood 66 units off the one under it, 60 wide: on it now, a little
    // turned and set back, as stacked by a crane)
    ...[[393, 196], [276, 646], [509, 646]].flatMap(([px, py]) => { const [x, y] = Y1(px, py); return [{ type: 'ee_block', x, y }, { type: 'ee_block', x: x + 9, y: y - 3, elev: 27, yaw: 0.12, solid: false }]; }),
    at(Y1, 'ee_pipes', 621, 199), at(Y1, 'ee_pipes', 707, 657), at(Y1, 'ee_sleepers', 1192, 201), at(Y1, 'ee_sleepers', 1001, 657),
    at(Y1, 'ee_drum_dark', 1303, 211), at(Y1, 'ee_drum_green', 1327, 211), at(Y1, 'ee_drum_red', 1315, 199),
    at(Y1, 'ee_drum_dark', 1107, 665), at(Y1, 'ee_drum_green', 1131, 665), at(Y1, 'ee_drum_red', 1119, 653),
    // low cover between the tracks (places to crouch out of the beams; off the roads)
    { type: 'ee_block', x: 1180, y: 1640 }, { type: 'ee_block', x: 2480, y: 1640 }, { type: 'ee_sleepers', x: 620, y: 1940 },
    { type: 'ee_block', x: 1720, y: 1950 }, { type: 'ee_drum_red', x: 2620, y: 1945 }, { type: 'ee_drum_dark', x: 2645, y: 1958 },
    { type: 'ee_pipes', x: 2980, y: 2300 }, { type: 'ee_block', x: 1300, y: 2310 }, { type: 'ee_sleepers', x: 3000, y: 1640 }, // (D200, the audit FA-10: the block off the pipe stack it was buried in)
    // the yard's north wall: its lamps, the gate's beacons, the steam risers (the hall's heating) and their soot
    ...[194, 968, 1601, 2248, 3292].map((x) => ({ type: 'ee_lamp', x, y: 1133.3, rot: FACE_S })),
    { type: 'ee_beacon', x: 1820, y: 1133, rot: FACE_S }, { type: 'ee_beacon', x: 1978, y: 1133, rot: FACE_S },
    { type: 'ee_riser', x: 799, y: 1142, rot: FACE_S }, { type: 'ee_riser', x: 2418, y: 1142, rot: FACE_S },
    { type: 'ee_soot', x: 799, y: 1130.1, rot: FACE_S }, { type: 'ee_soot', x: 2418, y: 1130.1, rot: FACE_S },
    // (D200, the audit FA-11 / closer to L04-2: the gate's lamps on its pillars; the hall's big arched windows, its steam pipe)
    { type: 'ee_lamp', x: 1800, y: 1133.3, rot: FACE_S }, { type: 'ee_lamp', x: 1998, y: 1133.3, rot: FACE_S },
    ...[1150, 1380, 2100, 2330].map((x) => ({ type: 'ee_window_arch', x, y: 1131.8, rot: FACE_S })),
    { type: 'ee_steam_pipe', x: 1500, y: 1136.6, rot: FACE_S }, { type: 'ee_steam_pipe', x: 2540, y: 1136.6, rot: FACE_S },
    { type: 'ee_runoff', x: 1000, y: 1130.1, rot: FACE_S }, { type: 'ee_runoff', x: 2700, y: 1130.1, rot: FACE_S },
    // the hall's gate leaves standing open into the yard
    { type: 'roller_shut', x: 1899, y: 1131.5, w: 132 }, // (D203: the gate shut, its wicket door in it — level.stairs)
    // the fence, its breach (rubble), the checkpoint's barrier and beacon
    ...fencePanels(),
    ...[[155, 817, 11], [147, 840, 31], [158, 858, 67], [168, 855, 142], [178, 863, 111], [195, 858, 31], [204, 849, 114], [218, 833, 59], [221, 822, 224], [235, 840, 158], [229, 852, 112]]
      .map(([x, y, r]) => at(Y1, 'ee_rubble', x, y, { yaw: r * PI / 180 })),
    { type: 'ee_barrier', x: 2690, y: 2690, rot: FACE_S }, { type: 'ee_beacon', x: 2598, y: 2702.7, rot: FACE_S, elev: -30 } /* (D172, the audit: it faced into the fence — on its outer face) */,
    // the guard booth (brick, on the fence): the desk under the lamp — the phone, the papers, a mug — the chair, the
    // locker, the shelf, the cabinet; its window, its lamp
    { type: 'ee_desk', x: 3170, y: 2541.5, rot: FACE_S }, { type: 'ee_desk_lamp', x: 3152, y: 2536, elev: 22.8 }, { type: 'ee_phone', x: 3186, y: 2538, elev: 22.8 }, // (D181: on the desk — off its ends before)
    { type: 'ee_papers', x: 3170, y: 2544, elev: 22.8, yaw: 0.3 }, { type: 'ee_mug', x: 3184, y: 2548, elev: 22.8 },
    { type: 'ee_chair_plain', x: 3170, y: 2582, rot: FACE_N, yaw: 0.4 }, { type: 'ee_locker', x: 3272, y: 2610, rot: FACE_W },
    { type: 'ee_cabinet', x: 3271, y: 2552, rot: FACE_W }, { type: 'ee_shelf', x: 3026, y: 2548, rot: FACE_E },
    { type: 'ee_stool', x: 3100, y: 2650 }, { type: 'ee_bin', x: 3240, y: 2668 },
    { type: 'ee_window_booth', x: 3150, y: 2508.5, rot: FACE_N }, { type: 'ee_lamp', x: 2996.7, y: 2565, rot: FACE_W }, { type: 'ee_notice', x: 3100, y: 2531, rot: FACE_S },
    // the trees and the grass round it all
    ...GREEN,

    // ===================== the shipping hall (L04-2) =====================
    // the walkway along the west wall: its deck, railing, trestles; the two stairs
    // (D200, the audit FA-16: the last piece 80 long — two overlapped 40 in one plane)
    ...[260, 380, 500, 620, 740, 860, 960].map((y) => ({ type: 'ee_walkway', x: 872, y, rot: FACE_W, elev: 61, solid: false, ...(y === 960 ? { w: 80 } : {}) })),
    ...[260, 380, 500, 620, 740, 860, 960].map((y) => ({ type: 'ee_railing', x: 903, y, rot: FACE_W, elev: 70, solid: false, ...(y === 960 ? { w: 80 } : {}) })),
    ...[240, 460, 680, 900].map((y) => ({ type: 'ee_trestle', x: 880, y, rot: FACE_W, solid: false, h: 61 })), // (D181: up to the walkway — it rose 41 through it)
    // (D173, user: "the steps run into the wall" — the model is 150 deep and 120 high, the flights 110 × 70: sized to them)
    { type: 'ee_stair', x: 872, y: 145, rot: FACE_S, solid: false, d: 108, h: 72 }, { type: 'ee_stair', x: 872, y: 1055, rot: FACE_N, solid: false, d: 108, h: 72 },
    // the machines: the enclosed mill, the drill press, the lathe; drums, crates, pallets, the control boxes
    at(H2, 'ee_mill', 620, 130), at(H2, 'ee_drill', 523, 319), at(H2, 'ee_lathe', 521, 525),
    at(H2, 'ee_drum_red', 416, 295), at(H2, 'ee_drum_red', 440, 303),
    at(H2, 'ee_box', 404, 602), at(H2, 'ee_box', 441, 601), at(H2, 'ee_box', 627, 356), at(H2, 'ee_box', 483, 96),
    at(H2, 'ee_pallet', 407, 614), at(H2, 'ee_pallet', 483, 107), at(H2, 'ee_pallet', 863, 158), // (D181: under its two boxes)
    at(H2, 'ee_box', 852, 155, { elev: 4.5 }), at(H2, 'ee_box', 875, 155, { elev: 4.5 }),
    at(H2, 'ee_control_box', 647, 353), at(H2, 'ee_control_box', 751, 212), at(H2, 'ee_control_box', 752, 674),
    // the roller conveyor down the middle (north–south)
    ...[335, 455, 575, 695, 815].map((y) => ({ type: 'ee_conveyor', x: 1704, y, rot: FACE_W })),
    { type: 'ee_control_box', x: 1736, y: 420 }, { type: 'ee_control_box', x: 1736, y: 600 }, { type: 'ee_control_box', x: 1672, y: 740 },
    // the deal: the server crates (one on the forklift), the closed crate, the folding table — the laptop, the papers,
    // a mug, a flask — the transit case
    at(H2, 'ee_servers', 1121, 261), at(H2, 'ee_servers', 1206, 410), at(H2, 'ee_crate', 1121, 412),
    { type: 'ee_forklift', x: 2150, y: 717, rot: FACE_S }, at(H2, 'ee_servers', 1183, 545), // (D200, the audit FA-08: its forks east, under the crate — they pointed north, the crate 58 off)
    // (D173, the audits: the deal spread over 10 x 20 m, the table 9 m off the crates — one scene now: the table by them,
    // the open crate's lid on the floor by it)
    { type: 'ee_table', x: 2330, y: 640 }, { type: 'ee_laptop', x: 2340, y: 631, elev: 22.5, yaw: -0.26 }, { type: 'ee_papers', x: 2312, y: 642, elev: 22.5, yaw: -0.38 },
    { type: 'ee_mug', x: 2352, y: 636, elev: 22.5 }, { type: 'ee_flask', x: 2310, y: 634, elev: 22.5 }, { type: 'ee_case', x: 2372, y: 690 }, { type: 'ee_box', x: 2398, y: 672 },
    { type: 'ee_crate_lid', x: 2286, y: 580, yaw: 0.4 },
    at(H2, 'ee_box', 1066, 306), at(H2, 'ee_reel', 1092, 322), at(H2, 'ee_coil', 1126, 328),
    // the glass office: the desk, its lamp, the papers, the chair, the bookcase
    { type: 'ee_desk', x: 2344, y: 205, rot: FACE_S }, { type: 'ee_desk_lamp', x: 2368, y: 198, elev: 22.8 }, { type: 'ee_papers', x: 2330, y: 204, elev: 22.8, yaw: 0.33 },
    { type: 'ee_chair', x: 2344, y: 240, rot: FACE_N, yaw: 0.2 }, { type: 'ee_bookcase', x: 2190, y: 170, rot: FACE_E },
    { type: 'ee_cabinet', x: 2405, y: 110, rot: FACE_S },
    // the siding at the east wall: two open boxcars (the servers inside) on their track, their roofs, the buffers
    ...[150, 270, 390, 510, 630, 750, 870, 990].map((y) => ({ type: 'ee_track', x: 2522, y, rot: FACE_W })),
    { type: 'ee_boxcar_open', x: 2522, y: 384, rot: FACE_W }, { type: 'ee_boxcar_open', x: 2522, y: 828, rot: FACE_W },
    { type: 'ee_boxcar_roof', x: 2522, y: 384, rot: FACE_W, elev: 116, solid: false }, { type: 'ee_boxcar_roof', x: 2522, y: 828, rot: FACE_W, elev: 116, solid: false },
    { type: 'ee_buffer', x: 2522, y: 116, rot: FACE_S }, { type: 'ee_buffer', x: 2522, y: 1084, rot: FACE_N },
    // D200 (the audit FA-06: the pools of the hall's light grid had no lamp — roofless from the camera): a high-bay lamp
    // hanging over each pool (data/lighting.js MOODS: warm 230 / dim 300 a cell — h0 x 1119.5; h1–h3 two a cell; the
    // office's own) — none inside the boxcars (x 2533)
    ...HALL_LAMP_ROWS.flatMap((y) => HALL_LAMP_X.map((x) => ({ type: 'ee_highbay', x, y }))), { type: 'ee_highbay', x: 2299, y: 200 },
    // the walls: arched windows (north), lamps, the heating's pipes and risers, junction boxes, soot
    ...[1180, 1500, 1820].map((x) => ({ type: 'ee_window_arch', x, y: 91.8, rot: FACE_S })),
    ...[1060, 1340, 1660, 1980].map((x) => ({ type: 'ee_lamp', x, y: 93.3, rot: FACE_S })),
    ...[1100, 1500, 2200, 2400].map((x) => ({ type: 'ee_lamp', x, y: 1106.7, rot: FACE_N })),
    ...[300, 700].map((y) => ({ type: 'ee_lamp', x: 2638.7, y, rot: FACE_W })),
    { type: 'ee_steam_pipe', x: 1300, y: 98, rot: FACE_S }, { type: 'ee_steam_pipe', x: 1420, y: 98, rot: FACE_S },
    { type: 'ee_riser', x: 1206, y: 105 }, { type: 'ee_riser', x: 1066, y: 105 }, // (D200, the audit FA-09: it stood inside the third locker)
    { type: 'ee_junction', x: 1640, y: 92.1, rot: FACE_S }, { type: 'ee_junction', x: 2620, y: 1107.9, rot: FACE_N }, { type: 'ee_junction', x: 1040, y: 1107.9, rot: FACE_N },
    { type: 'ee_soot', x: 1206, y: 90.1, rot: FACE_S }, { type: 'ee_sign', x: 2120, y: 1108.4, rot: FACE_N },
    // D173 (the audits: 47 % of the hall's floor empty, no cover on the ways in): dressed as a working shop — the
    // receiving by the gate (crates, the next lot of servers, drums), the stores along the south wall, the second row of
    // machines, the pocket behind the conveyor, the north strip (a second forklift, crates, a server crate)
    { type: 'ee_crate', x: 1745, y: 1008 }, { type: 'ee_crate', x: 1745, y: 1042 }, { type: 'ee_crate', x: 1747, y: 1025, elev: 33, solid: false, yaw: 0.08 },
    { type: 'ee_servers_off', x: 2090, y: 985 }, { type: 'ee_servers_off', x: 2135, y: 985 },
    { type: 'ee_drum_dark', x: 2040, y: 990 }, { type: 'ee_drum_green', x: 2030, y: 1008 }, { type: 'ee_drum_red', x: 2052, y: 1006 },
    { type: 'ee_pipes', x: 1380, y: 1055 }, { type: 'ee_sleepers', x: 1580, y: 1058 },
    { type: 'ee_block', x: 1010, y: 960 }, { type: 'ee_block', x: 1018, y: 957, elev: 27, yaw: -0.1, solid: false },
    { type: 'ee_mill', x: 1150, y: 300 }, { type: 'ee_lathe', x: 1150, y: 560 },
    { type: 'ee_workbench', x: 1500, y: 600 }, { type: 'ee_workbench', x: 1200, y: 900 },
    ...[1000, 1018, 1036].map((x) => ({ type: 'ee_locker', x, y: 98, rot: FACE_S })),
    { type: 'ee_crate', x: 1655, y: 485 }, { type: 'ee_crate', x: 1655, y: 715 },
    { type: 'ee_forklift', x: 2025, y: 150, rot: FACE_S }, { type: 'ee_crate', x: 2080, y: 140 }, // (D200: its forks to the crates) { type: 'ee_crate', x: 2125, y: 140 },
    { type: 'ee_crate_lid', x: 2102, y: 172, yaw: -0.3 }, { type: 'ee_servers_off', x: 1640, y: 140 },
  ],

  decals: [
    { t: 'scuff', x: 1900, y: 1200, w: 160 }, { t: 'scuff', x: 1820, y: 900, w: 140, r: 0.3 }, { t: 'dirt', x: 2200, y: 620, w: 160 },
    { t: 'scuff', x: 1400, y: 560, w: 150 }, { t: 'dirt', x: 1380, y: 260, w: 120 },
  ],
  lights: [
    { x: 2229, y: 1330, kind: 'lamp', sx: 1.4, sz: 1.4 }, { x: 770, y: 2344, kind: 'lamp', sx: 1.4, sz: 1.4 }, // the braziers
    { x: 3150, y: 2600, kind: 'lamp', sx: 1, sz: 0.8 }, // (D200, the audit FA-11: the gate's pool — its lamps now; the barrier's red pool on the road gone, its beacon has one)
    { x: 2330, y: 640, kind: 'desk', sx: 1.2, sz: 1.2 }, // (D173: the table moved to the crates)
    { x: 2238, y: 541, kind: 'rack', sx: 1.3, sz: 1.3 }, { x: 2128, y: 349, kind: 'rack', sx: 1.3, sz: 1.3 }, { x: 2208, y: 716, kind: 'rack', sx: 1.3, sz: 1.3 },
    { x: 2344, y: 205, kind: 'desk', sx: 1.2, sz: 1.2 },
  ],

  // D173 (user: Mirek loops a search on bare ground and reacts to nothing — rethink it): the programmer at his work —
  // the crate he checks, the crate on the forklift, the laptop (his patrol's stops: the busy clip there; the photo waits for
  // him at one); a fight near, a shot, the alarm — he runs into the glass office and waits there for quiet, then back to
  // work; once photographed — at the office's desk. Never an enemy: unarmed, blind, the hero's rounds pass him (he lives:
  // level 10); he collides as a man
  enemies: [
    { type: 'mirek', x: 2278, y: 541, angle: PI, tag: 'mirek', harmless: true, protect: true, noCone: true, workStops: true,
      civilian: { hide: [2290, 140], hideFace: PI / 2, calm: 12, near: 650, after: { fact: 'photo', post: [2310, 262, -PI / 2] } },
      patrol: [[2278, 541, 8, PI], [2246, 716, 6, PI], [2330, 672, 6, -PI / 2]] },
    // --- the yard's watch (8): five on the roads, one in the booth, two at the towers' feet
    { type: 'mercenary', x: 500, y: 2485, angle: 0, patrol: [[500, 2485, 2, -PI / 2], [1400, 2485, 1.5, -PI / 2], [2500, 2485, 2.5, PI]] },
    { type: 'mercenary', x: 1900, y: 1300, angle: PI / 2, patrol: [[1900, 1300, 2, PI / 2], [1900, 1940, 1.5, 0], [1900, 2400, 2.5, -PI / 2]] },
    { type: 'mercenary', x: 450, y: 1275, angle: 0, patrol: [[450, 1275, 2, PI / 2], [1300, 1275, 1.5, PI / 2], [1700, 1275, 2.5, PI]] },
    { type: 'mercenary', x: 3205, y: 1350, angle: PI / 2, patrol: [[3205, 1350, 2.5, PI], [3205, 1940, 1.5, PI], [3205, 2400, 2.5, -PI / 2]] },
    { type: 'mercenary', x: 1050, y: 1940, angle: 0, patrol: [[1050, 1940, 2, PI / 2], [2700, 1940, 2, PI / 2], [1700, 1630, 1.5, -PI / 2]] },
    { type: 'mercenary', x: 3150, y: 2600, angle: PI },
    { type: 'mercenary', x: 250, y: 1570, angle: 0.4, patrol: [[250, 1570, 3, 0.4], [251, 1570, 3, 1.2]] },
    { type: 'mercenary', x: 3245, y: 1570, angle: PI - 0.4, patrol: [[3245, 1570, 3, PI - 0.4], [3246, 1570, 3, PI - 1.2]] },
    // --- the hall (7): four mercenaries, the machine gunner, two enforcers at the loading
    { type: 'gunner', x: 1900, y: 300, angle: PI / 2, patrol: [[1900, 300, 2.5, PI / 2], [1900, 640, 2, PI], [1900, 1000, 2.5, -PI / 2], [1900, 640, 2, PI]] }, // (D173: a look west mid-way — the spot behind the conveyor not safe for ever)
    { type: 'enforcer', x: 2392, y: 600, angle: PI }, // (D173: Corvin's man facing Mirek — in the shot)
    { type: 'enforcer', x: 2400, y: 980, angle: PI },
    { type: 'mercenary', x: 1250, y: 880, angle: 0, patrol: [[1250, 880, 2, -PI / 2], [1250, 300, 2, 0], [1560, 300, 2, PI / 2]] },
    { type: 'mercenary', x: 2000, y: 1040, angle: -PI / 2, patrol: [[2000, 1040, 2.5, -PI / 2], [2420, 1040, 2, PI]] },
    { type: 'mercenary', x: 2215, y: 360, angle: PI / 2 },
    { type: 'mercenary', x: 1520, y: 900, angle: -PI / 2, patrol: [[1520, 900, 2, PI], [1100, 1050, 2, -PI / 2]] },
  ],

  pickups: [
    ...STAIRS.map(doorSpot), // D203
    // the charges: the two boxcars of servers (their open sides) and the crates on the forklift
    // D216 (user: "the charge must sit right on its thing"): on the wagons' west sides (the boxcar 90 wide at x 2522), on
    // the servers' crate's lid
    { id: 'charge0', kind: 'plant', task: 'charges', x: 2468, y: 384, h: 60, ch: 0, mount: [2477, 384, 40, Math.PI, 1], dormant: true },
    { id: 'charge1', kind: 'plant', task: 'charges', x: 2468, y: 828, h: 60, ch: 0, mount: [2477, 828, 40, Math.PI, 1], dormant: true },
    { id: 'charge2', kind: 'plant', task: 'charges', x: 2208, y: 699, h: 34, ch: 0, mount: [2208, 712, 33, -Math.PI / 2, 0], dormant: true },
    { id: 'ammo_yard', kind: 'crate', item: 'ammo', count: 2, x: 2940, y: 2245 }, // (D172, the audit: it stood inside the pipe stack — north of it)
    { id: 'ammo_hall', kind: 'crate', item: 'ammo', count: 2, x: 1120, y: 1060 },
    { id: 'grenades_booth', kind: 'crate', item: 'grenades', count: 2, x: 3060, y: 2600 },
  ],

  // the alarm: only the escape's siren (the stealth before it is mandatory — the alarm then fails it); in the hall a
  // spotted hero fights (the alarm then brings no more — the plant's watch is all there)
  alarm: {
    radio: 3, first: 4, every: [8, 12], group: [1, 2], maxAlive: 4, types: ['mercenary', 'mercenary', 'gunner'],
    from: { hall: { x: 1899, y: 1060 }, gate: { x: 2690, y: 2960 }, east: { x: 3400, y: 1300 } }, during: ['escape'],
  },
  // the watchtowers' searchlights sweep the yard (lit 0.9 s — the alarm: the restart)
  searchlights: [
    { kind: 'sweep', x: 200, y: TRACK[0] + 20, top: 262, reach: 900, from: -0.35, to: 0.75, period: 11, radius: 72, spot: 0.9, during: ['sneak'] },
    { kind: 'sweep', x: 3295, y: TRACK[0] + 20, top: 262, reach: 900, from: PI - 0.75, to: PI + 0.35, period: 12, radius: 72, spot: 0.9, during: ['sneak'] },
  ],

  objectives: [
    { id: 'sneak', type: 'reach', room: HALL_ROOMS, noAlarm: true, textKey: 'obj.ee.sneak', target: [1899, 1120], done: 'inHall' },
    // D173 (the audits: shot from the walkway 47 m off — Mirek 8-20 px, nobody near the spot; on a small phone not at all):
    // two spots by the deal — behind the conveyor (19 m: the marker's) and in the glass office behind its desk (12 m,
    // under the guard's nose); each frames the deal; within `maxDist`, the targets in sight, nobody near suspicious,
    // Mirek at his work (the hold waits while he walks). D184 (user): a fight while the deal is on — it falls through:
    // mandatory stealth (a guard who saw him / heard the shots radios it — the alarm → failure 'dealBroken')
    { id: 'photo', type: 'photo', noAlarm: true, alarmFail: 'dealBroken', targets: [{ tag: 'mirek', atWork: true }, [2238, 541]], maxDist: 760, watch: 700,
      spots: [{ rect: [1636, 510, 1690, 690], zoom: 1.4, zoomTouch: 1.8, look: [2250, 620, 0], lookK: 0.6 }, { rect: [2300, 150, 2400, 190], zoom: 1.25, zoomTouch: 1.6, look: [2260, 600, 0] }],
      textKey: 'obj.ee.photo', target: [1663, 600], done: 'photo', startDialogue: 'fac.hall' },
    { id: 'charges', type: 'plant', textKey: 'obj.ee.plant', done: 'planted', startDialogue: 'fac.photo' },
    { id: 'escape', type: 'reach', room: 'gate', timer: 45, alarm: true, blast: [[2522, 384], [2522, 828], [2208, 716]], textKey: 'obj.ee.escape', target: [2690, 2760], done: 'out', startDialogue: 'fac.escape' },
    { id: 'exit', textKey: 'obj.ee.exit', target: 'exit', startDialogue: 'fac.out' },
  ],
  exit: { rect: [2600, 2880, 2780, 3020], x: 2690, y: 2950 },
};
