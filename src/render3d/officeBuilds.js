// D119 (user: remodel the round table, the security console, the planter, the coffee counter, the armchair and the
// water cooler — they looked poor; joined properly, as the conference table): each one built from real low-poly parts
// (boxes, cylinders, discs) whose faces show the matching PARTS of the object's own pictures in the office atlas
// (data/propViews.js) — the seat cushion from the top picture's seat, an arm's front from the front picture's arm, the
// bottle round its cylinder… Parts meet at their edges (no planes crossing in the air), the pictures keep the look.
// Region of a picture: [view, fx0, fy0, fx1, fy1] — a part of that view (fractions; fy from its top).
// Geometry: in the prop's own frame (front → +z), y up, units; the caller (render3d/propViews.js) places it and merges
// it into the office atlas mesh (one draw call, the baked lights, the shadows).
import * as THREE from '../../lib/three.module.js';
import { VEHICLE_HULLS } from '../data/vehicleHulls.js';
import { CAMERA } from '../config/camera.js';

const LEAN = Math.PI / 2 - (CAMERA.tilt * Math.PI) / 180; // (a card turned to the camera — as the sprites)

/** uv rect [u0, v0 (bottom), u1, v1 (top)] of a region in the atlas. */
function uvOf(ctx, reg) {
  const { item, A } = ctx;
  const [view, fx0, fy0, fx1, fy1] = reg;
  const r = item[view] || item.front;
  const [rx, ry, rw, rh] = r;
  return [(rx + 0.5 + fx0 * (rw - 1)) / A.width, 1 - (ry + 0.5 + fy1 * (rh - 1)) / A.height, (rx + 0.5 + fx1 * (rw - 1)) / A.width, 1 - (ry + 0.5 + fy0 * (rh - 1)) / A.height];
}

/** A quad w × h facing +z (centre at the origin) showing a region. */
function quad(ctx, reg, w, h) {
  const g = new THREE.PlaneGeometry(w, h).toNonIndexed();
  const [u0, v0, u1, v1] = uvOf(ctx, reg);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) > 0.5 ? u1 : u0, uv.getY(i) > 0.5 ? v1 : v0);
  return g;
}

/**
 * A box w × h × d standing at (x, y0, z), turned `yaw` about its centre — faces { top, bottom, front, back, left,
 * right } (regions; `side` for both sides, `all` for any face not given; a face set to null is left out).
 */
function box(ctx, out, x, y0, z, w, h, d, f, yaw = 0) {
  const face = (k) => (k in f ? f[k] : (k === 'left' || k === 'right') && f.side ? f.side : f.all || null);
  const put = (g) => { g.translate(0, 0, 0); if (yaw) g.rotateY(yaw); g.translate(x, y0, z); out.push(g); };
  let r;
  if ((r = face('top'))) { const g = quad(ctx, r, w, d); g.rotateX(-Math.PI / 2); g.translate(0, h, 0); put(g); }
  if ((r = face('bottom'))) { const g = quad(ctx, r, w, d); g.rotateX(Math.PI / 2); put(g); }
  if ((r = face('front'))) { const g = quad(ctx, r, w, h); g.translate(0, h / 2, d / 2); put(g); }
  if ((r = face('back'))) { const g = quad(ctx, r, w, h); g.rotateY(Math.PI); g.translate(0, h / 2, -d / 2); put(g); }
  if ((r = face('left'))) { const g = quad(ctx, r, d, h); g.rotateY(-Math.PI / 2); g.translate(-w / 2, h / 2, 0); put(g); }
  if ((r = face('right'))) { const g = quad(ctx, r, d, h); g.rotateY(Math.PI / 2); g.translate(w / 2, h / 2, 0); put(g); }
}

/**
 * A cylinder (radius r, height h) standing at (x, y0, z): its side shows `side` projected as the front picture sees a
 * round thing (u = (sin θ + 1) / 2 — the front half exact, the back half mirrored); `top` — a cap, planar.
 */
function cyl(ctx, out, x, y0, z, r, h, side, top = null, seg = 18, r1 = r) {
  if (side) {
    const g = new THREE.CylinderGeometry(r1, r, h, seg, 1, true).toNonIndexed();
    const [u0, v0, u1, v1] = uvOf(ctx, side);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const px = p.getX(i), py = p.getY(i), rr = py > 0 ? r1 : r;
      const k = Math.min(1, Math.max(0, (px / rr + 1) / 2));
      uv.setXY(i, u0 + (u1 - u0) * k, py > 0 ? v1 : v0);
    }
    g.translate(x, y0 + h / 2, z);
    out.push(g);
  }
  if (top) out.push(disc(ctx, x, y0 + h, z, r1, top, seg));
}

/** A flat disc of radius r at height y (facing up), its picture planar from `reg` (the region's square). */
function disc(ctx, x, y, z, r, reg, seg = 28) {
  const g = new THREE.CircleGeometry(r, seg).toNonIndexed();
  g.rotateX(-Math.PI / 2);
  const [u0, v0, u1, v1] = uvOf(ctx, reg);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, u0 + (u1 - u0) * (p.getX(i) / r + 1) / 2, v0 + (v1 - v0) * (1 - (p.getZ(i) / r + 1) / 2));
  g.translate(x, y, z);
  return g;
}

/**
 * D158 (user: the open containers want their roof): a container's roof — its corrugated side picture laid flat along
 * its length (w across, len along z), at height y; seen from above and from below (through the open side).
 */
function roof(ctx, out, x, y, z, w, len, reg) {
  for (const up of [true, false]) {
    const g = quad(ctx, reg, len, w);
    g.rotateX(up ? -Math.PI / 2 : Math.PI / 2);
    g.rotateY(Math.PI / 2);
    g.translate(x, y - (up ? 0 : 0.3), z);
    out.push(g);
  }
}

/** A quad standing up (w × h, bottom at y0), turned `yaw` — foliage bands. */
function plane(ctx, out, x, y0, z, w, h, reg, yaw = 0) {
  const g = quad(ctx, reg, w, h);
  g.translate(0, h / 2, 0);
  if (yaw) g.rotateY(yaw);
  g.translate(x, y0, z);
  out.push(g);
}

