// D221: which music scene the game is in (data/sounds.js MUSIC_*; played by platform/Music.js). Read every frame —
// it only looks at the state; the stealth track's roll is the music's own (not the game's seeded randomness).
import { STATES } from './GameStateMachine.js';
import { MUSIC_BOSS_LEVELS, MUSIC_STEALTH, MUSIC_SILENT_LEVELS } from '../data/sounds.js';

/** @param {() => number} [rand] */
export function createMusicScenes(rand = () => Math.random()) {
  let visit = null; // { mapId, stealth } — the roll of this visit to a level (back on the map select: a new visit)
  return function sceneOf(game) {
    if (game.comicOpen) return 'comics';
    const r = game.run;
    if (!r || !game.sm.inMap) { visit = null; return 'main'; }
    if (!visit || visit.mapId !== r.mapId) {
      visit = { mapId: r.mapId, stealth: MUSIC_STEALTH.levels.includes(r.mapId) && rand() < MUSIC_STEALTH.chance };
    }
    if (game.sm.is(STATES.MAP_VICTORY)) return 'main'; // the level is won: its tension is over
    if (MUSIC_SILENT_LEVELS.includes(r.mapId)) return 'none'; // D222: its own sounds only
    if (MUSIC_BOSS_LEVELS.includes(r.mapId)) return 'boss';
    return visit.stealth ? 'stealth' : 'main';
  };
}
