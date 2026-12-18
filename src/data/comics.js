// D220 (user): the story between the levels as comic pages (the user's art, NEW/comics → tools/build-comics.py →
// assets/comics/*.webp). A page is shown panel by panel: the camera moves onto each panel, its caption (Kane's own words)
// is typed in the panel's corner faster than a dialogue; at the end the whole page, then a fade. Every comic plays once
// (the profile's seen list, as the dialogues: read or skipped) — the level card's STORY button shows it again.
import { COMIC_PANELS } from './comicPanels.js';

/** Letters per second of a caption (the dialogues type at 55 — the comic's text faster, the user's request). */
export const COMIC_CPS = 95;

/** Real seconds of the comic's transitions (ui/ComicView.js; `prefers-reduced-motion` → no camera moves). */
export const COMIC_TIMES = { fade: 0.45, fadeEnding: 1.1, pageIn: 0.45, pageOut: 0.4, move: 0.7, overview: 0.8, hold: 1.4 };

/**
 * id → its page (assets/comics/<page>.webp, panels in tools/build-comics.py) and each panel's caption: the locale key,
 * the corner it sits in (tl / tr / bl / br — chosen by the art: never over a face) and, where a face stands near that
 * corner, the box's limits as shares of the panel — `w` its widest, `h` its tallest (a smaller font first, down to 11 px;
 * past them only when even 11 px does not fit — a long language on a small phone). Defaults: w 0.92, h 0.5.
 */
export const COMICS = {
  p1: { page: 'p1-intro', caps: [['comic.p1.1', 'tl'], ['comic.p1.2', 'tl'], ['comic.p1.3', 'tl'], ['comic.p1.4', 'tr']] },
  p2: { page: 'p2-office', caps: [['comic.p2.1', 'tl'], ['comic.p2.2', 'br'], ['comic.p2.3', 'tl']] },
  p3: { page: 'p3-traitor', caps: [['comic.p3.1', 'tr', { w: 0.46, h: 0.62 }], ['comic.p3.2', 'bl'], ['comic.p3.3', 'tl']] },
  p4: { page: 'p4-courier', caps: [['comic.p4.1', 'tl'], ['comic.p4.2', 'tl'], ['comic.p4.3', 'tl']] },
  p5: { page: 'p5-residence', caps: [['comic.p5.1', 'tl', { h: 0.32 }], ['comic.p5.2', 'br'], ['comic.p5.3', 'tl']] },
  p6: { page: 'p6-vance', caps: [['comic.p6.1', 'tl', { w: 0.5 }], ['comic.p6.2', 'tl'], ['comic.p6.3', 'bl']] },
  p7d: { page: 'p7-destroy', caps: [['comic.p7.1', 'tl'], ['comic.p7d.2', 'tl'], ['comic.p7d.3', 'tl']] },
  p7t: { page: 'p7-take', caps: [['comic.p7.1', 'tl'], ['comic.p7t.2', 'tl'], ['comic.p7t.3', 'tr']] },
};

/** Before which level a comic plays (the story mission only; the ones seen are left out — office: the intro if missed). */
export const COMIC_BEFORE = {
  training: ['p1'], office: ['p1', 'p2'], terminal: ['p3'], bazaar: ['p4'], chase: ['p5'], platform: ['p6'],
};

/** The finale (the lighthouse): its comic by the choice made (run.stats.ending), before the results. */
export const COMIC_ENDING = { lighthouse: { destroy: 'p7d', take: 'p7t' } };

/** The modes that tell the story (survival / stealth runs of a level show no comic). */
export const COMIC_MODES = ['mission', 'tutorial'];

/** The profile's seen-list id of a comic (SaveManager keeps ids of [a-z0-9_.] only). */
export const comicSeenId = (id) => `comic.${id}`;

export const comicImage = (id) => `assets/comics/${COMICS[id].page}.webp`;

/** A comic's panels: [x0, y0, x1, y1] as parts of the page (0…1). */
export const comicPanels = (id) => COMIC_PANELS[COMICS[id].page] || [];

/** The comics a level's card can show again (seen ones): before it, and the finale's endings on the lighthouse. */
export function comicsOfLevel(levelId) {
  const own = (COMIC_BEFORE[levelId] || []).filter((id) => !(levelId === 'office' && id === 'p1'));
  const end = COMIC_ENDING[levelId] ? Object.values(COMIC_ENDING[levelId]) : [];
  return [...own, ...end];
}
