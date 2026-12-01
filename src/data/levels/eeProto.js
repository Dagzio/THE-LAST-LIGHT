// D165 (user: "начинай механики уровней 4–5" — LEVELS_EE_D163.md): two GREY MOCK-UPS of Eastern Europe's levels 4–5 to
// play the new mechanics before the user's assets come — not the levels themselves (those are built from the
// references / atlases later). Not in the campaign (data/levels/index.js DEV_LEVELS): a cheat build opens one with
// index.html?dev=eeProto4 / ?dev=eeProto5. Placeholders: the deep snow is the marble floor, the wagons are stacks of
// crates, Mirek is the ship's crew model, Corvin and the bodyguards the cleaners' (TODO: the user's assets).
const W = (x0, y0, x1, y1, style, gaps = []) => ({ x0, y0, x1, y1, style, gaps });
const PI = Math.PI;
const FACE_S = 0, FACE_N = 2;

/** L04 «Завод Корвина» mock-up: the snowy yard (south) → the shipping hall (north) → the gate (south-east). */
export const EE_PROTO4 = {
  id: 'eeProto4',
  nameKey: 'level.eeProto4.name',
  dev: true,
  width: 2400,
  height: 1700,
  wallHeight: 78,
  wallThickness: 20,
  outdoor: true,
  playerSpawn: { x: 140, y: 1620, angle: -PI / 2 },
  menuModes: ['mission'],
  modes: { mission: {} },
  loadout: { weapons: ['pistol_sd', 'smg'], grenades: { frag: 2 } },
  enemyTypes: ['cleaner', 'assaulter'],
  indoor: { zones: ['hall'] },
  ambience: { snow: true },
  lighting: { hemi: 0.85, key: 1.0, exposure: 1.15, sky: 0xc4d2e8, ground: 0x23262c, sun: 0xdce6f5, background: 0x05070b },
  // the deep snow: the whole yard but the trodden road across it and the track to the hall's gate
  snow: { deep: [[0, 880, 2400, 1700]], paths: [[0, 1150, 2400, 1230], [1150, 880, 1260, 1700]] },

  zones: [
    { id: 'hall', rect: [0, 0, 2400, 880], floor: 'concrete', light: 'dim', wallLights: false },
    { id: 'yard', rect: [0, 880, 2400, 1500], floor: 'marble', light: 'dark', wallLights: false },
    { id: 'yard_s', rect: [0, 1500, 2000, 1700], floor: 'marble', light: 'dark', wallLights: false },
    { id: 'gate', rect: [2000, 1500, 2400, 1700], floor: 'concrete', light: 'dark', wallLights: false },
  ],
  walls: [W(0, 880, 2400, 880, 'brick', [[1150, 1260]])],
  doors: [],
  openings: [
    { x: 1205, y: 880, zones: ['hall', 'yard'] }, { x: 1000, y: 1500, zones: ['yard', 'yard_s'] },
    { x: 2200, y: 1500, zones: ['yard', 'gate'] }, { x: 2000, y: 1600, zones: ['yard_s', 'gate'] },
  ],
  props: [
    // the yard: cover between the patrols (crates, sandbags, barrels, blocks)
    { type: 'crate_wood_tall', x: 420, y: 1380 }, { type: 'crate_wood', x: 452, y: 1380 }, { type: 'sandbags', x: 760, y: 975 },
    { type: 'barrel', x: 980, y: 1400 }, { type: 'barrel', x: 1002, y: 1414 }, { type: 'concrete_cover', x: 1450, y: 1080 },
    { type: 'crate_wood_tall', x: 1650, y: 1420 }, { type: 'jersey_barrier', x: 1950, y: 1050 }, { type: 'sandbags', x: 2150, y: 1320 },
    // the hall: the deal's corner (Mirek, the open crate), the wagons (stacks of crates), cover
    { type: 'crate_wood', x: 880, y: 230 }, { type: 'boxes_tall', x: 640, y: 560 }, { type: 'boxes', x: 1000, y: 620 },
    ...[1500, 1800, 2100].flatMap((x) => [-60, -30, 0, 30, 60].map((dx) => ({ type: 'crate_wood_tall', x: x + dx, y: 200 }))),
    { type: 'steel_cover', x: 1650, y: 560 }, { type: 'boxes_tall', x: 1950, y: 690 },
  ],
  actors: [{ id: 'mirek', model: 'crew', x: 820, y: 236, angle: 0, busy: true }],
  enemies: [
    // the yard's watch
    { type: 'cleaner', x: 300, y: 1050, angle: 0, patrol: [[300, 1050, 2, 0], [1000, 1050, 2, PI]] },
    { type: 'cleaner', x: 1600, y: 1300, angle: PI },
    { type: 'assaulter', x: 1800, y: 950, angle: PI / 2, patrol: [[1800, 950, 2, PI / 2], [1800, 1450, 2, -PI / 2]] },
    // the hall
    { type: 'cleaner', x: 700, y: 480, angle: PI / 2 },
    { type: 'assaulter', x: 1300, y: 600, angle: 0, patrol: [[1300, 600, 2, 0], [2200, 600, 2, PI]] },
  ],
  pickups: [
    ...[1500, 1800, 2100].map((x, i) => ({ id: `charge${i}`, kind: 'plant', task: 'charges', x, y: 260, h: 70, ch: 0, dormant: true })),
    { id: 'ammo_hall', kind: 'crate', item: 'ammo', count: 2, x: 400, y: 700 },
  ],
  // the alarm: only the escape's siren (the stealth before it is mandatory — the alarm then fails it)
  alarm: {
    radio: 3, first: 4, every: [8, 12], group: [1, 2], maxAlive: 4, types: ['cleaner', 'assaulter'],
    from: { gate: { x: 2300, y: 1650 }, hall: { x: 2300, y: 450 } }, during: ['escape'],
  },
  objectives: [
    { id: 'sneak', type: 'reach', room: 'hall', noAlarm: true, textKey: 'obj.ee.sneak', target: [1205, 880], done: 'inHall' },
    { id: 'photo', type: 'photo', zone: [440, 120, 660, 340], targets: [{ actor: 'mirek' }, [880, 230]], textKey: 'obj.ee.photo', target: [550, 230], done: 'photo' },
    { id: 'charges', type: 'plant', textKey: 'obj.ee.plant', done: 'planted' },
    { id: 'escape', type: 'reach', room: 'gate', timer: 45, alarm: true, blast: [[1500, 200], [1800, 200], [2100, 200]], textKey: 'obj.ee.escape', target: [2200, 1600], done: 'out' },
    { id: 'exit', textKey: 'obj.ee.exit', target: 'exit' },
  ],
  exit: { rect: [2250, 1550, 2400, 1700], x: 2320, y: 1620 },
};

