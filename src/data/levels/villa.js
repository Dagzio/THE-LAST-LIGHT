// D197 — the Alps, level 9 "Villa White Pass: the reception" (STORY_DESIGN_D133.md §7, IV). Laid out from the user's
// references and the catalogue's own placement of their objects (props, walls, rooms: villa.props.js,
// tools/build-alps-layout.py):
//   L09-1 — the mountain at night: the serpentine road up from the valley (the snow off it deep — prints), the villa's
//   checkpoint (the barrier, the glass booth, the camera on its mast), the guests' parking under the villa's lit front,
//   the ramp down to the garage — the guards' locker room (their black uniforms on the rack) and the staff lift;
//   L09-2 — the villa's floor (its own area: the staff lift between): the auction hall (the stage, the podium, the rows),
//   the lounge round the fireplace, the bar, the pool deck behind its glass, three guest suites, the security chief's
//   office, the private lift behind the velvet rope (the way down to the lab — level 10).
// Section 1 (the mountain): [СТЕЛС] up the road past the patrols, the post's guard taken down — his pass; the uniform
// from the locker room. Section 2 (the reception): [МАСКИРОВКА] in the uniform the guards let him be — unless he does
// what a guard would not (runs, plants, steals, goes where a guard has no business: the office, the suites, the private
// lift); the officers check every face up close — kept away from; [ЖУЧКИ] three bugs: the bar, the organiser's podium,
// the buyer's case; [КАРМАННАЯ КРАЖА] the private lift's key from the security chief's pocket; [СЦЕНА] from the gallery
// the auction: Lyra hears the seller — Vance. Down by the private lift.
import { PROP_TYPES } from '../props.js';
import { treesOnRocks } from './placement.js';
import { VILLA_PROPS, VILLA_WALLS, VILLA_ROOMS, VILLA_OPENINGS, VILLA_ROAD, VILLA_ROAD_HALF, VILLA_ROCKS, VILLA_POOL, VILLA_GARAGE, VILLA_BOOTH, VILLA_RESTRICTED } from './villa.props.js';

const PI = Math.PI;
const W = ([x0, y0, x1, y1, style, gaps]) => ({ x0, y0, x1, y1, style, gaps });

/** A grid of rooms over an open area round its obstacles (rule 14: rooms and openings, no navmesh — as the station's garden). */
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

// ------------------------------------------------------------------ the mountain (area 'mount') ----------------------
/**
 * D200 (the audit C — VI-02 / VI-03 / VI-05 / VI-06 / VI-08 / VI-09 / VI-14 / VI-15 / VI-16 / VI-17 / VI-19 / VI-22): the
 * generated layout's fixes (tools/build-alps-layout.py maps the perspective pictures to the floor — tall things landed
 * where their tops were drawn): the rocks off the road (and solid, below), the cars in north–south bays, the security
 * frames in the locker strip's doorways, the façade's windows on its front, the CCTV camera on its mast, the booth's
 * things inside it, the glazed entry in its doorway (closed — the villa is not walked into from the snow), the strays.
 */
const ROCK_FIX = { '405,1880,736,2128': [405, 1880, 736, 2053], '256,2360,486,2520': [256, 2360, 466, 2445], '0,1400,378,1664': [0, 1400, 378, 1634], '634,2552,810,2744': [664, 2552, 810, 2744] };
const ROCKS = VILLA_ROCKS.map((r) => ROCK_FIX[r.join(',')] || r), ROCK_H = 44;
/** [type ('*': any), x, y, patch | null (gone)] — matched within 1.5 units. */
const PROP_FIX = [
  ['av_silver_parking_fastback_lights_off', 1398.6, 1681.6, { rot: 3 }], ['av_black_parking_suv_lights_off', 1547.1, 1672, { rot: 3 }],
  ['av_blue_sports_coupe_lights_off', 1705.1, 1688, { rot: 3 }], ['av_burgundy_sports_coupe_lights_off', 1854.9, 1688, { rot: 3 }],
  ['av_white_parking_suv_lights_off', 2027.7, 1670.4, { rot: 3 }], ['av_silver_garage_sedan_lights_off', 1042.2, 2612.8, { rot: 3 }],
  ['av_black_garage_crossover_lights_off', 1728, 2606.4, { rot: 1 }],
  ['av_garage_portal', 1162.4, 2251.2, { x: 1148, y: 2156, rot: 1 }], ['av_garage_portal', 1520.1, 2251.2, { x: 1526, y: 2156, rot: 1 }],
  // (VI-06: the two lockers mid-room and the bench under the south wall's cap gone — the rows on the walls hold them; the boots under the uniforms)
  ['av_steel_locker_closed', 1235.2, 2188.8, null], ['av_steel_locker_open', 1283.9, 2190.4, null], ['av_changing_bench', 1350, 2240, null],
  ...[1420.2, 1436.4, 1454].map((x) => ['av_black_boot_pair', x, 2228.8, { y: 2202 }]),
  ...[1413.5, 1474.2, 1547.1, 1624.1, 1703.7, 1784.7, 1850.9, 1931.9, 2000.7].map((x) => ['av_facade_window_intact', x, 1485.4, { y: 1506.6, rot: 0 }]),
  ['av_facade_uplight_on', 1182.6, 1454.4, { y: 1512 }], ['av_facade_uplight_on', 2052, 1473.6, { y: 1512 }],
  ['av_snowy_flower_planter', 1005.8, 1499.2, { y: 1530 }], ['av_square_evergreen_planter', 1352.7, 1494.4, { y: 1530 }], ['av_square_evergreen_planter', 2102, 1500.8, { y: 1530 }],
  ['av_cctv_mast', 781.7, 1836.8, { x: 784, y: 1632 }], ['av_cctv_camera', 777.6, 1625.6, { x: 776, y: 1624, elev: 86 }], ['av_tall_snowy_fir', 800.6, 1614.4, { x: 850, y: 1590 }],
  ['av_compact_table_lamp_on', 1090.8, 1739.2, { y: 1774 }], ['av_desktop_monitor_on', 1128.6, 1731.2, { y: 1766 }], ['av_desktop_monitor_on', 1158.3, 1729.6, { y: 1765 }],
  ['av_compact_potted_plant', 1188, 1742.4, null],
  ['av_main_glazed_entry_closed', 877.6, 1270.2, { x: 888, y: 1147, w: 160 }],
  ['av_small_snowy_fir', 348.3, 2729.6, { x: 230, y: 2760 }],
  ['av_straight_road_guardrail', 525.2, 2323.4, null], ['av_straight_road_guardrail', 476.9, 2299.1, null],
  ...[302.8, 406.4, 519.8, 619.2, 734].map((y) => ['av_villa_wall_sconce_on', 170.4, y, { x: 191.6, rot: 3 }]),
  ['av_villa_wall_sconce_on', 1774.4, 605.2, { y: 640 }],
  ['av_suite_toilet', 1661.9, 756.4, null], ['av_suite_console', 1513.6, 858.6, { x: 1504 }],
  ...[[743.1, 885.2], [756.9, 882.4], [778.8, 882.4], [896, 882.4], [906.4, 885.2]].map(([x, y]) => ['*', x, y, { elev: 33.6 }]), // (the back-bar's bottles: on its shelf, not the floor)
  ['av_branch_vase', 651.1, 907.6, { x: 700, y: 962, elev: 33.6 }], ['av_branch_vase', 1014.5, 907.6, { x: 972, y: 962, elev: 33.6 }],
  // (VI-07: the workbench's things lay on the floor north of it — on its top now; the cans by its end)
  ['av_bench_vise', 1823.9, 2385.6, { x: 1815, y: 2418, elev: 30 }], ['av_hand_tools', 1772.6, 2382.4, { y: 2420, elev: 30 }], ['av_hand_tools', 1838.7, 2384, { x: 1795, y: 2422, elev: 30 }],
  // (D200, tools/check-props.mjs: the showers / a toilet sunk into the suites' glass, a palm into a wall; wall things in
  // doorways — along their walls; a window on a glass wall gone, one in a doorway moved)
  ['av_glass_shower_closed', 1164, 752, { y: 742 }], ['av_glass_shower_closed', 1369, 752, { y: 742 }], ['av_glass_shower_closed', 1642.4, 760.6, { y: 742 }],
  ['av_suite_toilet', 1629.7, 755, { x: 1594, y: 746 }], ['av_guest_tea_table', 1204, 965, { y: 940 }], ['av_indoor_floor_palm', 1524, 919, { x: 1546 }],
  ['av_villa_wall_sconce_on', 2035.6, 2462.4, { y: 2420 }], ['av_villa_wall_sconce_on', 553.6, 241.2, { y: 300 }], ['av_villa_wall_sconce_on', 1220.6, 405, { y: 350 }],
  ['av_panoramic_window_intact', 532.4, 193.6, null], ['av_panoramic_window_intact', 1774.4, 197.8, { y: 330 }],
  ['av_road_bollard_on', 72.7, 2880.2, null],
  ['av_workshop_canister', 1756.4, 2366.4, { x: 1738, y: 2424 }], ['av_workshop_canister', 1768.5, 2369.6, { x: 1742, y: 2433 }], ['av_workshop_canister', 1796.9, 2377.6, { x: 1735, y: 2441 }],
];
function fixProps(props) {
  const out = [];
  for (const p of props) {
    const f = PROP_FIX.find(([t, x, y]) => (t === '*' || t === p.type) && Math.abs(p.x - x) < 1.5 && Math.abs(p.y - y) < 1.5);
    if (!f) { out.push(p.type === 'av_garage_trench_grille' && p.y === 2744 ? { ...p, y: 2722 } : p); continue; } // (VI-07: the grilles out from under the south wall's cap)
    if (f[3] === null) continue;
    out.push({ ...p, ...f[3] });
  }
  return out;
}
/**
 * D200 (the audit VI-12 / VI-13): the auction hall's 90 chairs stood in two parallelograms (each row shifted west — the
 * picture's perspective): on a regular grid now, two blocks of five, nine rows 32.5 apart; the gallery's twelve glass
 * balustrade panels stood in two slanted lines in the open hall (its east wall is glass already) — gone.
 */