// ---------------------------------------------------------------------------------------------------------------------
// The six objects. W × D — the prop's footprint (data/props.js), H — its drawn height (catalogue proportions).
export const OFFICE_BUILDS = {
  /** Round meeting table: a wooden disc with its edge band, a steel column, a cross foot. */
  roundTable(ctx, out, W, D, H) {
    const R = Math.min(W, D) / 2, T = 1.3, wood = ['front', 0.02, 0.0, 0.98, 0.045], steel = ['front', 0.45, 0.3, 0.55, 0.6];
    out.push(disc(ctx, 0, H, 0, R, ['top', 0, 0, 1, 1], 36));
    cyl(ctx, out, 0, H - T, 0, R, T, wood, null, 36);
    out.push(disc(ctx, 0, H - T, 0, R * 0.98, ['top', 0.2, 0.2, 0.8, 0.8], 24)); // (its underside, flipped below)
    out[out.length - 1].rotateX(Math.PI).translate(0, 2 * (H - T), 0);
    cyl(ctx, out, 0, 1.2, 0, R * 0.075, H - T - 1.2, steel, null, 12);
    cyl(ctx, out, 0, H - T - 1.6, 0, R * 0.2, 1.6, steel, null, 14, R * 0.12); // the plate under the top
    for (const a of [Math.PI / 4, -Math.PI / 4]) box(ctx, out, 0, 0, 0, R * 1.5, 1.2, 2.2, { all: steel, bottom: null }, a);
  },

  /** Water cooler: the white cabinet (its front with the taps), the blue bottle on top, its cap. */
  waterCooler(ctx, out, W, D, H) {
    const bw = W * 0.86, bd = D * 0.86, by0 = H * 0.03, bh = H * 0.66;
    box(ctx, out, 0, by0, 0, bw, bh, bd, {
      front: ['front', 0.07, 0.31, 0.93, 0.97], back: ['back', 0.07, 0.31, 0.93, 0.97],
      left: ['left', 0.07, 0.31, 0.93, 0.97], right: ['right', 0.07, 0.31, 0.93, 0.97], top: ['top', 0.03, 0.03, 0.97, 0.97],
    });
    box(ctx, out, 0, 0, 0, bw * 0.9, by0, bd * 0.9, { all: ['front', 0.3, 0.975, 0.7, 0.99], top: null, bottom: null }); // the plinth
    cyl(ctx, out, 0, by0 + bh, 0, W * 0.34, H - by0 - bh, ['front', 0.15, 0.0, 0.85, 0.3], ['top', 0.13, 0.13, 0.87, 0.87], 20, W * 0.3);
  },

  /**
   * Coffee counter (D122, user: the old look back, the machine itself worked out, no extra cups): the cabinet and the
   * counter slab with the whole top picture on it (as before — the paper cups are part of that picture), and the espresso
   * machine modelled from its own pictures (measured on them: front x 0.07…0.66, the side profile): the body at the back,
   * the head overhanging the front (its panel and gauge), the group head under it (the portafilters), the cup recess, the
   * drip tray standing out in front with its grille on top.
   */
  coffeeCounter(ctx, out, W, D, H) {
    const cabH = H * 0.52, slab = H * 0.075;
    box(ctx, out, 0, 0, 0, W * 0.97, cabH, D * 0.94, {
      front: ['front', 0.02, 0.47, 0.98, 0.995], back: ['back', 0.02, 0.47, 0.98, 0.995],
      left: ['left', 0.03, 0.47, 0.97, 0.995], right: ['right', 0.03, 0.47, 0.97, 0.995], top: null,
    });
    box(ctx, out, 0, cabH, 0, W, slab, D, {
      top: ['top', 0, 0, 1, 1], front: ['front', 0, 0.40, 1, 0.47], back: ['back', 0, 0.40, 1, 0.47],
      left: ['left', 0, 0.40, 1, 0.47], right: ['right', 0, 0.40, 1, 0.47],
    });
    // the machine: x 0.07…0.66 of the width; a part = its depth d0…d1 (from the rear) and its height fy0…fy1 (of the
    // picture, from its top — the counter top is at fy 0.405); each face the matching piece of that view
    const fx0 = 0.07, fx1 = 0.66, mx = -W / 2 + ((fx0 + fx1) / 2) * W, mw = (fx1 - fx0) * W;
    const yOf = (fy) => H * (1 - fy);
    const part = (d0, d1, fy0, fy1, topReg, front = ['front', fx0, fy0, fx1, fy1], w = mw) => {
      const z = -D / 2 + ((d0 + d1) / 2) * D, d = (d1 - d0) * D;
      box(ctx, out, mx, yOf(fy1), z, w, yOf(fy0) - yOf(fy1), d, {
        front, back: ['back', 1 - fx1, fy0, 1 - fx0, fy1], top: topReg, bottom: ['front', 0.3, 0.12, 0.34, 0.14],
        left: ['left', d0, fy0, d1, fy1], right: ['right', 1 - d1, fy0, 1 - d0, fy1],
      });
    };
    part(0.12, 0.57, 0.0, 0.405, ['top', 0.04, 0.09, 0.66, 0.57]);                                       // the body
    part(0.57, 0.68, 0.02, 0.17, ['top', 0.04, 0.57, 0.66, 0.68]);                                      // the head (panel, gauge)
    part(0.57, 0.64, 0.17, 0.26, null, ['front', fx0 + 0.04, 0.17, fx1 - 0.04, 0.26], mw * 0.86);       // the group head
    part(0.57, 0.89, 0.31, 0.405, ['top', 0.06, 0.68, 0.64, 0.89], ['front', fx0, 0.31, fx1, 0.405], mw * 0.94); // the drip tray
  },
  /** Long planter: a concrete trough, the leaves above it (the front band along, two turned for volume, the crown top). */
  planter(ctx, out, W, D, H) {
    const th = H * 0.58, tw = W * 0.88, td = D * 0.9;
    box(ctx, out, 0, 0, 0, tw, th, td, {
      front: ['front', 0.06, 0.42, 0.94, 1], back: ['back', 0.06, 0.42, 0.94, 1],
      left: ['left', 0.24, 0.5, 0.85, 1], right: ['right', 0.15, 0.5, 0.76, 1],
      top: ['top', 0, 0, 1, 1], // (the leaves seen from above fill the trough to its rim)
    });
    const lh = H - th + H * 0.08, ly = th - H * 0.08;
    plane(ctx, out, 0, ly, 0, W, lh, ['front', 0, 0, 1, 0.46]);
    plane(ctx, out, -W * 0.02, ly, -td * 0.2, W * 0.96, lh * 0.9, ['back', 0, 0.04, 1, 0.46], 0.06);
    plane(ctx, out, W * 0.02, ly, td * 0.2, W * 0.96, lh * 0.85, ['front', 0, 0.06, 1, 0.46], -0.05);
    const g = quad(ctx, ['top', 0, 0, 1, 1], W, D * 1.4); g.rotateX(-Math.PI / 2); g.translate(0, th + (H - th) * 0.55, 0); out.push(g);
  },

  /** Lounge armchair: two arms, the seat block, the back, the cushion, a steel rail and legs. */
  armchair(ctx, out, W, D, H) {
    const aw = W * 0.16, legH = H * 0.27, armTop = H * 0.82, seatTop = H * 0.58, backD = D * 0.3;
    const leather = ['top', 0.42, 0.55, 0.58, 0.7], steel = ['front', 0.04, 0.69, 0.96, 0.715];
    for (const sx of [-1, 1]) { // the arms
      const outer = sx < 0 ? ['left', 0.02, 0.22, 0.98, 0.76] : ['right', 0.02, 0.22, 0.98, 0.76];
      box(ctx, out, sx * (W / 2 - aw / 2), legH, 0, aw, armTop - legH, D * 0.98, {
        top: sx < 0 ? ['top', 0.0, 0.0, 0.17, 1] : ['top', 0.83, 0.0, 1.0, 1],
        front: sx < 0 ? ['front', 0.0, 0.18, 0.16, 0.69] : ['front', 0.84, 0.18, 1.0, 0.69],
        back: sx < 0 ? ['back', 0.84, 0.18, 1.0, 0.69] : ['back', 0.0, 0.18, 0.16, 0.69],
        left: sx < 0 ? outer : leather, right: sx < 0 ? leather : outer,
      });
    }
    const iw = W - 2 * aw;
    // the seat block (its front: the cushion's front) and the back rest
    box(ctx, out, 0, legH, backD / 2 * 0.2, iw, seatTop - legH, D * 0.98 - backD * 0.2, {
      top: ['top', 0.17, 0.28, 0.83, 1], front: ['front', 0.16, 0.42, 0.84, 0.69], left: leather, right: leather, back: null,
    });
    box(ctx, out, 0, legH, -D * 0.49 + backD / 2, iw, H - legH, backD, {
      top: ['top', 0.17, 0.0, 0.83, 0.28], front: ['front', 0.16, 0.0, 0.84, 0.42], back: ['back', 0.16, 0.0, 0.84, 0.69],
      left: leather, right: leather,
    });
    // the steel rail round the base and four legs
    box(ctx, out, 0, legH - 1, 0, W * 0.97, 1, D * 0.95, { all: steel, top: null });
    for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(ctx, out, lx * (W / 2 - 1.2), 0, lz * (D / 2 - 1.4), 1.3, legH - 1, 1.3, { all: steel, top: null, bottom: null });
  },

  /** Security console: two drawer pedestals, a modesty panel, the desk top (its outline), four monitors on an arc. */
  console(ctx, out, W, D, H) {
    const deskY = H * 0.53, slab = H * 0.09, top = deskY + slab;
    const cab = ['front', 0.05, 0.55, 0.15, 0.62];
    for (const sx of [-1, 1]) {
      const pw = W * 0.19, x = sx * (W / 2 - pw / 2 - W * 0.01);
      box(ctx, out, x, 0, -D * 0.08, pw, deskY, D * 0.62, {
        front: sx < 0 ? ['front', 0.01, 0.47, 0.2, 1] : ['front', 0.8, 0.47, 0.99, 1],
        back: sx < 0 ? ['back', 0.8, 0.47, 0.99, 1] : ['back', 0.01, 0.47, 0.2, 1],
        left: sx < 0 ? ['front', 0.02, 0.5, 0.18, 1] : cab, right: sx < 0 ? cab : ['front', 0.82, 0.5, 0.98, 1], top: null,
      });
    }
    box(ctx, out, 0, H * 0.18, -D * 0.33, W * 0.6, deskY - H * 0.18, 1.6, { front: ['back', 0.2, 0.5, 0.8, 0.8], back: ['back', 0.2, 0.5, 0.8, 0.8], top: null, bottom: null });
    // the desk top: its own outline (the curved front), the edge band from the side pictures, the top picture on it
    if (ctx.outline) for (const loop of ctx.outline) out.push(ctx.outlineWalls(loop, W, D, H, ctx.item, ctx.A, top, Math.min(1, 0.02 * Math.min(W, D)), deskY));
    const tq = quad(ctx, ['top', 0, 0, 1, 1], W, D); tq.rotateX(-Math.PI / 2); tq.translate(0, top, 0); out.push(tq);
    // four monitors on a gentle arc at the back, each on a short stand
    const n = 4, mw = W * 0.205, mh = H * 0.27, gap = W * 0.008;
    for (let i = 0; i < n; i++) {
      const k = i - (n - 1) / 2, x = k * (mw + gap) * 0.98, yaw = -k * 0.16, z = -D * 0.3 + Math.abs(k) * D * 0.07;
      const f0 = 0.07 + i * 0.215, f1 = f0 + 0.2;
      box(ctx, out, x, top + H * 0.05, z, mw, mh, 1.4, { front: ['front', f0, 0.02, f1, 0.3], back: ['back', 1 - f1, 0.02, 1 - f0, 0.3], top: cab, side: cab, bottom: cab }, yaw);
      box(ctx, out, x, top, z, mw * 0.08, H * 0.05, 1, { all: cab, top: null, bottom: null }, yaw);
    }
  },

  // D150 (user: the open containers showed voids — the top picture of their wooden floor lay at the roof, their open
  // sides see-through to nothing): built from real parts — the floor down on the ground, the closed walls (inside and
  // out: double-sided), the frame's rails and corner posts, the door leaves swung open; no roof (as in the reference,
  // the cargo seen inside from above).
  /** A container open along its left side (−x; the swung doors' room is that side's strip of the footprint). */
  containerOpenSide(ctx, out, W, D, H) {
    const bx0 = -W / 2 + W * 0.29, bx1 = W / 2, bw = bx1 - bx0, cx = (bx0 + bx1) / 2, side = ['right', 0, 0, 1, 1], rail = ['right', 0, 0, 1, 0.07];
    const fl = quad(ctx, ['top', 0.3, 0.012, 0.985, 0.988], bw, D * 0.98); fl.rotateX(-Math.PI / 2); fl.translate(cx, 1.2, 0); out.push(fl);
    plane(ctx, out, bx1, 0, 0, D, H, side, Math.PI / 2);                                  // the closed long side
    // (D158: its corrugated roof — D160: a prop of its own, mt_container_roof_side: hidden while the hero is inside)
    plane(ctx, out, cx, 0, D / 2, bw, H, ['right', 0, 0, 0.2, 1], 0);                     // the ends
    plane(ctx, out, cx, 0, -D / 2, bw, H, ['right', 0.8, 0, 1, 1], Math.PI);
    box(ctx, out, bx0, H - 3, 0, 2.4, 3, D, { all: rail, bottom: null });                // the open side's top rail, its sill
    box(ctx, out, bx0, 0, 0, 2.4, 2.6, D, { all: rail, bottom: null });
    box(ctx, out, bx1 - 1.2, H - 2.4, 0, 2.4, 2.4, D, { all: rail, bottom: null });      // the top frame round the open top
    for (const z of [-D / 2 + 1.2, D / 2 - 1.2]) box(ctx, out, cx, H - 2.4, z, bw, 2.4, 2.4, { all: rail, bottom: null });
    for (const z of [-D / 2 + 1.5, D / 2 - 1.5]) box(ctx, out, bx0, 0, z, 3, H, 3, { all: ['right', 0, 0, 0.02, 1], bottom: null });
    // two leaves swung out from the open side's ends (55° off it)
    const L = Math.min(D * 0.1, (W * 0.27) / Math.sin(0.96)), th = 0.96;
    for (const sg of [1, -1]) {
      const g = quad(ctx, ['right', sg > 0 ? 0 : 0.9, 0, sg > 0 ? 0.1 : 1, 1], L, H);
      g.translate(L / 2, H / 2, 0);
      g.rotateY(sg > 0 ? Math.PI / 2 + th : -(Math.PI / 2 + th));
      g.translate(bx0, 0, sg * (D / 2 - 1.5));
      out.push(g);
    }
  },

  /** A container open at its front end (+z; the swung doors' room is the front strip of the footprint). */
  containerOpenEnd(ctx, out, W, D, H) {
    const bw = Math.min(W, 73.1), bx = bw / 2, dz = D * 0.07, zb = -D / 2, zf = D / 2 - dz, len = zf - zb, cz = (zb + zf) / 2;
    const fl = quad(ctx, ['top', 0.16, 0.01, 0.985, 0.92], bw, len); fl.rotateX(-Math.PI / 2); fl.translate(0, 1.2, cz); out.push(fl);
    plane(ctx, out, -bx, 0, cz, len, H, ['left', 0, 0, 0.93, 1], -Math.PI / 2);         // the long sides
    plane(ctx, out, bx, 0, cz, len, H, ['left', 0, 0, 0.93, 1], Math.PI / 2);
    plane(ctx, out, 0, 0, zb, bw, H, ['front', 0.12, 0, 0.88, 1], Math.PI);              // the closed back end
    // (D158: its roof — D160: mt_container_roof_end, apart)
    const rail = ['left', 0, 0, 0.93, 0.07];
    box(ctx, out, 0, H - 3, zf, bw, 3, 2.4, { all: ['front', 0.12, 0, 0.88, 0.07], bottom: null }); // the open end's header
    for (const x of [-bx + 1.2, bx - 1.2]) box(ctx, out, x, H - 2.4, cz, 2.4, 2.4, len, { all: rail, bottom: null });
    for (const x of [-bx + 1.5, bx - 1.5]) box(ctx, out, x, 0, zf - 1.5, 3, H, 3, { all: ['front', 0.12, 0, 0.16, 1], bottom: null });
    // the two door leaves swung open (120° from shut)
    const Lw = bw / 2, a = (2 * Math.PI) / 3;
    for (const sg of [-1, 1]) {
      const g = quad(ctx, sg < 0 ? ['front', 0.12, 0, 0.5, 1] : ['front', 0.5, 0, 0.88, 1], Lw, H);
      g.translate(Lw / 2, H / 2, 0);
      g.rotateY(sg < 0 ? -a : a - Math.PI);
      g.translate(sg * bx, 0, zf);
      out.push(g);
    }
  },

  /** D158 / D160: the open containers' roofs — props of their own (hidden while the hero is inside). */
  containerRoofSide(ctx, out, W, D, H) { const bx0 = -W / 2 + W * 0.29, bw = W / 2 - bx0; roof(ctx, out, (bx0 + W / 2) / 2, H, 0, bw, D, ['right', 0, 0.04, 1, 0.96]); },
  containerRoofEnd(ctx, out, W, D, H) { const bw = Math.min(W, 73.1), zb = -D / 2, zf = D / 2 - D * 0.07; roof(ctx, out, 0, H, (zb + zf) / 2, bw, zf - zb, ['left', 0, 0.04, 0.93, 0.96]); },

  /**
   * D151: a door frame (the user's extra set) on its wall, stretched to its doorway W: two jambs of the catalogue's
   * thickness (the picture's side strips, never stretched) and the head across (its top strip) — its back on the wall.
   */
  doorFrame(ctx, out, W, D, H) {
    const [jf, hf, W0] = ctx.m.frame, jw = jf * W0, hh = H * hf, both = !!ctx.p.through; // (D156: a doorway's frame — through the wall, cased on both faces)
    for (const s of [-1, 1]) {
      const reg = s < 0 ? ['front', 0, 0, jf, 1] : ['front', 1 - jf, 0, 1, 1];
      box(ctx, out, s * (W / 2 - jw / 2), 0, 0, jw, H, D, { front: reg, top: ['top', s < 0 ? 0 : 1 - jf, 0, s < 0 ? jf : 1, 1], side: reg, back: both ? reg : null, bottom: null });
    }
    const head = ['front', jf, 0, 1 - jf, hf];
    box(ctx, out, 0, H - hh, 0, W - 2 * jw, hh, D, { front: head, top: ['top', jf, 0, 1 - jf, 1], bottom: head, back: both ? head : null, left: null, right: null });
  },

  /**
   * D151: a stair's flight from the user's flight pictures (oak with white risers / the fire escape's steel), sized to
   * the stair it is laid on (W × D, rising H from its front +z to its back), `steps` of them: each tread a band of the
   * top picture (its four treads, front to back), each riser a band of the front picture's steps (under its rail).
   */
  stairFlight(ctx, out, W, D, H) {
    const f = ctx.m.flight, n = Math.max(1, ctx.p.steps | 0 || 4), d = D / n, h = H / n;
    for (let i = 0; i < n; i++) {
      const k = Math.min(3, Math.floor((i * 4) / n)), z0 = D / 2 - i * d;
      const tr = quad(ctx, ['top', f.top[0], 1 - (k + 1) / 4, f.top[1], 1 - k / 4], W, d);
      tr.rotateX(-Math.PI / 2); tr.translate(0, (i + 1) * h, z0 - d / 2); out.push(tr);
      const rs = quad(ctx, ['front', f.riser[0], 1 - (f.rise * (k + 1)) / 4, f.riser[1], 1 - (f.rise * k) / 4], W, h);
      rs.translate(0, i * h + h / 2, z0); out.push(rs);
    }
  },

  /**
   * D173 (user: the cars "double and awful" — the hood and the boot floated at the roof's height over the side
   * pictures): a car's body lofted from its pictures' silhouettes (data/vehicleHulls.js — their visual hull): stations
   * along its length, each a section from the sill to the roof line, as wide as the plan there and the end pictures at
   * each height (the cabin narrows). Each face shows the picture that looks its way (projected: top / side / end), so
   * from the tilted camera the hood lies low, the windscreen slopes, the roof is up — one body, no floating plane.
   */
  hull(ctx, out, W, D, H) {
    const P = VEHICLE_HULLS[ctx.key];
    if (!P) return;
    const longZ = P.long === 'z', La = longZ ? D : W, Sw = longZ ? W : D, N = P.side.length, J = P.end.length, LV = 10; // (D178: 10 levels — a smoother cabin)
    const endAt = (yf) => { const j = Math.min(J - 1, Math.max(0, yf * J - 0.5)), j0 = Math.floor(j), j1 = Math.min(J - 1, j0 + 1), t = j - j0; return [P.end[j0][0] + (P.end[j1][0] - P.end[j0][0]) * t, P.end[j0][1] + (P.end[j1][1] - P.end[j0][1]) * t]; };
    // the sections (the stations whose roof line is up: the picture's empty ends left out)
    const secs = [];
    for (let k = 0; k < N; k++) {
      const [b, t] = P.side[k], [p0, p1] = P.plan[k];
      if (t - b < 0.04 || p1 - p0 < 0.02) continue;
      const a = (-0.5 + (k + 0.5) / N) * La, pts = [];
      const lvl = (i) => b + (t - b) * (i / (LV - 1));
      const span = (yf) => { const [e0, e1] = endAt(yf); let s0 = Math.max(p0, e0), s1 = Math.min(p1, e1); if (s1 - s0 < 0.02) { const m = (s0 + s1) / 2; s0 = m - 0.01; s1 = m + 0.01; } return [s0 * Sw, s1 * Sw]; };
      for (let i = 0; i < LV; i++) pts.push([span(lvl(i))[1], lvl(i) * H]);          // the right side up…
      for (let i = LV - 1; i >= 0; i--) pts.push([span(lvl(i))[0], lvl(i) * H]);     // …the left side down
      secs.push({ a, pts });
    }
    if (secs.length < 2) return;
    // the first / last section moved out to the body's very ends (half a station)
    secs[0].a -= La / N / 2; secs[secs.length - 1].a += La / N / 2;
    const V = (a, s, y) => (longZ ? [s, y, a] : [a, y, s]);
    const pos = [], uvs = [], nor = [];
    const face = (A3, B3, C3, cap = false) => {
      const ux = B3[0] - A3[0], uy = B3[1] - A3[1], uz = B3[2] - A3[2], vx = C3[0] - A3[0], vy = C3[1] - A3[1], vz = C3[2] - A3[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz);
      if (l < 1e-6) return;
      nx /= l; ny /= l; nz /= l;
      // the picture that looks this way: from above (a little favoured — the camera looks down), a side, an end.
      // D178 (the audit: tail-lights on the van's sides, glass shards on the compact's): a side's strip shows the top or
      // its side's picture only; the end pictures only on the two end caps
      const ax = Math.abs(nx), az = Math.abs(nz), up = ny * 1.15;
      const sideN = longZ ? nx : nz, endN = longZ ? nz : nx;
      let view;
      if (cap) view = up >= Math.abs(endN) ? 'top' : longZ ? (nz > 0 ? 'front' : 'back') : (nx > 0 ? 'right' : 'left');
      else if (up >= Math.abs(sideN)) view = 'top';
      else view = longZ ? (nx > 0 ? 'right' : 'left') : (nz > 0 ? 'front' : 'back');
      for (const q of [A3, B3, C3]) { pos.push(q[0], q[1], q[2]); nor.push(nx, ny, nz); uvs.push(...hullUV(ctx, view, q, W, D, H)); }
    };
    const quadF = (a, b, c, d) => { face(a, b, c); face(a, c, d); };
    const M = secs[0].pts.length;
    for (let k = 0; k + 1 < secs.length; k++) {
      const s0 = secs[k], s1 = secs[k + 1];
      for (let i = 0; i < M; i++) {
        const i1 = (i + 1) % M;
        if (i === M - 1) continue; // (the bottom — never seen)
        const a0 = V(s0.a, s0.pts[i][0], s0.pts[i][1]), a1 = V(s0.a, s0.pts[i1][0], s0.pts[i1][1]);
        const b0 = V(s1.a, s1.pts[i][0], s1.pts[i][1]), b1 = V(s1.a, s1.pts[i1][0], s1.pts[i1][1]);
        // outward: the section's points run right-up then left-down (counter-clockwise seen from −a)
        if (longZ) quadF(a0, a1, b1, b0); else quadF(a0, b0, b1, a1);
      }
    }
    // the ends: a fan over each end section (its centre at mid-height)
    for (const [s, sg] of [[secs[0], -1], [secs[secs.length - 1], 1]]) {
      let cs = 0, cy = 0;
      for (const q of s.pts) { cs += q[0]; cy += q[1]; }
      const C = V(s.a, cs / M, cy / M);
      for (let i = 0; i < M; i++) {
        const p0 = V(s.a, s.pts[i][0], s.pts[i][1]), p1 = V(s.a, s.pts[(i + 1) % M][0], s.pts[(i + 1) % M][1]);
        if ((sg > 0) !== longZ) face(C, p1, p0, true); else face(C, p0, p1, true);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    out.push(g);
  },

  /**
   * D173 (user: the cones too): a round thing turned on a lathe — its radius by height from the front picture
   * (data/vehicleHulls.js), the front picture wrapped round it (the back half mirrored), its square foot plate (the
   * top picture on it) under it.
   */
  lathe(ctx, out, W, D, H) {
    const P = VEHICLE_HULLS[ctx.key];
    if (!P) return;
    const R = P.lathe, n = R.length - 1, foot = P.foot * H, seg = 16;
    // (D181, the audit: the cistern columns' plates showed the whole top picture — a pale ring on a black square: the
    // plate's top now its own band of the front picture)
    if (foot > 0.2) box(ctx, out, 0, 0, 0, W * 0.96, foot, D * 0.96, { top: ['front', 0.1, 1 - P.foot, 0.9, 1 - P.foot * 0.6], all: ['front', 0, 1 - P.foot, 1, 1], bottom: null });
    const j0 = foot > 0.2 ? Math.max(1, Math.round(P.foot * n)) : 0;
    const pts = [];
    for (let j = j0; j <= n; j++) pts.push(new THREE.Vector2(Math.max(0.05, R[j] * W), (j / n) * H));
    // its top: the top picture on a disc (D181: the front picture's top rows smeared to the middle — a cracked log end)
    const rt = Math.max(0.05, R[n] * W);
    if (rt > 0.6) out.push(disc(ctx, 0, H, 0, rt, ['top', Math.max(0, 0.5 - R[n]), Math.max(0, 0.5 - R[n] * W / D), Math.min(1, 0.5 + R[n]), Math.min(1, 0.5 + R[n] * W / D)], 18));
    else pts.push(new THREE.Vector2(0.01, H));
    const g = new THREE.LatheGeometry(pts, seg).toNonIndexed();
    g.computeVertexNormals();
    const p = g.attributes.position, uv = g.attributes.uv;
    // (D213, the QA: a slit and smeared stripes down a lathe's sides — a triangle across the seam took the front picture at
    // one corner and the back one at the others: each triangle is the side of its middle now)
    for (let i = 0; i < p.count; i += 3) {
      const side = p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2) >= 0 ? 'front' : 'back';
      for (let k = i; k < i + 3; k++) uv.setXY(k, ...hullUV(ctx, side, [p.getX(k), p.getY(k), p.getZ(k)], W, D, H));
    }
    out.push(g);
  },
};

/** D173: a face (a, b, c — [x, y, z]) with its normal, each corner's uv by its picture's projection (hullUV). */
function projFace(ctx, pos, nor, uvs, view, a, b, c, W, D, H) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const l = Math.hypot(nx, ny, nz);
  if (l < 1e-9) return;
  nx /= l; ny /= l; nz /= l;
  for (const q of [a, b, c]) { pos.push(q[0], q[1], q[2]); nor.push(nx, ny, nz); uvs.push(...hullUV(ctx, view, q, W, D, H)); }
}
const geoOf = (pos, nor, uvs) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return g;
};

