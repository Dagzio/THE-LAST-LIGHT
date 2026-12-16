// D210 (the platform in the storm; Varga's helipad): what systems/Hazards.js does, drawn — the sea's wave over an open
// deck (the deck marked while it is coming: a pale sheet pulsing; then a white band of foam crossing it) and the steam
// valves' jets (a white streak while one blows, a wisp at its nozzle while it rests). A few flat quads, no textures;
// built for the run's level, rebuilt when the run changes. Reads the run only (rule 12).
import * as THREE from '../../lib/three.module.js';

const FOAM = 110; // units: the foam band's depth along the wave's way

export class HazardFx {
  constructor(scene) {
    this.group = new THREE.Group();
    scene.add(this.group);
    this.run = null;
    this.waves = [];
    this.steam = [];
    this.geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  }

  _mat(color, additive = false) {
    // (D212, the UX review: on the dark deck the warning could not be seen — the level's darkness is the picture's exposure:
    // these signals are not tone-mapped, they keep their own brightness)
    return new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, side: THREE.DoubleSide });
  }

  _quad(mat, order) {
    const m = new THREE.Mesh(this.geo, mat);
    m.renderOrder = order; m.frustumCulled = false; m.visible = false;
    this.group.add(m);
    return m;
  }

  _build(H) {
    for (const m of [...this.group.children]) { this.group.remove(m); m.material.dispose(); }
    // (D212: + the edge the sea comes over — a bright line there while it is coming)
    this.waves = (H ? H.waves : []).map((W) => ({ W, sheet: this._quad(this._mat(0x9fc8ee), 3), foam: this._quad(this._mat(0xf2f8ff), 4), edge: this._quad(this._mat(0xdff1ff, true), 5) }));
    this.steam = (H ? H.steam : []).map((S) => ({ S, jet: this._quad(this._mat(0xffffff, true), 6) }));
  }

  /** @param {object} run the mission run  @param {number} time game clock */
  sync(run, time) {
    const H = run && run.mode && run.mode.hazards ? run.mode.hazards : null;
    if (run !== this.run) { this.run = run; this._build(H); }
    if (!H) return;
    for (const v of this.waves) {
      const W = v.W, D = W.def, r = D.rect, cx = (r[0] + r[2]) / 2, cz = (r[1] + r[3]) / 2, w = r[2] - r[0], d = r[3] - r[1];
      const on = W.state !== 'idle' && !run.over;
      v.sheet.visible = on;
      v.foam.visible = on && W.state === 'sweep';
      v.edge.visible = on && W.state === 'warn';
      if (!on) continue;
      const [px, py] = D.push, alongX = Math.abs(px) > Math.abs(py), span = alongX ? w : d, at = W.k * span;
      v.sheet.position.set(cx, 1.4, cz); v.sheet.scale.set(w, 1, d);
      const pulse = 0.5 + 0.5 * Math.sin(time * 9);
      v.sheet.material.opacity = W.state === 'warn' ? 0.16 + 0.2 * pulse * (0.4 + 0.6 * W.k) : 0.2 * (1 - W.k);
      if (W.state === 'warn') { // the side it comes from: a line growing brighter and wider as it nears
        const th = 8 + 16 * W.k;
        if (alongX) { v.edge.position.set(px > 0 ? r[0] + th / 2 : r[2] - th / 2, 1.8, cz); v.edge.scale.set(th, 1, d); }
        else { v.edge.position.set(cx, 1.8, py > 0 ? r[1] + th / 2 : r[3] - th / 2); v.edge.scale.set(w, 1, th); }
        v.edge.material.opacity = 0.35 + 0.5 * pulse;
      }
      if (W.state !== 'sweep') continue;
      // the foam band, clipped to the deck
      const a0 = Math.max(0, at - FOAM), a1 = Math.min(span, at), len = Math.max(1, a1 - a0), mid = (a0 + a1) / 2;
      if (alongX) { v.foam.position.set(px > 0 ? r[0] + mid : r[2] - mid, 2.2, cz); v.foam.scale.set(len, 1, d); }
      else { v.foam.position.set(cx, 2.2, py > 0 ? r[1] + mid : r[3] - mid); v.foam.scale.set(w, 1, len); }
      v.foam.material.opacity = 0.8;
    }
    for (const v of this.steam) {
      const S = v.S, D = S.def, len = S.on ? D.len : 26, wid = S.on ? D.width : D.width * 0.5;
      v.jet.visible = !run.over;
      v.jet.position.set(D.x + Math.cos(D.angle) * len / 2, 20, D.y + Math.sin(D.angle) * len / 2);
      v.jet.rotation.y = -D.angle;
      v.jet.scale.set(len, 1, wid);
      v.jet.material.opacity = S.on ? 0.42 + 0.16 * Math.sin(time * 31 + D.x) : 0.1 + 0.05 * Math.sin(time * 5 + D.y);
    }
  }

  dispose() {
    for (const m of [...this.group.children]) { this.group.remove(m); m.material.dispose(); }
    this.geo.dispose();
    if (this.group.parent) this.group.parent.remove(this.group);
  }
}
