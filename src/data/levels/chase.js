// D177 — Istanbul, level 8 "Bosphorus chase" (STORY_DESIGN_D133.md §6). Lyra drives, Kane shoots (systems/Chase.js);
// the car's health is his. Phase 1 "the city": out of the station's gate (its agents fire), the bazaar avenue and the
// upper street with their stalls (bikers, a black SUV), the serpentine down the hill. Phase 2 "the bridge": the
// waterfront (SUVs ram, a roadblock), the bridge over the Bosphorus in its jam — Elliot calls on the trophy phone.
// Phase 3 "the ferry": round to the pier against the clock — the jump onto the leaving ferry.
// D186 (user: "rework the whole chase — its layout, its look"): the road laid out from the user's route reference
// (L08-route) as a driver's road, drawn as its own ribbon with its lanes and kerbs (render3d/ChaseRoad.js), the land
// and the water under it, the houses, the stalls, the trees, the lamps along it, the traffic on it.
// D189 (user: "fewer straights — more smooth, rounded bends; more enemies; fix the things standing in one another;
// work out the surroundings"): the car is driven freely now (systems/Chase.js), so the road is a driver's one — the
// long straights gone: the avenue and the upper street wind in lazy S-bends, the waterfront snakes along the quay,
// the far shore is one long S; only the bridge and the pier run straight (the bridge shorter by a third). Everything
// along it is put by the road's own direction (the lamps' arms, the stalls' fronts — a prop's `yaw`), nothing stands
// in another thing (one register of the pavements' spots), the houses follow the bends in steps; the traffic never
// starts in another car; roadblocks (the agency's cars across a lane, its men in the road) and twice the chasers.
// Fixed data — no randomness at play.

const PI = Math.PI;
const HALF = 180;   // the road's half width (two lanes each way)
const WALK = 90;    // a pavement

// ------------------------------------------------------------------------------------------------ the road ----------
/** A turtle's road: from (x, y) heading h, legs ['S', length] / ['A', radius, degrees (+ right)] / ['M', name]. */
function buildRoad(x, y, h, legs, step = 24) {
  const pts = [[x, y]], marks = {};
  let s = 0;
  for (const leg of legs) {
    if (leg[0] === 'M') { marks[leg[1]] = s; continue; }
    if (leg[0] === 'S') {
      const L = leg[1], n = Math.max(1, Math.ceil(L / step));
      for (let i = 1; i <= n; i++) { x += (Math.cos(h) * L) / n; y += (Math.sin(h) * L) / n; pts.push([Math.round(x * 10) / 10, Math.round(y * 10) / 10]); }
      s += L;
    } else {
      const R = leg[1], th = (leg[2] * PI) / 180, L = R * Math.abs(th), n = Math.max(2, Math.ceil(L / step)), dth = th / n;
      for (let i = 1; i <= n; i++) { const hm = h + dth / 2; x += Math.cos(hm) * R * Math.abs(dth); y += Math.sin(hm) * R * Math.abs(dth); h += dth; pts.push([Math.round(x * 10) / 10, Math.round(y * 10) / 10]); }
      s += L;
    }
  }
  marks.end = s;
  return { pts, marks };
}

const R0 = buildRoad(1100, 6300, -PI / 2, [
  ['M', 'gate'], ['S', 380],
  // the bazaar avenue (north): two lazy S-bends
  ['M', 'avenue'], ['A', 1300, 16], ['A', 1300, -32], ['A', 1300, 16], ['S', 180], ['A', 800, -26], ['A', 800, 52], ['A', 800, -26], ['S', 180],
  ['M', 'corner'], ['A', 560, 90],
  // the upper street (east): the same, tighter
  ['M', 'upper'], ['S', 220], ['A', 1000, 18], ['A', 1000, -36], ['A', 1000, 18], ['S', 180], ['A', 700, -24], ['A', 700, 48], ['A', 700, -24], ['S', 160],
  // the serpentine down the hill: four hairpins
  ['M', 'serp'], ['A', 340, 172], ['S', 260], ['A', 340, -172], ['S', 260], ['A', 340, 172], ['S', 260], ['A', 340, -172],
  // the waterfront (east): it snakes along the quay
  ['M', 'shore'], ['S', 240], ['A', 1100, 15], ['A', 1100, -30], ['A', 1100, 15], ['S', 260], ['A', 1400, -14], ['A', 1400, 28], ['A', 1400, -14], ['S', 300],
  ['M', 'bridge'], ['S', 3800],
  // the far shore: one long S up to the pier
  ['M', 'far'], ['S', 150], ['A', 600, -60], ['S', 220], ['A', 600, 60], ['A', 900, 14], ['A', 900, -14],
  ['M', 'pier'], ['S', 1400],
  ['M', 'jump'], ['S', 330], // (D186: off the pier's end onto the ferry's deck)
]);
const PATH = R0.pts, MK = R0.marks;
const S_AV = MK.avenue, S_CORNER = MK.corner, S_UPPER = MK.upper, S_SERP = MK.serp, S_SHORE = MK.shore, S_BRIDGE = MK.bridge, S_FAR = MK.far, S_PIER = MK.pier, S_JUMP = MK.jump, S_END = MK.end;
const CUM = [0];
for (let i = 1; i < PATH.length; i++) CUM.push(CUM[i - 1] + Math.hypot(PATH[i][0] - PATH[i - 1][0], PATH[i][1] - PATH[i - 1][1]));

