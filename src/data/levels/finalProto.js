// D210 (user: "приступай к реализации всего необходимого" — STORY_DESIGN_D133.md levels 11–13, BOSS_D167.md): three GREY
// MOCK-UPS of the finale to play its new mechanics before the user's art comes — not the levels themselves (those are
// built from the references / atlases later, on the sizes proven here). Not in the campaign (data/levels/index.js
// DEV_LEVELS): a cheat build opens one with index.html?dev=proto11 / proto12 / proto13.
//   proto11 — the platform's approach: mandatory stealth in the storm (lightning shows him further), the generator cut
//             (the dark, the cameras dead), four charges defused against the clock, the sea's wave over the open deck,
//             the steam jets; Elliot on the loudspeakers.
//   proto12 — the helipad: Varga, the commander of Elliot's men (one phase), the wave across its middle.
//   proto13 — Skerry lighthouse: the upload running, the beam and Elliot's rifle on the gallery, three relay masts,
//             Elliot's three phases (the light — the dark — the lamp room), the final choice.
// Placeholders: stacks of crates are containers and rocks, a server rack is a relay mast / a pillar of the lamp room,
// the men are the cleaners' / the gunner's / the security officer's models. 1 m ≈ 30 units.
const W = (x0, y0, x1, y1, style, gaps = []) => ({ x0, y0, x1, y1, style, gaps });
const PI = Math.PI;
const STORM_LIGHT = { hemi: 0.62, key: 0.7, exposure: 1.05, sky: 0x8fa3c4, ground: 0x15181d, sun: 0xb8c6e0, background: 0x030406 };
/** A block of tall crates n × m (a container / a rock: full-height cover, it throws a shadow in the beam). */
const block = (x, y, n = 3, m = 1) => Array.from({ length: n * m }, (_, i) => ({ type: 'crate_wood_tall', x: x + ((i % n) - (n - 1) / 2) * 30, y: y + (Math.floor(i / n) - (m - 1) / 2) * 30 }));

