// D177 — Istanbul, level 8 "Bosphorus chase" (STORY_DESIGN_D133.md §6). Lyra drives, Kane shoots (systems/Chase.js);
// the car's health is his. Phase 1 "the city": out of the station's gate (its agents fire), the bazaar avenue and the
// upper street with their stalls (bikers, a black SUV), the serpentine down the hill. Phase 2 "the bridge": the
// waterfront (SUVs ram), the bridge over the Bosphorus in its jam — Elliot calls on the trophy phone. Phase 3 "the
// ferry": round to the pier against the clock — the jump onto the leaving ferry.
// D186 (user: "rework the whole chase — its layout, its look; it must play no worse than the popular browser racers"):
// the road laid out from the user's route reference (L08-route) as a driver's road — straights joined by curves (a
// turtle's legs below: straight / arc), the serpentine's four hairpins, the long bridge; drawn as its own ribbon with
// its lanes and kerbs (render3d/ChaseRoad.js), the land and the water under it; the houses along the straight streets,
// the stalls, the trees on the hill, the lamps along all of it; the traffic on it (parked, going our way, oncoming,
// the bridge's jam) — driven / knocked by the physics (systems/Chase.js). Fixed data — no randomness at play.

const PI = Math.PI;
const HALF = 180;   // the road's half width (two lanes each way)
const WALK = 90;    // a pavement

// ------------------------------------------------------------------------------------------------ the road ----------
/** A turtle's road: from (x, y) heading h, legs ['S', length] / ['A', radius, degrees (+ right)] / ['M', name]. */
function buildRoad(x, y, h, legs, step = 24) {
  const pts = [[x, y]], marks = {}, straights = [];
  let s = 0;
  for (const leg of legs) {
    if (leg[0] === 'M') { marks[leg[1]] = s; continue; }
    if (leg[0] === 'S') {
      const L = leg[1], n = Math.max(1, Math.ceil(L / step)), x0 = x, y0 = y;
      for (let i = 1; i <= n; i++) { x += (Math.cos(h) * L) / n; y += (Math.sin(h) * L) / n; pts.push([Math.round(x * 10) / 10, Math.round(y * 10) / 10]); }
      straights.push({ x0, y0, x1: x, y1: y, h, s0: s, s1: s + L, name: leg[2] || '' });
      s += L;
    } else {
      const R = leg[1], th = (leg[2] * PI) / 180, L = R * Math.abs(th), n = Math.max(2, Math.ceil(L / step)), dth = th / n;
      for (let i = 1; i <= n; i++) { const hm = h + dth / 2; x += Math.cos(hm) * R * Math.abs(dth); y += Math.sin(hm) * R * Math.abs(dth); h += dth; pts.push([Math.round(x * 10) / 10, Math.round(y * 10) / 10]); }
      s += L;
    }
  }
  marks.end = s;
  return { pts, marks, straights, end: [x, y, h] };
}

const R0 = buildRoad(800, 5600, -PI / 2, [
  ['M', 'gate'], ['S', 600, 'gate'],
  ['S', 2400, 'avenue'], ['A', 520, 90],
  ['M', 'upper'], ['S', 2200, 'upper'],
  ['M', 'serp'], ['A', 360, 170], ['S', 520], ['A', 360, -170], ['S', 520], ['A', 360, 170], ['S', 520], ['A', 360, -170],
  ['M', 'shore'], ['S', 300], ['A', 900, -10], ['A', 900, 10], ['S', 3000, 'shore'],
  ['M', 'bridge'], ['S', 6400, 'bridge'],
  ['M', 'far'], ['A', 520, -90], ['S', 520], ['A', 520, 90],
  ['M', 'pier'], ['S', 1700, 'pier'],
  ['M', 'jump'], ['S', 330, 'jump'], // (D186: off the pier's end onto the ferry's deck)
]);
const PATH = R0.pts, MK = R0.marks;
const S_SERP = MK.serp, S_SHORE = MK.shore, S_BRIDGE = MK.bridge, S_FAR = MK.far, S_PIER = MK.pier, S_JUMP = MK.jump, S_END = MK.end;
const ST = Object.fromEntries(R0.straights.filter((q) => q.name).map((q) => [q.name, q])); // (the named straights)

