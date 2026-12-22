// KILL LIST — location 1, level 1 "Office" (user decision D78, 2026-11-16: the first location is an office floor;
// the story / full level list is in NEW/NEW GAME.docx). Data only: geometry, doors, furniture, enemies, pickups and
// objectives in world units (x → east, y → south; 1 m ≈ 30 units). Built into the collision world by
// core/LevelWorld.js and into the 3D scene by render3d/OfficeScene.js.
//
// Flow: lobby (start, pistol) → corridor → security room (key card) → secure door → server room (the ORPHEUS drive)
// → reinforcements arrive → open-space → stairwell exit. Two crates: the SMG (archive) and 2 grenades (manager's
// office). Prop rotation `rot` = quarter turns: the prop's front faces south at 0, west at 1, north at 2, east at 3.
// D81: the furniture is drawn with the user's sprites (painted from the front) — big pieces face the camera (south),
// types without art were replaced by ones with art; `drawn: false` — a chair already painted in its table's / desk's
// sprite (it still collides).
import { OFFICE_STEALTH } from './office.stealth.js';
import { OFFICE_SURVIVAL } from './office.survival.js';
import { PARKING } from './office.parking.js';
import { OFFICE_CITY } from './office.city.js';

const W = (x0, y0, x1, y1, style, gaps = []) => ({ x0, y0, x1, y1, style, gaps });

