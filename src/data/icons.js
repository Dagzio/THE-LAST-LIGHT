// UI icons from the user's art (D52, assets/ui/guns — 128 px WebP made from the 512 px PNG sources).
const DIR = 'assets/ui/guns/';
import { WEAPONS } from './weapons.js';

const GUN_FILES = { pistol: 'pistol', pistol_sd: 'pistol', smg: 'smg', rifle: 'rifle', sniper: 'rifle' }; // D88: rifle — the M4A1 (D148: the sniper rifle shows it too)
/**
 * D167 (user: about 20 guns, each its own icon): the guns whose own icon is in (assets/ui/guns/<id>.webp — the user's
 * sheet cut by tools/split-gun-icons.py); the rest show their class's (a pistol / an SMG / a rifle) until then.
 */
const OWN_ICONS = new Set(['pistol_sd', 'pistol_heavy', 'pistol_auto', 'pistol_compact', 'smg_fast', 'smg_heavy', 'smg_pdw', 'rifle_ak', 'rifle_battle', 'rifle_carbine', 'lmg', 'shotgun', 'shotgun_auto', 'shotgun_double', 'sniper', 'sniper_dmr', 'sniper_heavy', 'pistol', 'smg', 'rifle']);
const CLASS_FILES = { pistol: 'pistol', smg: 'smg', rifle: 'rifle', shotgun: 'rifle', sniper: 'rifle' };
const GRENADE_FILES = { frag: 'frag_grenade' };

/** Weapon icon (HUD weapon block, shop weapon cards). */
export const gunIcon = (weaponId) => {
  if (OWN_ICONS.has(weaponId)) return `${DIR}${weaponId}.webp`;
  const W = WEAPONS[weaponId];
  return `${DIR}${GUN_FILES[weaponId] || (W && CLASS_FILES[W.cls]) || 'pistol'}.webp`;
};
/** Grenade icon (shop grenade cards; the HUD slots use the same files from CSS). */
export const grenadeIcon = (type) => `${DIR}${GRENADE_FILES[type] || 'frag_grenade'}.webp`;

/** Warms the image cache at start, so the first weapon swap shows the art at once. */
export function preloadIcons() {
  for (const id of Object.keys(WEAPONS)) if (!WEAPONS[id].hostile) new Image().src = gunIcon(id); // D168: all 20 (the gun prompt shows them)
  for (const t of Object.keys(GRENADE_FILES)) new Image().src = grenadeIcon(t);
}
