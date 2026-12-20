// D148 / D149 — Marseille, level 3 "The container terminal" (STORY_DESIGN_D133.md §6). D149 (user: rework it closer to
// the references): laid out from the catalogue's placement of the references themselves (NEW/marseille/L03/catalog.json)
// — L03-1.png: the fenced container yard (its containers, stacks, pallets, drums, forklifts, the floodlight masts, the
// gates), the dispatcher's brick office by the quay, the jetty with his motorboat; L03-2.png: the pier north of the yard
// (the gantry crane on its rails at the water, the cargo ship "Meridian" and its gangway, the box truck, crates, cages,
// containers, the access tower). A reference pixel → the world by the two mappings below (the yard ≈ 1.7 units a pixel
// across, 1.63 deep; the pier joined to it at the fence, its vehicle gate on the yard's). Data only (world units).
//
// Section 1 (yard): [стелс] the floodlights sweep the aisles, the night shift patrols — seen: the alarm (groups from the
// gates until it is cut in the office) and the dispatcher runs for his boat → [ЗАХВАТ ЖИВЫМ] the dispatcher, busy at his
// screens, from behind → [ДОПРОС] the ship, the berth, the hour; the pier gate opens.
// Section 2 (pier): [СНАЙПЕРСКАЯ ДУЭЛЬ] the glint in the crane's cab — cover to cover to the watch platform, its rifle,
// the shot → [ПРИКРЫТИЕ СВЕРХУ] 90 s from the platform while the crew lowers the gangway (one who reaches its foot —
// the crew is hit) → on board.
const W = (x0, y0, x1, y1, style, gaps = [], extra = {}) => ({ x0, y0, x1, y1, style, gaps, ...extra });
const FACE_S = 0, FACE_W = 1, FACE_N = 2, FACE_E = 3; // prop `rot`: where its front faces (catalogue 0 / 90 / 180 / 270° → S / E / N / W)
const PI = Math.PI;

/** L03-1 (the yard) → world. */
const Y1 = (px, py) => [Math.round(300 + (px - 100) * 1.7), Math.round(1330 + (py - 150) * 1.63)];
/** L03-2 (the pier) → world. */
const P2 = (px, py) => [Math.round(454 + px * 1.65), Math.round(507 + (py - 295) * 1.63)];
/** A prop at a reference point. */
const at = (map, type, px, py, o = {}) => { const [x, y] = map(px, py); return { type, x, y, ...o }; };

// the yard's containers (world centres; FACE_E / FACE_W lie along x — 366 × 73; FACE_S / FACE_N along y) and stacks
const BOX = { x: 366, y: 73 };
const YARD_BOXES = [
  // [type, x, y, along ('x' | 'y'), stacked type on top (or null)]
  ['mt_container_blue', 1045, 1431, 'x', 'mt_container_red'],
  ['mt_container_blue_20', 760, 1438, 'y', null],
  ['mt_container_green', 1600, 1394, 'x', null],
  ['mt_container_open_end', 2005, 1545, 'y', null],
  ['mt_container_red', 645, 1623, 'x', null],
  ['mt_container_open_side', 1123, 1599, 'x', null],
  ['mt_container_red', 1623, 1583, 'x', null],
  ['mt_container_green', 1667, 1814, 'x', 'mt_container_blue'],
  ['mt_container_green', 1026, 1780, 'x', null],
  ['mt_container_green', 569, 1907, 'y', null],
  ['mt_container_red', 1150, 1943, 'x', null],
  ['mt_container_blue', 600, 2244, 'x', 'mt_container_rust'], // (D159: off the west fence — the aisle along it was a sliver)
  ['mt_container_open_side', 1318, 2094, 'x', null],
  ['mt_container_blue', 1798, 2121, 'y', null],
  ['mt_container_blue', 1143, 2321, 'x', null],
  ['mt_container_red', 1697, 2281, 'y', null],
];
// D162 (user: the road realistic and whole — remodelled): one carriageway right across the map and on past both its
// edges (the slabs beyond are render only), a pavement with its kerb on each side, white paint as on a French road —
// the edge lines solid, the centre line dashed, the zebra at the yard's gate; the level's ends closed by safety posts
const ROAD = { x0: -1600, x1: 4900, n: 2520, s: 2692, zebra: 380 }; // the carriageway between its kerbs
const ROAD_PAINT = [
  { x: (ROAD.x0 + ROAD.x1) / 2, y: ROAD.n + 8, w: ROAD.x1 - ROAD.x0, d: 3.5 },
  { x: (ROAD.x0 + ROAD.x1) / 2, y: ROAD.s - 8, w: ROAD.x1 - ROAD.x0, d: 3.5 },
  ...Array.from({ length: 50 }, (_, k) => ROAD.x0 + 60 + k * 130).filter((x) => Math.abs(x - ROAD.zebra) > 90)
    .map((x) => ({ x, y: (ROAD.n + ROAD.s) / 2, w: 72, d: 3.5 })),
  ...Array.from({ length: 5 }, (_, k) => ({ x: ROAD.zebra, y: ROAD.n + 22 + k * 32, w: 84, d: 16 })),
];
/** D164: the street lights along the road's north pavement (x) — off the gates' gaps. */
const STREET_LIGHTS = [200, 640, 1080, 1520, 2010, 2400, 2840, 3200];
const SIZE = { mt_container_blue_20: [73, 182], mt_container_open_end: [97, 396], mt_container_open_side: [103, 366] };
function footprint([type, x, y, along]) {
  const [a, b] = SIZE[type] || [BOX.y, BOX.x]; // (width, length)
  return along === 'x' ? [x - b / 2, y - a / 2, x + b / 2, y + a / 2] : [x - a / 2, y - b / 2, x + a / 2, y + b / 2];
}
function yardBoxes() {
  const out = [];
  for (const c of YARD_BOXES) {
    const [type, x, y, along, top] = c;
    // (D150: an open-sided one shows its open side to the camera — south; an open end faces south too)
    const rot = type === 'mt_container_open_side' ? FACE_E : type === 'mt_container_open_end' ? FACE_S : along === 'x' ? (Math.round(x) % 2 ? FACE_W : FACE_E) : (Math.round(y) % 2 ? FACE_S : FACE_N);
    out.push({ type, x, y, rot });
    // (D160: an open one's roof apart — hidden while the hero is inside it)
    if (type === 'mt_container_open_side' || type === 'mt_container_open_end') out.push({ type: type === 'mt_container_open_side' ? 'mt_container_roof_side' : 'mt_container_roof_end', x, y, rot }); // (D163, user: the roof stays — the hero shows through it as the x-ray, as behind walls)
    if (top) out.push({ type: top, x, y, rot: rot ^ 2, elev: 78, solid: false }); // (stacked: drawn on top, the bottom one collides)
  }
  return out;
}

/**
 * D149: the yard as a grid of rooms for the enemies' way-finding (rule 14: rooms and their openings, no navmesh): the
 * rect cut into nx × ny cells; two neighbours are joined where their shared edge has the widest gap between the
 * containers (at least `clear` units from any) — so the routes go round the maze through its real gaps.
 */
