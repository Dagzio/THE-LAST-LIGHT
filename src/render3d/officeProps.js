// KILL LIST (D78): 3D furniture and equipment of the office location, built from code after the user's catalogue
// (NEW/Office/office sprites — 33 items: desks, workstation with monitors, chairs, conference table, armchair, coffee
// table, reception, monitors, PC, keyboard, drawers, filing cabinet, archive shelving, bookcase, printer, server racks,
// security console, glass partition, secure door, turnstiles, coffee machine, vending machine, boxes, trolley, plant,
// notice board, lights, overturned chair, papers, damaged monitor). The sprites are perspective art, not textures:
// the shapes here follow them, the surfaces use the user's office textures (oak / walnut) and a painted atlas.
//
// A PropBuilder collects parts per material in world space; OfficeScene merges each material into ONE mesh
// (a few draw calls for the whole floor). Prop frame: x along its width, z = its front (south at rot 0), y up,
// origin at the centre of the footprint on the floor. Units: game units (1 m ≈ 30).
import * as THREE from '../../lib/three.module.js';
import { TILE, tileUV } from './officeAtlas.js';

const M4 = new THREE.Matrix4(), M5 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), SC = new THREE.Vector3(1, 1, 1);
const P0 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

export class PropBuilder {
  constructor() {
    this.parts = new Map();   // material key → BufferGeometry[] (world space, non-indexed)
    this.base = new THREE.Matrix4();
  }

  /** Sets the prop transform for the following parts: position (x, y on the floor → X, Z) and quarter turns. */
  place(x, y, rot = 0, extraYaw = 0, elev = 0) {
    this.base.compose(P0.set(x, elev, y), Q.setFromAxisAngle(UP, -(rot * Math.PI) / 2 - extraYaw), SC);
    return this;
  }

  _push(mat, geo, local) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (geo !== g) geo.dispose();
    M5.multiplyMatrices(this.base, local);
    g.applyMatrix4(M5);
    let list = this.parts.get(mat);
    if (!list) { list = []; this.parts.set(mat, list); }
    list.push(g);
  }

  _local(x, y, z, rx = 0, ry = 0, rz = 0) {
    E.set(rx, ry, rz, 'YXZ');
    return M4.compose(V.set(x, y, z), Q.setFromEuler(E), SC);
  }

  /** Box w (x) × h (y) × d (z) whose BOTTOM centre is at (x, y, z). tile: world-uv tile size for textured materials. */
  box(mat, w, h, d, x, y, z, { rx = 0, ry = 0, rz = 0, tile = 0 } = {}) {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(0, h / 2, 0);
    if (tile > 0) worldUV(g, w, h, d, tile);
    this._push(mat, g, this._local(x, y, z, rx, ry, rz));
    return this;
  }

  /** Vertical cylinder, bottom centre at (x, y, z). */
  cyl(mat, rTop, rBottom, h, x, y, z, seg = 10, { rx = 0, rz = 0 } = {}) {
    const g = new THREE.CylinderGeometry(rTop, rBottom, h, seg);
    g.translate(0, h / 2, 0);
    this._push(mat, g, this._local(x, y, z, rx, 0, rz));
    return this;
  }

  /**
   * D213: a round wall — a tube from radius rBottom up to rTop, h tall, its bottom centre at (x, y, z); `tile` — the
   * world size of one repeat of a textured material (round it and up it); `open` — no caps.
   */
  tube(mat, rTop, rBottom, h, x, y, z, seg = 24, tile = 0, open = true, { kz = 1, gap = 0, inward = false } = {}) {
    // (D213: `kz` — stretched along z (an ellipse's wall); `gap` — the half-angle of an opening at its south (+z); `inward`
    // — its faces turned to look inside (a room's round wall seen from within))
    const g = new THREE.CylinderGeometry(rTop, rBottom, h, seg, 1, open, gap, Math.PI * 2 - 2 * gap);
    g.translate(0, h / 2, 0);
    if (tile > 0) { const uv = g.attributes.uv, around = Math.max(1, Math.round((Math.PI * (rTop + rBottom)) / tile)); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * around, (uv.getY(i) * h) / tile); }
    if (kz !== 1) g.scale(1, 1, kz);
    if (inward) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); }
    this._push(mat, g, this._local(x, y, z));
    return this;
  }

  /** D213: a flat round floor (an ellipse rx × rz, a ring from `inner` of its radius) at height y; `tile` — its texture's repeat in the world. */
  disc(mat, rx, rz, x, y, z, seg = 40, tile = 0, inner = 0, gap = 0) {
    // (D213: `gap` — a ring's opening at its south (+z), its half-angle: the island's rim open where its steps go down)
    const g = inner > 0 ? new THREE.RingGeometry(inner / rx, 1, seg, 1, -Math.PI / 2 + gap, Math.PI * 2 - 2 * gap) : new THREE.CircleGeometry(1, seg);
    g.rotateX(-Math.PI / 2);
    g.scale(rx, 1, rz);
    if (tile > 0) { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + x) / tile, -(p.getZ(i) + z) / tile); }
    this._push(mat, g, this._local(x, y, z));
    return this;
  }

  /** Flattened ball (plants, cushions). */
  blob(mat, r, sx, sy, sz, x, y, z, ry = 0) {
    const g = new THREE.IcosahedronGeometry(r, 0);
    g.scale(sx, sy, sz);
    this._push(mat, g, this._local(x, y, z, 0, ry, 0));
    return this;
  }

  /** A flat picture (atlas tile) w × h facing +z (front), centre at (x, y, z); tilt rx leans it back. */
  quad(mat, tile, w, h, x, y, z, { rx = 0, ry = 0 } = {}) {
    const g = new THREE.PlaneGeometry(w, h);
    const [u0, v0, u1, v1] = tileUV(tile);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) ? u1 : u0, uv.getY(i) ? v1 : v0);
    this._push(mat, g, this._local(x, y, z, rx, ry, 0));
    return this;
  }

  /** A flat picture lying on the floor (papers, stains). */
  decal(mat, tile, w, d, x, z, y = 0.6, ry = 0) { return this.quad(mat, tile, w, d, x, y, z, { rx: -Math.PI / 2, ry }); }
}

/** Box uv in world units / tile per face (BoxGeometry face order +x −x +y −y +z −z, 4 vertices each). */
function worldUV(g, w, h, d, tile) {
  const uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
    const i = f * 4 + k;
    uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile);
  }
}

// ---------------- the props ----------------
const LEG = 1.6;

function deskFrame(b, w, d, h, top = 'wood') {
  b.box(top, w, 2, d, 0, h - 2, 0, { tile: 60 });
  for (const sx of [-1, 1]) {           // sled legs (the catalogue desk: black square frame legs)
    b.box('metalDark', LEG, h - 2, LEG, sx * (w / 2 - 3), 0, -d / 2 + 3);
    b.box('metalDark', LEG, h - 2, LEG, sx * (w / 2 - 3), 0, d / 2 - 3);
    b.box('metalDark', LEG, LEG, d - 6, sx * (w / 2 - 3), 0.5, 0);
  }
  b.box('metalDark', w - 6, LEG, LEG, 0, h - 5, -d / 2 + 3);
}

function monitor(b, x, z, tile, w = 18, ry = 0, y = 23) {
  b.box('metalDark', 6, 1, 5, x, y, z, { ry });
  b.box('metalDark', 1.4, 7, 1.4, x, y + 1, z - 1, { ry });
  b.box('black', w, 11, 1.4, x, y + 6, z - 1.5, { ry });
  const c = Math.cos(ry), s = Math.sin(ry);
  b.quad('screen', tile, w - 1.4, 9.6, x + s * 0.8, y + 11.5, z - 1.5 + c * 0.8, { ry });
}

/** A stable small number from a prop's position (desk clutter, monitor layout variety). */
function variant(p) { return p ? Math.abs(Math.round(p.x * 7 + p.y * 13)) % 7 : 0; }

/** Things on a desk (the catalogue: mugs, papers, lamps, small plants, photos). */
function deskClutter(b, v) {
  const mug = (x, z) => { b.cyl('white', 1.6, 1.4, 3.2, x, 23, z, 8); b.quad('decal', TILE.mug, 3, 3, x, 26.3, z, { rx: -Math.PI / 2 }); };
  switch (v) {
    case 0: mug(-22, 6); b.decal('decal', TILE.papers, 12, 9, 17, -1, 23.3, 0.4); break;
    case 1: b.cyl('pot', 2.4, 2, 4, -24, 23, -6, 8); b.blob('plantLight', 3, 1.2, 1, 1.2, -24, 29, -6); mug(20, -4); break;
    case 2: b.box('black', 6, 5, 1, 21, 23, -8, { rx: -0.25 }); b.quad('decal', TILE.photo, 5, 4, 21, 26, -7.4, { rx: -0.25 }); mug(-21, 5); break;
    case 3: b.box('metalDark', 4, 1, 4, -23, 23, -8).box('chrome', 1, 10, 1, -23, 24, -8).box('lightstrip', 5, 1.5, 3, -21, 33, -6); break;
    case 4: b.box('white', 9, 4, 6, 24, 23, -9).box('binder', 2.5, 8, 7, -25, 23, -8); break;
    case 5: b.decal('decal', TILE.papers, 14, 10, -16, 3, 23.3, -0.5); mug(23, 4); break;
    default: b.box('white', 9, 4, 6, 25, 23, -9); break;
  }
}