/** A point of the road at distance s, offset across it (+ — to the left of the way), its heading. */
function roadAt(s, off = 0) {
  s = Math.max(0, Math.min(CUM[CUM.length - 1], s));
  let lo = 1, hi = CUM.length - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (CUM[m] < s) lo = m + 1; else hi = m; }
  const [ax, ay] = PATH[lo - 1], [bx, by] = PATH[lo], L = CUM[lo] - CUM[lo - 1] || 1, t = (s - CUM[lo - 1]) / L;
  // (the heading across the point's two neighbours: no steps along a bend)
  const p = PATH[Math.max(0, lo - 2)], q = PATH[Math.min(PATH.length - 1, lo + 1)], h = Math.atan2(q[1] - p[1], q[0] - p[0]);
  return { x: ax + (bx - ax) * t + Math.sin(h) * off, y: ay + (by - ay) * t - Math.cos(h) * off, h };
}
/** The nearest distance from (x, y) to the road's middle line (every 2nd point: enough for the 24-unit steps). */
function roadDist(x, y) {
  let best = Infinity;
  for (let i = 0; i < PATH.length; i += 2) { const d = Math.hypot(PATH[i][0] - x, PATH[i][1] - y); if (d < best) best = d; }
  return best;
}
/** A rect's nearest distance to the road (its corners, edges' thirds, centre). */
function rectRoadDist(r) {
  const [x0, y0, x1, y1] = r;
  let best = Infinity;
  for (let i = 0; i <= 3; i++) for (let j = 0; j <= 3; j++) best = Math.min(best, roadDist(x0 + ((x1 - x0) * i) / 3, y0 + ((y1 - y0) * j) / 3));
  return best;
}
/** The road's box between two distances. */
function span(s0, s1) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < PATH.length; i++) if (CUM[i] >= s0 - 1 && CUM[i] <= s1 + 1) { x0 = Math.min(x0, PATH[i][0]); y0 = Math.min(y0, PATH[i][1]); x1 = Math.max(x1, PATH[i][0]); y1 = Math.max(y1, PATH[i][1]); }
  return { x0, y0, x1, y1 };
}

// the water: the Bosphorus south of the waterfront and all round the bridge (the land: zones)
const SHB = span(S_SHORE, S_BRIDGE), SRB = span(S_SERP, S_SHORE), FRB = span(S_FAR, S_PIER);
const P_BR0 = roadAt(S_BRIDGE), P_BR1 = roadAt(S_FAR), P_PIER = roadAt(S_PIER), P_JUMP = roadAt(S_JUMP), P_END = roadAt(S_END);
const SHORE_TOP = SHB.y0 - HALF - WALK - 14;      // the waterfront's paving begins (the hill's grass above)
const COAST_Y = SHB.y1 + HALF + WALK + 150;       // the quay's edge (the promenade between)
const BX0 = P_BR0.x, BX1 = P_BR1.x, BY = P_BR0.y;
const FAR_X1 = P_PIER.x + 260;                    // the far shore ends; the pier runs on over the water
const TOWER = 1050;                               // the bridge's towers from its ends

// ------------------------------------------------------------------------------------------------ the land ----------
// (axis-aligned rooms — the floors; the road's ribbon is drawn over them: render3d/ChaseRoad.js)
const minX = Math.min(...PATH.map((p) => p[0])), minY = Math.min(...PATH.map((p) => p[1])), maxY = Math.max(...PATH.map((p) => p[1]));
const HILL_X0 = Math.round(SRB.x0 - 1050); // (the serpentine and the hill's terraces — on the grass; D190, the visual audit: the
// grass's straight edge against the city's paving stood in view by the hairpins — further west, out of the camera's)
const CITY_Y1 = Math.round(maxY + 620);
const zones = [
  { id: 'city_w', rect: [minX - 900, minY - 900, HILL_X0, CITY_Y1], floor: 'ch_walk', light: 'dark', wallLights: false },
  { id: 'hill', rect: [HILL_X0, minY - 900, BX0, SHORE_TOP], floor: 'rs_lawn', light: 'dark', wallLights: false },
  { id: 'shore', rect: [HILL_X0, SHORE_TOP, BX0, COAST_Y], floor: 'ch_walk', light: 'dark', wallLights: false },
  { id: 'bridge', rect: [BX0, BY - HALF - 40, BX1, BY + HALF + 40], floor: 'ch_bridge', light: 'dark', wallLights: false },
  { id: 'far', rect: [BX1, FRB.y0 - 900, FAR_X1, BY + HALF + 300], floor: 'rs_lawn', light: 'dark', wallLights: false }, // (D200, the audit CH-10: lawns between its houses, not one grey paving)
  { id: 'pier', rect: [FAR_X1, P_PIER.y - HALF - 60, P_JUMP.x + 10, P_PIER.y + HALF + 60], floor: 'ch_deck', light: 'dark', wallLights: false },
];
const openings = [
  { x: HILL_X0, y: (minY + SHORE_TOP) / 2, zones: ['city_w', 'hill'] }, { x: (HILL_X0 + BX0) / 2, y: SHORE_TOP, zones: ['hill', 'shore'] },
  { x: BX0, y: BY, zones: ['shore', 'bridge'] }, { x: BX1, y: BY, zones: ['bridge', 'far'] }, { x: FAR_X1, y: P_PIER.y, zones: ['far', 'pier'] },
];

// ------------------------------------------------------------------------------------------------ the city ----------
const blocks = [], props = [], lights = [];
let seed = 11;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const FACADES = ['ch_facade_w', 'ch_facade_c', 'ch_facade_o', 'ch_facade_w', 'ch_facade_c'];
const houses = [];
const hits = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
const CLEAR = HALF + WALK + 8; // (a house stands this far from the road's middle at least)
const inHouse = (x, y, r = 0) => houses.some((b) => x > b[0] - r && x < b[2] + r && y > b[1] - r && y < b[3] + r);

/**
 * D189: a row of houses along a stretch of the road (any direction — it bends) on one side (+1 — the way's left):
 * axis-aligned boxes stepping along it, each as near the pavement as the bend lets it; different widths / heights /
 * facades / roofs. `low` — the camera's (south) side of a street running east: the road is not hidden behind them.
 */
