// D212 — the oil platform "Triton", level 12 "The living block and the helipad" (STORY_DESIGN_D133.md §6; BOSS_D167.md).
// Laid out after the user's references and the objects of their catalogue (zones, walls, rails, props:
// quarters.props.js, tools/build-platform-layout.py):
//   L12-1 — the living block (the area 'quarters'): the three crew cabins, the gym, the stub passage, Elliot's cabin and
//   the east lobby along the north; the corridor from the wheel hatch to the emergency door; the laundry, the infirmary,
//   the south passage and the mess hall with its galley along the south;
//   L12-2 — the helipad in the storm (the area 'helipad'): the stair hut, the comms tower and the server container, the
//   fuel tanks, the cargo containers, the strike team's helicopter, the deck crane, the painted pad.
// Loud from the first second — the storming level against the quiet level 11.
// Section 1 (the living block): [ШТУРМ КОМНАТЫ] the three cabins in a row on the way to the mess hall — the charge on
// the door, the blast, the slow motion, the Shadows in armour inside → [ЗАЧИСТКА] the Shadows pinning the strike team
// in the mess hall (the team behind its barricade of overturned tables: the level's actors) → [ОБЫСК] Elliot's cabin:
// his diary (Istanbul two years ago — why he turned) → [ЗВОНОК] Lyra reads it with Kane.
// Section 2 (the helipad): [СЦЕНА] the server container — the signal goes to the Skerry lighthouse → [МИНИ-БОСС] Varga,
// the Shadows' commander, on the pad in the storm (one phase, the wave across its middle) → the team's commander:
// "Ten minutes. Then I have to look for you."
import { QUARTERS_PROPS, QUARTERS_ZONES, QUARTERS_WALLS, QUARTERS_OPENINGS, QUARTERS_DOORS_X, QUARTERS_HUT } from './quarters.props.js';

const PI = Math.PI;
const HY = 3000; // the area 'helipad' lies this far south (tools/build-platform-layout.py)
const W = ([x0, y0, x1, y1, style, gaps, extra]) => ({ x0, y0, x1, y1, style, gaps, ...extra });
const CABINS = ['cab1', 'cab2', 'cab3'];
const PAD = ['h_n', 'h_m', 'h_s'];

// the emergency door of the east lobby ↔ the helipad's stair hut (open once the diary is read)
const EDOOR = (x, y, rot) => ({ x, y, elev: 0, view: 'tq_emergency_door_closed', rot, frame: 0x2c2f36 });
const STAIRS = [
  { id: 'q_up', walk: true, area: 'quarters', needs: 'diaryRead', door: EDOOR(1875, 210.75, 0), out: [1875, 262, PI / 2], to: 'h_down', forward: true, leads: ['helipad'], label: 'hud.goUp' },
  { id: 'h_down', walk: true, area: 'helipad', door: EDOOR(QUARTERS_HUT[2] + 0.75, HY + 995, 3), out: [QUARTERS_HUT[2] + 52, HY + 995, 0], to: 'q_up', leads: ['quarters'], label: 'hud.goDown' },
];
const doorSpot = (s) => ({ id: `door_${s.id}`, kind: 'door', stairs: s.id, x: s.door.x, y: s.door.y, elev: 0, view: s.door.view, rot: s.door.rot, frame: s.door.frame, label: s.label });

const STORM_LIGHT = { hemi: 0.72, key: 0.74, exposure: 1.08, sky: 0x8fa3c4, ground: 0x15181d, sun: 0xb8c6e0, background: 0x030406, sunDir: [-320, 480, 260] };
const SHADOW = (type, x, y, angle, extra = {}) => ({ type, x, y, angle, ...extra });

