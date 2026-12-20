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
import { BAZAAR_PROPS, BAZAAR_WALLS, BAZAAR_SOLIDS, BAZAAR_WALKS } from './bazaar.props.js';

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
const HALL = (rect, ridge = 'x') => ({ rect, h: 95.5, wall: 'bz_ashlar', roof: 'gable', ridge, rise: 30, tiles: 'bz_tiles' }); // (D176 audit: tiled roofs, not flat slabs)
const SLAB = (rect, h, top = 'cs_stone') => ({ rect, h, wall: 'bz_ashlar', roof: 'flat', top, lip: false });
// (D181, the audit: the city's flat terracotta tops read as tiled floors — tiled gable roofs, the ridge along the block)
const CITY = (rect, h = 112) => { const w = rect[2] - rect[0], d = rect[3] - rect[1]; return { rect, h, wall: 'bz_stucco', roof: 'gable', ridge: w >= d ? 'x' : 'y', rise: Math.min(90, Math.min(w, d) / 4), tiles: 'bz_tiles' }; };
// the walkways over the water: wooden decks, iron grating, stone landings (render: low slabs; walked on — dry)
const DECK = (rect) => ({ rect, h: 6, wall: 'cs_wood', roof: 'flat', top: 'cs_planks', lip: false });
const GRATE = (rect) => ({ rect, h: 5, wall: 'cs_steel', roof: 'flat', top: 'cs_grating', lip: false });
const LANDING = (rect) => ({ rect, h: 8, wall: 'cistern', roof: 'flat', top: 'cs_stone', lip: false });
const { decks: DECKS, grates: GRATES, landings: LANDINGS } = BAZAAR_WALKS; // (the generator's: its things on them stand at their height)

// the stairs between the floors: the bazaar's flight down (north, at the east lane's top) → the cistern's south-west
// landing (its door on the south wall)
const STAIRS = [
  { id: 'b_down', area: 'bazaar', needs: 'tailDone', door: { x: 2690, y: 10.75, elev: -60, view: 'ib_service_door_closed' }, out: [2690, 60, PI / 2], to: 'c_up', down: true, forward: true, leads: ['cistern'] },
  { id: 'c_up', area: 'cistern', door: { x: 110, y: 3939.25, elev: 8, view: 'ib_service_door_closed', rot: 2 }, out: [110, 3880, -PI / 2], to: 'b_down', leads: ['bazaar'] },
];
const doorSpot = (s) => ({ id: `door_${s.id}`, kind: 'door', stairs: s.id, x: s.door.x, y: s.door.y, elev: s.door.elev, view: s.door.view, rot: s.door.rot || 0, label: s.down ? 'hud.goDown' : 'hud.goUp' });