function housesAlong(s0, s1, side, low = false, depth = 420) {
  for (let s = s0; s < s1; s += 60) {
    const m = roadAt(s), horiz = Math.abs(Math.cos(m.h)) >= Math.abs(Math.sin(m.h));
    const w0 = 220 + Math.floor(rnd() * 240), D = depth - Math.floor(rnd() * 80);
    const h = low ? 70 + Math.floor(rnd() * 24) : 130 + Math.floor(rnd() * 70);
    const st = FACADES[Math.floor(rnd() * FACADES.length)], flat = !low && rnd() < 0.22;
    let done = false;
    for (const w of [w0, 210, 160]) { // (a narrower one fits a gap a wide one does not)
      for (let extra = 0; extra <= 150 && !done; extra += 25) {
        const c = roadAt(s, side * (HALF + WALK + 24 + D / 2 + extra));
        const r = (horiz ? [c.x - w / 2, c.y - D / 2, c.x + w / 2, c.y + D / 2] : [c.x - D / 2, c.y - w / 2, c.x + D / 2, c.y + w / 2]).map(Math.round);
        if (rectRoadDist(r) < CLEAR) continue; // (the bend comes too near: a step back from it)
        if (houses.some((b) => hits(b, [r[0] - 10, r[1] - 10, r[2] + 10, r[3] + 10]))) break; // (a house stands there)
        houses.push(r);
        blocks.push(flat ? { rect: r, h, wall: st, roof: 'flat', top: 'ch_concrete' } : { rect: r, h, wall: st, roof: 'gable', ridge: horiz ? 'x' : 'y', rise: low ? 26 : 40, tiles: 'bz_tiles' });
        done = true;
      }
      if (done) break;
    }
  }
}
// the station behind the start: its gate's pylons either side of the road, its walls, its house (the car tears out)
{
  const [sx, sy] = PATH[0];
  const G = [[sx - 240, sy + 10, sx - 190, sy + 60, 130], [sx + 190, sy + 10, sx + 240, sy + 60, 130], [sx - 540, sy + 20, sx - 240, sy + 50, 80], [sx + 240, sy + 20, sx + 540, sy + 50, 80]];
  for (const [x0, y0, x1, y1, h] of G) { houses.push([x0, y0, x1, y1]); blocks.push({ rect: [x0, y0, x1, y1], h, wall: 'bz_ashlar', roof: 'flat', top: 'cs_stone', lip: false }); }
  houses.push([sx - 380, sy + 120, sx + 380, sy + 400]);
  blocks.push({ rect: [sx - 380, sy + 120, sx + 380, sy + 400], h: 150, wall: 'bz_ashlar', roof: 'gable', ridge: 'x', rise: 44, tiles: 'bz_tiles' });
}
// the avenue (north from the gate): houses both sides; round the corner on its outside; the upper street: both sides,
// low on the camera's (south) side; the waterfront: its north side only (the water south); the far shore: both
housesAlong(60, S_CORNER + 80, 1); housesAlong(60, S_CORNER - 60, -1);
housesAlong(S_CORNER + 80, S_UPPER, 1);
housesAlong(S_UPPER, S_SERP - 40, 1); housesAlong(S_UPPER + 260, S_SERP - 420, -1, true);
housesAlong(S_SHORE + 420, S_BRIDGE - 360, 1, false, 360);
housesAlong(S_FAR + 260, S_PIER - 260, 1, false, 340); housesAlong(S_FAR + 520, S_PIER - 320, -1, true, 300);
// the hill's terraces between the serpentine's legs: low houses where they fit (no road near)
for (let k = 0; k < 70; k++) {
  const x = HILL_X0 + 200 + rnd() * (BX0 - HILL_X0 - 500), y = minY - 600 + rnd() * (SHORE_TOP - minY + 500);
  const w = 200 + rnd() * 160, d = 180 + rnd() * 120, r = [Math.round(x), Math.round(y), Math.round(x + w), Math.round(y + d)];
  if (r[3] > SHORE_TOP - 30 || rectRoadDist(r) < CLEAR + 30 || houses.some((b) => hits([b[0] - 40, b[1] - 40, b[2] + 40, b[3] + 40], r))) continue;
  houses.push(r);
  blocks.push({ rect: r, h: 70 + Math.floor(rnd() * 30), wall: FACADES[k % FACADES.length], roof: 'gable', ridge: w >= d ? 'x' : 'y', rise: 26, tiles: 'bz_tiles' });
}
// the far shore's houses (round its S)
for (let k = 0; k < 30; k++) {
  const x = BX1 + 120 + rnd() * (FAR_X1 - BX1 - 400), y = FRB.y0 - 800 + rnd() * (BY + 200 - FRB.y0 + 800);
  const w = 220 + rnd() * 180, d = 200 + rnd() * 140, r = [Math.round(x), Math.round(y), Math.round(x + w), Math.round(y + d)];
  if (r[3] > BY + HALF + 280 || rectRoadDist(r) < CLEAR + 20 || houses.some((b) => hits([b[0] - 30, b[1] - 30, b[2] + 30, b[3] + 30], r))) continue;
  houses.push(r);
  blocks.push({ rect: r, h: 110 + Math.floor(rnd() * 60), wall: FACADES[(k + 2) % FACADES.length], roof: 'gable', ridge: w >= d ? 'x' : 'y', rise: 34, tiles: 'bz_tiles' });
}
// the bridge's towers (a pair each side, twice), the quay's wall along the promenade
// (D189: slender pylons — the camera-side pair, 88 wide, hid the car's own lanes behind them for a moment)
for (const x of [BX0 + TOWER, BX1 - TOWER]) for (const y of [BY - HALF - 46, BY + HALF + 46]) blocks.push({ rect: [x - 20, y - 26, x + 20, y + 26], h: 340, wall: 'ch_concrete', roof: 'flat', top: 'ch_concrete', lip: false });
blocks.push({ rect: [HILL_X0, COAST_Y - 10, BX0, COAST_Y], h: 10, wall: 'ch_quay', roof: 'flat', top: 'ch_kerb', lip: false });
// the ferry (leaving, its open car deck at the stern towards the pier): the hull and its stepped bow, the deckhouse,
// the bridge storey, the funnel
{
  const fx = P_JUMP.x + 150, fy = P_JUMP.y; // (D186: the car lands on its deck — the jump's end)
  blocks.push(
    { rect: [fx, fy - 270, fx + 1110, fy + 270], h: 34, wall: 'ch_ferry', roof: 'flat', top: 'ch_deck', lip: true },
    { rect: [fx + 1110, fy - 220, fx + 1190, fy + 220], h: 34, wall: 'ch_ferry', roof: 'flat', top: 'ch_deck', lip: true },
    { rect: [fx + 1190, fy - 140, fx + 1250, fy + 140], h: 34, wall: 'ch_ferry', roof: 'flat', top: 'ch_deck', lip: true },
    { rect: [fx + 470, fy - 230, fx + 1070, fy + 230], h: 84, wall: 'ch_facade_w', roof: 'flat', top: 'ch_concrete', lip: true },
    { rect: [fx + 710, fy - 150, fx + 1010, fy + 150], h: 122, wall: 'ch_facade_w', roof: 'flat', top: 'ch_concrete', lip: true },
    { rect: [fx + 840, fy - 40, fx + 910, fy + 40], h: 168, wall: 'ch_quay', roof: 'flat', top: 'ch_concrete', lip: false },
  );
}

