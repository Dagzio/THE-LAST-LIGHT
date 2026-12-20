// D213 — Skerry lighthouse, level 13 (STORY_DESIGN_D133.md §6; BOSS_D167.md): the whole level is the fight with Elliot.
// Laid out after the user's references and the objects of their catalogue (zones, walls, rocks, props:
// lighthouse.props.js, tools/build-lighthouse-layout.py); its mechanics were played on the grey mock-up (D210,
// finalProto.js `proto13`) — the same numbers on the real ground:
//   L13-1 — the island (the area 'island'): the landing and its steps in the south, the gravel paths between the basalt
//   outcrops, the generator's shelter in the west, the three relay masts, the tower on its paved apron in the north;
//   L13-2 — the lamp room at the tower's head (the area 'lens'): the lens, six iron pedestals round it, the console at
//   the north glazing, the stair's door in the west.
// Section 1 (the island): [ЗАГРУЗКА] ORPHEUS's upload runs from the first second (9 minutes: published — the level is
// lost). The lighthouse's beam goes round the island: whoever it lights, Elliot shoots from the gallery (his laser
// warns). The Shadows among the rocks → [САБОТАЖ] the three relay masts: each blown sets the upload back (Mirek on
// the line).
// Section 2 (the tower): [БОСС] Elliot, three phases — "the light" (he is on the gallery with his rifle: hit him after
// his shot) → the generator cut → "the dark" (he hunts with a thermal sight; Lyra keeps him talking and places him by
// his answers) → the tower's door opens → "the lens" (close quarters in the lamp room; he makes for the console) →
// [ВЫБОР] the console: Mirek's code — or the drive. The two endings' lines: the results screen.
import { LIGHTHOUSE_PROPS, LIGHTHOUSE_ZONES, LIGHTHOUSE_WALLS, LIGHTHOUSE_OPENINGS, LIGHTHOUSE_ROCKS, LIGHTHOUSE as SK } from './lighthouse.props.js';

const PI = Math.PI;
const W = ([x0, y0, x1, y1, style, gaps, extra]) => ({ x0, y0, x1, y1, style, gaps, ...extra });
const [TX, TY] = SK.tower, [LX, LY] = SK.lens, GALLERY = SK.towerH;
const ISLAND = LIGHTHOUSE_ZONES.filter((z) => z.area === 'island').map((z) => z.id);

// the tower's door ↔ the lamp room's (open once his second phase is over)
const TDOOR = (x, y, rot) => ({ x, y, elev: 0, view: 'sk_tower_door_closed', rot, frame: 0x3a3028 });
const STAIRS = [
  { id: 'i_up', area: 'island', needs: 'towerOpen', door: TDOOR(TX, TY + 79.5, 0), out: [TX, TY + 128, PI / 2], to: 'l_down', forward: true, leads: ['lens'] },
  { id: 'l_down', area: 'lens', needs: 'orpheusDone', door: TDOOR(LX - SK.lensR + 6, LY, 3), out: [LX - SK.lensR + 56, LY, 0], to: 'i_up', down: true, leads: ['island'] },
];
const doorSpot = (s) => ({ id: `door_${s.id}`, kind: 'door', stairs: s.id, x: s.door.x, y: s.door.y, elev: 0, view: s.door.view, rot: s.door.rot, frame: s.door.frame, label: s.down ? 'hud.goDown' : 'hud.goUp' });

const STORM_LIGHT = { hemi: 0.82, key: 0.8, exposure: 1.2, sky: 0x8fa3c4, ground: 0x15181d, sun: 0xb8c6e0, background: 0x030406, sunDir: [-320, 480, 260] };
const BEAM_ON = ['masts', 'tower', 'elliot1']; // (the beam: until the generator is cut — never again after it)
// where Elliot turns up in the dark (his second phase): open ground among the outcrops
const SPOTS = [[1120, 1000], [1500, 1160], [1320, 1320], [760, 1290], [1960, 1100], [1180, 700], [1560, 600], [560, 980], [2080, 880]];
const ROCK = ([rect, h]) => ({ rect, h, wall: 'sk_basalt', roof: 'flat', top: 'sk_basalt', lip: false, solid: true, area: 'island' }); // (D213, the QA: not round the lamp room too)
// Elliot's place on the gallery: its EAST side (D213, the QA: on its south side, 250 up, he stood above the screen of a hero
// south of the tower — the fight is on the tower's east flank now, the camera a little further out for it)
const GX = TX + 97, GY = TY;

