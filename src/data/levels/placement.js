// D200 (user: "badly placed models — firs in the asphalt, things on the verges; review every level"; the placement check
// tools/check-props.mjs): small fixes of generated layouts (the levels drawn from slanted reference pictures put things
// where their tops were drawn), shared by the levels that need them. Data only.
import { PROP_TYPES, propBox } from '../props.js';

/**
 * Trees (`test` on their type) standing in a rock block (`rocks`: [[rect], height]) — on its top (`elev`); ones on the
 * ground just beside a rock round a building (y < `nearY`) — into it; both kept clear of the building's walls
 * (`walls`: [x0, y0, x1, y1]) by their crown; a small tree in a tall one's crown dropped.
 */
export function treesOnRocks(props, rocks, walls, test, nearY = 1400) {
  const trees = props.filter((p) => test.test(p.type));
  const drop = new Set();
  for (const s of trees) if (/small/.test(s.type)) for (const t of trees) if (t !== s && !/small|shrub/.test(t.type) && Math.hypot(t.x - s.x, t.y - s.y) < 40) drop.add(s);
  const inRock = (x, y) => rocks.find(([r]) => x > r[0] && x < r[2] && y > r[1] && y < r[3]);
  return props.filter((p) => !drop.has(p)).map((p) => {
    if (!test.test(p.type) || p.elev) return p;
    const t = PROP_TYPES[p.type], need = Math.max(t.w, t.d) / 2 + 6;
    let rock = inRock(p.x, p.y);
    const q = { ...p };
    if (!rock && p.y < nearY) { // (on the ground by the rock round the building: into the nearest rock)
      let best = null;
      for (const R of rocks) { const [r] = R, cx = Math.max(r[0], Math.min(r[2], p.x)), cy = Math.max(r[1], Math.min(r[3], p.y)), d = Math.hypot(cx - p.x, cy - p.y); if (d < 70 && (!best || d < best.d)) best = { R, d, cx, cy }; }
      if (!best) return p;
      const [r] = best.R;
      q.x = Math.max(r[0] + need, Math.min(r[2] - need, best.cx)); q.y = Math.max(r[1] + need, Math.min(r[3] - need, best.cy));
      rock = best.R;
    }
    if (!rock) return p;
    q.elev = rock[1];
    for (const [x0, y0, x1, y1] of walls) {
      if (y0 === y1 && q.x > Math.min(x0, x1) - need && q.x < Math.max(x0, x1) + need && Math.abs(q.y - y0) < need + 10) q.y = y0 + (q.y < y0 ? -(need + 10) : need + 10);
      if (x0 === x1 && q.y > Math.min(y0, y1) - need && q.y < Math.max(y0, y1) + need && Math.abs(q.x - x0) < need + 10) q.x = x0 + (q.x < x0 ? -(need + 10) : need + 10);
    }
    return inRock(q.x, q.y) ? q : null;
  }).filter(Boolean);
}

/**
 * Props (`test` on their type) sunk into a wall line ([x0, y0, x1, y1, style, gaps]) — pushed off it, out of the wall's
 * thickness (`half`), to the side they stand on; doorways (gaps) and hidden edges left alone.
 */
export function pushOffWalls(props, walls, test, half = 10) {
  return props.map((p) => {
    if (!test.test(p.type)) return p;
    const q = { ...p };
    for (const [x0, y0, x1, y1, style, gaps = []] of walls) {
      if (style === 'edge') continue;
      const b = propBox(q);
      if (y0 === y1) {
        if (b[2] <= Math.min(x0, x1) || b[0] >= Math.max(x0, x1) || gaps.some(([a, c]) => q.x > a && q.x < c)) continue;
        const over = Math.min(b[3], y0 + half) - Math.max(b[1], y0 - half);
        if (over > 0) q.y = Math.round((q.y + (q.y >= y0 ? 1 : -1) * (over + 2)) * 10) / 10;
      } else if (x0 === x1) {
        if (b[3] <= Math.min(y0, y1) || b[1] >= Math.max(y0, y1) || gaps.some(([a, c]) => q.y > a && q.y < c)) continue;
        const over = Math.min(b[2], x0 + half) - Math.max(b[0], x0 - half);
        if (over > 0) q.x = Math.round((q.x + (q.x >= x0 ? 1 : -1) * (over + 2)) * 10) / 10;
      }
    }
    return q;
  });
}

/**
 * D203 (user: "the doors in their frames — not slabs across the rooms; they collide and hide who stands behind"): a
 * doorway's open door — its leaves hinged at its jambs, swung into the room on `side` (+1 east / south, −1 west / north)
 * by `ang` (° from shut, per jamb: 160 — folded back against the wall, 90 — standing open; null — no leaf there).
 * Each entry: [axis of the wall ('x' — it runs along x), its line, gap from, gap to, side, [ang0, ang1]?, type?].
 */
export function doorLeaves(list, type, T2 = 10.5) {
  const out = [];
  for (const [axis, line, g0, g1, side, ang = [160, 160], own = type] of list) {
    const L = (g1 - g0) / 2 - 1.5, ex = axis === 'x', A = ang || [160, 160];
    for (const [hinge, dir, deg] of [[g0 + 1, 1, A[0]], [g1 - 1, -1, A[1]]]) {
      if (deg === null) continue;
      const th = (deg * Math.PI) / 180, along = dir * Math.cos(th), off = side * Math.sin(th), dx = ex ? along : off, dy = ex ? off : along;
      const hx = ex ? hinge : line + side * T2, hy = ex ? line + side * T2 : hinge;
      out.push({ type: own, x: hx + (dx * L) / 2, y: hy + (dy * L) / 2, w: L, yaw: Math.atan2(dy, dx) });
    }
  }
  return out;
}