// the bridge's parapets (low walls along its edges), the promenade's railing on the water
const walls = [
  { x0: BX0, y0: BY - HALF - 12, x1: BX1, y1: BY - HALF - 12, style: 'parapet', gaps: [] },
  { x0: BX0, y0: BY + HALF + 12, x1: BX1, y1: BY + HALF + 12, style: 'parapet', gaps: [] },
  { x0: HILL_X0, y0: COAST_Y, x1: BX0, y1: COAST_Y, style: 'parapet', gaps: [] },
];

// ------------------------------------------------------------------------------------------------ along the road ----
// D189: one register of what stands by the road — a thing is put only where nothing stands yet (a lamp stood in a
// crate), clear of the houses and of the road itself
const spots = [];
const onLand = (x, y) => zones.some((z) => z.id !== 'bridge' && z.id !== 'pier' && x > z.rect[0] + 10 && x < z.rect[2] - 10 && y > z.rect[1] + 10 && y < z.rect[3] - 10);
/** A prop at the road's distance s, `off` across it (+ left), kept `r` clear of everything put before; `face` — its
 *  front turned to the road's middle (its `yaw`; else upright as it is). → put or not. */
function put(type, s, off, r, face = true, more = null) {
  const p = roadAt(s, off), side = off >= 0 ? 1 : -1;
  if (Math.abs(off) < HALF + 6 || roadDist(p.x, p.y) < HALF + 4 || inHouse(p.x, p.y, r) || !onLand(p.x, p.y)) return false;
  if (spots.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < q.r + r)) return false;
  spots.push({ x: p.x, y: p.y, r });
  const o = { type, x: Math.round(p.x), y: Math.round(p.y) };
  if (face) { o.rot = 0; o.yaw = Math.round((side > 0 ? p.h : p.h + PI) * 1000) / 1000; }
  if (more) Object.assign(o, more);
  props.push(o);
  return true;
}
// the street lights along all of it (both sides in turn), on the bridge on its parapets; their arms over the road
for (let s = 240, k = 0; s < S_JUMP - 60; s += 300, k++) {
  const side = k % 2 ? 1 : -1, onBridge = s > S_BRIDGE - 20 && s < S_FAR + 20, onPier = s > S_PIER + 200;
  if (onBridge || onPier) { const p = roadAt(s, side * (HALF + 4)); props.push({ type: 'street_light', x: Math.round(p.x), y: Math.round(p.y), rot: 0, yaw: Math.round((side > 0 ? p.h : p.h + PI) * 1000) / 1000 }); continue; }
  if (!put('street_light', s, side * (HALF + 30), 26)) put('street_light', s + 40, side * (HALF + 30), 26); // (26: a tree's crown not on its post)
}
// the stalls under their awnings on the avenue's and the upper street's pavements (against the houses), their counters,
// crates and barrels before them; cafe tables, benches, planters between
const AWN = ['ib_awning_red_extended', 'ib_awning_teal_extended', 'ib_awning_sand_extended', 'ib_awning_striped_extended', 'ib_awning_wide_red_extended'];
const GOODS = ['ib_brass_counter', 'ib_carved_counter', 'ib_plain_counter', 'ib_spice_counter'];
/** D200: how far off the road's middle the house face is at s on that side (along the road's normal) — or null. */
const faceAt = (s, side) => { for (let o = HALF + WALK + 8; o < HALF + WALK + 260; o += 4) { const q = roadAt(s, side * o); if (inHouse(q.x, q.y)) return o; } return null; };
for (const [s0, s1, sides] of [[S_AV + 60, S_CORNER - 60, [1, -1]], [S_UPPER + 80, S_SERP - 140, [1]]]) {
  for (let s = s0, k = 0; s < s1; s += 210, k++) {
    for (const side of sides) {
      const kk = k + (side > 0 ? 2 : 0);
      if (kk % 4 === 3) { // a cafe's table and chairs
        if (put('ib_cafe_table', s, side * (HALF + WALK - 34), 14, false)) { put('ib_cafe_chair', s - 25, side * (HALF + WALK - 34), 8); put('ib_cafe_chair', s + 25, side * (HALF + WALK - 34), 8); }
        continue;
      }
      // (D190, the visual audit: a stall only before a house — an awning stood alone on the hill's grass)
      // D200 (the audit CH-06: the awnings hung mid-pavement, ~1 m off the facades): the awning's back on the house's face
      // (found along the road's normal), its counter and goods under it
      const fd = faceAt(s, side);
      if (fd === null || fd > HALF + WALK + 100) continue;
      if (!put(AWN[kk % AWN.length], s, side * (fd - 16), 0, true, { elev: 62 })) continue; // (a canopy overhead: its counter stands under it)
      put(GOODS[kk % GOODS.length], s, side * (fd - 40), 22);
      put(kk % 2 ? 'ib_crate_closed' : 'ib_barrel_closed', s + 46, side * (fd - 36), 12, false);
      if (kk % 3 === 0) put('ib_sack', s - 44, side * (fd - 34), 10, false);
    }
  }
}
for (let s = S_AV + 150, k = 0; s < S_SERP - 100; s += 105, k++) {
  const side = k % 2 ? 1 : -1;
  if (s > S_CORNER - 40 && s < S_UPPER + 40) continue;
  if (k % 5 === 0) put('ib_planter_square', s, side * (HALF + 20), 15, false);
  else if (k % 5 === 2) put('rs_garden_bench', s, side * (HALF + WALK - 30), 24);
  else if (k % 5 === 4) put('ib_planter_round', s, side * (HALF + 18), 12, false);
}
// the waterfront: the promenade on the water's side — benches looking at it, lamps, palms, urns; shrubs and trees on
// the town's; bollards along the kerb where the quay comes near
for (let s = S_SHORE + 120, k = 0; s < S_BRIDGE - 120; s += 120, k++) {
  if (k % 4 === 0) put('rs_garden_bench', s, -(HALF + WALK + 70), 24);
  else if (k % 4 === 1) put('rs_garden_lamp_lit', s, -(HALF + WALK + 110), 10, false);
  else if (k % 4 === 2) put('rs_potted_palm', s, -(HALF + WALK + 40), 16, false);
  else put('rs_stone_urn', s, -(HALF + WALK + 96), 14, false);
  if (k % 3 === 0) put(k % 2 ? 'rs_flowering_shrub_pink' : 'rs_flowering_shrub_ivory', s + 50, HALF + WALK - 36, 22, false);
  if (k % 2 === 0) put('rs_street_bollard', s + 30, -(HALF + 12), 5, false);
}
// D200 (the audit CH-08: the promenade 150–250 of bare paving, one small thing every 120): the quay's iron railing on its
// parapet, lamp posts along the water, a row of olives and cypresses, café tables, boats moored off it
const freeAt = (x, y, r) => !props.some((q) => Math.hypot(q.x - x, q.y - y) < r) && !spots.some((q) => Math.hypot(q.x - x, q.y - y) < q.r + r);
for (let x = HILL_X0 + 36; x < BX0 - 30; x += 72) props.push({ type: 'ib_railing', x: Math.round(x), y: COAST_Y, rot: 0, elev: 30, solid: false });
for (let x = HILL_X0 + 150; x < BX0 - 100; x += 240) if (freeAt(x, COAST_Y - 26, 22)) { props.push({ type: 'rs_garden_lamp_lit', x: Math.round(x), y: COAST_Y - 26 }); spots.push({ x, y: COAST_Y - 26, r: 12 }); }
for (let x = HILL_X0 + 250, k = 0; x < BX0 - 150; x += 200, k++) {
  const y = COAST_Y - 72;
  if (roadDist(x, y) < HALF + WALK + 40 || !freeAt(x, y, 40)) continue;
  props.push({ type: k % 3 ? 'ib_olive' : 'rs_cypress', x: Math.round(x), y }); spots.push({ x, y, r: 30 });
}
for (const x of [HILL_X0 + 1020, HILL_X0 + 2380, HILL_X0 + 3740]) {
  const y = COAST_Y - 118;
  if (roadDist(x, y) < HALF + WALK + 46 || !freeAt(x, y, 50)) continue;
  props.push({ type: 'ib_cafe_table', x: Math.round(x), y }, { type: 'ib_cafe_chair', x: Math.round(x - 24), y, rot: 3 }, { type: 'ib_cafe_chair', x: Math.round(x + 24), y, rot: 1 });
  spots.push({ x, y, r: 40 });
}
[[600, 0.12], [1750, -0.08], [2950, 0.06], [4150, -0.1]].forEach(([dx, yaw]) => props.push({ type: 'mt_boat', x: HILL_X0 + dx, y: COAST_Y + 70, rot: 3, yaw, elev: -16, solid: false }));
// D200 (the audit CH-10: the far shore one grey paving, its edges hard cuts into the water): its quay walls along the
// water (the pier's mouth open), lawns between its houses (its floor: below), a second ring of trees
{
  const Y = BY + HALF + 300, X0 = BX1, X1 = FAR_X1, top = FRB.y0 - 900;
  for (const r of [[X0, Y - 10, X1, Y], [X0, top, X0 + 10, BY - HALF - 40], [X0, BY + HALF + 40, X0 + 10, Y], [X1 - 10, top, X1, P_PIER.y - HALF - 60], [X1 - 10, P_PIER.y + HALF + 60, X1, Y]])
    blocks.push({ rect: r.map(Math.round), h: 10, wall: 'ch_quay', roof: 'flat', top: 'ch_kerb', lip: false });
}
// the hill's trees (cypresses, olives) along the serpentine's edges and in its hairpins, shrubs under them
const TREES = ['rs_cypress', 'ib_olive', 'ib_citrus', 'rs_cypress', 'rs_ornamental_tree'];
for (let s = S_SERP - 200, k = 0; s < S_SHORE + 360; s += 120, k++) {
  for (const side of [-1, 1]) {
    const off = side * (HALF + WALK + 60 + ((k * 7 + (side > 0 ? 3 : 0)) % 4) * 34);
    put(TREES[(k + (side > 0 ? 1 : 3)) % TREES.length], s, off, 30, false);
    if (k % 3 === 1) put('ib_shrub_round', s + 60, side * (HALF + WALK + 26), 18, false);
  }
}
// the far shore's trees and shrubs; a dumpster or two behind its pavements
for (let s = S_FAR + 60, k = 0; s < S_PIER - 40; s += 130, k++) {
  for (const side of [-1, 1]) {
    put(TREES[(k + (side > 0 ? 0 : 2)) % TREES.length], s, side * (HALF + WALK + 64 + (k % 3) * 30), 30, false);
    if (k % 4 === 2) put('rs_dumpster_closed', s + 60, side * (HALF + WALK - 30), 30);
  }
}
// (D200, the audit CH-10: a second ring of the far shore's trees, further from the road)
for (let s = S_FAR + 120, k = 0; s < S_PIER - 80; s += 150, k++) for (const side of [-1, 1]) put(TREES[(k + (side > 0 ? 1 : 3)) % TREES.length], s, side * (HALF + WALK + 210 + (k % 2) * 70), 30, false);
// the hill's groves away from the road (seen from it): olives, citrus, a cypress now and then
for (let k = 0; k < 420; k++) {
  const s = S_SERP - 400 + rnd() * (S_SHORE + 500 - S_SERP + 400), off = (rnd() < 0.5 ? -1 : 1) * (HALF + WALK + 130 + rnd() * 520);
  const p = roadAt(s, off);
  if (roadDist(p.x, p.y) < HALF + WALK + 110 || p.x < HILL_X0 + 40 || p.y > SHORE_TOP - 40) continue;
  put(k % 7 === 0 ? 'rs_cypress' : k % 3 ? 'ib_olive' : 'ib_citrus', s, off, 46, false);
}
// the city's own trees in the gaps between the houses and the pavements (the bends leave room)
for (let s = S_AV + 100, k = 0; s < S_SERP - 200; s += 170, k++) for (const side of [-1, 1]) put(k % 3 ? 'rs_ornamental_tree' : 'ib_citrus', s, side * (HALF + WALK + 44), 34, false);

