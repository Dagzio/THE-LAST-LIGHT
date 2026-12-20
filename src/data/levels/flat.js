// D148 / D149 — Marseille, level 2 "The Old Port: the safe flat" (STORY_DESIGN_D133.md §6). D149 (user: too empty,
// not like the references, the stairs a slab with a rail): rebuilt on the references themselves —
// NEW/references/Location1/L02-1.png (the house cut open, its three floors side by side) and L02-2.png (its roofs), at
// their own scale (a floor ≈ 8 × 10 m, one screen; rooms 36 units a metre, the furniture its real size) and furnished
// from the catalogue's placement of the reference (NEW/marseille/L02/catalog.json). Data only (world units; x → east,
// y → south). Prop `rot`: FACE_S 0 … — where its front faces (the catalogue's 0 / 90 / 180 / 270° → S / E / N / W).
//
// The floors are drawn apart like the reference and joined by their stairs (level.stairs — core/MissionRun.js): a
// flight down sinks into its stairwell, a flight up rises to its wall; its far end takes the hero to the other floor.
//   A — the 4th floor: Moro's flat (the stair hall, the bathroom with the stash, the kitchen, the living room / study,
//       the bedroom); B — the 3rd floor: the stair hall, the left / right flats, the flat behind the middle door;
//   C — the ground floor: the hall with its stairs, the mailboxes' corner, the side door to the alley; the alley's fire
//       escape up to the roofs: the terrace, a plank over the alley, the middle roof (the stair hut, the water tank),
//       another plank, the west roof with the open hatch — the way out.
// Section 1: [СЦЕНА] Moro dead, the laptop → [ЗВОНОК] Vance: "a traitor" — Lyra: the stash under the bath → the
// stash (the silenced pistol) → [ЗАЧИСТКА] the cleaners, top to bottom (the shield trooper first up the stairs).
// Section 2: the street is the police's — the alley, the fire escape → [ПОБЕГ] the helicopter's searchlight over the
// roofs (shelter in the stair hut / under the tank) → the cleaners' leader carries the liquidation order → the hatch.
import { PROP_TYPES } from '../props.js';
import { PROP_MODELS } from '../propModels.js';

const W = (x0, y0, x1, y1, style, gaps = []) => ({ x0, y0, x1, y1, style, gaps });
const FACE_S = 0, FACE_W = 1, FACE_N = 2, FACE_E = 3; // prop `rot`: where its front faces
const T2 = 7; // half the wall thickness

/**
 * A part of the level drawn at an offset: its rooms, walls, props in local units (the reference's layout).
 * D150 (user: the rooms a little roomier — the tables in their middle blocked the way): a part may be spread × k — its
 * rooms grow, the furniture keeps its size: a piece at a wall (or on it) keeps its distance to that wall, a piece on or
 * round another one (a lamp on its table, the chairs round it) keeps its place by it, the rest spreads with the room.
 */
function part(ox, oy, area, k = 1) {
  const S = (v) => v * k, X = (x) => ox + S(x), Y = (y) => oy + S(y);
  const lines = [], pieces = [];
  const place = (type, x, y, o) => {
    if (k === 1) return [x, y];
    const t = PROP_TYPES[type] || { w: 10, d: 10 }, turned = (o.rot | 0) % 2 === 1;
    const hw = (turned ? t.d : t.w) / 2, hd = (turned ? t.w : t.d) / 2;
    let nx = null, ny = null;
    for (const L of lines) { // at a wall (along it: spread)
      const [c, a, h, along] = L.v ? [x, y, hw, hd] : [y, x, hd, hw];
      if (a < L.a - along - 2 || a > L.b + along + 2) continue;
      const near = t.wall ? Math.abs(c - L.at) <= 14 : Math.abs(c - L.at) - h - T2 <= 3;
      if (!near) continue;
      if (L.v && nx === null) nx = S(L.at) + (x - L.at);
      if (!L.v && ny === null) ny = S(L.at) + (y - L.at);
    }
    if (nx === null || ny === null) { // on / round another piece
      let best = null, bd = Infinity;
      for (const q of pieces) {
        const d = Math.hypot(Math.max(0, Math.abs(x - q.x) - q.hw), Math.max(0, Math.abs(y - q.y) - q.hd));
        const reach = o.elev > 0 ? 2 : q.big && !t.wall ? 14 : -1;
        if (d <= reach && d < bd) { bd = d; best = q; }
      }
      if (best) { if (nx === null) nx = best.nx + (x - best.x); if (ny === null) ny = best.ny + (y - best.y); }
    }
    if (nx === null) nx = S(x);
    if (ny === null) ny = S(y);
    if (!t.wall && !(o.elev > 0)) pieces.push({ x, y, nx, ny, hw, hd, big: !t.flat && Math.max(hw, hd) * 2 >= 30 });
    return [nx, ny];
  };
  return {
    X, Y,
    z: (id, x0, y0, x1, y1, floor, extra = {}) => ({ id, rect: [X(x0), Y(y0), X(x1), Y(y1)], floor, light: 'dark', wallLights: false, area, ...extra }),
    w: (x0, y0, x1, y1, style, gaps = []) => {
      lines.push(x0 === x1 ? { v: true, at: x0, a: Math.min(y0, y1), b: Math.max(y0, y1) } : { v: false, at: y0, a: Math.min(x0, x1), b: Math.max(x0, x1) });
      return W(X(x0), Y(y0), X(x1), Y(y1), style, gaps.map(([a, b]) => (y0 === y1 ? [X(a), X(b)] : [Y(a), Y(b)])));
    },
    p: (type, x, y, o = {}) => { const [nx, ny] = place(type, x, y, o); return { type, x: ox + nx, y: oy + ny, ...o }; },
    o: (x, y, a, b) => ({ x: X(x), y: Y(y), zones: [a, b] }),
    r: (x0, y0, x1, y1) => [X(x0), Y(y0), X(x1), Y(y1)],
    at: (x, y, angle) => [X(x), Y(y), angle],
    steps: (axis, from, to, n) => ({ axis, from, to, n }),
    /** D150: a stairs door on a north wall (y = wallY) at x — its leaf on the wall's face, at `elev` (a flight's end). */
    door: (x, wallY, elev, view = 'mf_door_leaf') => ({ x: X(x), y: Y(wallY) + T2 + 0.75, elev, view }),
  };
}
const K = 1.25; // D150: the floors 25 % roomier
const A = part(100, 1220, 'A', K), B = part(595, 1220, 'B', K), C = part(1105, 1220, 'C', K), R = part(100, 40, 'roofs');
const PI = Math.PI;

// D149 / D150: the stairs between the floors — each flight ends at a door (E / the button: through it, a fade, out of the
// other floor's door `to`); `out` — where one comes out of it (x, y, facing); `leads` — the areas this way leads to (the
// objective marker), `forward` — the way on
const STAIRS = [
  { id: 'a_down', area: 'A', door: A.door(265, 0, -30), out: A.at(265, 30, PI / 2), to: 'b_up', down: true, forward: true, leads: ['B', 'C', 'roofs'] },
  { id: 'b_up', area: 'B', door: B.door(131.5, 0, 18), out: B.at(131.5, 30, PI / 2), to: 'a_down', leads: ['A'] },
  { id: 'b_down', area: 'B', door: B.door(182.5, 0, -30), out: B.at(182.5, 30, PI / 2), to: 'c_up', down: true, forward: true, leads: ['C', 'roofs'] },
  { id: 'c_up', area: 'C', door: C.door(162, 0, 18), out: C.at(162, 30, PI / 2), to: 'b_down', leads: ['A', 'B'] },
  { id: 'c_fire', area: 'C', door: C.door(244, -320, 18, 'mf_alley_door'), out: C.at(244, -290, PI / 2), to: 'r_down', forward: true, leads: ['roofs'] },
  { id: 'r_down', area: 'roofs', door: R.door(1290, 100, 0, 'mf_alley_door'), out: R.at(1290, 140, PI / 2), to: 'c_fire', down: true, leads: ['A', 'B', 'C'] },
];
/** D150: a stairs door as the interact spot (lit gold; E / the button). */
const doorSpot = (s) => ({ id: `door_${s.id}`, kind: 'door', stairs: s.id, x: s.door.x, y: s.door.y, elev: s.door.elev, view: s.door.view, label: s.down ? 'hud.goDown' : 'hud.goUp' });