function regularHall(props) {
  const chairs = props.filter((p) => p.type === 'av_presentation_chair' && p.x > 185 && p.x < 520 && p.y > 500 && p.y < 800);
  const rows = [...new Set(chairs.map((p) => p.y))].sort((a, b) => a - b);
  const place = new Map();
  rows.forEach((y, j) => chairs.filter((p) => p.y === y).sort((a, b) => a.x - b.x).forEach((p, i) => place.set(p, { x: (i < 5 ? 232 : 405 - 5 * 23) + i * 23, y: 515 + j * 32.5 })));
  return props.filter((p) => !(p.type === 'av_glass_balustrade_intact' && p.x < 700 && p.y < 900)).map((p) => (place.has(p) ? { ...p, ...place.get(p) } : p));
}
/**
 * D200 (user: "on the villa's road there are things like benches or walls on the verges, firs in the middle of the
 * asphalt"; the audit VI-03 / VI-04): the road's 20 picked points drawn as a polygon with a kink at each — a smooth line
 * now (Catmull-Rom through them, a point every ~24); its 13 guard-rail pictures stood at odd angles along it, some on the
 * asphalt (and collided as boxes that ignored their turn — invisible walls): gone, a continuous steel rail drawn along the
 * bends' outer side instead (render3d/ChaseRoad.js `rails` with a side; render only — the hero still steps off the road
 * into the snow); the trees and shrubs on the asphalt or its edge moved off it.
 */