/** L11 «Платформа: подход и опоры» mock-up: the landing (south) → the open deck → the generator room (north). */
export const FINAL_PROTO11 = {
  id: 'proto11',
  nameKey: 'level.proto11.name',
  dev: true,
  width: 2400,
  height: 1700,
  wallHeight: 78,
  wallThickness: 20,
  outdoor: true,
  playerSpawn: { x: 1200, y: 1640, angle: -PI / 2 },
  menuModes: ['mission'],
  modes: { mission: {} },
  loadout: { weapons: ['pistol_sd', 'rifle'], grenades: { frag: 2 } },
  enemyTypes: ['shadow'],
  indoor: { zones: ['genroom'] },
  ambience: { rain: true },
  sounds: ['rainLoop'],
  lighting: STORM_LIGHT,
  // the storm: a flash every 8–15 s — for half a second the guards see twice as far; the rain halves every noise
  storm: { first: 6, every: [8, 15], flash: 0.5, sight: 2, noise: 0.5 },
  // the generator cut: the picture's dark, the guards see half as far (their torches on), the cameras dead
  dark: { when: 'lightsOut', level: 0.6, sight: 0.55 },
  hazards: {
    waves: [{ rect: [700, 720, 1700, 1100], every: 16, warn: 2.4, sweep: 1.4, damage: 18, push: [0, -1], first: 9 }],
    steam: [
      { x: 430, y: 900, angle: 0, len: 170, width: 44, on: 1.6, off: 3.2, phase: 0, dps: 26 },
      { x: 1970, y: 900, angle: PI, len: 170, width: 44, on: 1.6, off: 3.2, phase: 2.4, dps: 26 },
      { x: 1200, y: 560, angle: PI / 2, len: 130, width: 44, on: 1.4, off: 3.6, phase: 1.2, dps: 26 },
    ],
  },

  zones: [
    { id: 'nw', rect: [0, 0, 900, 500], floor: 'concrete', light: 'dark', wallLights: false },
    { id: 'genroom', rect: [900, 0, 1500, 500], floor: 'concrete', light: 'dim', wallLights: false },
    { id: 'ne', rect: [1500, 0, 2400, 500], floor: 'concrete', light: 'dark', wallLights: false },
    { id: 'deck', rect: [0, 500, 2400, 1300], floor: 'concrete', light: 'dark', wallLights: false },
    { id: 'landing', rect: [0, 1300, 2400, 1700], floor: 'concrete', light: 'dark', wallLights: false },
  ],
  walls: [
    W(900, 500, 1500, 500, 'brick', [[1160, 1240]]), W(900, 0, 900, 500, 'brick'), W(1500, 0, 1500, 500, 'brick'),
  ],
  doors: [],
  openings: [
    { x: 1200, y: 500, zones: ['genroom', 'deck'] }, { x: 450, y: 500, zones: ['nw', 'deck'] }, { x: 1950, y: 500, zones: ['ne', 'deck'] },
    { x: 500, y: 1300, zones: ['deck', 'landing'] }, { x: 1200, y: 1300, zones: ['deck', 'landing'] }, { x: 1900, y: 1300, zones: ['deck', 'landing'] },
  ],
  props: [
    // the landing: tarp-covered gear, toolboxes
    ...block(700, 1480, 3), ...block(1700, 1480, 3), { type: 'jersey_barrier', x: 1000, y: 1420 }, { type: 'jersey_barrier', x: 1400, y: 1420 },
    // the deck: containers (a lee against the wave), pipes and cylinders as low cover
    ...block(560, 1180, 3), ...block(1840, 1180, 3), ...block(900, 1160, 2), ...block(1500, 1160, 2),
    ...block(620, 700, 3), ...block(1780, 700, 3), ...block(1200, 1140, 3),
    { type: 'concrete_cover', x: 1000, y: 900 }, { type: 'concrete_cover', x: 1400, y: 900 }, { type: 'barrel', x: 320, y: 1040 }, { type: 'barrel', x: 2080, y: 1040 },
    { type: 'sandbags', x: 300, y: 760 }, { type: 'sandbags', x: 2100, y: 760 }, { type: 'steel_cover', x: 1200, y: 760 },
    // the generator room
    { type: 'generator', x: 1080, y: 160 }, { type: 'generator', x: 1320, y: 160 }, { type: 'electrical', x: 1200, y: 30 }, ...block(960, 420, 1), ...block(1440, 420, 1),
  ],
  enemies: [
    { type: 'shadow', x: 500, y: 1380, angle: 0, patrol: [[500, 1380, 3, 0], [1100, 1380, 3, PI]] },
    { type: 'shadow', x: 1900, y: 1380, angle: PI, patrol: [[1900, 1380, 3, PI], [1300, 1380, 3, 0]] },
    { type: 'shadow', x: 300, y: 900, angle: PI / 2, patrol: [[300, 620, 3, 0], [300, 1220, 3, 0]] },
    { type: 'shadow', x: 2100, y: 900, angle: -PI / 2, patrol: [[2100, 1220, 3, PI], [2100, 620, 3, PI]] },
    { type: 'shadow', x: 1200, y: 640, angle: PI / 2, patrol: [[900, 640, 4, PI / 2], [1500, 640, 4, PI / 2]] },
    { type: 'shadow', x: 1200, y: 260, angle: PI / 2 },
  ],
  // Elliot's cameras over the deck (dead once the generator is cut)
  searchlights: [
    { kind: 'camera', x: 760, y: 520, h: 80, face: PI / 2, sweep: 0.6, period: 7, range: 300, fov: 55, spot: 1.1, during: ['sneak'] },
    { kind: 'camera', x: 1640, y: 520, h: 80, face: PI / 2, sweep: 0.6, period: 8, range: 300, fov: 55, spot: 1.1, during: ['sneak'] },
  ],
  pickups: [
    { id: 'switch', kind: 'inspect', task: 'genny', x: 1200, y: 62, h: 44, label: 'hud.switchOff', dormant: true },
    ...[[250, 600], [2150, 600], [250, 1210], [2150, 1210]].map(([x, y], i) => ({ id: `leg${i}`, kind: 'plant', task: 'defuse', x, y, h: 40, ch: 0, hold: 3, armed: true, label: 'hud.defuse', dormant: true })),
    { id: 'ammo_gen', kind: 'crate', item: 'ammo', count: 2, x: 1420, y: 300 },
  ],
  alarm: { radio: 3, first: 4, every: [8, 12], group: [1, 2], maxAlive: 3, types: ['shadow'], from: { n: { x: 2300, y: 250 }, s: { x: 100, y: 1600 } }, during: [] },
  objectives: [
    {
      id: 'sneak', type: 'reach', room: 'genroom', noAlarm: true, alarmFail: 'platformSeen', textKey: 'obj.pf.sneak', target: [1200, 500], done: 'inGen',
      say: [[1.5, 'handler', 'radio.pf.storm'], [9, 'elliot', 'radio.pf.e1']],
    },
    { id: 'genny', type: 'inspect', textKey: 'obj.pf.genny', gives: 'lightsOut', done: 'gennyOff', say: [[0.6, 'handler', 'radio.pf.genny']] },
    {
      id: 'defuse', type: 'plant', timer: 180, timerFail: 'platformLost', blast: [[250, 600], [2150, 600], [250, 1210], [2150, 1210]],
      textKey: 'obj.pf.defuse', done: 'defused',
      say: [[0.8, 'handler', 'radio.pf.legs'], [7, 'elliot', 'radio.pf.e2'], [60, 'elliot', 'radio.pf.e3']],
      spawn: [
        { type: 'shadow', x: 2300, y: 250, angle: PI, hunt: true, delay: 5 }, { type: 'shadow', x: 100, y: 1600, angle: 0, hunt: true, delay: 14 },
        { type: 'shadow', x: 2300, y: 250, angle: PI, hunt: true, delay: 40 }, { type: 'shadow', x: 100, y: 250, angle: 0, hunt: true, delay: 75 },
      ],
    },
    { id: 'exit', textKey: 'obj.pf.exit', target: 'exit', say: [[0.6, 'hero', 'radio.pf.k1']] },
  ],
  exit: { rect: [2150, 40, 2400, 300], x: 2280, y: 170 },
};

