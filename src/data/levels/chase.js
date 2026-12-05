// D177 — Istanbul, level 8 "Bosphorus chase" (STORY_DESIGN_D133.md §6). From the user's route reference (L08-route:
// the embassy gate, the bazaar street with its stalls, down the hill's serpentine to the waterfront, the long bridge
// over the Bosphorus in its traffic, the ferry pier) — the road laid out as a run of straight streets turning square
// (the floors are axis-aligned rooms). Lyra drives (systems/Chase.js: the car keeps the road at its sections' speeds,
// her lane plan round the stalled traffic); Kane stands in the sunroof and shoots — the car's health is his.
// Phase 1 "the city": out of the station's gate (its agents fire), the bazaar street (bikers, a black SUV), the
// serpentine. Phase 2 "the bridge": the waterfront (two SUVs ram), the bridge in its jam (bikers between the rows) —
// Elliot calls on the trophy phone. Phase 3 "the ferry": the pier against the clock — the jump onto the leaving ferry.
// The houses, the stalls, the traffic are placed by the road's own plan below (fixed data — no randomness at play).
import { PROP_TYPES } from '../props.js';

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
const zfloor = (i) => (i === 8 ? 'ch_bridge' : 'ch_road');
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
// waterfront's south side, the bridge, the pier)
const blocks = [], props = [], lights = [];
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const STYLES = ['bz_stucco', 'bz_ashlar', 'ch_plaster', 'bz_stucco', 'ch_ochre'];
function row(x0, y0, x1, y1, horiz, outward) {
  // houses along a pavement's outer edge: a row of different widths / heights, depth 420 away from the road
  const len = horiz ? x1 - x0 : y1 - y0;
  let a = 0;
  while (a < len - 60) {
    const w = Math.min(len - a, 220 + Math.floor(rnd() * 260)), h = 110 + Math.floor(rnd() * 70), st = STYLES[Math.floor(rnd() * STYLES.length)];
    const D = 380 + Math.floor(rnd() * 80);
    const rect = horiz ? [x0 + a, outward < 0 ? y0 - D : y1, x0 + a + w, outward < 0 ? y0 : y1 + D] : [outward < 0 ? x0 - D : x1, y0 + a, outward < 0 ? x0 : x1 + D, y0 + a + w];
    blocks.push({ rect, h, wall: st, roof: 'flat', top: 'bz_roof' });
    a += w + 6 + Math.floor(rnd() * 14);
  }
}
const WATER_SIDE = new Set([8, 9, 10, 11]); // (segments by the water: the waterfront's south, the bridge, the pier)
for (let i = 1; i < PATH.length; i++) {
  const [ax, ay] = PATH[i - 1], [bx, by] = PATH[i], horiz = ay === by;
  for (const side of [-1, 1]) {
    if (i >= 9) continue; // the bridge and the pier: open water both sides
    if (i === 8 && side > 0) continue; // the waterfront: the water to the south (its promenade below)
    if (horiz) {
      const x0 = Math.min(ax, bx) - HALF, x1 = Math.max(ax, bx) + HALF, y0 = side < 0 ? ay - HALF - WALK : ay + HALF, y1 = side < 0 ? ay - HALF : ay + HALF + WALK;
      blocks.push({ rect: [x0, y0, x1, y1], h: 4, wall: 'ch_kerb', roof: 'flat', top: 'ch_walk', lip: false });
      row(x0 + (i === 2 ? 0 : 0), y0, x1, y1, true, side);
    } else {
      const y0 = Math.min(ay, by) - HALF, y1 = Math.max(ay, by) + HALF, x0 = side < 0 ? ax - HALF - WALK : ax + HALF, x1 = side < 0 ? ax - HALF : ax + HALF + WALK;
      blocks.push({ rect: [x0, y0, x1, y1], h: 4, wall: 'ch_kerb', roof: 'flat', top: 'ch_walk', lip: false });
      row(x0, y0, x1, y1, false, side);
    }
  }
}
// the waterfront's promenade (south of the shore road) and its quay wall; the bridge's towers; the pier and the ferry
blocks.push({ rect: [7420, 4180, 12780, 4330], h: 6, wall: 'ch_quay', roof: 'flat', top: 'ch_walk', lip: false });
for (const x of [14200, 17400]) for (const y of [3790, 4210]) blocks.push({ rect: [x - 30, y - 30, x + 30, y + 30], h: 230, wall: 'ch_concrete', roof: 'flat', top: 'ch_concrete', lip: false });
blocks.push({ rect: [21120, 2900, 22400, 3480], h: 70, wall: 'ch_ferry', roof: 'flat', top: 'ch_deck', lip: true }); // the ferry (leaving)

// the bridge's parapets (low walls along its edges), the pier's
const walls = [
  { x0: 12780, y0: 3820, x1: 19420, y1: 3820, style: 'parapet', gaps: [] }, { x0: 12780, y0: 4180, x1: 19780, y1: 4180, style: 'parapet', gaps: [] },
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
const CARS = ['car_sedan_dark', 'car_hatch', 'car_wagon', 'car_compact', 'car_sedan_black', 'car_sedan_silver', 'van'];
for (let s = 1600, k = 0; s < S_SERP - 300; s += 900, k++) { const q = roadAt(s, k % 2 ? HALF - 20 : -(HALF - 20)); props.push({ type: CARS[k % CARS.length], x: Math.round(q.x), y: Math.round(q.y), rot: Math.abs(Math.sin(q.h)) > 0.5 ? 0 : 1 }); }
// the bridge's jam: rows of stalled cars in the outer lanes, now and then one in Lyra's (she swerves round it)
const LANES = [[0, 60], [S_BRIDGE + 200, 60]];
for (let s = S_BRIDGE + 300, k = 0; s < S_PIER - 400; s += 560, k++) {
  props.push(...[-150, 150].map((o, j) => { const q = roadAt(s + j * 140, o); return { type: CARS[(k + j) % CARS.length], x: Math.round(q.x), y: Math.round(q.y), rot: 1 }; }));
  if (k % 3 === 1) { // a stalled one in a middle lane — in Lyra's: she swerves round it to the other and back
    const lane = (k % 6 === 1) ? 60 : -60, q = roadAt(s, lane);
    props.push({ type: CARS[(k + 3) % CARS.length], x: Math.round(q.x), y: Math.round(q.y), rot: 1 });
    if (lane > 0) LANES.push([s - 300, 60], [s - 130, -60], [s + 150, -60], [s + 320, 60]);
  }
}
LANES.sort((a, b) => a[0] - b[0]);

export const CHASE = {
  id: 'chase',
  nameKey: 'level.chase.name',
  descKey: 'level.chase.desc',
  location: 'istanbul',
  requires: 'bazaar',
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