/** D151: the frame round a stairs door (on its wall's face, at the door's level). */
const doorFrame = (s) => { const type = s.door.view === 'mf_alley_door' ? 'mf_frame_roof' : 'mf_frame_stair'; return { type, x: s.door.x, y: s.door.y - 0.75 + 2.7, elev: s.door.elev, h: PROP_TYPES[type].h, rot: FACE_S }; };
/**
 * D156 (user: every door in its frame, hung right): a doorway of a wall — its frame through the wall (cased on both
 * faces, under the wall's lintel: level.doorHeight) and its two leaves hung on the jambs, standing open to the `side`
 * given — on an east-west wall swung back towards it (150°: the camera sees their faces), on a north-south wall at 95° (+1: east / south of the wall, −1: west / north). `axis` 'x' — a wall running east-west at y = `at`,
 * 'y' — north-south at x = `at`; g0…g1 — the gap along it (local units).
 */
// D199 (the audit FL-04…06: leaves swung into the walls beside a narrow doorway): `o.angle` — the leaves' swing (°;
// 95 lays them along the walls), `o.single` — one leaf only (its first jamb's)
function doorway(P, axis, at, g0, g1, side, frame, leaf, o = {}) {
  const ex = axis === 'x', a0 = ex ? P.X(g0) : P.Y(g0), a1 = ex ? P.X(g1) : P.Y(g1), line = ex ? P.Y(at) : P.X(at);
  const jw = PROP_MODELS[frame].frame[0] * PROP_MODELS[frame].frame[2], gap = a1 - a0, L = o.single ? gap - 2 : gap / 2 - 1, th = ((o.angle ?? (ex ? 150 : 95)) * Math.PI) / 180;
  const out = [{ type: frame, x: ex ? (a0 + a1) / 2 : line, y: ex ? line : (a0 + a1) / 2, w: gap + 2 * jw, d: T2 * 2 + 4.5, h: PROP_TYPES[frame].h, rot: ex ? FACE_S : FACE_E, through: true }];
  for (const [hinge, dir] of o.single ? [[a0 + 1, 1]] : [[a0 + 1, 1], [a1 - 1, -1]]) {
    // the leaf's line from its hinge: along the wall (closed) turned out to `side`
    const along = dir * Math.cos(th), off = side * Math.sin(th);
    const dx = ex ? along : off, dy = ex ? off : along;
    const hx = ex ? hinge : line + side * T2, hy = ex ? line + side * T2 : hinge;
    out.push({ type: leaf, x: hx + (dx * L) / 2, y: hy + (dy * L) / 2, w: L, h: PROP_TYPES[leaf].h, yaw: Math.atan2(dy, dx) });
  }
  return out;
}
/** D151: a stair zone's flight drawn from the user's pictures (`flight` — its type), rising as its steps do. */
function flightOf(z) {
  const [x0, y0, x1, y1] = z.rect, s = z.steps;
  return { type: z.flight, x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, d: y1 - y0, h: Math.abs(s.to - s.from), elev: Math.min(s.from, s.to), rot: s.from < s.to ? FACE_N : FACE_S, steps: s.n };
}

/**
 * D157 (user: model the houses — no black empty place): the neighbouring houses round the cut-open one (world units;
 * render3d/OfficeScene.js buildBlock): walls from the street up to the eaves `h`, a tiled gable (`ridge`, `rise`) or a
 * flat roof. Never walked: they stand only where no room is. South of the rooms and the roofs they stay low (they would
 * hide them from the tilted camera); the lanes between them — the street below (level.outside).
 */
const BLOCKS = [
  // north, behind the roofs
  { rect: [-140, -140, 470, 313], h: 88, wall: 'limestone', ridge: 'x', rise: 40 },
  { rect: [470, -140, 653, 253], h: 96, wall: 'plaster', roof: 'flat' },
  { rect: [653, -140, 827, 183], h: 84, wall: 'brick', ridge: 'y', rise: 34 },
  { rect: [827, -140, 1123, 253], h: 92, wall: 'limestone', roof: 'flat' },
  { rect: [1123, -140, 1437, 133], h: 86, wall: 'plaster', ridge: 'x', rise: 36 },
  { rect: [1437, -140, 1740, 433], h: 98, wall: 'brick', roof: 'flat' },
  { rect: [1507, 433, 1740, 737], h: 90, wall: 'limestone', ridge: 'y', rise: 34 },
  { rect: [-140, 313, 93, 707], h: 84, wall: 'brick', ridge: 'y', rise: 32 },
  // between the roofs and the house's floors (low flat roofs right under the roofs' edge)
  { rect: [-140, 707, 200, 1213], h: 80, wall: 'plaster', ridge: 'y', rise: 30 },
  { rect: [200, 707, 600, 1213], h: 78, wall: 'limestone', roof: 'flat' },
  { rect: [600, 707, 1000, 1213], h: 82, wall: 'brick', ridge: 'x', rise: 32 },
  { rect: [1000, 737, 1333, 1213], h: 78, wall: 'plaster', roof: 'flat' },
  { rect: [1487, 737, 1740, 1377], h: 84, wall: 'limestone', roof: 'flat' },
  // beside the floors
  { rect: [-140, 1213, 93, 1663], h: 84, wall: 'plaster', ridge: 'y', rise: 32 },
  { rect: [472, 1213, 588, 1663], h: 82, wall: 'brick', ridge: 'y', rise: 30 },
  { rect: [979, 1213, 1098, 1663], h: 86, wall: 'limestone', roof: 'flat' },
  { rect: [1437, 1377, 1740, 1663], h: 80, wall: 'brick', ridge: 'y', rise: 30 },
  // across the street, south (low: the camera looks over them)
  { rect: [-140, 1790, 1740, 1960], h: 60, wall: 'limestone', ridge: 'x', rise: 26 },
  // D173 (user: the street "bad" — dark setts wall to wall): the street itself — a flagstone pavement on its kerb along
  // each row of houses, the asphalt carriageway between them (render only; the cars stand on it)
  { rect: [-140, 1662, 1740, 1700], h: 2.4, wall: 'limestone', roof: 'flat', top: 'sidewalk', lip: false },
  { rect: [-140, 1700, 1740, 1757], h: 0.3, wall: 'limestone', roof: 'flat', top: 'road', lip: false },
  { rect: [-140, 1757, 1740, 1790], h: 2.4, wall: 'limestone', roof: 'flat', top: 'sidewalk', lip: false },  // …and a rough stone socle along the foot of every house front on it
  { rect: [100, 1668, 465, 1671], h: 11, wall: 'masonry', roof: 'flat', top: 'sidewalk', lip: false },
  { rect: [595, 1668, 973, 1671], h: 11, wall: 'masonry', roof: 'flat', top: 'sidewalk', lip: false },
  { rect: [1105, 1663, 1480, 1666], h: 11, wall: 'masonry', roof: 'flat', top: 'sidewalk', lip: false },
  { rect: [-140, 1663, 93, 1666], h: 11, wall: 'masonry', roof: 'flat', top: 'sidewalk', lip: false },
  { rect: [472, 1663, 588, 1666], h: 11, wall: 'masonry', roof: 'flat', top: 'sidewalk', lip: false },
  { rect: [979, 1663, 1098, 1666], h: 11, wall: 'masonry', roof: 'flat', top: 'sidewalk', lip: false },
  { rect: [1437, 1663, 1740, 1666], h: 11, wall: 'masonry', roof: 'flat', top: 'sidewalk', lip: false },
];
/**
 * D222 (user: "the houses a storey high: down the stairs he went into a cellar — from the street only one storey"): the
 * street lies as far below each floor's slice as that floor is up — under the 4th (A) three storeys down, under the 3rd
 * (B) two, at the ground floor (C) its own level; the houses between the slices reach over it (the steps between its
 * stretches behind them), the fronts under the 4th and the 3rd floors go down to it, a row of windows a storey, and the
 * lanes between the houses are as deep (level.outY). The floors themselves stay where they are — the game on them is
 * the same: all this is render only (nobody walks the street).
 */
