// D177 — Istanbul, level 8 "Bosphorus chase" (STORY_DESIGN_D133.md §6). From the user's route reference (L08-route:
// the embassy gate, the bazaar street with its stalls, down the hill's serpentine to the waterfront, the long bridge
// over the Bosphorus in its traffic, the ferry pier) — the road laid out as a run of straight streets turning square
// (the floors are axis-aligned rooms). Lyra drives (systems/Chase.js: the car keeps the road at its sections' speeds,
// her lane plan round the stalled traffic); Kane stands in the sunroof and shoots — the car's health is his.
// Phase 1 "the city": out of the station's gate (its agents fire), the bazaar street (bikers, a black SUV), the
// serpentine. Phase 2 "the bridge": the waterfront (two SUVs ram), the bridge in its jam (bikers between the rows) —
// Elliot calls on the trophy phone. Phase 3 "the ferry": the pier against the clock — the jump onto the leaving ferry.
// The houses, the stalls, the traffic are placed by the road's own plan below (fixed data — no randomness at play).
import { PROP_TYPES, propBox } from '../props.js';

const PI = Math.PI;
// the road's middle: straight streets turning square (x, y)
const PATH = [[800, 5400], [800, 1000], [7400, 1000], [7400, 2000], [6400, 2000], [6400, 3000], [7600, 3000], [7600, 4000],
  [12600, 4000], [19600, 4000], [19600, 3200], [21000, 3200]];
const HALF = 180;   // the road's half width (two lanes each way)
const WALK = 90;    // a pavement
const S_SERP = 11000, S_SHORE = 16200, S_BRIDGE = 21200, S_PIER = 28200, S_END = 30400;

/** A point of the road at distance s, offset across it (+ — to the right of the way). */
function roadAt(s, off = 0) {
  let acc = 0;
  for (let i = 1; i < PATH.length; i++) {
    const [ax, ay] = PATH[i - 1], [bx, by] = PATH[i], L = Math.hypot(bx - ax, by - ay);
    if (s <= acc + L || i === PATH.length - 1) {
      const t = Math.max(0, Math.min(1, (s - acc) / L)), h = Math.atan2(by - ay, bx - ax);
      return { x: ax + (bx - ax) * t + Math.sin(h) * off, y: ay + (by - ay) * t - Math.cos(h) * off, h };
    }
    acc += L;
  }
  return { x: PATH[0][0], y: PATH[0][1], h: 0 };
}

// --- the road's rooms: a square at each corner, a strip between them (the floors; no navmesh — the cars keep the road)
const zones = [], openings = [];
const zfloor = (i) => (i === 9 ? 'ch_bridge' : 'ch_road'); // (D181: the bridge is the 9th street — the shore road is city asphalt)
for (let i = 0; i < PATH.length; i++) {
  const [x, y] = PATH[i];
  zones.push({ id: `c${i}`, rect: [x - HALF, y - HALF, x + HALF, y + HALF], floor: i >= 9 ? 'ch_bridge' : 'ch_road', light: 'dark', wallLights: false });
}
for (let i = 1; i < PATH.length; i++) {
  const [ax, ay] = PATH[i - 1], [bx, by] = PATH[i];
  const r = ax === bx ? [ax - HALF, Math.min(ay, by) + HALF, ax + HALF, Math.max(ay, by) - HALF] : [Math.min(ax, bx) + HALF, ay - HALF, Math.max(ax, bx) - HALF, ay + HALF];
  zones.push({ id: `r${i}`, rect: r, floor: zfloor(i), light: 'dark', wallLights: false });
  const m1 = ax === bx ? [ax, ay > by ? r[3] : r[1]] : [ax < bx ? r[0] : r[2], ay];
  const m2 = ax === bx ? [bx, ay > by ? r[1] : r[3]] : [ax < bx ? r[2] : r[0], by];
  openings.push({ x: m1[0], y: m1[1], zones: [`c${i - 1}`, `r${i}`] }, { x: m2[0], y: m2[1], zones: [`r${i}`, `c${i}`] });
}