function swivelChair(b, color = 'leather') {
  for (let k = 0; k < 5; k++) b.box('metalDark', 1.4, 1.4, 9, 0, 1, 0, { ry: (k * Math.PI * 2) / 5 }).box('black', 2, 2, 2, Math.sin((k * Math.PI * 2) / 5) * 8, 0, Math.cos((k * Math.PI * 2) / 5) * 8);
  b.cyl('chrome', 1, 1, 10, 0, 2, 0, 6);
  b.box(color, 16, 3, 15, 0, 12, 1);
  b.box(color, 15, 16, 3, 0, 14, -7, { rx: -0.12 });
  b.box(color, 13, 4, 2.6, 0, 28, -8.4, { rx: -0.12 });
  for (const sx of [-1, 1]) b.box('black', 1.6, 5, 9, sx * 8.4, 15, 0);
}

function meetingChair(b) {
  for (const sx of [-1, 1]) {
    b.box('chrome', 1.2, 12, 1.2, sx * 6.5, 0, 6);
    b.box('chrome', 1.2, 1.2, 14, sx * 6.5, 0, 0);
    b.box('chrome', 1.2, 14, 1.2, sx * 6.5, 0, -6);
  }
  b.box('fabric', 14, 3, 13, 0, 11, 0.5);
  b.box('fabric', 14, 14, 2.6, 0, 12, -6.5, { rx: -0.1 });
}