/** A point of the road at distance s, offset across it (+ — to the left of the way), its heading. */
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
/** The nearest distance from (x, y) to the road's middle line (every 4th point: enough for the 24-unit steps). */
function roadDist(x, y) {
  let best = Infinity;
  for (let i = 0; i < PATH.length; i += 2) { const d = Math.hypot(PATH[i][0] - x, PATH[i][1] - y); if (d < best) best = d; }
  return best;
}
/** A rect's nearest distance to the road (its corners, edges' middles, centre). */
function rectRoadDist(r) {
  const [x0, y0, x1, y1] = r, xm = (x0 + x1) / 2, ym = (y0 + y1) / 2;
  return Math.min(...[[x0, y0], [x1, y0], [x0, y1], [x1, y1], [xm, y0], [xm, y1], [x0, ym], [x1, ym], [xm, ym]].map(([x, y]) => roadDist(x, y)));
}

// the water: the Bosphorus south of the waterfront and all round the bridge (the land: zones)
const SH = ST.shore, BR = ST.bridge, PR = ST.pier, JP = ST.jump;
const SHORE_Y = SH.y0;                       // the waterfront road's line (east–west)
const COAST_Y = SHORE_Y + HALF + WALK + 150; // the quay's edge (the promenade between)
const BX0 = BR.x0, BX1 = BR.x1, BY = BR.y0;
const FAR_X1 = PR.x0 + 260;                  // the far shore ends; the pier runs on over the water

// ------------------------------------------------------------------------------------------------ the land ----------
// (axis-aligned rooms — the floors; the road's ribbon is drawn over them: render3d/ChaseRoad.js)
const minX = Math.min(...PATH.map((p) => p[0])), minY = Math.min(...PATH.map((p) => p[1]));
const HILL_X0 = ST.upper.x1 - 900; // (the serpentine's western legs on the hill too)
const zones = [
  { id: 'city_w', rect: [minX - 900, minY - 900, HILL_X0, 6200], floor: 'ch_walk', light: 'dark', wallLights: false },
  { id: 'hill', rect: [HILL_X0, minY - 900, BX0, SHORE_Y - HALF - WALK], floor: 'rs_lawn', light: 'dark', wallLights: false },
  { id: 'shore', rect: [HILL_X0, SHORE_Y - HALF - WALK, BX0, COAST_Y], floor: 'ch_walk', light: 'dark', wallLights: false },
  { id: 'bridge', rect: [BX0, BY - HALF - 40, BX1, BY + HALF + 40], floor: 'ch_bridge', light: 'dark', wallLights: false },
  { id: 'far', rect: [BX1, Math.min(PR.y0, BY) - 900, FAR_X1, BY + HALF + 300], floor: 'ch_walk', light: 'dark', wallLights: false },
  { id: 'pier', rect: [FAR_X1, PR.y0 - HALF - 60, PR.x1 + 10, PR.y0 + HALF + 60], floor: 'ch_deck', light: 'dark', wallLights: false },
];
const openings = [
  { x: HILL_X0, y: (minY + SHORE_Y) / 2, zones: ['city_w', 'hill'] }, { x: (HILL_X0 + BX0) / 2, y: SHORE_Y - HALF - WALK, zones: ['hill', 'shore'] },
  { x: BX0, y: BY, zones: ['shore', 'bridge'] }, { x: BX1, y: BY, zones: ['bridge', 'far'] }, { x: FAR_X1, y: PR.y0, zones: ['far', 'pier'] },
];

// ------------------------------------------------------------------------------------------------ the city ----------
const blocks = [], props = [], lights = [];
let seed = 11;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const FACADES = ['ch_facade_w', 'ch_facade_c', 'ch_facade_o', 'ch_facade_w', 'ch_facade_c'];
const houses = [];
const hits = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
const CLEAR = HALF + WALK + 8; // (a house stands this far from the road's middle at least)