const STOREY = 90;
const STREET = [{ x0: -140, x1: 472, base: -3 * STOREY }, { x0: 588, x1: 979, base: -2 * STOREY }, { x0: 1098, x1: 1740, base: 0 }];
const LANES_Y = -3 * STOREY - 5;
const streetBase = (x) => { const s = STREET.find((q) => x >= q.x0 - 0.5 && x <= q.x1 + 0.5); return s ? s.base : 0; };
const BETWEEN = [[472, 588], [979, 1098]]; // (the houses between the slices)
function sinkStreet(blocks) {
  const out = [];
  for (const B of blocks) {
    const [x0, y0, x1, y1] = B.rect;
    if (y0 >= 1600 && x1 - x0 > 1500) { // a layer of the street right across: a piece a stretch, at its depth
      for (const s of STREET) out.push({ ...B, rect: [s.x0, y0, s.x1, y1], h: B.h + s.base });
      continue;
    }
    if (y0 >= 1600 && y1 <= 1700 && B.h <= 12) { // a socle at a house's foot: on its stretch of the street
      if (BETWEEN.some(([a, b]) => x0 >= a && x1 <= b)) continue;
      out.push({ ...B, h: B.h + streetBase((x0 + x1) / 2) });
      continue;
    }
    if (BETWEEN.some(([a, b]) => x0 === a && x1 === b)) { out.push({ ...B, rect: [x0, y0, x1, 1960] }); continue; } // over the street
    out.push(B);
  }
  // the fronts under the 4th and the 3rd floors, from their floor down to their street
  out.push({ rect: [93, 1654, 472, 1668], h: -1, wall: 'limestone', roof: 'flat', lip: false });
  out.push({ rect: [588, 1654, 979, 1668], h: -1, wall: 'limestone', roof: 'flat', lip: false });
  return out;
}
const HOUSES = sinkStreet(BLOCKS);

/** D157: their street fronts — a row of shuttered windows under the eaves (D222: a row a storey down to the street). */
function blockWindows() {
  const out = [];
  for (const B of HOUSES) {
    const [x0, , x1, y1] = B.rect, n = Math.floor((x1 - x0 - 30) / 95);
    if (n < 1 || B.h < 70) continue;
    const step = (x1 - x0) / n, low = y1 >= 1600 && y1 < 1700 ? streetBase((x0 + x1) / 2) : B.h - 1;
    for (let e = B.h - 68; e >= low + 14; e -= STOREY) {
      for (let k = 0; k < n; k++) out.push({ type: 'mf_window_facade', x: x0 + step * (k + 0.5), y: y1 + 0.75, rot: FACE_S, elev: e });
    }
  }
  return out;
}

/** The street front of a floor (outside its south wall): shuttered windows with iron guards and flower boxes. */
function facade(P, xs, y, extra = []) {
  const out = [];
  for (const x of xs) {
    out.push(P.p('mf_window_facade', x, y + 7.75, { rot: FACE_S }), P.p('mf_window_guard', x, y + 9.6, { rot: FACE_S }), P.p('mf_flower_box', x, y + 12, { rot: FACE_S }));
  }
  return [...out, ...extra];
}
/** D151: a chimney stack (its pots on it) standing on a wall's top at `elev` (the neighbours' walls, a roof's ridge). */
const chimneyOn = (P, type, x, y, elev = 78) => P.p(type, x, y, { rot: FACE_S, elev, solid: false });