Object.assign(OFFICE_BUILDS, {
  /**
   * D173 (user: "gaps on the columns" — the mansion's gate / fence piers drawn as one box: the cap lay at the finial's
   * height, the shaft's cracks showed the snow): a stone pier from its parts — the base, the shaft (narrower), the cap
   * and its ball finial — each showing its band of the front picture (`m.pier`: the bands' tops, from the top: the
   * ball's, the cap's, the base's; the shaft's width); a pier with a lantern on it (`p.lamp`) has no ball.
   */
  pier(ctx, out, W, D, H) {
    const P = ctx.m.pier, [fBall, fCap, fBase, sw] = P, k = (1 - 2 * sw);
    const yBase = H * (1 - fBase), yCap = H * (1 - fCap), yTop = H * (1 - fBall);
    const band = (f0, f1, x0 = 0, x1 = 1) => ['front', x0, f0, x1, f1];
    box(ctx, out, 0, 0, 0, W, yBase, D, { side: band(fBase, 1), front: band(fBase, 1), back: band(fBase, 1), top: band(fBase, fBase + 0.02), bottom: null });
    box(ctx, out, 0, yBase, 0, W * k, yCap - yBase, D * k, { side: band(fCap, fBase, sw, 1 - sw), front: band(fCap, fBase, sw, 1 - sw), back: band(fCap, fBase, sw, 1 - sw), top: null, bottom: null });
    box(ctx, out, 0, yCap, 0, W, yTop - yCap, D, { side: band(fBall, fCap), front: band(fBall, fCap), back: band(fBall, fCap), top: ['top', 0, 0, 1, 1], bottom: null });
    if (ctx.p.lamp) return;
    const r = Math.min(W, D) * 0.22, g = new THREE.SphereGeometry(r, 12, 8).toNonIndexed();
    const [u0, v0, u1, v1] = uvOf(ctx, band(0, fBall, 0.5 - 0.22, 0.5 + 0.22));
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, u0 + (u1 - u0) * (p.getX(i) / r + 1) / 2, v0 + (v1 - v0) * (p.getY(i) / r + 1) / 2);
    g.translate(0, yTop + r * 0.9, 0);
    out.push(g);
  },

  /**
   * D173 (user: "no gates" — the open gate was one box of its pictures: two black slabs in the drive): one leaf of a
   * gate (or a door) — a thin double-sided panel showing a region of a picture (`m.leaf`: [view, fx0, fy0, fx1, fy1]),
   * `m.repeat` times across its width (the bars keep their spacing on a wide leaf).
   */
  pictureLeaf(ctx, out, W, D, H) {
    const reg = ctx.m.leaf, n = Math.max(1, ctx.m.repeat | 0), w = W / n;
    for (let i = 0; i < n; i++) for (const back of [false, true]) {
      const g = quad(ctx, reg, w, H);
      if (back) g.rotateY(Math.PI);
      g.translate(-W / 2 + w * (i + 0.5), H / 2, back ? -0.6 : 0.6);
      out.push(g);
    }
  },

  /**
   * D173 (user: "square bushes"): a clipped hedge with a rounded top — its sides along the top picture's outline up to
   * 62 % of its height (the side pictures on them), then two bevels drawing in to the top (the top picture on them and
   * on the top) — straight, an L, a bend: any outline.
   */
  hedge(ctx, out, W, D, H) {
    const loops = ctx.outline;
    if (!loops || !loops.length) { box(ctx, out, 0, 0, 0, W, H, D, { top: ['top', 0, 0, 1, 1], all: ['front', 0, 0, 1, 1], bottom: null }); return; }
    const r = Math.min(7, 0.2 * Math.min(W, D)), h0 = H * 0.62, h1 = H * 0.87;
    for (const loop of loops) {
      out.push(ctx.outlineWalls(loop, W, D, H, ctx.item, ctx.A, h0));
      const P = loop.map(([x, z]) => [x * W, z * D]), n = P.length;
      let area = 0;
      for (let i = 0; i < n; i++) { const [x0, z0] = P[i], [x1, z1] = P[(i + 1) % n]; area += x0 * z1 - x1 * z0; }
      const sgn = area >= 0 ? 1 : -1;
      const inset = (d) => P.map((p, i) => {
        const nrm = (j) => { const [x0, z0] = P[j], [x1, z1] = P[(j + 1) % n], L = Math.hypot(x1 - x0, z1 - z0) || 1; return [((z1 - z0) / L) * sgn, (-(x1 - x0) / L) * sgn]; };
        const a = nrm((i - 1 + n) % n), b = nrm(i);
        let mx = a[0] + b[0], mz = a[1] + b[1];
        const L = Math.hypot(mx, mz) || 1, dot = Math.max(0.35, (a[0] * mx + a[1] * mz) / L);
        return [p[0] - (mx / L) * (d / dot), p[1] - (mz / L) * (d / dot)];
      });
      const rings = [[P, h0], [inset(r * 0.55), h1], [inset(r), H]];
      const pos = [], nor = [], uvs = [];
      for (let k = 0; k + 1 < rings.length; k++) {
        const [A0, y0] = rings[k], [A1, y1] = rings[k + 1];
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n;
          const a = [A0[i][0], y0, A0[i][1]], b = [A0[j][0], y0, A0[j][1]], c = [A1[j][0], y1, A1[j][1]], d = [A1[i][0], y1, A1[i][1]];
          if (sgn > 0) { projFace(ctx, pos, nor, uvs, 'top', a, c, b, W, D, H); projFace(ctx, pos, nor, uvs, 'top', a, d, c, W, D, H); }
          else { projFace(ctx, pos, nor, uvs, 'top', a, b, c, W, D, H); projFace(ctx, pos, nor, uvs, 'top', a, c, d, W, D, H); }
        }
      }
      const top = rings[2][0], tris = THREE.ShapeUtils.triangulateShape(top.map(([x, z]) => new THREE.Vector2(x, z)), []);
      for (const [i, j, k] of tris) {
        const a = [top[i][0], H, top[i][1]], b = [top[j][0], H, top[j][1]], c = [top[k][0], H, top[k][1]];
        const up = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]) < 0; // (y of (b−a)×(c−a) > 0: facing up)
        if (up) projFace(ctx, pos, nor, uvs, 'top', a, b, c, W, D, H); else projFace(ctx, pos, nor, uvs, 'top', a, c, b, W, D, H);
      }
      out.push(geoOf(pos, nor, uvs));
    }
  },
});

