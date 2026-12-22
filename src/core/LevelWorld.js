// KILL LIST (D78): the static + door part of a level's world, built from level data (data/levels/*.js): wall boxes,
// furniture footprints, doors (shapes switched off while open) and the room graph the AI routes through (rooms
// connected by doors / openings — a breadth-first walk over ~10 rooms, not A* / navmesh: CLAUDE.md rule 14 keeps
// full pathfinding out; inside a room walkers slide around furniture).
import { CollisionWorld, BLOCK } from '../systems/Collision.js';
import { PROP_TYPES, propBox, propBlocks, propParts } from '../data/props.js';

export const DOOR = {
  openDist: 62,       // units from the door centre (+ half its width) at which a door opens for a character
  stillDist: 26,      // D228: units from the doorway (+ half its width) within which one standing still opens it (else: coming to it)
  openTime: 0.28,     // s to slide open / shut
  closeDelay: 0.9,    // s with nobody near before it shuts
  passable: 0.65,     // open fraction from which it no longer blocks
  unlockDist: 70,     // units: the hero with the key card unlocks the secure door from this close
};

// D88: the training ground's mesh fences / gates stop walkers only (seen and shot through)
// D117 (user: rounds flew through the office glass): glass walls / doors stop walkers AND rounds (seen through)
// D148: a parapet / the ship's bulwark — low: stops walkers, hides a crouching hero (low cover); a railing and an edge
// (a roof's drop, the water — never drawn) stop walkers only
const WALL_BLOCKS = { glass: BLOCK.MOVE | BLOCK.BULLET, fence: BLOCK.MOVE, rail: BLOCK.MOVE, banister: BLOCK.MOVE, edge: BLOCK.MOVE, parapet: BLOCK.MOVE | BLOCK.LOW, bulwark: BLOCK.MOVE | BLOCK.LOW, balustrade: BLOCK.MOVE | BLOCK.LOW, ironfence: BLOCK.MOVE }; // (D170: the mansion's terrace balustrade — low cover; its garden railing — seen and shot through)
const DOOR_BLOCKS = { glass: BLOCK.MOVE | BLOCK.BULLET, gate: BLOCK.MOVE, bar: BLOCK.MOVE }; // (D173: bar — a door with no leaf: the terminal's gangway foot)
/**
 * D173: an open door leaf's collision — circles of radius `r` every `step` units along it. D203 (user: "on every level the
 * doors collide — the hero never walks through them, and the enemies do not see him standing behind one"): it stops
 * walkers, sight and rounds (a solid leaf).
 */
const LEAF = { r: 2.6, step: 5, blocks: BLOCK.ALL, tall: 40 };

/**
 * D216: a hinged (`swing`) door's room side — +1 / −1 across its wall, its second zone's side — and its hinge end (`hinge`:
 * +1 the +x / +y end of the doorway, −1 the other). Shared by its body (here) and its picture (render3d/OfficeScene.js).
 */
export function doorSwing(level, d) {
  const z = d.zones && level.zones.find((q) => q.id === d.zones[1]);
  const c = z ? (d.axis === 'x' ? (z.rect[1] + z.rect[3]) / 2 - d.y : (z.rect[0] + z.rect[2]) / 2 - d.x) : 1;
  return [c < 0 ? -1 : 1, d.hinge || 1];
}