/** L12's end «Вертолётная площадка» mock-up: Varga on the helipad, the wave across its middle. */
export const FINAL_PROTO12 = {
  id: 'proto12',
  nameKey: 'level.proto12.name',
  dev: true,
  width: 1500,
  height: 1400,
  wallHeight: 78,
  wallThickness: 20,
  outdoor: true,
  playerSpawn: { x: 750, y: 1340, angle: -PI / 2 },
  menuModes: ['mission'],
  modes: { mission: {} },
  loadout: { weapons: ['pistol', 'rifle'], grenades: { frag: 2 } },
  enemyTypes: ['varga', 'shadow'],
  ambience: { rain: true },
  sounds: ['rainLoop'],
  lighting: STORM_LIGHT,
  storm: { first: 5, every: [8, 15], flash: 0.5, sight: 1, noise: 0.5 },
  hazards: { waves: [{ rect: [500, 420, 1000, 900], every: 13, warn: 2.2, sweep: 1.2, damage: 16, push: [1, 0], first: 10 }] },

  zones: [
    { id: 'pad', rect: [150, 150, 1350, 1150], floor: 'concrete', light: 'dark', wallLights: false },
    { id: 'stairs', rect: [450, 1150, 1050, 1400], floor: 'concrete', light: 'dark', wallLights: false },
  ],
  walls: [],
  doors: [],
  openings: [{ x: 750, y: 1150, zones: ['pad', 'stairs'] }],
  props: [
    // the pad's rim: containers at its corners (a lee against the wave, a way round him), low barriers between them
    ...block(330, 330, 3, 2), ...block(1170, 330, 3, 2), ...block(330, 970, 3, 2), ...block(1170, 970, 3, 2),
    ...block(420, 650, 1, 3), ...block(1080, 650, 1, 3),
    { type: 'jersey_barrier', x: 750, y: 290 }, { type: 'jersey_barrier', x: 620, y: 1010 }, { type: 'jersey_barrier', x: 880, y: 1010 },
    { type: 'barrel', x: 240, y: 640 }, { type: 'barrel', x: 1260, y: 640 }, { type: 'sandbags', x: 750, y: 940 },
  ],
  enemies: [],
  pickups: [{ id: 'ammo_pad', kind: 'crate', item: 'ammo', count: 2, x: 600, y: 1260 }],
  objectives: [
    { id: 'pad', type: 'reach', room: 'pad', textKey: 'obj.pf.pad', target: [750, 1150], done: 'onPad' },
    {
      id: 'varga', type: 'boss', boss: 'varga', tag: 'varga', mode: 'duel', textKey: 'obj.pf.varga', done: 'vargaDown',
      spawn: [{ type: 'varga', x: 750, y: 360, angle: PI / 2, tag: 'varga' }],
      say: [[0.8, 'handler', 'radio.pf.varga1'], [9, 'handler', 'radio.pf.varga2']],
    },
    { id: 'exit', textKey: 'obj.pf.padExit', target: 'exit', say: [[1, 'handler', 'radio.pf.beacon']] },
  ],
  exit: { rect: [650, 170, 850, 300], x: 750, y: 235 },
};