function gridZones(prefix, rect, nx, ny, blocks, clear = 26) {
  const [x0, y0, x1, y1] = rect, cw = (x1 - x0) / nx, ch = (y1 - y0) / ny;
  const zones = [], openings = [];
  const id = (i, j) => `${prefix}${i}_${j}`;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    zones.push({ id: id(i, j), rect: [Math.round(x0 + i * cw), Math.round(y0 + j * ch), Math.round(x0 + (i + 1) * cw), Math.round(y0 + (j + 1) * ch)], floor: 'quay', light: 'dark', wallLights: false });
  }
  const gap = (px, py) => { let d = Infinity; for (const [a, b, c, e] of blocks) { const dx = Math.max(a - px, 0, px - c), dy = Math.max(b - py, 0, py - e); d = Math.min(d, Math.hypot(dx, dy)); } return d; };
  const best = (pts) => { let m = null, md = clear; for (const p of pts) { const d = gap(p[0], p[1]); if (d > md) { md = d; m = p; } } return m; };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const zx0 = x0 + i * cw, zy0 = y0 + j * ch;
    if (i + 1 < nx) { const x = Math.round(zx0 + cw), p = best(Array.from({ length: 13 }, (_, k) => [x, Math.round(zy0 + ch * (k + 0.5) / 13)])); if (p) openings.push({ x: p[0], y: p[1], zones: [id(i, j), id(i + 1, j)] }); }
    if (j + 1 < ny) { const y = Math.round(zy0 + ch), p = best(Array.from({ length: 13 }, (_, k) => [Math.round(zx0 + cw * (k + 0.5) / 13), y])); if (p) openings.push({ x: p[0], y: p[1], zones: [id(i, j), id(i, j + 1)] }); }
  }
  return { zones, openings };
}
const YARD = gridZones('y', [300, 1330, 2110, 2474], 6, 4, YARD_BOXES.map(footprint));

const OFFICE_ROOMS = ['office_ctrl', 'office_shop'];
const DOOR = (x, y, rot) => ({ x, y, elev: 0, view: 'mt_door_entry', rot, frame: 0x3a3632 });
const STAIRS = [
  { id: 'o_west', walk: true, area: 'office', door: DOOR(2120.75, 2132, 3), out: [2162, 2132, 0], to: 'y_west', leads: ['port'], label: 'hud.goOut' },
  { id: 'y_west', walk: true, area: 'port', door: DOOR(2099.25, 2132, 1), out: [2058, 2132, PI], to: 'o_west', leads: ['office'], label: 'hud.goIn' },
  { id: 'o_back', walk: true, area: 'office', door: DOOR(2272, 2070.75, 0), out: [2272, 2112, PI / 2], to: 'q_back', leads: ['port'], label: 'hud.goOut' },
  { id: 'q_back', walk: true, area: 'port', door: DOOR(2272, 2049.25, 2), out: [2272, 2008, -PI / 2], to: 'o_back', leads: ['office'], label: 'hud.goIn' },
  { id: 'o_front', walk: true, area: 'office', door: DOOR(2265, 2359.25, 2), out: [2265, 2316, -PI / 2], to: 'f_front', leads: ['port'], label: 'hud.goOut' },
  { id: 'f_front', walk: true, area: 'port', door: DOOR(2265, 2380.75, 0), out: [2265, 2422, PI / 2], to: 'o_front', leads: ['office'], label: 'hud.goIn' },
];
const doorSpot = (s) => ({ id: `door_${s.id}`, kind: 'door', stairs: s.id, x: s.door.x, y: s.door.y, elev: 0, view: s.door.view, rot: s.door.rot, frame: s.door.frame, label: s.label });

