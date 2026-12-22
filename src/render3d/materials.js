// Shared materials, created once (H5 3D guide §4.2: shared resources).
// D229 (the lighting audit M3): only what the renderer still draws with — the blob shadow, the grenade's aim, the enemies'
// health bars; the old prototype's 30 others (turrets, telegraphs, lanterns, crystals…) were never used.
import * as THREE from '../../lib/three.module.js';
import { cpuCanvas, overlayTextures } from './render-guard.js';

export function createMaterials() {
  // Soft round blob shadow (Low preset: no shadow map). Colour + alpha split → a failed upload is transparent, not black.
  const { canvas, g } = cpuCanvas(64, 64);
  const grad = g.createRadialGradient(32, 32, 4, 32, 32, 31);
  grad.addColorStop(0, 'rgba(0,0,0,0.75)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const blob = overlayTextures(THREE, canvas);

  return {
    grenadeAim: new THREE.MeshBasicMaterial({ color: 0xfff0c8, transparent: true, opacity: 0.9, depthWrite: false }),
    hpBack: new THREE.MeshBasicMaterial({ color: 0x0b0c0f, transparent: true, opacity: 0.75, depthWrite: false }),
    hpFill: new THREE.MeshBasicMaterial({ color: 0xd2453a, depthWrite: false, transparent: true }),
    blob: new THREE.MeshBasicMaterial({ map: blob.map, alphaMap: blob.alphaMap, color: 0x000000, transparent: true, depthWrite: false }),
  };
}