function smoothRoad(P, step = 24) {
  const out = [];
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
    const n = Math.max(1, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
      out.push([Math.round(f(p0[0], p1[0], p2[0], p3[0]) * 10) / 10, Math.round(f(p0[1], p1[1], p2[1], p3[1]) * 10) / 10]);
    }
  }
  out.push(P[P.length - 1]);
  return out;
}
const ROAD = smoothRoad(VILLA_ROAD).filter(([x], i, a) => x <= 905 || i === 0), HALF_ROAD = VILLA_ROAD_HALF; // (D200, tools/check-props.mjs: it ran on over the plaza's paving under the booth — it ends at the barrier)
const segDist = (px, py, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / l)); return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy); };
/** The road's nearest point to (x, y): [distance, index of the segment]. */
function roadNear(x, y) { let d = Infinity, k = 0; for (let i = 0; i < ROAD.length - 1; i++) { const e = segDist(x, y, ROAD[i], ROAD[i + 1]); if (e < d) { d = e; k = i; } } return [d, k]; }
/** The bends' outer sides: [s0, s1, side (+1 the road's left, −1 its right)] where it turns sharper than ~1 rad in 480. */
function bendRails(P, minTurn = 0.05) {
  const n = P.length, cum = [0];
  for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const turn = P.map((_, i) => { if (!i || i === n - 1) return 0; const [a, b, c] = [P[i - 1], P[i], P[i + 1]]; const d = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]); return Math.atan2(Math.sin(d), Math.cos(d)); });
  const sm = turn.map((_, i) => { let t = 0, k = 0; for (let j = i - 2; j <= i + 2; j++) if (j >= 0 && j < n) { t += turn[j]; k++; } return t / k; });
  // (the rail's side point not on another leg of the road — a hairpin's legs lie close)
  const clear = (i, side) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], h = Math.atan2(b[1] - a[1], b[0] - a[0]); const x = P[i][0] + Math.sin(h) * side * HALF_ROAD, y = P[i][1] - Math.cos(h) * side * HALF_ROAD; for (let j = 0; j < n - 1; j++) if (Math.abs(j - i) > 8 && segDist(x, y, P[j], P[j + 1]) < HALF_ROAD + 20) return false; return true; };
  const side = sm.map((t, i) => { const sd = Math.abs(t) < minTurn ? 0 : t > 0 ? 1 : -1; return sd && clear(i, sd) ? sd : 0; });
  const runs = [];
  for (let i = 0; i < n; i++) {
    if (!side[i]) continue;
    const last = runs[runs.length - 1];
    if (last && last.side === side[i] && i - last.i1 <= 3) last.i1 = i; else runs.push({ side: side[i], i0: i, i1: i });
  }
  return runs.filter((r) => cum[r.i1] - cum[r.i0] >= 48).map((r) => [Math.max(0, cum[r.i0] - 48), Math.min(cum[n - 1], cum[r.i1] + 48), r.side]);
}
const ROAD_RAILS = bendRails(ROAD);
/** Trees, shrubs and bollards on the asphalt or its very edge — out along the road's normal (gone if a rock is there). */
function offTheRoad(props, rocks) {
  const out = [];
  for (const p of props) {
    if (p.type === 'av_straight_road_guardrail') continue; // (the rail is drawn along the road now)
    if (p.type === 'av_road_bollard_on' && p.y > 2906) continue; // (VI-22: one outside the map)
    const tree = /fir|shrub|pine|spruce/.test(p.type), bollard = p.type === 'av_road_bollard_on';
    if (!tree && !bollard) { out.push(p); continue; }
    const t = PROP_TYPES[p.type], r = Math.max(t.w, t.d) / 2, need = HALF_ROAD + r + (tree ? 22 : 14);
    const [d, k] = roadNear(p.x, p.y);
    if (d >= need) { out.push(p); continue; }
    const a = ROAD[k], b = ROAD[k + 1], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    const sd = Math.sign((p.x - a[0]) * (-dy / l) + (p.y - a[1]) * (dx / l)) || 1; // (which side of the road it is on)
    const tt = Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.y - a[1]) * dy) / (l * l))), cx = a[0] + dx * tt, cy = a[1] + dy * tt;
    const q = { ...p, x: Math.round((cx + (-dy / l) * sd * need) * 10) / 10, y: Math.round((cy + (dx / l) * sd * need) * 10) / 10 };
    if (rocks.some(([x0, y0, x1, y1]) => q.x > x0 - r && q.x < x1 + r && q.y > y0 - r && q.y < y1 + r) || roadNear(q.x, q.y)[0] < need - 2) continue;
    out.push(q);
  }
  return out;
}
/**
 * D200 (tools/check-props.mjs): the firs and shrubs round the villa's floor stood in the frame's rock (160 high) and into
 * the villa's outer walls and glass; on the slopes some stood inside the rocks — each on its rock's top now (`elev`),
 * the ones by the villa's walls 36 off them; a small fir standing in a tall one's crown gone.
 */
/** The rocks' rects and heights (the slopes' 70, the frame round the villa 160 / 140 / 40). */
const ROCK_TOPS = [...ROCKS.map((r) => [r, ROCK_H]), [[-600, 1400, 0, 2906], 140], [[2257, 1400, 2800, 2906], 140], [[-600, 2906, 2800, 3400], 40], [[-600, -600, 2800, 101], 160], [[-600, 101, 106, 1400], 160], [[1923, 101, 2800, 1400], 160]];
/**
 * D200 (user: the villa's verges — "things like walls"): the slopes' rocks dressed as outcrops — firs on their tops,
 * snowy boulders at their feet (off the road, off each other), so their straight sides read as rock, not walls.
 */
/**
 * D204 (user: "take the rocks, the firs and the rest off the roofs of the annexes and buildings"): the slopes' outcrops
 * are flat-topped boxes — read as buildings, the firs and shrubs up on them as trees on roofs: nothing stands on their
 * tops any more (the map's mountain masses round it keep their forest), nor the boulders round them (seen from above
 * they lay on their tops)
 */
/**
 * D205 (user: "remodel the stage — real things in real places; the bug's spot on the podium itself, not in an empty
 * place"): the auction's stage — the auctioneer's rostrum at its left (the bug goes into it), the lot on its pedestal
 * in the middle under the screen on the back wall, the clerk's table at its right with his ledger, flowers at the back
 * corners (the old lectern at the stage's edge and its papers gone)
 */