// --- the city along the road: pavements (low slabs) and rows of houses behind them; no houses by the water (the
// waterfront's south side, the bridge, the pier). D181 (the audit: houses stood on the road at every turn — a street's
// rows ran through the corner squares onto the next street; the serpentine was all roofs): pavements and rows cut where
// another road crosses them; a house only as deep as half the way to the road behind it (two rows back to back); the
// rows on the camera's side (south of an east–west street) low — the street stays in view; tiled roofs, windowed
// facades (tools/build-chase-facades.py); the lots behind the pavements paved (no water showing between houses)
const blocks = [], props = [], lights = [];
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const FACADES = ['ch_facade_w', 'ch_facade_c', 'ch_facade_o', 'ch_facade_w', 'ch_facade_c'];
const ROADS = zones.map((z) => z.rect);
const grow = (r, m) => [r[0] - m, r[1] - m, r[2] + m, r[3] + m];
const hits = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
/** A strip along x (`horiz`) or y, the stretches a road (grown by m) crosses taken out → its pieces at least `min` long. */
function cutAlong(r, horiz, m, min) {
  let pieces = [r];
  for (const c of ROADS.map((q) => grow(q, m))) {
    const next = [];
    for (const p of pieces) {
      if (!hits(p, c)) { next.push(p); continue; }
      if (horiz) { if (c[0] > p[0]) next.push([p[0], p[1], c[0], p[3]]); if (c[2] < p[2]) next.push([c[2], p[1], p[2], p[3]]); }
      else { if (c[1] > p[1]) next.push([p[0], p[1], p[2], c[1]]); if (c[3] < p[3]) next.push([p[0], c[3], p[2], p[3]]); }
    }
    pieces = next;
  }
  return pieces.filter((p) => (horiz ? p[2] - p[0] : p[3] - p[1]) >= min);
}
/** How far from `edge` (a pavement's outer edge) outward (side −1 / +1) the next road's pavement is over [a0, a1]. */
function room(horiz, side, edge, a0, a1) {
  let best = Infinity;
  for (const c of ROADS.map((q) => grow(q, WALK))) {
    const [s0, s1, f0, f1] = horiz ? [c[0], c[2], c[1], c[3]] : [c[1], c[3], c[0], c[2]];
    if (s1 <= a0 || s0 >= a1) continue;
    const d = side > 0 ? f0 - edge : edge - f1;
    if (d >= 0 && d < best) best = d;
  }
  return best;
}
const LOT = 460; // a house's depth at most
const houses = [];
function row(x0, y0, x1, y1, horiz, side, low) {
  // houses along a pavement (x0..x1 × y0..y1) on its outer side: different widths / heights / facades
  const len = horiz ? x1 - x0 : y1 - y0, edge = horiz ? (side < 0 ? y0 : y1) : (side < 0 ? x0 : x1), from = horiz ? x0 : y0;
  const span = (a0, a1, D) => (horiz ? [a0, side < 0 ? edge - D : edge, a1, side < 0 ? edge : edge + D] : [side < 0 ? edge - D : edge, a0, side < 0 ? edge : edge + D, a1]);
  // the lot behind the pavement, paved (under the houses; between them, where a corner leaves no room for one)
  for (let a = 0; a < len; a += 400) {
    const a0 = from + a, a1 = Math.min(from + len, a0 + 400), D = Math.min(LOT, Math.floor(room(horiz, side, edge, a0, a1) / 2) - 4);
    if (D > 20) for (const r of cutAlong(span(a0, a1, D), horiz, WALK, 20)) blocks.push({ rect: r, h: 3, wall: 'ch_kerb', roof: 'flat', top: 'ch_walk', lip: false });
  }
  let a = 0;
  while (a < len - 60) {
    const w = Math.min(len - a, 220 + Math.floor(rnd() * 260));
    const h = low ? 72 + Math.floor(rnd() * 22) : 140 + Math.floor(rnd() * 50);
    const st = FACADES[Math.floor(rnd() * FACADES.length)], flat = rnd() < 0.25 && !low, D0 = 380 + Math.floor(rnd() * 80); // (a low one always tiled: a flat top there read as paving)
    const a0 = from + a, a1 = a0 + w;
    a += w + 6 + Math.floor(rnd() * 14);
    const D = Math.min(D0, Math.floor(room(horiz, side, edge, a0, a1) / 2) - 4);
    if (D < 140) continue; // (no room: the paved lot shows)
    for (const r of cutAlong(span(a0, a1, D), horiz, WALK, 120)) {
      if (houses.some((q) => hits(grow(q, -2), r))) continue; // (an inner corner: the other street's row has it)
      houses.push(r);
      blocks.push(flat ? { rect: r, h, wall: st, roof: 'flat', top: 'ch_concrete' }
        : { rect: r, h, wall: st, roof: 'gable', ridge: horiz ? 'x' : 'y', rise: low ? 26 : 40, tiles: 'bz_tiles' });
    }
  }
}
for (let i = 1; i < PATH.length; i++) {
  const [ax, ay] = PATH[i - 1], [bx, by] = PATH[i], horiz = ay === by;
  for (const side of [-1, 1]) {
    if (i >= 9) continue; // the bridge and the pier: open water both sides
    if (i === 8 && side > 0) continue; // the waterfront: the water to the south (its promenade below)
    const pav = horiz ? [Math.min(ax, bx) - HALF, side < 0 ? ay - HALF - WALK : ay + HALF, Math.max(ax, bx) + HALF, side < 0 ? ay - HALF : ay + HALF + WALK]
      : [side < 0 ? ax - HALF - WALK : ax + HALF, Math.min(ay, by) - HALF, side < 0 ? ax - HALF : ax + HALF + WALK, Math.max(ay, by) + HALF];
    for (const r of cutAlong(pav, horiz, 0, 30)) blocks.push({ rect: r, h: 4, wall: 'ch_kerb', roof: 'flat', top: 'ch_walk', lip: false });
    row(pav[0], pav[1], pav[2], pav[3], horiz, side, horiz && side > 0);
  }
}
// the pavements' outer corners (where two streets meet: the corner square's diagonal ones, the road kept clear)
for (let i = 1; i <= 8; i++) {
  const [x, y] = PATH[i];
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const r = [sx < 0 ? x - HALF - WALK : x + HALF, sy < 0 ? y - HALF - WALK : y + HALF, sx < 0 ? x - HALF : x + HALF + WALK, sy < 0 ? y - HALF : y + HALF + WALK];
    if (!ROADS.some((q) => hits(q, r)) && !(i === 8 && sy > 0)) blocks.push({ rect: r, h: 4, wall: 'ch_kerb', roof: 'flat', top: 'ch_walk', lip: false });
  }
}
// the waterfront's promenade (south of the shore road) and its quay wall, its railing; the bridge's towers (a pair each
// side, taller); the pier's kerbs; the ferry; the station's gate and house behind the start
blocks.push({ rect: [7420, 4180, 12780, 4330], h: 6, wall: 'ch_quay', roof: 'flat', top: 'ch_walk', lip: false });
for (const x of [14200, 17400]) for (const y of [3770, 4230]) blocks.push({ rect: [x - 42, y - 42, x + 42, y + 42], h: 300, wall: 'ch_concrete', roof: 'flat', top: 'ch_concrete', lip: false });
// (D181: the pier — its kerbs on the water's edges; the car jumps from its end onto the ferry)
blocks.push(
  { rect: [19410, 3010, 19420, 3820], h: 8, wall: 'ch_quay', roof: 'flat', top: 'ch_kerb', lip: false },
  { rect: [19780, 3380, 19790, 4180], h: 8, wall: 'ch_quay', roof: 'flat', top: 'ch_kerb', lip: false },
  { rect: [19420, 3010, 21180, 3020], h: 8, wall: 'ch_quay', roof: 'flat', top: 'ch_kerb', lip: false },
  { rect: [19790, 3380, 21180, 3390], h: 8, wall: 'ch_quay', roof: 'flat', top: 'ch_kerb', lip: false },
);
// the ferry (leaving, its open car deck at the stern towards the pier): the hull and its stepped bow, the deckhouse,
// the bridge storey, the funnel (D181: was one plain box that read as a raft)
blocks.push(
  { rect: [21190, 2930, 22300, 3470], h: 34, wall: 'ch_ferry', roof: 'flat', top: 'ch_deck', lip: true },
  { rect: [22300, 2980, 22380, 3420], h: 34, wall: 'ch_ferry', roof: 'flat', top: 'ch_deck', lip: true },
  { rect: [22380, 3060, 22440, 3340], h: 34, wall: 'ch_ferry', roof: 'flat', top: 'ch_deck', lip: true },
  { rect: [21560, 2970, 22260, 3430], h: 84, wall: 'ch_facade_w', roof: 'flat', top: 'ch_concrete', lip: true },
  { rect: [21900, 3050, 22200, 3350], h: 122, wall: 'ch_facade_w', roof: 'flat', top: 'ch_concrete', lip: true },
  { rect: [22030, 3160, 22100, 3240], h: 168, wall: 'ch_quay', roof: 'flat', top: 'ch_concrete', lip: false },
);
// the station: its gate's pylons either side of the road's start, its walls, its house behind (the car tears out of it)
blocks.push(
  { rect: [560, 5590, 610, 5640], h: 130, wall: 'bz_ashlar', roof: 'flat', top: 'cs_stone', lip: false },
  { rect: [990, 5590, 1040, 5640], h: 130, wall: 'bz_ashlar', roof: 'flat', top: 'cs_stone', lip: false },
  { rect: [260, 5600, 560, 5630], h: 80, wall: 'bz_ashlar', roof: 'flat', top: 'cs_stone', lip: false },
  { rect: [1040, 5600, 1340, 5630], h: 80, wall: 'bz_ashlar', roof: 'flat', top: 'cs_stone', lip: false },
  { rect: [610, 5590, 990, 5700], h: 3, wall: 'ch_kerb', roof: 'flat', top: 'bz_flag', lip: false },
  { rect: [420, 5700, 1180, 5980], h: 150, wall: 'bz_ashlar', roof: 'gable', ridge: 'x', rise: 44, tiles: 'bz_tiles' },
);