// ---------------------------------------------------------------------------------------------------------------------
// D181 (the third audit of the environment models — 200+ close-ups over all levels): the objects still drawn as one box
// of their pictures rebuilt from parts.
Object.assign(OFFICE_BUILDS, {
  /**
   * A lean-to awning (the bazaar's, the chase's street): its canvas — the top picture — sloping from the wall (its back,
   * −z) at the top down to its front edge; the valance (the front picture's lower band: the canvas' edge, the fringe)
   * hanging under that edge; the struts (the side pictures) at its two ends. (Was a flat-topped coloured box.)
   */
  awning(ctx, out, W, D, H) {
    const yF = H * 0.42, Hv = H * 0.38, pos = [], nor = [], uvs = [];
    const a = [-W / 2, H, -D / 2], b = [W / 2, H, -D / 2], c = [W / 2, yF, D / 2], d = [-W / 2, yF, D / 2];
    projFace(ctx, pos, nor, uvs, 'top', a, d, c, W, D, H);
    projFace(ctx, pos, nor, uvs, 'top', a, c, b, W, D, H);
    out.push(geoOf(pos, nor, uvs));
    const v = quad(ctx, ['front', 0, 0.58, 1, 1], W, Hv);
    v.translate(0, yF - Hv / 2 + 0.5, D / 2);
    out.push(v);
    for (const s of [-1, 1]) {
      const g = quad(ctx, [s < 0 ? 'left' : 'right', 0, 0, 1, 1], D, H);
      g.rotateY(s < 0 ? -Math.PI / 2 : Math.PI / 2);
      g.translate(s * (W / 2 - 0.3), H / 2, 0);
      out.push(g);
    }
  },

  /**
   * A seat from its pictures (`m.seat`: [the seat's top, the back rest's depth, an arm's width, the arms' top (fractions
   * of the height / depth / width), solid]): the seat slab (the top picture's seat, the front picture's band at its
   * height), four legs (the front picture's lower corners) or a solid base, the back rest at the back (the pictures above
   * the seat), the arms. (The dining / desk / club chairs, the sofas were boxes: the seat picture at the back's height.)
   */
  seat(ctx, out, W, D, H) {
    const [st, bk, aw = 0, at = 0, solid = false] = ctx.m.seat;
    const ys = H * st, T = Math.max(1, H * 0.07), y0 = solid ? H * 0.07 : ys - T, zb = -D / 2 + D * bk, ax = W * aw;
    const fy = (y) => Math.min(1, Math.max(0, 1 - y / H));
    const band = (view, x0, x1, ya, yb) => [view, x0, fy(yb), x1, fy(ya)];
    // the seat
    box(ctx, out, 0, y0, (zb + D / 2) / 2, W - 2 * ax, ys - y0, D / 2 - zb, {
      top: ['top', aw, bk, 1 - aw, 1], front: band('front', aw, 1 - aw, y0, ys), back: null,
      side: aw > 0 ? null : band('left', bk, 1, y0, ys), bottom: solid ? null : ['top', aw, bk, 1 - aw, 1],
    });
    // under it: four legs, or the base and its feet
    if (!solid) {
      const lw = Math.max(1.1, Math.min(W, D) * 0.08);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const col = sx < 0 ? [0, 0.1] : [0.9, 1];
        box(ctx, out, sx * (W / 2 - lw / 2), 0, sz * (D / 2 - lw / 2), lw, y0, lw, { all: band('front', col[0], col[1], 0, y0), top: null, bottom: null });
      }
    } else {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(ctx, out, sx * (W / 2 - 2), 0, sz * (D / 2 - 2), 3, y0, 3, { all: band('front', sx < 0 ? 0.02 : 0.9, sx < 0 ? 0.1 : 0.98, 0, y0), top: null, bottom: null });
      box(ctx, out, 0, y0, 0, W * 0.98, 0.01, D * 0.98, { bottom: ['top', 0, 0, 1, 1], top: null, front: null, back: null, side: null });
    }
    // the back rest (its front: the pictures above the seat; its back: the back picture)
    const yb = solid ? y0 : ys - T;
    box(ctx, out, 0, yb, (-D / 2 + zb) / 2, W, H - yb, zb + D / 2, {
      top: ['top', 0, 0, 1, bk], front: band('front', 0, 1, ys, H), back: band('back', 0, 1, yb, H),
      left: band('left', 0, bk, yb, H), right: band('right', 1 - bk, 1, yb, H), bottom: null,
    });
    // the arms
    if (aw > 0) for (const sx of [-1, 1]) {
      box(ctx, out, sx * (W / 2 - ax / 2), y0, (zb + D / 2) / 2, ax, H * at - y0, D / 2 - zb, {
        top: ['top', sx < 0 ? 0 : 1 - aw, bk, sx < 0 ? aw : 1, 1], front: band('front', sx < 0 ? 0 : 1 - aw, sx < 0 ? aw : 1, y0, H * at),
        side: band(sx < 0 ? 'left' : 'right', bk, 1, y0, H * at), back: null, bottom: null,
      });
    }
  },

  /**
   * A figure on a base (`m.figure`: [the base's height (fraction), the figure's columns x0, x1 of the front picture, the
   * base top's region or null — the top picture]): the base (a plinth, a basin) — its outline walls up to that height,
   * its top; the figure (a statue, the fountain's tier) — the front picture above it as a card turned to the camera.
   * (A statue was a grey box with its silhouette on the lid; the fountain's tier a black bar — a card seen edge-on.)
   */
  figure(ctx, out, W, D, H) {
    const [split, fx0 = 0, fx1 = 1, topReg = null] = ctx.m.figure, hb = H * split, fh = H - hb;
    if (ctx.outline && ctx.outline.length) for (const loop of ctx.outline) out.push(ctx.outlineWalls(loop, W, D, H, ctx.item, ctx.A, hb));
    else box(ctx, out, 0, 0, 0, W, hb, D, { all: ['front', 0, 1 - split, 1, 1], top: null, bottom: null });
    const top = quad(ctx, topReg || ['top', 0, 0, 1, 1], W, D);
    top.rotateX(-Math.PI / 2); top.translate(0, hb, 0);
    out.push(top);
    const fw = W * (fx1 - fx0), g = quad(ctx, ['front', fx0, 0, fx1, 1 - split], fw, fh);
    g.translate((fx0 + fx1 - 1) * W / 2, fh / 2, 0);
    g.rotateX(-LEAN);
    g.rotateY(((ctx.p.rot | 0) & 3) * Math.PI / 2 + (ctx.p.yaw || 0)); // (turned back: the prop's own turn undone — it faces the camera)
    g.translate(0, hb, 0);
    out.push(g);
  },

  /**
   * A glass house without its roof (the roof is its own prop on it): its four walls — the whole pictures (the glazing
   * see-through by their alpha) — and its floor inside (the top picture laid low). (The greenhouse: its top picture —
   * the paving — at the roof's height, flickering through it.)
   */
  shell(ctx, out, W, D, H) {
    box(ctx, out, 0, 0, 0, W, H, D, { front: ['front', 0, 0, 1, 1], back: ['back', 0, 0, 1, 1], left: ['left', 0, 0, 1, 1], right: ['right', 0, 0, 1, 1], top: null, bottom: null });
    const f = quad(ctx, ['top', 0, 0, 1, 1], W * 0.98, D * 0.98);
    f.rotateX(-Math.PI / 2); f.translate(0, 0.5, 0);
    out.push(f);
  },

  /**
   * Two storeys (`m.stack`: [the lower block's height, the upper block's x0, x1 (of the width), z0, z1 (of the depth),
   * its roof's height] — fractions): the lower block over the whole footprint (the lower bands of its pictures, the top
   * picture on its deck), the upper one on it (the upper bands, the top picture's part as its roof). (The ship's
   * wheelhouse: one flat slab with a window card at its back.)
   */
  stack(ctx, out, W, D, H) {
    const [split, x0, x1, z0, z1, top = 1] = ctx.m.stack, h1 = H * split, Ht = H * top;
    const fy = (y) => Math.min(1, Math.max(0, 1 - y / H));
    box(ctx, out, 0, 0, 0, W, h1, D, {
      top: ['top', 0, 0, 1, 1], front: ['front', 0, fy(h1), 1, 1], back: ['back', 0, fy(h1), 1, 1],
      left: ['left', 0, fy(h1), 1, 1], right: ['right', 0, fy(h1), 1, 1], bottom: null,
    });
    const uw = W * (x1 - x0), ud = D * (z1 - z0), cx = (x0 + x1 - 1) * W / 2, cz = (z0 + z1 - 1) * D / 2;
    box(ctx, out, cx, h1, cz, uw, Ht - h1, ud, {
      top: ['top', x0, z0, x1, z1], front: ['front', x0, fy(Ht), x1, fy(h1)], back: ['back', 1 - x1, fy(Ht), 1 - x0, fy(h1)],
      left: ['left', z0, fy(Ht), z1, fy(h1)], right: ['right', 1 - z1, fy(Ht), 1 - z0, fy(h1)], bottom: null,
    });
  },
});

/** D173: a point of a hull's face → its uv on the picture `view` (projected straight: the view's own mapping). */
function hullUV(ctx, view, q, W, D, H) {
  const r = ctx.item[view] || ctx.item.front;
  const [rx, ry, rw, rh] = r, A = ctx.A, [x, y, z] = q;
  let u, f;
  if (view === 'top') { u = (x + W / 2) / W; f = (z + D / 2) / D; }
  else {
    u = view === 'front' ? (x + W / 2) / W : view === 'back' ? (W / 2 - x) / W : view === 'left' ? (z + D / 2) / D : (D / 2 - z) / D;
    f = 1 - y / H;
  }
  u = Math.min(1, Math.max(0, u)); f = Math.min(1, Math.max(0, f));
  return [(rx + 0.5 + u * (rw - 1)) / A.width, 1 - (ry + 0.5 + f * (rh - 1)) / A.height];
}