// --- Skerry: the tower's gallery pad (Elliot's first phase, up high), the lamp room north of it (his last)
const TOWER = { x: 1300, y: 570 };
const SK_SPOTS = [[900, 900], [1700, 900], [1300, 1150], [600, 1250], [2000, 1250], [1050, 780], [1550, 780], [400, 820], [2200, 820]];
const LENS = { x: 1300, y: 230 };
const BEAM_ON = ['masts', 'tower', 'elliot1']; // (the beam: until the generator is cut — never again after it)

/** L13 «Маяк Скерри» mock-up: the shore (south) → the rocks and the masts → the tower → the lamp room (north). */
export const FINAL_PROTO13 = {
  id: 'proto13',
  nameKey: 'level.proto13.name',
  dev: true,
  width: 2600,
  height: 2200,
  wallHeight: 78,
  wallThickness: 20,
  outdoor: true,
  playerSpawn: { x: 1300, y: 2120, angle: -PI / 2 },
  menuModes: ['mission'],
  modes: { mission: {} },
  loadout: { weapons: ['pistol', 'rifle'], grenades: { frag: 3 } },
  enemyTypes: ['shadow', 'elliotSniper'],
  indoor: { zones: ['lens'] },
  ambience: { rain: true },
  sounds: ['rainLoop'],
  lighting: STORM_LIGHT,
  storm: { first: 7, every: [6, 10], flash: 0.55, sight: 1.6, noise: 0.5 },
  // the generator cut — the dark until the lamp room (its own light); the beam and Elliot's first phase end with it
  dark: { when: 'lightsOut', until: 'inLens', level: 0.72, sight: 0.6 },
  // the upload: 9 minutes to the end; a relay mast blown takes 80 s off it; Elliot at the console — five times as fast
  upload: { duration: 540, fail: 'published', until: 'orpheusDone' },

  zones: [
    { id: 'nw', rect: [0, 0, 1060, 440], floor: 'concrete', light: 'dark', wallLights: false },
    { id: 'lens', rect: [1060, 0, 1540, 440], floor: 'marble', light: 'warm', wallLights: false },
    { id: 'ne', rect: [1540, 0, 2600, 440], floor: 'concrete', light: 'dark', wallLights: false },
    { id: 'yardW', rect: [0, 440, 1180, 700], floor: 'concrete', light: 'dark', wallLights: false },
    { id: 'tower', rect: [1180, 440, 1420, 700], floor: 'marble', light: 'dark', wallLights: false },
    { id: 'yardE', rect: [1420, 440, 2600, 700], floor: 'concrete', light: 'dark', wallLights: false },
    { id: 'rocks', rect: [0, 700, 2600, 1500], floor: 'concrete', light: 'dark', wallLights: false },
    { id: 'shore', rect: [0, 1500, 2600, 2200], floor: 'concrete', light: 'dark', wallLights: false },
  ],
  walls: [
    // the lamp room (its door in the west wall, locked until his second phase is over)
    W(1060, 440, 1540, 440, 'brick'), W(1060, 0, 1060, 440, 'brick', [[188, 252]]), W(1540, 0, 1540, 440, 'brick'),
    // the gallery's pad: a parapet round it (seen and shot over, not walked through)
    W(1180, 700, 1420, 700, 'parapet'), W(1180, 440, 1180, 700, 'parapet'), W(1420, 440, 1420, 700, 'parapet'),
  ],
  doors: [{ id: 'lens_door', x: 1060, y: 220, axis: 'y', width: 64, kind: 'secure', lock: 'towerOpen', zones: ['nw', 'lens'] }],
  openings: [
    { x: 500, y: 440, zones: ['nw', 'yardW'] }, { x: 2100, y: 440, zones: ['ne', 'yardE'] },
    { x: 600, y: 700, zones: ['yardW', 'rocks'] }, { x: 2000, y: 700, zones: ['yardE', 'rocks'] },
    { x: 600, y: 1500, zones: ['rocks', 'shore'] }, { x: 1300, y: 1500, zones: ['rocks', 'shore'] }, { x: 2000, y: 1500, zones: ['rocks', 'shore'] },
  ],
  props: [
    // the shore and the rocks: full-height blocks — the beam's shadows, a way up from one to the next
    ...block(1300, 1900, 3), ...block(800, 1820, 2), ...block(1800, 1820, 2), ...block(450, 1650, 3), ...block(2150, 1650, 3),
    ...block(1050, 1560, 3), ...block(1550, 1560, 3), ...block(700, 1350, 3), ...block(1900, 1350, 3), ...block(1300, 1420, 2),
    ...block(950, 1150, 3), ...block(1650, 1150, 3), ...block(480, 1080, 3), ...block(2120, 1080, 3), ...block(1300, 1010, 3),
    ...block(800, 880, 2), ...block(1800, 880, 2), ...block(1050, 780, 2), ...block(1550, 780, 2), ...block(250, 860, 2), ...block(2350, 860, 2),
    { type: 'boulder', x: 600, y: 1560 }, { type: 'boulder', x: 2000, y: 1560 }, { type: 'concrete_cover', x: 1150, y: 1260 }, { type: 'concrete_cover', x: 1450, y: 1260 },
    { type: 'sandbags', x: 900, y: 1000 }, { type: 'sandbags', x: 1700, y: 1000 }, { type: 'jersey_barrier', x: 1300, y: 860 },
    // the three relay masts; the generator by the tower's foot
    { type: 'server_rack', x: 380, y: 940 }, { type: 'server_rack', x: 2220, y: 940 }, { type: 'server_rack', x: 1300, y: 1300 },
    { type: 'generator', x: 700, y: 560 }, ...block(520, 620, 2), ...block(900, 520, 2),
    // the lamp room: the lens's pillars round its middle, the console at the north wall
    ...[0, 1, 2, 3, 4, 5].map((k) => ({ type: 'server_rack', x: LENS.x + Math.cos((k * PI) / 3 + PI / 6) * 125, y: LENS.y + Math.sin((k * PI) / 3 + PI / 6) * 125 })),
    { type: 'console', x: 1300, y: 36 }, { type: 'boxes', x: 1110, y: 400 }, { type: 'boxes', x: 1490, y: 400 },
  ],
  enemies: [
    // Elliot on the gallery from the first second: what his beam shows, his rifle finds
    { type: 'elliotSniper', x: TOWER.x, y: TOWER.y, angle: PI / 2, tag: 'elliot', elev: 240 },
    { type: 'shadow', x: 700, y: 1700, angle: 0, patrol: [[700, 1700, 3, -PI / 2], [1200, 1700, 3, -PI / 2]] },
    { type: 'shadow', x: 1900, y: 1700, angle: PI, patrol: [[1900, 1700, 3, -PI / 2], [1400, 1700, 3, -PI / 2]] },
    { type: 'shadow', x: 420, y: 1000, angle: 0 }, { type: 'shadow', x: 2180, y: 1000, angle: PI },
    { type: 'shadow', x: 1200, y: 1240, angle: PI / 2, patrol: [[1000, 1240, 3, PI / 2], [1600, 1240, 3, PI / 2]] },
    { type: 'shadow', x: 900, y: 760, angle: PI / 2 }, { type: 'shadow', x: 1700, y: 760, angle: PI / 2 },
  ],
  // the lighthouse's beam: four circles in a row, a turn in 20 s — each lights a spot it crosses for ~2 s, longer than
  // Elliot's aim (1.2 s): standing in it draws his shot (dead once the generator is cut)
  searchlights: [
    { kind: 'beam', x: TOWER.x, y: TOWER.y, top: 300, reach: 330, radius: 100, period: 20, hold: 0.9, from: 0, during: BEAM_ON },
    { kind: 'beam', x: TOWER.x, y: TOWER.y, top: 300, reach: 570, radius: 128, period: 20, hold: 0.9, from: 0, during: BEAM_ON },
    { kind: 'beam', x: TOWER.x, y: TOWER.y, top: 300, reach: 840, radius: 156, period: 20, hold: 0.9, from: 0, during: BEAM_ON },
    { kind: 'beam', x: TOWER.x, y: TOWER.y, top: 300, reach: 1140, radius: 180, period: 20, hold: 0.9, from: 0, during: BEAM_ON },
  ],
  pickups: [
    ...[[380, 905], [2220, 905], [1300, 1265]].map(([x, y], i) => ({ id: `mast${i}`, kind: 'plant', task: 'masts', x, y, h: 60, ch: 30, rollback: 80, blast: true, say: ['mirek', `radio.sk.mast${i + 1}`], dormant: true })),
    { id: 'switch', kind: 'inspect', task: 'genny', x: 700, y: 600, h: 44, label: 'hud.switchOff', dormant: true },
    { id: 'destroy', kind: 'activate', task: 'choice', x: 1262, y: 70, h: 40, label: 'hud.destroy', ending: 'destroy', dormant: true },
    { id: 'take', kind: 'activate', task: 'choice', x: 1338, y: 70, h: 40, label: 'hud.take', ending: 'take', dormant: true },
    { id: 'ammo_shore', kind: 'crate', item: 'ammo', count: 2, x: 1420, y: 1960 },
    { id: 'ammo_yard', kind: 'crate', item: 'ammo', count: 2, x: 560, y: 520 },
    { id: 'ammo_lens', kind: 'crate', item: 'ammo', count: 2, x: 1110, y: 370 },
  ],
  objectives: [
    {
      id: 'masts', type: 'plant', textKey: 'obj.sk.masts', done: 'mastsDown',
      say: [[1.5, 'elliot', 'radio.sk.e0'], [7, 'handler', 'radio.sk.beam'], [13, 'mirek', 'radio.sk.masts']],
    },
    { id: 'tower', type: 'reach', zone: [950, 700, 1650, 880], textKey: 'obj.sk.tower', target: [1300, 800], done: 'atTower' },
    {
      id: 'elliot1', type: 'boss', boss: 'elliot', tag: 'elliot', mode: 'sniper', from: 1, until: 0.65, at: [TOWER.x, TOWER.y, PI / 2], elev: 240,
      textKey: 'obj.sk.light', done: 'phase1', hintSay: ['handler', 'radio.sk.hint'],
      say: [[0.8, 'handler', 'radio.sk.hint'], [8, 'elliot', 'radio.sk.e1']],
    },
    { id: 'genny', type: 'inspect', textKey: 'obj.sk.genny', gives: 'lightsOut', done: 'gennyOff', say: [[0.6, 'handler', 'radio.sk.genny']] },
    {
      id: 'elliot2', type: 'boss', boss: 'elliot', tag: 'elliot', mode: 'hunter', from: 0.65, until: 0.3, as: 'elliotHunter', at: [1300, 800, PI / 2],
      spots: SK_SPOTS, gives: 'towerOpen', textKey: 'obj.sk.dark', done: 'phase2',
      pings: [['handler', 'radio.sk.p1'], ['elliot', 'radio.sk.p2'], ['handler', 'radio.sk.p3'], ['elliot', 'radio.sk.p4']],
      say: [[0.8, 'handler', 'radio.sk.dark']],
    },
    { id: 'climb', type: 'reach', room: 'lens', textKey: 'obj.sk.climb', target: [1060, 220], done: 'inLens', say: [[0.6, 'handler', 'radio.sk.climb']] },
    {
      id: 'elliot3', type: 'boss', boss: 'elliot', tag: 'elliot', mode: 'duel', from: 0.3, until: 0, as: 'elliotLens', at: [1300, 110, PI / 2],
      grenades: true, dash: { to: [1300, 84, -PI / 2], say: ['elliot', 'radio.sk.dash'] }, textKey: 'obj.sk.lens', done: 'elliotDown',
      say: [[0.8, 'hero', 'radio.sk.k1'], [5, 'elliot', 'radio.sk.e3']],
    },
    { id: 'choice', type: 'choice', victory: true, textKey: 'obj.sk.choice', done: 'orpheusDone', say: [[0.8, 'mirek', 'radio.sk.code']] },
  ],
  exit: { rect: [1250, 20, 1350, 60], x: 1300, y: 40 },
};
