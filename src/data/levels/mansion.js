// D170 — Eastern Europe, level 5 "Corvin's mansion" (LEVELS_EE_D163.md, STORY_DESIGN_D133.md §6). Laid out from the
// user's references and the catalogue's own placement of them (props: mansion.props.js, tools/build-mansion-layout.py):
//   L05-1 — the mansion in the pine wood at night in a blizzard: the formal garden (hedges, the frozen fountain, statues,
//   the greenhouse, the iron railing and its gate — the start), the terrace with its balustrade, the house: the dining
//   room, the conservatory, the marble hall with its grand stair, the strong room behind it (Corvin's panic room), the
//   security office, the kitchen, the billiard room;
//   L05-2 — behind the house (turned so that its door is the house's back door): Corvin's study, the garage under it with
//   the four cars and the workbench (the shotgun), the driveway and its gate (the way out).
// Section 1: [стелс] get into the house (the blizzard: the guards outside see ×0.8, hear ×0.5) → [ШТУРМ КОМНАТЫ] the
// strong room's door blown, the slow motion, three bodyguards — Corvin must live → [ЗАХВАТ] → [ДОПРОС].
// Section 2: [СЦЕНА] the lights out 5 s — Corvin dead, the token on his chest → [ОБЫСК] his phone and ledger in the study
// → [БОЙ] out through the garage (shotgunners), the driveway's gate.
import { MANSION_PROPS, MANSION_SOLIDS } from './mansion.props.js';
import { PROP_TYPES } from '../props.js';
import { PROP_MODELS } from '../propModels.js';
import { doorLeaves } from './placement.js';

const W = (x0, y0, x1, y1, style, gaps = [], extra = {}) => ({ x0, y0, x1, y1, style, gaps, ...extra });
const DWARF = { sill: 20, sillStyle: 'ashlar' }; // D173: the conservatory's glass on a low stone wall
const PI = Math.PI;

/**
 * D173 (user: "from the very start the models are awful — no gates, gaps on the columns"): the drive's gate — the
 * catalogue's open gate was one box of its pictures (two black slabs in the drive): two leaves now, hung on the gate
 * piers' inner faces and swung open into the garden; a lantern on a pier stands centred on its cap (no ball under it).
 */
function gateAndPiers(props) {
  const out = props.filter((p) => p.type !== 'em_wrought_gate_open').map((p) => ({ ...p }));
  const piers = out.filter((p) => p.type === 'em_gate_pier' || p.type === 'em_fence_pier');
  for (const l of out) {
    if (l.type !== 'em_pier_lantern_on' || !(l.elev > 30)) continue;
    const q = piers.find((p) => Math.hypot(p.x - l.x, p.y - l.y) < 12);
    if (!q) continue;
    const H = PROP_TYPES[q.type].h, [fBall] = PROP_MODELS[q.type].pier;
    l.x = q.x; l.y = q.y; l.elev = Math.round(H * (1 - fBall) * 10) / 10; q.lamp = true;
  }
  // each pair of gate piers on one line (the garden's gate, the drive's): its two leaves, swung north (into the grounds)
  const gp = piers.filter((p) => p.type === 'em_gate_pier').sort((a, b) => a.x - b.x);
  for (let i = 0; i < gp.length; i++) for (let j = i + 1; j < gp.length; j++) {
    const a = gp[i], b = gp[j];
    if (Math.abs(a.y - b.y) > 6 || b.x - a.x > 400) continue;
    const half = PROP_TYPES.em_gate_pier.w / 2, x0 = a.x + half, x1 = b.x - half, y = (a.y + b.y) / 2;
    const L = (x1 - x0) / 2, th = (72 * PI) / 180, inward = y > 1200 ? -1 : 1; // (the garden's gate south, the drive's north)
    for (const [hx, s] of [[x0, 1], [x1, -1]]) {
      const dx = s * Math.cos(th), dy = inward * Math.sin(th);
      out.push({ type: 'mansion_gate_leaf', x: hx + (dx * L) / 2, y: y + (dy * L) / 2, w: L, yaw: Math.atan2(dy, dx) });
    }
  }
  return out;
}

/** The study and the garage (L05-2, turned 180°) → world. */
const S2 = (px, py) => [Math.round(496 - (px - 812) * 1.3), Math.round(40 + (890 - py) * 1.3)];

