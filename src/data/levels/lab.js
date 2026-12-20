// D198 — the Alps, level 10 "The lab and the fire" (STORY_DESIGN_D133.md §7, IV). Laid out from the user's references
// and the catalogue's own placement of their objects (props, walls, rooms: lab.props.js, tools/build-alps-lab-layout.py):
//   L10-1 — the lab under the villa (the area 'lab'): the lift lobby, the two glass labs, the corridor crossed by the
//   laser beams with the pressure plates, the server hall under it (the way round them — its camera, its guard), the
//   airlock with the two turrets in their niches, the glass cell where Mirek is held;
//   L10-2 — the villa's floor on fire (level 9's rooms, burnt — the area 'villa'), the terrace and the helipad on its
//   ledge east of the villa.
// Section 1 (the lab): [ОХРАННЫЕ СИСТЕМЫ] the beams by their cycle, the plates, the cameras, the turrets' eyes — one
// mistake: the lockdown, the turrets' burst, the restart; the airlock by its reader, the cell by its own — Mirek;
// [СЦЕНА] on the cell's monitors Elliot shoots Vance before the buyers, takes the copy ("I don't sell, Vance. I
// publish") and sets the villa on fire — the power fails (the systems off). Section 2 (the fire): up by the lift with
// Mirek; [СОПРОВОЖДЕНИЕ] lead him across the burning villa (the flames burn, they shut doorways; the smoke hides; the
// guards fight in a panic) to the terrace; [БОЙ] the helipad held by Elliot's men — his helicopter already in the air.
import { PROP_TYPES } from '../props.js';
import { treesOnRocks, pushOffWalls } from './placement.js';
import { LAB_PROPS, LAB_WALLS, LAB_VILLA_WALLS, LAB_ROOMS, LAB_OPENINGS, LAB_LASERS, LAB_PLATES, LAB_TURRETS, LAB_TERRACE, LAB_HELIPAD } from './lab.props.js';
import { VILLA_ROOMS, VILLA_OPENINGS, VILLA_POOL } from './villa.props.js';

const PI = Math.PI;
const W = ([x0, y0, x1, y1, style, gaps]) => ({ x0, y0, x1, y1, style, gaps });

// ------------------------------------------------------------------ the lab (area 'lab') ------------------------------
const LAB_FLOOR = { l_srv: 'av_lab', l_air: 'av_grating', l_cell: 'av_lab' };
const LAB_LIGHT = { l_srv: 'dim', l_air: 'cool', l_cell: 'cool', l_nw: 'dim', l_west: 'dim' };
const LAB_IDS = Object.keys(LAB_ROOMS);
// ------------------------------------------------------------------ the villa on fire (area 'villa') -----------------
const V_FLOOR = {
  v_auc: 'av_limestone', v_lobby: 'av_marble', v_hall_n: 'av_marble', v_pool: 'av_ivory', v_hall_e: 'av_marble', v_sec: 'av_oak',
  v_hall_ne: 'av_marble', v_hall_sw: 'av_marble', v_suite1: 'av_porcelain', v_suite2: 'av_porcelain', v_suite3: 'av_porcelain',
  v_hall_s: 'av_marble', v_east_n: 'av_flags', v_plift: 'av_black', v_east_s: 'av_black',
};
const V_IDS = Object.keys(V_FLOOR);