/** The passers-by: [type, x, y, look, patrol?] — they stand in twos and threes (a walker goes his round), hide when it starts. */
/** D222: what the passers-by standing about do, in turn (render3d/humans.js CIVIL_ACTS). */
const PASSER_ACTS = ['talk', 'talk2', 'point', 'phone', 'talk3', 'argue', 'text', 'no', 'look', 'talk2', 'drink', 'talk', 'phone', 'point'];
const PASSERS = [
  // QA D176: the crowds stand on the lines Sokol looks back along (his long looks: the court's fountain, the café, the
  // top of the stair) — a follower steps behind them
  // the north-west court, by the arch he came through
  ['passerA', 240, 420, -PI / 2 + 0.3], ['passerD', 262, 400, PI], ['passerC', 215, 445, -0.4], // (D199: Istanbul's own five — mixed)
  // the north arcade, at the shops
  ['passerE', 1010, 290, -PI / 2], ['passerA', 1050, 300, -PI / 2 - 0.4],
  // the square, round the great fountain
  ['passerC', 1400, 640, 0.3], ['passerD', 1440, 610, PI + 0.4],
  // the café court, between its tables and the middle lane he came by
  ['passerE', 2120, 960, PI / 2], ['passerC', 2110, 1000, -PI / 2 + 0.3], ['passerB', 2160, 1000, PI],
  // the east lane below the stair (his last look back)
  ['passerB', 2650, 470, PI / 2], ['passerD', 2680, 480, PI], ['passerC', 2620, 520, 0], ['passerE', 2700, 520, -PI / 2],
  // a walker in the middle lane
  ['passerB', 700, 950, 0, [[700, 950, 2, 0], [1866, 990, 3, PI]]],
  // D200 (the audit B: crowds as cover at his look-backs): the west lane, the square, the east lane (off his line)
  ['passerA', 280, 640, PI], ['passerE', 268, 598, PI + 0.5],
  ['passerB', 1450, 540, -PI / 2], ['passerC', 1478, 556, PI],
  ['passerD', 2735, 800, PI], ['passerA', 2722, 832, -PI / 2 + 0.4],
];
/**
 * D200 (user: "work on the Grand Bazaar — the amount and placing of its things, there is too little cover"; the audit B,
 * BZ-01…08: the lanes, the square and the east lane were bare paving — only props over the eye height (46) hide the hero
 * from Sokol, and about ten stood near his way): stall islands along his route as in L06-1 — a high back piece (a rack,
 * a shelf, a hutch: blocks his sight) with a counter or stand before it and its goods (decor on top), every 120–160
 * units, at least 60 off his line and the passers' spots; rugs on the carpet shop's racks, sacks, crates, a cart.
 */