const AUCTION_SET = [
  { type: 'auction_screen', x: 357, y: 188.5, w: 180 }, { type: 'lot_pedestal', x: 357, y: 280 },
  { type: 'auction_rostrum', x: 266, y: 318 }, { type: 'auction_table', x: 448, y: 318 },
  { type: 'av_branch_vase', x: 228, y: 212 }, { type: 'av_branch_vase', x: 487, y: 212 },
  { type: 'av_compact_table_lamp_on', x: 436, y: 316, elev: 24 },
];
const STAGE_GONE = (p) => (p.type === 'av_wood_lectern' && Math.abs(p.x - 376) < 4 && Math.abs(p.y - 378) < 4) || (p.type === 'av_menu_papers' && Math.abs(p.x - 376) < 4 && Math.abs(p.y - 339) < 4);
function offTheTops(props) {
  const inR = (x, y, [x0, y0, x1, y1], m = 0) => x > x0 - m && x < x1 + m && y > y0 - m && y < y1 + m;
  // (D205: suite 3's loveseat and armchairs sealed its door to the hall — against its east wall now, facing in)
  const SUITE3 = { 'av_suite_loveseat@1655,980': { x: 1762, y: 930, rot: 1 }, 'av_suite_armchair@1629,957': { x: 1712, y: 905, rot: 3 }, 'av_suite_armchair@1678,966': { x: 1712, y: 955, rot: 3 } };
  props = props.map((p) => { const m = SUITE3[`${p.type}@${Math.round(p.x)},${Math.round(p.y)}`]; return m ? { ...p, ...m } : p; });
  return props.map((p) => (/^av_cctv_(mast|camera)$/.test(p.type) ? { ...p, drawn: false } : p)).filter((p) => { // (D204: the camera's mast and head — drawn by render3d/LevelFx.js, the head turning)
    if (STAGE_GONE(p)) return false; // (D205)
    if (p.elev > 0 && ROCKS.some((r) => inR(p.x, p.y, r))) return false;
    if (p.elev > 0 && inR(p.x, p.y, [106, 101, 1923, 1147], 90)) return false; // (the mountain's firs at the villa's walls stood over its roof)
    if (p.type === 'alps_boulder') return false; // (the boulders round the outcrops — seen from above they lay on their tops)
    // (D205, user: "a heap of firs by the locker room's door — and a fir cannot grow on asphalt"): none on the ramp's
    // asphalt nor the plaza's paving
    if (/fir|shrub/.test(p.type) && [[2025, 2000, 2257, 2906], [878, 1496, 2257, 2000]].some((r) => inR(p.x, p.y, r))) return false;
    return true;
  });
}
function rockDress() {
  const out = [];
  let seed = 97;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const inRock = (x, y, m = 0) => ROCKS.some(([x0, y0, x1, y1]) => x > x0 - m && x < x1 + m && y > y0 - m && y < y1 + m);
  for (const [x0, y0, x1, y1] of ROCKS) {
    const w = x1 - x0, d = y1 - y0, n = Math.max(1, Math.round((w * d) / 26000));
    for (let k = 0; k < n * 4 && out.filter((p) => p.elev && p.x > x0 && p.x < x1 && p.y > y0 && p.y < y1).length < n; k++) {
      const x = x0 + 34 + rnd() * Math.max(1, w - 68), y = y0 + 34 + rnd() * Math.max(1, d - 68);
      if (out.some((p) => p.elev && Math.hypot(p.x - x, p.y - y) < 70)) continue;
      out.push({ type: rnd() < 0.55 ? 'av_tall_snowy_fir' : 'av_small_snowy_fir', x: Math.round(x), y: Math.round(y), elev: ROCK_H });
    }
    // the boulders along the sides, a step out from the rock
    const sides = [[[x0, y0 - 16], [x1, y0 - 16]], [[x0, y1 + 16], [x1, y1 + 16]], [[x0 - 16, y0], [x0 - 16, y1]], [[x1 + 16, y0], [x1 + 16, y1]]];
    for (const [[ax, ay], [bx, by]] of sides) {
      const L = Math.hypot(bx - ax, by - ay);
      for (let t = 40 + rnd() * 40; t < L - 30; t += 90 + rnd() * 70) {
        const x = Math.round(ax + ((bx - ax) * t) / L), y = Math.round(ay + ((by - ay) * t) / L);
        if (x < 10 || y < 1410 || x > 870 || inRock(x, y, 6) || roadNear(x, y)[0] < HALF_ROAD + 40 || out.some((p) => !p.elev && Math.hypot(p.x - x, p.y - y) < 60)) continue;
        out.push({ type: 'alps_boulder', x, y, yaw: Math.round(rnd() * 628) / 100, scale: 0.8 + rnd() * 0.5 });
      }
    }
  }
  return out;
}
const PROPS = treesOnRocks(offTheRoad(regularHall(fixProps(VILLA_PROPS)), ROCKS), ROCK_TOPS, VILLA_WALLS.filter((w) => w[1] <= 1147 && w[3] <= 1147), /fir|shrub/);
const footOf = (types, pad = 40) => PROPS.filter((p) => types.includes(p.type)).map((p) => [p.x - pad, p.y - pad, p.x + pad, p.y + pad]);
const CARS = ['av_silver_parking_fastback_lights_off', 'av_black_parking_suv_lights_off', 'av_blue_sports_coupe_lights_off', 'av_burgundy_sports_coupe_lights_off',
  'av_white_parking_suv_lights_off', 'av_silver_garage_sedan_lights_off', 'av_black_garage_crossover_lights_off'];
const MT = { area: 'mount' };
// the slopes and the road (one grid: the snow, the road drawn over it — level.road), the plaza and the parking, the ramp
// down the east side, the snow below the garage
const SLOPES = gridZones('ms', [0, 1400, 878, 2906], 4, 6, ROCKS, 'av_snow', 'dark', MT);
const PLAZA = gridZones('mp', [878, 1496, 2257, 2000], 5, 2, [...footOf(CARS, 50), [VILLA_BOOTH[0] - 60, VILLA_BOOTH[1] - 60, VILLA_BOOTH[0] + 60, VILLA_BOOTH[1] + 60]], 'av_flags', 'dark', MT);
const RAMP = gridZones('mr', [2025, 2000, 2257, 2906], 1, 3, [], 'av_asphalt', 'dark', MT);
const BELOW = gridZones('mb', [878, 2744, 2025, 2906], 3, 1, [], 'av_snow', 'dark', MT);
const GARAGE = gridZones('mg', VILLA_GARAGE, 3, 2, [...footOf(CARS, 60), ...footOf(['av_garage_workbench_on', 'av_olive_equipment_crate_closed'], 40)], 'av_garage', 'cool', MT);
const OUTDOOR = [SLOPES, PLAZA, RAMP, BELOW];
const LOCKER_ROOMS = ['m_lw', 'm_lk', 'm_le', 'm_lift'];
/**
 * D200 (user: "the cars and the locker area — very empty"; the audit VI-07: 1147 × 472 units holding two cars and a
 * bench): the garage as the reference — two concrete pillars with hazard stripes, the cars' bays painted round them, the
 * wall lights along both long walls (off the doorways), the stores in the south-west corner (crates, a pallet of cases).
 */
const GARAGE_PILLARS = [[1160, 2450, 1190, 2480], [1640, 2450, 1670, 2480]];
const GARAGE_DRESS = [
  ...GARAGE_PILLARS.flatMap(([x0, y0, x1, y1]) => [{ type: 'av_pillar_hazard_stripe', x: (x0 + x1) / 2, y: y1 + 0.8, rot: 0 }, { type: 'av_pillar_hazard_stripe', x: (x0 + x1) / 2, y: y0 - 0.8, rot: 2 }]),
  ...[960, 1180, 1380, 1560, 1880].map((x) => ({ type: 'av_garage_wall_light_on', x, y: 2284, rot: 0 })),
  ...[1000, 1300, 1600, 1900].map((x) => ({ type: 'av_garage_wall_light_on', x, y: 2732, rot: 2 })),
  { type: 'av_olive_equipment_crate_closed', x: 918, y: 2700 }, { type: 'av_olive_equipment_crate_closed', x: 952, y: 2706, yaw: 0.12 },
  { type: 'av_olive_equipment_crate_closed', x: 920, y: 2668, yaw: -0.08 }, { type: 'av_low_pallet', x: 996, y: 2704 },
  { type: 'av_grey_transport_case_closed', x: 990, y: 2700, elev: 5 }, { type: 'av_grey_transport_case_open', x: 1004, y: 2712, elev: 5 },
];
/**
 * D199 (user: "the locker room is very empty, and there are no lockers at all"): the guards' locker rooms as the
 * reference has them — rows of steel lockers along the walls (now and then one open), changing benches before them, the
 * mirrors; the east room the kit store (drawer cabinets, kit crates). The line between the rooms' doorways kept clear.
 */