const BUILD = {

  workstation(b, p) {
    deskFrame(b, 60, 30, 23);
    const v = variant(p);
    if (v % 3 === 2) monitor(b, 0, -9, TILE.screenMap, 22);     // one big screen
    else { monitor(b, -9, -9, TILE.screenMap); monitor(b, 10, -9, TILE.screenCode, 18, -0.25); }
    b.quad('decal', TILE.keyboard, 22, 7, 0, 23.2, 3, { rx: -Math.PI / 2 });
    b.box('black', 3, 1.2, 4.5, 15, 23, 3);                     // mouse
    b.box('black', 9, 20, 22, 22, 0, -2).quad('screen', TILE.serverFront, 1.2, 1.2, 22, 16, 9.1); // PC tower + LED
    b.box('metalDark', 14, 16, 22, -20, 0, 2);                  // drawer unit
    deskClutter(b, v);
  },

  exec_desk(b) {
    b.box('walnut', 76, 3, 36, 0, 21, 0, { tile: 70 });
    b.box('walnut', 3, 21, 34, -35, 0, 0, { tile: 70 }).box('walnut', 22, 21, 34, 26, 0, 0, { tile: 70 });
    b.box('walnut', 50, 14, 2, -9, 7, -16, { tile: 70 });
    monitor(b, -6, -10, TILE.screenMap, 22);
    b.box('chrome', 4, 9, 4, 28, 24, -10).box('lightstrip', 6, 2, 6, 28, 33, -10); // desk lamp
    b.decal('decal', TILE.papers, 18, 14, 14, 6, 24.2, 0.3);
  },

  chair(b) { swivelChair(b); },
  chair_meeting(b) { meetingChair(b); },

  conf_table(b) {
    b.box('walnut', 196, 3, 66, 0, 20, 0, { tile: 90 });
    b.cyl('walnut', 33, 33, 3, -98, 20, 0, 16).cyl('walnut', 33, 33, 3, 98, 20, 0, 16);
    b.box('metalDark', 120, 18, 12, 0, 2, 0).box('metalDark', 140, 2, 30, 0, 0, 0);
    b.blob('plant', 7, 1.4, 0.7, 1.4, 0, 27, 0).blob('plantLight', 5, 1.2, 0.8, 1.2, 4, 29, 3);
    b.decal('decal', TILE.papers, 18, 14, -40, 10, 23.2, 0.4).decal('decal', TILE.papers, 18, 14, 50, -12, 23.2, -0.6);
    b.box('black', 10, 1, 7, -70, 23, -14).box('black', 10, 1, 7, 64, 23, 16);
  },

  armchair(b) {
    b.box('leather', 30, 8, 26, 0, 3, 0);
    b.box('leather', 30, 14, 6, 0, 8, -10);
    for (const sx of [-1, 1]) b.box('leather', 5, 9, 24, sx * 12.5, 8, 0);
    b.box('cushion', 20, 3, 18, 0, 11, 2);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box('chrome', 1.5, 3, 1.5, sx * 13, 0, sz * 11);
  },


  coffee_table(b) {
    b.cyl('stone', 16, 16, 2, 0, 12, 0, 18);
    b.cyl('metalDark', 15, 15, 1, 0, 1, 0, 18);
    for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2 + 0.6; b.box('metalDark', 1.2, 12, 1.2, Math.cos(a) * 13, 0, Math.sin(a) * 13); }
    b.box('white', 7, 1, 9, -4, 14, 2).cyl('black', 1.4, 1.4, 3, 6, 14, -3, 8);
    b.blob('plant', 3, 1, 1.2, 1, 2, 17, -5);
  },

  round_table(b) {
    b.cyl('white', 18, 18, 2, 0, 21, 0, 18);
    b.cyl('chrome', 1.6, 1.6, 21, 0, 0, 0, 8).cyl('metalDark', 9, 9, 1.2, 0, 0, 0, 14);
    b.cyl('white', 2, 1.6, 3, 5, 23, 4, 8);
  },

  reception(b) {
    // curved counter (catalogue 08): cream front panels, dark stone top, warm light strip
    const n = 9, R = 120, span = 1.25;
    for (let k = 0; k < n; k++) {
      const a = -span / 2 + (span * (k + 0.5)) / n;
      const x = Math.sin(a) * R, z = Math.cos(a) * R - R + 14;
      b.box('cream', (span * R) / n + 1.2, 30, 10, x, 0, z, { ry: a });
      b.box('stone', (span * R) / n + 1.6, 3, 18, x - Math.sin(a) * 3, 30, z - Math.cos(a) * 3, { ry: a });
      b.box('lightstrip', (span * R) / n + 0.6, 1.4, 0.6, x + Math.sin(a) * 5.4, 4, z + Math.cos(a) * 5.4, { ry: a });
    }
    b.box('walnut', 120, 22, 14, 0, 0, -14, { tile: 60 });
    monitor(b, -18, -14, TILE.screenCode, 18, 0, 22);
    b.blob('plant', 6, 1, 1.3, 1, 48, 38, -8).cyl('pot', 4, 3, 6, 48, 33, -8, 8);
    b.box('black', 8, 2, 10, 20, 33, -4);
  },

  filing_cabinet(b) {
    b.box('metal', 20, 42, 24, 0, 0, 0);
    for (let k = 0; k < 4; k++) { b.box('metalDark', 18, 0.8, 0.6, 0, 2 + k * 10, 12.1); b.box('chrome', 5, 1.2, 1, 0, 7 + k * 10, 12.4); }
  },

  archive_shelf(b) {
    for (const sx of [-1, 1]) b.box('metal', 2, 62, 18, sx * 34, 0, 0);
    for (let k = 0; k < 5; k++) b.box('metal', 68, 1.4, 18, 0, 1 + k * 15, 0);
    for (let k = 0; k < 4; k++) {
      const y = 2.4 + k * 15;
      b.box('cardboard', 18, 11, 14, -22, y, 0).box(k % 2 ? 'white' : 'cardboard', 16, 9, 14, 0, y, 0);
      for (let j = 0; j < 4; j++) b.box(j % 3 ? 'binder' : 'red', 3, 12, 13, 14 + j * 4, y, 0);
    }
  },

  bookcase(b) {
    b.box('walnut', 50, 56, 2, 0, 0, -6, { tile: 50 });
    for (const sx of [-1, 1]) b.box('walnut', 2, 56, 14, sx * 24, 0, 0, { tile: 50 });
    for (let k = 0; k < 4; k++) b.box('walnut', 48, 1.6, 14, 0, k * 14, 0, { tile: 50 });
    b.box('walnut', 50, 2, 14, 0, 54, 0, { tile: 50 });
    for (let k = 0; k < 3; k++) b.quad('decal', TILE.books, 44, 11, 0, 7.5 + k * 14, 5.5);
  },

  printer(b) {
    b.box('white', 28, 20, 24, 0, 0, 0);
    b.box('metal', 26, 3, 22, 0, 3, 0.6).box('metal', 26, 3, 22, 0, 9, 0.6);
    b.box('white', 26, 8, 20, 0, 20, -1);
    b.quad('decal', TILE.printerPanel, 14, 8, 4, 28.2, 6, { rx: -Math.PI / 2 + 0.5 });
    b.box('metalDark', 20, 1, 6, 0, 28, -7);
  },

  server_rack(b) {
    b.box('black', 24, 66, 30, 0, 0, 0);
    b.quad('screen', TILE.serverFront, 20, 60, 0, 34, 15.1);
    b.box('metalDark', 24, 2, 30, 0, 66, 0);
  },

  server_rack_open(b) {
    b.box('black', 24, 66, 30, 0, 0, 0);
    b.quad('screen', TILE.serverOpen, 20, 60, 0, 34, 15.1);
    b.box('glass', 1, 60, 22, 11, 3, 24, { ry: 1.2 }); // the door swung open
  },

  console(b) {
    b.box('metalDark', 120, 2.4, 36, 0, 21.6, 0);
    for (const sx of [-1, 1]) b.box('metalDark', 28, 22, 34, sx * 44, 0, 0);
    b.box('metal', 64, 22, 2, 0, 0, -16);
    for (const [x, ry] of [[-34, 0.25], [0, 0], [34, -0.25]]) {
      b.box('metalDark', 4, 10, 4, x, 24, -12);
      b.box('black', 32, 19, 1.6, x, 30, -13, { ry });
      b.quad('screen', TILE.cctv, 30, 17, x + Math.sin(ry) * 0.95, 39.5, -13 + Math.cos(ry) * 0.95, { ry });
    }
    b.quad('decal', TILE.keyboard, 24, 8, 0, 24.3, 4, { rx: -Math.PI / 2 });
    b.box('black', 10, 1, 7, 28, 24, 6).box('black', 8, 5, 6, -40, 24, 4); // phone, radio
  },

  terminal(b) {
    deskFrame(b, 50, 28, 23, 'metal');
    b.box('black', 22, 1.2, 15, 0, 23, 2);                     // laptop base
    b.box('black', 22, 14, 1, 0, 24, -5.5, { rx: -0.25 });
    b.quad('screen', TILE.screenCode, 20, 12, 0, 31.5, -4.8, { rx: -0.25 });
    b.box('metalDark', 30, 22, 26, 0, 0, -1);
  },

  turnstile(b) {
    b.box('chrome', 10, 30, 36, 0, 0, 0);
    b.box('black', 9, 1, 10, 0, 30, -8).quad('screen', TILE.exitSign, 6, 6, 0, 30.6, -8, { rx: -Math.PI / 2 });
    b.box('glass', 30, 14, 1.2, 20, 12, 0, { ry: Math.PI / 2 });
  },

  coffee_counter(b) {
    b.box('walnut', 52, 26, 24, 0, 0, 0, { tile: 50 });
    b.box('stone', 54, 2, 25, 0, 26, 0);
    b.box('black', 16, 16, 14, -10, 28, -3).box('chrome', 14, 3, 12, -10, 41, -3);
    b.box('chrome', 6, 2, 3, -10, 33, 4).cyl('white', 2, 1.6, 4, -10, 28, 5, 8);
    for (let k = 0; k < 3; k++) b.cyl('white', 2.2, 1.8, 6 + k * 3, 12, 28, -6 + k * 5, 8);
    for (const sx of [-1, 1]) b.box('metalDark', 0.8, 18, 0.6, sx * 3, 4, 12.2);
  },


  vending(b) {
    b.box('black', 32, 60, 26, 0, 0, 0);
    b.quad('screen', TILE.vending, 28, 52, 0, 31, 13.1);
    b.box('metalDark', 32, 4, 26, 0, 60, 0);
  },



  boxes(b) {
    b.box('cardboard', 16, 13, 14, -8, 0, 4).box('cardboard', 14, 12, 12, 9, 0, -3).box('cardboard', 12, 9, 11, -6, 13, 3, { ry: 0.3 });
    b.box('tape', 16.2, 0.4, 2.4, -8, 13, 4);
  },

  boxes_tall(b) {
    b.box('cardboard', 22, 14, 22, 0, 0, 0).box('cardboard', 20, 13, 20, 1, 14, -1, { ry: 0.2 }).box('cardboard', 16, 11, 16, -1, 27, 1, { ry: -0.15 });
  },

  trolley(b) {
    b.box('metal', 28, 2, 18, 0, 4, 0);
    b.box('chrome', 1.4, 24, 1.4, -13, 4, -8).box('chrome', 1.4, 24, 1.4, -13, 4, 8).box('chrome', 1.4, 1.4, 17, -13, 27, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cyl('black', 2, 2, 2.5, sx * 11, 0, sz * 7, 8);
    b.box('cardboard', 14, 10, 12, 4, 6, 0);
  },

  plant(b) {
    b.cyl('pot', 7, 5.5, 13, 0, 0, 0, 10);
    b.cyl('soil', 6.6, 6.6, 0.6, 0, 12.6, 0, 10);
    for (let k = 0; k < 7; k++) {
      const a = k * 2.4, rr = 3 + (k % 3) * 2;
      b.blob(k % 2 ? 'plant' : 'plantLight', 5.5, 1.7, 0.45, 0.8, Math.cos(a) * rr, 18 + (k % 4) * 6, Math.sin(a) * rr, a);
    }
    b.blob('plant', 4.5, 1, 1.5, 1, 0, 38, 0);
  },

  whiteboard(b) {
    b.quad('decal', TILE.whiteboard, 50, 32, 0, 30, 1.2);
    b.box('metal', 52, 34, 1.6, 0, 13, 0);
    for (const sx of [-1, 1]) { b.box('chrome', 1.4, 47, 1.4, sx * 26, 0, 0); b.box('chrome', 1.4, 1.4, 10, sx * 26, 0.5, 0); }
  },


  notice_board(b) { b.box('walnut', 52, 32, 1.4, 0, 18, -0.6, { tile: 50 }); b.quad('decal', TILE.notice, 48, 28, 0, 34, 0.3); },

  tv_wall(b) { b.box('black', 80, 46, 2, 0, 16, -0.4); b.quad('screen', TILE.tvDash, 76, 42, 0, 39, 0.7); },

  elevator(b) { b.box('metalDark', 64, 72, 1.4, 0, 0, -0.6); b.quad('decal', TILE.elevator, 58, 66, 0, 33, 0.3); },

  extinguisher(b) { b.cyl('red', 3, 3, 15, 0, 22, 0, 10); b.box('black', 2, 3, 2, 0, 37, 0); b.box('red', 10, 20, 1, 0, 20, -2.6); },

  exit_sign(b) { b.box('black', 26, 11, 1.6, 0, 70, -0.5); b.quad('screen', TILE.exitSign, 24, 9, 0, 75.5, 0.4); },

  papers(b) { b.decal('decal', TILE.papers, 14.7, 11, 0, 0, 0.5, 0.3); }, // D112 / D114 / D116: −25 %, −30 %, −30 %

  overturned_chair(b) {
    // the catalogue's chair lying on its back
    b.box('leather', 16, 15, 3, 0, 0, -2, { rx: -Math.PI / 2 });
    b.box('leather', 16, 3, 13, 0, 0, 8, { rx: -0.3 });
    b.cyl('chrome', 1, 1, 12, 0, 8, 10, 6, { rx: Math.PI / 2 });
    for (let k = 0; k < 5; k++) b.box('metalDark', 1.4, 9, 1.4, 0, 8, 21, { rx: 0, rz: (k * Math.PI * 2) / 5 });
  },

  broken_monitor(b) {
    b.box('black', 22, 2, 14, 0, 0, 0, { ry: 0.3 });
    b.quad('screen', TILE.brokenScreen, 20, 12, 0, 2.2, 0, { rx: -Math.PI / 2, ry: 0.3 });
    b.box('metalDark', 8, 3, 6, 9, 0, -9);
  },




  // D83: the reference's lights and decor (their glow: render3d/officeLights.js)
  floor_lamp(b) {
    b.cyl('metalDark', 6, 6.5, 1.4, 0, 0, 0, 14);
    b.cyl('chrome', 0.8, 0.8, 42, 0, 1.4, 0, 6);
    b.cyl('lampShade', 4.5, 7, 10, 0, 40, 0, 16);          // a lit fabric shade (unlit material: it glows)
  },
  desk_lamp(b) {
    b.cyl('black', 3, 3.4, 1, 0, 0, 0, 10);
    b.box('chrome', 0.8, 10, 0.8, 0, 1, 0, { rx: 0.25 });
    b.cyl('lampShade', 1.6, 3.6, 3.2, 0, 9.5, 2.6, 12);
  },
  // D164 (user: street lamps where the streets are lit): a street light — a galvanised pole on its foot, the arm out
  // over the road (its front), the head with its lit lens underneath (unlit: it glows); 6 m, the arm 1.8 m
  street_light(b) {
    b.cyl('metalDark', 4.6, 5.6, 7, 0, 0, 0, 10);
    b.cyl('metal', 1.9, 3.1, 172, 0, 7, 0, 8);
    b.box('metal', 3, 12, 3, 0, 168, 2.5, { rx: 0.55 });   // the bracket bending out
    b.box('metal', 3.2, 3, 50, 0, 176.6, 29);                    // the arm
    b.box('metalDark', 9, 4.2, 22, 0, 176, 52);                  // the head
    b.box('metalDark', 6, 1.6, 8, 0, 180, 40);
    b.box('lampShade', 7, 0.8, 17, 0, 175.6, 53);                // its lens
  },
  // D168 (user: the crane "looks bad, has gaps" — its view box drew the five pictures of a lattice on five faces, the
  // braces hanging in the air): a real model, as the user's art draws it — four legs on wheeled bogies, X-bracing on
  // every face, two top girders running out over the water (the trolley over the spreader), walkways with railings on
  // them (the sniper's at 228, west; his cab on its own platform beside it), the machinery house on the south end.
  // Local: x across (legs ±70), z along (legs ±162, north −z), y up. Every joint meets — no gaps.
  mt_crane(b) {
    const C = 'wall_crane', X = 70, Z = 162, Y0 = 16, YT = 204, DECK = 228, ZN = -262, ZS = 178, t = { tile: 60 };
    const xy = (x0, y0, x1, y1, z, s = 6) => b.box(C, s, Math.hypot(x1 - x0, y1 - y0), s, x0, y0, z, { rz: -Math.atan2(x1 - x0, y1 - y0), tile: 60 }); // a brace in a front face
    const zy = (z0, y0, z1, y1, x, s = 6) => b.box(C, s, Math.hypot(z1 - z0, y1 - y0), s, x, y0, z0, { rx: Math.atan2(z1 - z0, y1 - y0), tile: 60 }); // …in a side face
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        b.box('metalDark', 24, 14, 54, sx * X, 0, sz * Z);                                  // the bogie
        for (const w of [-17, 17]) b.box('black', 26, 11, 11, sx * X, 0, sz * Z + w);         // its wheels
        b.box(C, 14, YT - Y0, 14, sx * X, Y0, sz * Z, t);                                     // the leg
      }
      b.box(C, 10, 10, 2 * Z, sx * X, Y0, 0, t);                                              // the sill on the rail
      b.box(C, 9, 9, 2 * Z, sx * X, 92, 0, t);                                                // the side's mid beam
      zy(-Z, Y0 + 4, Z, 92, sx * X); zy(Z, Y0 + 4, -Z, 92, sx * X);                           // the side's X (low)
      zy(-Z, 92, Z, YT, sx * X); zy(Z, 92, -Z, YT, sx * X);                                   // …(high)
      b.box(C, 16, DECK - 2 - YT, ZS - ZN, sx * X, YT, (ZN + ZS) / 2, t);                    // the top girder, out over the water
      // the walkway on it and its outer railing
      b.box('floor_grating', 30, 2, ZS - ZN, sx * (X - 1), DECK - 2, (ZN + ZS) / 2, { tile: 22 });
      b.box('metalDark', 2, 2, ZS - ZN, sx * (X + 14), DECK + 18, (ZN + ZS) / 2);
      b.box('metalDark', 1.6, 1.6, ZS - ZN, sx * (X + 14), DECK + 9, (ZN + ZS) / 2);
      for (let z = ZN + 4; z <= ZS; z += 44) b.box('metalDark', 2, 19, 2, sx * (X + 14), DECK, z);
    }
    for (const sz of [-1, 1]) { // the front / back portal: beams and X-bracing between them
      for (const y of [Y0, 92, 150, YT - 8]) b.box(C, 2 * X, 9, 9, 0, y, sz * Z, t);
      for (const [y0, y1] of [[Y0 + 9, 92], [92, 150], [150, YT - 8]]) { xy(-X, y0, X, y1, sz * Z); xy(X, y0, -X, y1, sz * Z); }
    }
    for (const z of [ZN + 6, -Z, Z, ZS - 6]) b.box(C, 2 * X + 16, 18, 12, 0, YT + 2, z, t);  // the top cross girders
    // the machinery house on the south end (blue panels, as drawn), its deck
    b.box('floor_grating', 2 * X - 16, 2, 118, 0, DECK - 2, 112, { tile: 22 });
    b.box('craneHouse', 2 * X - 22, 40, 104, 0, DECK, 112);
    b.box(C, 2 * X - 16, 3, 110, 0, DECK + 40, 112, t); // (D178: the audit — an untextured slab nearest the camera: the crane's painted steel, its vents)
    for (const [x, z] of [[-34, 86], [-34, 136], [30, 100]]) b.box('metalDark', 14, 6, 14, x, DECK + 43, z).box('black', 10, 1, 10, x, DECK + 49, z);
    for (const x of [-30, 0, 30]) b.box('metalDark', 16, 1.4, 104.6, x, DECK + 12, 112);         // its louvres
    // the trolley over the spreader and the hoist ropes (the spreader / hoist are their own props: 820, 360)
    b.box(C, 2 * X + 20, 14, 40, 0, DECK, -200, t);
    b.box('metalDark', 30, 10, 30, 60, DECK - 10, -200);
    for (const [x, z] of [[54, -206], [66, -206], [54, -194], [66, -194]]) b.box('black', 1.4, DECK - 152, 1.4, x, 152, z);
    // the sniper's cab platform (west, outside the railing): its deck and the brackets under it
    b.box('metalDark', 104, 4, 100, -135, DECK - 4, -120);
    for (const z of [-160, -80]) xy(-X, YT - 30, -175, DECK - 4, z, 5);
  },
  // D200 (the audit, TE-03: the masts and the access tower were flat cards — "a ladder lying on the ground"): built as
  // the user's L03 art draws them. The floodlight mast: a concrete footing, a square lattice of four legs with a ring
  // and a diagonal every 40 on each face, the head frame on top with its four floodlights angled down (lit lenses).
  mt_mast(b) {
    const S = 'metal', L = 11, Y0 = 14, YT = 300;
    b.box('concrete', 30, Y0, 30, 0, 0, 0, { tile: 40 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(S, 2.6, YT - Y0, 2.6, sx * L, Y0, sz * L);
    const rise = 40;
    for (let y = Y0 + 6, k = 0; y < YT - 10; y += rise, k++) {
      for (const s of [-1, 1]) { b.box(S, 2 * L, 1.8, 1.8, 0, y, s * L); b.box(S, 1.8, 1.8, 2 * L, s * L, y, 0); }
      const y1 = Math.min(y + rise, YT - 4), len = Math.hypot(2 * L, y1 - y), a = Math.atan2(2 * L, y1 - y) * (k % 2 ? 1 : -1);
      for (const s of [-1, 1]) {
        b.box(S, 1.5, len, 1.5, Math.sign(a) * L, y, s * L, { rz: a });  // a front / back face's diagonal
        b.box(S, 1.5, len, 1.5, s * L, y, -Math.sign(a) * L, { rx: a });   // …a side face's
      }
    }
    b.box('metalDark', 34, 2.4, 34, 0, YT - 2, 0);                      // the head frame
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box('metalDark', 1.4, 10, 1.4, sx * 16, YT, sz * 16);
    for (const s of [-1, 1]) { b.box('metalDark', 34, 1.4, 1.4, 0, YT + 9, s * 16); b.box('metalDark', 1.4, 1.4, 34, s * 16, YT + 9, 0); }
    for (let k = 0; k < 4; k++) { // a floodlight on each side, its lens facing out and down
      const ry = (k * Math.PI) / 2, cx = Math.sin(ry), cz = Math.cos(ry);
      b.box('metalDark', 14, 9, 6, cx * 19, YT + 4, cz * 19, { ry, rx: 0.55 });
      b.box('lampShade', 12, 7, 0.6, cx * 22.2, YT + 4.6, cz * 22.2, { ry, rx: 0.55 });
    }
    b.box('metalDark', 1.2, YT - Y0, 1.2, -L - 1.6, Y0, 0);              // the cable up the west leg
  },
  // …the access tower (the pier's east end): four grey posts on footings, a landing every 76 with the yellow stair
  // flights zig-zagging inside, X-bracing on the back and the sides, the grated top deck with its yellow railing, two lamps
  mt_access_tower(b) {
    const S = 'metal', X = 34, Z = 34, TOP = 380, STEP = 76, Y = 'safety';
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { b.box('concrete', 10, 6, 10, sx * X, 0, sz * Z, { tile: 40 }); b.box(S, 3.4, TOP, 3.4, sx * X, 6, sz * Z); }
    const zy = (z0, y0, z1, y1, x) => b.box(S, 1.6, Math.hypot(z1 - z0, y1 - y0), 1.6, x, y0, z0, { rx: Math.atan2(z1 - z0, y1 - y0) });
    const xy = (x0, y0, x1, y1, z) => b.box(S, 1.6, Math.hypot(x1 - x0, y1 - y0), 1.6, x0, y0, z, { rz: -Math.atan2(x1 - x0, y1 - y0) });
    let k = 0;
    for (let y = STEP; y <= TOP; y += STEP, k++) {
      b.box('floor_grating', 2 * X, 1.6, 22, 0, y - 1.6, k % 2 ? Z - 11 : -Z + 11, { tile: 22 }); // the landing
      for (const s of [-1, 1]) { b.box(S, 2 * X, 2, 2, 0, y, s * Z); b.box(S, 2, 2, 2 * Z, s * X, y, 0); }
      const y0 = y - STEP, len = Math.hypot(2 * Z - 44, STEP), a = Math.atan2(2 * Z - 44, STEP);
      // the flight from the landing below up to this one (alternating its direction), its two yellow stringers
      for (const sx of [-8, 8]) b.box(Y, 1.6, len, 3, sx, y0, (k % 2 ? -1 : 1) * (Z - 22), { rx: (k % 2 ? 1 : -1) * a });
      for (let t = 1; t < 7; t++) { const f = t / 7; b.box('floor_grating', 16, 1, 6, 0, y0 + STEP * f, (k % 2 ? -1 : 1) * (Z - 22 - (2 * Z - 44) * f), { tile: 22 }); }
      zy(-Z, y0 + 2, Z, y, -X); zy(-Z, y0 + 2, Z, y, X); xy(-X, y0 + 2, X, y, -Z); // bracing on the sides and the back
    }
    b.box('floor_grating', 2 * X + 8, 2.4, 2 * Z + 8, 0, TOP, 0, { tile: 22 });  // the top deck
    for (const s of [-1, 1]) {
      b.box(Y, 2 * X + 8, 2, 2, 0, TOP + 20, s * (Z + 4)); b.box(Y, 2, 2, 2 * Z + 8, s * (X + 4), TOP + 20, 0);
      b.box(Y, 2 * X + 8, 1.4, 1.4, 0, TOP + 11, s * (Z + 4)); b.box(Y, 1.4, 1.4, 2 * Z + 8, s * (X + 4), TOP + 11, 0);
      for (const t of [-1, 0, 1]) { b.box(Y, 1.6, 20, 1.6, t * (X + 4), TOP + 2, s * (Z + 4)); b.box(Y, 1.6, 20, 1.6, s * (X + 4), TOP + 2, t * (Z + 4)); }
    }
    for (const sx of [-1, 1]) { b.box('metalDark', 8, 6, 5, sx * 22, TOP + 22, -Z - 4, { rx: 0.5 }); b.box('lampShade', 6, 4, 0.6, sx * 22, TOP + 23, -Z - 6.6, { rx: 0.5 }); }
  },
  // …the motorboat (TE-04: the lofted picture read as a torn tarp): a planing hull — white topsides over a navy boot
  // stripe and the red antifouling (under the water at its elev −16), a flush deck, the centre console with its
  // windscreen and wheel, two seats behind it, the outboard on the transom, fenders on the side. z: bow at +z.
  mt_boat(b) {
    const L = 176, B = 33, N = 10, secs = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, z = -L / 2 + t * L, taper = t < 0.5 ? 1 : Math.sqrt(Math.max(0, 1 - ((t - 0.5) / 0.5) ** 2));
      const bd = Math.max(0.01, B * taper), bc = bd * 0.8, rise = t > 0.55 ? (t - 0.55) / 0.45 : 0;
      secs.push({ z, bd, bc, gy: 34 + 5 * t * t, cy: 15 + 14 * rise, sy: 18 + 13 * rise, ky: 2 + 22 * rise });
    }
    const quads = { white: [], navy: [], hullRed: [], cream: [] };
    const q = (m, a, b2, c, d) => quads[m].push(a, b2, c, a, c, d);
    for (let i = 0; i < N; i++) {
      const s = secs[i], n = secs[i + 1];
      for (const side of [-1, 1]) {
        const P = (e, w, y) => [side * w, y, e.z];
        const flip = side < 0 ? (m, a, b2, c, d) => q(m, a, b2, c, d) : (m, a, b2, c, d) => q(m, d, c, b2, a); // (outward faces counter-clockwise)
        const bs = (e) => e.bc + (e.bd - e.bc) * ((e.sy - e.cy) / Math.max(1, e.gy - e.cy));
        flip('white', P(s, bs(s), s.sy), P(n, bs(n), n.sy), P(n, n.bd, n.gy), P(s, s.bd, s.gy));
        flip('navy', P(s, s.bc, s.cy), P(n, n.bc, n.cy), P(n, bs(n), n.sy), P(s, bs(s), s.sy));
        flip('hullRed', P(s, 0, s.ky), P(n, 0, n.ky), P(n, n.bc, n.cy), P(s, s.bc, s.cy));
      }
      q('cream', [-s.bd, s.gy, s.z], [-n.bd, n.gy, n.z], [n.bd, n.gy, n.z], [s.bd, s.gy, s.z]); // the deck, flush with the gunwale
    }
    const t0 = secs[0]; // the transom
    q('white', [-t0.bd, t0.gy, t0.z], [t0.bd, t0.gy, t0.z], [t0.bc, t0.cy, t0.z], [-t0.bc, t0.cy, t0.z]);
    quads.hullRed.push([-t0.bc, t0.cy, t0.z], [t0.bc, t0.cy, t0.z], [0, t0.ky, t0.z]);
    for (const [m, pts] of Object.entries(quads)) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3));
      g.computeVertexNormals();
      b._push(m, g, b._local(0, 0, 0));
    }
    const dy = 34 + 5 * 0.3; // the deck's height at the console
    b.box('white', 30, 20, 18, 0, dy, 6);                                       // the console
    b.box('black', 24, 1, 8, 0, dy + 20, 10, { rx: -0.4 });                      // its dash
    b.box('glass', 30, 15, 1, 0, dy + 19, 15.5, { rx: 0.42 });                   // the windscreen
    b.box('chrome', 31, 1, 1.4, 0, dy + 33, 21, { rx: 0.42 });
    b.cyl('black', 4, 4, 1, 0, dy + 20, 2, 10, { rx: 1.1 });                     // the wheel
    for (const sx of [-9, 9]) { b.box('cream', 12, 9, 10, sx, dy, -18); b.box('cream', 12, 12, 3, sx, dy + 9, -23); } // the seats
    b.box('white', 2 * B - 10, 8, 14, 0, 34, -L / 2 + 9);                         // the stern bench
    b.box('metalDark', 12, 14, 12, 0, 30, -L / 2 - 6);                           // the outboard: its cowl…
    b.box('black', 5, 26, 5, 0, 6, -L / 2 - 6);                                   // …its leg into the water
    for (const z of [-40, 20]) { b.cyl('white', 3.4, 3.4, 13, -B - 3, 20, z, 8); b.box('black', 0.6, 8, 0.6, -B - 2, 33, z); } // fenders over the side
    for (const z of [30, 55]) for (const s of [-1, 1]) b.box('chrome', 1, 7, 1, s * (secs[Math.round((z + L / 2) / L * N)].bd - 3), 36 + 5 * ((z + L / 2) / L) ** 2, z); // the bow rail's posts
  },
  // D205 (user: "remodel the stage — real things, real places; the bug on the podium itself"): the auction's set —
  // the auctioneer's rostrum (a walnut lectern: its plinth, its panelled body, its slanted top, a brass plate, a lamp and
  // a microphone on it), the lot's pedestal (a white plinth, the lot under a glass case), the screen behind the stage,
  // the clerk's table (a velvet cloth, its ledger)
  // D205: a pool's sun lounger — its white frame on four legs, its slats, the back raised, a cushion on it
  pool_lounger(b) {
    for (const sx of [-1, 1]) { b.box('white', 1.6, 1.6, 58, sx * 9.6, 6, 2); for (const sz of [-26, 26]) b.box('metal', 1.4, 6, 1.4, sx * 9.6, 0, sz); }
    for (let k = 0; k < 9; k++) b.box('white', 18, 1.2, 4, 0, 7.6, 30 - k * 4.6);
    b.box('white', 18, 1.4, 22, 0, 8, -18, { rx: 0.7 });
    b.box('cushion', 17, 2.4, 40, 0, 8.8, 10).box('cushion', 17, 2.2, 18, 0, 10, -17, { rx: 0.7 });
  },
  auction_rostrum(b) {
    b.box('walnutDark', 34, 4, 24, 0, 0, 0);
    b.box('walnutLight', 30, 32, 20, 0, 4, 0);
    b.box('walnutDark', 24, 24, 1, 0, 8, 10.2).box('walnutDark', 1.4, 28, 21, -14.6, 6, 0).box('walnutDark', 1.4, 28, 21, 14.6, 6, 0);
    b.box('walnutDark', 34, 3, 26, 0, 36, -1, { rx: -0.22 });
    b.box('brass', 12, 4, 0.8, 0, 26, 10.6);
    b.cyl('brass', 0.7, 0.7, 9, -10, 39, -4, 6).cyl('lampShade', 2.4, 2.8, 2.6, -10, 47, -2, 10);
    b.cyl('black', 0.5, 0.5, 10, 9, 39, 2, 6, { rx: 0.5 }).cyl('black', 1.1, 1.1, 2.4, 9, 47, 6.4, 8);
    b.box('white', 9, 0.6, 12, 2, 39.4, -2, { rx: -0.22 });
  },
  lot_pedestal(b) {
    b.box('white', 26, 3, 26, 0, 0, 0).box('cream', 22, 30, 22, 0, 3, 0).box('white', 26, 3, 26, 0, 33, 0);
    b.box('glass', 18, 16, 18, 0, 36, 0);
    b.cyl('brass', 3.4, 4.6, 2, 0, 36, 0, 12).cyl('brass', 1.2, 2.2, 9, 0, 38, 0, 10).box('brass', 6, 4, 3, 0, 46, 0); // (the lot: a gilt figurine)
  },
  auction_screen(b, p) {
    const W = p.w || 170;
    b.box('black', W, 62, 3, 0, 22, 0);
    b.box('screenGlow', W - 10, 52, 0.6, 0, 27, 1.8);
    b.box('brass', W + 4, 2, 4, 0, 84, 0.4);
  },
  auction_table(b) {
    b.box('velvet', 54, 18, 22, 0, 4, 0).box('velvet', 56, 2, 24, 0, 22, 0);
    b.box('walnutDark', 52, 4, 20, 0, 0, 0);
    b.box('cream', 14, 1.4, 10, -12, 24, 1).box('walnutDark', 4, 2, 9, 14, 24, -2).cyl('walnutDark', 1, 1, 6, 14, 26, 1, 6, { rx: 1.4 }); // (the ledger, the gavel on its block)
  },
  // D203 (user: a building's doors shut — the mansion's garage): a roller door rolled down — its slats, its guides either
  // side, the drum's housing over it (`w` its width; seen from inside: it stands on the wall's inner face)
  roller_shut(b, p) {
    const W = p.w || 220, H = 78;
    for (let k = 0, y = 2; y < H - 3; k++, y += 3.4) b.box(k % 2 ? 'metal' : 'metalDark', W, 3.1, 1.6, 0, y, 0.4);
    b.box('metalDark', W + 2, 3, 2.4, 0, 0, 0.5);                                   // the bottom bar
    for (const sx of [-1, 1]) b.box('metalDark', 4, H + 4, 3, sx * (W / 2 + 2), 0, 0.6); // the guides
    b.box('metalDark', W + 10, 9, 7, 0, H, 2);                                       // the drum's housing
  },
  // D200 (the audit LB-08: the helipad a plain dark square): its marks — the white circle, the H in it — and the ring of
  // lit edge markers round it
  helipad_marks(b) {
    for (let k = 0; k < 32; k++) { const a = (k / 32) * Math.PI * 2; b.box('white', 26, 0.5, 6, Math.cos(a) * 118, 0.4, Math.sin(a) * 118, { ry: -a - Math.PI / 2 }); }
    b.box('white', 12, 0.5, 80, -26, 0.4, 0).box('white', 12, 0.5, 80, 26, 0.4, 0).box('white', 40, 0.5, 12, 0, 0.4, 0);
    for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; b.cyl('metalDark', 3, 3.4, 2, Math.cos(a) * 150, 0, Math.sin(a) * 150, 8); b.cyl(k % 2 ? 'lampShade' : 'alarm', 2.2, 2.2, 2.4, Math.cos(a) * 150, 2, Math.sin(a) * 150, 8); }
  },
  // D200 (the audit TE-10: the terminal's watch platform a solid concrete block; L03-2: a steel platform on legs): its
  // four legs, the beams under its deck, X-bracing on each side (`w` × `d` its deck, `h` its height)
  mt_platform_legs(b, p) {
    const W = (p.w || 140) / 2 - 5, D = (p.d || 120) / 2 - 5, H = p.h || 70;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box('metal', 5, H - 5, 5, sx * W, 0, sz * D);
    for (const s of [-1, 1]) { b.box('metalDark', 2 * W + 5, 5, 4, 0, H - 10, s * D); b.box('metalDark', 4, 5, 2 * D + 5, s * W, H - 10, 0); }
    const xb = (x0, y0, x1, y1, z) => b.box('metal', 2, Math.hypot(x1 - x0, y1 - y0), 2, x0, y0, z, { rz: -Math.atan2(x1 - x0, y1 - y0) });
    const zb = (z0, y0, z1, y1, x) => b.box('metal', 2, Math.hypot(z1 - z0, y1 - y0), 2, x, y0, z0, { rx: Math.atan2(z1 - z0, y1 - y0) });
    for (const s of [-1, 1]) { xb(-W, 4, W, H - 12, s * D); xb(W, 4, -W, H - 12, s * D); zb(-D, 4, D, H - 12, s * W); zb(D, 4, -D, H - 12, s * W); }
  },
  // D212 (the oil platform, levels 11–12 — the user's references show them, no picture of the catalogue can stand for
  // them): a leg of the platform — a riveted steel column (`h` its height above its foot) with its flanges and a ladder's
  // hoops; a stair's slanted hand rail in safety yellow (`w` the flight's run, `rise` its height, `flip` — its head at
  // the −x end); a brace — a steel tube between two legs (`w` long, turned by its `yaw`)
  tp_leg(b, p) {
    const H = p.h || 220, R = 56;
    b.cyl('rustSteel', R, R, H, 0, 0, 0, 22);
    for (let y = 14; y < H - 6; y += 62) b.cyl('rustDark', R + 5, R + 5, 6, 0, y, 0, 22);
    b.cyl('rustDark', R + 3, R + 3, 5, 0, H - 5, 0, 22).cyl('rustSteel', R - 6, R - 2, 4, 0, H, 0, 22);
  },
  tp_stair_rail(b, p) {
    const L = p.w || 200, rise = p.rise || 60, s = p.flip ? -1 : 1, a = Math.atan2(rise, L) * s, len = Math.hypot(L, rise), RH = 33;
    const at = (x) => (rise * (s * x + L / 2)) / L; // the tread's height under the rail at x (the head at +x, or at −x flipped)
    for (let k = 0, n = Math.max(2, Math.round(L / 40)); k <= n; k++) { const x = -L / 2 + (L * k) / n; b.box('safety', 2, RH, 2, x, at(x), 0); }
    b.box('safety', len, 2.2, 2.2, 0, rise / 2 + RH - 1, 0, { rz: a }).box('safety', len, 1.6, 1.6, 0, rise / 2 + RH * 0.52, 0, { rz: a });
    b.box('rustDark', len, 6, 3, 0, rise / 2 - 6, 0, { rz: a }); // the stringer under the treads
  },
  // D213 (Skerry lighthouse, level 13 — the user's references show them, no picture of the catalogue can stand for them):
  // the island's ground — an ellipse of basalt gravel (`w` × `d` its axes) with its rim of bedrock and the surf round it;
  // the tower's paved apron (`w` its diameter); the tower itself — its white stone shaft, the gallery round its head
  // with a rail, the lantern room's glass and bronze dome, the lamp's glow (`h` the gallery's height); the lamp room
  // seen from inside (the tower's head cut open: its boards, the low wall under the glazing, the gallery's tread plate
  // round it, the shaft going down into the dark — `w` the room's diameter)
  sk_island(b, p) {
    const rx = (p.w || 2000) / 2, rz = (p.d || 1500) / 2, sea = p.sea ?? -34;
    // (D213, the QA: the jetty lay under the surf and the rim's gravel over the steps — the sea is down at `sea`, the rim a
    // ring open where the steps go down (`gap`, its half-angle), its edge a basalt cliff to the water)
    const gap = p.gap || 0;
    b.disc('floor_sk_surf', rx + 150, rz + 150, 0, sea + 0.4, 0, 56, 240);
    b.disc('floor_sk_gravel', rx + 40, rz + 40, 0, -1, 0, 56, 60, rx - 70, gap);      // the dark gravel under the shore's rocks
    b.tube('wall_sk_basalt', rx + 40, rx + 40, -1 - sea, 0, sea, 0, 56, 120, true, { kz: (rz + 40) / (rx + 40), gap: p.cliffGap ?? gap });
    b.disc('floor_sk_bedrock', rx - 70, rz - 70, 0, 0, 0, 56, 150);               // the island's ground: flat grey bedrock (the rocks' dark basalt stands out of it)
    for (const [k, w] of [[0.36, 34], [0.62, 40]]) b.disc('floor_sk_gravel', (rx - 70) * k + w, (rz - 70) * k + w, 0, 0.12, 0, 56, 60, (rx - 70) * k); // the trodden rings of gravel
  },
  sk_apron(b, p) {
    const r = (p.w || 400) / 2;
    b.disc('floor_sk_paving', r, r, 0, 0.5, 0, 40, 120).disc('floor_sk_bedrock', r + 14, r + 14, 0, 0.25, 0, 40, 90);
  },
  sk_tower(b, p) {
    const H = p.h || 250, R0 = 78, R1 = 62, G = 114;
    b.tube('wall_sk_whitestone', R1, R0, H, 0, 0, 0, 28, 90);
    b.tube('wall_sk_rust', R0 + 3, R0 + 5, 8, 0, 0, 0, 28, 45);                                   // its footing
    b.disc('floor_sk_tread', G, G, 0, H + 0.6, 0, 32, 30).tube('wall_sk_rust', G, G - 6, 5, 0, H - 4.4, 0, 32, 45); // the gallery
    for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; b.box('rustDark', 1.6, 32, 1.6, Math.cos(a) * (G - 2), H + 0.6, Math.sin(a) * (G - 2)); }
    b.tube('rustDark', G - 2, G - 2, 1.6, 0, H + 31, 0, 32).tube('rustDark', G - 2, G - 2, 1.2, 0, H + 16, 0, 32); // its rail
    b.tube('wall_sk_whitesteel', R1 - 4, R1 - 4, 14, 0, H + 0.6, 0, 24, 45);                       // the lantern room's sill
    b.tube('glass', R1 - 5, R1 - 5, 46, 0, H + 14, 0, 16);
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; b.box('brass', 2, 46, 2, Math.cos(a) * (R1 - 5), H + 14, Math.sin(a) * (R1 - 5)); }
    b.cyl('lampShade', 20, 24, 34, 0, H + 18, 0, 12);                                              // the lens, lit
    b.tube('wall_sk_bronze', 8, R1 + 2, 30, 0, H + 60, 0, 24, 60).cyl('brass', 3, 5, 16, 0, H + 90, 0, 8); // the dome, its finial
  },
  // D213 (the QA: the lens turned from its pictures tore at its sides; the pedestals' pictures stood as flat cards): the
  // lens — a rusted iron plinth with its flange, the glass drum glowing (its prism rings and brass ribs), the bronze dome
  // and its finial; a pedestal — a rusted iron column with its flange, brass bands, a square cap (`w` × `h` their size)
  sk_lens(b, p) {
    const W = p.w || 140, H = p.h || 157, R = W / 2;
    b.cyl('rustDark', R, R + 2, 8, 0, 0, 0, 28).tube('wall_sk_rust', R - 8, R - 2, 40, 0, 8, 0, 28, 45, false);
    b.tube('wall_sk_brass', R - 4, R - 4, 4, 0, 46, 0, 28, 30, false);
    // (the glass seen from above as the camera sees it: the drum, then its glass dome in steps — each step a lit band and a
    // brass ring, the prisms' rings — its brass ribs over it, a small cap)
    const g0 = 50, g1 = H * 0.62, rg = R - 12;
    b.cyl('lampShade', rg, rg, g1 - g0, 0, g0, 0, 24);
    for (let y = g0 + 6; y < g1 - 2; y += 9) b.tube('wall_sk_brass', rg + 1.2, rg + 1.2, 1.6, 0, y, 0, 24, 30);
    const top = H - 10, N = 5;
    for (let k = 0; k < N; k++) {
      const t0 = k / N, r0 = rg * (1 - 0.82 * t0), r1 = rg * (1 - 0.82 * (k + 1) / N), y0 = g1 + (top - g1) * Math.sin((t0 * Math.PI) / 2), y1 = g1 + (top - g1) * Math.sin((((k + 1) / N) * Math.PI) / 2);
      b.cyl('lampShade', r1, r0, y1 - y0, 0, y0, 0, 24);
      b.tube('wall_sk_brass', r0 + 0.8, r0 + 0.8, 2, 0, y0, 0, 24, 30);
    }
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; b.box('brass', 2.4, g1 - g0, 2.4, Math.cos(a) * (rg + 1), g0, Math.sin(a) * (rg + 1)); b.box('brass', 2.2, 2.2, rg * 0.85, Math.cos(a) * rg * 0.5, top - 4, Math.sin(a) * rg * 0.5, { ry: -a + Math.PI / 2, rx: 0.42 }); }
    b.cyl('brass', 6, rg * 0.2, 6, 0, top - 2, 0, 12).cyl('brass', 2, 3, 8, 0, top + 4, 0, 8);
  },
  sk_pedestal(b, p) {
    const W = p.w || 40, H = p.h || 84, r = W * 0.3;
    b.box('rustDark', W * 0.7, 5, W * 0.7, 0, 0, 0).cyl('rustDark', r + 4, r + 5, 5, 0, 5, 0, 16);
    b.tube('wall_sk_rust', r, r + 1, H - 20, 0, 10, 0, 16, 45, false);
    for (const y of [24, H - 22]) b.tube('wall_sk_brass', r + 1.4, r + 1.4, 4, 0, y, 0, 16, 30, false);
    b.box('rustDark', W * 0.7, 6, W * 0.7, 0, H - 10, 0).box('wall_sk_rust', W * 0.8, 4, W * 0.8, 0, H - 4, 0, { tile: 45 });
  },
  sk_lamp_room(b, p) {
    const R = (p.w || 600) / 2, G = R + 78;
    b.disc('floor_sk_wood', R + 4, R + 4, 0, 0, 0, 48, 72);
    // (D213, the QA: the sea showed between the boards and the sill — its inside face is drawn now, the boards reach it)
    b.tube('wall_sk_whitesteel', R + 3, R + 3, 26, 0, 0, 0, 48, 45, true, { inward: true }).tube('wall_sk_whitesteel', R + 9, R + 9, 26, 0, 0, 0, 48, 45); // the sill under the glazing
    b.tube('glass', R + 6, R + 6, 52, 0, 26, 0, 48);                                               // the glazing's panes (the panels' pictures: their frames)
    b.disc('wall_sk_whitesteel', R + 9, R + 9, 0, 26, 0, 48, 45, R + 3);
    b.disc('floor_sk_tread', G, G, 0, -1.5, 0, 48, 30, R + 9);                                     // the gallery round it
    b.tube('wall_sk_rust', G, G - 8, 8, 0, -9.5, 0, 48, 45);
    b.tube('wall_sk_whitestone', R + 4, R - 30, 600, 0, -610, 0, 40, 90);                          // the shaft down to the sea
  },
  // D212: the platform's helipad (level 12) — the painted octagon (safety yellow, a white line inside it) and the white H
  // D216 (the reference: the bulkheads' steel frame): a post at a joint of the walls — dark blue-grey steel, a little proud
  // of the walls and over their tops, its flanges; a yellow line along the corridor's floor (`w` long)
  tq_frame_post(b, p) {
    const W = p.w || 22, H = p.h || 81;
    b.box('frameSteel', W, H, W, 0, 0, 0).box('ceilingRim', W + 3, 3, W + 3, 0, H - 3, 0).box('ceilingRim', W + 3, 3, W + 3, 0, 0, 0);
  },
  tq_floor_line(b, p) {
    b.box('safety', p.w || 100, 0.3, 2.6, 0, 0.12, 0);
  },
  tq_helipad_marks(b) {
    const R = 340, side = 2 * R * Math.tan(Math.PI / 8);
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      b.box('safety', side + 6, 0.5, 7, Math.cos(a) * R, 0.35, Math.sin(a) * R, { ry: Math.PI / 2 - a });
      b.box('paint', (side * (R - 26)) / R, 0.5, 3, Math.cos(a) * (R - 26), 0.35, Math.sin(a) * (R - 26), { ry: Math.PI / 2 - a });
    }
    b.box('white', 30, 0.5, 190, -62, 0.4, 0).box('white', 30, 0.5, 190, 62, 0.4, 0).box('white', 96, 0.5, 30, 0, 0.4, 0);
  },
  tp_brace(b, p) {
    const L = p.w || 400;
    b.cyl('rustSteel', 8, 8, L, -L / 2, 0, 0, 10, { rz: -Math.PI / 2 });
    for (const x of [-L / 2 + 10, L / 2 - 10]) b.cyl('rustDark', 11, 11, 8, x - 4, 0, 0, 10, { rz: -Math.PI / 2 });
  },
  // D200 (the audit BZ-09: the bazaar's gate — two plain pylons with nothing between them; L06-1: a carved stone portal
  // with a pointed arch): the arch between the pylons' inner faces (local x ±39; the pylons ±39…±79, 140 high), its
  // spandrels filled up to the lintel, the lintel across both pylons with its band of blue tiles, the archivolt's
  // moulding round the arch on both faces
  bz_gate_arch(b) {
    const S = 'wall_bz_ashlar', H0 = 82, APEX = 114, TOP = 120, D = 48, t = { tile: 90 };
    const arc = (x) => H0 + (APEX - H0) * (1 - Math.pow(Math.min(1, Math.abs(x) / 39), 1.7));
    for (let x = -39; x < 39; x += 6.5) { const y = arc(x + 3.25); b.box(S, 6.6, TOP - y, D, x + 3.25, y, 0, t); }
    b.box(S, 158, 140 - TOP, D, 0, TOP, 0, t);
    for (const z of [-1, 1]) {
      b.box('iznik', 116, 8, 0.8, 0, 126, z * (D / 2 + 0.2)); b.box('iznikTeal', 116, 1.6, 1, 0, 124, z * (D / 2 + 0.3)); b.box('iznikTeal', 116, 1.6, 1, 0, 134, z * (D / 2 + 0.3));
      for (let x = -39; x < 39; x += 4) { const y = arc(x + 2) - 3; b.box('paleStone', 4.4, 3.2, 1.6, x + 2, y, z * (D / 2 + 0.3)); }
    }
    b.box('paleStone', 166, 3, D + 6, 0, 140, 0);                       // the cornice
  },
  // D200 (the audit MA-06: the mansion's frozen fountain read as a flat blue disc with a sticker): as the user's L05 art
  // draws it — a stone basin, its water frozen to ice, a pedestal with a bowl, icicles hanging from its lip, a column
  // and a stone ball on top
  em_fountain_frozen(b) {
    b.cyl('paleStone', 58, 60, 13, 0, 0, 0, 28);                   // the basin's wall
    b.cyl('ice', 52, 52, 1.2, 0, 12.4, 0, 28);                      // its water, frozen
    b.cyl('iceDeep', 30, 30, 0.4, 0, 13.5, 0, 22);                  // the ice's darker middle
    b.cyl('paleStone', 7, 10, 18, 0, 13, 0, 12);                    // the pedestal
    b.cyl('paleStone', 26, 12, 8, 0, 29, 0, 20);                    // the bowl
    b.cyl('ice', 23, 23, 1, 0, 36.6, 0, 20);
    for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2, r = 24.5, l = 7 + (k % 3) * 3; b.cyl('ice', 1.6, 0.15, l, Math.cos(a) * r, 30 - l, Math.sin(a) * r, 5); } // icicles
    b.cyl('paleStone', 4.5, 5.5, 10, 0, 37, 0, 10);                 // the column
    b.blob('paleStone', 6, 1, 1, 1, 0, 52, 0);                      // the ball
  },
  // …the greenhouse (MA-07: a black wire cage, no glass, no plants, no light): a low brick base, an iron frame with its
  // posts and glazing bars, the glass walls and its gable roof (translucent), the pavers inside, two potting benches
  // along its long sides with pots of seedlings, a lamp hung from the ridge (lit). Local: x its length, z across.
  em_greenhouse(b) {
    const X = 88, Z = 58, WALL = 66, RIDGE = 92;
    b.box('pavers', 2 * X - 4, 0.6, 2 * Z - 4, 0, 0.2, 0);
    for (const sz of [-1, 1]) b.box('paleStone', 2 * X, 8, 4, 0, 0, sz * Z);
    for (const sx of [-1, 1]) b.box('paleStone', 4, 8, 2 * Z, sx * X, 0, 0);
    for (let x = -X; x <= X; x += 29.3) for (const sz of [-1, 1]) b.box('ironDark', 2, WALL, 2, x, 0, sz * Z);
    for (let z = -Z; z <= Z; z += 29) for (const sx of [-1, 1]) b.box('ironDark', 2, WALL, 2, sx * X, 0, z);
    for (const sz of [-1, 1]) { b.box('ironDark', 2 * X, 2, 2.4, 0, WALL - 2, sz * Z); b.box('ironDark', 2 * X, 1.4, 1.6, 0, 34, sz * Z); }
    for (const sx of [-1, 1]) { b.box('ironDark', 2.4, 2, 2 * Z, sx * X, WALL - 2, 0); b.box('ironDark', 1.6, 1.4, 2 * Z, sx * X, 34, 0); }
    for (const sz of [-1, 1]) b.box('glass', 2 * X, WALL - 8, 0.8, 0, 8, sz * Z);
    for (const sx of [-1, 1]) b.box('glass', 0.8, WALL - 8, 2 * Z, sx * X, 8, 0);
    const slope = Math.atan2(RIDGE - WALL, Z), len = Math.hypot(RIDGE - WALL, Z);
    for (const sz of [-1, 1]) {
      b.box('glass', 2 * X, 0.8, len, 0, WALL, sz * Z / 2, { rx: sz * slope }); // the roof's glazing
      for (let x = -X; x <= X; x += 29.3) b.box('ironDark', 1.6, 1.6, len, x, WALL, sz * Z / 2, { rx: sz * slope }); // its rafters
    }
    b.box('ironDark', 2 * X + 4, 3, 3, 0, RIDGE - 2, 0);                      // the ridge
    for (const sz of [-1, 1]) {
      b.box('walnut', 2 * X - 30, 2, 18, 0, 22, sz * (Z - 16), { tile: 50 });  // a potting bench
      for (const x of [-X + 20, 0, X - 20]) b.box('ironDark', 1.6, 22, 1.6, x, 0, sz * (Z - 16));
      for (let x = -X + 22; x < X - 18; x += 13) { b.cyl('pot', 3.2, 2.4, 5, x, 24, sz * (Z - 16), 8); b.blob(x % 2 ? 'plant' : 'plantLight', 4, 1, 0.8, 1, x, 30, sz * (Z - 16)); }
    }
    for (const x of [-40, 40]) { b.box('ironDark', 0.6, RIDGE - 76, 0.6, x, 76, 0); b.cyl('lampShade', 3, 5, 4, x, 72, 0, 10); }
  },
  // D200 (the audit FA-05: the hall's machines read as dark-green crates from the camera — their pictures on boxes):
  // built as the reference L04-2 draws them, in machine green over darker frames, the steel parts bright. The lathe:
  // two cabinet legs, the chip tray, the bed, the headstock and its chuck, the carriage and tool post, the tailstock, the
  // handwheels on the front (south), the control panel
  ee_lathe(b) {
    for (const sx of [-1, 1]) b.box('machineDark', 20, 24, 30, sx * 33, 0, 0);
    b.box('metal', 86, 2, 32, 0, 24, 0);
    b.box('machine', 84, 6, 14, 0, 26, -4);
    b.box('machine', 24, 16, 26, -31, 32, -2);
    b.cyl('metal', 7, 7, 6, -13, 40, -2, 14, { rz: Math.PI / 2 });
    b.box('machine', 12, 10, 16, 30, 32, -4);
    b.cyl('metal', 2, 2, 12, 24, 38, -4, 8, { rz: Math.PI / 2 });
    b.box('machineDark', 16, 5, 20, 2, 32, 2).box('metal', 10, 4, 8, 2, 37, -2);
    b.cyl('metal', 5, 5, 1.6, 2, 30, 12.5, 12, { rx: Math.PI / 2 }).cyl('metal', 4, 4, 1.6, 30, 35, 4.5, 10, { rx: Math.PI / 2 });
    b.box('black', 10, 8, 1, -31, 36, 11.4).box('lightstrip', 6, 1, 0.4, -31, 41, 12);
  },
  // …the drill press: the base, the column at the back, the table on its bracket, the head, the motor on top, the quill,
  // the three feed handles
  ee_drill(b) {
    b.box('machineDark', 24, 4, 24, 0, 0, 0);
    b.cyl('metal', 2.6, 2.6, 52, 0, 4, -7, 10);
    b.box('machine', 3, 4, 10, 0, 22, -3).box('machine', 16, 2.4, 14, 0, 26, 2);
    b.box('machine', 12, 12, 20, 0, 42, -1);
    b.cyl('machineDark', 4.5, 4.5, 9, 0, 54, -6, 10);
    b.cyl('metal', 1.2, 1.2, 8, 0, 34, 5, 8);
    for (let k = 0; k < 3; k++) b.box('metal', 0.8, 9, 0.8, 6.5, 48, 1, { rx: (k * 2 * Math.PI) / 3 });
  },
  // …the enclosed machining centre: its plinth, the green enclosure under a light cap, the door's window lit inside,
  // its handle, the control panel, the stack light (red / amber / green)
  ee_mill(b) {
    b.box('machineDark', 104, 6, 40, 0, 0, 0);
    b.box('machine', 104, 42, 38, 0, 6, -1);
    b.box('white', 104, 3, 38, 0, 48, -1);
    b.box('metalDark', 42, 28, 0.8, -14, 13, 18.2).box('glass', 40, 26, 1, -14, 14, 18.6);
    b.box('lightstrip', 34, 1, 0.6, -14, 37, 17.6);
    b.box('metal', 2, 14, 2, 9, 20, 19.2);
    b.box('black', 18, 24, 3, 38, 14, 19).box('lightstrip', 12, 6, 0.4, 38, 30, 20.6);
    b.cyl('metal', 0.8, 0.8, 7, 46, 51, -14, 6).cyl('alarm', 1.8, 1.8, 2.6, 46, 58, -14, 10).cyl('safety', 1.8, 1.8, 2.6, 46, 60.6, -14, 10).cyl('signalGreen', 1.8, 1.8, 2.6, 46, 63.2, -14, 10);
  },
  // D200 (the audit FA-06: the plant's hall lit by a grid of pools with no lamp anywhere — it is roofless from the
  // camera): a high-bay lamp hanging over each pool — its chain up into the dark roof, the dark shade, its lit rim
  // (data/lighting.js LAMP_GLOWS glows it). (Roof trusses over them were tried: from the camera they were thick black
  // bars over the hero — gone.)
  ee_highbay(b) {
    b.box('metalDark', 0.8, 60, 0.8, 0, 108, 0);
    b.cyl('metalDark', 2.6, 8.5, 7, 0, 101, 0, 12);
    b.cyl('lampShade', 8, 8, 1, 0, 100.4, 0, 12);
  },
  wall_light(b) { b.box('metalDark', 42, 4, 3, 0, 66, -1.5); b.box('lightstrip', 38, 1.6, 0.6, 0, 66.6, 0.2); },
  alarm_light(b) { b.box('black', 7, 7, 2.4, 0, 58, -1.2); b.box('alarm', 5, 5, 1, 0, 59, 0.4); },
  planter(b) {
    b.box('cream', 64, 18, 16, 0, 0, 0);                    // a light planter box, as in the reference
    b.box('metalDark', 64, 1.2, 16.4, 0, 0, 0);
    b.box('soil', 60, 1, 12, 0, 18, 0);
  },
  cable_tray(b, p) {
    const len = p.len || 100;
    b.box('metalDark', len, 1.2, 12, 0, 74, 0);
    for (const [z, mat] of [[-3.5, 'yellow'], [-1.2, 'yellow'], [1.2, 'cable'], [3.5, 'yellow']]) b.box(mat, len - 2, 1.4, 1.4, 0, 75.2, z);
  },

  rug_large(b) { b.decal('rug', TILE.rugRed, 170, 110, 0, 0, 0.3); },
  rug_small(b) { b.decal('rug', TILE.rugGrey, 100, 66, 0, 0, 0.3); },

  wall_clock(b) { b.cyl('black', 7, 7, 1.6, 0, 55, 0, 16, { rx: Math.PI / 2 }); b.quad('decal', TILE.clock, 13, 13, 0, 55, 1.75); },

  stairs(b) {
    // (D181, the audit: a flat slab with 6 lines — a real flight now: 6-unit risers, up away from the stairwell's door)
    for (let k = 0; k < 6; k++) b.box('concrete', 120, 6 + k * 6, 11.6, 0, 0, -30 + k * 11.6, { tile: 40 });
    b.box('lightstrip', 120, 0.6, 1.2, 0, 0.8, -35);
  },
};

export const PROP_BUILDERS = BUILD;

/** Builds a placed prop into the builder. Unknown types are skipped (a warning, no crash). */
export function buildProp(b, p) {
  const fn = BUILD[p.type];
  if (!fn) { console.warn('office prop without a model', p.type); return; }
  b.place(p.x, p.y, p.rot | 0, p.yaw || 0, p.elev || 0); // D83: elev — standing on something (a lamp on a desk); D189: yaw — turned off the quarter turns (a street light along a bending road)
  fn(b, p);
}