const r0 = 0, r1 = 1, r2 = 2, r3 = 3;
const on = (type, pts, elev) => pts.map(([x, y]) => (elev ? { type, x, y, elev } : { type, x, y }));
const BAZAAR_DRESS = [
  // the west lane (he walks x 180, looks back south from (300, 300) down the arch)
  { type: 'ib_upright_rack', x: 22, y: 560, rot: r3 }, { type: 'ib_plain_counter', x: 50, y: 560, rot: r3 }, ...on('ib_jar', [[47, 552], [50, 560], [53, 568]], 27),
  { type: 'ib_textile_shelf', x: 342, y: 610, rot: r1 }, { type: 'ib_textile_stand', x: 318, y: 610, rot: r1 }, ...on('ib_carpet_stack', [[318, 603], [318, 617]], 22.5),
  { type: 'ib_folding_rack', x: 24, y: 760, rot: r3 }, { type: 'ib_barrel_closed', x: 56, y: 745 }, { type: 'ib_barrel_open', x: 58, y: 776 }, { type: 'ib_sack', x: 78, y: 760 },
  { type: 'ib_ceramic_hutch', x: 342, y: 860, rot: r1 }, { type: 'ib_carved_counter', x: 318, y: 860, rot: r1 }, ...on('ib_dish', [[318, 850], [318, 860], [318, 870]], 28.5),
  ...on('ib_crate_closed', [[250, 960], [271, 962]]), { type: 'ib_crate_closed', x: 260, y: 961, elev: 16.5 }, { type: 'ib_barrel_closed', x: 290, y: 975 },
  // the north-west court by the arch (his long look south)
  { type: 'ib_folding_rack', x: 400, y: 420, rot: r2 }, { type: 'ib_textile_stand', x: 365, y: 440, rot: r2 }, { type: 'ib_carpet_stack', x: 365, y: 440, elev: 22.5 },
  { type: 'ib_barrel_closed', x: 60, y: 440 }, { type: 'ib_barrel_closed', x: 84, y: 452 },
  // the carpet shop on hall A's north face
  { type: 'ib_rack_rug_red', x: 700, y: 451, rot: r2 }, { type: 'ib_rack_rug_blue', x: 735, y: 451, rot: r2 }, { type: 'ib_textile_stand', x: 718, y: 425, rot: r2 },
  ...on('ib_carpet_stack', [[710, 425], [726, 425]], 22.5), { type: 'ib_floor_rug_large', x: 800, y: 400 },
  { type: 'ib_rack_rug_red', x: 900, y: 451, rot: r2 }, { type: 'ib_upright_rack', x: 1000, y: 448, rot: r2 }, { type: 'ib_textile_stand', x: 1000, y: 420, rot: r2 },
  { type: 'ib_roll', x: 1000, y: 420, elev: 22.5 }, { type: 'ib_carpet_stack', x: 1060, y: 440 },
  // the north arcade's shop fronts
  ...on('ib_sack_open', [[1700, 140], [1722, 150], [1744, 140]]), ...on('ib_spice_bin', [[1240, 150], [1258, 150], [1276, 150]]), { type: 'ib_barrel_closed', x: 1990, y: 150 },
  // the square (his look west from (1720, 600)): the brass stall, a rug stall, the spice stall, crates and barrels
  { type: 'ib_brass_shelf', x: 1420, y: 440, rot: r0 }, { type: 'ib_carved_counter', x: 1420, y: 462, rot: r0 }, ...on('ib_ewer', [[1408, 462], [1420, 462], [1432, 462]], 28.5),
  ...on('ib_pole_bundle', [[1392, 472], [1448, 472]]),
  { type: 'ib_upright_rack', x: 1500, y: 470, rot: r0 }, { type: 'ib_textile_stand', x: 1500, y: 495, rot: r0 }, ...on('ib_carpet_stack', [[1492, 495], [1508, 495]], 22.5),
  { type: 'ib_folding_rack', x: 1350, y: 675, rot: r0 }, { type: 'ib_spice_counter', x: 1350, y: 700, rot: r0 }, ...on('ib_sack_open', [[1320, 725], [1350, 730], [1380, 725]]),
  { type: 'ib_herbs', x: 1338, y: 700, elev: 28.5 }, { type: 'ib_peppers', x: 1362, y: 700, elev: 28.5 },
  ...on('ib_crate_closed', [[1240, 790], [1262, 792]]), { type: 'ib_crate_closed', x: 1251, y: 790, elev: 16.5 }, { type: 'ib_barrel_closed', x: 1280, y: 805 }, { type: 'ib_barrel_open', x: 1225, y: 812 },
  // the walker's lane (a cart, barrels, sacks — off his way)
  { type: 'ib_handcart', x: 900, y: 880, rot: r1, yaw: 0.3 }, ...on('ib_barrel_closed', [[520, 880], [540, 896]]), ...on('ib_sack_open', [[980, 880], [1000, 886]]),
  // the café court (his five-second look west)
  { type: 'ib_textile_shelf', x: 2120, y: 880, rot: r2 }, { type: 'ib_textile_stand', x: 2120, y: 905, rot: r2 }, ...on('ib_carpet_stack', [[2112, 905], [2128, 905]], 22.5),
  { type: 'ib_upright_rack', x: 2030, y: 880, rot: r1 },
  { type: 'ib_cafe_table', x: 2120, y: 1300 }, { type: 'ib_cafe_chair', x: 2098, y: 1300, rot: r3 }, { type: 'ib_cafe_chair', x: 2142, y: 1300, rot: r1 },
  { type: 'ib_cafe_chair', x: 2120, y: 1278, rot: r0 }, { type: 'ib_cafe_chair', x: 2120, y: 1322, rot: r2 }, { type: 'ib_table_lamp_on', x: 2120, y: 1300, elev: 22.5 },
  // the east lane (his last look south from (2690, 250); he walks x 2650 — its middle kept clear)
  { type: 'ib_upright_rack', x: 2523, y: 600, rot: r1 }, { type: 'ib_carved_counter', x: 2548, y: 600, rot: r1 }, ...on('ib_dish', [[2548, 590], [2548, 600], [2548, 610]], 28.5),
  { type: 'ib_folding_rack', x: 2777, y: 690, rot: r3 }, { type: 'ib_barrel_closed', x: 2750, y: 668 }, { type: 'ib_barrel_open', x: 2742, y: 700 },
  { type: 'ib_brass_shelf', x: 2522, y: 780, rot: r1 }, { type: 'ib_brass_counter', x: 2546, y: 780, rot: r1 }, ...on('ib_ewer', [[2546, 770], [2546, 780], [2546, 790]], 25.5),
  { type: 'ib_ceramic_hutch', x: 2523, y: 940, rot: r1 }, { type: 'ib_plain_counter', x: 2547, y: 940, rot: r1 }, ...on('ib_lidded_pot', [[2547, 930], [2547, 940], [2547, 950]], 27),
  { type: 'ib_textile_shelf', x: 2783, y: 960, rot: r3 }, { type: 'ib_textile_stand', x: 2760, y: 962, rot: r3 }, ...on('ib_carpet_stack', [[2760, 955], [2760, 969]], 22.5),
  // the court inside the gate
  { type: 'ib_upright_rack', x: 22, y: 1200, rot: r3 }, { type: 'ib_textile_stand', x: 330, y: 1180, rot: r0 }, { type: 'ib_carpet_stack', x: 330, y: 1180, elev: 22.5 },
  { type: 'ib_spice_counter', x: 480, y: 1360, rot: r3 }, ...on('ib_sack_open', [[505, 1345], [505, 1375]]),
  // before the south shops
  ...on('ib_sack', [[1200, 1450], [1220, 1451], [1240, 1452]]), ...on('ib_crate_closed', [[1350, 1310], [1370, 1312]]), ...on('ib_basket', [[1420, 1320], [1436, 1322]]),
];
const HIDE = [[120, 140], [760, 120], [1310, 640], [2300, 900], [700, 1300], [2740, 620]]; // (behind stalls and pillars)
const nearestHide = (x, y) => HIDE.reduce((b, h) => (Math.hypot(h[0] - x, h[1] - y) < Math.hypot(b[0] - x, b[1] - y) ? h : b));