export class LevelWorld {
  /** @param {object} level data/levels/*.js */
  constructor(level) {
    this.level = level;
    this.world = new CollisionWorld();
    const T = level.wallThickness, h = T / 2;
    // walls (end caps overlap the corners)
    for (const w of level.walls) {
      const blocks = WALL_BLOCKS[w.style] ?? BLOCK.ALL;
      for (const [a, b] of wallPieces(w, h)) {
        const s = w.y0 === w.y1 ? this.world.addBox(a, w.y0 - h, b, w.y0 + h, 'wall', blocks) : this.world.addBox(w.x0 - h, a, w.x0 + h, b, 'wall', blocks);
        if (blocks === BLOCK.ALL) s.cover = 'high'; // D82: solid walls are high cover (glass is not)
        else if (blocks & BLOCK.LOW) s.cover = 'low'; // D148: a parapet — crouch behind it
      }
    }
    // D200 (the audit VI-02: the villa's rocks were walked through — the level's blocks are render only): a block with
    // `solid: true` collides as a wall (its whole rect)
    for (const b of level.blocks || []) {
      if (!b.solid) continue;
      const [x0, y0, x1, y1] = b.rect;
      this.world.addBox(x0, y0, x1, y1, 'wall', BLOCK.ALL).cover = 'high';
    }
    // furniture: every standing object collides; bullets / sight by its height (data/props.js propBlocks); D82: cover
    for (const p of level.props) {
      const t = PROP_TYPES[p.type];
      if (t && (t.leaf || t.row || p.row) && p.solid !== false) { // D173 (user: the flat's doors need collision): an open leaf, turned any way —
        // (D200: `row` — a long thick thing turned any way, a hedge: a row of circles that wide along it, its cover and
        // its height theirs — its collision where it is drawn, not a box that ignores its turn)
        const row = p.row || t.row, r = row || LEAF.r, step = row ? row * 1.1 : LEAF.step, blocks = row ? propBlocks(t) || BLOCK.MOVE : (t.h || 0) >= LEAF.tall ? LEAF.blocks : BLOCK.MOVE; // (a low one — a fallen beam — only stops walkers) // (p.row: one turned piece of a boxed kind — a parked truck askew)
        // (D203: along its width as drawn — its quarter turns and its own turn: a leaf / a truck turned `rot` lay across before)
        const B = (((p.rot | 0) & 3) * Math.PI) / 2 + (p.yaw || 0);
        const L = p.w || t.w, c = Math.cos(B), sn = Math.sin(B), n = Math.max(2, Math.ceil(L / step)); // a row of small circles along it
        for (let i = 0; i < n; i++) {
          const k = (i + 0.5) / n - 0.5, s = this.world.add(p.x + c * L * k, p.y + sn * L * k, r, 'prop', blocks);
          s.h = (t.h || 0) + (p.elev || 0); // (its top: a shot / a look from up high passes over a low one)
          if (row && t.cover) s.cover = t.cover;
        }
        continue;
      }
      const blocks = propBlocks(t);
      if (!blocks || p.solid === false) continue; // D83: solid: false — decor standing on something else (plants on a planter)
      let s;
      const parts = propParts(p);
      if (parts) { // D97: a curved prop — its boxes, one cover group (moving along it never "ends" at a box joint)
        const group = {};
        for (const [x0, y0, x1, y1] of parts) { s = this.world.addBox(x0, y0, x1, y1, 'prop', blocks); s.group = group; s.h = (t.h || 0) + (p.elev || 0); if (t.cover) s.cover = t.cover; }
        continue;
      }
      if (t.shape === 'circle') s = this.world.add(p.x, p.y, t.r, 'prop', blocks);
      else { const [x0, y0, x1, y1] = propBox(p); s = this.world.addBox(x0, y0, x1, y1, 'prop', blocks); }
      s.h = (t.h || 0) + (p.elev || 0); // D168: its top (a shot at a man up high passes over a lower one)
      if (t.cover) s.cover = t.cover;
    }
    // doors
    this.doors = level.doors.map((d) => {
      const hw = d.width / 2;
      const shape = d.axis === 'x'
        ? this.world.addBox(d.x - hw, d.y - h + 2, d.x + hw, d.y + h - 2, 'door', DOOR_BLOCKS[d.kind] ?? BLOCK.ALL)
        : this.world.addBox(d.x - h + 2, d.y - hw, d.x + h - 2, d.y + hw, 'door', DOOR_BLOCKS[d.kind] ?? BLOCK.ALL);
      // D216 (user: "every door has its body — he must not walk through it"): a hinged door open stands across its room
      // from its hinge — that leaf is a body while it is open
      let openShape = null;
      if (d.swing) {
        // (D228, user: "a door must not be shot through, open or shut, nor the enemies see him behind it at once"): the
        // open leaf stops rounds and eyes as the shut door does (a glass one — only rounds, as its shut self)
        const [side, hg] = doorSwing(level, d), hx = d.axis === 'x' ? d.x + hg * hw : d.x, hy = d.axis === 'x' ? d.y : d.y + hg * hw;
        const a = h + 1, b = d.width - 8, lo = Math.min(side * a, side * b), hi = Math.max(side * a, side * b), leaf = DOOR_BLOCKS[d.kind] ?? BLOCK.ALL;
        openShape = d.axis === 'x' ? this.world.addBox(hx - hg * 4 - 2.5, hy + lo, hx - hg * 4 + 2.5, hy + hi, 'door', leaf) : this.world.addBox(hx + lo, hy - hg * 4 - 2.5, hx + hi, hy - hg * 4 + 2.5, 'door', leaf);
        openShape.on = false;
      }
      return { def: d, id: d.id, shape, openShape, open: 0, target: 0, locked: !!d.lock, nearAt: -Infinity, lastChangeAt: 0 };
    });
    this.zones = level.zones;
    this._buildLinks();
  }

  doorById(id) { return this.doors.find((d) => d.id === id) || null; }