export const OFFICE = {
  id: 'office',
  nameKey: 'level.office.name',
  descKey: 'level.office.desc',
  location: 'office',
  // D151: Marseille's night rain outside the windows (the user's loop, muffled: the whole level is indoors)
  sounds: ['rainLoop'],
  ambience: { rain: true },
  indoor: { all: true },
  requires: 'training', // D90 (user): closed until the training ground is completed
  preview: 'assets/ui/previews/office.webp', // D90: the user's card art (NEW/previewOffice.png)
  // D145 (level 1): the underground parking and the street south of the floor (data/levels/office.parking.js)
  width: 2400,
  height: 2880,
  wallHeight: 78,
  wallThickness: 20,
  buildingRect: [250, 250, 2150, 1700], // (the office floor itself — its façade gets the night windows)
  playerSpawn: { x: 2100, y: 1756, angle: Math.PI / 2 }, // D145: on the street, by the parking ramp
  // D224 (user, the lighting audit L2: the night office a little darker — the fill and the key −15 %, the exposure as it
  // was; the parking −35 %: its zones' `lightArea`, render only — the stealth LightMap is the lamps' and stays the same).
  // The parking's light fades in / out over 0.6 s at the archive's door (one floor: no stairs' fade to hide the switch)
  lighting: { hemi: 0.58, key: 1.02, exposure: 1.3 },
  // D228 (user: the parking's floor as bright as before, its walls darker and flat): its floor darker (the key light,
  // which falls on floors, lower; no ceiling pools — office.parking.js `pools`), its walls lit a little more (the fill)
  areaLighting: { parking: { hemi: 0.5, key: 0.6 } },
  areaLightFade: 0.6,
  // D85: the modes of this demo level (data/modes.js resolveLevel): mission = this file as it is
  modes: { mission: {}, stealth: OFFICE_STEALTH, survival: OFFICE_SURVIVAL },
  menuModes: ['mission'], // D141 (user): one story level — the stealth / survival rules live on as its sub-tasks
  briefing: { start: 'call.office.brief', turn: 'call.office.turn' },

  // rooms: floor material + the routing graph of the AI (zone → zone through doors / openings). D83: light — the
  // room's night mood (render3d/officeLights.js: warm / cool / dim ceiling lights, dark = only its own lamps / screens)
  zones: [
    { id: 'lobby', rect: [750, 1130, 1650, 1700], floor: 'marble', light: 'warm' },
    { id: 'corridor', rect: [250, 950, 2150, 1130], floor: 'tile_dark', light: 'dim' },
    { id: 'break', rect: [250, 1130, 750, 1450], floor: 'tile_light', light: 'warm' },
    { id: 'archive', rect: [250, 1450, 750, 1700], floor: 'concrete', light: 'dim' },
    { id: 'security', rect: [1650, 1130, 2150, 1450], floor: 'epoxy', light: 'dark' },
    { id: 'manager', rect: [1650, 1450, 2150, 1700], floor: 'walnut', light: 'dark' },
    { id: 'open', rect: [250, 250, 1300, 950], floor: 'carpet', light: 'cool' },
    { id: 'conference', rect: [1300, 250, 1800, 620], floor: 'oak', light: 'warm' },
    { id: 'print', rect: [1300, 620, 1800, 950], floor: 'tile_light', light: 'dim' },
    { id: 'server', rect: [1800, 250, 2150, 950], floor: 'access', light: 'dark' },
    { id: 'stairs', rect: [100, 300, 250, 500], floor: 'concrete', light: 'dim', wallLights: false },
    ...PARKING.zones, // D145
  ],

  // walls: axis-aligned lines (centre line, thickness above) with gaps [from, to] along the line for doors / openings
  walls: [
    W(250, 250, 2150, 250, 'ext'),
    W(250, 950, 1300, 950, 'int', [[440, 560], [940, 1060]]),
    W(1300, 950, 1800, 950, 'int', [[1510, 1590]]),
    W(1800, 950, 2150, 950, 'steel', [[1935, 2015]]),
    W(1300, 620, 1800, 620, 'glass', [[1510, 1590]]),
    W(250, 1130, 2150, 1130, 'int', [[460, 540], [1050, 1350], [1860, 1940]]),
    W(250, 1450, 750, 1450, 'int', [[460, 540]]),
    W(1650, 1450, 2150, 1450, 'int', [[1860, 1940]]),
    W(250, 1700, 2150, 1700, 'ext', [[370, 450], [1140, 1260]]), // D145: the archive's back door to the service stairs
    W(100, 300, 250, 300, 'ext'),
    W(100, 500, 250, 500, 'ext'),
    W(250, 250, 250, 1700, 'ext', [[360, 440]]),
    W(100, 300, 100, 500, 'ext'),
    W(2150, 250, 2150, 1700, 'ext'),
    W(1300, 250, 1300, 620, 'acoustic', [[390, 470]]),
    W(1300, 620, 1300, 950, 'int'),
    W(1800, 250, 1800, 950, 'steel'),
    W(750, 1130, 750, 1700, 'warm'),
    W(1650, 1130, 1650, 1700, 'warm'),
    ...PARKING.walls, // D145
  ],

  // doors in the wall gaps: axis 'x' = the door spans along x (a horizontal wall). lock: null (opens for anyone
  // near), 'keycard' / 'drive' (opens once the player has it), 'never' (decoration). kind → look.
  // D222 (user: "normal doors that open" — the leaves slid into the walls, the glass ones through the glass): every
  // door of the floor hinged (`swing`, render3d/OfficeScene.js) — into its second zone, on its `hinge` end; the glass
  // one between the conference and the print room a wooden leaf now
  doors: [
    { id: 'break', x: 500, y: 1130, axis: 'x', width: 80, kind: 'wood', swing: true, zones: ['corridor', 'break'] },
    { id: 'archive', x: 500, y: 1450, axis: 'x', width: 80, kind: 'wood', swing: true, zones: ['break', 'archive'] },
    { id: 'security', x: 1900, y: 1130, axis: 'x', width: 80, kind: 'metal', swing: true, zones: ['corridor', 'security'] },
    { id: 'manager', x: 1900, y: 1450, axis: 'x', width: 80, kind: 'wood', swing: true, zones: ['security', 'manager'] },
    { id: 'print', x: 1550, y: 950, axis: 'x', width: 80, kind: 'wood', swing: true, zones: ['corridor', 'print'] },
    { id: 'server', x: 1975, y: 950, axis: 'x', width: 80, kind: 'secure', swing: true, lock: 'keycard', zones: ['corridor', 'server'] },
    { id: 'confprint', x: 1550, y: 620, axis: 'x', width: 80, kind: 'wood', swing: true, zones: ['conference', 'print'] },
    { id: 'confopen', x: 1300, y: 430, axis: 'y', width: 80, kind: 'wood', swing: true, zones: ['open', 'conference'] },
    { id: 'exit', x: 250, y: 400, axis: 'y', width: 80, kind: 'secure', swing: true, hinge: -1, lock: 'drive', zones: ['stairs', 'open'] }, // (swings into the floor — the stairwell is the flight's — on its north end: the way from the floor clear)
    { id: 'entrance', x: 1200, y: 1700, axis: 'x', width: 120, kind: 'glass', lock: 'never', zones: [] },
    ...PARKING.doors, // D145
  ],
  // gaps without a door (routing only)
  openings: [
    { x: 500, y: 950, zones: ['open', 'corridor'] },
    { x: 1000, y: 950, zones: ['open', 'corridor'] },
    { x: 1200, y: 1130, zones: ['corridor', 'lobby'] },
    ...PARKING.openings, // D145
  ],

  // D117 (user: the chairs stood too neatly): chairs and small things a little off (scatter, below)
  props: scatter([
    // --- lobby
    { type: 'reception', x: 1200, y: 1360, rot: 0 },
    // D116 (user: the plants in the corners went into the walls): every plant at least 12 units off the wall faces
    // D116 (user: a fallen chair is the one taken from its desk): the reception's chair lies by it (no chair at the desk)
    { type: 'armchair', x: 800, y: 1474, rot: 3 }, { type: 'armchair', x: 800, y: 1526, rot: 3 }, { type: 'coffee_table', x: 862, y: 1500 },
    { type: 'armchair', x: 925, y: 1458, rot: 1 }, { type: 'armchair', x: 925, y: 1542, rot: 1 },
    { type: 'armchair', x: 1600, y: 1474, rot: 1 }, { type: 'armchair', x: 1600, y: 1526, rot: 1 }, { type: 'coffee_table', x: 1538, y: 1500 },
    { type: 'armchair', x: 1475, y: 1458, rot: 3 }, { type: 'armchair', x: 1475, y: 1542, rot: 3 },
    { type: 'plant', x: 782, y: 1162 }, { type: 'plant', x: 1618, y: 1162 }, { type: 'plant', x: 782, y: 1668 },
    { type: 'plant', x: 1618, y: 1668 }, { type: 'plant', x: 1100, y: 1668 }, { type: 'plant', x: 1300, y: 1668 },
    // D106 (user): the 4 turnstiles spaced evenly across the 300 gap — the passages by the walls as wide as between them
    // (5 passages of 52, the turnstile 10 wide)
    { type: 'turnstile', x: 1107, y: 1140 }, { type: 'turnstile', x: 1169, y: 1140 },
    { type: 'turnstile', x: 1231, y: 1140 }, { type: 'turnstile', x: 1293, y: 1140 },
    { type: 'plant', x: 1619, y: 1300 },
    { type: 'rug_large', x: 862, y: 1500 }, { type: 'rug_large', x: 1538, y: 1500 },
    { type: 'papers', x: 1150, y: 1450, rot: 1 }, { type: 'chair_down', x: 1176, y: 1322, rot: 1 },
    // D83 (the level reference): floor lamps by the lounge corners, a desk lamp on the reception, more papers
    { type: 'floor_lamp', x: 862, y: 1430 }, { type: 'floor_lamp', x: 1538, y: 1430 },
    { type: 'floor_lamp', x: 780, y: 1600 }, { type: 'floor_lamp', x: 1620, y: 1600 },
    { type: 'desk_lamp', x: 1255, y: 1352, elev: 34 },
    // D85: more of the user's catalogue (water cooler, bins, a coat stand, a camera)
    { type: 'water_cooler', x: 775, y: 1250 }, // D116 (user): the coat stand removed from the game
    { type: 'steel_bin', x: 960, y: 1590 }, { type: 'steel_bin', x: 1440, y: 1590 },
    { type: 'security_camera', x: 900, y: 1141.5, rot: 0 }, { type: 'security_camera', x: 1500, y: 1141.5, rot: 0 },
    // --- corridor
    { type: 'elevator', x: 1500, y: 1118.5, rot: 2 }, { type: 'extinguisher', x: 700, y: 1116.5, rot: 2 }, // (D172, the audit: 4 units in the wall)
    { type: 'plant', x: 281, y: 981 }, { type: 'plant', x: 2119, y: 981 }, { type: 'plant', x: 2119, y: 1099 },
    { type: 'plant', x: 900, y: 1099 },
    { type: 'wall_clock', x: 1590, y: 1118.5, rot: 2 }, { type: 'notice_board', x: 820, y: 1118.5, rot: 2 }, // (D172: off the wall's face)
    { type: 'water_cooler', x: 1400, y: 1112 }, { type: 'fire_hose', x: 700, y: 961.5, rot: 0 }, { type: 'electrical', x: 1750, y: 961.5, rot: 0 },
    { type: 'recycling_bin', x: 2128, y: 1040 },
    // --- break room
    { type: 'vending', x: 300, y: 1158, rot: 0 }, { type: 'boxes', x: 352, y: 1155 },
    { type: 'coffee_counter', x: 650, y: 1152, rot: 0 }, { type: 'vending', x: 712, y: 1160, rot: 0 },
    { type: 'round_table', x: 450, y: 1290 },
    { type: 'chair_meeting', x: 450, y: 1258, rot: 0 }, { type: 'chair_meeting', x: 450, y: 1322, rot: 2 },
    { type: 'chair_meeting', x: 418, y: 1290, rot: 3 }, { type: 'chair_meeting', x: 482, y: 1290, rot: 1 },
    { type: 'round_table', x: 620, y: 1360 },
    { type: 'chair_meeting', x: 620, y: 1328, rot: 0 }, { type: 'chair_meeting_down', x: 660, y: 1398, rot: 1 },
    { type: 'plant', x: 719, y: 1419 },
    { type: 'wall_clock', x: 400, y: 1141.5, rot: 0 },
    { type: 'papers', x: 560, y: 1400, rot: 1 },
    { type: 'coffee_vending', x: 590, y: 1158, rot: 0 }, { type: 'first_aid', x: 625, y: 1141.5, rot: 0 }, { type: 'recycling_bin', x: 700, y: 1230 }, // D114 (user): the first aid was on the door
    // --- archive
    { type: 'archive_shelf', x: 420, y: 1540, rot: 0 }, { type: 'archive_shelf', x: 420, y: 1620, rot: 0 },
    { type: 'archive_shelf', x: 590, y: 1540, rot: 0 }, { type: 'archive_shelf', x: 590, y: 1620, rot: 0 },
    { type: 'filing_cabinet', x: 272, y: 1480, rot: 3 }, { type: 'filing_cabinet', x: 272, y: 1506, rot: 3 },
    { type: 'boxes', x: 290, y: 1670 }, { type: 'boxes_tall', x: 722, y: 1478 },
    // --- security
    { type: 'console', x: 2050, y: 1158, rot: 0 }, { type: 'exec_chair', x: 2050, y: 1198, rot: 2 },
    { type: 'filing_cabinet', x: 1672, y: 1380, rot: 3 }, { type: 'filing_cabinet', x: 1672, y: 1404, rot: 3 },
    { type: 'server_rack', x: 1675, y: 1170, rot: 3 }, { type: 'tv_wall', x: 1760, y: 1141.5, rot: 0 },
    { type: 'boxes', x: 2110, y: 1420 }, 
    { type: 'filing_cabinet', x: 1758, y: 1428, rot: 2 }, { type: 'filing_cabinet', x: 1780, y: 1428, rot: 2 },
    { type: 'filing_cabinet', x: 1802, y: 1428, rot: 2 },
    { type: 'alarm_light', x: 1960, y: 1141.5, rot: 0 }, { type: 'papers', x: 1900, y: 1330, rot: 2 },
    { type: 'security_camera', x: 1690, y: 1141.5, rot: 0 },
    // D146: the building's alarm panel (cut here or in the parking) — on the north wall, facing the camera
    { type: 'alarm_panel', x: 2125, y: 1143, rot: 0 },
    // --- manager
    // D124 (user): the two armchairs in front of the desk removed, the chair moved round to the desk's drawers side
    { type: 'exec_desk', x: 1950, y: 1600, rot: 0 }, { type: 'exec_chair', x: 1950, y: 1634, rot: 2 },
    { type: 'bookcase', x: 1735, y: 1467, rot: 0 }, { type: 'bookcase', x: 1790, y: 1467, rot: 0 },
    { type: 'armchair', x: 1674, y: 1555, rot: 3 }, { type: 'armchair', x: 1674, y: 1607, rot: 3 },
    { type: 'plant', x: 2119, y: 1669 }, { type: 'plant', x: 1681, y: 1481 }, { type: 'plant', x: 2119, y: 1481 },
    { type: 'rug_small', x: 1950, y: 1630 }, { type: 'wall_clock', x: 2000, y: 1461.5, rot: 0 },
    { type: 'floor_lamp', x: 2122, y: 1560 }, { type: 'floor_lamp', x: 1700, y: 1500 },
    { type: 'desk_lamp', x: 1982, y: 1594, elev: 24 }, 
    // --- open space: six blocks of four workstations — D85: two rows back to back, each chair at its desk's front
    // D116: the chairs lying on the floor are missing from their desks (750, 400: south-west; 1050, 680: north-east)
    ...cluster(450, 400), ...cluster(750, 400, [-31, 44]), ...cluster(1050, 400),
    ...cluster(450, 680), ...cluster(750, 680), ...cluster(1050, 680, [31, -44]),
    { type: 'whiteboard', x: 880, y: 268, rot: 0 }, { type: 'notice_board', x: 600, y: 261.5, rot: 0 },
    { type: 'printer', x: 1272, y: 860, rot: 1 }, { type: 'plant', x: 1269, y: 780 },
    { type: 'plant', x: 281, y: 281 }, { type: 'plant', x: 1269, y: 281 }, { type: 'plant', x: 281, y: 919 },
    { type: 'plant', x: 760, y: 919 }, { type: 'boxes', x: 300, y: 830 }, { type: 'boxes_tall', x: 300, y: 870 },
    { type: 'chair_down', x: 706, y: 488, rot: 2 }, { type: 'papers', x: 790, y: 560 },
    { type: 'exit_sign', x: 261.5, y: 400, rot: 3 },
    ...[600, 622, 644, 670, 692, 714].map((y) => ({ type: 'filing_cabinet', x: 272, y, rot: 3 })),
    { type: 'wall_clock', x: 1100, y: 261.5, rot: 0 },
    // D83 (the reference): planters with plants between the desk blocks (low cover), more papers, a second printer
    ...planter(600, 400), ...planter(900, 400), ...planter(600, 680), ...planter(900, 680),
    { type: 'papers', x: 1000, y: 770, rot: 2 }, { type: 'papers', x: 1180, y: 470 },
    { type: 'chair_down', x: 1104, y: 596, rot: 0 },
    { type: 'printer', x: 1272, y: 330, rot: 1 },
    { type: 'water_cooler', x: 1280, y: 620 }, { type: 'air_conditioner', x: 450, y: 261.5, rot: 0 },
    { type: 'steel_bin', x: 527, y: 455 }, { type: 'steel_bin', x: 827, y: 455 }, { type: 'steel_bin', x: 1127, y: 735 },
    // --- conference
    { type: 'conf_table', x: 1550, y: 435, rot: 0 },
    { type: 'chair_meeting', x: 1480, y: 385, rot: 0 }, { type: 'chair_meeting', x: 1550, y: 385, rot: 0 },
    { type: 'chair_meeting', x: 1620, y: 385, rot: 0 }, { type: 'chair_meeting', x: 1480, y: 485, rot: 2 },
    { type: 'chair_meeting', x: 1550, y: 485, rot: 2 }, { type: 'chair_meeting', x: 1620, y: 485, rot: 2 },
    { type: 'chair_meeting', x: 1432, y: 435, rot: 3 }, { type: 'chair_meeting', x: 1668, y: 435, rot: 1 },
    { type: 'tv_wall', x: 1550, y: 261.5, rot: 0 }, { type: 'plant', x: 1331, y: 281 }, { type: 'plant', x: 1772, y: 277 },
    { type: 'wall_clock', x: 1700, y: 261.5, rot: 0 },
    { type: 'floor_lamp', x: 1330, y: 590 }, { type: 'floor_lamp', x: 1770, y: 590 }, { type: 'papers', x: 1440, y: 545, rot: 1 },
    // --- print room
    { type: 'printer', x: 1323, y: 700, rot: 3 }, { type: 'printer', x: 1323, y: 780, rot: 3 },
    { type: 'archive_shelf', x: 1660, y: 639, rot: 0 }, { type: 'archive_shelf', x: 1740, y: 639, rot: 0 },
    { type: 'boxes', x: 1650, y: 700 }, { type: 'boxes_tall', x: 1322, y: 917 },
    { type: 'boxes', x: 1760, y: 920 },
    { type: 'shredder', x: 1380, y: 642, rot: 0 }, { type: 'recycling_bin', x: 1430, y: 642 },
    // --- server room
    ...rackRow(1890, 2112, 360), ...rackRow(1890, 2112, 520), ...rackRow(1890, 1994, 680),
    { type: 'terminal', x: 2097, y: 828, rot: 2 }, { type: 'chair', x: 2097, y: 800, rot: 0 },
    { type: 'boxes', x: 1830, y: 920 },
    // D83 (the reference): cable trays over the rack rows, red alarm lights
    { type: 'cable_tray', x: 2001, y: 360, len: 240 }, { type: 'cable_tray', x: 2001, y: 520, len: 240 }, { type: 'cable_tray', x: 1942, y: 680, len: 130 },
    { type: 'alarm_light', x: 1850, y: 261.5, rot: 0 }, { type: 'alarm_light', x: 2110, y: 261.5, rot: 0 },
    { type: 'electrical', x: 1980, y: 261.5, rot: 0 },
    // --- stairwell
    { type: 'stairs', x: 175, y: 400, rot: 1 },
  ]).concat(PARKING.props), // D145: the parking (laid out by hand along the reference — no scatter)

  // D83 (the level reference): signs of the attack and wear on the floors — t: atlas decal (render3d/OfficeScene.js
  // DECAL_TILES), w × d units, r — turn (rad). Presentation only.
  decals: [
    // lobby: a body was dragged from the reception, bloody prints to the corridor, scuffs on the marble
    { t: 'bloodSmear', x: 1330, y: 1440, w: 120, d: 60, r: 0.5 }, { t: 'blood', x: 1385, y: 1478, w: 70 },
    { t: 'prints', x: 1300, y: 1250, w: 110, d: 55, r: 1.9 }, { t: 'scuff', x: 1000, y: 1520, w: 120 },
    { t: 'scuff', x: 1420, y: 1610, w: 110, r: 1.2 }, { t: 'dirt', x: 1200, y: 1660, w: 160, d: 60 },
    // corridor
    { t: 'prints', x: 1150, y: 1060, w: 120, d: 55, r: 3.3 }, { t: 'blood', x: 1720, y: 1050, w: 55, r: 2 },
    { t: 'dirt', x: 600, y: 1040, w: 200, d: 80 }, { t: 'dirt', x: 1900, y: 1030, w: 180, d: 70 },
    // open space: the fight — blood by the overturned chairs, spilled coffee
    { t: 'blood', x: 735, y: 552, w: 80, r: 0.8 }, { t: 'bloodSmear', x: 800, y: 590, w: 100, d: 50, r: -0.3 },
    { t: 'coffee', x: 480, y: 525, w: 40 }, { t: 'coffee', x: 1110, y: 760, w: 34, r: 1 }, { t: 'scuff', x: 1000, y: 600, w: 110 },
    // break room, conference, print room
    { t: 'coffee', x: 520, y: 1380, w: 46 }, { t: 'blood', x: 640, y: 1420, w: 50, r: 2.5 }, { t: 'scuff', x: 420, y: 1200, w: 90 },
    { t: 'coffee', x: 1620, y: 540, w: 36 }, { t: 'dirt', x: 1550, y: 800, w: 160, d: 90 },
    // archive: the storage floor markings
    { t: 'marking', x: 505, y: 1500, w: 300, d: 12 }, { t: 'marking', x: 505, y: 1660, w: 300, d: 12 },
    { t: 'hazard', x: 285, y: 1580, w: 150, d: 36, r: Math.PI / 2 }, { t: 'hazard', x: 715, y: 1630, w: 100, d: 36, r: Math.PI / 2 },
    // security, manager, server room
    { t: 'blood', x: 2020, y: 1240, w: 60, r: 1.4 }, { t: 'scuff', x: 1800, y: 1300, w: 100 }, { t: 'coffee', x: 2050, y: 1660, w: 30 },
    { t: 'hazard', x: 1975, y: 930, w: 90, d: 30 }, { t: 'dirt', x: 1960, y: 600, w: 200, d: 80 },
    ...PARKING.decals, // D145
  ],
  // D83: extra lights (render3d/officeLights.js kinds); the rooms' ceiling lights and the props' own glow come by themselves
  lights: [
    { x: 1850, y: 345, kind: 'red' }, { x: 2110, y: 345, kind: 'red' }, // (D181: inside the server room — the glow spilled past its walls) { x: 1960, y: 1180, kind: 'red' },
    { x: 1975, y: 920, kind: 'red', sx: 0.8, sz: 0.6 },
    ...PARKING.lights, // D145
  ],
  overlays: PARKING.overlays, paint: [...PARKING.paint, ...OFFICE_CITY.paint], // D222: the street's wear and its lines (as the terminal's road)
  // D228 (user: "beyond the fence a full black void"): the city round the block — the pavement all round, the streets,
  // the neighbours' houses (data/levels/office.city.js; render only)
  outside: 'sidewalk',
  blocks: OFFICE_CITY.blocks,
  scenery: OFFICE_CITY.scenery, // (drawn only: its street lights, its trees — render3d/Renderer3D.loadMap)

  // enemies: type (data/humans.js), post, facing (rad: 0 east, π/2 south, π west, −π/2 north), optional patrol loop
  // D161 (user, the audit: level 1 was the densest of all — 16 on the floor): 5 taken off where two shared a room or a
  // way (the break room's, the security room's patrol, the open space's standing gunman, the conference's second, the
  // server room's standing one) — 11 on the floor, a quiet way through is real
  enemies: [
    // D92 (user): the two nearest the start are gone; a guard (pistol, idle) stands right of the turnstiles
    { type: 'thug', x: 1395, y: 1172, angle: Math.PI },
    { type: 'gunman', x: 400, y: 1040, angle: 0, patrol: [[400, 1040], [1750, 1040]] },
    { type: 'thug', x: 330, y: 1580, angle: 0, patrol: [[330, 1580], [690, 1580]] },
    { type: 'heavy', x: 1990, y: 1300, angle: Math.PI, carries: null },
    // D118 (user: he searches the cabinet by the door — the hero can sneak up behind him): his back to the room, facing
    // the bookcase, going through it (usy); unaware he can be taken down silently (F)
    { type: 'thug', x: 1740, y: 1491, angle: -Math.PI / 2, busy: true }, // (D222, user: at it — off the floor lamp)
    { type: 'thug', x: 300, y: 540, angle: 0, patrol: [[300, 540], [1200, 540]] },
    // D83: going through the files (D222, user: he rummaged in the air by the window — at the filing cabinets now)
    { type: 'thug', x: 300, y: 657, angle: Math.PI, busy: true },
    { type: 'gunman', x: 600, y: 840, angle: 0, patrol: [[600, 840], [1100, 840]] },
    { type: 'thug', x: 1700, y: 330, angle: Math.PI },
    { type: 'gunman', x: 1400, y: 800, angle: 0, patrol: [[1400, 800], [1700, 800]] },
    { type: 'gunman', x: 1840, y: 450, angle: Math.PI / 2, patrol: [[1840, 440], [1840, 800]] },
    ...PARKING.enemies, // D145: the parking's night shift
  ],
  // after the drive is taken (the "turn" of the level): they come in already hunting the player
  reinforcements: {
    after: 'drive',
    enemies: [
      { type: 'gunman', x: 165, y: 345, angle: 0 },
      { type: 'gunman', x: 165, y: 455, angle: 0 },
      { type: 'heavy', x: 1200, y: 1250, angle: -Math.PI / 2 },
    ],
  },

  // D92 (user): the SMG crate is lit up and pointed at (a second arrow) until it is opened — mission mode
  pointers: [{ pickup: 'crate_smg' }],
  // D193 (user: "a crate whose gun was swapped must go, as a used one"): here a swap spends the crate — the gun let go
  // is left behind with it (elsewhere it stays in the crate to be taken back: core/MissionRun.js interact)
  swapSpendsCrate: true,
  pickups: [
    { id: 'crate_smg', kind: 'crate', item: 'smg', x: 690, y: 1585 },
    { id: 'crate_grenades', kind: 'crate', item: 'grenades', count: 2, x: 1700, y: 1662 },
    // (D128: no medkits — the wounds heal by themselves)
    // D141 (level 1, STORY_DESIGN_D133.md): the key card is in one of the security room's cabinets (a white dot over
    // each; which one — the run's seed); `h` — the dot's height
    { id: 'search_cab1', kind: 'search', task: 'keycard', x: 1672, y: 1380, h: 52 },
    { id: 'search_cab2', kind: 'search', task: 'keycard', x: 1672, y: 1404, h: 52 },
    { id: 'search_cab3', kind: 'search', task: 'keycard', x: 1758, y: 1428, h: 52 },
    { id: 'search_cab4', kind: 'search', task: 'keycard', x: 1780, y: 1428, h: 52 },
    { id: 'search_cab5', kind: 'search', task: 'keycard', x: 1802, y: 1428, h: 52 },
    { id: 'search_desk', kind: 'search', task: 'keycard', x: 2050, y: 1182, h: 46 }, // D143 (user): "in the desk or the cabinets"
    // D143 (user): the download starts at the server room's computer (E) — the old drive spot
    { id: 'server_pc', kind: 'activate', x: 2097, y: 836 },
    // D146: the alarm panels (E while the alarm rings): the parking's electrical room, the security room's east wall
    { id: 'alarm_cut_parking', kind: 'activate', task: 'alarm', label: 'hud.alarmCut', x: 1790, y: 2656 },
    { id: 'alarm_cut_security', kind: 'activate', task: 'alarm', label: 'hud.alarmCut', x: 2125, y: 1172 },
  ],
  // D146 (STORY_DESIGN_D133.md §3.2 — stealth by choice): a guard who has seen the hero calls it in after `radio` s (downed
  // before that: no alarm); then enemies come in (`group` every `every` s, at most `maxAlive` of them) from the entry
  // point farthest from the hero until the alarm is cut at a panel. Only while sneaking in (`during`): the download and
  // the escape bring their own enemies.
  alarm: {
    radio: 3, first: 6, every: [12, 18], group: [1, 2], maxAlive: 4, types: ['thug', 'gunman'],
    from: { ramp: { x: 2050, y: 2100 }, service: { x: 410, y: 1790 }, elevator: { x: 1500, y: 1080 } },
    during: ['enter', 'keycard'], dialogue: 'office.alarm', offDialogue: 'office.alarmOff',
  },

  // objectives in order; `done` — the run fact that completes it. D141 (level 1): `type` — a sub-task
  // (systems/MissionTasks.js): search — the item is in one of the task's search spots; hold — the progress runs while
  // the hero is in `zone`, its `waves` come in at fractions of it (hunting him) from `spawnPoints`; `gives` — the fact
  // set when it is done (the drive: the level's turn — the exit opens, the reinforcements come)
  objectives: [
    // D145: in through the underground parking — done on the service stairs (type 'reach': the hero in `room`)
    { id: 'enter', type: 'reach', textKey: 'obj.enter', target: [440, 2230], room: 'service_stairs', done: 'entered' },
    // D143 (user): outside the security room the marker leads to its door; inside — no marker, Lyra's hint once
    { id: 'keycard', type: 'search', textKey: 'obj.searchKeycard', target: [1900, 1150], room: 'security', dialogue: 'office.search', done: 'keycard', gives: 'keycard' },
    {
      // D143 (user): start the computer (E) → the marker goes, the per cent over the desk, Kane and Lyra talk; enemies
      // come in 1–3 at a time (trickle: first after `first` s, then every `every` s) until it is done.
      // D193 (user: "the wait is too long — more of them, sooner, Lyra's call 1 s before they show"): first 5 → 3 s,
      // every 8–13 → 6–9 s, groups 1–2 → 1–3, `maxAlive` 5 → 6 of ITS OWN men alive (it counted every enemy left on the
      // level: a hero who had sneaked past the guards waited the whole minute alone), mostly from the lift and the
      // conference room next door (the service stairs are a long run away); `call` — the dialogue `lead` s before the
      // first of them comes in
      id: 'drive', type: 'hold', textKey: 'obj.download', activate: 'server_pc', activateKey: 'obj.activate', dialogue: 'office.download',
      done: 'drive', gives: 'drive', zone: [1800, 250, 2150, 950], duration: 60,
      // D145: Lyra sees them coming "from the service entrance" — the service stairs from the parking, the lift, the far side
      spawnPoints: { elevator: { x: 1500, y: 1080 }, service: { x: 410, y: 1790 }, conference: { x: 1760, y: 300 } },
      trickle: { first: 3, every: [6, 9], group: [1, 3], types: ['thug', 'gunman', 'gunman'], from: ['elevator', 'conference', 'service', 'elevator'], maxAlive: 6, call: { dialogue: 'office.incoming', lead: 1 } },
    },
    { id: 'exit', textKey: 'obj.exit', target: 'exit' },
  ],
  exit: { rect: [110, 310, 240, 490], x: 175, y: 400 },
};