// ------------------------------------------------------------------------------------------------ the traffic -------
// (systems/Chase.js: { s, d (across: + left — the oncoming half), v (units/s along the road; − oncoming), kind, look,
//   turn (parked askew: rad) })
// traffic keeps right: our way on the right half (d < 0), the oncoming on the left (d > 0); parked by the kerbs
const LOOKS = { sedan: ['marseille_l01/dark_gray_sedan', 'marseille_l01/black_sedan', 'marseille_l01/silver_sedan', 'europe_l05/sedan_burgundy_lights_on'],
  hatch: ['marseille_l01/silver_hatchback', 'marseille_l01/red_compact'], wagon: ['marseille_l01/blue_wagon'], van: ['marseille_l01/white_van', 'istanbul_l07/van_white_off'] };
// D216 (user: "in a crash the corners go into the other cars"): each look's own footprint [length, width] — its body as
// drawn (render3d/officeBuilds.js `hull`: the atlas' size × the plan of data/vehicleHulls.js), the collision's box
const LOOK_SIZE = {
  'marseille_l01/dark_gray_sedan': [140, 52], 'marseille_l01/black_sedan': [143, 54], 'marseille_l01/silver_sedan': [145, 53],
  'europe_l05/sedan_burgundy_lights_on': [150, 57], 'marseille_l01/silver_hatchback': [122, 50], 'marseille_l01/red_compact': [116, 49],
  'marseille_l01/blue_wagon': [143, 53], 'marseille_l01/white_van': [162, 61], 'istanbul_l07/van_white_off': [159, 60],
};
const KINDS = ['sedan', 'hatch', 'sedan', 'wagon', 'van', 'sedan', 'hatch'];
const traffic = [];
let carN = 0;
/** A car on the road — only where none stands yet (D189: they began in one another). */
const car = (s, d, v, k, more = null) => {
  if (traffic.some((t) => Math.abs(t.s - s) < 190 && Math.abs(t.d - d) < 62)) return false;
  // (QA D190: a phase's restart point — the car put in our lane at 260: nothing in that lane right ahead, no oncoming
  // car on the road's middle there)
  if (!more && [S_SHORE, S_FAR].some((st) => s > st - 200 && s < st + 900 && d > -110 && d < 80)) return false;
  // D190 (user: "very hard — 60 % less traffic"): two of every five of the road's own cars stay (the roadblocks' all)
  if (!more && (carN++ % 5) % 3 !== 0) return false;
  const kind = (more && more.kind) || KINDS[k % KINDS.length], L = LOOKS[kind];
  const t = { s: Math.round(s), d, v, kind, look: L[k % L.length], ...(more || {}) };
  if (LOOK_SIZE[t.look]) t.size = LOOK_SIZE[t.look];
  traffic.push(t);
  return true;
};
const BLOCK_LOOK = 'marseille_l01/black_sedan'; // (D200, the audit CH-11: the Istanbul atlas' one read blue-grey and coarse)
// D189: the roadblocks — the agency's black cars askew across the lanes (a gap left to thread), its men in the road
const roadblocks = [S_UPPER + 1900, S_SHORE + 1750, S_FAR + 820];
for (const s of roadblocks) {
  // (QA D190: the gap between them ~110 wide — the car is 58; it was ~80: a clean pass 30 units of the road's width)
  car(s, -130, 0, 0, { kind: 'sedan', look: BLOCK_LOOK, turn: 0.8 });
  car(s + 30, 126, 0, 0, { kind: 'sedan', look: BLOCK_LOOK, turn: -0.85 });
}
// the city: parked by the kerbs (the right one mostly), going our way slower, oncoming
for (let s = 760, k = 0; s < S_SERP - 200; s += 400, k++) {
  if (k % 3 !== 1) car(s, k % 5 === 0 ? 150 : -150, 0, k);
  if (k % 2 === 0) car(s + 180, -62, 150 + (k % 3) * 25, k + 3);
  if (k % 3 === 2) car(s + 300, 66 + (k % 2) * 60, -230, k + 5);
}
// the serpentine: an oncoming car in a hairpin now and then, a slow one going down
for (let s = S_SERP + 400, k = 0; s < S_SHORE - 200; s += 720, k++) car(s, k % 2 ? 70 : -64, k % 2 ? -200 : 140, k + 1);
// the waterfront: busy both ways
for (let s = S_SHORE + 420, k = 0; s < S_BRIDGE - 200; s += 340, k++) car(s, [-62, -128, 64, 126][k % 4], [190, 170, -250, -220][k % 4], k + 2);
// the bridge's jam: our way stands still in rows (gaps to weave through), the oncoming crawls; the gap between them
for (let s = S_BRIDGE + 380, k = 0; s < S_FAR - 300; s += 230, k++) {
  if (k % 4 !== 3) car(s, -128, k % 7 === 0 ? 30 : 0, k);
  if (k % 5 === 1 || k % 5 === 3) car(s + 90, -62, 0, k + 2);
  if (k % 6 === 2) car(s + 40, 64, -90, k + 4);
  if (k % 3 === 0) car(s + 140, 128, -60, k + 1);
}
// the far shore: a few parked, one coming
for (let s = S_FAR + 320, k = 0; s < S_PIER - 200; s += 430, k++) { car(s, k % 2 ? 150 : -150, 0, k + 1); if (k % 2) car(s + 200, 66, -210, k + 3); }
// D205 (user: "a fifth less traffic"): every fifth of the road's cars gone (the roadblocks' cars kept)
{ let k = 0; const kept = traffic.filter((t) => t.look === BLOCK_LOOK || ++k % 5 !== 0); traffic.length = 0; traffic.push(...kept); }
traffic.sort((a, b) => a.s - b.s);
// D186: the bazaar's things in the lanes — crates, barrels, the fruit stalls' boxes (knocked flying: systems/Chase.js);
// D189: cones before the roadblocks
const debris = [];
const thing = (s, d, kind, rot = 0) => {
  if (traffic.some((t) => Math.abs(t.s - s) < (t.turn ? 130 : 120) && Math.abs(t.d - d) < (t.turn ? 110 : 62)) || debris.some((o) => Math.abs(o.s - s) < 30 && Math.abs(o.d - d) < 30)) return; // (a roadblock's car stands askew: wider)
  debris.push({ s: Math.round(s), d, kind, rot });
};
for (const [s0, s1] of [[S_AV + 120, S_CORNER - 80], [S_UPPER + 60, S_SERP - 120]]) {
  for (let s = s0, k = 0; s < s1; s += 150, k++) {
    const side = k % 2 ? 1 : -1, d = side * (k % 3 === 0 ? 40 : 108), kind = ['crate', 'barrel', 'fruit', 'crate', 'barrel'][k % 5];
    thing(s, d, kind, (k * 0.7) % 1.5);
    if (k % 2 === 0) thing(s + 34, d + side * 34, kind === 'fruit' ? 'fruit' : 'crate', 0.3);
  }
}
for (const s of roadblocks) for (const d of [-150, -75, 0, 75, 150]) thing(s - 150, d, 'cone');
debris.sort((a, b) => a.s - b.s);