const LOCKER_DRESS = [
  // the middle room (m_lk): its north wall's row, two benches
  ...Array.from({ length: 13 }, (_, i) => ({ type: i % 4 === 2 ? 'av_steel_locker_open' : 'av_steel_locker_closed', x: 1170 + i * 26, y: 2018.5, rot: 0 })), // (D200: off the wall's face)
  { type: 'av_changing_bench', x: 1250, y: 2105, rot: 0 }, { type: 'av_changing_bench', x: 1440, y: 2105, rot: 0 },
  // the west room (m_lw): its west wall's row, two benches along it, the mirrors on its north wall
  ...Array.from({ length: 9 }, (_, i) => ({ type: i % 3 === 1 ? 'av_steel_locker_open' : 'av_steel_locker_closed', x: 896.5, y: 2030 + i * 26, rot: 3 })),
  { type: 'av_changing_bench', x: 960, y: 2080, rot: 1 }, { type: 'av_changing_bench', x: 960, y: 2215, rot: 1 },
  { type: 'av_wide_vanity_mirror', x: 1010, y: 2002, rot: 0 }, { type: 'av_single_vanity_mirror', x: 1090, y: 2002, rot: 0 },
  // the east room (m_le): the kit store
  ...[1560, 1586, 1612, 1638].map((x) => ({ type: 'av_rolling_drawer_cabinet', x, y: 2019, rot: 0 })),
  { type: 'av_olive_equipment_crate_closed', x: 1720, y: 2026 }, { type: 'av_olive_equipment_crate_closed', x: 1760, y: 2030, yaw: 0.2 },
  { type: 'av_olive_equipment_crate_closed', x: 1600, y: 2245 }, { type: 'av_workshop_canister', x: 1640, y: 2250 },
];

// ------------------------------------------------------------------ the villa (area 'villa') ---------------------------
const VILLA_FLOORS = {
  v_auc: 'av_limestone', v_lobby: 'av_marble', v_hall_n: 'av_marble', v_pool: 'av_ivory', v_hall_e: 'av_marble', v_sec: 'av_oak',
  v_hall_ne: 'av_marble', v_hall_sw: 'av_marble', v_suite1: 'av_porcelain', v_suite2: 'av_porcelain', v_suite3: 'av_porcelain',
  v_hall_s: 'av_marble', v_east_n: 'av_black', v_plift: 'av_black', v_east_s: 'av_black',
};
const VILLA_LIGHT = { v_sec: 'warm', v_suite1: 'warm', v_suite2: 'warm', v_suite3: 'warm', v_plift: 'dim', v_east_n: 'dim', v_east_s: 'dim', v_pool: 'dim' };
export const VILLA_ROOM_IDS = Object.keys(VILLA_FLOORS);

// the lifts (level.stairs: E at the door — through it, the screen dark): the staff lift's in the garage's alcove ↔ the
// villa's lobby; the private lift (the exit: level 10 below)
// D203 (user: "a building its own zone — its door shut: E at it, the street gone"): the garage and the staff's rooms
// over it are their own area ('service'), the road and the slopes round them another — joined by a door in the garage's
// east wall (its vehicle entrance shut: a roller door); the villa itself is its own (its lifts)
const SDOOR = (x, y, rot) => ({ x, y, elev: 0, view: 'av_booth_door_closed', rot, frame: 0x3a3e44 });
const STAIRS = [
  { id: 's_ramp', walk: true, area: 'service', door: SDOOR(2014.25, 2400, 1), out: [1972, 2400, PI], to: 'r_ramp', leads: ['mount'], label: 'hud.goOut' },
  { id: 'r_ramp', walk: true, area: 'mount', door: SDOOR(2035.75, 2400, 3), out: [2078, 2400, 0], to: 's_ramp', leads: ['service', 'villa'], label: 'hud.goIn' },
  { id: 'm_lift', area: 'service', needs: 'uniform', lift: true, door: { x: 1930, y: 2010.75, elev: 0, view: 'av_blue_lift_open_blue_on' }, out: [1930, 2120, PI / 2], to: 'v_lift', leads: ['villa'] },
  { id: 'v_lift', area: 'villa', lift: true, door: { x: 116.75, y: 944, elev: 0, view: 'av_blue_lift_open_blue_on', rot: 3 }, out: [200, 944, 0], to: 'm_lift', leads: ['service', 'mount'] },
];
const doorSpot = (s) => ({ id: `door_${s.id}`, kind: 'door', stairs: s.id, lift: !!s.lift, x: s.door.x, y: s.door.y, elev: s.door.elev, view: s.door.view, rot: s.door.rot || 0, frame: s.door.frame, label: s.label || 'hud.lift' });

// the masses: the rocks (snow on their tops), the villa's building over the parking, the terrace in front of the villa's
// floor (its planters: props), the pool's water, the bar's plinth; the dark valley round the mountain
const ROCK = (rect, h = 70, solid = false) => ({ rect, h, wall: 'av_rockface', roof: 'flat', top: 'av_snow', lip: false, solid }); // (D200: the slopes' rocks solid — core/LevelWorld.js)
const SLAB = (rect, h, top, wall = 'av_concrete') => ({ rect, h, wall, roof: 'flat', top, lip: false });

// the cameras (systems/Searchlights.js kind 'camera'): [x, y, mount height, facing, sweep ± (rad), period s]
const CAM = (x, y, face, sweep, period, during, h = 100, range = 300, fov = 52) => ({ kind: 'camera', x, y, h, face, sweep, period, range, fov, spot: 1.1, during });
const ZONE1 = ['pass', 'uniform', 'lift'];

/**
 * The reception's guests: [type, x, y, face, their round?] — in twos (civilians: they hide when it starts; 9 — the
 * crowd's triangles). D205 (user: "the guests must not stand still — waiting and walking as people do"): five of them
 * stroll their rounds — the lounge, from the cocktail tables to the bar, along the bar, round the pool deck, up the
 * auction's aisle — lingering at each stop (`[x, y, wait s, face]`), the others talk in their twos.
 */
/** D222: what the guests standing in their twos do, in turn (render3d/humans.js CIVIL_ACTS). */
const GUEST_ACTS = ['talk', 'drink', 'greet', 'talk2', 'drink', 'talk3', 'drink', 'talk', 'no'];
/**
 * D222: the auction's bidders in its rows (drawn only: the civil set's seated takes — talking, clapping, waiting), on
 * the chairs of regularHall (two blocks of five, nine rows 32.5 apart; they face the stage, north).
 */