// the bridge's parapets (low walls along its edges), the pier's
const walls = [
  { x0: 12780, y0: 3820, x1: 19420, y1: 3820, style: 'parapet', gaps: [] }, { x0: 12780, y0: 4180, x1: 19780, y1: 4180, style: 'parapet', gaps: [] },
  { x0: 7420, y0: 4330, x1: 12780, y1: 4330, style: 'parapet', gaps: [] }, // (D181: the promenade's railing on the water)
];

// --- the bazaar street (the 2nd street): stalls under awnings on its pavements, crates, barrels
const AWN = ['ib_awning_red_extended', 'ib_awning_teal_extended', 'ib_awning_sand_extended', 'ib_awning_striped_extended', 'ib_awning_wide_red_extended'];
const GOODS = ['ib_brass_counter', 'ib_carved_counter', 'ib_plain_counter', 'ib_spice_counter'];
for (let k = 0, x = 1300; x < 7000; x += 230, k++) {
  for (const side of [-1, 1]) {
    const yWall = side < 0 ? 1000 - HALF - WALK : 1000 + HALF + WALK; // the houses' fronts
    props.push({ type: AWN[(k + (side > 0 ? 2 : 0)) % AWN.length], x, y: yWall - side * 15, rot: side < 0 ? 0 : 2, elev: 62 });
    if (k % 2 === 0) props.push({ type: GOODS[(k / 2 + (side > 0 ? 1 : 0)) % GOODS.length], x: x + 20, y: yWall - side * 52, rot: side < 0 ? 0 : 2 });
    else props.push({ type: k % 4 === 1 ? 'ib_crate_closed' : 'ib_barrel_closed', x: x - 30, y: yWall - side * 40 });
  }
}

