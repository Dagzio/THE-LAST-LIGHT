// render-guard.js — WebGL robustness for three.js games on weak phones (D229: the current company H5 reference
// engines/3d-reference/render/render-guard.js, updated 2026-11-27 by Sky Golf's GitLab #22 — copied without changes to
// its code; proven on three.js r166). Rules: engines/3d-threejs.md §5.
//
//   import { cpuCanvas, overlayTextures, createRenderGuard, canWebGL, whenWebGL } from './render-guard.js';
//   const guard = createRenderGuard(THREE, renderer, scene, camera, {
//     qualityKey: 'mygame.quality',
//     onRestored: () => { shadowDirty = true; pausedDrawn = false; course?.refreshOverlays(); },
//     onBlocked: on => showGraphicsStoppedMessage(on),   // splash + "close the game and open it again" (10 languages)
//   });
//   // after a graphics preset is applied, a level / season is built, at boot before the first frame:
//   guard.warmUp();                       // returns a promise: boot → loadLevel().then(() => guard.ready()).then(firstFrame)
//   // in the frame loop, right after requestAnimationFrame(...):
//   if (guard.busy()) { last = now; return; }   // shaders still building or no context: keep the last frame, game waits
//   // boot, BEFORE importing the game (three.js): wait until Chrome gives WebGL at all
//   if (!canWebGL()) { /* 5 s quietly, then the message */ await whenWebGL(); }
//
// What each piece prevents:
//  1. cpuCanvas — black textures: Chrome on Android keeps 2D canvases on the GPU; when it restarts its GPU process
//     (memory pressure) their pixels are gone and a cached CanvasTexture stays black for good. Also EVERY 2D canvas
//     redrawn during play (a tutorial dim, a minimap): a GPU 2D canvas next to WebGL is one more thing to lose.
//  2. overlayTextures — a translucent overlay (baked shading, decals) turning the whole ground black: a texture that
//     failed to upload samples as (0,0,0,1); with the alpha in a separate alphaMap a failure is transparent instead.
//  3. warmUp / busy — the white screen and GPU-process crashes: a preset switch (shadows / bump maps on-off), a new
//     level / season or a restored context leaves dozens of shader programs to build. Compiled inside one frame —
//     seconds on a weak GPU, Chrome resets its GPU process. Even compileAsync(scene) of the whole scene at once
//     crashed a Mali-G52: they are built a few objects at a time (WARM_BATCH), max 8 s, no frame drawn meanwhile.
//     After a restore: wait 1.5 s first (the GPU process is still settling).
//  4. context loss — preventDefault so the browser may give the context back (three.js re-uploads textures and
//     geometry from their sources); no drawing while it's lost. Only time ON SCREEN counts (Android takes the context
//     of a page in the background and gives it back on return; timers are frozen meanwhile — a countdown started in
//     the background fired right after the return and reloaded before the restore). Not back within 5 s on screen:
//       - Chrome refuses WebGL to the page (after GPU-process crashes: a sad face on the canvas) → a reload would hang
//         on the splash forever: show the message (onBlocked(true)) and reload once WebGL can be made again;
//       - otherwise reload on the Low preset — at most once a minute (a second loss within the minute: the message).

const WARM_BATCH = 3;

// a 2D canvas for texture painting that lives in main memory (survives a GPU-process restart)
export function cpuCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return { canvas: c, g: c.getContext('2d', { willReadFrequently: true }) };
}

// colour + alpha DataTextures from a painted canvas (use as material.map + material.alphaMap, transparent: true).
// DataTexture rows run bottom-up, alphaMap reads the green channel. The canvas is released afterwards.
export function overlayTextures(THREE, canvas) {
  const W = canvas.width, H = canvas.height;
  const src = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
  const col = new Uint8Array(W * H * 4), al = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) {
    const s0 = y * W * 4, d0 = (H - 1 - y) * W * 4;
    for (let x = 0; x < W * 4; x += 4) {
      const s = s0 + x, d = d0 + x, a = src[s + 3];
      col[d] = src[s]; col[d + 1] = src[s + 1]; col[d + 2] = src[s + 2]; col[d + 3] = 255;
      al[d] = al[d + 1] = al[d + 2] = a; al[d + 3] = 255;
    }
  }
  const tex = (data, srgb) => {
    const t = new THREE.DataTexture(data, W, H);
    t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  canvas.width = canvas.height = 0;
  return { map: tex(col, true), alphaMap: tex(al, false) };
}