export const TERMINAL = {
  id: 'terminal',
  nameKey: 'level.terminal.name',
  descKey: 'level.terminal.desc',
  location: 'marseille',
  requires: 'flat',
  preview: 'assets/ui/previews/terminal.webp',
  width: 3300,
  height: 2720,
  wallHeight: 78,
  wallThickness: 20,
  outdoor: true,
  buildingRect: [2110, 2060, 2420, 2370], // (the dispatcher's office)
  playerSpawn: { x: 380, y: 2560, angle: -PI / 2 }, // on the road, at the yard's vehicle gate
  menuModes: ['mission'],
  modes: { mission: {} },
  loadout: { weapons: ['pistol_sd', 'rifle'], grenades: { frag: 2 } }, // (D167: two slots — the SMG left behind; the tower's sniper rifle swaps for the M4A1)
  enemyTypes: ['cleaner', 'assaulter', 'shield', 'sniper', 'dispatcher'],
  // D151 (the user's sounds; STORY_DESIGN_D133: the dawn rain): the rain (muffled in the office), his boat started
  sounds: ['rainLoop', 'boat'],
  ambience: { rain: true },
  indoor: { zones: OFFICE_ROOMS },
  // D203 (user: "a building its own zone — its door shut, E at it, the street gone"): the dispatcher's office is its own
  // picture; its three doors are gone through (the dispatcher too, running for his boat: core/LevelWorld.js `walk`)
  stairs: STAIRS,
  scenes: { inside: ['office'], shells: [{ rect: [2110, 2060, 2420, 2370], rise: 56, ridge: 'y', tiles: 'tiles', gable: 'brick' }] },
  // D158 (user: model and fill the empty space): the harbour round the map — water past its edges, a row of
  // warehouses south of the road and west of the lot (render3d/OfficeScene.js buildBlock: never walked)
  outside: 'water',
  blocks: [
    { rect: [-320, 2727, 520, 2960], h: 80, wall: 'brick', roof: 'flat' },
    { rect: [520, 2727, 1250, 2960], h: 92, wall: 'painted_steel', roof: 'flat' },
    { rect: [1250, 2727, 1900, 2960], h: 86, wall: 'painted_steel', ridge: 'x', rise: 30 },
    { rect: [1900, 2727, 2540, 2960], h: 78, wall: 'brick', roof: 'flat' },
    { rect: [-320, 1323, -7, 1900], h: 84, wall: 'painted_steel', roof: 'flat' },
    { rect: [-320, 1900, -7, 2470], h: 76, wall: 'brick', ridge: 'y', rise: 30 }, // (D162: up to the road — it goes on west)
    // D159 / D162: the pavements — slabs of flagstones with a concrete kerb (render only, walked over), right along the
    // road and past the level; its carriageway past the level's edges (the asphalt of the road zone goes on in them)
    { rect: [ROAD.x0, 2478, ROAD.x1, ROAD.n], h: 1.2, wall: 'formwork', roof: 'flat', top: 'sidewalk', lip: false },
    { rect: [ROAD.x0, ROAD.s, ROAD.x1, 2727], h: 1.2, wall: 'formwork', roof: 'flat', top: 'sidewalk', lip: false },
    { rect: [ROAD.x0, ROAD.n, 0, ROAD.s], h: 0.05, wall: 'formwork', roof: 'flat', top: 'road', lip: false },
    { rect: [3300, ROAD.n, ROAD.x1, ROAD.s], h: 0.05, wall: 'formwork', roof: 'flat', top: 'road', lip: false },
    // …and the warehouses on along it
    { rect: [2540, 2727, 3300, 2960], h: 84, wall: 'painted_steel', roof: 'flat' },
    { rect: [3300, 2727, 4100, 2960], h: 90, wall: 'brick', ridge: 'x', rise: 30 },
    { rect: [4100, 2727, 4900, 2960], h: 76, wall: 'painted_steel', roof: 'flat' },
    { rect: [-1100, 2727, -320, 2960], h: 88, wall: 'painted_steel', ridge: 'x', rise: 30 },
    { rect: [-1600, 2727, -1100, 2960], h: 80, wall: 'brick', roof: 'flat' },
    { rect: [-1600, 1900, -320, 2470], h: 82, wall: 'brick', roof: 'flat' },
  ],
  spriteWalls: { fence: 'port_fence', rail: 'port_rail' }, // (the port's own chain-link and guardrail)
  // D199 (user: the light by the time of the story — night darker, dusk / sunset a little darker and warm, rain darker; indoors the lamps keep theirs, the rest darker): the rain before dawn
  // D200 (the audit, TE-01: a neutral midday overcast, no dawn): the low sun under the rain clouds from the east, warm
  lighting: { hemi: 1.05, key: 0.78, exposure: 1.36, /* D203 (user: the dark levels a little lighter — the sniper, the paths seen) */ sky: 0x8c94b0, ground: 0x2a2622, sun: 0xffb27a, background: 0x1a1418, sunDir: [560, 180, -120] }, // (the wet quay is darker itself — the light a touch up from the audit's)
  // D224 (the lighting audit L3: the dawn sun's long wall shadows across the rooms): the dispatch office lit from its
  // ceiling — a near-vertical key, the fill −10 %; the exposure as outside
  areaLighting: { office: { hemi: 0.95, key: 0.35, exposure: 1.36, sky: 0x9ca4bc, ground: 0x2a2622, sun: 0xffe6c8, sunDir: [-60, 900, 80] } },

  zones: ([
    // --- the water and the ship (its deck raised over the water, the bridge house a block)
    { id: 'water_n', rect: [0, 0, 3300, 90], floor: 'water', light: 'dark', wallLights: false },
    { id: 'water_w', rect: [0, 90, 1010, 507], floor: 'water', light: 'dark', wallLights: false },
    { id: 'water_e', rect: [2930, 90, 3300, 507], floor: 'water', light: 'dark', wallLights: false },
    { id: 'water_s1', rect: [1010, 480, 2196, 507], floor: 'water', light: 'dark', wallLights: false },
    { id: 'water_s2', rect: [2256, 480, 2930, 507], floor: 'water', light: 'dark', wallLights: false },
    { id: 'water_pier_w', rect: [0, 507, 454, 1330], floor: 'water', light: 'dark', wallLights: false },
    { id: 'water_pier_e', rect: [3213, 507, 3300, 1330], floor: 'water', light: 'dark', wallLights: false },
    { id: 'water_ne', rect: [2380, 1330, 3300, 1420], floor: 'water', light: 'dark', wallLights: false },
    { id: 'water_jetty', rect: [2560, 1420, 3300, 1500], floor: 'water', light: 'dark', wallLights: false },
    { id: 'water_boat', rect: [2380, 1500, 3300, 2060], floor: 'water', light: 'dark', wallLights: false },
    { id: 'water_se', rect: [2540, 2060, 3300, 2474], floor: 'water', light: 'dark', wallLights: false }, // (D162: the road goes on along it)
    { id: 'lot_w', rect: [0, 1330, 300, 2474], floor: 'road', light: 'dark', wallLights: false }, // (outside the fence)
    { id: 'deck', rect: [1010, 90, 2540, 480], floor: 'deck_plate', light: 'dark', wallLights: false, elev: 40, side: 'bulwark' },
    { id: 'bridge', rect: [2540, 90, 2930, 480], floor: 'deck_plate', light: 'dark', wallLights: false, elev: 112, side: 'bulwark' },
    // (D173, user: "the gangway already stands, yet one waits for it"): drawn by its own model, raised against the hull and
    // lowered as the crew works (the cover's progress) — render3d/OfficeScene.js `bridge`
    { id: 'gangway', rect: [2196, 480, 2256, 600], floor: 'grating', light: 'dark', wallLights: false, steps: { axis: 'y', from: 40, to: 0, n: 5 }, bridge: { task: 'cover', fact: 'gangway', under: [[2196, 480, 2256, 507, 'water'], [2196, 507, 2256, 600, 'quay']] } },
    // --- the pier (round the watch platform and its steps)
    { id: 'pier_w', rect: [454, 507, 1440, 1330], floor: 'quay', light: 'dark', wallLights: false },
    { id: 'pier_n', rect: [1440, 600, 1580, 840], floor: 'quay', light: 'dark', wallLights: false },
    { id: 'pier_gw', rect: [1440, 507, 2196, 600], floor: 'quay', light: 'dark', wallLights: false },
    { id: 'pier_ge', rect: [2256, 507, 3213, 600], floor: 'quay', light: 'dark', wallLights: false },
    { id: 'tower', rect: [1440, 840, 1580, 960], floor: 'grating', light: 'dark', wallLights: false, elev: 70, side: 'open', /* (D200, the audit TE-10: on legs — mt_platform_legs) */ zoom: 1.65, zoomTouch: 1.85, look: [1180, 800, 248], lookK: 0.35, lookKTouch: 0.2 }, // (D173, user: the camera not so far out — everyone seen well: closer, framed a third of the way, the sniper rifle's lean shows the far end) // (D168: [x, y, height] — his body up on the crane's walkway, not the water under it; pulled back: he and the hero both on the screen)
    { id: 'tower_steps', rect: [1440, 960, 1580, 1080], floor: 'grating', light: 'dark', wallLights: false, steps: { axis: 'y', from: 70, to: 0, n: 6 } },
    { id: 'pier_s', rect: [1440, 1080, 1580, 1330], floor: 'quay', light: 'dark', wallLights: false },
    { id: 'pier_e', rect: [1580, 600, 3213, 1330], floor: 'quay', light: 'dark', wallLights: false },
    // --- the yard (its grid of rooms); east of it the quay strip along the water (the jetty off it), the dispatcher's
    // office at the road (L03-1: the control room behind, the workshop in front), its front, the strip beside it
    ...YARD.zones,
    { id: 'quay_n', rect: [2110, 1330, 2380, 2060], floor: 'quay', light: 'dark', wallLights: false },
    { id: 'jetty', rect: [2380, 1420, 2560, 1500], floor: 'planks', light: 'dark', wallLights: false },
    { id: 'office_ctrl', rect: [2110, 2060, 2420, 2200], floor: 'grating', light: 'dim', wallLights: false },
    { id: 'office_shop', rect: [2110, 2200, 2420, 2370], floor: 'quay', light: 'dim', wallLights: false },
    { id: 'quay_e', rect: [2420, 2060, 2540, 2370], floor: 'quay', light: 'dark', wallLights: false },
    { id: 'office_front', rect: [2110, 2370, 2540, 2474], floor: 'quay', light: 'dark', wallLights: false },
    { id: 'road', rect: [0, 2474, 3300, 2720], floor: 'road', light: 'dark', wallLights: false }, // (D162: right across the map)
  ]).map((z) => ({ ...z, area: OFFICE_ROOMS.includes(z.id) ? 'office' : 'port' })), // (D203: the office's scene, the port's)

  walls: [
    // the quay's edges (the water) and the jetty's
    W(454, 507, 2196, 507, 'edge'), W(2256, 507, 3213, 507, 'edge'), W(454, 507, 454, 1330, 'edge'), W(3213, 507, 3213, 1330, 'edge'),
    W(2196, 480, 2196, 600, 'edge'), W(2256, 480, 2256, 600, 'edge'), // the gangway's sides (D173: its railings — its model's)
    W(2380, 1330, 2380, 1420, 'edge'), W(2380, 1500, 2380, 2060, 'edge'), W(2380, 1420, 2560, 1420, 'edge'), W(2380, 1500, 2560, 1500, 'edge'), W(2560, 1420, 2560, 1500, 'edge'),
    W(2420, 2060, 2540, 2060, 'edge'), W(2540, 2060, 2540, 2474, 'edge'),
    W(2540, 2474, 4900, 2474, 'rail'), // D162: the road along the water — its guardrail (on past the map's edge, as the road)
    // the ship: its railing round the raised deck; the bridge house's foot
    W(1010, 90, 2540, 90, 'rail', [], { elev: 40 }), W(1010, 90, 1010, 480, 'rail', [], { elev: 40 }), W(1010, 480, 2540, 480, 'rail', [[2196, 2256]], { elev: 40 }),
    W(2540, 90, 2540, 480, 'edge'),
    // the watch platform's railing (up on it) and its stair's
    // D203 (user: "where the sniper rifle is fired — solid railings to hide behind: the sniper must not shoot the platform
    // while the hero is in cover"): a steel bulwark round it (low cover: crouched behind it, he is not seen — the sniper's
    // aim falls back; up to shoot, he is)
    W(1440, 840, 1580, 840, 'bulwark', [], { elev: 70, thick: 4 }), W(1440, 840, 1440, 960, 'bulwark', [], { elev: 70, thick: 4 }), W(1580, 840, 1580, 960, 'bulwark', [], { elev: 70, thick: 4 }),
    W(1440, 960, 1440, 1080, 'rail'), W(1580, 960, 1580, 1080, 'rail'),
    // the fences: between the pier and the yard / the quay (only the vehicle gate), round the yard (its gates to the
    // road) and the office's front
    W(454, 1330, 2110, 1330, 'fence', [[990, 1070]]), W(300, 1330, 454, 1330, 'fence'), W(2110, 1330, 2380, 1330, 'fence'), W(2380, 1330, 3213, 1330, 'edge'),
    W(300, 1330, 300, 2474, 'fence'), W(300, 2474, 2110, 2474, 'fence', [[330, 430], [1885, 1965]]), W(2110, 2474, 2540, 2474, 'fence'),
    // the dispatcher's office (brick): the control room (doors to the yard and to the quay), the workshop behind its
    // wall (a doorway), the front door to the road side
    W(2110, 2060, 2420, 2060, 'brick'), W(2110, 2060, 2110, 2370, 'brick'), W(2420, 2060, 2420, 2370, 'brick'), // (D203: its doors — level.stairs)
    W(2110, 2370, 2420, 2370, 'brick'), W(2110, 2200, 2420, 2200, 'brick', [[2128, 2192]]),
  ],

  doors: [
    { id: 'gangway_gate', x: 2226, y: 600, axis: 'x', width: 60, kind: 'bar', lock: 'gangway' }, // (lowered: open; D173: at its foot, no leaf — the raised gangway is the bar; the mesh gate at its top read as stuck in the hull)
    { id: 'pier_gate', x: 1030, y: 1330, axis: 'x', width: 80, kind: 'gate', lock: 'pierGate', zones: ['pier_w', 'y2_0'] },
    // (D203: the office's three doors — doors to go through: level.stairs)
  ],
  openings: [
    ...YARD.openings,
    { x: 2226, y: 600, zones: ['gangway', 'pier_e'] },
    { x: 1440, y: 700, zones: ['pier_w', 'pier_n'] }, { x: 1510, y: 600, zones: ['pier_n', 'pier_gw'] }, { x: 1580, y: 700, zones: ['pier_n', 'pier_e'] },
    { x: 1440, y: 553, zones: ['pier_w', 'pier_gw'] }, { x: 2600, y: 600, zones: ['pier_ge', 'pier_e'] },
    { x: 1510, y: 960, zones: ['tower', 'tower_steps'] }, { x: 1510, y: 1080, zones: ['tower_steps', 'pier_s'] },
    { x: 1440, y: 1200, zones: ['pier_w', 'pier_s'] }, { x: 1580, y: 1200, zones: ['pier_s', 'pier_e'] },
    { x: 2110, y: 1500, zones: ['y5_0', 'quay_n'] }, { x: 2110, y: 1760, zones: ['y5_1', 'quay_n'] }, { x: 2110, y: 1980, zones: ['y5_2', 'quay_n'] },
    { x: 2380, y: 1460, zones: ['quay_n', 'jetty'] }, { x: 2160, y: 2200, zones: ['office_ctrl', 'office_shop'] },
    { x: 2110, y: 2420, zones: ['y5_3', 'office_front'] }, { x: 2480, y: 2370, zones: ['office_front', 'quay_e'] },
    { x: 380, y: 2474, zones: ['road', 'y0_3'] }, { x: 1925, y: 2474, zones: ['road', 'y5_3'] },
    { x: 150, y: 2474, zones: ['lot_w', 'road'] }, // D162
  ],

  props: [
    // ===================== the yard (L03-1) =====================
    ...yardBoxes(),
    // pallets stacked (5, 4, 4, 6, 4, 5 high), drums, forklifts, crates
    ...[0, 1, 2, 3, 4].map((k) => at(Y1, 'mt_pallet', 250, 169, { elev: k * 4.5 })), ...[0, 1, 2, 3].map((k) => at(Y1, 'mt_pallet', 1110, 202, { elev: k * 4.5 })),
    ...[0, 1, 2, 3].map((k) => at(Y1, 'mt_pallet', 1127, 255, { elev: k * 4.5 })), ...[0, 1, 2, 3, 4, 5].map((k) => at(Y1, 'mt_pallet', 677, 792, { elev: k * 4.5 })),
    ...[0, 1, 2, 3].map((k) => at(Y1, 'mt_pallet', 719, 798, { elev: k * 4.5 })), ...[0, 1, 2, 3, 4].map((k) => at(Y1, 'mt_pallet', 1011, 735, { elev: k * 4.5 })),
    at(Y1, 'mt_drum_striped', 212, 197), at(Y1, 'mt_drum_striped', 239, 195), at(Y1, 'mt_drum_blue', 262, 190),
    at(Y1, 'mt_drum_red', 824, 488), at(Y1, 'mt_drum_blue', 844, 479), at(Y1, 'mt_drum_striped', 868, 483),
    { type: 'mt_forklift', x: 334, y: 1830, rot: FACE_S }, at(Y1, 'mt_forklift', 1079, 703, { rot: FACE_W, yaw: 0.15 }), // (D159: parked along the fence, not across its aisle)
    at(Y1, 'mt_crate', 650, 330), at(Y1, 'mt_box', 668, 345), // (D200, the audit TE-08: solid — the hero walked through them)
    // (cargo inside the open containers — D160: solid, against their back walls: a way past it, cover in there)
    { type: 'mt_crate', x: 1100, y: 1572 }, { type: 'mt_crate', x: 1140, y: 1572 }, { type: 'mt_box', x: 1120, y: 1572, elev: 32.4, solid: false },
    { type: 'mt_box', x: 1240, y: 2066 }, { type: 'mt_crate', x: 1380, y: 2068 },
    ...[0, 1, 2].map((k) => ({ type: 'mt_pallet', x: 2005, y: 1440, elev: k * 4.5 })), ...[0, 1].map((k) => ({ type: 'mt_pallet', x: 2005, y: 1520, elev: k * 4.5 })),
    { type: 'mt_crate', x: 2005, y: 1372 }, { type: 'mt_box', x: 2005, y: 1372, elev: 32.4, solid: false }, { type: 'mt_crate', x: 2008, y: 1412 },
    // the floodlight masts, the fences' posts and lanterns, the gates standing open
    at(Y1, 'mt_mast', 163, 231), at(Y1, 'mt_mast', 1283, 233),
    // (D216, user: every door a body — the open leaves hung on their posts, swung out 90° clear of the gateways: the yard's on
    // the road gate's west post, the pedestrian gate's on its east one)
    { type: 'mt_gate_leaf', x: 333, y: 2519, rot: FACE_E }, { type: 'mt_gate_ped', x: 1962, y: 2498, rot: FACE_E },
    // (D200, the audit TE-05: the pier gate's decor leaves stood open through the chain-link while its door drew it shut — gone)
    ...[600, 1110, 1400, 1800].map((x) => ({ type: 'mt_fence_lantern', x, y: 1340, rot: FACE_S })), // (D200 TE-06: 1110 — the pier gate's pool its lamp)
    ...[1600, 2000].map((y) => ({ type: 'mt_fence_lantern', x: 301, y, rot: FACE_E })), // (D181: on the fence — it floated 10 off)
    { type: 'mt_hazard_strip', x: 430, y: 2484, rot: FACE_S }, { type: 'mt_drain', x: 1100, y: 2420 },
    // D159 (user: a better stealth level): low cover at the aisles' container ends — places to crouch out of sight
    ...[[1250, 2378], [1650, 1641], [940, 1943], [1530, 2094], [2040, 2440]].map(([x, y]) => ({ type: 'mt_crate', x, y })),
    { type: 'mt_drum_blue', x: 1690, y: 1648 }, { type: 'mt_drum_striped', x: 935, y: 1978 }, { type: 'mt_box', x: 1250, y: 2378, elev: 32.4, solid: false },
    // D158 (user: fill the empty space) — the lot outside the fence: a stack of containers, a parked truck, pallets,
    // drums; the road: trucks parked along its far side; the pier's east end: a stack, crates and drums by the fence
    // (all clear of the patrols' and the waves' ways); boats moored in the water
    { type: 'mt_container_blue', x: 110, y: 1720, rot: FACE_S }, { type: 'mt_container_red', x: 110, y: 1720, rot: FACE_N, elev: 78, solid: false },
    { type: 'mt_truck', x: 150, y: 2230, rot: FACE_S },
    ...[0, 1, 2, 3].map((k) => ({ type: 'mt_pallet', x: 60, y: 1440, elev: k * 4.5 })), ...[0, 1, 2].map((k) => ({ type: 'mt_pallet', x: 96, y: 1446, elev: k * 4.5 })),
    { type: 'mt_drum_blue', x: 230, y: 2420 }, { type: 'mt_drum_red', x: 252, y: 2428 }, { type: 'mt_crate', x: 60, y: 2000 },
    { type: 'mt_truck', x: 1100, y: 2646, rot: FACE_E }, { type: 'mt_truck', x: 1720, y: 2646, rot: FACE_W }, { type: 'mt_truck', x: 2260, y: 2646, rot: FACE_E },
    // D164 (user: street lamps where the street is lit, the light from their lamps): street lights on the north pavement,
    // their arms out over the carriageway — the pools under their heads (data/lighting.js street_light), the gaps
    // between them dark; (D159 / D162 the jetty lanterns stood here, the pools on the road apart from them)
    ...STREET_LIGHTS.map((x) => ({ type: 'street_light', x, y: 2497, rot: FACE_S })),
    // …the storm drains at the kerbs
    ...[860, 1740, 2620].map((x) => ({ type: 'mt_drain', x, y: ROAD.n + 5, rot: FACE_S, solid: false })),
    ...[520, 1300, 2180, 3060].map((x) => ({ type: 'mt_drain', x, y: ROAD.s - 5, rot: FACE_N, solid: false })),
    // D162: the road closed at the map's ends — safety posts across the carriageway
    ...[24, 3276].flatMap((x) => [2540, 2568, 2596, 2624, 2652, 2680].map((y) => ({ type: 'mt_safety_post', x, y }))),
    { type: 'mt_container_red_20', x: 3080, y: 700, rot: FACE_E }, { type: 'mt_container_blue_20', x: 3080, y: 700, rot: FACE_W, elev: 78, solid: false },
    { type: 'mt_crate', x: 2990, y: 1290 }, { type: 'mt_crate', x: 3030, y: 1294 }, { type: 'mt_crate', x: 3010, y: 1292, elev: 32.4, solid: false },
    { type: 'mt_drum_striped', x: 3100, y: 1300 }, { type: 'mt_drum_blue', x: 3122, y: 1296 }, { type: 'mt_cage_empty', x: 3170, y: 1290 },
    // (D181: the hulls sunk a third in the water)
    { type: 'mt_boat', x: 3060, y: 2020, rot: FACE_E, yaw: 0.3, solid: false, elev: -16 }, { type: 'mt_boat', x: 2880, y: 2290, rot: FACE_E, yaw: -0.2, solid: false, elev: -16 }, // (D162: off the road — in the water by it)
    { type: 'mt_boat', x: 260, y: 300, rot: FACE_E, yaw: -0.15, solid: false, elev: -16 },
    // ===================== the office (L03-1, right) =====================
    // the control room: the bookcase, the window, the back door; the L-desk — two screens, the radio, the phone, the
    // laptop — the chair pushed back, boxes of files, the shelf; a strip light, damp
    { type: 'mt_bookcase', x: 2134, y: 2075.7, rot: FACE_S }, { type: 'mt_binders', x: 2134, y: 2075, elev: 48.6 },
    { type: 'mt_storage_box', x: 2160, y: 2077 }, { type: 'mt_storage_box', x: 2160, y: 2077, elev: 9.6 },
    { type: 'mt_window_upper', x: 2196, y: 2070.8, rot: FACE_S }, { type: 'mt_strip_light', x: 2196, y: 2072.9, rot: FACE_S, elev: 22 },
    // (D203: the office's back door — a door to go through now: level.stairs)
    // D151: the printer under the window, the cork board of shifts and notes, the port's plan over his desk, the clock
    { type: 'mt_printer', x: 2196, y: 2076.5, rot: FACE_S }, { type: 'mt_noticeboard', x: 2322, y: 2070.8, rot: FACE_S },
    { type: 'mt_port_plan', x: 2372, y: 2070.8, rot: FACE_S }, { type: 'mt_wall_clock', x: 2229, y: 2070.8, rot: FACE_S },
    { type: 'mt_control_desk', x: 2366, y: 2099, rot: FACE_S }, { type: 'mt_window_side', x: 2409.3, y: 2150, rot: FACE_W },
    { type: 'mt_monitor_blue', x: 2346, y: 2083, elev: 23.1, rot: FACE_S }, { type: 'mt_monitor_cyan', x: 2382, y: 2086, elev: 23.1, rot: FACE_S, yaw: -0.35 },
    { type: 'mt_keyboard', x: 2350, y: 2095, elev: 23.1 }, { type: 'mt_mouse', x: 2366, y: 2096, elev: 23.1 }, { type: 'mt_laptop', x: 2396, y: 2112, elev: 23.1, yaw: -0.6 }, // (D181: on the desk — they floated in its knee space; D200, the audit TE-14: the laptop had been swallowed by this comment)
    { type: 'mt_radio', x: 2332, y: 2090, elev: 23.1 }, { type: 'mt_receiver', x: 2397, y: 2122, elev: 23.1 }, { type: 'mt_mic', x: 2343, y: 2096, elev: 23.1 },
    { type: 'mt_desk_accessory', x: 2398, y: 2088, elev: 23.1 }, { type: 'mt_task_chair', x: 2398, y: 2156, rot: FACE_N, yaw: 0.7 },
    // the workshop: the lockers, the shelf of parts bins, the alarm's panel on its back wall; the workbench (tools, a
    // case, a tin) under its lamp; crates and boxes in the corner, the hose
    { type: 'mt_lockers', x: 2246, y: 2218.4, rot: FACE_S }, { type: 'mt_lockers', x: 2288, y: 2218.4, rot: FACE_S },
    { type: 'mt_shelf', x: 2338, y: 2216.5, rot: FACE_S }, { type: 'mt_parts_bin', x: 2330, y: 2216, elev: 35.1 }, { type: 'mt_parts_bin', x: 2346, y: 2216, elev: 35.1 },
    { type: 'mt_parts_bin', x: 2338, y: 2217, elev: 18 }, { type: 'mt_strip_light', x: 2288, y: 2212.9, rot: FACE_S, elev: 22 },
    { type: 'mt_junction', x: 2212, y: 2213.6, rot: FACE_S }, { type: 'mt_hazard_strip', x: 2224, y: 2210.8, rot: FACE_S },
    { type: 'mt_workbench', x: 2398.9, y: 2296, rot: FACE_W }, { type: 'mt_hand_tools', x: 2398, y: 2278, elev: 28.6 }, { type: 'mt_bench_case', x: 2400, y: 2300, elev: 28.6 },
    { type: 'mt_parts_tin', x: 2396, y: 2316, elev: 28.6 }, { type: 'mt_work_light', x: 2409.3, y: 2270, rot: FACE_W }, { type: 'mt_hose', x: 2409.3, y: 2345, rot: FACE_W },
    // (D159: the way from its south door to the control room's doorway kept clear — the cases and boxes off it)
    { type: 'mt_storage_box', x: 2340, y: 2353 }, { type: 'mt_pallet', x: 2336, y: 2298 },
    { type: 'mt_carton', x: 2328, y: 2294, elev: 4.5 }, { type: 'mt_carton', x: 2345, y: 2300, elev: 4.5 }, { type: 'mt_carton', x: 2336, y: 2297, elev: 17.4 },
    // its front (to the road): two windows, the lamp over the door standing open, the hose reel, the downpipes, the stains
    { type: 'mt_window_warm', x: 2165, y: 2380.8, rot: FACE_S }, { type: 'mt_window_warm', x: 2362, y: 2380.8, rot: FACE_S },
    { type: 'mt_caged_lantern', x: 2265, y: 2385, rot: FACE_S }, { type: 'mt_hose', x: 2396, y: 2384.3, rot: FACE_S },
    { type: 'mt_downpipe', x: 2116, y: 2382.1, rot: FACE_S }, { type: 'mt_downpipe', x: 2414, y: 2382.1, rot: FACE_S },
    { type: 'mt_brick_runoff', x: 2205, y: 2380.8, rot: FACE_S }, { type: 'mt_brick_runoff', x: 2320, y: 2380.8, rot: FACE_S },
    { type: 'mt_drain', x: 2265, y: 2392 }, // (D203: its front door — level.stairs)
    { type: 'mt_gooseneck', x: 2409.3, y: 2120, rot: FACE_W }, { type: 'mt_window_dark', x: 2120.7, y: 2280, rot: FACE_E },
    // the strip beside the office and its front: bollards, fenders, the ladder down to the water, a lantern
    { type: 'mt_bollard', x: 2525, y: 2110 }, { type: 'mt_bollard', x: 2525, y: 2300 }, { type: 'mt_bollard', x: 2525, y: 2450 },
    { type: 'mt_fender', x: 2546, y: 2200, rot: FACE_E }, { type: 'mt_fender', x: 2546, y: 2380, rot: FACE_E }, { type: 'mt_quay_ladder', x: 2547, y: 2250, rot: FACE_E },
    { type: 'mt_jetty_lantern', x: 2528, y: 2075 }, { type: 'mt_case', x: 2440, y: 2450 }, { type: 'mt_drum_blue', x: 2160, y: 2440 }, { type: 'mt_drum_striped', x: 2180, y: 2448 },
    // ===================== the quay strip along the yard, the jetty and the dispatcher's boat =====================
    { type: 'mt_container_red', x: 2200, y: 1720, rot: FACE_N }, { type: 'mt_drum_red', x: 2136, y: 1556 }, { type: 'mt_drum_banded', x: 2140, y: 1576 },
    { type: 'mt_crate', x: 2150, y: 2025 }, { type: 'mt_crate', x: 2150, y: 2025, elev: 32.4, solid: false }, { type: 'mt_cage', x: 2192, y: 2030 },
    ...[1390, 1560, 1780, 1990].map((y) => ({ type: 'mt_bollard', x: 2366, y })), { type: 'mt_hawser', x: 2316, y: 1640 },
    ...[1700, 1880].map((y) => ({ type: 'mt_fender', x: 2386, y, rot: FACE_E })), { type: 'mt_drain', x: 2300, y: 1840 },
    { type: 'mt_pile', x: 2392, y: 1412 }, { type: 'mt_pile', x: 2552, y: 1412 }, { type: 'mt_pile', x: 2552, y: 1508 }, { type: 'mt_pile', x: 2470, y: 1508 },
    { type: 'mt_jetty_lantern', x: 2396, y: 1428 }, { type: 'mt_jetty_lantern', x: 2548, y: 1428 }, { type: 'mt_hawser', x: 2500, y: 1462 },
    { type: 'mt_boat', x: 2680, y: 1560, rot: FACE_E, yaw: 0.25, solid: false, elev: -16 }, // (D200 TE-04: its outboard and fenders its model's own)

    // ===================== the pier (L03-2) =====================
    // the gantry crane at the water (its cab over the water: the sniper), its rails, its lifting gear
    // D203 (user: "on the terminal the sniper is not seen" — from the watch platform, the camera on the hero, the crane
    // stood wholly off the screen's left edge): the crane moved east over the container stack, its sniper on its east
    // walkway's south end — in the view from the platform
    { type: 'mt_crane', x: 1110, y: 660 }, { type: 'mt_crane_cab', x: 975, y: 660, elev: 228, rot: FACE_S },
    // D203 (user: "the sniper is not seen"): the walkway's work lamps either side of him — his figure against their light
    { type: 'mt_caged_lantern', x: 1193, y: 766, elev: 228, rot: FACE_S, solid: false }, { type: 'mt_caged_lantern', x: 1193, y: 834, elev: 228, rot: FACE_S, solid: false }, // (D151: the sniper on its walkway; D168: the cab on its own platform west of it — he stands in the open)
    { type: 'mt_spreader', x: 1170, y: 560, elev: 150 }, { type: 'mt_hoist', x: 1170, y: 560, elev: 200 },
    ...[1040, 1180].flatMap((x) => [660, 750, 840, 930, 1020, 1110, 1200, 1290].map((y) => ({ type: 'mt_rails', x, y }))), // (D181: under both of the crane's legs)
    ...[1170, 1260].map((y) => ({ type: 'mt_rails', x: 1905, y })), { type: 'mt_safety_post', x: 1860, y: 1210 }, { type: 'mt_safety_post', x: 1950, y: 1210 },
    { type: 'mt_hazard_strip', x: 1905, y: 1315, rot: FACE_S },
    // containers: a stack by the crane, two on the east of the pier
    at(P2, 'mt_container_red', 385, 500, { rot: FACE_S }), at(P2, 'mt_container_green', 385, 500, { rot: FACE_N, elev: 78, solid: false }),
    at(P2, 'mt_container_blue', 1378, 419, { rot: FACE_E }), at(P2, 'mt_container_red', 1434, 487, { rot: FACE_W }),
    // the box truck, crates, cages, pallets, cartons, drums
    at(P2, 'mt_truck', 787, 423, { rot: FACE_W, yaw: 0.4, row: 42 }), // (D200: parked askew — collision along it, not an unturned box: core/LevelWorld.js `row`)
    at(P2, 'mt_case', 465, 453), at(P2, 'mt_crate', 469, 427), at(P2, 'mt_crate', 469, 427, { elev: 32, solid: false }), at(P2, 'mt_crate', 517, 463),
    ...[0, 1, 2, 3, 4].map((k) => at(P2, 'mt_pallet', 477, 500, { elev: k * 4.5 })),
    at(P2, 'mt_cage_empty', 1237, 415), at(P2, 'mt_crate', 1172, 528), at(P2, 'mt_crate', 1204, 541), at(P2, 'mt_crate', 1248, 511),
    ...[0, 1, 2].map((k) => at(P2, 'mt_pallet', 1265, 549, { elev: k * 4.5 })), ...[0, 1, 2, 3, 4].map((k) => at(P2, 'mt_pallet', 1316, 470, { elev: k * 4.5 })),
    at(P2, 'mt_drum_striped', 1416, 520), at(P2, 'mt_drum_banded', 1439, 518), at(P2, 'mt_drum_banded', 1461, 520),
    at(P2, 'mt_carton', 562, 661), at(P2, 'mt_cage', 573, 698), at(P2, 'mt_carton', 582, 679), at(P2, 'mt_box', 600, 661), at(P2, 'mt_crate', 647, 695),
    at(P2, 'mt_cage_empty', 1112, 690), at(P2, 'mt_cage_empty', 1168, 679), ...[0, 1, 2, 3, 4, 5].map((k) => at(P2, 'mt_pallet', 1172, 697, { elev: k * 4.5 })),
    // the quay's edge: bollards, coiled hawsers, lanterns; the access tower (east), its junction box
    at(P2, 'mt_bollard', 540, 299), at(P2, 'mt_bollard', 803, 297), at(P2, 'mt_bollard', 1260, 299), at(P2, 'mt_bollard', 1443, 297),
    at(P2, 'mt_hawser', 476, 313), at(P2, 'mt_hawser', 1387, 314), { type: 'mt_jetty_lantern', x: 1700, y: 520 }, { type: 'mt_jetty_lantern', x: 2700, y: 520 },
    { type: 'mt_jetty_lantern', x: 2170, y: 560 }, { type: 'mt_jetty_lantern', x: 2282, y: 560 }, // (D200 TE-06: the gangway foot's pool — its lanterns)
    { type: 'mt_container_blue', x: 2600, y: 1100, rot: FACE_S }, { type: 'mt_container_red', x: 2896, y: 1100, rot: FACE_N }, // (by the fence, L03-2 bottom right)
    { type: 'mt_container_red_20', x: 2748, y: 1190, rot: FACE_S }, // (D151: the user's 20-footer)
    at(P2, 'mt_access_tower', 1588, 616), { type: 'mt_junction', x: 3113, y: 1060, rot: FACE_E }, // (D200 TE-09: on the tower's south-east post — it stood in the open)
    { type: 'mt_platform_legs', x: 1510, y: 900, w: 140, d: 120, h: 70 }, // (D200: its legs and bracing)
    // the watch platform: two cases for cover up there (the rifle's case is the crate)
    { type: 'mt_case', x: 1462, y: 862, elev: 70 }, { type: 'mt_case', x: 1558, y: 862, elev: 70 },
    // ===================== the ship "Meridian" (L03-2, top) =====================
    { type: 'mt_hatch_cover', x: 1300, y: 270, elev: 40 }, { type: 'mt_hatch_cover', x: 1640, y: 270, elev: 40 }, { type: 'mt_hatch_cover', x: 1980, y: 270, elev: 40 },
    // (D181: on the hatch cover's top, 60.7 — they were sunk 20 into it)
    at(P2, 'mt_winch', 486, 151, { rot: FACE_W, elev: 60.7 }), at(P2, 'mt_winch', 496, 107, { rot: FACE_W, elev: 60.7 }), at(P2, 'mt_capstan', 435, 138, { elev: 60.7 }),
    at(P2, 'mt_nav_mast', 526, 147, { elev: 60.7 }), { type: 'mt_radome', x: 2620, y: 200, elev: 112 },
    { type: 'mt_wheelhouse', x: 2735, y: 378, elev: 112, rot: FACE_S, solid: false }, { type: 'mt_radar_mast', x: 2735, y: 371, elev: 307, rot: FACE_S, solid: false }, // (D151: at the block's quay edge — seen over the quay)
    { type: 'mt_radome', x: 2820, y: 180, elev: 112 }, at(P2, 'mt_deck_post', 387, 133, { elev: 40 }), at(P2, 'mt_fairlead', 392, 128, { elev: 40 }),
    { type: 'mt_deck_post', x: 1240, y: 440, elev: 60.7 }, { type: 'mt_deck_post', x: 2380, y: 440, elev: 40 }, { type: 'mt_vent', x: 2470, y: 420, elev: 40 },
    { type: 'mt_vent', x: 1100, y: 420, elev: 40 }, { type: 'mt_box', x: 1630, y: 440, elev: 40 },
    // the bridge house's front: its windows, lifebuoys, the warning plates, rust
    { type: 'mt_bridge_window', x: 2640, y: 490.8, rot: FACE_S, elev: 50 }, { type: 'mt_bridge_window', x: 2830, y: 490.8, rot: FACE_S, elev: 50 },
    { type: 'mt_ship_window', x: 2580, y: 490.8, rot: FACE_S, elev: 20 }, { type: 'mt_ship_window_dark', x: 2720, y: 490.8, rot: FACE_S, elev: 20 },
    { type: 'mt_ship_window', x: 2890, y: 490.8, rot: FACE_S, elev: 20 }, { type: 'mt_lifebuoy', x: 2760, y: 492, rot: FACE_S, elev: 6 },
    { type: 'mt_warning_plate', x: 2600, y: 490.8, rot: FACE_S }, { type: 'mt_caged_lantern', x: 2680, y: 494, rot: FACE_S, elev: 30 },
    // the hull's side over the water: rust runs, the bow's lettering
    ...[1200, 1500, 1800, 2100, 2400].map((x) => ({ type: 'mt_rust', x, y: 490.8, rot: FACE_S })), { type: 'mt_bow_lettering', x: 1120, y: 490.8, rot: FACE_S },
  ],

  paint: ROAD_PAINT, // D162: the road's markings (render3d/OfficeScene.js)
  // D164 (user: darken and texture the road): its wear over the asphalt, kerb to kerb, right along it
  overlays: [{ tex: 'marseille/road_wear.webp', rect: [ROAD.x0, ROAD.n, ROAD.x1, ROAD.s], tile: 620 }],
  decals: [
    { t: 'marking', x: 1030, y: 1380, w: 140, d: 6 }, { t: 'hazard', x: 1030, y: 1316, w: 90, d: 22 },
    { t: 'hazard', x: 2226, y: 610, w: 70, d: 22 }, { t: 'marking', x: 1800, y: 640, w: 1400, d: 6 }, { t: 'marking', x: 1300, y: 2440, w: 900, d: 6 },
    { t: 'marking', x: 1195, y: 1495, w: 1490, d: 5 }, { t: 'marking', x: 465, y: 1900, w: 900, d: 5, r: PI / 2 }, // (D200, the audit TE-07: the aisles' lane paint)
    { t: 'scuff', x: 1000, y: 2150, w: 140, r: 0.4 }, { t: 'scuff', x: 1600, y: 1000, w: 160 }, { t: 'coffee', x: 2350, y: 2135, w: 26 },
  ],
  lights: [
    // (D200, the audit TE-02 / TE-06: the masts' second flood pools blew the quay white — their own stay; the pier gate's
    // and the gangway foot's pools come from their lanterns now)
    { x: 1510, y: 900, kind: 'dim', sx: 0.8, sz: 0.8 },
    { x: 2700, y: 540, kind: 'lamp', sx: 1.5, sz: 1 }, // (D172, the audit: the jetty blown white — its two lanterns light it, no third pool)
    { x: 2366, y: 2112, kind: 'screen', sx: 0.8, sz: 0.6 }, { x: 2265, y: 2412, kind: 'lamp', sx: 1, sz: 0.8 },
  ],

  enemies: [
    // the yard's night shift
    // (D159: rounds with pauses, each looking down a cross aisle — the gaps to slip through; a sentry turning on his post)
    { type: 'cleaner', x: 438, y: 1520, angle: PI / 2, patrol: [[438, 1520, 2, 0], [438, 1880, 1.4, 0], [438, 2140, 2.5, 0], [438, 1880, 1.4, PI]] },
    { type: 'assaulter', x: 820, y: 1700, angle: 0, patrol: [[820, 1700, 2, PI / 2], [1400, 1700, 1.6, PI / 2], [1400, 1870, 2, -PI / 2], [820, 1870, 1.6, -PI / 2]] },
    { type: 'cleaner', x: 500, y: 2422, angle: 0, patrol: [[500, 2422, 2.5, -PI / 2], [1050, 2422, 1.5, -PI / 2], [1600, 2422, 2.5, PI]] },
    { type: 'cleaner', x: 1300, y: 1495, angle: 0, patrol: [[1300, 1495, 2, PI / 2], [1600, 1495, 1.5, PI / 2], [1900, 1495, 2.5, PI]] },
    { type: 'assaulter', x: 2065, y: 1850, angle: PI, patrol: [[2065, 1850, 3.5, PI], [2066, 1850, 3, PI / 2], [2065, 1851, 3, -PI / 2]] },
    { type: 'cleaner', x: 2274, y: 1400, angle: PI / 2, patrol: [[2274, 1400, 2, PI / 2], [2274, 1700, 2, PI], [2274, 2000, 3, -PI / 2]] }, // (D200: off the 3D mast's footing)
    // the dispatcher at his screens (unarmed, busy — his back to the room; alarmed: he runs for his boat)
    { type: 'dispatcher', x: 2350, y: 2145, angle: -PI / 2, busy: true, harmless: true, capture: true, tag: 'dispatcher', flee: [2540, 1460], castFace: 0.62 }, // (D150: casting off he faces his boat)
    // the pier: the sniper in the crane's cab over the water (never reached), two of the cleaners
    // (D161, user — the audit: he was shot from under the crane with any gun): only the sniper rifle (the watch
    // platform's; D168: or another of its class) reaches him; out of a grenade's reach. D168 (user: he could not be
    // killed): on the open walkway beside his cab (seen whole), the aim on his drawn body hits him (core/Game.js)
    { type: 'sniper', x: 1180, y: 800, angle: 0.3, elev: 228, tag: 'sniper', wakeOn: 'sniper', onlyBy: ['sniper'] },
    { type: 'cleaner', x: 2000, y: 760, angle: PI / 2, patrol: [[2000, 760, 2, PI / 2], [2400, 1000, 2, PI]] },
    { type: 'assaulter', x: 2480, y: 1250, angle: PI, patrol: [[2480, 1250, 3, PI], [1900, 1250, 2, 0]] },
  ],

  pickups: [
    ...STAIRS.map(doorSpot), // D203
    { id: 'rifle_case', kind: 'crate', item: 'sniper', x: 1510, y: 872, elev: 70 }, // the watch platform's rifle
    // D161 (user, the audit: the rifle's rounds ran short for the cover): its rounds by it — opened only once the rifle
    // is carried (`for`: never lost to a gun not taken yet)
    { id: 'ammo_tower', kind: 'crate', item: 'ammo', count: 2, for: 'sniper', x: 1510, y: 935, elev: 70 },
    { id: 'ammo_yard', kind: 'crate', item: 'ammo', count: 2, x: 1290, y: 2240 },
    { id: 'grenades_box', kind: 'crate', item: 'grenades', count: 2, x: 700, y: 1500 },
    { id: 'ammo_pier', kind: 'crate', item: 'ammo', count: 2, x: 1350, y: 1250 },
    // the alarm's panel (E while it rings): the office's workshop
    { id: 'alarm_cut_office', kind: 'activate', task: 'alarm', label: 'hud.alarmCut', x: 2212, y: 2234 },
  ],

  // [стелс] by choice: seen — the alarm; groups from the gates until it is cut (the office's workshop)
  alarm: {
    radio: 3, first: 6, every: [12, 18], group: [1, 2], maxAlive: 4, types: ['cleaner', 'assaulter'],
    from: { gateS: { x: 380, y: 2430 }, gateE: { x: 1925, y: 2430 }, quayE: { x: 2480, y: 2420 }, pierGate: { x: 1030, y: 1380 } },
    during: ['capture'], dialogue: 'term.alarm', offDialogue: 'term.alarmOff',
  },
  // the floodlight masts' lamps sweep the aisles: lit 0.9 s — the alarm
  searchlights: [
    { kind: 'sweep', x: 407, y: 1462, top: 320, reach: 430, from: 0.15, to: 1.35, period: 9, radius: 64, spot: 0.9, during: ['capture'] },
    { kind: 'sweep', x: 2311, y: 1465, top: 320, reach: 470, from: 1.75, to: 2.9, period: 11, radius: 64, spot: 0.9, during: ['capture'] },
  ],

  objectives: [
    { id: 'capture', type: 'capture', tag: 'dispatcher', textKey: 'obj.term.capture', chaseKey: 'obj.term.chase', castKey: 'obj.term.boat', done: 'captured' },
    { id: 'talk', type: 'interrogate', tag: 'dispatcher', textKey: 'obj.term.talk', dialogue: 'term.talk', done: 'talked', gives: 'pierGate' }, // (D159: E at the tied man)
    { id: 'pier', type: 'reach', room: 'pier_w', textKey: 'obj.term.pier', target: [1030, 1330], done: 'atPier' },
    { id: 'sniper', type: 'clear', tag: 'sniper', via: 'rifle_case', textKey: 'obj.term.sniper', done: 'sniperDown', startDialogue: 'term.sniper' },
    {
      id: 'cover', type: 'defend', textKey: 'obj.term.cover', duration: 90, guard: [2160, 600, 2292, 720], reachFor: 3,
      gives: 'gangway', done: 'gangway', startDialogue: 'term.cover', look: [2226, 600], target: [1510, 900],
      spawnPoints: { west: { x: 600, y: 1250 }, gate: { x: 1030, y: 1420 }, east: { x: 3100, y: 900 } },
      // (D161, user — the audit: no shield troopers in the waves — three rounds of the rifle each)
      waves: { first: 4, every: [7, 10], group: [1, 2], maxAlive: 5, types: ['cleaner', 'assaulter', 'cleaner', 'assaulter'], from: ['west', 'east', 'gate', 'west', 'east'] },
    },
    { id: 'board', textKey: 'obj.term.board', target: 'exit' },
  ],
  exit: { rect: [2180, 400, 2272, 478], x: 2226, y: 440 },
  // D151: the ship's crew (the user's model) at the top of their gangway — drawn only, they take no part
  // (D222, user: busy at nothing — the second one at the mooring post now, working its line)
  // (D222: the civil set — the first points down at the quay, the second works the line at the bollard)
  actors: [{ model: 'crew', x: 2150, y: 452, angle: PI / 2 + 0.3, act: 'point' }, { model: 'crew', x: 2358, y: 446, angle: 0, busy: true, act: 'pickup' }],
};