// --- street lights along the city's streets and the waterfront (their pools: the dusk), the bridge's lamps
for (let s = 400; s < S_PIER; s += 520) {
  const off = s >= S_BRIDGE - 400 && s < S_PIER ? HALF - 12 : HALF + 30; // (on the bridge: on its parapets, not in the water)
  const q = roadAt(s, off), q2 = roadAt(s + 260, -off);
  for (const [p, o] of [[q, off], [q2, -off]]) {
    // its arm over the road: the quarter turn whose front (0 south, 1 west, 2 north, 3 east) looks back to the middle
    const dx = -Math.sin(p.h) * Math.sign(o), dy = Math.cos(p.h) * Math.sign(o);
    const rot = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 3 : 1) : (dy > 0 ? 0 : 2);
    props.push({ type: 'street_light', x: Math.round(p.x), y: Math.round(p.y), rot });
  }
}

// --- the traffic: parked cars along the city streets; the jam on the bridge (Lyra's lane plan goes round it)
// (D181: the jam's rows face their own lanes — traffic keeps right: east along the south half, west along the north)
const CARS = ['car_sedan_dark', 'car_hatch', 'car_wagon', 'car_compact', 'car_sedan_black', 'car_sedan_silver', 'van'];
for (let s = 1600, k = 0; s < S_SERP - 300; s += 900, k++) { const q = roadAt(s, k % 2 ? HALF - 20 : -(HALF - 20)); props.push({ type: CARS[k % CARS.length], x: Math.round(q.x), y: Math.round(q.y), rot: Math.abs(Math.sin(q.h)) > 0.5 ? 0 : 1 }); }
// the bridge's jam: rows of stalled cars in the outer lanes, now and then one in Lyra's (she swerves round it)
const LANES = [[0, 60], [S_BRIDGE + 200, 60]];
for (let s = S_BRIDGE + 300, k = 0; s < S_PIER - 400; s += 560, k++) {
  props.push(...[-150, 150].map((o, j) => { const q = roadAt(s + j * 140, o); return { type: CARS[(k + j) % CARS.length], x: Math.round(q.x), y: Math.round(q.y), rot: o < 0 ? 3 : 1 }; }));
  if (k % 3 === 1) { // a stalled one in a middle lane — in Lyra's: she swerves round it to the other and back
    const lane = (k % 6 === 1) ? 60 : -60, q = roadAt(s, lane);
    props.push({ type: CARS[(k + 3) % CARS.length], x: Math.round(q.x), y: Math.round(q.y), rot: lane < 0 ? 3 : 1 });
    if (lane > 0) LANES.push([s - 300, 60], [s - 130, -60], [s + 150, -60], [s + 320, 60]);
  }
}
LANES.sort((a, b) => a[0] - b[0]);
// D181 (the audit: lamp poles grew out of the jam's cars, the stalls' counters, the houses): a lamp whose pole falls in
// one is moved along its street (±80, ±160) — or left out; a parked car in a house — left out
{
  const inBox = (x, y, b, m) => x >= b[0] - m && x <= b[2] + m && y >= b[1] - m && y <= b[3] + m;
  const boxes = props.filter((p) => p.type !== 'street_light').map(propBox);
  const blocked = (x, y) => boxes.some((b) => inBox(x, y, b, 10)) || houses.some((b) => inBox(x, y, b, 6));
  for (let i = props.length - 1; i >= 0; i--) {
    const p = props[i];
    if (p.type === 'street_light') {
      if (!blocked(p.x, p.y)) continue;
      const along = p.rot === 0 || p.rot === 2 ? [1, 0] : [0, 1]; // (its arm across the street: moved along it)
      const to = [80, -80, 160, -160].map((d) => [p.x + along[0] * d, p.y + along[1] * d]).find(([x, y]) => !blocked(x, y) && !ROADS.some((r) => inBox(x, y, r, -4)));
      if (to) { p.x = to[0]; p.y = to[1]; } else props.splice(i, 1);
    } else if (houses.some((b) => hits(b, propBox(p)))) props.splice(i, 1);
  }
}