// the lift: the lab's (its lobby's west wall) ↔ the villa's staff lift (the lobby — the floor's west end); up only once
// the power has failed (the fire)
function VDOOR(x, y, rot) { return { x, y, elev: 0, view: 'al_entry_door_closed', w: 40, rot, frame: 0x2a2624 }; }
const STAIRS = [
  { id: 'l_lift', area: 'lab', needs: 'fire', lift: true, door: { x: 75.75, y: 2010, elev: 0, view: 'al_elevator_open_amber', rot: 3 }, out: [150, 2010, 0], to: 'v_lift', leads: ['villa', 'ledge'] },
  { id: 'v_lift', area: 'villa', lift: true, door: { x: 116.75, y: 944, elev: 0, view: 'al_elevator_open_blue', rot: 3 }, out: [200, 944, 0], to: 'l_lift', leads: ['lab'] },
  // D203 (user: "a building its own zone — its door shut, E at it; the roof a zone of its own"): the burning villa and
  // its east terrace (the ledge, the helipad) joined by doors — the pool's terrace door, the private lift's lobby door
  { id: 'v_pool', walk: true, area: 'villa', door: VDOOR(1774.25, 230, 1), out: [1734, 230, PI], to: 't_pool', leads: ['ledge'], label: 'hud.goOut' },
  { id: 't_pool', walk: true, area: 'ledge', door: VDOOR(1795.75, 230, 3), out: [1840, 250, 0], to: 'v_pool', leads: ['villa', 'lab'], label: 'hud.goIn' },
  { id: 'v_plift', walk: true, area: 'villa', door: VDOOR(1888, 380.75, 0), out: [1888, 426, PI / 2], to: 't_plift', leads: ['ledge'], label: 'hud.goOut' },
  { id: 't_plift', walk: true, area: 'ledge', door: VDOOR(1888, 359.25, 2), out: [1888, 316, -PI / 2], to: 'v_plift', leads: ['villa', 'lab'], label: 'hud.goIn' },
];
const doorSpot = (s) => ({ id: `door_${s.id}`, kind: 'door', stairs: s.id, lift: !!s.lift, x: s.door.x, y: s.door.y, elev: s.door.elev, view: s.door.view, rot: s.door.rot || 0, w: s.door.w, frame: s.door.frame, label: s.label || 'hud.lift' });

const ROCK = (rect, h = 160, solid = false, top = 'av_snow') => ({ rect, h, wall: 'av_rockface', roof: 'flat', top, lip: false, solid }); // (D200: solid — core/LevelWorld.js; underground — bare rock on top)
/**
 * D200 (the audit C, LB-04: the generator mapped the slanted reference to the floor — the rear counters stood 150–180
 * off the north walls, their instruments on the floor between): the counters, the hoods, the chiller and the cabinet
 * against lab A's and lab B's north walls; the small instruments on the counters' tops (their order kept); lab B's
 * shelves on its counters, the stacks on them; the two chairs before them. LB-09: the cell's reader beside its doorway.
 */