/** D85: four workstations in two rows back to back around (cx, cy); every chair at its desk's front (the screen side). */
function cluster(cx, cy, without = null) {
  const out = [];
  for (const dx of [-31, 31]) {
    out.push({ type: 'workstation', x: cx + dx, y: cy - 16, rot: 2 }, { type: 'chair', x: cx + dx, y: cy - 44, rot: 0 });
    out.push({ type: 'workstation', x: cx + dx, y: cy + 16, rot: 0 }, { type: 'chair', x: cx + dx, y: cy + 44, rot: 2 });
  }
  // D116: without [dx, dy] — the chair at that spot is the one lying on the floor nearby
  return without ? out.filter((p) => !(p.type === 'chair' && p.x === cx + without[0] && p.y === cy + without[1])) : out;
}

/** D83: a planter (north–south, low cover). */
function planter(x, y) {
  return [{ type: 'planter', x, y, rot: 1 }]; // D85: the plants are part of the planter's own art
}

/** A row of server racks facing south from x0 to x1 at y. */
function rackRow(x0, x1, y) {
  const out = [];
  let i = 0;
  for (let x = x0; x <= x1; x += 26, i++) out.push({ type: i % 3 === 1 ? 'server_rack_open' : 'server_rack', x, y, rot: 0 });
  return out;
}