// Sokol's way through the bazaar: [x, y, wait s, look] — a look back at the court's fountain, at a shop, at the square,
// at the café, a last one at the top of the stair; then down the steps to the door
const ROUTE = [
  [275, 1380, 3, -PI / 2], [180, 1120, 0], [180, 700, 0], [190, 440, 0], [300, 300, 3.5, PI / 2], [560, 320, 0], [820, 250, 0], [1240, 285, 4, -PI / 2],
  [1575, 300, 0], [1720, 600, 3, PI], [1800, 920, 0], [2250, 1100, 5, PI], [2650, 1100, 0], [2650, 450, 0],
  [2690, 250, 2.5, PI / 2], [2690, 40, 0],
];

/**
 * D200 (the audit BZ-12: the cistern's walkways had no railings — L06-2 has them along every one): iron railings along
 * the long sides of the wooden decks and the gratings, at their tops; left open where another walkway or a landing joins.
 */
function walkRails() {
  const all = [...DECKS.map((r) => [r, 6]), ...GRATES.map((r) => [r, 5])], joins = [...DECKS, ...GRATES, ...LANDINGS];
  const out = [];
  for (const [[x0, y0, x1, y1], h] of all) {
    const alongX = x1 - x0 >= y1 - y0;
    for (const side of alongX ? [y0, y1] : [x0, x1]) {
      const a0 = alongX ? x0 : y0, a1 = alongX ? x1 : y1;
      const cuts = joins.filter((r) => r[0] !== x0 || r[1] !== y0).filter((r) => (alongX ? side >= r[1] - 2 && side <= r[3] + 2 : side >= r[0] - 2 && side <= r[2] + 2))
        .map((r) => (alongX ? [r[0], r[2]] : [r[1], r[3]])).filter(([c, d]) => d > a0 && c < a1).sort((u, v) => u[0] - v[0]);
      let a = a0 + 4;
      for (const [c, d] of [...cuts, [a1 - 4, a1 - 4]]) {
        for (let t = a; t + 36 <= c; t += 72) { const L = Math.min(72, c - t), m = t + L / 2; out.push({ type: 'ib_railing', x: alongX ? Math.round(m) : side, y: alongX ? side : Math.round(m), rot: alongX ? 0 : 1, w: Math.round(L), elev: h, solid: false }); }
        a = Math.max(a, d);
      }
    }
  }
  return out;
}
const COLUMN_LAMPS = BAZAAR_PROPS.filter((p) => p.type === 'ib_cistern_column')
  .map((p, i) => ({ x: p.x, y: p.y + 14, kind: i % 2 ? 'dim' : 'lamp', sx: 1.5, sz: 1.3 }));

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
  noCivilianKills: true, // (QA D176: a passer-by killed — the failure)
  playerSpawn: { x: 275, y: 1720, angle: -PI / 2 }, // in the street, at the bazaar's gate
  menuModes: ['mission'],
  modes: { mission: {} },
  loadout: { weapons: ['pistol_sd', 'smg'], grenades: { frag: 2 } },
  enemyTypes: ['courierMan', 'rifleman', 'courier', 'passerA', 'passerB', 'passerC', 'passerD', 'passerE'], // (D199: + two)
  sounds: ['waterSteps'], // D196: the cistern's steps in the water (the hero's, the enemies' near)
  outside: 'cobble', // D199: the camera on the hero sees past the map's edges — the ground goes on (no black void)
  // the bazaar at sunset (warm, long light); the cistern under it — near dark (its few lamps)
  lighting: { hemi: 0.7, key: 1.1, exposure: 0.98, sky: 0xffd0a0, ground: 0x46301f, sun: 0xffaa60, background: 0x120b07, sunDir: [-620, 380, 260] }, // (D176 audit: a low sunset sun) // D199 (user: the light by the time of the story — night darker, dusk / sunset a little darker and warm, rain darker; indoors the lamps keep theirs, the rest darker): sunset
  areaLighting: { cistern: { hemi: 0.62, key: 0, exposure: 1.1, sky: 0x8a9cb4, ground: 0x2a2620, sun: 0x9aaac4, background: 0x010203 } }, // (D176 audit: no sun under the ground; D200, the audit BZ-12: darker — the water near black between its lamps)
  water: { rects: [[0, 2410, 2258, 3950], [2258, 2410, 2700, 2905], [2258, 3383, 2700, 3950]], dry: [...DECKS, ...GRATES, ...LANDINGS] },
  stairs: STAIRS,
  scenes: { inside: ['cistern'] }, // D203 (user: "under the ground its own zone — the street above gone")
  blocks: [
    HALL([369, 479, 1143, 651]), HALL([603, 1035, 1989, 1131]), HALL([2007, 345, 2493, 551]),
    SLAB([2565, 9, 2611, 161], 95.5), SLAB([2769, 9, 2791, 161], 95.5),
    // the gate's pylons (its finials and lanterns on them), the stair's newels
    SLAB([196, 1512, 236, 1560], 140), SLAB([314, 1512, 354, 1560], 140),
    // (D200, the audit BZ-05: the great fountain on its star of blue tiles)
    { rect: [1430, 606, 1666, 842], h: 0.3, wall: 'bz_ashlar', roof: 'flat', top: 'rs_star', lip: false },
    SLAB([2610, 170, 2630, 190], 40), SLAB([2750, 170, 2770, 190], 40),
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
    bz('b_plaza', [1152, 336, 1998, 876]),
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
    cs('c_pump', [2258, 2905, 2700, 3383], 'cs_stone', { light: 'dim', elev: 8, side: 'cistern' }),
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
    ...BAZAAR_PROPS.map((p) => ((p.type === 'ib_stave_pail' || p.type === 'ib_bucket') && p.x > 310 && p.x < 325 && p.y > 765 && p.y < 790 ? { ...p, y: p.y + 30 } : p.type === 'ib_main_fountain_jet' ? { ...p, h: 95 } : p)), // (D200: off the new stall; the great fountain's jet up through its new tier)
    ...BAZAAR_DRESS, ...walkRails(),
    // D200 (the audit BZ-05: the great fountain a low basin with a stub jet — L06-1's landmark is a tall tiered one): its
    // second tier over the basin (the jet taller through it)
    { type: 'ib_small_fountain_basin', x: 1548, y: 724, elev: 46, solid: false }, { type: 'ib_small_fountain_water', x: 1548, y: 724, elev: 65.9 },
    // the gate: finials on its pylons, a lantern on each, planters by them; the stair's newels' finials
    { type: 'ib_stone_finial', x: 216, y: 1536, elev: 143 }, { type: 'ib_stone_finial', x: 334, y: 1536, elev: 143 },
    // D200 (the audit BZ-09): the gate's pointed arch, its lintel with the blue tiles; BZ-10: the street before it lived in
    { type: 'bz_gate_arch', x: 275, y: 1536, rot: 0 },
    { type: 'ib_handcart', x: 620, y: 1700, rot: 1, yaw: 0.25 }, { type: 'ib_barrel_closed', x: 90, y: 1600 }, { type: 'ib_barrel_open', x: 112, y: 1614 },
    { type: 'ib_crate_closed', x: 700, y: 1580 }, { type: 'ib_crate_closed', x: 722, y: 1592 }, { type: 'ib_crate_closed', x: 711, y: 1586, elev: 16.5 }, { type: 'ib_sack', x: 676, y: 1584 },
    { type: 'ib_wall_lantern_on', x: 216, y: 1560.6 }, { type: 'ib_wall_lantern_on', x: 334, y: 1560.6 },
    { type: 'ib_planter_round', x: 168, y: 1600 }, { type: 'ib_shrub_round', x: 168, y: 1600, elev: 12 },
    { type: 'ib_planter_round', x: 382, y: 1600 }, { type: 'ib_shrub_round', x: 382, y: 1600, elev: 12 },
    { type: 'ib_stone_finial', x: 2620, y: 180, elev: 40 }, { type: 'ib_stone_finial', x: 2760, y: 180, elev: 40 },
    // the east lane: lanterns along its wall, pots at its foot; an olive in the south-west court
    ...[620, 820, 1020, 1220, 1420].map((y) => ({ type: 'ib_wall_lantern_on', x: 2789.4, y, rot: 1 })),
    ...[720, 1120].map((y) => ({ type: 'ib_pot', x: 2772, y })), { type: 'ib_planter_square', x: 2766, y: 920 }, { type: 'ib_shrub_tall', x: 2766, y: 920, elev: 14 },
    { type: 'ib_planter_square', x: 140, y: 1150 }, { type: 'ib_olive', x: 140, y: 1150, elev: 14 },
    // the cistern's two shut doors of the pump room (its west one stands open: the gap); the stair's doors are drawn as
    // the stairs' own leaves
    // (D181: as wide as their doorways — slits either side before; on the pump room's floor, a step up)
    { type: 'ib_service_door_closed', x: 2450, y: 2915.75, rot: 0, w: 60, h: 66, elev: 8 }, { type: 'ib_service_door_closed', x: 2465, y: 3372.25, rot: 2, w: 70, h: 66, elev: 8 },
  ],
  solids: BAZAAR_SOLIDS,

  decals: [{ t: 'dirt', x: 275, y: 1560, w: 140 }, { t: 'scuff', x: 1548, y: 880, w: 160 }, { t: 'scuff', x: 2690, y: 300, w: 110 }],
  // the cistern's few lamps over the water (besides its work lamps): a pool on the platform, at the pump room's door, at the far stair
  lights: [{ x: 1375, y: 3470, kind: 'lamp', sx: 1.7, sz: 1.5 }, { x: 2250, y: 3155, kind: 'lamp', sx: 0.9, sz: 0.9 }, { x: 2495, y: 2460, kind: 'lamp', sx: 1.1, sz: 1 },
    // the cistern's warm lamps at the feet of every other column (pools of light — the dark between them to sneak through)
    ...COLUMN_LAMPS,
    { x: 150, y: 3770, kind: 'lamp', sx: 1.3, sz: 1.2 }, { x: 2420, y: 2540, kind: 'lamp', sx: 1.3, sz: 1.2 }, // the landings
    { x: 2380, y: 3020, kind: 'lamp', sx: 1, sz: 1 }, { x: 2600, y: 3280, kind: 'lamp', sx: 1, sz: 1 }],      // the pump room

  enemies: [
    // --- Sokol: his way through the bazaar (MissionTasks 'tail'); his body in the cistern (found there — section 2)
    { type: 'courier', x: 275, y: 1390, angle: -PI / 2, tag: 'sokol', tail: { route: ROUTE } }, // (seen through the gate at the start; his cone: the tail's eyes)
    { type: 'courier', x: 1360, y: 3470, angle: 2.6, dead: true, tag: 'body' },
    // --- the courier's lookouts (the alarm loses him): the court's corner, the north arcade, the east lane
    { type: 'courierMan', x: 90, y: 110, angle: 0.8, patrol: [[90, 110, 4, 0.8], [91, 110, 3, PI / 2]] },
    { type: 'courierMan', x: 2150, y: 300, angle: PI, patrol: [[2150, 300, 3, PI], [2400, 300, 3, PI]] },
    { type: 'courierMan', x: 2760, y: 1480, angle: -PI / 2, patrol: [[2760, 1480, 6, -PI / 2], [2761, 1480, 4, PI]] }, // (QA D176: at the lane's south end)
    // --- the passers-by
    // (D222: the ones standing about do something — talk in their groups, argue, point at the stalls, phone, text, sip
    // their tea: the civil set, render3d/humans.js CIVIL_ACTS; the walkers walk)
    ...PASSERS.map(([type, x, y, angle, patrol], i) => ({ type, x, y, angle, patrol, noCone: true, act: patrol ? null : PASSER_ACTS[i % PASSER_ACTS.length], civilian: { hide: nearestHide(x, y), hideFace: angle, calm: 10, near: 520 } })),
  ],
  // D222: the café's regulars at their tables (drawn only: the civil set's seated takes, facing their table)
  actors: [
    { model: 'passerIstB', x: 2307, y: 1146, angle: 0, act: 'sitTalk' }, { model: 'passerIstD', x: 2416, y: 1156, angle: PI, act: 'sitTalk' },
    { model: 'passerIstC', x: 2183, y: 1308, angle: 0, act: 'sit' }, { model: 'passerIstE', x: 2286, y: 1302, angle: PI, act: 'sitTalk' },
    { model: 'passerIstA', x: 2355, y: 1392, angle: 0, act: 'sit' },
  ],

  pickups: [
    ...STAIRS.map(doorSpot),
    // the scene: Sokol's body (the token on his chest), his phone in the water by his hand
    { id: 'insp_token', kind: 'inspect', task: 'body', x: 1360, y: 3485, h: 12, dialogue: 'bz.token' },
    { id: 'insp_phone', kind: 'inspect', task: 'body', x: 1408, y: 3452, h: 10, dialogue: 'bz.phone' },
    { id: 'ammo_platform', kind: 'crate', item: 'ammo', count: 2, x: 1490, y: 3560 },
    { id: 'grenades_pump', kind: 'crate', item: 'grenades', count: 2, x: 2640, y: 3330 },
    { id: 'ammo_bazaar', kind: 'crate', item: 'ammo', count: 1, x: 165, y: 1330 }, // (D181: out of the pile of barrels and crates)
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
        { type: 'courierMan', x: 1750, y: 3330, angle: 0, torch: true, patrol: [[1750, 3330, 2, 0], [2100, 3330, 2, PI]] },
        { type: 'courierMan', x: 2468, y: 3520, angle: -PI / 2, torch: true, patrol: [[2468, 3520, 2, -PI / 2], [2468, 3720, 2, PI / 2]] },
        { type: 'rifleman', x: 2420, y: 3150, angle: 2.4 },
        { type: 'courierMan', x: 820, y: 2900, angle: PI / 2, torch: true, patrol: [[820, 2900, 2, PI / 2], [820, 3420, 2, -PI / 2]] },
        { type: 'rifleman', x: 110, y: 3880, angle: -PI / 2, hunt: true, delay: 9 },
      ],
    },
  ],
  exit: { rect: [2440, 2310, 2550, 2410], x: 2495, y: 2345 },
};