export const LIGHTHOUSE = {
  id: 'lighthouse',
  nameKey: 'level.lighthouse.name',
  descKey: 'level.lighthouse.desc',
  location: 'lighthouse',
  requires: 'quarters',
  preview: 'assets/ui/previews/lighthouse.webp',
  width: 2600,
  height: 5100,
  wallHeight: 78,
  wallThickness: 20,
  doorHeight: 66, doorCasing: { max: 110, mat: 'frameSteel' }, // (user: "every doorway — its frame, realistic": the sheds' steel door frames, the wall over each doorway (D216))
  outdoor: true,
  playerSpawn: { x: 1300, y: 2070, angle: -PI / 2 }, // on the jetty
  menuModes: ['mission'],
  modes: { mission: {} },
  loadout: { weapons: ['pistol', 'rifle'], grenades: { frag: 3 } },
  enemyTypes: ['shadow', 'shadowMarksman', 'elliotSniper', 'elliotHunter', 'elliotLens'],
  ambience: { rain: true },
  indoor: { areas: ['lens'] }, // (the lamp room is glazed: no rain in it, the storm muffled)
  sounds: ['rainLoop', 'bombTick'], // (D216: a mast's charge ticks on its fuse)
  lighting: STORM_LIGHT,
  // the lamp room: the lens's own warm light (D224, the lighting audit L4: from above — the fill −10 %)
  areaLighting: { island: STORM_LIGHT, lens: { hemi: 0.67, key: 0.36, exposure: 1.1, sky: 0xbfc8dc, ground: 0x2a2620, sun: 0xffc47a, background: 0x030406, sunDir: [-60, 900, 80] } },
  outside: 'sk_sea',
  // each area its own picture; the sea at the island's feet — and far below the lamp room
  scenes: { inside: [], outY: { island: SK.sea, lens: -620 } }, // (D213, the QA: the sea at −12 drowned the jetty — it lies under it now)
  stairs: STAIRS,
  storm: { first: 7, every: [6, 10], flash: 0.55, sight: 1.6, noise: 0.5 },
  // the generator cut — the dark until the lamp room (its own light); the beam and Elliot's first phase end with it
  dark: { when: 'lightsOut', until: 'inLens', level: 0.45, sight: 0.6 }, // (D213, the QA: at 0.55 the rocks melted into the ground)
  // the upload: 9 minutes to the end; a relay mast blown takes 80 s off it; Elliot at the console — five times as fast
  // (D213, the UX review: it stops when Elliot is down — no one is running it; a retry never begins past 60 %; Mirek
  // warns at 75 % and 90 %)
  upload: { duration: 540, fail: 'published', until: 'elliotDown', retryCap: 0.6, warn: [[0.75, 'mirek', 'radio.sk.up75'], [0.9, 'mirek', 'radio.sk.up90']] },
  blocks: [
    ...LIGHTHOUSE_ROCKS.map(ROCK),
    { rect: SK.jetty, h: SK.jettyY - 0.5, wall: 'sk_concrete', roof: 'flat', top: 'sk_concrete', lip: false, area: 'island' },
    { rect: SK.shed, h: 0.6, wall: 'sk_concrete', roof: 'flat', top: 'sk_concrete', lip: false, area: 'island' }, // (D213, the QA: the shelter's own concrete floor)
  ],

  zones: LIGHTHOUSE_ZONES.map((z) => ({ wallLights: false, ...z })),
  walls: LIGHTHOUSE_WALLS.map(W),
  doors: [],
  openings: LIGHTHOUSE_OPENINGS,
  props: LIGHTHOUSE_PROPS,

  decals: [
    { t: 'hazard', x: 700, y: SK.shed[3] + 16, w: 70, d: 16 }, { t: 'scuff', x: 1300, y: 1700, w: 140 }, { t: 'scuff', x: TX, y: TY + 160, w: 120, r: 0.5 },
  ],
  lights: [
    { x: 1300, y: 2040, kind: 'lamp', sx: 1.1, sz: 0.9 }, // (D213: the shelter lit by its own lamp only — it goes out with the generator)
    { x: LX, y: LY, kind: 'lamp', sx: 3.4, sz: 3.4 }, { x: LX, y: LY - 240, kind: 'screen', sx: 1.6, sz: 0.9 },
    ...SK.masts.map(([x, y]) => ({ x, y: y + 20, kind: 'red', sx: 0.8, sz: 0.8 })),
  ],

  enemies: [
    // Elliot on the gallery from the first second: what his beam shows, his rifle finds
    { type: 'elliotSniper', x: GX, y: GY, angle: 0, tag: 'elliot', elev: GALLERY },
    // the Shadows among the rocks: the landing's two, each mast's man, the tower's foot
    { type: 'shadow', x: 1080, y: 1740, angle: 0, patrol: [[1080, 1740, 3, -PI / 2], [860, 1620, 3, 0]] },
    { type: 'shadow', x: 1500, y: 1740, angle: PI, patrol: [[1500, 1740, 3, -PI / 2], [1440, 1560, 3, PI]] },
    { type: 'shadow', x: 470, y: 900, angle: 0 }, { type: 'shadowMarksman', x: 2110, y: 1080, angle: PI },
    { type: 'shadow', x: 1380, y: 1340, angle: PI / 2, patrol: [[1140, 1320, 3, PI / 2], [1600, 1340, 3, PI / 2]] },
    { type: 'shadow', x: 1130, y: 700, angle: PI / 2 }, { type: 'shadow', x: 1640, y: 720, angle: PI / 2 },
  ],
  // the lighthouse's beam: four circles in a row, a turn in 20 s — each lights a spot it crosses for ~2 s, longer than
  // Elliot's aim (1.2 s): standing in it draws his shot (dead once the generator is cut)
  searchlights: [
    { kind: 'beam', x: TX, y: TY, top: GALLERY + 40, reach: 330, radius: 100, period: 20, hold: 0.9, from: 0, during: BEAM_ON },
    { kind: 'beam', x: TX, y: TY, top: GALLERY + 40, reach: 570, radius: 128, period: 20, hold: 0.9, from: 0, during: BEAM_ON },
    { kind: 'beam', x: TX, y: TY, top: GALLERY + 40, reach: 840, radius: 156, period: 20, hold: 0.9, from: 0, during: BEAM_ON },
    { kind: 'beam', x: TX, y: TY, top: GALLERY + 40, reach: 1140, radius: 180, period: 20, hold: 0.9, from: 0, during: BEAM_ON },
  ],
  pickups: [
    ...STAIRS.map(doorSpot),
    // (D213: at its cabinet; blown — its fact: the mast lies on the ground, its beacon out)
    // (D216, user: "the mast blew at once, its charge left blinking in the air": the charge on the mast's cabinet — its
    // front face (the cabinet 17 × 12 × 28 at the mast + (30, 40)), the fuse first: TASKS.plant.fuse)
    ...SK.masts.map(([x, y], i) => ({ id: `mast${i}`, kind: 'plant', task: 'masts', x: x + 30, y: y + 64, h: 30, ch: 30, mount: [x + 30, y + 46, 14, PI / 2, 1], rollback: 80, blast: true, gives: `mast${i}Down`, say: ['mirek', 'radio.sk.mast#'], dormant: true })), // (# — how many are down: systems/MissionTasks.js)
    { id: 'switch', kind: 'inspect', task: 'genny', x: 772, y: 800, h: 44, label: 'hud.switchOff', dormant: true },
    { id: 'destroy', kind: 'activate', task: 'choice', x: LX - 75, y: LY - 262, h: 40, label: 'hud.destroy', ending: 'destroy', dormant: true },
    { id: 'take', kind: 'activate', task: 'choice', x: LX + 75, y: LY - 262, h: 40, label: 'hud.take', ending: 'take', dormant: true },
    { id: 'ammo_jetty', kind: 'crate', item: 'ammo', count: 2, x: 1230, y: 2100, elev: SK.jettyY },
    { id: 'ammo_shed', kind: 'crate', item: 'ammo', count: 2, x: 620, y: 730 },
    { id: 'grenades_east', kind: 'crate', item: 'grenades', count: 2, x: 2040, y: 1340 },
    { id: 'ammo_tower', kind: 'crate', item: 'ammo', count: 2, x: TX + 150, y: TY + 120 },
    { id: 'ammo_lens', kind: 'crate', item: 'ammo', count: 2, x: LX + 230, y: LY + 110 },
  ],

  objectives: [
    {
      id: 'masts', type: 'plant', textKey: 'obj.sk.masts', done: 'mastsDown',
      say: [[1.5, 'elliot', 'radio.sk.e0'], [7, 'handler', 'radio.sk.beam'], [13, 'mirek', 'radio.sk.masts']],
    },
    { id: 'tower', type: 'reach', zone: [TX + 170, TY - 200, TX + 520, TY + 80], textKey: 'obj.sk.tower', target: [TX + 300, TY - 40], done: 'atTower' },
    {
      id: 'elliot1', type: 'boss', boss: 'elliot', tag: 'elliot', mode: 'sniper', from: 1, until: 0.65, at: [GX, GY, 0], elev: GALLERY, zoom: 1.45, zoomTouch: 2,
      textKey: 'obj.sk.light', done: 'phase1', hintSay: ['handler', 'radio.sk.hint'],
      say: [[0.8, 'handler', 'radio.sk.hint'], [8, 'elliot', 'radio.sk.e1']],
    },
    { id: 'genny', type: 'inspect', textKey: 'obj.sk.genny', gives: 'lightsOut', done: 'gennyOff', say: [[0.6, 'handler', 'radio.sk.genny']] },
    {
      id: 'elliot2', type: 'boss', boss: 'elliot', tag: 'elliot', mode: 'hunter', from: 0.65, until: 0.3, as: 'elliotHunter', at: [TX, TY + 300, PI / 2],
      spots: SPOTS, gives: 'towerOpen', textKey: 'obj.sk.dark', done: 'phase2',
      pings: [['handler', 'radio.sk.p1'], ['elliot', 'radio.sk.p2'], ['handler', 'radio.sk.p3'], ['elliot', 'radio.sk.p4']],
      say: [[0.8, 'handler', 'radio.sk.dark']],
    },
    { id: 'climb', type: 'reach', room: ['lens'], textKey: 'obj.sk.climb', target: [TX, TY + 80], done: 'inLens', say: [[0.6, 'handler', 'radio.sk.climb']] },
    {
      id: 'elliot3', type: 'boss', boss: 'elliot', tag: 'elliot', mode: 'duel', from: 0.3, until: 0, as: 'elliotLens', at: [LX + 100, LY - 225, PI / 2],
      grenades: true, dash: { to: [LX, LY - 250, -PI / 2], say: ['elliot', 'radio.sk.dash'] }, textKey: 'obj.sk.lens', done: 'elliotDown',
      say: [[0.8, 'hero', 'radio.sk.k1'], [5, 'elliot', 'radio.sk.e3']],
    },
    { id: 'choice', type: 'choice', victory: true, textKey: 'obj.sk.choice', done: 'orpheusDone', say: [[0.8, 'mirek', 'radio.sk.code']] },
  ],
  exit: { rect: [LX - 50, LY - 275, LX + 50, LY - 240], x: LX, y: LY - 258 },
  islandZones: ISLAND,
};