const BIDDERS = [
  ['corvin', 255, 547.5, 'sitTalk'], ['moro', 278, 547.5, 'sit'], ['stationAgent', 428, 580, 'sitClap'],
  ['corvin', 451, 612.5, 'sit'], ['stationAgent', 301, 645, 'sitTalk'], ['moro', 474, 515, 'sitClap'],
].map(([model, x, y, act]) => ({ model, x, y: y - 4, angle: -Math.PI / 2, act }));
const GUESTS = [
  // the lounge round the fireplace and the rug
  ['guestA', 760, 330, 0.4, [[760, 330, 7, 0.4], [880, 420, 5, PI / 2], [700, 450, 6, -PI / 2]]], ['guestB', 800, 300, PI + 0.4],
  // the cocktail tables
  ['guestB', 780, 700, -PI / 2, [[780, 700, 8, -PI / 2], [910, 690, 6, PI], [720, 820, 5, 0]]], ['guestC', 930, 800, -PI / 2 + 0.3],
  // the bar
  ['guestA', 690, 930, -PI / 2], ['guestC', 760, 1005, -PI / 2, [[760, 1005, 9, -PI / 2], [880, 1005, 6, -PI / 2]]],
  // the pool deck
  ['guestC', 1311, 328, 0.2, [[1311, 328, 7, 0.2], [1340, 230, 5, 0], [1280, 400, 6, -PI / 2]]],
  // the auction hall's rows (waiting)
  ['guestB', 364, 560, -PI / 2], ['guestA', 364, 619, -PI / 2, [[364, 619, 9, -PI / 2], [364, 770, 6, -PI / 2]]], // (D200: in the aisle between the rows — set on a grid)
];

