// KILL LIST (D78): the campaign's levels in order. The design plans 20 levels in 5 locations (NEW/NEW GAME.docx);
// step 1 (user decision 2026-11-16) has one location — the office — with one level. A new level = a new data file
// added here (`next` id optional; otherwise the next one in the list).
import { OFFICE } from './office.js';
import { TRAINING } from './training.js';
import { FLAT } from './flat.js';
import { TERMINAL } from './terminal.js';
import { FACTORY } from './factory.js';
import { MANSION } from './mansion.js';
import { BAZAAR } from './bazaar.js';
import { STATION } from './station.js';
import { CHASE } from './chase.js';
import { VILLA } from './villa.js';
import { LAB } from './lab.js';
import { PLATFORM } from './platform.js';
import { QUARTERS } from './quarters.js';
import { LIGHTHOUSE } from './lighthouse.js';
import { EE_PROTO4, EE_PROTO5 } from './eeProto.js';
import { FINAL_PROTO11, FINAL_PROTO12, FINAL_PROTO13 } from './finalProto.js'; // D210: the finale's mock-ups

// D88: the training ground first (always open), then the office
export const LEVELS = [TRAINING, OFFICE, FLAT, TERMINAL, FACTORY, MANSION, BAZAAR, STATION, CHASE, VILLA, LAB, PLATFORM, QUARTERS, LIGHTHOUSE]; // D212: + the oil platform, levels 11–12; D213: + Skerry lighthouse, level 13 // D148: + Marseille levels 2–3; D169 / D170: + Eastern Europe levels 4–5; D176: + Istanbul level 6; D177: + level 8; D185: + level 7 (the station); D197 / D198: + the Alps' levels 9–10 (the villa, the lab)

/** D165: grey mock-ups to play new mechanics on (never in the campaign: a cheat build opens them by ?dev=<id>). */
export const DEV_LEVELS = [EE_PROTO4, EE_PROTO5, FINAL_PROTO11, FINAL_PROTO12, FINAL_PROTO13];

export const getLevel = (id) => LEVELS.find((l) => l.id === id) || DEV_LEVELS.find((l) => l.id === id) || null;