const BENCH = { al_rear_lab_counter_closed: 1560.5, al_lab_hood_closed: 1563, al_reagent_chiller_closed_on: 1561, al_instrument_cabinet_on: 1561, al_centrifuge_closed: 1562 };
const SMALL = new Set(['al_microscope', 'al_lab_analyser', 'al_balance', 'al_graduated_cylinder', 'al_test_tube_rack', 'al_test_tube', 'al_reagent_bottle', 'al_sample_vial', 'al_sample_tray', 'al_sample_box_open', 'al_instrument_stack', 'al_flask']);
const LABS = [[260, 910, 1716], [1105, 1677, 1760]]; // [x0, x1, the band's south end: the old counters' line + ~25]
/** The middle benches (islands, the computer bench, the side bench): their tops take the instruments lying round them. */
const TOPS = new Set(['al_lab_island_long', 'al_lab_island_short', 'al_computer_bench', 'al_side_lab_bench']);
function fixLabs(props) {
  const stackAt = new Map();
  const tops = props.filter((p) => TOPS.has(p.type)).map((p) => { const t = PROP_TYPES[p.type], odd = (p.rot | 0) % 2 === 1, hw = (odd ? t.d : t.w) / 2, hd = (odd ? t.w : t.d) / 2; return { x0: p.x - hw, x1: p.x + hw, y0: p.y - hd, y1: p.y + hd, h: t.h }; });
  const topOf = (p, m) => tops.find((q) => p.x > q.x0 - m && p.x < q.x1 + m && p.y > q.y0 - m && p.y < q.y1 + m);
  // (a row of test tubes, of vials goes up as one — shifted together inside the top's edge, never squeezed to a point)
  const shiftOf = new Map(), want = props.filter((p) => { const L = LABS.find(([x0, x1]) => p.x > x0 && p.x < x1); return L && p.y > L[2] && p.y < 1945 && SMALL.has(p.type) && topOf(p, 45); });
  const seen = new Set();
  for (const p of want) {
    if (seen.has(p)) continue;
    const group = [p]; seen.add(p);
    for (let i = 0; i < group.length; i++) for (const q of want) if (!seen.has(q) && q.type === group[i].type && Math.hypot(q.x - group[i].x, q.y - group[i].y) < 20) { seen.add(q); group.push(q); }
    const b = topOf(p, 45), gx0 = Math.min(...group.map((q) => q.x)), gx1 = Math.max(...group.map((q) => q.x)), gy0 = Math.min(...group.map((q) => q.y)), gy1 = Math.max(...group.map((q) => q.y));
    const fit = (g0, g1, t0, t1) => (g1 - g0 > t1 - t0 - 8 ? (t0 + t1) / 2 - (g0 + g1) / 2 : g0 < t0 + 4 ? t0 + 4 - g0 : g1 > t1 - 4 ? t1 - 4 - g1 : 0);
    const dx = fit(gx0, gx1, b.x0, b.x1), dy = fit(gy0, gy1, b.y0, b.y1);
    for (const q of group) shiftOf.set(q, [dx, dy, b.h]);
  }
  const onTop = (p, m = 45) => { // (an instrument within m of a bench's top: on it, inside its edge)
    const s = shiftOf.get(p);
    if (s) return { ...p, x: p.x + s[0], y: p.y + s[1], elev: s[2] };
    const b = topOf(p, m);
    return b ? { ...p, x: Math.min(b.x1 - 4, Math.max(b.x0 + 4, p.x)), y: Math.min(b.y1 - 4, Math.max(b.y0 + 4, p.y)), elev: b.h } : p;
  };
  return props.map((p) => {
    if (p.type === 'al_access_reader_on' && Math.abs(p.x - 1817.6) < 1 && Math.abs(p.y - 2093.5) < 1) return { ...p, y: 2045 };
    if (p.type === 'al_rear_lab_counter_closed' && p.y === 1721.5 && (p.x === 1210.3 || p.x === 1263.6)) return null; // (D200: under lab B's two hoods — the hoods stand on their own cabinets)
    const L = LABS.find(([x0, x1]) => p.x > x0 && p.x < x1);
    if (L && p.y > L[2] && p.y < 1945 && SMALL.has(p.type)) return onTop(p);
    if (L && p.type === 'al_monitor_on') return onTop(p, 100); // (lab B's screens: on the computer bench, at its back…)
    if (L && (p.type === 'al_keyboard' || p.type === 'al_mouse')) { const q = onTop(p, 100); return q === p ? p : { ...q, y: q.y + 13 }; } // (…their keyboards before them)
    if (!L || p.y < 1590 || p.y > L[2]) return p;
    if (BENCH[p.type]) return { ...p, y: BENCH[p.type] };
    if (p.type === 'al_lab_shelf') return { ...p, y: 1555, elev: 27.9, solid: false };
    if (p.type === 'al_task_chair') return { ...p, y: 1596 };
    if (!SMALL.has(p.type)) return p;
    const k = Math.max(0, Math.min(1, (p.y - 1595) / (L[2] - 1595)));
    let elev = (p.elev || 0) > 30 ? p.elev + 27.9 : 27.9; // (on a shelf before: on it, on the counter now)
    if (p.type === 'al_instrument_stack' && !(p.elev > 30)) { const key = Math.round(p.x); const n = stackAt.get(key) || 0; stackAt.set(key, n + 1); elev += n * 7.5; }
    return { ...p, x: p.x < 1192 && p.x > 1105 ? 1196 : p.x, y: 1553 + k * 15, elev };
  }).filter(Boolean);
}
/**
 * D200 (tools/check-props.mjs on the burning villa): the pines round it stood in the frame's rock and into its outer
 * walls — on the rock's top, clear of the walls; rubble, beams, slabs, nightstands, a cabinet, planters, a toilet sunk
 * into walls and the suites' glass — pushed off; the suites' tables in front of their loveseats (they stood in them);
 * wall things in doorways — along their walls; the terrace's rail and its planter inside the rock beside the bridge — on
 * the bridge's edge / gone.
 */