// ------------------------------------------------------------------------------------------------ the men -----------
// the station's tactical agents at its gate — they fire as the car tears out; D189: the roadblocks' men in the road
// (run down or shot)
const men = [];
const man = (s, off, back = false) => { const p = roadAt(s, off); men.push({ type: 'tacticalAgent', x: Math.round(p.x), y: Math.round(p.y), angle: back ? p.h + PI : p.h }); };
man(360, HALF + 80, true); man(470, -(HALF + 80), true);
for (const s of roadblocks) { man(s + 20, -30, true); man(s + 50, 40, true); } // (two each: a man on foot costs the frame ~8 thousand triangles)

// ------------------------------------------------------------------------------------------------ the level ---------
export const CHASE = {
  id: 'chase',
  nameKey: 'level.chase.name',
  descKey: 'level.chase.desc',
  location: 'istanbul',
  requires: 'station', // (D185: after level 7 — the station's gate is where it starts)
  preview: 'assets/ui/previews/chase.webp',
  width: Math.ceil(Math.max(...PATH.map((p) => p[0])) + 2400),
  height: Math.ceil(Math.max(CITY_Y1, COAST_Y) + 300),
  wallHeight: 96,
  wallThickness: 20,
  outdoor: true,
  outside: 'ch_water', // (the Bosphorus round the bridge and under the pier)
  noXray: true,        // D189 (user): no X-ray silhouette of the hero through the car
  playerSpawn: { x: PATH[0][0], y: PATH[0][1], angle: -PI / 2 }, // in Lyra's car at the station's gate
  menuModes: ['mission'],
  modes: { mission: {} },
  // D189 (user): the gun in his hands never runs dry here (the HUD's ∞; the magazine still reloads), the grenades are
  // counted — all three from the start (and again at a restart)
  loadout: { weapons: ['pistol', 'rifle'], equip: 'rifle', grenades: { frag: 3 }, infiniteAmmo: true, fullGrenades: true },
  enemyTypes: ['biker', 'suvGunner', 'tacticalAgent'],
  sounds: ['engine'], // D196: the car's engine (data/sounds.js ENGINE)
  // D189 (user: "a realistic tone and light"): the last hour of the day over the Bosphorus — a low warm sun from the
  // south-west, long soft shadows, the sky's blue in them; the lamps are coming on but do not light the road yet
  // D199 (user: the light by the time of the story — night darker, dusk / sunset a little darker and warm, rain darker; indoors the lamps keep theirs, the rest darker): dusk — the sun low and orange, the sky going blue
  // D200 (the audit CH-04 / the story: Lyra picks Kane up at the residence by night — the chase is the blue hour after it,
  // the reference L08 too): the sky deep blue, the last warm light low on the horizon, the lamps and the head lights lit
  lighting: { hemi: 0.72, key: 0.5, exposure: 1.08, sky: 0x6c7fb0, ground: 0x3a3440, sun: 0xffb07a, background: 0x141c30, sunDir: [-560, 200, 340] },
  chase: {
    path: PATH,
    half: HALF, walk: WALK,
    lane: 110,                 // the chasers come in this far off the road's middle
    bridge: [S_BRIDGE, S_FAR], // (the road's ribbon: its deck there; the water's edges round it)
    noWalk: [[S_BRIDGE - 20, S_FAR + 20], [S_PIER + 60, S_END + 40]], // (no pavements on the bridge, on the pier)
    noRoad: [[S_JUMP + 4, S_END + 40]], // (the jump: over the water onto the ferry)
    slow: roadblocks.map((s) => [s, 250]), // QA D190: the driver's foot slows for the roadblocks (systems/Chase.js _autoSpeed)
    rails: [[S_SERP - 60, S_SHORE + 200]], // D189: guard rails along the serpentine's edges (render3d/ChaseRoad.js)
    jump: [S_JUMP, S_END, 34, 70],     // D186: the jump — from s, to s, the ferry's deck's height, the arc's height
    debris,
    span: { x0: BX0, x1: BX1, y: BY, towers: [BX0 + TOWER, BX1 - TOWER], side: HALF + 46, top: 340 }, // the bridge's cables (render3d/ChaseRoad.js)
    suv: 'europe_l05/suv_green_lights_on',
    lampK: 0.8,                // (the cars' head lights on the road — D200: lit, the blue hour; render3d/ChaseVehicles.js)
    traffic,
    // D189: twice the chasers (28 — they were 15)
    spawns: [
      { at: 560, type: 'biker', vehicle: 'bike', count: 2, gap: 40, side: 1 },
      { at: S_AV + 1300, type: 'suvGunner', vehicle: 'suv', gap: 90, side: -1 },
      { at: S_AV + 2500, type: 'biker', vehicle: 'bike', count: 2, gap: -20, side: -1 },
      { at: S_UPPER + 300, type: 'suvGunner', vehicle: 'suv', gap: 70, side: 1 },
      { at: S_UPPER + 1500, type: 'biker', vehicle: 'bike', count: 3, gap: 30, side: 1 },
      { at: S_SERP + 700, type: 'suvGunner', vehicle: 'suv', gap: 80, side: -1 },
      { at: S_SERP + 2600, type: 'biker', vehicle: 'bike', count: 2, gap: 40, side: 1 },
      // (D205, user: "the SUVs' men a third fewer (−35 %), the bikes +15 %": SUVs 9 → 6, bikes 16 → 18)
      { at: S_SHORE + 200, type: 'suvGunner', vehicle: 'suv', gap: 70, side: 1 },
      { at: S_SHORE + 1400, type: 'biker', vehicle: 'bike', count: 2, gap: 30, side: -1 },
      { at: S_SHORE + 2500, type: 'biker', vehicle: 'bike', count: 2, gap: 30, side: -1 },
      // (D204, user: "a quarter fewer at the end — so many shots, yet the car never blows up": 11 riders from the bridge on → 8)
      { at: S_BRIDGE + 300, type: 'biker', vehicle: 'bike', count: 2, gap: 50, side: 1 },
      { at: S_BRIDGE + 1500, type: 'suvGunner', vehicle: 'suv', gap: 80, side: -1 },
      { at: S_BRIDGE + 2700, type: 'biker', vehicle: 'bike', count: 2, gap: 20, side: 1 },
      { at: S_FAR + 100, type: 'suvGunner', vehicle: 'suv', gap: 60, side: 1 },
      { at: S_FAR + 1200, type: 'biker', vehicle: 'bike', gap: 30, side: -1 },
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
  enemies: men,
  noBodies: true, // D204 (user: no "body found" in the chase)
  pickups: [],
  objectives: [
    // (`keys` — the PC's driving keys shown with the first one: the HUD's chips)
    { id: 'city', type: 'drive', from: 0, until: S_SHORE, textKey: 'obj.ch.city', done: 'cityDone', keys: ['A', 'D', 'W', 'S', 'SHIFT', 'key.space'] }, // (D190: the wheel first — she has the pedals)
    { id: 'bridge', type: 'drive', from: S_SHORE, until: S_FAR, calls: [[S_BRIDGE + 600, 'ch.elliot']], textKey: 'obj.ch.bridge', done: 'bridgeDone' }, // (D199: no words about the SUVs)
    { id: 'ferry', type: 'drive', from: S_FAR, until: S_END, timer: 36, timerFail: 'ferryMissed', textKey: 'obj.ch.ferry', done: 'ferryDone', startDialogue: 'ch.ferry' },
    { id: 'exit', textKey: 'obj.ch.jump', target: 'exit', startDialogue: 'ch.jump' },
  ],
  exit: { rect: [P_END.x - 70, P_END.y - HALF, P_END.x + 250, P_END.y + HALF], x: P_END.x + 60, y: P_END.y }, // (D186: on the ferry — after the jump; D189: its roll-out too)
};
export const CHASE_LENGTH = S_END;
// D205 (user: "make the posts knockable"): the pavements' lamp posts and bollards — knocked down by the car (systems/Chase.js);
// drawn standing or lying by render3d/ChasePosts.js (not in the level's merged picture), their light with them
const KNOCK = new Set(['street_light', 'rs_garden_lamp_lit', 'rs_street_bollard']);
CHASE.props = CHASE.props.map((p) => (KNOCK.has(p.type) ? { ...p, knock: true, drawn: false, lit: false } : p));
