// D156 (user: the flat's rain heard rising smoothly as the hero nears the open air, seen only outside — never through
// the house): the open air of a level — a grid of cells, open where a zone is not under a roof (level.indoor: `all`,
// `areas`, `zones`; `outdoor` — zones of a roofed area that are open), outside every zone only where the level's
// ambience allows it (`rainVoid` false: the flat's floors are drawn cut open over a void — that void is no street),
// and each cell's distance (units) to the nearest open one. Read by the rain (render3d/Rain.js) and the ambience
// sounds (main.js). Pure data, built once per level.
const CELL = 16;

/**
 * D157: `walkable` — the sound's map: only the open air one can stand in (the zones; never the void or the houses'
 * roofs round the level); else the rain's: the street below and the neighbouring houses' roofs (level.blocks) are open
 * too — `base` the height the rain lands on there (the roof's mean height).
 * @returns {{ cell:number, W:number, H:number, open:Uint8Array, base:Float32Array, dist:Float32Array, any:boolean }}
 */
export function openAirMap(level, walkable = false) {
  const W = Math.ceil(level.width / CELL), H = Math.ceil(level.height / CELL);
  const open = new Uint8Array(W * H), dist = new Float32Array(W * H), base = new Float32Array(W * H);
  const I = level.indoor || {}, A = level.ambience || {};
  const voidOpen = !walkable && A.rainVoid !== false && !I.all;
  const blockAt = (x, y) => (level.blocks || []).find((b) => x >= b.rect[0] && x <= b.rect[2] && y >= b.rect[1] && y <= b.rect[3]);
  let any = false;
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const x = (i + 0.5) * CELL, y = (j + 0.5) * CELL;
      const z = level.zones.find((q) => x >= q.rect[0] && x <= q.rect[2] && y >= q.rect[1] && y <= q.rect[3]);
      let o;
      if (I.all) o = false;
      else if (!z) { o = voidOpen; const b = o && blockAt(x, y); if (b) base[j * W + i] = b.h + (b.roof === 'flat' ? 0 : (b.rise || 36) / 2); }
      else o = !!(I.outdoor && I.outdoor.includes(z.id)) || !((I.areas && I.areas.includes(z.area)) || (I.zones && I.zones.includes(z.id)));
      open[j * W + i] = o ? 1 : 0;
      if (o) any = true;
    }
  }
  // the distance to the nearest open cell: a two-pass chamfer (3-4) in cells, then units
  const BIG = 1e9;
  for (let k = 0; k < W * H; k++) dist[k] = open[k] ? 0 : BIG;
  const at = (i, j) => (i < 0 || j < 0 || i >= W || j >= H ? BIG : dist[j * W + i]);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = j * W + i;
    dist[k] = Math.min(dist[k], at(i - 1, j) + 3, at(i, j - 1) + 3, at(i - 1, j - 1) + 4, at(i + 1, j - 1) + 4);
  }
  for (let j = H - 1; j >= 0; j--) for (let i = W - 1; i >= 0; i--) {
    const k = j * W + i;
    dist[k] = Math.min(dist[k], at(i + 1, j) + 3, at(i, j + 1) + 3, at(i + 1, j + 1) + 4, at(i - 1, j + 1) + 4);
  }
  for (let k = 0; k < W * H; k++) dist[k] = dist[k] >= BIG / 2 ? Infinity : (dist[k] / 3) * CELL;
  return { cell: CELL, W, H, open, base, dist, any };
}

/** The distance (units) from a point to the open air (0 — in it; Infinity — none on the level). */
export function openAirDistance(map, x, y) {
  if (!map || !map.any) return Infinity;
  const i = Math.min(map.W - 1, Math.max(0, Math.floor(x / map.cell))), j = Math.min(map.H - 1, Math.max(0, Math.floor(y / map.cell)));
  return map.dist[j * map.W + i];
}