/** The garden as a grid of rooms round its hedges (rule 14: rooms and openings, no navmesh — as the terminal's yard). */
function gridZones(prefix, rect, nx, ny, blocks, floor, light, clear = 24) {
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
const GARDEN = gridZones('g', [0, 1838, 2170, 2422], 5, 3, MANSION_SOLIDS, 'snow', 'dark');

// the gravel paths (render: slabs a hair over the snow) — the gate to the terrace, round the fountain, along the sides,
// the east path round the house to the driveway, the driveway
const PATHS = [
  [960, 1838, 1128, 2422], [328, 2040, 1560, 2120], [328, 1838, 448, 2422], [1128, 2352, 2096, 2412],
  [1984, 60, 2096, 2412], [396, 60, 596, 271], [150, 180, 830, 271], [960, 2422, 1128, 2500],
];
// the grand stair in the hall (render: its treads rising north; walled off — it leads to the floor above, never reached)
const STAIR = [900, 1380, 1110, 1600];
const TREADS = Array.from({ length: 8 }, (_, k) => ({ rect: [STAIR[0], STAIR[3] - 27.5 * (k + 1), STAIR[2], STAIR[3] - 27.5 * k], h: 8 * (k + 1), wall: 'em_marble', roof: 'flat', top: 'em_marble', lip: false }));
const HOUSE_ROOMS = ['dining', 'conservatory', 'hall_w', 'hall_c', 'hall_e', 'security', 'kitchen', 'billiard'];

/**
 * D200 (the audit B — MA-09…MA-14: the generator took the catalogue's centres off the tilted pictures): the north-wall row
 * back against its walls (the sideboard, the pantry, the counters, the stove under its hood, the fridge, the CCTV desk and
 * its chair, the bar, the console, the cupboard) — the things on them ride along; the CCTV rack into the security room;
 * the study's fireplace under its stag (south wall, where its light already was); the stray door leaves (one in the hall
 * — gone; one on the snow — to the kitchen's east door), the front door on its doorway; the conservatory's floating lamp
 * on a table of its own, the doubled table once, palms along its glass; the stair's newel lanterns on newel posts; the
 * greenhouse's three lanterns that lay on the snow — garden lamps.
 */
const MOVES = [
  ['em_dining_sideboard', 608, 1185, { y: 1134 }], ['em_kitchen_pantry', 1641.6, 1205.8, { y: 1134 }],
  ['em_kitchen_side_counter', 1710.4, 1204.2, { y: 1137 }], ['em_kitchen_side_counter', 1860.8, 1205.8, { y: 1137 }],
  ['em_kitchen_stove', 1790.4, 1209, { x: 1781, y: 1137 }], ['em_kitchen_fridge', 1894.4, 1201, { y: 1138 }],
  ['em_cctv_desk_on', 1436.8, 1239.4, { y: 1139 }], ['em_cctv_operator_chair', 1440, 1255.3, { y: 1162 }],
  ['em_bar_counter', 1684.8, 1479.4, { y: 1431 }], ['em_hall_console', 1772.8, 1474.6, { y: 1425 }], ['em_display_cupboard', 1873.6, 1549.8, { x: 1903 }],
  ['em_cctv_rack', 1316, 1258.6, { x: 1355, y: 1180 }],
  ['em_fireplace_lit', 259.4, 715.5, { x: 259, y: 1094, rot: 2 }], ['em_candelabrum_lit', 283.4, 715.5, { y: 1094 }], ['em_candelabrum_lit', 235.4, 715.5, { y: 1094 }],
  ['em_timber_door_open', 849.6, 1250.6, null], ['em_timber_door_open', 1952, 1429.8, null], ['em_entrance_door_open', 1054.4, 1741.8, null], // (D203: the house's doors — level.stairs)
  ['em_timber_door_open', 792, 1314.6, null], ['em_timber_door_open', 1596.8, 1282.6, null], ['em_roller_garage_open', 669, 274, null], ['em_roller_garage_open', 322, 274, null], // (D203: their leaves folded back; the garage's rollers shut)
  ['em_shaded_lamp_on', 425.6, 1621.8, { x: 433, y: 1634 }],
  ['em_pier_lantern_on', 916.8, 1549.4, { elev: 40.5 }], ['em_pier_lantern_on', 1123.2, 1549.4, { elev: 40.5 }],
  ...[[1796.8, 1988.2], [1713.6, 2113], [1897.6, 2135.4]].map(([x, y]) => ['em_pier_lantern_on', x, y, { type: 'em_garden_lamp_on' }]),
  // (MA-05: the garden gate's piers at its doorway — its drawn opening was 60 wider each side than the railing's gap,
  // its leaves ran into the hedges; their lanterns with them)
  ['em_gate_pier', 894.4, 2426.6, { x: 949 }], ['em_gate_pier', 1190.4, 2425, { x: 1139 }], ['em_wall_lantern_on', 894.4, 2440.8, { x: 949 }], ['em_wall_lantern_on', 1190.4, 2439.2, { x: 1139 }],
  ['em_pier_lantern_on', 889.6, 2421.8, { x: 949 }], ['em_pier_lantern_on', 1195.2, 2420.2, { x: 1139 }],
  // (D200, MA-07: the greenhouse's roof is its build's own now; MA-18: the garage's cars — 3D now — nose to its roller doors;
  // MA-17: the dining chairs evenly round the table — they stood touching on one side, a gap on the other)
  ['em_greenhouse_roof', 1800, 2116.2, null],
  ['em_sedan_black_lights_on', 735.2, 433.9, { rot: 3 }], ['em_sedan_silver_lights_on', 579.2, 435.2, { rot: 3 }],
  ['em_sedan_burgundy_lights_on', 420.6, 436.5, { rot: 3 }], ['em_suv_green_lights_on', 259.4, 437.8, { rot: 3 }],
  ...[[486.1, 501], [516.8, 523], [553.6, 545], [582.7, 567]].map(([x, nx]) => ['em_dining_chair', x, 1270.9, { x: nx }]),
  ...[[486.1, 501], [500.8, 523], [534.4, 545], [564.8, 567]].map(([x, nx]) => ['em_dining_chair', x, 1313.5, { x: nx }]),
  ['em_dining_chair', 582.7, 1313.5, null], ['em_dining_chair', 486.1, 1289, { x: 478 }], ['em_dining_chair', 582.7, 1289, { x: 591 }],
];
function fixMansion(props) {
  const out = [], seen = new Set(), riders = [];
  for (const p of props) {
    const key = `${p.type}@${p.x},${p.y},${p.elev || 0}`;
    if (seen.has(key)) continue; // (the conservatory's table, listed twice)
    seen.add(key);
    const m = MOVES.find(([t, x, y]) => t === p.type && Math.abs(p.x - x) < 1 && Math.abs(p.y - y) < 1);
    if (!m) { out.push(p); continue; }
    if (m[3] === null) continue;
    const q = { ...p, ...m[3] };
    out.push(q);
    if (!p.elev) riders.push([p.x, p.y, q.x - p.x, q.y - p.y]);
  }
  // the things standing on a moved piece of furniture go with it
  const moved = new Set(out.filter((p) => MOVES.some(([t, x, y]) => t === p.type && Math.abs(p.x - x) < 1 && Math.abs(p.y - y) < 1)));
  return [
    ...out.map((p) => { if (!p.elev || moved.has(p)) return p; const r = riders.find(([x, y]) => Math.hypot(p.x - x, p.y - y) < 45); return r ? { ...p, x: p.x + r[2], y: p.y + r[3] } : p; }),
    { type: 'em_fence_pier', x: 916.8, y: 1549.4 }, { type: 'em_fence_pier', x: 1123.2, y: 1549.4 },
    { type: 'em_conservatory_table', x: 523, y: 1486, rot: 2 },
    { type: 'em_large_conservatory_palm', x: 220, y: 1470 }, { type: 'em_large_conservatory_palm', x: 700, y: 1680 },
    ...[[175, 1450], [175, 1600], [260, 1705]].map(([x, y]) => ({ type: 'em_potted_palm', x, y })),
  ];
}

/**
 * D200 (the audit B, MA-03; tools/check-props.mjs: the six garden beds' hedges were 90-long pieces 160–184 apart — gaps of
 * 38–95 — and the turned ones collided as boxes that ignored their turn: invisible corners): each bed a closed ring now —
 * one hedge run along each side of its outline (its corner pieces' places, in order round it), drawn as long as the side,
 * colliding where it is drawn (props.js `row`). The greenhouse's L of hedge stays as it was.
 */
const BEDS = [[60, 1860, 345, 2075], [60, 2100, 345, 2300], [440, 1860, 935, 2060], [1140, 1860, 1725, 2060], [450, 2150, 940, 2345], [1135, 2145, 1645, 2345]];
function rebuildHedges(props) {
  const isHedge = (p) => /^em_hedge_/.test(p.type), inBed = (p, r) => p.x >= r[0] && p.x <= r[2] && p.y >= r[1] && p.y <= r[3];
  const out = props.filter((p) => !(isHedge(p) && BEDS.some((r) => inBed(p, r))));
  for (const r of BEDS) {
    const bed = props.filter((p) => isHedge(p) && inBed(p, r)), corners = bed.filter((p) => /corner/.test(p.type));
    if (corners.length < 3) continue;
    const cx = bed.reduce((s, p) => s + p.x, 0) / bed.length, cy = bed.reduce((s, p) => s + p.y, 0) / bed.length;
    corners.sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
    corners.forEach((a, i) => {
      const b = corners[(i + 1) % corners.length], len = Math.hypot(b.x - a.x, b.y - a.y);
      out.push({ type: 'em_hedge_straight', x: Math.round((a.x + b.x) * 5) / 10, y: Math.round((a.y + b.y) * 5) / 10, rot: 0, w: Math.round(len + 14), yaw: Math.round(Math.atan2(b.y - a.y, b.x - a.x) * 1000) / 1000 });
    });
  }
  return out;
}

/**
 * D200 (the audit B, MA-04 / MA-05: the terrace's balustrade and the garden's railing are hidden walls drawn by their
 * bays — 20–95 wide holes between the bays blocked the hero with nothing drawn there): every stretch of those two walls
 * that no bay or pier draws gets bays of its own, sized to fill it (so what stops the hero is what he sees).
 */
const RAIL_DRAW = { balustrade: 'em_stone_balustrade', ironfence: 'em_iron_fence_bay' };
const RAIL_PIECES = new Set(['em_fence_pier', 'em_gate_pier', 'em_stone_balustrade', 'em_iron_fence_bay']);
function fillRails(props, walls) {
  const add = [];
  for (const w of walls) {
    const type = RAIL_DRAW[w.style];
    if (!type || w.y0 !== w.y1 || (w.y0 !== 1838 && w.y0 !== 2422)) continue; // (the terrace's, the garden's; the north edge stays a bound)
    const T = PROP_TYPES[type], on = props.filter((p) => RAIL_PIECES.has(p.type) && Math.abs(p.y - w.y0) < 14);
    const like = on.find((p) => p.type === type) || { y: w.y0, rot: 2 };
    const cov = on.map((p) => { const half = (p.w || PROP_TYPES[p.type].w) / 2; return [p.x - half, p.x + half]; });
    let pieces = [[Math.min(w.x0, w.x1), Math.max(w.x0, w.x1)]];
    for (const [g0, g1] of w.gaps || []) pieces = pieces.flatMap(([a, b]) => [[a, Math.min(b, g0)], [Math.max(a, g1), b]].filter(([c, d]) => d - c > 0.5));
    for (const [a, b] of pieces) {
      const iv = cov.map(([c, d]) => [Math.max(a, c), Math.min(b, d)]).filter(([c, d]) => d > c).sort((u, v) => u[0] - v[0]);
      let x = a;
      for (const [c, d] of [...iv, [b, b]]) {
        if (c - x > 3) { const n = Math.max(1, Math.round((c - x) / T.w)), step = (c - x) / n; for (let k = 0; k < n; k++) add.push({ type, x: Math.round((x + step * (k + 0.5)) * 10) / 10, y: like.y, rot: like.rot, w: Math.round((step + 1) * 10) / 10, h: T.h }); }
        x = Math.max(x, d);
      }
    }
  }
  return [...props, ...add];
}

/** The terrace's balustrade (its steps down to the garden) and the garden's railing (its gate) — hidden walls, drawn by their bays. */
const RAIL_WALLS = [W(158, 1838, 1902, 1838, 'balustrade', [[328, 456], [896, 1192], [1736, 1840]]), W(0, 2422, 2170, 2422, 'ironfence', [[960, 1128]])]; // (D200 MA-05: the gap between the gate's piers)

/**
 * D203 (user: "a building its own zone — its roof on, its door shut: E at the door, the street gone; on every level"):
 * the house (with the study and the garage under it) is one area, the grounds round it another — each drawn alone. The
 * ways between them are doors now (level.stairs): the front door, the conservatory's, the kitchen's east door, the
 * garage's door between its shut roller doors. The rooms' own doorways keep open doors, their leaves folded back
 * against the walls (they collide and hide who stands behind them).
 */
const HOUSE = new Set([...HOUSE_ROOMS, 'vault', 'study', 'garage']);
const DOOR = (x, y, rot, view = 'em_timber_door_closed', extra = {}) => ({ x, y, elev: 0, view, rot, frame: 0x2e2018, ...extra });
const STAIRS = [
  { id: 'h_front', walk: true, area: 'house', door: DOOR(1075, 1719.25, 2, 'em_timber_door_closed', { w: 60, h: 76, double: true }), out: [1075, 1668, -PI / 2], to: 't_front', leads: ['grounds'], label: 'hud.goOut' },
  { id: 't_front', walk: true, area: 'grounds', door: DOOR(1075, 1740.75, 0, 'em_timber_door_closed', { w: 60, h: 76, double: true }), out: [1075, 1792, PI / 2], to: 'h_front', leads: ['house'], label: 'hud.goIn' },
  { id: 'h_cons', walk: true, area: 'house', door: DOOR(443, 1719.25, 2, 'em_conservatory_door_closed'), out: [443, 1668, -PI / 2], to: 't_cons', leads: ['grounds'], label: 'hud.goOut' },
  { id: 't_cons', walk: true, area: 'grounds', door: DOOR(443, 1740.75, 0, 'em_conservatory_door_closed'), out: [443, 1792, PI / 2], to: 'h_cons', leads: ['house'], label: 'hud.goIn' },
  { id: 'h_kitchen', walk: true, area: 'house', door: DOOR(1909.25, 1202, 1), out: [1858, 1202, PI], to: 's_kitchen', leads: ['grounds'], label: 'hud.goOut' },
  { id: 's_kitchen', walk: true, area: 'grounds', door: DOOR(1930.75, 1202, 3), out: [1982, 1202, 0], to: 'h_kitchen', leads: ['house'], label: 'hud.goIn' },
  { id: 'h_garage', walk: true, area: 'house', door: DOOR(490, 281.75, 0), out: [490, 336, PI / 2], to: 'd_garage', leads: ['grounds'], label: 'hud.goOut' },
  { id: 'd_garage', walk: true, area: 'grounds', door: DOOR(490, 260.25, 2), out: [490, 206, -PI / 2], to: 'h_garage', leads: ['house'], label: 'hud.goIn' },
];
const doorSpot = (s) => ({ id: `door_${s.id}`, kind: 'door', stairs: s.id, x: s.door.x, y: s.door.y, elev: 0, view: s.door.view, rot: s.door.rot, w: s.door.w, h: s.door.h, double: s.door.double, frame: s.door.frame, label: s.label });
const SHUT = [[784, 1730, 1920, 1730], [152, 1730, 784, 1730], [1920, 1116, 1920, 1730], [122, 271, 876, 271]];
const shutDoors = (w) => (SHUT.some((q) => q[0] === w.x0 && q[1] === w.y0 && q[2] === w.x1 && q[3] === w.y1) ? { ...w, gaps: [] } : w);
const GONE_WAYS = new Set(['conservatory|terrace', 'hall_c|terrace', 'kitchen|side_e', 'garage|drive']);
const LEAVES = [['y', 784, 1282, 1346, 1], ['y', 1576, 1251, 1315, 1]];
// D205: the grand stair's banisters, its newel posts and their lanterns gone with it
const STAIR_GONE = (p) => p.x > STAIR[0] - 20 && p.x < STAIR[2] + 20 && p.y > STAIR[1] - 20 && p.y < STAIR[3] + 20 && /foyer_banister|fence_pier|pier_lantern/.test(p.type);
// the garage's two roller doors, shut (seen from inside), a door between them
const ROLLERS = [{ type: 'roller_shut', x: 310, y: 282, w: 220 }, { type: 'roller_shut', x: 670, y: 282, w: 220 }];

export const MANSION = {
  id: 'mansion',
  nameKey: 'level.mansion.name',
  descKey: 'level.mansion.desc',
  location: 'europe',
  requires: 'factory',
  preview: 'assets/ui/previews/mansion.webp',
  width: 2170,
  height: 2500,
  wallHeight: 96,
  wallThickness: 20,
  doorHeight: 74, doorCasing: { max: 110 }, // (user: "every doorway — its frame, realistic": the doorways' wooden casings, the wall over each (D216))
  outdoor: true,
  buildingRect: [152, 1116, 1920, 1730], // (the house)
  playerSpawn: { x: 1044, y: 2470, angle: -PI / 2 }, // at the garden's gate
  menuModes: ['mission'],
  modes: { mission: {} },
  loadout: { weapons: ['pistol_sd', 'smg'], grenades: { frag: 2 } },
  enemyTypes: ['mercenary', 'bodyguard', 'enforcer', 'shotgunner', 'corvin'],
  sounds: ['snowSteps'], // D199: steps in the snow (the garden, the grounds)
  ambience: { snow: 'blizzard' },
  blizzard: { sight: 0.8, noise: 0.5 },
  indoor: { zones: [...HOUSE_ROOMS, 'vault', 'study', 'garage'] },
  stairs: STAIRS, // D203
  scenes: {
    inside: ['house'],
    shells: [{ rect: [152, 1116, 1920, 1730], rise: 110, ridge: 'x', tiles: 'snow_roof', gable: 'ashlar' }, { rect: [122, 271, 876, 1116], rise: 100, ridge: 'y', tiles: 'snow_roof', gable: 'ashlar' }],
  },
  outside: 'snow',
  lighting: { hemi: 0.66, key: 0.7, exposure: 0.94, /* D203 (user: the night levels a little lighter) */ sky: 0x8ea4cc, ground: 0x1c2029, sun: 0xb8c8e6, background: 0x04060a },
  // D224 (the lighting audit L3/L4: the house was lit by the moon outside): its lamps' warm light from the ceiling —
  // a near-vertical key (short soft shadows under the furniture), the fill a touch lower; the exposure as outside
  areaLighting: { house: { hemi: 0.57, key: 0.3, exposure: 0.94, sky: 0xe6d8c4, ground: 0x4a3e34, sun: 0xffe2c0, sunDir: [-60, 900, 80] } },
  blocks: [
    ...PATHS.map((r) => ({ rect: r, h: 0.3, wall: 'masonry', roof: 'flat', top: 'em_gravel', lip: false })),
    // (D205, user: "the steps with their rails that lead nowhere — remove them altogether": the grand stair gone)
  ],

  zones: ([
    // --- the house
    { id: 'dining', rect: [232, 1116, 784, 1392], floor: 'em_oak', light: 'warm', wallLights: false },
    { id: 'conservatory', rect: [152, 1392, 784, 1730], floor: 'em_flagstone', light: 'dim', wallLights: false },
    { id: 'hall_w', rect: [784, 1116, 1032, 1730], floor: 'em_marble', light: 'warm', wallLights: false },
    { id: 'vault', rect: [1032, 1116, 1256, 1356], floor: 'em_inlay', light: 'dim', wallLights: false },
    { id: 'hall_c', rect: [1032, 1356, 1256, 1730], floor: 'em_marble', light: 'warm', wallLights: false },
    { id: 'hall_e', rect: [1256, 1116, 1336, 1730], floor: 'em_marble', light: 'warm', wallLights: false },
    { id: 'security', rect: [1336, 1116, 1576, 1408], floor: 'em_carpet', light: 'dim', wallLights: false },
    { id: 'kitchen', rect: [1576, 1116, 1920, 1408], floor: 'em_kitchen', light: 'warm', wallLights: false },
    { id: 'billiard', rect: [1336, 1408, 1920, 1730], floor: 'em_oak', light: 'dim', wallLights: false },
    // --- the study and the garage behind it, the driveway, the wood round them
    { id: 'study', rect: [122, 696, 876, 1116], floor: 'em_oak', light: 'dark', wallLights: false },
    { id: 'garage', rect: [122, 271, 876, 696], floor: 'em_epoxy', light: 'dim', wallLights: false },
    { id: 'out_n', rect: [0, 0, 2170, 60], floor: 'snow', light: 'dark', wallLights: false },
    { id: 'drive', rect: [0, 60, 2170, 271], floor: 'snow', light: 'dark', wallLights: false },
    { id: 'wood_w', rect: [0, 271, 122, 1116], floor: 'snow', light: 'dark', wallLights: false },
    { id: 'wood_e', rect: [876, 271, 2170, 1116], floor: 'snow', light: 'dark', wallLights: false },
    // --- round the house: its sides, the terrace, the garden (its grid), the road at the gate
    { id: 'side_w1', rect: [0, 1116, 232, 1392], floor: 'snow', light: 'dark', wallLights: false },
    { id: 'side_w2', rect: [0, 1392, 152, 1730], floor: 'snow', light: 'dark', wallLights: false },
    { id: 'side_e', rect: [1920, 1116, 2170, 1730], floor: 'snow', light: 'dark', wallLights: false },
    { id: 'terrace', rect: [0, 1730, 2170, 1838], floor: 'em_terrace', light: 'dark', wallLights: false },
    ...GARDEN.zones,
    { id: 'road', rect: [0, 2422, 2170, 2500], floor: 'snow', light: 'dark', wallLights: false },
  ]).map((z) => ({ ...z, area: HOUSE.has(z.id) ? 'house' : 'grounds' })), // (D203: the house's scene, the grounds')

  walls: ([
    // the house's outer walls (ashlar; the conservatory glass): the back door to the study, the front door, the
    // conservatory's door to the terrace, the kitchen's to the east side
    W(122, 1116, 1920, 1116, 'ashlar', [[812, 876]]), W(232, 1116, 232, 1392, 'ashlar'),
    W(152, 1392, 784, 1392, 'glass', [[442, 506]], DWARF), W(152, 1392, 152, 1730, 'glass', [], DWARF), W(152, 1730, 784, 1730, 'glass', [[410, 476]], DWARF), // (D173: on its dwarf wall)
    W(784, 1730, 1920, 1730, 'ashlar', [[1040, 1110]]), W(1920, 1116, 1920, 1730, 'ashlar', [[1170, 1234]]),
    // inside (dark panelling): the dining room's and the conservatory's doors to the hall; the strong room (its armoured
    // door: doors[]); the security office, the kitchen, the billiard room
    W(784, 1116, 784, 1730, 'panelling', [[1282, 1346], [1568, 1632]]),
    W(1032, 1116, 1032, 1356, 'panelling'), W(1256, 1116, 1256, 1356, 'panelling'), W(1032, 1356, 1256, 1356, 'panelling', [[1134, 1198]]),
    W(1336, 1116, 1336, 1730, 'panelling', [[1323, 1387], [1468, 1532]]), W(1336, 1408, 1920, 1408, 'panelling', [[1744, 1808]]),
    W(1576, 1116, 1576, 1408, 'panelling', [[1251, 1315]]),
    // the grand stair walled off (it leads up to the floor above)
    // (D205: the grand stair's walls gone with it — the hall open)
    // the study (its door to the garage's stair) and the garage (its two roller doors open to the driveway)
    W(122, 696, 122, 1116, 'ashlar'), W(876, 696, 876, 1116, 'ashlar'), W(122, 696, 876, 696, 'panelling', [[790, 850]]),
    W(122, 271, 122, 696, 'garage_wall'), W(876, 271, 876, 696, 'garage_wall'), W(122, 271, 876, 271, 'garage_wall', [[200, 420], [560, 780]]),
    // the terrace's balustrade (its steps down to the garden), the garden's railing and its gate, the driveway's
    ...RAIL_WALLS, W(0, 60, 2170, 60, 'balustrade', [[420, 572]]),
  ]).map(shutDoors), // (D203: the house's doors — level.stairs)
  doors: [
    // the strong room's armoured door — blown by the charge (objective 'vault')
    // (D216, user: "the doors realistic": the vault's armoured door on its hinges — blown, it hangs open into the room)
    { id: 'vault_door', x: 1166, y: 1356, axis: 'x', width: 64, kind: 'secure', swing: true, lock: 'vault', zones: ['hall_c', 'vault'] },
  ],
  // D216 (user: "the rooms he must get into — not seen through before: a ceiling, gone once the door is blown"): the strong room's
  ceilings: [{ rect: [1032, 1116, 1256, 1356], unless: 'vault' }],
  openings: ([
    ...GARDEN.openings,
    // the house
    { x: 784, y: 1314, zones: ['dining', 'hall_w'] }, { x: 784, y: 1600, zones: ['conservatory', 'hall_w'] },
    { x: 474, y: 1392, zones: ['dining', 'conservatory'] }, { x: 443, y: 1730, zones: ['conservatory', 'terrace'] },
    { x: 1032, y: 1660, zones: ['hall_w', 'hall_c'] }, { x: 1256, y: 1500, zones: ['hall_c', 'hall_e'] }, { x: 1075, y: 1730, zones: ['hall_c', 'terrace'] },
    { x: 1336, y: 1355, zones: ['hall_e', 'security'] }, { x: 1336, y: 1500, zones: ['hall_e', 'billiard'] },
    { x: 1576, y: 1283, zones: ['security', 'kitchen'] }, { x: 1776, y: 1408, zones: ['kitchen', 'billiard'] }, { x: 1920, y: 1202, zones: ['kitchen', 'side_e'] },
    // behind it: the back door, the study's stair down to the garage, its doors, the driveway, the wood
    { x: 844, y: 1116, zones: ['hall_w', 'study'] }, { x: 820, y: 696, zones: ['study', 'garage'] },
    { x: 310, y: 271, zones: ['garage', 'drive'] }, { x: 670, y: 271, zones: ['garage', 'drive'] }, { x: 496, y: 60, zones: ['drive', 'out_n'] },
    { x: 60, y: 271, zones: ['drive', 'wood_w'] }, { x: 1500, y: 271, zones: ['drive', 'wood_e'] },
    { x: 60, y: 1116, zones: ['wood_w', 'side_w1'] }, { x: 2040, y: 1116, zones: ['wood_e', 'side_e'] },
    // round the house
    { x: 76, y: 1392, zones: ['side_w1', 'side_w2'] }, { x: 76, y: 1730, zones: ['side_w2', 'terrace'] }, { x: 2040, y: 1730, zones: ['side_e', 'terrace'] },
    // the terrace's steps and its ends to the garden
    ...[[80, 0], [392, 0], [1044, 2], [1788, 4], [2100, 4]].map(([x, i]) => ({ x, y: 1838, zones: ['terrace', GARDEN.id(i, 0)] })),
    { x: 1044, y: 2422, zones: [GARDEN.id(2, 2), 'road'] },
  ]).filter((o) => !GONE_WAYS.has(o.zones.join('|'))), // (D203: through the doors)

  props: [
    ...fillRails(gateAndPiers(rebuildHedges(fixMansion(MANSION_PROPS))), RAIL_WALLS).filter((p) => !STAIR_GONE(p)), // (D173: the gate's leaves, the piers' lanterns; D200: the layout's fixes, the rails' holes filled; D205: no stair)
    ...doorLeaves(LEAVES, 'em_timber_door_open'), ...ROLLERS, // D203
    // D205: where the grand stair stood — the hall's sitting place (its rug, two leather sofas facing over a table with
    // flowers, the lamps either side), the hall no longer an empty floor
    { type: 'em_rug_study', x: 1005, y: 1490, w: 200, d: 150 }, { type: 'em_leather_sofa', x: 1005, y: 1432, rot: 0 }, { type: 'em_leather_sofa', x: 1005, y: 1548, rot: 2 },
    { type: 'em_conservatory_table', x: 1005, y: 1490, w: 28, d: 28 }, { type: 'em_flower_centerpiece', x: 1005, y: 1490, elev: 16.5 },
    { type: 'em_study_floor_lamp_on', x: 925, y: 1440 }, { type: 'em_study_floor_lamp_on', x: 1085, y: 1540 },
    // D200 (the audit B, MA-02: 15 spruces in the 1294 × 845 wood east of the garage — L05-2 is a dense wood): 26 more,
    // 75 apart at least, off the drive (x 1960–2120) and the walls (3D, one instanced mesh a kind — trainingTree.js)
    ...[[1182, 947], [1906, 357], [1751, 763], [1877, 910], [1327, 917], [1936, 440], [1835, 485], [1891, 1022], [1361, 796], [1535, 476], [1874, 578], [1947, 557], [1551, 855],
      [1614, 699], [1207, 723], [1571, 402], [1227, 650], [1688, 486], [1713, 364], [1766, 875], [1889, 828], [1750, 1054], [1180, 422], [1236, 349], [1850, 677], [1630, 1019]]
      .map(([x, y], k) => ({ type: k % 2 ? 'em_forest_spruce_2' : 'em_forest_spruce_1', x, y })),
  ],

  decals: [{ t: 'scuff', x: 1075, y: 1760, w: 120 }, { t: 'dirt', x: 496, y: 230, w: 160 }, { t: 'scuff', x: 670, y: 300, w: 140 }],
  lights: [{ x: 1075, y: 1690, kind: 'ceiling', sx: 1.3, sz: 1 }, { x: 260, y: 1050, kind: 'lamp', sx: 1.5, sz: 1.2 }, { x: 1800, y: 2116, kind: 'lamp', sx: 1.6, sz: 1.0 }], // (D200, MA-07: the greenhouse lit within)

  enemies: [
    // --- the garden (5): the paths, the terrace
    { type: 'mercenary', x: 1044, y: 1955, angle: PI / 2, patrol: [[1044, 1955, 3, PI / 2], [1045, 1955, 3, PI / 2 + 0.6], [1044, 1956, 3, PI / 2 - 0.6]] }, // (the terrace steps' sentry: the main path watched — the way round by the hedges)
    { type: 'mercenary', x: 388, y: 2350, angle: -PI / 2, patrol: [[388, 2350, 2, 0], [388, 1900, 2, 0]] },
    { type: 'mercenary', x: 2040, y: 1900, angle: PI / 2, patrol: [[2040, 1900, 2, PI], [2040, 2380, 2, PI], [1500, 2382, 2, -PI / 2]] },
    { type: 'mercenary', x: 600, y: 2080, angle: 0, patrol: [[600, 2080, 2, PI / 2], [1500, 2080, 2, PI / 2]] },
    { type: 'mercenary', x: 300, y: 1785, angle: 0, patrol: [[300, 1785, 3, PI / 2], [1850, 1785, 3, PI / 2]] },
    // --- the house (8): six bodyguards, two enforcers
    { type: 'bodyguard', x: 1180, y: 1660, angle: -PI / 2 },
    { type: 'bodyguard', x: 850, y: 1450, angle: 0, patrol: [[850, 1450, 2.5, 0], [850, 1680, 2, -PI / 2]] },
    { type: 'bodyguard', x: 700, y: 1240, angle: PI / 2, patrol: [[700, 1240, 2.5, PI], [400, 1350, 2.5, 0]] },
    { type: 'bodyguard', x: 690, y: 1600, angle: PI, patrol: [[690, 1600, 3, PI], [300, 1500, 3, 0]] },
    { type: 'bodyguard', x: 1500, y: 1330, angle: -PI * 0.75 },
    { type: 'bodyguard', x: 1800, y: 1520, angle: PI, patrol: [[1800, 1520, 3, PI], [1520, 1690, 3, 0]] },
    { type: 'enforcer', x: 1520, y: 1620, angle: -PI / 2 },
    { type: 'enforcer', x: 1720, y: 1250, angle: PI / 2, patrol: [[1720, 1250, 3, PI], [1860, 1350, 3, -PI / 2]] },
    // --- the strong room: three bodyguards; Corvin (to be taken alive — never killed by the hero's rounds / grenades)
    // (D216: under the strong room's ceiling — unseen, and their cones, until the door is blown: `behind`)
    { type: 'bodyguard', x: 1090, y: 1300, angle: PI / 2, tag: 'guard', behind: 'vault' }, { type: 'bodyguard', x: 1200, y: 1300, angle: PI / 2, tag: 'guard', behind: 'vault' },
    { type: 'bodyguard', x: 1140, y: 1180, angle: PI / 2, tag: 'guard', behind: 'vault' },
    { type: 'corvin', x: 1100, y: 1170, angle: PI / 2, tag: 'corvin', protect: true, capture: true, harmless: true, behind: 'vault', act: 'phone' }, // (D222: on his phone behind the vault's door)
  ],

  pickups: [
    ...STAIRS.map(doorSpot), // D203
    { id: 'vault_charge', kind: 'plant', task: 'vault', x: 1166, y: 1382, h: 52, ch: 34, mount: [1166, 1359, 40, Math.PI / 2, 1], dormant: true }, // (D216: on the vault door's leaf)
    // the study's spots (the phone and the ledger among them, by the run's seed): the desk, the wall safe, the globe bar,
    // a bookcase, the drinks table
    ...[[844, 340], [870, 100], [749, 205], [607, 100], [1058, 290]].map(([px, py], i) => { const [x, y] = S2(px, py); return { id: `study${i}`, kind: 'search', task: 'ledger', x, y }; }),
    // the shotgun on the garage's workbench
    { id: 'shotgun_case', kind: 'crate', item: 'shotgun', ...(([x, y]) => ({ x, y: y - 40 }))(S2(915, 453)) }, // (in front of it — the garage side)
    { id: 'ammo_house', kind: 'crate', item: 'ammo', count: 2, x: 1890, y: 1690 },
    { id: 'ammo_garage', kind: 'crate', item: 'ammo', count: 2, x: 150, y: 660 },
    { id: 'grenades_garden', kind: 'crate', item: 'grenades', count: 2, x: 1630, y: 2390 },
  ],

  objectives: [
    { id: 'house', type: 'reach', room: HOUSE_ROOMS, textKey: 'obj.ee.house', target: [1075, 1730], done: 'inHouse' },
    { id: 'vault', type: 'breach', door: 'vault_door', gives: 'vault', textKey: 'obj.ee.breach', done: 'breached', startDialogue: 'man.vault' },
    { id: 'capture', type: 'capture', tag: 'corvin', textKey: 'obj.ee.capture', done: 'captured' },
    { id: 'talk', type: 'interrogate', tag: 'corvin', textKey: 'obj.ee.talk', dialogue: 'man.talk', done: 'talked' },
    { id: 'dark', type: 'blackout', duration: 5, kill: 'corvin', textKey: 'obj.ee.dark', done: 'lightsBack' },
    { id: 'ledger', type: 'search', items: 2, gives: 'ledger', room: 'study', textKey: 'obj.ee.search', target: [844, 1116], done: 'ledger', startDialogue: 'man.token' },
    {
      id: 'garage', type: 'clear', tag: 'garage', textKey: 'obj.ee.garage', done: 'garageClear', startDialogue: 'man.garage',
      spawn: [
        { type: 'shotgunner', x: 300, y: 330, angle: PI / 2, tag: 'garage', hunt: true }, { type: 'shotgunner', x: 700, y: 330, angle: PI / 2, tag: 'garage', hunt: true },
        { type: 'shotgunner', x: 496, y: 150, angle: PI / 2, tag: 'garage', hunt: true, delay: 4 },
        { type: 'mercenary', x: 1200, y: 160, angle: PI, tag: 'garage', hunt: true, delay: 6 }, { type: 'mercenary', x: 60, y: 600, angle: 0, tag: 'garage', hunt: true, delay: 8 },
      ],
    },
    { id: 'exit', textKey: 'obj.ee.exit', target: 'exit', startDialogue: 'man.out' },
  ],
  exit: { rect: [420, 0, 572, 60], x: 496, y: 30 },
};