/**
 * D117 (user: "a bit more chaos — nothing lined up with a ruler, the chairs especially; desks and big furniture stay"):
 * chairs and small things are set a little off their spots and turns — seeded by their position (the same every run).
 * [move ± units, turn: chairs — steps of 22.5° (their 16-turn pictures), others — ± rad]
 */
function scatterTable() { // (a function: the level data above is built before a const here would exist)
  return {
  chair: [6, 'step'], exec_chair: [4, 'step'], chair_meeting: [5, 'step'],
  steel_bin: [3, 0.4], recycling_bin: [3, 0.35], open_box: [3, 0.45], boxes: [2, 0.12], boxes_tall: [1.5, 0.08],
  plant: [0, Math.PI], water_cooler: [0, 0.5],
  };
}
function scatter(list) {
  const SCATTER = scatterTable();
  return list.map((p) => {
    const s = SCATTER[p.type];
    if (!s) return p;
    let h = (Math.imul(Math.round(p.x * 13) ^ Math.imul(Math.round(p.y * 7), 0x9e3779b1), 0x85ebca6b) >>> 0) || 1;
    const rnd = () => { h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0; return h / 4294967296; }; // 0 … 1
    const [move, turn] = s;
    const yaw = turn === 'step' ? [-1, 1, -2, 1, -1, 2, 0, 1][Math.floor(rnd() * 8)] * (Math.PI / 8) : (rnd() * 2 - 1) * turn;
    return { ...p, x: Math.round((p.x + (rnd() * 2 - 1) * move) * 10) / 10, y: Math.round((p.y + (rnd() * 2 - 1) * move) * 10) / 10, yaw };
  });
}