export const CHASE = {
  id: 'chase',
  nameKey: 'level.chase.name',
  descKey: 'level.chase.desc',
  location: 'istanbul',
  requires: 'station', // (D185: after level 7 — the station's gate is where it starts)
  preview: 'assets/ui/previews/chase.webp',
  width: 22600,
  height: 6000,
  wallHeight: 96,
  wallThickness: 20,
  outdoor: true,
  outside: 'ch_water', // (the Bosphorus round the bridge and under the pier)
  playerSpawn: { x: 800, y: 5400, angle: -PI / 2 }, // in Lyra's car at the station's gate
  menuModes: ['mission'],
  modes: { mission: {} },
  loadout: { weapons: ['pistol', 'rifle'], grenades: { frag: 3 } },
  enemyTypes: ['biker', 'suvGunner', 'tacticalAgent'],
  sounds: [],
  // dusk over the Bosphorus: a low orange sun, a violet sky, the city's lights coming on
  lighting: { hemi: 0.62, key: 0.6, exposure: 0.95, sky: 0x9a88b8, ground: 0x2a2230, sun: 0xffa868, background: 0x0a0e1a },
  chase: {
    path: PATH,
    lane: 110,                 // the chasers' stations off the road's middle
    speed: 280,
    sections: [[0, 280], [S_SERP, 230], [S_SHORE, 340], [S_BRIDGE, 270], [S_PIER, 250]],
    lanes: LANES,
    car: 'europe_l05/sedan_silver_lights_on', suv: 'europe_l05/suv_green_lights_on',
    spawns: [
      { at: 600, type: 'biker', vehicle: 'bike', count: 2, gap: 40, side: 1 },
      { at: 5200, type: 'suvGunner', vehicle: 'suv', gap: 90, side: -1 },
      { at: 8600, type: 'biker', vehicle: 'bike', count: 2, gap: -20, side: -1 },
      { at: S_SHORE + 200, type: 'suvGunner', vehicle: 'suv', count: 2, gap: 70, side: 1 },
      { at: S_SHORE + 2400, type: 'biker', vehicle: 'bike', gap: 30, side: -1 },
      { at: S_BRIDGE + 300, type: 'biker', vehicle: 'bike', count: 3, gap: 50, side: 1 },
      { at: S_BRIDGE + 3300, type: 'suvGunner', vehicle: 'suv', gap: 80, side: -1 },
      { at: S_PIER + 100, type: 'suvGunner', vehicle: 'suv', gap: 60, side: 1 },
    ],
  },
  blocks,
  zones,
  walls,
  doors: [],
  openings,
  props,
  decals: [],
  lights,
  enemies: [
    // the station's tactical agents at its gate — they fire as the car tears out
    { type: 'tacticalAgent', x: 560, y: 5180, angle: 0 }, { type: 'tacticalAgent', x: 1040, y: 5080, angle: PI },
  ],
  pickups: [],
  objectives: [
    { id: 'city', type: 'drive', from: 0, until: S_SHORE, textKey: 'obj.ch.city', done: 'cityDone' },
    { id: 'bridge', type: 'drive', from: S_SHORE, until: S_PIER, calls: [[S_BRIDGE + 500, 'ch.elliot']], textKey: 'obj.ch.bridge', done: 'bridgeDone', startDialogue: 'ch.shore' },
    { id: 'ferry', type: 'drive', from: S_PIER, until: S_END, timer: 22, timerFail: 'ferryMissed', textKey: 'obj.ch.ferry', done: 'ferryDone', startDialogue: 'ch.ferry' },
    { id: 'exit', textKey: 'obj.ch.jump', target: 'exit', startDialogue: 'ch.jump' },
  ],
  exit: { rect: [20800, 3000, 21100, 3400], x: 20950, y: 3200 },
};
export const CHASE_LENGTH = S_END;
void PROP_TYPES;