const LAB_ROCK_TOPS = [[[-600, -600, 2420, 101], 160], [[-600, 101, 106, 1400], 160], [[1923, 470, 2420, 1400], 160], [[1923, 101, 2060, 230], 60], [[1923, 342, 2060, 470], 60], [[2400, 101, 2420, 470], 60]];
function fixBurningVilla(props) {
  const out = [];
  for (const p of props) {
    if (p.type === 'al_suite_table' && p.y > 940 && p.y < 970) { out.push({ ...p, y: p.y - 30 }); continue; }
    // D205 (user: "remodel the armchairs — they look very bad; the office's will do"; "in front of the doors on the 6th task
    // it looks awful"): the lounge's club chairs — the office's leather armchairs; the pool's loungers — real ones (built in
    // code); the rubble and the glass that lay in the pool's terrace doorway — off to its corner
    if (p.type === 'al_club_chair') { out.push({ ...p, type: 'armchair' }); continue; }
    if (p.type === 'al_pool_lounger') { out.push({ ...p, type: 'pool_lounger' }); continue; }
    if (p.type === 'al_rubble_pile' && Math.abs(p.x - 1738) < 3 && Math.abs(p.y - 191) < 3) { out.push({ ...p, x: 1700, y: 132 }); continue; }
    if (p.type === 'al_glass_shards' && ((Math.abs(p.x - 1712) < 3 && Math.abs(p.y - 198) < 3) || (Math.abs(p.x - 1774) < 3 && Math.abs(p.y - 297) < 3))) continue;
    if (p.type === 'al_lit_planter_on' && Math.abs(p.x - 1931) < 2 && Math.abs(p.y - 408) < 2) continue;
    if (p.type === 'al_terrace_rail' && Math.abs(p.x - 1969) < 2 && Math.abs(p.y - 393) < 2) { out.push({ ...p, y: 338 }); continue; }
    if (p.type === 'al_access_reader_off' && Math.abs(p.x - 249.4) < 1 && Math.abs(p.y - 2036.5) < 1) { out.push({ ...p, y: 1990 }); continue; }
    if (p.type === 'al_wall_scorch' && Math.abs(p.x - 532) < 2 && Math.abs(p.y - 268) < 2) { out.push({ ...p, y: 320 }); continue; }
    if (p.type === 'al_villa_sconce_on' && Math.abs(p.x - 1796) < 2 && Math.abs(p.y - 252) < 2) { out.push({ ...p, y: 320 }); continue; }
    out.push(p);
  }
  const walls = [...LAB_VILLA_WALLS, [808, 1147, 968, 1147, 'edge']];
  return pushOffWalls(treesOnRocks(out, LAB_ROCK_TOPS, walls.filter((w) => w[1] <= 1147 && w[3] <= 1147), /pine/), walls, /rubble|charred_beam|broken_slab|nightstand|guest_cabinet|villa_planter|suite_toilet/);
}
const SLAB = (rect, h, top, wall = 'av_concrete') => ({ rect, h, wall, roof: 'flat', top, lip: false });
// the cameras (systems/Searchlights.js kind 'camera'): seen — the lockdown; the turrets: cameras that fire
const CAM = (x, y, face, sweep, period, during, h = 90, range = 300, fov = 56) => ({ kind: 'camera', x, y, h, face, sweep, period, range, fov, spot: 1.1, during });
const SECURE = ['lasers', 'airlock', 'cell'];