  /** Room id at a point (rooms do not overlap), or null (inside a wall / outside). */
  zoneAt(x, y) {
    for (const z of this.zones) {
      const r = z.rect;
      if (x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3]) return z.id;
    }
    return null;
  }

  _zone(id) { return this.zones.find((z) => z.id === id); }

  _buildLinks() {
    this.links = [];
    const add = (a, b, x, y, door, o = null) => {
      const A = this._zone(a), B = this._zone(b);
      if (!A || !B) return;
      // which way the boundary runs: rooms stacked north/south share a horizontal wall
      // (D173: a room inside another — the plant's glass office — says it: `sides` [a's, b's] — -1 north / west of it)
      const horiz = o && o.sides ? o.axis !== 'x' : Math.abs(A.rect[3] - B.rect[1]) < 1 || Math.abs(A.rect[1] - B.rect[3]) < 1;
      const sideOf = (Z) => (o && o.sides ? o.sides[Z === A ? 0 : 1] : horiz ? Math.sign((Z.rect[1] + Z.rect[3]) / 2 - y) : Math.sign((Z.rect[0] + Z.rect[2]) / 2 - x));
      const off = 34;
      const pa = horiz ? { x, y: y + sideOf(A) * off } : { x: x + sideOf(A) * off, y };
      const pb = horiz ? { x, y: y + sideOf(B) * off } : { x: x + sideOf(B) * off, y };
      this.links.push({ a, b, pa, pb, door });
    };
    for (const d of this.doors) if (d.def.zones && d.def.zones.length === 2) add(d.def.zones[0], d.def.zones[1], d.def.x, d.def.y, d);
    for (const o of this.level.openings || []) add(o.zones[0], o.zones[1], o.x, o.y, null, o);
    // D203: a building's door between two areas (level.stairs `walk` — the hero goes through it by E, the fade): the
    // people walk through it too — a link from the spot in front of it to its twin's (their route steps through:
    // HumanAISystem._next, `through`)
    for (const s of this.level.stairs || []) {
      const q = s.walk && this.level.stairs.find((o) => o.id === s.to);
      if (!q || s.id > q.id) continue;
      const za = this.zoneAt(s.out[0], s.out[1]), zb = this.zoneAt(q.out[0], q.out[1]);
      if (!za || !zb) continue;
      const pa = { x: s.out[0], y: s.out[1] }, pb = { x: q.out[0], y: q.out[1] };
      pa.through = { out: q.out, door: s.id, twin: q.id, pair: pb }; pb.through = { out: s.out, door: q.id, twin: s.id, pair: pa };
      this.links.push({ a: za, b: zb, pa, pb, door: null, stairs: true });
    }
  }

  /**
   * Waypoints from (x0, y0) to (x1, y1) through the rooms (doors that are unlocked or `canOpen(door)`), written into
   * `out` (array of {x, y}), the goal last. Returns false when there is no way (stays empty).
   */
  route(x0, y0, x1, y1, out, canOpen = null) {
    out.length = 0;
    const za = this.zoneAt(x0, y0), zb = this.zoneAt(x1, y1);
    if (!za || !zb || za === zb) { out.push({ x: x1, y: y1 }); return true; }
    const prev = new Map([[za, null]]);
    const queue = [za];
    while (queue.length) {
      const z = queue.shift();
      if (z === zb) break;
      for (const l of this.links) {
        if (l.door && l.door.locked && !(canOpen && canOpen(l.door))) continue;
        const next = l.a === z ? l.b : l.b === z ? l.a : null;
        if (!next || prev.has(next)) continue;
        prev.set(next, { z, l });
        queue.push(next);
      }
    }
    if (!prev.has(zb)) return false;
    const steps = [];
    for (let z = zb; prev.get(z); z = prev.get(z).z) steps.push(prev.get(z));
    steps.reverse();
    for (const { z, l } of steps) {
      const fromA = l.a === z;
      out.push(fromA ? l.pa : l.pb, fromA ? l.pb : l.pa);
    }
    out.push({ x: x1, y: y1 });
    return true;
  }

  /**
   * D199 (user: "the pointer often shows a wrong way"): the SHORTEST way through the rooms by its length (`route` takes
   * the fewest rooms — a long way round when a near one has one room more): Dijkstra over the rooms, each entered at its
   * doorway's point, the step's cost the walk inside the room to the next doorway and through it. Same output as `route`.
   */
  routeShortest(x0, y0, x1, y1, out, canOpen = null) {
    out.length = 0;
    const za = this.zoneAt(x0, y0), zb = this.zoneAt(x1, y1);
    if (!za || !zb || za === zb) { out.push({ x: x1, y: y1 }); return true; }
    // the nodes: the start, each passable doorway's two sides (each in its room), the goal; a node — [x, y, room, link, side]
    const N = [[x0, y0, za, null, 0]];
    for (const l of this.links) {
      if (l.door && l.door.locked && !(canOpen && canOpen(l.door))) continue;
      N.push([l.pa.x, l.pa.y, l.a, l, 0], [l.pb.x, l.pb.y, l.b, l, 1]);
    }
    const T = N.length;
    N.push([x1, y1, zb, null, 0]);
    const inRoom = new Map(); // room → its nodes
    for (let i = 0; i < N.length; i++) { const z = N[i][2]; if (!inRoom.has(z)) inRoom.set(z, []); inRoom.get(z).push(i); }
    const dist = new Float64Array(N.length).fill(Infinity), prev = new Int32Array(N.length).fill(-1), done = new Uint8Array(N.length);
    dist[0] = 0;
    const relax = (u, v, best) => {
      if (done[v]) return;
      const d = best + Math.hypot(N[v][0] - N[u][0], N[v][1] - N[u][1]);
      if (d < dist[v]) { dist[v] = d; prev[v] = u; }
    };
    for (;;) {
      let u = -1, best = Infinity;
      for (let i = 0; i < N.length; i++) if (!done[i] && dist[i] < best) { best = dist[i]; u = i; }
      if (u < 0 || u === T) break;
      done[u] = 1;
      for (const v of inRoom.get(N[u][2])) if (v !== u) relax(u, v, best); // inside its room (another doorway, the goal)
      if (N[u][3]) relax(u, N[u][4] === 0 ? u + 1 : u - 1, best);         // through its doorway (the twin node beside it)
    }
    if (!Number.isFinite(dist[T])) return false;
    const path = [];
    for (let i = prev[T]; i > 0; i = prev[i]) path.push({ x: N[i][0], y: N[i][1] });
    path.reverse();
    // (the shared link points' own objects, as `route` gives them)
    for (const q of path) out.push(q);
    out.push({ x: x1, y: y1 });
    return true;
  }

  /**
   * Doors: an unlocked door opens while a living character is near it and shuts a moment after the last one left
   * (never on someone standing in the doorway). The shape stops blocking once it is mostly open.
   * @param {Array<{x:number,y:number,radius:number,alive:boolean}>} bodies
   */
  updateDoors(bodies, time, dt) {
    for (const d of this.doors) {
      const D = d.def;
      if (d.forced) d.nearAt = time; // D165: blown open (a breach) — it stays open
      if (!d.locked) {
        // D228 (user: the enemies saw him behind a door at once — it swung open for him lurking beside it): a door opens
        // for one coming to it; one standing still — only from the doorway itself
        const reach = DOOR.openDist + D.width / 2, still = DOOR.stillDist + D.width / 2;
        for (let i = 0; i < bodies.length; i++) {
          const b = bodies[i];
          if (!b.alive) continue;
          const dx = b.x - D.x, dy = b.y - D.y, d2 = dx * dx + dy * dy;
          if (d2 > reach * reach) continue;
          if (d2 <= still * still || -(b.vx || 0) * dx - (b.vy || 0) * dy > 0) { d.nearAt = time; break; }
        }
        const want = time - d.nearAt < DOOR.closeDelay ? 1 : 0;
        if (want === 0 && d.open > 0 && this._blocked(d, bodies)) d.nearAt = time; // someone in the doorway
        else d.target = want;
      } else d.target = 0;
      const prevOpen = d.open;
      const step = dt / DOOR.openTime;
      // D94 (user video: the open gates flickered): at its target the door stays put — before, an open door (target 1 =
      // open 1) fell into the closing branch, dropped a step and reopened the next one (every 1/60 s)
      if (d.target > d.open) d.open = Math.min(d.target, d.open + step);
      else if (d.target < d.open) d.open = Math.max(d.target, d.open - step);
      if (prevOpen === 0 && d.open > 0) d.lastChangeAt = time;
      d.shape.on = d.open < DOOR.passable;
      if (d.openShape) d.openShape.on = d.open > 0.7; // (D216: the hinged leaf open — its body)
    }
  }

  _blocked(d, bodies) {
    const s = d.shape;
    for (const b of bodies) {
      if (!b.alive) continue;
      if (b.x + b.radius > s.minX && b.x - b.radius < s.maxX && b.y + b.radius > s.minY && b.y - b.radius < s.maxY) return true;
    }
    return false;
  }
}

/** Solid pieces [from, to] of a wall line along its main axis, gaps cut out, ends extended by half the thickness. */
export function wallPieces(w, h) {
  const horiz = w.y0 === w.y1;
  let a = (horiz ? Math.min(w.x0, w.x1) : Math.min(w.y0, w.y1)) - h;
  const end = (horiz ? Math.max(w.x0, w.x1) : Math.max(w.y0, w.y1)) + h;
  const out = [];
  const gaps = [...(w.gaps || [])].sort((p, q) => p[0] - q[0]);
  for (const [g0, g1] of gaps) {
    if (g0 > a) out.push([a, g0]);
    a = Math.max(a, g1);
  }
  if (end > a) out.push([a, end]);
  return out;
}