/** L05 «Особняк Корвина» mock-up: the garden in the blizzard → the house → the strong room → the garage. */
export const EE_PROTO5 = {
  id: 'eeProto5',
  nameKey: 'level.eeProto5.name',
  dev: true,
  width: 2200,
  height: 1600,
  wallHeight: 78,
  wallThickness: 20,
  outdoor: true,
  playerSpawn: { x: 1100, y: 1540, angle: -PI / 2 },
  menuModes: ['mission'],
  modes: { mission: {} },
  loadout: { weapons: ['pistol_sd', 'smg'], grenades: { frag: 2 } },
  enemyTypes: ['cleaner', 'assaulter', 'shotgunner'],
  indoor: { zones: ['hall', 'vault', 'garage'] },
  ambience: { snow: 'blizzard' },
  blizzard: { sight: 0.8, noise: 0.5 },
  lighting: { hemi: 0.85, key: 1.0, exposure: 1.15, sky: 0xc4d2e8, ground: 0x23262c, sun: 0xdce6f5, background: 0x05070b },

  zones: [
    { id: 'garage', rect: [0, 0, 2200, 300], floor: 'concrete', light: 'dim', wallLights: false },
    { id: 'hall', rect: [0, 300, 1400, 1000], floor: 'oak', light: 'warm', wallLights: false },
    { id: 'vault', rect: [1400, 300, 2200, 1000], floor: 'carpet', light: 'dim', wallLights: false },
    { id: 'garden', rect: [0, 1000, 2200, 1600], floor: 'marble', light: 'dark', wallLights: false },
  ],
  walls: [
    W(0, 1000, 2200, 1000, 'limestone', [[600, 680]]), // the house's front, its door
    W(1400, 300, 1400, 1000, 'int', [[618, 682]]),     // the strong room's wall, its armoured door
    W(0, 300, 2200, 300, 'int', [[300, 380]]),         // the garage's wall, its doorway
  ],
  doors: [{ id: 'vault_door', x: 1400, y: 650, axis: 'y', width: 64, kind: 'secure', lock: 'vault', zones: ['hall', 'vault'] }],
  openings: [{ x: 640, y: 1000, zones: ['garden', 'hall'] }, { x: 340, y: 300, zones: ['hall', 'garage'] }],
  props: [
    // the garden: hedges and statues stand-ins
    { type: 'bush', x: 300, y: 1200 }, { type: 'bush', x: 360, y: 1210 }, { type: 'boulder', x: 900, y: 1300 }, { type: 'bush', x: 1500, y: 1200 },
    { type: 'concrete_cover', x: 1800, y: 1350 }, { type: 'bush', x: 1180, y: 1190 },
    // the hall: the sofas, the bookcase
    { type: 'sofa', x: 500, y: 600, rot: FACE_S }, { type: 'armchair', x: 800, y: 560, rot: FACE_S }, { type: 'bookcase', x: 1000, y: 318, rot: FACE_S },
    { type: 'coffee_table', x: 500, y: 680 }, { type: 'plant', x: 1300, y: 960 },
    // the strong room / study: the desk, the cabinets (the search's spots)
    { type: 'exec_desk', x: 1800, y: 450, rot: FACE_S }, { type: 'filing_cabinet', x: 1500, y: 338, rot: FACE_S }, { type: 'filing_cabinet', x: 2120, y: 338, rot: FACE_S },
    { type: 'low_cabinet', x: 1500, y: 980, rot: FACE_N }, { type: 'bookcase', x: 2000, y: 980, rot: FACE_N },
    // the garage: the workbench (the shotgun), cover
    { type: 'crate_wood_tall', x: 700, y: 150 }, { type: 'crate_wood', x: 1200, y: 120 }, { type: 'barrel', x: 1600, y: 200 }, { type: 'steel_cover', x: 1000, y: 220 },
  ],
  enemies: [
    // the garden
    { type: 'cleaner', x: 400, y: 1100, angle: 0, patrol: [[400, 1100, 2, 0], [1700, 1100, 2, PI]] },
    { type: 'cleaner', x: 1900, y: 1450, angle: PI },
    // the house
    { type: 'assaulter', x: 300, y: 800, angle: 0, patrol: [[300, 800, 2, 0], [1200, 800, 2, PI]] },
    { type: 'cleaner', x: 1100, y: 450, angle: PI / 2 },
    // the strong room: the bodyguards, Corvin at his desk (a dummy in the mock-up: he stands where he is)
    { type: 'assaulter', x: 1520, y: 600, angle: PI, tag: 'guard' }, { type: 'assaulter', x: 1560, y: 720, angle: PI, tag: 'guard' },
    { type: 'cleaner', x: 1700, y: 850, angle: PI, tag: 'guard' },
    { type: 'cleaner', x: 1880, y: 560, angle: -PI / 2, tag: 'corvin', protect: true, capture: true, harmless: true, dummy: true },
  ],
  pickups: [
    { id: 'vault_charge', kind: 'plant', task: 'vault', x: 1375, y: 650, h: 52, ch: 34, dormant: true },
    ...[[1760, 515], [1500, 375], [2120, 375], [1500, 950], [2000, 950]].map(([x, y], i) => ({ id: `study${i}`, kind: 'search', task: 'ledger', x, y })),
    { id: 'shotgun_case', kind: 'crate', item: 'shotgun', x: 420, y: 160 },
    { id: 'ammo_house', kind: 'crate', item: 'ammo', count: 2, x: 200, y: 900 },
  ],
  objectives: [
    { id: 'house', type: 'reach', room: 'hall', textKey: 'obj.ee.house', target: [640, 1000], done: 'inHouse' },
    { id: 'vault', type: 'breach', door: 'vault_door', gives: 'vault', textKey: 'obj.ee.breach', done: 'breached' },
    { id: 'capture', type: 'capture', tag: 'corvin', textKey: 'obj.ee.capture', done: 'captured' },
    { id: 'talk', type: 'interrogate', tag: 'corvin', textKey: 'obj.ee.talk', done: 'talked' },
    { id: 'dark', type: 'blackout', duration: 5, kill: 'corvin', textKey: 'obj.ee.dark', done: 'lightsBack' },
    { id: 'ledger', type: 'search', items: 2, gives: 'ledger', textKey: 'obj.ee.search', done: 'ledger' },
    {
      id: 'garage', type: 'clear', tag: 'garage', textKey: 'obj.ee.garage', done: 'garageClear',
      spawn: [
        { type: 'shotgunner', x: 1900, y: 150, angle: PI, tag: 'garage', hunt: true }, { type: 'shotgunner', x: 2000, y: 220, angle: PI, tag: 'garage', hunt: true },
        { type: 'shotgunner', x: 1500, y: 100, angle: PI, tag: 'garage', hunt: true, delay: 4 }, { type: 'cleaner', x: 1300, y: 250, angle: PI, tag: 'garage', hunt: true, delay: 6 },
      ],
    },
    { id: 'exit', textKey: 'obj.ee.exit', target: 'exit' },
  ],
  exit: { rect: [2050, 40, 2200, 260], x: 2120, y: 150 },
};
