// "Rotate your phone" blocker for a landscape game (H5 §13, 03-LAYOUT-LANDSCAPE, vanilla.md §8).
// D212 (GitLab #4: no rotate screen on a phone): the phone used to be told from a PC here by
// `(hover: none) and (pointer: coarse)` alone — Samsung Internet reports hover: hover on a touch screen, so the blocker
// never showed there; and it was set up only once the whole game had loaded. Both now live in the inline script of
// index.html's <head> (window.HANDHELD — a phone / tablet, by several signs; window.ROTATE — the blocker, on screen
// from the first frame). This module only hooks what the game does while it is up: a real pause, silence.
// One condition, one place (PITFALLS 48): the same flag shows the picture and calls the hook.
import { duck, unduck } from './AudioLifecycle.js';
import { Sfx } from './Sfx.js';

/** @param {{onBlock?: () => void}} hooks onBlock — the game must pause while blocked. */
export function initOrientationGuard({ onBlock } = {}) {
  const R = globalThis.ROTATE; // (absent: the page has no inline device script — nothing to guard)
  if (!R) return { get blocked() { return false; } };

  // Music: volume only (never suspend for orientation, vanilla.md §6 rule 3). SFX: muted by flag.
  // Turned back: the sound returns, the pause stays (H5 §5: no overlay "takes off" a pause).
  R.hook = (blocked) => {
    if (blocked) { duck('orientation'); Sfx.setMuted('orientation', true); if (onBlock) onBlock(); }
    else { unduck('orientation'); Sfx.setMuted('orientation', false); }
  };
  if (R.blocked) R.hook(true); // the blocker was already up while the scripts were loading
  return { get blocked() { return !!R.blocked; } };
}