export const LAB = {
  id: 'lab',
  nameKey: 'level.lab.name',
  descKey: 'level.lab.desc',
  location: 'alps',
  requires: 'villa',
  preview: 'assets/ui/previews/lab.webp',
  width: 2420,
  height: 2840,
  wallHeight: 96,
  wallThickness: 20,
  doorHeight: 74, doorCasing: { max: 110, mat: 'frameWhite' }, // (user: "every doorway — its frame, realistic": the lab's white steel frames, the wall over each doorway (D216))
  outdoor: true,
  playerSpawn: { x: 160, y: 2060, angle: 0 }, // out of the lab's lift
  menuModes: ['mission'],
  modes: { mission: {} },
  loadout: { weapons: ['pistol_sd', 'smg'], grenades: { frag: 2 } },
  enemyTypes: ['responseGuard', 'elliotMerc', 'mirek'], // (D199: the response team's guards — the user's model)
  sounds: ['heliLoop', 'snowSteps'], // (D199: steps in the snow — the terrace, the pad)
  outside: 'av_rock', // D199: the camera on the hero sees past the map's edges — the mountain's rock goes on (no black void; the lab is under it)
  indoor: { areas: ['lab'], zones: V_IDS.filter((id) => id !== 'v_east_n') },
  // the night round the villa cold (the snow white); the burning floor warm (its fires' own light — LevelFx); the lab cool
  // D199 (user: the light by the time of the story — night darker, dusk / sunset a little darker and warm, rain darker; indoors the lamps keep theirs, the rest darker): night (the lab underground, the villa on fire)
  lighting: { hemi: 0.72, key: 0.42, exposure: 1.1, /* D203 (user: the night levels a little lighter) */ sky: 0x8c9cb8, ground: 0x4e525c, sun: 0xb8c6e2, background: 0x03050a, sunDir: [-260, 520, 180] },
  // D224 (the lighting audit L4): indoors a near-vertical key from the ceiling (short soft shadows), the fill −10 %
  areaLighting: {
    lab: { hemi: 0.65, key: 0.28, exposure: 1.05, sky: 0xd8e4fa, ground: 0x8894a8, sun: 0xd8e6ff, background: 0x020305, sunDir: [-60, 900, 80] },
    villa: { hemi: 0.67, key: 0.3, exposure: 1.07, sky: 0xffc89a, ground: 0x8a5a40, sun: 0xffa86c, background: 0x05060c, sunDir: [-60, 900, 80] },
    ledge: { hemi: 0.72, key: 0.42, exposure: 1.1, sky: 0x96a6c2, ground: 0x4e525e, sun: 0xb8c6e2, background: 0x03050a },
  },
  stairs: STAIRS,
  scenes: { wallTop: 'light', inside: ['lab', 'villa'], shells: [{ rect: [106, 101, 1785, 1147], rise: 130, ridge: 'x', tiles: 'snow_roof', gable: 'av_soot' }, { rect: [1785, 370, 1923, 1147], rise: 40, ridge: 'y', tiles: 'snow_roof', gable: 'av_soot' }] }, // D203
  // [ОХРАННЫЕ СИСТЕМЫ] the beams, the plates, the turrets (their eyes: the searchlights below) — off with the power
  // (D205, user: "remove the plates" — the dark squares that set it off unseen: only the beams, seen on and off)
  security: { lasers: LAB_LASERS, plates: [], turrets: LAB_TURRETS, off: 'fire', fail: 'lockdown' },
  // the fire upstairs: its flames (the props), the smoke (the auction hall, suite 2, the lounge's west), from the scene on
  fire: { on: 'fire', types: { al_fire: 26, al_fire_small: 22 }, smoke: [VILLA_ROOMS.v_auc, VILLA_ROOMS.v_suite2, [543, 101, 880, 400]] },
  // Elliot's helicopter going off into the dark once Kane is out on the terrace
  heliAway: { when: 'outside', until: 'padClear', from: [2230, 290], to: [2900, -500], dur: 16 },
  blocks: [
    // the rock round the lab; round the villa and its ledge; the pool
    // (D200, the audit LB-02 / LB-03: the rocks solid — the escort skipped the burning floor through them; the two inside
    // the lab — over its NE room and a third of the server hall — trimmed to its walls, no snow under the ground)
    ROCK([-600, 1400, 0, 2840], 160, true, 'av_rock'), ROCK([2140, 1400, 2420, 2840], 160, true, 'av_rock'), ROCK([-600, 2780, 2420, 3200], 160, false, 'av_rock'), ROCK([0, 1400, 2140, 1530], 40, true, 'av_rock'),
    ROCK([2103, 1530, 2140, 1820], 160, true, 'av_rock'), ROCK([1713, 2215, 2140, 2780], 160, true, 'av_rock'), ROCK([0, 2770, 1310, 2780], 160, true, 'av_rock'),
    ROCK([-600, -600, 2420, 101], 160), ROCK([-600, 101, 106, 1400], 160, true), ROCK([1923, 470, 2420, 1400], 160, true),
    ROCK([1923, 101, 2060, 230], 60, true), ROCK([1923, 342, 2060, 470], 60, true), ROCK([2400, 101, 2420, 470], 60, true),
    SLAB([106, 1147, 1923, 1400], 0.5, 'av_snow'),
    SLAB([VILLA_POOL[0] - 6, VILLA_POOL[1] - 6, VILLA_POOL[2] + 6, VILLA_POOL[3] + 6], 0.4, 'av_pooltile', 'av_steel'), SLAB(VILLA_POOL, 0.6, 'av_pool', 'av_steel'),
    // the strip over the airlock (the turrets' niches in its face)
    // (D200, the audit LB-05: the first turret's housing was buried in it — its niche cut, 60 wide)
    SLAB([1261, 1945, 1283, 2005], 96, 'av_steel', 'av_labdark'), SLAB([1343, 1945, 1677, 2005], 96, 'av_steel', 'av_labdark'),
  ],

  zones: [
    ...LAB_IDS.map((id) => ({ id, rect: LAB_ROOMS[id], floor: LAB_FLOOR[id] || 'av_lab', light: LAB_LIGHT[id] || 'cool', wallLights: false, area: 'lab' })),
    ...V_IDS.map((id) => ({ id, rect: VILLA_ROOMS[id], floor: V_FLOOR[id], light: id === 'v_east_n' ? 'dark' : 'dim', wallLights: false, area: id === 'v_east_n' ? 'ledge' : 'villa' })),
    // (the terrace, its bridge and the helipad: out in the snowy night — their own cold light)
    { id: 'v_bridge', rect: LAB_TERRACE, floor: 'av_grating', light: 'dark', wallLights: false, area: 'ledge' },
    { id: 'v_pad', rect: LAB_HELIPAD, floor: 'av_helipad', light: 'dark', wallLights: false, area: 'ledge' },
  ],
  walls: [...LAB_WALLS.map(W), ...LAB_VILLA_WALLS.map(W).map((w) => (w.x0 === 1785 && w.x1 === 1785 && w.y0 === 101 ? { ...w, gaps: w.gaps.filter(([a]) => a !== 174) } : w)), W([808, 1147, 968, 1147, 'edge', []]), W([1854, 370, 1923, 370, 'av_soot', []])], // (D200, the audit LB-02: the burning villa's main doorway shut — out only by the terrace; D203: its terrace doors — level.stairs)
  doors: [
    // the airlock's west door and the cell's: glass, by their readers
    { id: 'airlock', x: 1261, y: 2110, axis: 'y', width: 130, kind: 'glass', lock: 'airlockOpen', zones: ['l_main', 'l_air'] },
    { id: 'cell', x: 1807, y: 2117, axis: 'y', width: 116, kind: 'glass', lock: 'cellOpen', zones: ['l_air', 'l_cell'] },
  ],
  openings: [
    ...LAB_OPENINGS.filter((o) => !(o.zones.includes('l_air'))), ...VILLA_OPENINGS.filter((o) => o.zones.every((z) => z.startsWith('v_')) && !o.zones.includes('v_east_n')), // (D203: the terrace — by its doors)
    { x: 1923, y: 286, zones: ['v_east_n', 'v_bridge'] }, { x: 2060, y: 286, zones: ['v_bridge', 'v_pad'] },
  ],

  props: [
    ...fixBurningVilla(fixLabs(LAB_PROPS.filter((p) => p.type !== 'al_pressure_plate_raised'))), // (D205: no plates)
    // D200 (the audit LB-05): the turrets' guns on their housings, stowed (render: LevelFx flashes them on the lockdown)
    ...LAB_TURRETS.map(([x]) => ({ type: 'al_turret_prop_stowed', x, y: 1984, elev: 16.8 })),
    { type: 'helipad_marks', x: (LAB_HELIPAD[0] + LAB_HELIPAD[2]) / 2, y: (LAB_HELIPAD[1] + LAB_HELIPAD[3]) / 2 }, // (D200, the audit LB-08: its circle, its H, its edge lights)
    // D200 (the audit LB-07: ten candle-sized flames — the reference's villa is ablaze): fire along the hall's north glass,
    // on the auction stage, the lounge's sofa, the bar's end, suite 2 (walk-through: the escort's way stays open)
    ...[620, 710, 800, 890, 980, 1070, 1160].map((x) => ({ type: 'al_fire', x, y: 152, solid: false, drawn: false })),
    ...[[262, 240], [372, 232], [472, 242], [773, 426], [985, 950], [1380, 820], [1445, 905], [1480, 975]].map(([x, y]) => ({ type: 'al_fire', x, y, solid: false, drawn: false })),
    // the cell's monitor wall (the buyers' room upstairs on it)
    { type: 'al_cctv_mosaic_on', x: 1990, y: 1835.6 },
  ],

  decals: [],
  lights: [
    // the lab: the corridor's lights, the server hall's blue, the cell; the beams' red glow at the emitters
    ...[400, 700, 1000].map((x) => ({ x, y: 2080, kind: 'cool', sx: 1.2, sz: 1 })), ...[500, 900, 1300].map((x) => ({ x, y: 2500, kind: 'rack', sx: 2.2, sz: 2.2 })),
    { x: 1990, y: 2010, kind: 'cool', sx: 1, sz: 1 }, ...LAB_LASERS.map(([x, y0]) => ({ x, y: y0 + 120, kind: 'red', sx: 0.5, sz: 1.2 })),
    { x: 1530, y: 2100, kind: 'cool', sx: 1.4, sz: 0.6 },
    // the villa: the fires' own light (LevelFx), the helipad's markers
    { x: 2230, y: 290, kind: 'flood', sx: 0.9, sz: 0.9 },
  ],

  enemies: [
    // --- the lab (3): lab A's guard, the server hall's walker, the airlock's watch (at its west door)
    { type: 'responseGuard', x: 568, y: 1718, angle: 0, patrol: [[568, 1718, 4, PI / 2], [820, 1730, 4, PI / 2]] },
    { type: 'responseGuard', x: 400, y: 2720, angle: 0, torch: true, patrol: [[400, 2720, 3, PI], [1600, 2720, 3, 0], [1600, 2260, 2, PI], [400, 2260, 2, 0]] },
    { type: 'responseGuard', x: 1180, y: 1990, angle: PI, patrol: [[1180, 1990, 5, PI], [1180, 2180, 4, PI]] },
    // Mirek in his cell — freed, he keeps after Kane (`follow`); dead: the failure
    { type: 'mirek', x: 2000, y: 2100, angle: PI, tag: 'mirek', protect: 'mirekKilled', follow: { when: 'cellOpen' }, act: 'terrified' }, // (D222: shut in his cell, terrified — then he follows)
  ],

  pickups: [
    ...STAIRS.map(doorSpot),
    { id: 'reader_air', kind: 'inspect', task: 'airlock', x: 1240, y: 2050, h: 40 },
    { id: 'reader_cell', kind: 'inspect', task: 'cell', x: 1790, y: 2060, h: 40, dialogue: 'lb.mirek' },
    { id: 'monitors', kind: 'inspect', task: 'scene', x: 1990, y: 1870, h: 52, dialogue: 'lb.monitors' },
  ],

  // the cameras' / the turrets' eyes raise this "alarm" — the lockdown (no men come: the turrets are its answer)
  alarm: { radio: 0.2, first: 999, every: [999, 999], group: [0, 0], maxAlive: 0, types: ['responseGuard'], from: { lab: { x: 150, y: 2010 } }, during: [] },
  searchlights: [
    CAM(280, 1562, PI * 0.25, 0.5, 8, SECURE), CAM(2035, 1562, PI * 0.75, 0.5, 9, SECURE), CAM(910, 2240, PI / 2, 0.7, 9, SECURE),
    // the turrets over the airlock: wider eyes, a slow sweep along it
    ...LAB_TURRETS.map(([x, y], i) => ({ ...CAM(x, y + 10, PI / 2 + (i ? -0.35 : 0.35), 0.8, 7 + i, SECURE, 40, 260, 50), turret: true })),
  ],

  objectives: [
    { id: 'lasers', type: 'reach', zone: [1130, 1945, 1261, 2215], room: ['l_air'], security: true, noAlarm: true, alarmFail: 'lockdown', textKey: 'obj.lb.lasers', target: [1200, 2080], done: 'pastLasers' },
    { id: 'airlock', type: 'inspect', security: true, noAlarm: true, alarmFail: 'lockdown', textKey: 'obj.lb.airlock', target: [1240, 2050], gives: 'airlockOpen', done: 'airlockOpen', startDialogue: 'lb.airlock' },
    { id: 'cell', type: 'inspect', security: true, noAlarm: true, alarmFail: 'lockdown', textKey: 'obj.lb.cell', target: [1790, 2060], gives: 'cellOpen', done: 'cellOpen' },
    { id: 'scene', type: 'inspect', textKey: 'obj.lb.scene', target: [1990, 1870], done: 'fire' },
    { id: 'up', type: 'reach', room: V_IDS, textKey: 'obj.lb.up', target: [75, 2010], done: 'upstairs', startDialogue: 'lb.up' },
    {
      id: 'escape', type: 'reach', zone: LAB_TERRACE, escort: 'mirek', textKey: 'obj.lb.escape', target: [1923, 286], done: 'outside', startDialogue: 'lb.fire',
      // the guards in a panic — fighting whatever moves
      spawn: [
        { type: 'responseGuard', x: 802, y: 752, angle: PI, hunt: true }, { type: 'responseGuard', x: 1150, y: 300, angle: PI, hunt: true },
        { type: 'responseGuard', x: 1360, y: 540, angle: PI, hunt: true }, { type: 'responseGuard', x: 1600, y: 300, angle: PI, hunt: true },
      ],
    },
    {
      id: 'pad', type: 'clear', tag: 'pad', textKey: 'obj.lb.pad', target: [2230, 290], done: 'padClear', startDialogue: 'lb.pad',
      spawn: [
        { type: 'elliotMerc', x: 2180, y: 200, angle: PI, tag: 'pad' }, { type: 'elliotMerc', x: 2300, y: 360, angle: PI, tag: 'pad' }, // (D212: Elliot's men in their own look — the Shadows' model)
        { type: 'elliotMerc', x: 2330, y: 200, angle: PI, tag: 'pad' }, { type: 'elliotMerc', x: 2160, y: 400, angle: PI, tag: 'pad' },
      ],
    },
    { id: 'end', type: 'call', textKey: 'obj.lb.pad', dialogue: 'lb.end', done: 'heard' },
    { id: 'exit', textKey: 'obj.lb.exit', target: 'exit' },
  ],
  exit: { rect: [2180, 240, 2280, 340], x: 2230, y: 290 },
};