// can the page make a WebGL2 context at all? (a throwaway one, released at once)
export function canWebGL() {
  let gl = null;
  try { gl = document.createElement('canvas').getContext('webgl2'); } catch {}
  if (gl) gl.getExtension('WEBGL_lose_context')?.loseContext();
  return !!gl;
}

// resolves once WebGL can be made (checked every `every` ms)
export function whenWebGL(every = 1000) {
  return new Promise(done => {
    const check = () => (canWebGL() ? done() : setTimeout(check, every));
    check();
  });
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

export function createRenderGuard(THREE, renderer, scene, camera, {
  onRestored = () => {},
  onBlocked = () => {},       // (true) show "graphics stopped responding — close the game and open it again"; (false) hide
  qualityKey = null,          // localStorage key of the graphics preset, e.g. 'mygame.quality' — set to 'low' before a reload
  reloadAfterMs = 5000,       // time ON SCREEN without the context
  maxWarmMs = 8000,
  log = () => {},             // a test log (QA screenshots), e.g. console.log or the game's own
} = {}) {
  const canvas = renderer.domElement;
  let warming = null, lost = 0, gen = 0, timer = 0;

  // one object per material (a material shared by many meshes needs one compile), WARM_BATCH at a time
  function warmUp(delay = 0) {
    if (lost) return Promise.resolve();
    const my = ++gen, t0 = performance.now();
    const job = (async () => {
      if (delay) await sleep(delay);
      const objs = [], seen = new Set();
      scene.traverse(o => {
        const ms = o.material ? [].concat(o.material) : [];
        if (ms.some(m => !seen.has(m))) { ms.forEach(m => seen.add(m)); objs.push(o); }
      });
      for (let i = 0; i < objs.length; i += WARM_BATCH) {
        if (my !== gen || lost) return;
        try { await Promise.all(objs.slice(i, i + WARM_BATCH).map(o => renderer.compileAsync(o, camera, scene))); } catch {}
        await sleep(0);
      }
    })();
    const w = warming = Promise.race([job, sleep(maxWarmMs + delay)]).catch(() => {}).then(() => {
      if (my === gen) log(`shaders ready: ${renderer.info.programs?.length ?? '?'} programs, ${Math.round(performance.now() - t0)} ms`);
      if (warming === w) warming = null;
    });
    return w;
  }

  function arm() {
    clearTimeout(timer);
    if (!lost || document.hidden) return;
    timer = setTimeout(() => {
      if (!lost || document.hidden) return;
      if (!canWebGL()) {
        log('no WebGL for the page: message, reload when it is back');
        onBlocked(true);
        whenWebGL().then(() => { if (lost) location.reload(); else onBlocked(false); });
        return;
      }
      let lastTry = 0;
      try { lastTry = +sessionStorage.getItem('glGuardReload') || 0; } catch {}
      if (Date.now() - lastTry < 60000) { log('lost again within a minute: message, no reload'); onBlocked(true); return; }
      try {
        sessionStorage.setItem('glGuardReload', String(Date.now()));
        if (qualityKey) localStorage.setItem(qualityKey, 'low');
      } catch {}
      log('context not back: reload on Low');
      location.reload();
    }, reloadAfterMs);
  }
  document.addEventListener('visibilitychange', arm); // hidden: the countdown stops; back on screen: a fresh one

  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    lost = performance.now();
    log(`CONTEXT LOST${document.hidden ? ' (page hidden)' : ''}`);
    arm();
  }, false);

  canvas.addEventListener('webglcontextrestored', () => {
    log(`context restored after ${Math.round(performance.now() - lost)} ms`);
    lost = 0;
    clearTimeout(timer);
    onBlocked(false);
    onRestored();
    warmUp(1500); // every program is gone: rebuilt a few at a time, once the GPU process has settled
  }, false);

  return {
    warmUp,
    ready: () => warming || Promise.resolve(),
    busy: () => !!warming || !!lost,      // true → skip this frame (no render, no game step)
    lost: () => !!lost,
  };
}