export const QUARTERS = {
  id: 'quarters',
  nameKey: 'level.quarters.name',
  descKey: 'level.quarters.desc',
  location: 'platform',
  requires: 'platform',
  preview: 'assets/ui/previews/quarters.webp',
  width: 2200,
  height: 4500,
  wallHeight: 78,
  wallThickness: 20,
  outdoor: true,
  playerSpawn: { x: 262, y: 590, angle: 0 }, // in by the wheel hatch at the corridor's west end
  menuModes: ['mission'],
  modes: { mission: {} },
  loadout: { weapons: ['pistol', 'rifle'], grenades: { frag: 3 } },
  enemyTypes: ['shadow', 'shadowHeavy', 'shadowMarksman', 'varga'],
  indoor: { areas: ['quarters'] },
  ambience: { rain: true },
  sounds: ['rainLoop'],
  lighting: STORM_LIGHT,
  // the living block's own light (its strips: bright, cold); the helipad in the storm
  areaLighting: {
    quarters: { hemi: 0.8, key: 0.2, exposure: 0.98, sky: 0xdfe6f2, ground: 0x8a8f98, sun: 0xdde6ff, background: 0x020305 },
    helipad: STORM_LIGHT,
  },
  outside: 'tp_sea',
  scenes: { inside: ['quarters'], wallTop: 'light', outY: { helipad: -150 } },
  stairs: STAIRS,
  spriteWalls: { rail: 'tq_rail_bay' },
  // the storm is the helipad's: from the moment he is out on it
  storm: { when: 'onPad', first: 5, every: [8, 15], flash: 0.5, sight: 1, noise: 0.5 },
  // the sea across the pad's middle band, in from the west
  hazards: { waves: [{ rect: [640, HY + 560, 1560, HY + 850], every: 13, warn: 2.2, sweep: 1.2, damage: 16, push: [1, 0], first: 10 }] },
  blocks: [
    // the helipad's steel hull over the sea (its three parts), its stair hut (solid)
    { rect: [700, HY + 100, 1500, HY + 320], h: -0.5, wall: 'tp_steel', roof: 'flat', top: 'tp_helipad', lip: false },
    { rect: [440, HY + 320, 1760, HY + 1080], h: -0.5, wall: 'tp_steel', roof: 'flat', top: 'tp_helipad', lip: false },
    { rect: [700, HY + 1080, 1500, HY + 1300], h: -0.5, wall: 'tp_steel', roof: 'flat', top: 'tp_helipad', lip: false },
    { rect: QUARTERS_HUT, h: 74, wall: 'tp_cladding', roof: 'flat', top: 'tp_checker', lip: false, solid: true },
  ],

  zones: QUARTERS_ZONES.map((z) => ({ wallLights: false, ...(z.area === 'helipad' ? { light: 'dark' } : {}), ...z })),
  walls: QUARTERS_WALLS.map(W),
  doors: [
    // the three cabins: armoured doors — blown by their charges (the objectives 'cab1'…'cab3')
    ...CABINS.map((id, i) => ({ id: `${id}_door`, x: QUARTERS_DOORS_X[i], y: 500, axis: 'x', width: 56, kind: 'secure', lock: id, zones: ['q_cor', `q_${id}`] })),
    // Elliot's cabin: shut until the mess hall is cleared
    { id: 'ecab_door', x: 1620, y: 500, axis: 'x', width: 56, kind: 'metal', lock: 'ecabOpen', zones: ['q_cor', 'q_ecab'] },
  ],
  openings: QUARTERS_OPENINGS,
  props: QUARTERS_PROPS,

  decals: [
    { t: 'hazard', x: 262, y: 590, w: 50, d: 60, r: PI / 2 }, { t: 'hazard', x: 1875, y: 232, w: 50, d: 16 },
    { t: 'blood', x: 1500, y: 1000, w: 46 }, { t: 'bloodSmear', x: 1410, y: 640, w: 60, r: 0.3 }, { t: 'scuff', x: 900, y: 590, w: 120 },
  ],
  lights: [
    { x: 1690, y: 330, kind: 'desk', sx: 1.4, sz: 1.2 }, { x: 1875, y: 250, kind: 'red', sx: 0.7, sz: 0.7 }, { x: 240, y: 590, kind: 'red', sx: 0.6, sz: 0.8 },
    { x: 1100, y: HY + 700, kind: 'flood', sx: 1.6, sz: 1.4 }, { x: 800, y: HY + 240, kind: 'rack', sx: 2.2, sz: 1.4 },
  ],

  enemies: [
    // --- the cabins: the Shadows holed up behind their doors (they wait for the blast)
    // (D213: unseen until their door is blown — `behind`: the cabins are not looked into through their walls; fewer men drawn at once)
    SHADOW('shadow', 340, 300, PI / 2, { behind: 'cab1' }), SHADOW('shadow', 300, 420, 0, { behind: 'cab1' }),
    SHADOW('shadowHeavy', 590, 310, PI / 2, { behind: 'cab2' }), SHADOW('shadow', 540, 430, 0, { behind: 'cab2' }),
    SHADOW('shadowHeavy', 840, 300, PI / 2, { behind: 'cab3' }), SHADOW('shadowMarksman', 780, 420, 0.3, { behind: 'cab3' }),
    // --- the corridor and the gym: the ones who heard the hatch
    SHADOW('shadow', 700, 600, PI), SHADOW('shadow', 1120, 380, PI / 2), SHADOW('shadowMarksman', 1380, 330, PI / 2),
    SHADOW('shadow', 420, 860, -PI / 2), SHADOW('shadow', 830, 1040, -PI / 2),
  ],
  pickups: [
    ...STAIRS.map(doorSpot),
    ...CABINS.map((id, i) => ({ id: `${id}_charge`, kind: 'plant', task: id, x: QUARTERS_DOORS_X[i], y: 526, h: 52, ch: 34, dormant: true })),
    // Elliot's cabin: where his diary may lie
    ...[[1690, 356], [1459, 316], [1500, 240], [1778, 240], [1610, 232]].map(([x, y], i) => ({ id: `diary${i}`, kind: 'search', task: 'diary', x, y })),
    { id: 'comms', kind: 'inspect', task: 'comms', x: 800, y: HY + 226, h: 46 },
    { id: 'ammo_gym', kind: 'crate', item: 'ammo', count: 2, x: 1180, y: 300 },
    { id: 'ammo_med', kind: 'crate', item: 'ammo', count: 2, x: 700, y: 1080 },
    { id: 'grenades_laundry', kind: 'crate', item: 'grenades', count: 2, x: 600, y: 1060 },
    { id: 'ammo_lobby', kind: 'crate', item: 'ammo', count: 2, x: 1905, y: 440 },
    { id: 'ammo_pad', kind: 'crate', item: 'ammo', count: 2, x: 700, y: HY + 1030 },
  ],

  objectives: [
    { id: 'cab1', type: 'breach', step: '1/3', door: 'cab1_door', gives: 'cab1', textKey: 'obj.qt.breach', done: 'cab1Open', say: [[1, 'handler', 'radio.qt.start']] },
    { id: 'cab2', type: 'breach', step: '2/3', door: 'cab2_door', gives: 'cab2', textKey: 'obj.qt.breach', done: 'cab2Open' },
    { id: 'cab3', type: 'breach', step: '3/3', door: 'cab3_door', gives: 'cab3', textKey: 'obj.qt.breach', done: 'cab3Open' },
    {
      id: 'mess', type: 'clear', tag: 'mess', textKey: 'obj.qt.mess', target: [1225, 680], gives: 'ecabOpen', done: 'messClear',
      say: [[0.8, 'handler', 'radio.qt.mess'], [8, 'elliot', 'radio.qt.e1']],
      spawn: [
        SHADOW('shadowHeavy', 1225, 730, PI / 2, { tag: 'mess' }), SHADOW('shadow', 1300, 600, 0, { tag: 'mess' }),
        SHADOW('shadow', 1075, 900, PI / 2, { tag: 'mess' }), SHADOW('shadowMarksman', 1180, 1040, 0, { tag: 'mess' }),
        SHADOW('shadow', 1420, 590, PI, { tag: 'mess' }),
      ],
    },
    { id: 'diary', type: 'search', items: 1, room: 'q_ecab', target: [1620, 500], textKey: 'obj.qt.diary', gives: 'diary', done: 'diary', say: [[0.8, 'handler', 'radio.qt.cabin']] },
    { id: 'read', type: 'call', textKey: 'obj.qt.diary', dialogue: 'qt.diary', done: 'diaryRead' },
    { id: 'up', type: 'reach', room: PAD, textKey: 'obj.pf.pad', target: [1875, 211], done: 'onPad' },
    { id: 'comms', type: 'inspect', textKey: 'obj.qt.comms', target: [800, HY + 226], done: 'signal' },
    {
      id: 'varga', type: 'boss', boss: 'varga', tag: 'varga', mode: 'duel', textKey: 'obj.pf.varga', done: 'vargaDown',
      spawn: [{ type: 'varga', x: 1300, y: HY + 420, angle: PI / 2, tag: 'varga' }],
      say: [[0.4, 'hero', 'radio.qt.k1'], [3.6, 'handler', 'radio.pf.beacon'], [8, 'handler', 'radio.pf.varga1'], [17, 'handler', 'radio.pf.varga2']], // (D212: Kane's line once he has looked)
    },
    { id: 'exit', textKey: 'obj.qt.exit', target: 'exit', say: [[1, 'commander', 'radio.qt.cmd']] }, // (D215: he speaks for himself)
  ],
  exit: { rect: [1380, HY + 560, 1480, HY + 660], x: 1430, y: HY + 610 }, // (at the helicopter's open cabin door)
  // the strike team behind its barricade in the mess hall (drawn only: they take no part)
  actors: [
    // (D212, the QA: unarmed and "busy" they rummaged in the air — rifles ready, down behind the tables)
    { model: 'tacticalAgent', x: 1600, y: 985, angle: -PI * 0.8, gun: 'rifle', aim: true, crouch: true }, { model: 'tacticalAgent', x: 1700, y: 1010, angle: -PI * 0.75, gun: 'rifle', aim: true, crouch: true },
    { model: 'tacticalAgent', x: 1760, y: 930, angle: PI, gun: 'rifle', aim: true }, { model: 'tacticalAgent', x: 1650, y: 1060, angle: -PI * 0.6, gun: 'rifle', crouch: true },
  ],
};