/** A row of houses along a straight (axis-aligned) on one side: different widths / heights / facades / roofs. */
function rowOf(q, side, low = false, depth = 420) {
  const horiz = Math.abs(Math.sin(q.h)) < 0.01, dir = horiz ? Math.sign(Math.cos(q.h)) : Math.sign(Math.sin(q.h));
  const along0 = horiz ? Math.min(q.x0, q.x1) : Math.min(q.y0, q.y1), along1 = horiz ? Math.max(q.x0, q.x1) : Math.max(q.y0, q.y1);
  // the side's outward direction (side +1 — the way's left: north of an eastward street, west of a northward one)
  const nx = Math.sin(q.h) * side, ny = -Math.cos(q.h) * side;
  const line = horiz ? q.y0 : q.x0, edge = line + (horiz ? ny : nx) * (HALF + WALK + 22);
  let a = along0;
  while (a < along1 - 80) {
    const w = 220 + Math.floor(rnd() * 260), a1 = Math.min(along1, a + w);
    const D = depth - Math.floor(rnd() * 80), h = low ? 70 + Math.floor(rnd() * 24) : 130 + Math.floor(rnd() * 70);
    const o = horiz ? ny : nx;
    const r = horiz ? [a, o < 0 ? edge - D : edge, a1, o < 0 ? edge : edge + D] : [o < 0 ? edge - D : edge, a, o < 0 ? edge : edge + D, a1];
    const a0 = a;
    a = a1 + 8 + Math.floor(rnd() * 16);
    if (a1 - a0 < 120) continue;
    if (rectRoadDist(r) < CLEAR || houses.some((b) => hits(b, r))) continue;
    houses.push(r);
    const st = FACADES[Math.floor(rnd() * FACADES.length)], flat = !low && rnd() < 0.22;
    blocks.push(flat ? { rect: r, h, wall: st, roof: 'flat', top: 'ch_concrete' } : { rect: r, h, wall: st, roof: 'gable', ridge: horiz ? 'x' : 'y', rise: low ? 26 : 40, tiles: 'bz_tiles' });
    void dir;
  }
}
// the avenue (north from the gate): houses both sides; the upper street: both sides, low on the camera's (south)
// side; the waterfront: its north side only (the water south); the far shore: round the curves
rowOf(ST.avenue, 1); rowOf(ST.avenue, -1);
rowOf(ST.upper, 1); rowOf(ST.upper, -1, true);
rowOf(ST.shore, 1);
// the hill's terraces between the serpentine's legs: low houses where they fit (no road near)
for (let k = 0; k < 40; k++) {
  const x = HILL_X0 + 300 + rnd() * (BX0 - HILL_X0 - 600), y = minY - 600 + rnd() * (SHORE_Y - minY);
  const w = 200 + rnd() * 160, d = 180 + rnd() * 120, r = [Math.round(x), Math.round(y), Math.round(x + w), Math.round(y + d)];
  if (r[3] > SHORE_Y - HALF - WALK - 30 || rectRoadDist(r) < CLEAR + 30 || houses.some((b) => hits([b[0] - 40, b[1] - 40, b[2] + 40, b[3] + 40], r))) continue;
  houses.push(r);
  blocks.push({ rect: r, h: 70 + Math.floor(rnd() * 30), wall: FACADES[k % FACADES.length], roof: 'gable', ridge: w >= d ? 'x' : 'y', rise: 26, tiles: 'bz_tiles' });
}
// the far shore's houses (north of the bridge's end, round the curves)
for (let k = 0; k < 24; k++) {
  const x = BX1 + 120 + rnd() * (FAR_X1 - BX1 - 400), y = Math.min(PR.y0, BY) - 820 + rnd() * 1300;
  const w = 220 + rnd() * 180, d = 200 + rnd() * 140, r = [Math.round(x), Math.round(y), Math.round(x + w), Math.round(y + d)];
  if (r[3] > BY + HALF + 280 || rectRoadDist(r) < CLEAR + 20 || houses.some((b) => hits([b[0] - 30, b[1] - 30, b[2] + 30, b[3] + 30], r))) continue;
  houses.push(r);
  blocks.push({ rect: r, h: 110 + Math.floor(rnd() * 60), wall: FACADES[(k + 2) % FACADES.length], roof: 'gable', ridge: w >= d ? 'x' : 'y', rise: 34, tiles: 'bz_tiles' });
}
// the station behind the start: its gate's pylons either side of the road, its walls, its house (the car tears out)
{
  const [sx, sy] = PATH[0];
  blocks.push(
    { rect: [sx - 240, sy + 10, sx - 190, sy + 60], h: 130, wall: 'bz_ashlar', roof: 'flat', top: 'cs_stone', lip: false },
    { rect: [sx + 190, sy + 10, sx + 240, sy + 60], h: 130, wall: 'bz_ashlar', roof: 'flat', top: 'cs_stone', lip: false },
    { rect: [sx - 540, sy + 20, sx - 240, sy + 50], h: 80, wall: 'bz_ashlar', roof: 'flat', top: 'cs_stone', lip: false },
    { rect: [sx + 240, sy + 20, sx + 540, sy + 50], h: 80, wall: 'bz_ashlar', roof: 'flat', top: 'cs_stone', lip: false },
    { rect: [sx - 380, sy + 120, sx + 380, sy + 400], h: 150, wall: 'bz_ashlar', roof: 'gable', ridge: 'x', rise: 44, tiles: 'bz_tiles' },
  );
}
// the bridge's towers (a pair each side, twice), the quay's wall along the promenade, the pier's end
for (const x of [BX0 + 1700, BX1 - 1700]) for (const y of [BY - HALF - 46, BY + HALF + 46]) blocks.push({ rect: [x - 44, y - 44, x + 44, y + 44], h: 340, wall: 'ch_concrete', roof: 'flat', top: 'ch_concrete', lip: false });
blocks.push({ rect: [HILL_X0, COAST_Y - 10, BX0, COAST_Y], h: 10, wall: 'ch_quay', roof: 'flat', top: 'ch_kerb', lip: false });
// the ferry (leaving, its open car deck at the stern towards the pier): the hull and its stepped bow, the deckhouse,
// the bridge storey, the funnel
{
  const fx = PR.x1 + 150, fy = PR.y0; // (D186: the car lands on its deck — the jump's end)
  blocks.push(
    { rect: [fx, fy - 270, fx + 1110, fy + 270], h: 34, wall: 'ch_ferry', roof: 'flat', top: 'ch_deck', lip: true },
    { rect: [fx + 1110, fy - 220, fx + 1190, fy + 220], h: 34, wall: 'ch_ferry', roof: 'flat', top: 'ch_deck', lip: true },
    { rect: [fx + 1190, fy - 140, fx + 1250, fy + 140], h: 34, wall: 'ch_ferry', roof: 'flat', top: 'ch_deck', lip: true },
    { rect: [fx + 370, fy - 230, fx + 1070, fy + 230], h: 84, wall: 'ch_facade_w', roof: 'flat', top: 'ch_concrete', lip: true },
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
// the stalls under their awnings on the avenue's and the upper street's pavements; crates, barrels between them
const AWN = ['ib_awning_red_extended', 'ib_awning_teal_extended', 'ib_awning_sand_extended', 'ib_awning_striped_extended', 'ib_awning_wide_red_extended'];
const GOODS = ['ib_brass_counter', 'ib_carved_counter', 'ib_plain_counter', 'ib_spice_counter'];
for (const [name, sides] of [['avenue', [1, -1]], ['upper', [1]]]) {
  const q = ST[name];
  for (let s = q.s0 + 260, k = 0; s < q.s1 - 160; s += 250, k++) {
    for (const side of sides) {
      const p = roadAt(s, side * (HALF + WALK - 16)), rot = quarter(p.h, side);
      props.push({ type: AWN[(k + (side > 0 ? 2 : 0)) % AWN.length], x: Math.round(p.x), y: Math.round(p.y), rot, elev: 62 });
      const g = roadAt(s + 30, side * (HALF + WALK - 46));
      if (k % 2 === 0) props.push({ type: GOODS[(k / 2 + (side > 0 ? 1 : 0)) % GOODS.length], x: Math.round(g.x), y: Math.round(g.y), rot });
      else props.push({ type: k % 4 === 1 ? 'ib_crate_closed' : 'ib_barrel_closed', x: Math.round(g.x), y: Math.round(g.y) });
    }
  }
}
/** The quarter turn whose front (0 south, 1 west, 2 north, 3 east) looks from the road's `side` back to its middle. */
function quarter(h, side) {
  const dx = -Math.sin(h) * side, dy = Math.cos(h) * side;
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 3 : 1) : (dy > 0 ? 0 : 2);
}
// the street lights along all of it (both sides in turn), on the bridge on its parapets; their arms over the road
for (let s = 300, k = 0; s < S_END - 100; s += 330, k++) {
  const side = k % 2 ? 1 : -1, onBridge = s > S_BRIDGE && s < S_FAR;
  const p = roadAt(s, side * (onBridge ? HALF + 4 : HALF + 34));
  if (!onBridge && (houses.some((b) => p.x > b[0] - 12 && p.x < b[2] + 12 && p.y > b[1] - 12 && p.y < b[3] + 12) || roadDist(p.x, p.y) < HALF + 20)) continue;
  const rot = quarter(p.h, side), yaw = Math.atan2(Math.sin(-(p.h + (side > 0 ? -PI / 2 : PI / 2)) - (-(rot * PI) / 2)), 1) * 0; // (the quarter turn; a curve's lamps lean on it)
  props.push({ type: 'street_light', x: Math.round(p.x), y: Math.round(p.y), rot, yaw });
}
// the hill's trees (cypresses, olives) along the serpentine's outer edges and in its hairpins; the far shore's
const TREES = ['rs_cypress', 'ib_olive', 'ib_citrus', 'rs_cypress', 'rs_ornamental_tree'];
for (let s = S_SERP + 100, k = 0; s < S_SHORE + 200; s += 140, k++) {
  for (const side of [-1, 1]) {
    const p = roadAt(s, side * (HALF + WALK + 70 + (k % 3) * 30));
    if (roadDist(p.x, p.y) < HALF + WALK + 50 || houses.some((b) => p.x > b[0] - 20 && p.x < b[2] + 20 && p.y > b[1] - 20 && p.y < b[3] + 20)) continue;
    props.push({ type: TREES[(k + (side > 0 ? 1 : 3)) % TREES.length], x: Math.round(p.x), y: Math.round(p.y) });
  }
}
for (let s = S_FAR, k = 0; s < S_PIER; s += 160, k++) {
  const p = roadAt(s, (k % 2 ? 1 : -1) * (HALF + WALK + 70));
  if (roadDist(p.x, p.y) < HALF + WALK + 50 || houses.some((b) => p.x > b[0] - 20 && p.x < b[2] + 20 && p.y > b[1] - 20 && p.y < b[3] + 20)) continue;
  props.push({ type: TREES[k % TREES.length], x: Math.round(p.x), y: Math.round(p.y) });
}

// ------------------------------------------------------------------------------------------------ the traffic -------
// (systems/Chase.js: { s, d (across: + left — the oncoming half), v (units/s along the road; − oncoming), kind, look })
// traffic keeps right: our way on the right half (d < 0), the oncoming on the left (d > 0); parked by the kerbs
const LOOKS = { sedan: ['marseille_l01/dark_gray_sedan', 'marseille_l01/black_sedan', 'marseille_l01/silver_sedan', 'europe_l05/sedan_burgundy_lights_on'],
  hatch: ['marseille_l01/silver_hatchback', 'marseille_l01/red_compact'], wagon: ['marseille_l01/blue_wagon'], van: ['marseille_l01/white_van', 'istanbul_l07/van_white_off'] };
const KINDS = ['sedan', 'hatch', 'sedan', 'wagon', 'van', 'sedan', 'hatch'];
const traffic = [];
const car = (s, d, v, k) => { const kind = KINDS[k % KINDS.length], L = LOOKS[kind]; traffic.push({ s: Math.round(s), d, v, kind, look: L[k % L.length] }); };
// the city: parked by the kerbs (the right one mostly), going our way slower, oncoming
for (let s = 900, k = 0; s < S_SERP - 200; s += 420, k++) {
  if (k % 3 !== 1) car(s, k % 5 === 0 ? 148 : -148, 0, k);
  if (k % 2 === 0) car(s + 180, -62, 150 + (k % 3) * 25, k + 3);
  if (k % 3 === 2) car(s + 300, 66 + (k % 2) * 60, -230, k + 5);
}
// the serpentine: an oncoming car in a hairpin now and then, a slow one going down
for (let s = S_SERP + 400, k = 0; s < S_SHORE - 200; s += 760, k++) car(s, k % 2 ? 70 : -64, k % 2 ? -200 : 140, k + 1);
// the waterfront: busy both ways
for (let s = S_SHORE + 500, k = 0; s < S_BRIDGE - 200; s += 360, k++) car(s, [-62, -128, 64, 126][k % 4], [190, 170, -250, -220][k % 4], k + 2);
// the bridge's jam: our way stands still in rows (gaps to weave through), the oncoming crawls; the gap between them
const LANES = [[0, -60], [S_SERP, -60], [S_BRIDGE - 400, -60], [S_BRIDGE + 100, 0]];
for (let s = S_BRIDGE + 400, k = 0; s < S_FAR - 300; s += 230, k++) {
  if (k % 4 !== 3) car(s, -128, k % 7 === 0 ? 30 : 0, k);
  if (k % 5 === 1 || k % 5 === 3) car(s + 90, -62, 0, k + 2);
  if (k % 6 === 2) car(s + 40, 64, -90, k + 4);
  if (k % 3 === 0) car(s + 140, 128, -60, k + 1);
}
traffic.sort((a, b) => a.s - b.s);
// D186: the bazaar's things in the lanes — crates, barrels, the fruit stalls' boxes (knocked flying: systems/Chase.js)
const debris = [];
for (const name of ['avenue', 'upper']) {
  const q = ST[name];
  for (let s = q.s0 + 240, k = 0; s < q.s1 - 120; s += 150, k++) {
    const side = k % 2 ? 1 : -1, d = side * (k % 3 === 0 ? 40 : 108), kind = ['crate', 'barrel', 'fruit', 'crate', 'barrel'][k % 5];
    if (traffic.some((t) => Math.abs(t.s - s) < 110 && Math.abs(t.d - d) < 60)) continue;
    debris.push({ s, d, kind, rot: (k * 0.7) % 1.5 });
    if (k % 2 === 0) debris.push({ s: s + 26, d: d + side * 26, kind: kind === 'fruit' ? 'fruit' : 'crate', rot: 0.3 });
  }
}
debris.sort((a, b) => a.s - b.s);
LANES.push([S_FAR - 200, -60]);

// ------------------------------------------------------------------------------------------------ the level ---------
export const CHASE = {
  id: 'chase',
  nameKey: 'level.chase.name',
  descKey: 'level.chase.desc',
  location: 'istanbul',
  requires: 'station', // (D185: after level 7 — the station's gate is where it starts)
  preview: 'assets/ui/previews/chase.webp',
  width: Math.ceil(Math.max(...PATH.map((p) => p[0])) + 2400),
  height: 6400,
  wallHeight: 96,
  wallThickness: 20,
  outdoor: true,
  outside: 'ch_water', // (the Bosphorus round the bridge and under the pier)
  playerSpawn: { x: PATH[0][0], y: PATH[0][1], angle: -PI / 2 }, // in Lyra's car at the station's gate
  menuModes: ['mission'],
  modes: { mission: {} },
  loadout: { weapons: ['pistol', 'rifle'], grenades: { frag: 3 } },
  enemyTypes: ['biker', 'suvGunner', 'tacticalAgent'],
  sounds: [],
  // dusk over the Bosphorus: a low orange sun, a violet sky, the city's lights coming on (D186: lighter, warmer)
  lighting: { hemi: 1.0, key: 1.05, exposure: 1.2, sky: 0xb8c0e6, ground: 0x46383a, sun: 0xffbe86, background: 0x1a2648, sunDir: [-520, 380, 300] },
  chase: {
    path: PATH,
    half: HALF, walk: WALK,
    lane: 110,                 // the chasers' stations off the road's middle
    speed: 300,
    sections: [[0, 240], [MK.gate + 500, 310], [S_SERP, 250], [S_SHORE, 360], [S_BRIDGE, 300], [S_FAR, 290], [S_PIER, 270]],
    lanes: LANES,
    bridge: [S_BRIDGE, S_FAR], // (the road's ribbon: its deck there; the water's edges round it)
    noWalk: [[S_BRIDGE - 20, S_FAR + 20], [S_PIER - 40, S_END + 40]], // (no pavements on the bridge, on the pier)
    noRoad: [[S_JUMP + 4, S_END + 40]], // (the jump: over the water onto the ferry)
    jump: [S_JUMP, S_END, 34, 70],     // D186: the jump — from s, to s, the ferry's deck's height, the arc's height
    debris,
    span: { x0: BX0, x1: BX1, y: BY, towers: [BX0 + 1700, BX1 - 1700], side: HALF + 46, top: 340 }, // the bridge's cables (render3d/ChaseRoad.js)
    car: 'istanbul_l07/sedan_silver_on', suv: 'europe_l05/suv_green_lights_on',
    traffic,
    spawns: [
      { at: 700, type: 'biker', vehicle: 'bike', count: 2, gap: 40, side: 1 },
      { at: MK.upper - 600, type: 'suvGunner', vehicle: 'suv', gap: 90, side: -1 },
      { at: MK.upper + 1200, type: 'biker', vehicle: 'bike', count: 2, gap: -20, side: -1 },
      { at: S_SERP + 1800, type: 'suvGunner', vehicle: 'suv', gap: 70, side: 1 },
      { at: S_SHORE + 300, type: 'suvGunner', vehicle: 'suv', count: 2, gap: 70, side: 1 },
      { at: S_SHORE + 2200, type: 'biker', vehicle: 'bike', count: 2, gap: 30, side: -1 },
      { at: S_BRIDGE + 400, type: 'biker', vehicle: 'bike', count: 3, gap: 50, side: 1 },
      { at: S_BRIDGE + 3400, type: 'suvGunner', vehicle: 'suv', gap: 80, side: -1 },
      { at: S_FAR + 200, type: 'suvGunner', vehicle: 'suv', gap: 60, side: 1 },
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
    { type: 'tacticalAgent', x: PATH[0][0] - 260, y: PATH[0][1] - 380, angle: 0 }, { type: 'tacticalAgent', x: PATH[0][0] + 260, y: PATH[0][1] - 480, angle: PI },
  ],
  pickups: [],
  objectives: [
    { id: 'city', type: 'drive', from: 0, until: S_SHORE, textKey: 'obj.ch.city', done: 'cityDone' },
    { id: 'bridge', type: 'drive', from: S_SHORE, until: S_FAR, calls: [[S_BRIDGE + 600, 'ch.elliot']], textKey: 'obj.ch.bridge', done: 'bridgeDone', startDialogue: 'ch.shore' },
    { id: 'ferry', type: 'drive', from: S_FAR, until: S_END, timer: 30, timerFail: 'ferryMissed', textKey: 'obj.ch.ferry', done: 'ferryDone', startDialogue: 'ch.ferry' },
    { id: 'exit', textKey: 'obj.ch.jump', target: 'exit', startDialogue: 'ch.jump' },
  ],
  exit: { rect: [JP.x1 - 70, JP.y0 - HALF, JP.x1 + 40, JP.y0 + HALF], x: JP.x1 - 20, y: JP.y0 }, // (D186: on the ferry — after the jump)
};
export const CHASE_LENGTH = S_END;