export const FLAT = {
  id: 'flat',
  nameKey: 'level.flat.name',
  descKey: 'level.flat.desc',
  location: 'marseille',
  requires: 'office',
  preview: 'assets/ui/previews/flat.webp',
  width: 1600,
  height: 1800,
  wallHeight: 78,
  doorHeight: 66, // D156: a doorway's head — the wall goes on above it (render3d/OfficeScene.js lintels)
  doorCasing: { max: 110 }, // D216 (user: "every doorway — its frame"): the flat's wooden casings
  outside: 'setts', // D157: the street below between the houses (no black void)
  outY: LANES_Y,    // D222: the lanes between the houses — the street's depth under the 4th floor
  // D222 (user: "the roads as on the container terminal"): the carriageway's wear (one lane: tools/build-road-surfaces.py)
  // over each stretch of the street at its depth (over its slab's top, 0.3)
  overlays: STREET.map((s) => ({ tex: 'marseille/road_wear_lane.webp', rect: [s.x0, 1700, s.x1, 1757], tile: 620, elev: s.base + 0.3, opacity: 0.8 })),
  blocks: HOUSES,   // D157: the neighbouring houses (D222: the street sunk under the upper floors)
  wallThickness: 14,
  buildingRect: [100, 1220, 1480, 1662],
  nightWindows: false, // (the office's lit night windows do not fit the old house: its own window pictures instead)
  playerSpawn: { x: A.X(196), y: A.Y(60), angle: PI / 2 }, // up the stairs, in the 4th floor's stair hall
  menuModes: ['mission'],
  modes: { mission: {} },
  loadout: { weapons: ['pistol', 'smg'], grenades: { frag: 1 } }, // (Kane keeps the SMG of the Ardent job)
  enemyTypes: ['cleaner', 'assaulter', 'shield', 'moro'],
  // D151 (the user's sounds; STORY_DESIGN_D133: night, the downpour): the rain (muffled in the house; the alley, the fire
  // escape, the roofs open — the stair hut roofed), sirens once the shooting is over, the helicopter (D206: the doors —
  // every level's now, data/sounds.js DOOR_SOUNDS)
  sounds: ['heliLoop', 'sirenLoop', 'rainLoop'],
  // (D156: the rain drawn only over the open air, its streaks no higher than the walls, heard rising as he nears the open
  // air; D157: the houses round fill the old void — their roofs and the street below take the rain too)
  ambience: { rain: true, rainTop: 50, rainAlpha: 0.34, rainDensity: 0.6, siren: 'cleared' }, // (D157: on the houses too; fewer, fainter)
  indoor: { areas: ['A', 'B', 'C'], zones: ['r_hut'], outdoor: ['c_alley', 'c_fire'] },
  // D199 (user: the light by the time of the story — night darker, dusk / sunset a little darker and warm, rain darker; indoors the lamps keep theirs, the rest darker): a rainy night
  lighting: { hemi: 0.7, key: 0.68, exposure: 1.18, /* D203 (user: the night levels a little lighter) */ sky: 0xa8b8d8, ground: 0x1c1f26, sun: 0xc4d0ea, background: 0x04060a },
  // D199 (the audit FL-01: the house lit like an overcast afternoon): inside, a night lit by its lamps — the fill and the
  // key low and warm (the lamps' pools keep theirs: data/lighting.js)
  // D224 (the lighting audit L4: the key too weak for shadows): a near-vertical key from the ceiling, the fill −10 %
  areaLighting: {
    A: { hemi: 0.5, key: 0.27, exposure: 1.05, sky: 0xffe2c4, ground: 0x5a4636, sun: 0xffd6a8, sunDir: [-60, 900, 80] },
    B: { hemi: 0.5, key: 0.27, exposure: 1.05, sky: 0xffe2c4, ground: 0x5a4636, sun: 0xffd6a8, sunDir: [-60, 900, 80] },
    C: { hemi: 0.52, key: 0.28, exposure: 1.05, sky: 0xffe0c0, ground: 0x4e4034, sun: 0xffd2a0, sunDir: [-60, 900, 80] },
  },

  zones: [
    // ===== A — the 4th floor, Moro's flat
    A.z('a_bath', 0, 0, 120, 135, 'bath_tile'),
    A.z('a_hall', 120, 0, 238, 135, 'floorboards', { light: 'dim' }),
    A.z('a_stair', 238, 0, 292, 80, 'floorboards', { steps: A.steps('y', -36, 0, 6), side: 'plaster', flight: 'mf_flight_wood' }), // down (north) into the well, its door
    A.z('a_hall_e', 238, 80, 292, 135, 'floorboards'),
    A.z('a_kitchen', 0, 135, 120, 247, 'terracotta'),
    A.z('a_bed', 0, 247, 120, 353, 'floorboards'),
    A.z('a_living', 120, 135, 292, 353, 'floorboards'),
    A.z('a_street', 0, 360, 292, 440, 'setts', { area: null, elev: -3 * STOREY }), // (D222: three storeys down)
    // ===== B — the 3rd floor
    B.z('b_left', 0, 0, 106, 220, 'terracotta'),
    B.z('b_up_steps', 106, 0, 157, 56, 'floorboards', { steps: B.steps('y', 18, 0, 4), flight: 'mf_flight_wood' }),                  // up (north) to its door (the 4th)
    B.z('b_up', 106, 56, 157, 140, 'floorboards'),
    B.z('b_down', 157, 0, 208, 140, 'floorboards', { steps: B.steps('y', -36, 0, 6), side: 'plaster', flight: 'mf_flight_wood' }),  // down (north) to its door (the ground floor)
    B.z('b_hall', 106, 140, 208, 220, 'encaustic', { light: 'dim' }),
    B.z('b_right', 208, 0, 302, 220, 'encaustic'),
    B.z('b_bottom', 0, 220, 302, 353, 'encaustic'),
    B.z('b_street', 0, 360, 302, 440, 'setts', { area: null, elev: -2 * STOREY }), // (D222: two storeys down)
    // ===== C — the ground floor, the alley, the fire escape
    C.z('c_hall', 0, 0, 136, 349, 'encaustic', { light: 'dim' }),
    C.z('c_stair_steps', 136, 0, 188, 56, 'floorboards', { steps: C.steps('y', 18, 0, 4), flight: 'mf_flight_wood' }),               // up (north) to its door (the 3rd)
    C.z('c_stair', 136, 56, 188, 245, 'floorboards'),
    C.z('c_hall_s', 136, 245, 188, 349, 'encaustic'),
    C.z('c_annex', 188, 126, 260, 349, 'encaustic'),
    C.z('c_alley', 188, -250, 300, 126, 'setts'),
    C.z('c_fire', 188, -320, 300, -250, 'grating', { steps: C.steps('y', 18, 0, 4), side: 'brick', flight: 'mf_flight_fire' }),     // the fire escape's steps up to its door
    C.z('c_street', 0, 356, 300, 440, 'setts', { area: null }),
    // ===== the roofs
    R.z('r_left', 0, 280, 310, 660, 'roof'),
    R.z('r_plank1', 310, 470, 390, 530, 'planks', { noFloor: true }), // (D199, the audit FL-18: a plank over a drop — no slab under it)
    R.z('r_mid', 390, 300, 950, 660, 'roof'),
    R.z('r_mid_nw', 390, 220, 560, 300, 'roof'),
    R.z('r_hut', 560, 150, 720, 300, 'planks', { light: 'dim' }),
    R.z('r_mid_ne', 720, 220, 950, 300, 'roof'),
    R.z('r_plank2', 950, 250, 1030, 310, 'planks', { noFloor: true }),
    R.z('r_terrace', 1030, 100, 1330, 400, 'roof'),
  ],

  walls: [
    // ===== A
    A.w(0, 0, 292, 0, 'limestone'), A.w(0, 0, 0, 353, 'limestone'), A.w(0, 353, 292, 353, 'limestone'), A.w(292, 0, 292, 353, 'limestone'),
    A.w(120, 0, 120, 135, 'plaster', [[78, 130]]),          // bathroom | stair hall (the bathroom's door)
    A.w(0, 135, 292, 135, 'plaster', [[126, 178]]),         // the hall → the living room (the flat's door)
    A.w(120, 135, 120, 190, 'plaster'),                     // the kitchen opens into the living room below this
    A.w(0, 247, 120, 247, 'plaster'),
    A.w(120, 247, 120, 353, 'plaster', [[258, 310]]),       // the bedroom's door
    A.w(238, 0, 238, 80, 'banister'),                       // the stairwell's balustrade
    // ===== B
    B.w(0, 0, 302, 0, 'limestone'), B.w(0, 0, 0, 353, 'limestone'), B.w(0, 353, 302, 353, 'limestone'), B.w(302, 0, 302, 353, 'limestone'),
    B.w(106, 0, 106, 220, 'plaster', [[154, 206]]), B.w(208, 0, 208, 220, 'plaster', [[154, 206]]),
    B.w(0, 220, 302, 220, 'plaster', [[131, 183]]),
    B.w(157, 0, 157, 140, 'banister'),                      // between the flights
    // ===== C
    C.w(0, 0, 188, 0, 'limestone'), C.w(0, 0, 0, 349, 'limestone'), C.w(0, 349, 260, 349, 'limestone'),
    C.w(136, 0, 136, 245, 'banister'),                      // the stair's open side
    C.w(188, 0, 188, 245, 'limestone'),
    C.w(188, 126, 260, 126, 'limestone', [[202, 254]]),     // the side door to the alley
    C.w(260, 126, 260, 349, 'limestone'),
    C.w(188, -320, 188, 0, 'brick'), C.w(300, -320, 300, 126, 'brick'), C.w(260, 126, 300, 126, 'brick'), C.w(188, -320, 300, -320, 'brick'),
    // ===== the roofs: the neighbours' walls behind (north), low parapets on the drops, the planks' sides open
    R.w(0, 280, 310, 280, 'limestone'), R.w(0, 280, 0, 660, 'parapet'), R.w(0, 660, 310, 660, 'parapet'),
    R.w(310, 280, 310, 660, 'parapet', [[470, 530]]),
    R.w(310, 470, 390, 470, 'edge'), R.w(310, 530, 390, 530, 'edge'),
    R.w(390, 220, 560, 220, 'limestone'), R.w(720, 220, 950, 220, 'limestone'),
    R.w(390, 220, 390, 660, 'parapet', [[470, 530]]), R.w(390, 660, 950, 660, 'parapet'), R.w(950, 220, 950, 660, 'parapet', [[250, 310]]),
    R.w(560, 150, 720, 150, 'limestone'), R.w(560, 150, 560, 300, 'limestone'), R.w(720, 150, 720, 300, 'limestone'),
    R.w(560, 300, 720, 300, 'limestone', [[610, 670]]),     // the stair hut, its doorway south
    R.w(950, 250, 1030, 250, 'edge'), R.w(950, 310, 1030, 310, 'edge'),
    R.w(1030, 100, 1330, 100, 'limestone'), R.w(1030, 100, 1030, 400, 'parapet', [[250, 310]]),
    R.w(1330, 100, 1330, 400, 'rail'), R.w(1030, 400, 1330, 400, 'rail'), // the terrace's railings (the fire escape, the tiled roof below)
  ],
  doors: [],
  openings: [
    A.o(265, 80, 'a_stair', 'a_hall_e'), A.o(238, 108, 'a_hall', 'a_hall_e'), A.o(120, 104, 'a_bath', 'a_hall'),
    A.o(152, 135, 'a_hall', 'a_living'), A.o(120, 218, 'a_kitchen', 'a_living'), A.o(120, 284, 'a_bed', 'a_living'),
    B.o(106, 180, 'b_left', 'b_hall'), B.o(208, 180, 'b_right', 'b_hall'), B.o(131, 140, 'b_hall', 'b_up'), B.o(131, 56, 'b_up', 'b_up_steps'),
    B.o(182, 140, 'b_hall', 'b_down'), B.o(157, 220, 'b_hall', 'b_bottom'),
    C.o(136, 300, 'c_hall', 'c_hall_s'), C.o(162, 245, 'c_stair', 'c_hall_s'), C.o(162, 56, 'c_stair', 'c_stair_steps'), C.o(188, 300, 'c_hall_s', 'c_annex'),
    C.o(228, 126, 'c_annex', 'c_alley'), C.o(244, -250, 'c_alley', 'c_fire'),
    R.o(310, 500, 'r_left', 'r_plank1'), R.o(390, 500, 'r_plank1', 'r_mid'), R.o(475, 300, 'r_mid', 'r_mid_nw'),
    R.o(835, 300, 'r_mid', 'r_mid_ne'), R.o(640, 300, 'r_mid', 'r_hut'), R.o(950, 280, 'r_mid_ne', 'r_plank2'), R.o(1030, 280, 'r_plank2', 'r_terrace'),
  ],
  stairs: STAIRS,
  // the neighbours' tiled roof (L02-2's right), the helicopter's light does not see in the stair hut / under the tank
  roofs: [{ rect: R.r(1030, 400, 1400, 690), ridge: 'x', height: 95 }],
  shelters: [R.r(567, 157, 713, 293), R.r(446, 238, 494, 282)],

  props: [
    // D151: the frames of the stairs' doors (D152, user: the frames stretched over the flats' wide doorways stood in the
    // rooms like gates — gone; the doorways keep their open leaves)
    ...STAIRS.map(doorFrame),
    // D156: every doorway framed, its leaves hung on the jambs (the flat's rooms, the 3rd floor's flats, the alley door,
    // the stair hut on the roof)
    ...doorway(A, 'y', 120, 78, 130, 1, 'mf_frame_interior', 'mf_door_leaf', { single: true }), // the bathroom — open into the hall (D199: one leaf, the reference's)
    ...doorway(A, 'x', 135, 126, 178, 1, 'mf_frame_stair', 'mf_door_leaf', { angle: 95 }), // the flat's door — into the living room (D199: along the walls — not through the kitchen's)
    ...doorway(A, 'y', 120, 258, 310, -1, 'mf_frame_interior', 'mf_door_leaf'),     // the bedroom — open into it
    ...doorway(B, 'y', 106, 154, 206, -1, 'mf_frame_stair', 'mf_door_leaf'),        // the left flat
    ...doorway(B, 'y', 208, 154, 206, 1, 'mf_frame_stair', 'mf_door_leaf'),         // the right flat
    ...doorway(B, 'x', 220, 131, 183, 1, 'mf_frame_stair', 'mf_door_central'),      // the flat behind the middle door
    ...doorway(C, 'x', 126, 202, 254, 1, 'mf_frame_roof', 'mf_alley_door', { angle: 95 }), // the side door to the alley — open in (D199: along the annex's walls)
    ...doorway(R, 'x', 300, 610, 670, 1, 'mf_frame_roof', 'mf_alley_door'),         // the stair hut's door — open out
    // ======================= A — the 4th floor (L02-1, left) =======================
    // the bathroom: toilet, basin, bidet on the west wall; the bath on the north wall (D151: the stash behind its tiled
    // panel — taken, the panel lies on the floor by it and the bath shows its open side)
    A.p('mf_bathtub', 78, 19, { rot: FACE_S, unless: 'stash' }), A.p('mf_bathtub_open', 78, 19, { rot: FACE_S, when: 'stash' }),
    A.p('mf_bath_panel_down', 86, 44, { yaw: 0.35, when: 'stash' }),
    A.p('mf_toilet', 18, 40, { rot: FACE_E }), A.p('mf_sink', 15, 72, { rot: FACE_E }),
    A.p('mf_bidet', 15.4, 102, { rot: FACE_E }), A.p('mf_basket_small', 104, 124),
    A.p('mf_window_bath', 62, 7.75, { rot: FACE_S }), A.p('mf_sconce', 22, 10.2, { rot: FACE_S }), A.p('mf_cloth', 15, 74, { elev: 26 }), // (D181: on the sink — it floated 20 off it)
    // the stair hall: the well going down, its balustrade, a lamp, a trunk, the flat's door standing open
    A.p('mf_newel', 238, 80), A.p('mf_sconce', 265, 10.2, { rot: FACE_S }), A.p('mf_portrait', 150, 7.75, { rot: FACE_S }),
    A.p('mf_plaster_patch', 222, 7.75, { rot: FACE_S }), A.p('mf_trunk', 196, 13.6, { rot: FACE_S }), A.p('mf_basket', 226, 24),
    A.p('mf_sconce', 130, 10.2, { rot: FACE_S }),
    // the kitchen: the L-shaped counter (hob, sink, board, bottles), the fridge, the pan rail
    A.p('mf_kitchen', 50, 178, { rot: FACE_S }), A.p('mf_fridge', 104, 153, { rot: FACE_S }), A.p('mf_pan_rail', 44, 143.7, { rot: FACE_S }), // (D181: clear of the front door's open leaf; D199, the audit FL-09 / FL-10: the fridge off the counter, the rail back — a comment had swallowed it)
    A.p('mf_hob', 76, 152, { elev: 27.3 }), A.p('mf_sink_double', 20, 196, { elev: 27.3, rot: FACE_E }), A.p('mf_board', 56, 151, { elev: 27.3 }),
    A.p('mf_bottle', 30, 150, { elev: 27.3 }), A.p('mf_jar', 16, 160, { elev: 27.3 }), A.p('mf_plates', 17, 212, { elev: 27.3 }),
    A.p('mf_pan', 88, 151, { elev: 27.3 }), A.p('mf_basket_small', 103, 230), A.p('mf_moss', 60, 142.75, { rot: FACE_S }),
    // the bedroom: the bed (head on the west wall), the wardrobe, the nightstand's lamp, the runner, the door open
    A.p('mf_wardrobe', 15.4, 268, { rot: FACE_E }), A.p('mf_bed', 38.4, 318, { rot: FACE_E }), A.p('mf_nightstand', 14, 285, { rot: FACE_E }), // (D199, the audit FL-07: the head on the west wall)
    A.p('mf_lamp_small', 14, 285, { elev: 18.6 }), A.p('mf_runner_bed', 86, 318), A.p('mf_sconce', 40, 257.2, { rot: FACE_S }), // (FL-08: off the open door's leaf)
    A.p('mf_case', 100, 336),
    // the living room / study: the bookcase, the desk (the laptop, papers, a mug), the rug, the leather sofa (its
    // throw), the lamp table, the knocked-over chair, the blood — and Moro (enemies, below); boxes along the south wall
    A.p('mf_bookcase', 228, 147, { rot: FACE_S }), A.p('mf_books', 220, 147, { elev: 27.3 }), A.p('mf_shelf_plant', 240, 147, { elev: 27.3 }),
    A.p('mf_picture', 270, 142.75, { rot: FACE_S }), // (D156: the floor lamp by the door gone — its leaf swings there)
    A.p('mf_rug_study', 214, 262), A.p('mf_desk', 205, 238, { rot: FACE_S }), A.p('mf_chair_curved', 205, 219, { rot: FACE_N }),
    A.p('mf_laptop', 208, 235, { elev: 22.8 }), A.p('mf_notes', 190, 242, { elev: 22.8, yaw: 0.3 }), A.p('mf_notes', 196, 246, { elev: 22.9, yaw: -0.4 }),
    A.p('mf_mug', 224, 240, { elev: 22.8 }), A.p('mf_tin', 227, 232, { elev: 22.8 }), A.p('mf_ink', 186, 233, { elev: 22.8 }),
    A.p('mf_sofa_leather', 272, 262, { rot: FACE_W }), A.p('mf_throw', 273, 282, { rot: FACE_W, elev: 7 }), A.p('mf_cushion', 271, 246, { rot: FACE_W, elev: 10 }),
    A.p('mf_end_table', 276, 218), A.p('mf_lamp', 276, 218, { elev: 19.2 }),
    A.p('mf_chair_fallen', 196, 282, { yaw: 2.3 }), A.p('mf_blood', 248, 314), // (D151: the fight's traces)
    A.p('mf_table_fallen', 168, 322, { yaw: 0.5 }), A.p('mf_lamp_fallen', 262, 236, { yaw: -1.1 }), A.p('mf_papers_glass', 222, 282, { yaw: 0.3 }),
    A.p('mf_trunk', 238, 339.4, { rot: FACE_N }), A.p('mf_crate', 238, 339, { elev: 12.3 }), A.p('mf_case', 276, 322, { rot: FACE_W }),
    A.p('mf_case', 162, 341), A.p('mf_plant', 136, 334),
    // the street front
    ...facade(A, [52, 146, 240], 353, [A.p('mf_downpipe', 6, 362.4, { rot: FACE_S }), A.p('mf_bollard', 60, 381), A.p('mf_bollard', 230, 381),
      A.p('mf_ac', 196, 365, { rot: FACE_S, solid: false })]), // (D173: the street front's life)

    // ======================= B — the 3rd floor (L02-1, middle) =======================
    // the left flat: the pantry and the kitchenette, a plant, the table with the fruit bowl, the green sofa, the rug
    B.p('mf_pantry', 18, 15.4, { rot: FACE_S }), B.p('mf_kitchenette', 51, 16.9, { rot: FACE_S }), B.p('mf_shelf_plant', 18, 15, { elev: 50.4 }),
    B.p('mf_bowl', 44, 17, { elev: 37.5 }), B.p('mf_mug', 60, 16, { elev: 37.5 }), B.p('mf_plant', 90, 80), B.p('mf_plaster_patch', 88, 7.75, { rot: FACE_S }),
    B.p('mf_table', 64, 120), B.p('mf_chair_curved', 64, 101, { rot: FACE_S }), B.p('mf_chair_curved', 64, 139, { rot: FACE_N }),
    B.p('mf_chair_curved', 44, 120, { rot: FACE_E }), B.p('mf_fruit', 64, 118, { elev: 22.8 }), B.p('mf_placemat', 56, 124, { elev: 22.8 }),
    B.p('mf_cloth', 72, 112, { elev: 22.9 }), B.p('mf_sofa_olive', 19.9, 180, { rot: FACE_E }),
    B.p('mf_cushion', 20, 164, { rot: FACE_E, elev: 10 }), B.p('mf_cushion', 20, 196, { rot: FACE_E, elev: 10 }), B.p('mf_rug_green', 62, 182),
    B.p('mf_lamp_stand', 14, 205), B.p('mf_lamp_small', 14, 205, { elev: 21.6 }), // (D156: clear of the door's leaf)
    // the stair hall: the two flights (the balustrade between them, a newel), the lamp; the flats' doors open
    B.p('mf_newel', 157, 140), B.p('mf_sconce', 157, 10.2, { rot: FACE_S }),
    // the right flat: the window, a cabinet with a lamp, the laid table and its chairs, the red sofa, the rug, a plant
    B.p('mf_window', 246, 7.75, { rot: FACE_S }), B.p('mf_wall_cabinet', 283, 13.5, { rot: FACE_S }), B.p('mf_lamp_small', 283, 13, { elev: 31.5 }),
    B.p('mf_table_walnut', 266, 104), B.p('mf_chair', 266, 86, { rot: FACE_S }), B.p('mf_chair', 266, 122, { rot: FACE_N }),
    B.p('mf_chair', 286, 104, { rot: FACE_W }), // (D150: no chair on its west side — the way past it)
    B.p('mf_placemat', 258, 100, { elev: 22.5 }), B.p('mf_placemat', 274, 108, { elev: 22.5 }), B.p('mf_food', 258, 100, { elev: 22.6 }),
    B.p('mf_plates', 274, 107, { elev: 22.6 }), B.p('mf_bottle', 270, 97, { elev: 22.5 }), B.p('mf_mug', 260, 110, { elev: 22.5 }),
    B.p('mf_sofa_red', 283, 166, { rot: FACE_W }), B.p('mf_cushion', 283, 150, { rot: FACE_W, elev: 10 }), B.p('mf_cushion', 283, 182, { rot: FACE_W, elev: 10 }),
    B.p('mf_rug_red', 248, 166), B.p('mf_end_table', 284, 203), B.p('mf_lamp', 284, 203, { elev: 19.2 }), B.p('mf_plant', 225, 24),
    B.p('mf_service_cabinet', 252, 210), // (D156: clear of the door's leaf)
    // the flat behind the middle door: the hutch, the round table (doily, flowers), the sectional, the ottoman, the
    // sideboard with its lamp, the armchair, the trunk, the rug, plants
    B.p('mf_hutch', 60, 235.3, { rot: FACE_S }), B.p('mf_plates', 48, 235, { elev: 30 }), B.p('mf_bowl', 70, 236, { elev: 30 }),
    B.p('mf_picture', 95, 227.75, { rot: FACE_S }), B.p('mf_portrait', 226, 227.75, { rot: FACE_S }), // (D156: clear of the door's leaves)
    B.p('mf_table_round', 58, 310), B.p('mf_doily', 58, 310, { elev: 22.5 }), B.p('mf_flowers', 58, 309, { elev: 22.6 }),
    B.p('mf_chair_curved', 58, 290, { rot: FACE_S }), B.p('mf_chair_curved', 58, 330, { rot: FACE_N }),
    B.p('mf_chair_curved', 38, 310, { rot: FACE_E }), B.p('mf_chair_curved', 78, 310, { rot: FACE_W }),
    B.p('mf_lamp_stand', 14, 262), B.p('mf_lamp_small', 14, 262, { elev: 21.6 }),
    B.p('mf_sectional', 162, 312, { rot: FACE_N }), B.p('mf_throw', 150, 322, { rot: FACE_N, elev: 8 }), B.p('mf_ottoman', 198, 272),
    B.p('mf_sideboard', 262, 234.4, { rot: FACE_S }), B.p('mf_lamp', 276, 234, { elev: 27.3 }), B.p('mf_books', 250, 234, { elev: 27.3 }),
    B.p('mf_armchair', 272, 322, { rot: FACE_W, yaw: 0.4 }), B.p('mf_trunk', 226, 330, { rot: FACE_N }), B.p('mf_rug_lounge', 228, 292, { rot: FACE_W }),
    B.p('mf_plant', 14, 336), B.p('mf_basket', 286, 338),
    ...facade(B, [52, 151, 250], 353, [B.p('mf_downpipe', 296, 362.4, { rot: FACE_S }), B.p('mf_moss', 200, 360.75, { rot: FACE_S }), B.p('mf_bollard', 100, 381), B.p('mf_bollard', 280, 381),
      B.p('mf_neon_cyan', 101, 358.8, { rot: FACE_S }), B.p('mf_neon_pink', 200, 358.8, { rot: FACE_S })]),

    // ======================= C — the ground floor (L02-1, right) =======================
    // the hall: the mailboxes, lamps, the potted tree, the bicycle on the wall, the runner at the stairs' foot
    C.p('mf_mailboxes', 72, 9.9, { rot: FACE_S }), C.p('mf_mailboxes', 100, 9.9, { rot: FACE_S }), C.p('mf_sconce', 28, 10.2, { rot: FACE_S }),
    C.p('mf_sconce', 128, 10.2, { rot: FACE_S }), C.p('mf_tree_pot', 26, 200), C.p('mf_bicycle', 45, 15, { rot: FACE_S }), // (D199, the audit FL-15: its side to the camera)
    C.p('mf_runner_lobby', 162, 300), // (D181: the damp streak — a black dithered blot under the alpha test: left out)
    // D199 (the audit FL-13: 170 × 436 of bare tiles): runners on the way from the door to the stairs, a second potted tree,
    // a trunk under the mailboxes
    C.p('mf_runner_lobby', 68, 272), C.p('mf_runner_lobby', 68, 192), C.p('mf_tree_pot', 116, 328), C.p('mf_trunk', 86, 26, { rot: FACE_S }), // (local × 1.25 = the world)
    C.p('mf_newel', 136, 245),
    // the mailboxes' corner (the annex): baskets, the meters' cabinet; the side door to the alley standing open
    C.p('mf_basket', 245, 300), C.p('mf_basket_small', 247, 330), C.p('mf_service_cabinet', 250, 200, { rot: FACE_W }),
    // the street front: the ornate double door (the police are out there), the transom, windows
    C.p('mf_door_left', 62, 357.5, { rot: FACE_S }), C.p('mf_door_right', 83, 357.5, { rot: FACE_S }), C.p('mf_transom', 72, 357.8, { rot: FACE_S }),
    C.p('mf_window_narrow', 22, 357.75, { rot: FACE_S }), C.p('mf_window_narrow', 128, 357.75, { rot: FACE_S }),
    C.p('mf_window_facade', 225, 357.75, { rot: FACE_S }), C.p('mf_window_guard', 225, 359.6, { rot: FACE_S }),
    C.p('mf_bollard', 40, 381), C.p('mf_bollard', 150, 381),
    C.p('mf_entry_lantern', 46, 361, { rot: FACE_S }), C.p('mf_entry_lantern', 99, 361, { rot: FACE_S }), // (D173: the entrance lit)
    C.p('mf_police_car', 95, 400, { rot: FACE_E, when: 'cleared' }), C.p('mf_police_van', 225, 402, { rot: FACE_W, when: 'cleared' }), // (D151)
    // the alley: pots and a planter, its lantern, the fire escape's railings
    C.p('mf_pot', 283, 90), C.p('mf_pot', 283, -40), C.p('mf_pot', 205, -150), C.p('mf_planter', 202, 40, { rot: FACE_E }),
    C.p('mf_alley_lantern', 214, -310.5, { rot: FACE_S }), C.p('mf_neon_pink', 280, -310.5, { rot: FACE_S }),
    C.p('mf_alley_lantern', 290.5, -60, { rot: FACE_W }), // D164 (user: a lamp where the street is lit): the alley's middle — its pool came from nothing
    // D199 (the audit FL-14: 15 m of bare setts): more lanterns on its west wall, a stack of crates with a canister and
    // planks, a downpipe, a drain
    C.p('mf_alley_lantern', 194, -176, { rot: FACE_E }), C.p('mf_alley_lantern', 194, 24, { rot: FACE_E }), C.p('mf_crate', 284, -176), C.p('mf_canister', 281, -152),
    C.p('mf_planks', 289, -200, { yaw: 0.3 }), C.p('mf_downpipe', 298.4, -96, { rot: FACE_W }), C.p('mf_drain', 244, -16),

    // ======================= the roofs (L02-2) =======================
    // the west roof: the open hatch (out), the clothesline and its washing, the air conditioner, pots, a lamp
    R.p('mf_hatch', 130, 560, { rot: FACE_S }), R.p('mf_clothesline', 150, 330), R.p('mf_sheet', 135, 331, { elev: 24.5 }), // (D181: hung from the line, not 10 under it)
    R.p('mf_linen', 160, 331, { elev: 30.5 }), R.p('mf_towel', 178, 331, { elev: 30.5 }), R.p('mf_ac', 21, 380, { rot: FACE_E }),
    R.p('mf_pot', 30, 310), R.p('mf_pot', 280, 610), R.p('mf_drain', 200, 640), R.p('mf_pipe', 200, 420),
    R.p('mf_roof_lantern', 250, 291, { rot: FACE_S }), R.p('mf_window_narrow', 80, 287.75, { rot: FACE_S }), R.p('mf_neon_pink', 190, 287.75, { rot: FACE_S }),
    R.p('mf_planks', 350, 500, { w: 92 }), // (D199: on both parapets)
    // the middle roof: the water tank on its legs, the stair hut (its lamp, a ladder), units, the chimney, the skylight
    R.p('mf_water_tank', 470, 260), R.p('mf_canister', 520, 240), R.p('mf_roof_lantern', 690, 311, { rot: FACE_S }),
    R.p('mf_ladder', 575, 311.4, { rot: FACE_S }), R.p('mf_hvac', 860, 345, { rot: FACE_S }), R.p('mf_ac', 780, 324, { rot: FACE_S }), // (D156: clear of the hut door's leaf) (D199, the audit FL-10: back — a comment had swallowed it; off the hut's door)
    R.p('mf_ac_top', 540, 640, { rot: FACE_N }), R.p('mf_chimney', 465, 620, { rot: FACE_S }), R.p('mf_chimney', 495, 620, { rot: FACE_S }), R.p('mf_skylight', 860, 590),
    R.p('mf_pump', 640, 645), R.p('mf_pipe', 680, 645), R.p('mf_pump', 720, 645), R.p('mf_pipe', 760, 645),
    R.p('mf_drain', 500, 500), R.p('mf_drain', 800, 450), R.p('mf_roof_lantern', 450, 231, { rot: FACE_S }), R.p('mf_roof_lantern', 850, 231, { rot: FACE_S }),
    R.p('mf_window_narrow', 900, 227.75, { rot: FACE_S }), R.p('mf_window_narrow', 760, 227.75, { rot: FACE_S }),
    chimneyOn(R, 'mf_chimney_ochre', 420, 220), chimneyOn(R, 'mf_chimney', 640, 150), R.p('mf_pot', 930, 640), R.p('mf_planks', 990, 280, { w: 92 }),
    // the terrace: air conditioners, the dish, plants, a unit by the railing; the chimney behind
    R.p('mf_ac', 1100, 118, { rot: FACE_S }), R.p('mf_ac', 1160, 118, { rot: FACE_S }), R.p('mf_dish', 1250, 140, { rot: FACE_S, yaw: -0.5 }),
    R.p('mf_pot', 1050, 370), R.p('mf_pot', 1300, 370), R.p('mf_hvac', 1200, 385, { rot: FACE_N }), R.p('mf_pipe', 1098, 300),
    chimneyOn(R, 'mf_chimney_ochre', 1230, 100), R.p('mf_roof_lantern', 1080, 111, { rot: FACE_S }),
    // the neighbours' tiled roof: its chimney, the dish, the dormer (D151: whole, coming out of the slope), the ridge
    chimneyOn(R, 'mf_chimney', 1110, 545, 85), R.p('mf_dish', 1170, 500, { rot: FACE_S, elev: 55, yaw: 0.6 }),
    R.p('mf_dormer3d', 1260, 600, { rot: FACE_S, elev: 34, solid: false }),
    ...[1060, 1120, 1180, 1240, 1300, 1360].map((x) => R.p('mf_ridge', x, 545, { rot: FACE_S, elev: 92.5, solid: false })),
  ],

  decals: [
    { t: 'prints', x: A.X(190), y: A.Y(150), w: 30, r: -1.2 }, { t: 'prints', x: A.X(250), y: A.Y(80), w: 28, r: 0.3 },
    { t: 'scuff', x: B.X(157), y: B.Y(180), w: 70 }, { t: 'scuff', x: C.X(80), y: C.Y(200), w: 90, r: 0.6 }, { t: 'coffee', x: B.X(250), y: B.Y(110), w: 20 },
  ],
  lights: [
    // (D199, the audit FL-03: the police's pools at the front door are gone — baked from the start, they lit the empty
    // street; the police cars bring their own flashers when they come)
    { x: A.X(200), y: A.Y(70), kind: 'dim', sx: 0.9, sz: 0.6 }, { x: B.X(157), y: B.Y(90), kind: 'dim', sx: 0.7, sz: 0.9 },
    { x: C.X(166), y: C.Y(120), kind: 'dim', sx: 0.6, sz: 1.2 },
    { x: R.X(640), y: R.Y(225), kind: 'dim', sx: 0.9, sz: 0.8 },
    { x: R.X(130), y: R.Y(560), kind: 'lamp', sx: 0.5, sz: 0.5 }, // D199 (the audit FL-20): the way out — light from below the hatch
  ],

  enemies: [
    // Moro — dead before Kane came (a body from the start)
    { type: 'moro', x: A.X(236), y: A.Y(298), angle: 2.4, dead: true },
    // the cleaners on the 3rd floor and the ground floor, the alley (all of them — the clear)
    { type: 'cleaner', x: B.X(80), y: B.Y(56), angle: PI / 2, tag: 'stair' },
    { type: 'assaulter', x: B.X(30), y: B.Y(66), angle: 0, tag: 'stair' },
    { type: 'cleaner', x: B.X(232), y: B.Y(46), angle: PI / 2, tag: 'stair' },
    { type: 'cleaner', x: B.X(104), y: B.Y(272), angle: -PI / 2, tag: 'stair' },
    { type: 'assaulter', x: B.X(240), y: B.Y(280), angle: PI, tag: 'stair' },
    { type: 'assaulter', x: C.X(72), y: C.Y(150), angle: -PI / 2, tag: 'stair' },
    { type: 'cleaner', x: C.X(100), y: C.Y(300), angle: -PI / 2, tag: 'stair', patrol: [[C.X(100), C.Y(300), 2, -PI / 2], [C.X(50), C.Y(130), 2, PI / 2]] },
    { type: 'cleaner', x: C.X(224), y: C.Y(250), angle: PI, tag: 'stair' },
    { type: 'assaulter', x: C.X(244), y: C.Y(-110), angle: PI / 2, tag: 'stair' },
    // the roofs (the leader carries the order)
    { type: 'cleaner', x: R.X(1150), y: R.Y(300), angle: PI, patrol: [[R.X(1150), R.Y(300), 2, PI], [R.X(1150), R.Y(160), 2, 0]] },
    { type: 'assaulter', x: R.X(660), y: R.Y(420), angle: 0, patrol: [[R.X(660), R.Y(420), 2, 0], [R.X(880), R.Y(420), 2, PI]] },
    { type: 'cleaner', x: R.X(850), y: R.Y(530), angle: PI, patrol: [[R.X(850), R.Y(530), 2, PI], [R.X(560), R.Y(530), 2, 0]] },
    { type: 'shield', x: R.X(430), y: R.Y(440), angle: 0 },
    { type: 'assaulter', x: R.X(200), y: R.Y(450), angle: 0, carries: 'order', tag: 'leader' },
    { type: 'cleaner', x: R.X(60), y: R.Y(620), angle: -PI / 2, patrol: [[R.X(60), R.Y(620), 2, -PI / 2], [R.X(60), R.Y(400), 2, PI / 2]] },
  ],

  pickups: [
    ...STAIRS.map(doorSpot), // D150: the stairs doors
    // [СЦЕНА] what Kane looks at in the flat
    { id: 'inspect_moro', kind: 'inspect', task: 'scene', x: A.X(236), y: A.Y(306), h: 22, dialogue: 'flat.moro' },
    { id: 'inspect_laptop', kind: 'inspect', task: 'scene', x: A.X(208), y: A.Y(234), h: 34, dialogue: 'flat.laptop' },
    // Lyra's stash behind the bath's panel — the passport and the silenced pistol (there after the call)
    { id: 'stash', kind: 'crate', item: 'pistol_sd', gives: 'stash', hidden: true, dormant: true, wakeOn: 'stash', x: A.X(78), y: A.Y(36) }, // (D151: at the bath's panel)
    // supplies: rounds in the mailboxes' corner, grenades in the stair hut
    { id: 'ammo_store', kind: 'crate', item: 'ammo', count: 2, x: C.X(230), y: C.Y(330) },
    { id: 'grenades_hut', kind: 'crate', item: 'grenades', count: 2, x: R.X(640), y: R.Y(200) },
  ],

  // the police helicopter over the roofs: its round, then after the hero; lit 1.5 s — its gunner (from the north-west)
  searchlights: [
    { kind: 'heli', path: [[R.X(1180), R.Y(250)], [R.X(700), R.Y(330)], [R.X(250), R.Y(500)], [R.X(700), R.Y(580)]], speed: 60, chase: 78, radius: 80, spot: 1.5, lose: 3,
      burst: 3, shotGap: 0.14, every: 1.3, damage: 6, side: 0.86, from: 380, during: ['order', 'exit'] }, // (D173: from the north-west — where it hangs on the screen; it came from the south-west)
  ],

  objectives: [
    { id: 'scene', type: 'inspect', textKey: 'obj.flat.scene', target: [A.X(220), A.Y(260)], done: 'sceneDone' },
    { id: 'call', type: 'call', textKey: 'obj.flat.call', dialogue: 'flat.call', done: 'called' },
    { id: 'stash', textKey: 'obj.flat.stash', target: 'stash', done: 'stash' },
    { id: 'clear', type: 'clear', tag: 'stair', textKey: 'obj.flat.clear', done: 'cleared',
      // the first ones up the stairs — through the well's door (it swings open), the shield trooper, a cleaner after him
      spawn: [{ type: 'shield', x: A.X(265), y: A.Y(22), angle: PI / 2, tag: 'stair', hunt: true, door: 'a_down', delay: 1.2 },
        { type: 'cleaner', x: A.X(265), y: A.Y(22), angle: PI / 2, tag: 'stair', hunt: true, door: 'a_down', delay: 3.2 }] },
    { id: 'roof', type: 'reach', room: 'r_terrace', textKey: 'obj.flat.roof', target: 'door_c_fire', done: 'onRoof', startDialogue: 'flat.street' },
    { id: 'order', textKey: 'obj.flat.order', target: 'order', done: 'order', startDialogue: 'flat.heli' },
    { id: 'exit', textKey: 'obj.flat.exit', target: 'exit' },
  ],
  exit: { rect: [R.X(96), R.Y(522), R.X(164), R.Y(598)], x: R.X(130), y: R.Y(560) },
};
FLAT.props.push(...FLAT.zones.filter((z) => z.flight).map(flightOf)); // D151: the flights' pictures over their stairs
FLAT.props.push(...blockWindows()); // D157: the neighbouring houses' windows
{ // D222: the street's things down at its depth; under the 4th and the 3rd floors their windows and pipes a storey each
  const LOWER = new Set(['mf_bollard', 'mf_ac', 'mf_neon_cyan', 'mf_neon_pink', 'mf_moss']), REPEAT = new Set(['mf_window_facade', 'mf_window_guard', 'mf_flower_box', 'mf_downpipe']);
  const extra = [];
  for (const p of FLAT.props) {
    if (!(p.y > 1662 && p.y < 1800)) continue;
    const base = streetBase(p.x);
    if (!(base < 0)) continue;
    if (LOWER.has(p.type)) { p.elev = (p.elev || 0) + base; continue; }
    if (!REPEAT.has(p.type) || (p.elev || 0) !== 0) continue;
    for (let e = -STOREY; e >= base; e -= STOREY) if (!(p.type === 'mf_flower_box' && e === base)) extra.push({ ...p, elev: e }); // (the ground floor: no flower box)
  }
  FLAT.props.push(...extra);
}

// D172 (the audit): the room-scaled placement left four things touching a wall's slab (1 unit) — nudged off it; the
// study's chair north of its desk faced away from it (FACE_N) — turned to the desk
for (const [type, x, y, dx, dy] of [['mf_basket_small', 230, 1377.75, 0, -1], ['mf_kitchen', 150, 1431.75, 0, 1], ['mf_case', 302.5, 1649.25, 0, -1], ['mf_plant', 609, 1644.25, 1, 0]]) {
  const p = FLAT.props.find((q) => q.type === type && Math.abs(q.x - x) < 0.01 && Math.abs(q.y - y) < 0.01);
  if (p) { p.x += dx; p.y += dy; }
}
{
  const ch = FLAT.props.find((q) => q.type === 'mf_chair_curved' && Math.abs(q.x - 356.25) < 0.01 && Math.abs(q.y - 1498.5) < 0.01);
  if (ch) ch.rot = 0;
}