export const VILLA = {
  id: 'villa',
  nameKey: 'level.villa.name',
  descKey: 'level.villa.desc',
  location: 'alps',
  requires: 'chase',
  preview: 'assets/ui/previews/villa.webp',
  width: 2260,
  height: 2906,
  wallHeight: 96,
  wallThickness: 20,
  doorHeight: 74, doorCasing: { max: 110 }, // (user: "every doorway — its frame, realistic": the doorways' oak casings, the wall over each (D216))
  outdoor: true,
  noCivilianKills: true, // (a guest killed — the failure)
  disguiseModel: 'alpsKane', disguiseTint: 0xffffff, // (the hero in the guards' uniform: D199 — the guard's model changed for Kane; render3d)
  playerSpawn: { x: 186, y: 2880, angle: -PI / 2 }, // on the road, below the first bend
  menuModes: ['mission'],
  modes: { mission: {} },
  loadout: { weapons: ['pistol_sd'], grenades: { frag: 0 } },
  enemyTypes: ['villaGuard', 'villaOfficer', 'villaChief', 'guestA', 'guestB', 'guestC'],
  sounds: ['snowSteps'], // D199: steps in the snow (the road, the slopes)
  outside: 'av_snow', // D199: the camera on the hero sees past the map's edges — the ground goes on (no black void)
  ambience: { snow: true },
  indoor: { areas: ['villa'], zones: [...LOCKER_ROOMS, ...GARAGE.zones.map((z) => z.id)] },
  // the mountain at night (cold, the warm lamps along the road and the villa's front); the villa's floor warm
  // D199 (user: the light by the time of the story — night darker, dusk / sunset a little darker and warm, rain darker; indoors the lamps keep theirs, the rest darker): a snowy night
  lighting: { hemi: 0.72, key: 0.42, exposure: 1.1, /* D203 (user: the night levels a little lighter) */ sky: 0x8c9cb8, ground: 0x4e525c, sun: 0xb8c6e2, background: 0x03050a, sunDir: [-260, 520, 180] },
  // D224 (the lighting audit L4): indoors a near-vertical key from the ceiling (short soft shadows), the fill −10 %
  areaLighting: {
    villa: { hemi: 0.61, key: 0.28, exposure: 1.05, sky: 0xffe0c0, ground: 0xa88a6c, sun: 0xffdcb4, background: 0x05070c, sunDir: [-60, 900, 80] },
    // (L3: the garage and the lockers were lit by the moon outside — their strip lights' cold light from the ceiling)
    service: { hemi: 0.65, key: 0.3, exposure: 1.1, sky: 0x9ca8c0, ground: 0x4e525c, sun: 0xdde4f0, background: 0x03050a, sunDir: [-60, 900, 80] },
  },
  road: { path: ROAD, half: VILLA_ROAD_HALF, walk: 0, along: 720, tex: { road: 'alps/road_mountain.webp' }, rails: ROAD_RAILS }, // (D200: smooth, railed on its bends)
  // the deep snow: the slopes and the strip below the garage (the road, the plaza, the ramp, the garage trodden)
  snow: {
    deep: [[0, 1400, 878, 2906], [878, 2744, 2025, 2906]],
    paths: [...ROAD.map(([x, y]) => [x - VILLA_ROAD_HALF, y - VILLA_ROAD_HALF, x + VILLA_ROAD_HALF, y + VILLA_ROAD_HALF]),
      // (between the road's points: their squares overlap along it — every 40 units)
      ...ROAD.slice(1).flatMap(([x1, y1], i) => { const [x0, y0] = ROAD[i], n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 40); return Array.from({ length: n }, (_, k) => { const x = x0 + ((x1 - x0) * k) / n, y = y0 + ((y1 - y0) * k) / n, h = VILLA_ROAD_HALF; return [x - h, y - h, x + h, y + h]; }); })],
  },
  stairs: STAIRS,
  scenes: { // D203
    inside: ['villa', 'service'],
    shells: [{ rect: [878, 2000, 2025, 2744], rise: 46, ridge: 'x', tiles: 'snow_roof', gable: 'av_concrete' }, { rect: [106, 101, 1923, 1147], rise: 130, ridge: 'x', tiles: 'snow_roof', gable: 'av_facade' }],
  },
  restricted: VILLA_RESTRICTED,
  blocks: [
    ...ROCKS.map((r) => ROCK(r, ROCK_H, true)), // (D200: 44 high — at 70 their flat white tops and sheer sides read as walls)
    ...GARAGE_PILLARS.map((rect) => ({ rect, h: 96, wall: 'av_concrete', roof: 'flat', top: 'av_garage', lip: false, solid: true })), // (D200: the garage's pillars)
    // the villa over the parking (its front: the windows — props), the dark valley beyond the map's edges
    { rect: [810, 1400, 2257, 1496], h: 150, wall: 'av_facade', roof: 'flat', top: 'av_snow', lip: false },
    SLAB([106, 1147, 1923, 1400], 0.5, 'av_snow'),
    ROCK([-600, 1400, 0, 2906], 140), ROCK([2257, 1400, 2800, 2906], 140), ROCK([-600, 2906, 2800, 3400], 40),
    ROCK([-600, -600, 2800, 101], 160), ROCK([-600, 101, 106, 1400], 160), ROCK([1923, 101, 2800, 1400], 160),
    // the pool: its blue tiles' rim, the water
    SLAB([VILLA_POOL[0] - 6, VILLA_POOL[1] - 6, VILLA_POOL[2] + 6, VILLA_POOL[3] + 6], 0.4, 'av_pooltile', 'av_steel'), SLAB(VILLA_POOL, 0.6, 'av_pool', 'av_steel'),
    // the auction hall's stage (a step up — decor), the lounge's rug-plinth
    SLAB([215, 195, 500, 380], 0.3, 'av_oak'),
  ],

  zones: [
    ...OUTDOOR.flatMap((g) => g.zones), ...GARAGE.zones.map((z) => ({ ...z, area: 'service' })), // (D203: the service block's scene)
    ...LOCKER_ROOMS.map((id) => ({ id, rect: VILLA_ROOMS[id], floor: 'av_garage', light: id === 'm_lift' ? 'dim' : 'cool', wallLights: false, area: 'service' })),
    ...VILLA_ROOM_IDS.map((id) => ({ id, rect: VILLA_ROOMS[id], floor: VILLA_FLOORS[id], light: VILLA_LIGHT[id] || 'warm', wallLights: false, area: 'villa' })),
  ],
  walls: [
    ...VILLA_WALLS.map(W).map((w) => (w.x0 === w.x1 && (w.x0 === 2025 || w.x0 === 878) && w.y0 === 2000 && w.y1 === 2744 ? { ...w, gaps: [] } : w)), // (D203: its door — level.stairs; the west doorway was behind the lockers' row)
    // D200 (the audit VI-01: the villa's rooms were reached on foot from the road — north over y 1400, through the
    // building's mass and its open main door): the mountain's top edge, the building's west end, the façade on to the
    // map's edge, the main door's doorway shut (its closed glazed door stands in it)
    W([0, 1400, 2260, 1400, 'edge', []]), W([810, 1400, 810, 1496, 'edge', []]), W([2214, 1496, 2260, 1496, 'edge', []]), W([808, 1147, 968, 1147, 'edge', []]),
  ],
  doors: [],
  openings: [
    ...OUTDOOR.flatMap((g) => g.openings), ...GARAGE.openings, ...VILLA_OPENINGS,
    // the slopes ↔ the plaza (the road, round the booth), the plaza ↔ the ramp, the ramp ↔ the garage and the snow below,
    // the slopes ↔ the snow below; the garage's service door from the slope; the locker strip ↔ the garage hall
    { x: 878, y: 1760, zones: [SLOPES.at(870, 1760), PLAZA.at(890, 1760)] }, { x: 878, y: 1560, zones: [SLOPES.at(870, 1560), PLAZA.at(890, 1560)] },
    { x: 878, y: 1940, zones: [SLOPES.at(870, 1940), PLAZA.at(890, 1940)] },
    { x: 2140, y: 2000, zones: [PLAZA.at(2140, 1990), RAMP.at(2140, 2010)] }, /* (D203: the garage's way in — its door, level.stairs) */
    { x: 2025, y: 2830, zones: [RAMP.at(2040, 2830), BELOW.at(2010, 2830)] }, { x: 878, y: 2830, zones: [SLOPES.at(870, 2830), BELOW.at(890, 2830)] },

    { x: 1049, y: 2272, zones: ['m_lw', GARAGE.at(1049, 2290)] }, { x: 1650, y: 2272, zones: ['m_le', GARAGE.at(1650, 2290)] },
  ],

  props: offTheTops([...PROPS, ...LOCKER_DRESS, ...GARAGE_DRESS, ...rockDress(),
    { type: 'roller_shut', x: 2013.5, y: 2560, w: 240, rot: 1 }, // D203: the garage's vehicle entrance shut (its door beside it — level.stairs)
    ...AUCTION_SET, // D205
    // D200 (the audit VI-10: the plaza's and the ramp's pools lay on bare paving): street lights over them
    ...[1200, 1500, 1800, 2100].map((x) => ({ type: 'street_light', x, y: 1586, rot: 0 })), { type: 'street_light', x: 960, y: 1655, rot: 0 },
    ...[2380, 2700].map((y) => ({ type: 'street_light', x: 2200, y, rot: 1 })),
  ]),
  // D200 (the audit VI-05): the parking's bays — white lines between the cars, nose to the villa
  decals: [...[1325, 1475, 1625, 1775, 1925, 2075].map((x) => ({ t: 'marking', x, y: 1668, w: 155, d: 4, r: PI / 2 })),
    ...[997, 1087, 1683, 1773].map((x) => ({ t: 'marking', x, y: 2612, w: 170, d: 4, r: PI / 2 }))], // (and the garage's two bays)

  lights: [
    // the road's lamps (its bollards), the checkpoint, the plaza's poles, the garage's strips, the staff lift
    // (D200, the audit VI-10: the bollards' pools their own now — data/lighting.js PROP_LIGHTS; the plaza's and the ramp's
    // from their street lights; the garage's two floods on bare paving gone)
    { x: VILLA_BOOTH[0], y: VILLA_BOOTH[1], kind: 'lamp', sx: 1.1, sz: 1.0 }, { x: 1930, y: 2120, kind: 'cool', sx: 0.6, sz: 0.6 },
    // the villa: the fireplace, the bar, the pool's water, the suites' lamps, the office's screens, the lobby
    { x: 980, y: 260, kind: 'lamp', sx: 1.6, sz: 1.0 }, { x: 830, y: 905, kind: 'lamp', sx: 2.2, sz: 0.9 }, { x: 1510, y: 300, kind: 'cool', sx: 0.9, sz: 1.6 },
    { x: 1190, y: 850, kind: 'lamp', sx: 1, sz: 1 }, { x: 1410, y: 850, kind: 'lamp', sx: 1, sz: 1 }, { x: 1650, y: 850, kind: 'lamp', sx: 1, sz: 1 },
    { x: 1580, y: 520, kind: 'screen', sx: 1, sz: 1 }, { x: 250, y: 980, kind: 'cool', sx: 0.8, sz: 0.8 }, { x: 360, y: 280, kind: 'lamp', sx: 1.4, sz: 1.0 },
    { x: 1855, y: 500, kind: 'lamp', sx: 0.8, sz: 0.9 },
  ],

  actors: BIDDERS, // D222: the auction's seated bidders (drawn only)
  enemies: [
    // --- the mountain (8): the road's patrols, the post's guard (his pass), the parking, the garage, the locker room
    { type: 'villaGuard', x: 553, y: 2520, angle: -PI / 2, torch: true, patrol: [[553, 2520, 3, -PI / 2], [607, 2330, 0], [418, 2176, 0], [300, 2140, 3, PI], [180, 1940, 2, -PI / 2], [300, 2140, 2, 0], [418, 2176, 0], [607, 2330, 0]] }, // (D200: along the road — the rocks between the hairpins are solid now)
    { type: 'villaGuard', x: 640, y: 1720, angle: PI, patrol: [[640, 1720, 4, PI], [300, 1760, 3, PI / 2]] },
    // the post's guard at the barrier, looking down the road (D199: the pass on him — taken from his body); D222 (user:
    // busy at nothing) — at the barrier's post, his hands on its box
    { type: 'villaGuard', x: 1031, y: 1813, angle: PI, tag: 'post', busy: true, carries: 'pass' },
    { type: 'villaGuard', x: 1300, y: 1880, angle: 0, patrol: [[1300, 1880, 3, -PI / 2], [2050, 1880, 3, -PI / 2], [2050, 1950, 2, PI / 2]] },
    { type: 'villaGuard', x: 2140, y: 2300, angle: PI / 2, patrol: [[2140, 2300, 3, PI / 2], [2140, 2700, 3, -PI / 2]] },
    { type: 'villaGuard', x: 1300, y: 2400, angle: 0, patrol: [[1300, 2400, 3, PI / 2], [1600, 2690, 3, PI], [1100, 2660, 3, -PI / 2]] },
    { type: 'villaGuard', x: 1787, y: 2445, angle: -PI / 2, busy: true }, // at the workbench (D222, user: he faced a bare wall away from it)
    { type: 'villaGuard', x: 1650, y: 2130, angle: PI, patrol: [[1650, 2130, 4, PI], [1000, 2130, 4, 0]] },
    // --- the reception (9 + the chief): at the private lift, the office's door, the auction hall's doors; the halls'
    // walkers; the officers who check passes up close
    { type: 'villaGuard', x: 1855, y: 680, angle: -PI / 2, patrol: [[1855, 680, 6, -PI / 2], [1855, 1080, 5, PI]] }, { type: 'villaGuard', x: 1450, y: 600, angle: PI }, // (the private lift's — he walks off now and then)
    { type: 'villaGuard', x: 560, y: 260, angle: 0 }, { type: 'villaGuard', x: 470, y: 900, angle: -PI / 2 },
    { type: 'villaGuard', x: 1100, y: 1090, angle: 0, patrol: [[1100, 1090, 4, -PI / 2], [1700, 1090, 4, -PI / 2]] },
    { type: 'villaGuard', x: 1340, y: 520, angle: PI, patrol: [[1340, 520, 3, PI / 2], [1260, 140, 3, PI]] },
    { type: 'villaOfficer', x: 700, y: 700, angle: 0, patrol: [[700, 700, 3, PI / 2], [1000, 720, 3, PI / 2], [1000, 960, 2, PI], [650, 960, 2, 0]] },
    { type: 'villaOfficer', x: 900, y: 1080, angle: 0, patrol: [[900, 1080, 3, -PI / 2], [300, 1060, 3, 0]] },
    { type: 'villaOfficer', x: 1860, y: 900, angle: -PI / 2, patrol: [[1860, 900, 3, PI], [1860, 200, 3, PI], [1500, 200, 3, PI / 2]] },
    // the security chief: his round — his office, the bar, the lounge, the pool's gate (the key in his pocket)
    { type: 'villaChief', x: 1570, y: 560, angle: PI, tag: 'chief', patrol: [[1570, 560, 5, PI / 2], [1350, 560, 0], [1000, 900, 6, PI / 2], [892, 518, 5, -PI / 2], [1284, 484, 4, -PI / 2]] },
    // the guests
    // (D222: the reception's guests with their glasses, talking, greeting; the strollers sip at their stops)
    ...GUESTS.map(([type, x, y, angle, patrol], i) => ({ type, x, y, angle, noCone: true, act: patrol ? 'drink' : GUEST_ACTS[i % GUEST_ACTS.length], ...(patrol ? { patrol } : {}), civilian: { hide: [x, y], hideFace: angle, calm: 12, near: 480 } })),
  ],

  pickups: [
    ...STAIRS.map(doorSpot),
    // the uniform on the locker room's rack
    { id: 'uniform', kind: 'inspect', task: 'uniform', x: 1395, y: 2030, h: 50, dialogue: 'vl.uniform' },
    // the bugs: the bar's counter, the podium (the organiser's), the buyer's case in suite 2
    { id: 'bug_bar', kind: 'plant', task: 'bugs', bug: true, x: 900, y: 905, h: 40, ch: 0, dormant: true },
    { id: 'bug_podium', kind: 'plant', task: 'bugs', bug: true, x: 266, y: 298, h: 44, ch: 40, dormant: true }, // (D205: in the rostrum — reached from behind it)
    { id: 'bug_case', kind: 'plant', task: 'bugs', bug: true, x: 1440, y: 900, h: 24, ch: 0, dormant: true },
  ],

  // [СТЕЛС] on the mountain: a guard who saw Kane and is still up when his call ends — the villa is warned: the failure
  alarm: { radio: 3, first: 999, every: [999, 999], group: [0, 0], maxAlive: 0, types: ['villaGuard'], from: { mount: { x: 1930, y: 2120 } }, during: [] },
  searchlights: [CAM(776, 1624, PI * 0.85, 0.5, 8, ZONE1), CAM(1540, 1520, PI / 2, 0.6, 9, ZONE1)],

  objectives: [
    // D199 (user: the pass is taken from the downed guard, the words after it): done when it is picked up off his body (the
    // marker on him, then on his body)
    { id: 'pass', noAlarm: true, alarmFail: 'villaAlarm', textKey: 'obj.vl.pass', target: 'pass', done: 'pass' },
    { id: 'uniform', type: 'inspect', noAlarm: true, alarmFail: 'villaAlarm', textKey: 'obj.vl.uniform', target: [1395, 2030], done: 'uniform', startDialogue: 'vl.pass' },
    { id: 'lift', type: 'reach', room: VILLA_ROOM_IDS, noAlarm: true, disguise: true, alarmFail: 'villaAlarm', textKey: 'obj.vl.lift', target: [1930, 2010], done: 'upstairs', startDialogue: 'vl.dressed' },
    { id: 'bugs', type: 'plant', disguise: true, spotFail: 'disguiseBlown', textKey: 'obj.vl.bugs', done: 'bugged', startDialogue: 'vl.reception' },
    { id: 'key', type: 'pickpocket', tag: 'chief', disguise: true, spotFail: 'disguiseBlown', textKey: 'obj.vl.key', gives: 'liftKey', done: 'liftKey', startDialogue: 'vl.bugged' },
    { id: 'auction', type: 'reach', room: ['v_hall_n'], zone: [543, 300, 620, 846], disguise: true, spotFail: 'disguiseBlown', textKey: 'obj.vl.auction', target: [580, 560], done: 'auctionSeen', startDialogue: 'vl.key' },
    { id: 'seller', type: 'call', disguise: true, textKey: 'obj.vl.auction', dialogue: 'vl.seller', done: 'sellerKnown' },
    { id: 'exit', disguise: true, spotFail: 'disguiseBlown', textKey: 'obj.vl.exit', target: 'exit', startDialogue: 'vl.down' },
  ],
  exit: { rect: [1880, 420, 1923, 560], x: 1900, y: 490 },
};
