// KILL LIST (D78): the office location in 3D, built from level data (data/levels/office.js): floors per room with the
// user's seamless textures (NEW/Office/textures → assets/textures/office), walls per style with a dark top cap (reads
// like a floor plan from the top-down camera), glass partitions, sliding doors (one instanced mesh per door kind),
// furniture / equipment (render3d/officeProps.js) merged into one mesh per material, and soft light pools on the
// floors. Presentation only: update() reads the doors' open state; nothing here touches the simulation.
import * as THREE from '../../lib/three.module.js';
import { PropBuilder, buildProp } from './officeProps.js';
import { paintOfficeAtlas } from './officeAtlas.js';
import { cpuCanvas } from './render-guard.js';
import { PROP_TYPES, propBox } from '../data/props.js';
import { doorSwing } from '../core/LevelWorld.js'; // D216: a hinged door's side and hinge (its body's too)
import { TILE, tileUV } from './officeAtlas.js';
import { buildPropCards, hasSprite, propAtlasTexture, preloadPropAtlas } from './propSprites.js';
import { levelLights, LIGHT_KINDS, LAMP_GLOWS, WALL_WASH } from './officeLights.js';
import { CAMERA } from '../config/camera.js';
import { buildPropViews, buildTargetViews, buildFlagViews, hasView, propViewTexture, preloadPropViews, VIEW_ATLASES, loadedViewAtlases, releaseViewAtlases } from './propViews.js';
import { PROP_MODELS } from '../data/propModels.js';
import { buildCustomProps } from './confTable.js';
import { buildWorkstations } from './workstation.js';
import { buildTrees } from './trainingTree.js';
import { buildParkedCars } from './parkedCars.js'; // D199
import { buildConsoles } from './securityConsole.js';
import { buildPropModels } from './propModels3d.js';

const POOL_GAIN = 0.9;    // D83: floor pool brightness per unit of light power
const POOL_PEAK = 0.55;   // D225: the pool picture's middle, (1 − r²)² (the old gradient's 0.55 / 0.18 / 0; the soft addition gives less over a lit floor)
const WASH_GAIN = 0.75;   // D225: a wall lamp's wash on its wall per unit of light power (data/lighting.js WALL_WASH)
const NO_FLOOR_POOL = new Set(['screen', 'rack', 'vend', 'desk']); // D228: lights drawn with no floor pool (the stealth map keeps them)
// D83: floor decal kinds → atlas tiles (render3d/officeAtlas.js)
const DECAL_TILES = { blood: TILE.blood, bloodSmear: TILE.bloodSmear, coffee: TILE.coffee, scuff: TILE.scuff, hazard: TILE.hazard, marking: TILE.marking, prints: TILE.prints, dirt: TILE.dirt };


const TEX_DIR = 'assets/textures/office/';
// floor / wall material → texture file + tile size (world units per repeat)
const FLOORS = {
  marble: ['marble', 115], carpet: ['carpet', 110], tile_light: ['tile_light', 90], tile_dark: ['tile_dark', 90],
  oak: ['oak', 110], walnut: ['walnut', 110], concrete: ['concrete', 160], epoxy: ['epoxy', 160], access: ['access', 80],
  // D88: the training ground (the user's ground atlas, one texture per material, mirrored repeat)
  grass: ['training/summer_grass.webp', 150], grass_worn: ['training/trampled_grass.webp', 150],
  grass_soil: ['training/grass_soil.webp', 150], dirt: ['training/packed_dirt.webp', 150], sand: ['training/dry_sand.webp', 150],
  gravel: ['training/fine_gravel.webp', 120], yard_concrete: ['training/worn_concrete.webp', 160],
  pavers: ['training/concrete_pavers.webp', 130], rubber: ['training/rubber_tiles.webp', 110],
  asphalt: ['training/dark_asphalt.webp', 160], stony: ['training/stony_ground.webp', 150],
  // D145: Marseille (the user's seamless textures, tools/build-location-assets.py) — tile = the material's real size
  // (1 m = 30 units); created and loaded only when a level uses them (locationMat)
  parking: ['marseille/parking_concrete.webp', 120], ramp: ['marseille/grooved_ramp_concrete.webp', 60],
  road: ['marseille/road_asphalt.webp', 120], sidewalk: ['marseille/sidewalk_flagstones.webp', 72],
  deck_plate: ['marseille/steel_deck_plate.webp', 60],
  // D148: Marseille levels 2–3 — the safe flat's building, its roofs and the container terminal
  floorboards: ['marseille/worn_interior_floorboards.webp', 66], encaustic: ['marseille/patterned_encaustic_tile.webp', 48],
  terracotta: ['marseille/terracotta_checker_tile.webp', 48], bath_tile: ['marseille/small_ceramic_tile.webp', 36],
  roof: ['marseille/bitumen_flat_roof.webp', 110], planks: ['marseille/weathered_utility_planks.webp', 60],
  setts: ['marseille/granite_setts.webp', 54], quay: ['marseille/industrial_concrete_wet.webp', 150], // (D200, the audit TE-07: dark, wet, its puddles — tools/build-terminal-wet-quay.py)
  water: ['marseille/harbor_water.webp', 160], grating: ['marseille/steel_walkway_grating.webp', 40],
  // D169: Eastern Europe (NEW/eastern-europe/textures) — the plant's snow, the track bed (turned along x), its concrete
  snow: ['europe/snow_deep_soft.webp', 120], /* (D200, the audit FA-04: its ripples read as water — softened, tools/build-snow-deep-soft.py) */ snow_path: ['europe/snow_trodden.webp', 120],
  snow_concrete: ['europe/concrete_thin_snow.webp', 120], ice: ['europe/concrete_ice_patch.webp', 90],
  track_bed: ['europe/rail_bed_snowy_h.webp', 90], factory: ['europe/concrete_factory_oiled.webp', 120],
  apron: ['europe/concrete_apron_slabs.webp', 120], snow_soil: ['europe/ground_soil_snowy.webp', 120],
  ee_grating: ['europe/steel_grating.webp', 36], chequer: ['europe/steel_chequer_plate.webp', 36],
  snow_roof: ['europe/roof_flat_snowy.webp', 120],
  // D170: level 5 — Corvin's mansion: its marble hall, herringbone oak, kitchen tiles, the garage's epoxy, the garden's
  // gravel and the terrace's slabs, the conservatory's flagstones, the strong room's dark inlay, the frozen fountain
  em_marble: ['europe/marble_white_tiles.webp', 72], em_oak: ['europe/oak_herringbone.webp', 60],
  em_carpet: ['europe/carpet_runner.webp', 36], em_kitchen: ['europe/ceramic_kitchen_floor.webp', 72],
  em_epoxy: ['europe/epoxy_garage_floor.webp', 120], em_gravel: ['europe/gravel_path_snowy.webp', 120],
  em_terrace: ['europe/stone_terrace_slabs.webp', 90], em_flagstone: ['europe/stone_conservatory_flagstone.webp', 72],
  em_pavers: ['europe/stone_greenhouse_pavers.webp', 60], em_inlay: ['europe/marble_dark_inlay.webp', 36],
  // D176: Istanbul, level 6 — the bazaar's worn flagstones and tiles, the street's basalt setts, the courts' rose slabs,
  // the roofs of its halls (terracotta); the cistern's water, its stone landings, the walkways' planks and grating
  bz_flag: ['istanbul/bazaar_flagstone.webp', 96], bz_tile: ['istanbul/stone_tile_worn.webp', 72],
  bz_rose: ['istanbul/stone_slab_rose.webp', 90], cobble: ['istanbul/cobble_basalt.webp', 60],
  bz_roof: ['istanbul/roof_terracotta.webp', 54], bz_marble: ['istanbul/marble_veined.webp', 90],
  cs_water: ['istanbul/water_teal.webp', 150], cs_stone: ['istanbul/stone_tile_worn.webp', 72],
  cs_planks: ['istanbul/wood_planks_dark.webp', 54], cs_grating: ['istanbul/grating_rust.webp', 64],
  // D177: level 8 — the chase: the city's roads, the bridge's deck, the pavements, the Bosphorus, the ferry's deck
  ch_road: ['istanbul/asphalt_road.webp', 120], ch_bridge: ['istanbul/asphalt_dark.webp', 120], ch_walk: ['istanbul/paving_grey.webp', 72],
  ch_concrete: ['istanbul/concrete_light.webp', 120], ch_deck: ['istanbul/wood_planks_dark.webp', 54], ch_water: ['istanbul/water_bosphorus.webp', 160],
  // D185: level 7 — the station: the garden's cream paving, lawn and the plaza's star tiles, the hall's veined marble, the
  // offices' walnut, the corridors' marble blocks, the kitchen's worn tiles, the security room's and the yard's concrete /
  // asphalt, the radio room's dark planks
  // (D191, user: "improve level 7's textures — the roads, the walls": the garden's pale pavers, the yard's dark wet
  // flagstones — tools/build-station-textures.py)
  rs_paving: ['istanbul/station_paving.webp', 128], rs_lawn: ['istanbul/grass_lawn.webp', 120], rs_star: ['istanbul/star_tile_blue.webp', 60],
  rs_marble: ['istanbul/marble_veined.webp', 90], rs_walnut: ['istanbul/wood_walnut.webp', 66], rs_blocks: ['istanbul/marble_white_blocks.webp', 90],
  rs_tile: ['istanbul/stone_tile_worn.webp', 72], rs_concrete: ['istanbul/concrete_smooth.webp', 120], rs_asphalt: ['istanbul/station_yard.webp', 150],
  rs_planks: ['istanbul/wood_planks_dark.webp', 54],
  // D197: the Alps (levels 9–10) — the user's surfaces (NEW/Alps/textures): the villa's smoke-grey marble, the bar's black
  // marble, the auction hall's limestone, the pool deck's ivory marble, the suites' porcelain, the office's oak; the pool's
  // tiles and water; outside the snow (fresh / trodden), the plaza's stone flags, the parking's pavers, the road's asphalt
  // and slush, the garage's concrete, the rock; the lab's resin floor, the helipad's concrete
  av_marble: ['alps/marble_smoke_gray.webp', 144], av_black: ['alps/marble_black_gold.webp', 72], av_limestone: ['alps/limestone_warm_gray.webp', 108],
  av_ivory: ['alps/marble_ivory_deck.webp', 108], av_porcelain: ['alps/porcelain_warm_beige.webp', 72], av_oak: ['alps/oak_flat_panels.webp', 72],
  av_pool: ['alps/pool_water_tint.webp', 120], av_pooltile: ['alps/pool_tile_blue.webp', 36], av_snow: ['alps/snow_fresh.webp', 120],
  av_trodden: ['alps/snow_compacted.webp', 120], av_flags: ['alps/exterior_stone_flags.webp', 108], av_pavers: ['alps/parking_pavers.webp', 96],
  av_asphalt: ['alps/road_asphalt.webp', 120], av_slush: ['alps/snow_icy_slush.webp', 90], av_garage: ['alps/garage_floor_concrete.webp', 120],
  av_rock: ['alps/alpine_rock.webp', 120], av_gravel: ['alps/crushed_gravel.webp', 60], av_lab: ['alps/lab_floor_gray.webp', 108],
  av_helipad: ['alps/helipad_concrete.webp', 120], av_grating: ['alps/steel_slot_grating.webp', 36], av_steel: ['alps/brushed_stainless_steel.webp', 36],
  // D212: the oil platform "Triton" (levels 11–12) — the user's surfaces (NEW/Oil platform/textures): the catwalks' bar
  // grating, the stairs' ribbed tread, the landings' checker plate, the decks' graphite plate, the generator hall's
  // floor panels, the living block's sealed floor and the gym's rubber tiles, the helipad's non-skid coat and its white
  // paint, the sea and its foam
  tp_grating: ['platform/triton_steel_bar_grating.webp', 30], tp_tread: ['platform/triton_ribbed_steel_tread.webp', 30],
  tp_checker: ['platform/triton_steel_checker_plate.webp', 60], tp_deck: ['platform/triton_exterior_deck_plate.webp', 60],
  tp_genfloor: ['platform/triton_generator_floor.webp', 60], tp_quarters: ['platform/triton_quarters_floor.webp', 120],
  tp_gym: ['platform/triton_gym_rubber_tile.webp', 30], tp_helipad: ['platform/triton_helipad_nonskid.webp', 120],
  tp_white: ['platform/triton_helipad_white_paint.webp', 60], tp_sea: ['platform/triton_open_seawater.webp', 240],
  tp_foam: ['platform/triton_sea_foam.webp', 120], tp_yellow: ['platform/triton_safety_yellow_paint.webp', 30],
  // D213: Skerry lighthouse (level 13) — the island's basalt gravel and flat bedrock, the tower's paved apron, the
  // landing's concrete, the lamp room's boards, the gallery's tread plate, moss; the sea and its surf
  sk_gravel: ['lighthouse/skerry_gravel_compacted.webp', 60], sk_bedrock: ['lighthouse/skerry_basalt_flat.webp', 90],
  sk_paving: ['lighthouse/skerry_stone_paving.webp', 120], sk_concrete: ['lighthouse/skerry_concrete_marine.webp', 90],
  sk_wood: ['lighthouse/skerry_wood_floorboards.webp', 72], sk_tread: ['lighthouse/skerry_steel_tread_plate.webp', 30],
  sk_moss: ['lighthouse/skerry_algae_moss.webp', 45], sk_basalt: ['lighthouse/skerry_basalt_fractured.webp', 120],
  sk_sea: ['lighthouse/skerry_sea_open_water.webp', 360], sk_surf: ['lighthouse/skerry_sea_surf_foam.webp', 240],
};
const WALLS = {
  ext: ['concrete_blue', 130], int: ['plaster_cool', 110], warm: ['plaster_warm', 110], acoustic: ['acoustic', 80],
  steel: ['steel_panels', 90], walnut: ['walnut_panels', 100],
  yard: ['training/smooth_concrete.webp', 110], // D88: the training yards' low concrete walls
  // D145: Marseille — the parking's cladding and its cast concrete
  cladding: ['marseille/charcoal_cladding.webp', 72], formwork: ['marseille/formwork_concrete.webp', 90],
  painted_steel: ['marseille/painted_industrial_steel.webp', 60],
  // D148: the old building's plaster and stone, the courtyard's brick, the roofs' parapets, the dispatcher's brick
  // office, the ship's bulwark
  plaster: ['marseille/peeling_lime_plaster.webp', 96], limestone: ['marseille/dressed_limestone.webp', 90],
  brick: ['marseille/weathered_red_brick.webp', 72], parapet: ['marseille/dressed_limestone.webp', 90],
  bulwark: ['marseille/painted_industrial_steel.webp', 60],
  tiles: ['marseille/terracotta_barrel_roof_tile.webp', 60], // D149: the neighbours' gable roofs
  crane: ['marseille/crane_steel.webp', 60], // D168: the gantry crane's painted steel (tools/build-crane-steel.py)
  // D169: Eastern Europe — the plant's brick, corrugated sheds, the concrete fence, the rough foundations
  factory_brick: ['europe/brick_factory_red_brown.webp', 60], corrugated: ['europe/steel_corrugated.webp', 60],
  concrete_fence: ['europe/concrete_fence_panel.webp', 90], masonry: ['europe/masonry_rough_foundation.webp', 60],
  snow_roof: ['europe/roof_flat_snowy.webp', 120],
  // D170: the mansion — its ashlar front, the dark panelling inside, the garage's concrete, the grand stair's marble
  ashlar: ['europe/limestone_facade_ashlar.webp', 90], panelling: ['europe/wood_dark_panelling.webp', 60],
  wallpaper: ['europe/wallpaper_classic.webp', 36], garage_wall: ['europe/concrete_garage_wall.webp', 90],
  em_marble: ['europe/marble_white_tiles.webp', 72],
  // D176: Istanbul — the bazaar's ashlar and its street's ochre stucco, the cistern's old stone, the walkways' sides
  bz_ashlar: ['istanbul/limestone_ashlar.webp', 90], bz_stucco: ['istanbul/stucco_ochre.webp', 96],
  bz_brick: ['istanbul/brick_ottoman.webp', 60], cistern: ['istanbul/cistern_stone.webp', 90],
  cs_wood: ['istanbul/wood_planks_dark.webp', 54], cs_steel: ['istanbul/grating_rust.webp', 36],
  bz_tiles: ['istanbul/roof_terracotta.webp', 48], // (D176: the halls' gable roofs)
  // D177: the chase's city — white and cream stucco houses, the kerbs, the quay, the bridge's concrete, the ferry's hull
  ch_plaster: ['istanbul/plaster_white.webp', 96], ch_ochre: ['istanbul/stucco_cream.webp', 96], ch_kerb: ['istanbul/kerb_stone_grey.webp', 60],
  ch_quay: ['istanbul/stone_wall_grey.webp', 90], ch_concrete: ['istanbul/concrete_smooth.webp', 120], ch_ferry: ['istanbul/plaster_white.webp', 60],
  // D181 (the audit: the chase's houses were blank boxes): facades with the shuttered windows (tools/build-chase-facades.py)
  ch_facade_w: ['istanbul/facade_white.webp', 192], ch_facade_c: ['istanbul/facade_cream.webp', 192], ch_facade_o: ['istanbul/facade_ochre.webp', 192],
  // D185: the station — its marble front, the lime plaster inside, the chief's floor's cream stucco, the yard's grey stone,
  // the garden's ashlar wall, the yard's low back wall (its fence on it: props)
  // D191 (user: "remodel / improve level 7's walls" — as the references draw them): warm limestone on a darker plinth
  // with the blue tiles' band under the cornice (a tile = the wall's 96: the plinth at its foot, the band at its top);
  // the rooms' plaster over a tiled dado, the chief's floor's stucco over walnut panelling; the garden's low wall — tile
  // panels between stone stiles under its coping (the picture's bottom half: 44 of 88, 54 of 108); the building's back
  // over the yard — its barred lit windows (150 a tile) — tools/build-station-textures.py
  rs_marble: ['istanbul/station_wall.webp', 96], rs_plaster: ['istanbul/station_plaster.webp', 96], rs_stucco: ['istanbul/station_stucco.webp', 96],
  rs_stone: ['istanbul/station_wall.webp', 96], rs_garden: ['istanbul/station_garden_wall.webp', 88], rs_low: ['istanbul/station_garden_wall.webp', 108],
  rs_back: ['istanbul/station_back.webp', 150],
  // D197: the Alps — the villa's cast concrete and its oak slats, the rock, the lab's off-white and graphite panels; the
  // fire's soot-darkened concrete and charred oak (level 10)
  av_concrete: ['alps/formed_wall_concrete.webp', 108], av_oak: ['alps/oak_slatted_cladding.webp', 72], av_facade: ['alps/formed_wall_concrete.webp', 108],
  av_rock: ['alps/alpine_rock.webp', 120], av_labwhite: ['alps/lab_wall_off_white.webp', 72], av_labdark: ['alps/lab_wall_graphite.webp', 72],
  av_rockface: ['alps/rock_face_snowy.webp', 120], // D200 (user: the villa's rocks read as walls / tables): a cliff face, snow on its ledges (tools/build-alps-rock-face.py)
  av_soot: ['alps/concrete_soot_darkened.webp', 108], av_charred: ['alps/oak_slats_charred.webp', 72], av_steel: ['alps/brushed_stainless_steel.webp', 36],
  // D212: the platform — the generator hall's and the stair hut's corrugated cladding, the living block's off-white
  // bulkheads, the legs' corroded steel, the frames' blue-grey structural steel
  tp_cladding: ['platform/triton_corrugated_cladding.webp', 60], tp_bulkhead: ['platform/triton_cabin_bulkhead.webp', 72],
  tp_corroded: ['platform/triton_corroded_steel.webp', 60], tp_steel: ['platform/triton_structural_steel.webp', 60],
  // D213: Skerry — the rocks' fractured basalt, the tower's peeling white stone, the shelter's concrete, rusted and white
  // steel, brass, the dome's bronze
  sk_basalt: ['lighthouse/skerry_basalt_fractured.webp', 120], sk_whitestone: ['lighthouse/skerry_stone_white_painted.webp', 90],
  sk_concrete: ['lighthouse/skerry_concrete_marine.webp', 90], sk_rust: ['lighthouse/skerry_steel_rusted.webp', 45],
  sk_whitesteel: ['lighthouse/skerry_steel_white_painted.webp', 45], sk_brass: ['lighthouse/skerry_brass_aged.webp', 30],
  sk_bronze: ['lighthouse/skerry_bronze_weathered.webp', 60],
};
/** D145: a texture of a story location — made on demand (its level only), not with the start-up set. */
const isLocationTex = (file) => file.startsWith('marseille/') || file.startsWith('europe/') || file.startsWith('istanbul/') || file.startsWith('alps/') || file.startsWith('platform/') || file.startsWith('lighthouse/'); // (D212: the platform; D213: Skerry) // (D169: Eastern Europe; D176: Istanbul; D197: the Alps)
/** D88: wall styles drawn as a row of the user's sprites instead of a box (collision: data in core/LevelWorld.js). */
const SPRITE_WALLS = { fence: 'mesh_fence', rail: 'guard_rail', banister: 'mf_balustrade' }; // D148: rail — the roofs' / the watch platform's railing; D149: banister — the stairs' wooden balustrade
/** D148: low walls — the roofs' parapets, the quay's edge, the ship's bulwark — stand this tall; the rest H. */
const WALL_H = { parapet: 30, bulwark: 34, rs_low: 54, rs_garden: 44 }; // (D185: the station yard's low back wall — its fence on top; the garden's wall under its piers and lanterns)
/** D148: an edge that is never drawn — a roof's drop, the water's edge (it only stops walkers: core/LevelWorld.js). */
const HIDDEN_WALLS = new Set(['edge', 'cfence', 'balustrade', 'ironfence']); // (D170: the mansion's terrace balustrade / garden railing — drawn by their props) // (D169: cfence — the plant's concrete fence: a solid wall drawn by its panels, data/props ee_fence)

/** D176: wall styles capped in pale stone (outdoor walls — the bazaar, the cistern; the dark cap is the indoor plan's). */
const STONE_CAPS = new Set(['bz_ashlar', 'bz_stucco', 'bz_brick', 'cistern', 'ch_plaster', 'ch_ochre', 'ch_quay', 'rs_marble', 'rs_stone', 'rs_garden', 'rs_low', 'rs_plaster', 'rs_stucco', 'rs_back', 'av_concrete', 'av_oak', 'av_facade', 'av_rock', 'av_rockface']); // (D197: the Alps'; D185: the station's; D191: its rooms' walls too — pale stone tops as the references, not black bars)

/** D191: wall styles built with a plinth and a coping (the station's dressed stone); the plinth — this part of the wall's height. */
const MOULDED = new Set(['rs_marble', 'rs_stone', 'rs_garden', 'rs_low']);
const MOULDED_PLINTH = 0.14;

/** D191: the station's walls' tops — coping slabs (the picture: four courses, each one wall wide). */
const CAP_SLABS = 'istanbul/station_cap.webp', CAP_TILE = 80;
/** The top of a wall piece [a, b] along its line, `hw` to each side: one course of the slabs' picture, laid along the wall. */
function capRect(horiz, a, b, line, hw, y) {
  const g = floorRect(horiz ? a : line - hw, horiz ? line - hw : a, horiz ? b : line + hw, horiz ? line + hw : b, 1, y);
  const p = g.attributes.position, uv = g.attributes.uv, row = Math.abs(Math.round(line / 20)) % 4;
  for (let i = 0; i < p.count; i++) {
    const along = horiz ? p.getX(i) : p.getZ(i), across = horiz ? p.getZ(i) : p.getX(i);
    uv.setXY(i, along / CAP_TILE, (row + 0.02 + 0.96 * ((across - line) / (2 * hw) + 0.5)) / 4);
  }
  return g;
}

/** D148: the ground height of a point in a zone (a raised platform: `elev`; a stair: `steps` rising along its axis). */
export function zoneElev(z, x, y) {
  if (!z) return 0;
  const s = z.steps;
  if (!s) return z.elev || 0;
  const [x0, y0, x1, y1] = z.rect;
  const k = s.axis === 'x' ? (x - x0) / (x1 - x0 || 1) : (y - y0) / (y1 - y0 || 1);
  return s.from + (s.to - s.from) * Math.max(0, Math.min(1, k));
}

/** D224: a floor's top at a point — a stair's tread there (buildSteps: each step's top is its higher end), else its elev. */
function treadAt(z, x, y) {
  const s = z.steps;
  if (!s) return z.elev || 0;
  const n = s.n || 6, [x0, y0, x1, y1] = z.rect, t = s.axis === 'x' ? (x - x0) / (x1 - x0 || 1) : (y - y0) / (y1 - y0 || 1);
  const i = Math.min(n - 1, Math.max(0, Math.floor(t * n)));
  return s.from + ((s.to - s.from) * (i + 0.5)) / n + Math.abs(s.to - s.from) / n / 2;
}

/**
 * D224 (the lighting audit L6: a lamp over a raised walkway, a stair, a sunk street lit the ground at 0 — its pool hidden
 * under the floor or hanging in the air): the pieces of a light's floor pool `{ x0, z0, x1, z1, y, k, u0, u1, v0, v1 }`
 * (k: its strength — a raised grating's weaker). A
 * pool over floors of other heights is cut along their edges (and a stair's steps); each piece lies on its floor — the
 * first zone of its middle, as the simulation's (LevelWorld.zoneAt) — and keeps its part of the pool's picture (u / v;
 * v0 at its north edge). A piece over no zone (under a wall) lies at the ground, or on the light's own floor when that
 * is sunk below it; a sunk lamp's light does not climb to a floor over 60 above its own (the flat's neon on its sunk
 * street lit the room behind the façade 180 up). A pool over floors all at 0 — one piece, as before. Render only (the
 * stealth light map is 2D).
 */
export function poolPieces(level, l) {
  const R = LIGHT_KINDS[l.kind].radius, hw = R * l.sx, hd = R * l.sz;
  const px0 = l.x - hw, px1 = l.x + hw, pz0 = l.z - hd, pz1 = l.z + hd;
  const zones = level.zones.filter((z) => { const r = z.rect; return r[0] < px1 && r[2] > px0 && r[1] < pz1 && r[3] > pz0; });
  if (!zones.some((z) => z.elev || z.steps)) return [{ x0: px0, z0: pz0, x1: px1, z1: pz1, y: 0.35, k: 1, u0: 0, u1: 1, v0: 1, v1: 0 }];
  const xs = new Set([px0, px1]), zs = new Set([pz0, pz1]);
  const cut = (set, v, a, b) => { if (v > a && v < b) set.add(v); };
  for (const z of zones) {
    const r = z.rect;
    cut(xs, r[0], px0, px1); cut(xs, r[2], px0, px1); cut(zs, r[1], pz0, pz1); cut(zs, r[3], pz0, pz1);
    const s = z.steps, n = s ? s.n || 6 : 0;
    for (let i = 1; i < n; i++) {
      if (s.axis === 'x') cut(xs, r[0] + ((r[2] - r[0]) * i) / n, px0, px1);
      else cut(zs, r[1] + ((r[3] - r[1]) * i) / n, pz0, pz1);
    }
  }
  const at = (x, y) => zones.find((z) => { const r = z.rect; return x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3]; });
  const own = at(l.x, l.z), rest = Math.min(0, own ? zoneElev(own, l.x, l.z) : 0);
  const X = [...xs].sort((a, b) => a - b), Z = [...zs].sort((a, b) => a - b), out = [];
  for (let i = 0; i + 1 < X.length; i++) for (let j = 0; j + 1 < Z.length; j++) {
    const x0 = X[i], x1 = X[i + 1], z0 = Z[j], z1 = Z[j + 1], z = at((x0 + x1) / 2, (z0 + z1) / 2);
    const y = z ? treadAt(z, (x0 + x1) / 2, (z0 + z1) / 2) : rest;
    if (rest < 0 && y > rest + 60) continue;
    // (a raised grating — its dark holes painted: the full pool lifted them as its bars, the pattern gone — a weaker one)
    const k = z && (z.elev || z.steps) && /grating/.test(z.floor || '') ? 0.45 : 1;
    out.push({ x0, z0, x1, z1, y: y + 0.35, k,
      u0: (x0 - px0) / (2 * hw), u1: (x1 - px0) / (2 * hw), v0: 1 - (z0 - pz0) / (2 * hd), v1: 1 - (z1 - pz0) / (2 * hd) });
  }
  return out;
}

// D229 (the lighting audit E4): the octagon round a pool's circle in its picture's (u, v) — the picture is nothing past the
// circle, the square's corners (17 % of its pixels, 2–3 pools deep in a lit room) drew nothing at a cost
const OCT_D = 0.5 - 0.5 * (Math.SQRT2 - 1); // (its slanted sides touch the circle)
const POOL_OCT = [[1, OCT_D], [1, 1 - OCT_D], [1 - OCT_D, 1], [OCT_D, 1], [0, 1 - OCT_D], [0, OCT_D], [OCT_D, 0], [1 - OCT_D, 0]];
/** Sutherland–Hodgman: the polygon's part on the side of u[axis] = at given by sign (+1: ≥, −1: ≤). */
function clipPoly(poly, axis, at, sign) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], da = (a[axis] - at) * sign, db = (b[axis] - at) * sign;
    if (da >= 0) out.push(a);
    if ((da >= 0) !== (db >= 0)) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  return out;
}
/**
 * D229: a pool piece (poolPieces) as the part of the octagon inside it — a fan of triangles facing up (position, normal,
 * uv; non-indexed, as merge wants), or null where the piece lies in the empty corner.
 */
export function poolGeometry(p) {
  let poly = POOL_OCT;
  poly = clipPoly(poly, 0, Math.min(p.u0, p.u1), 1); poly = clipPoly(poly, 0, Math.max(p.u0, p.u1), -1);
  poly = clipPoly(poly, 1, Math.min(p.v0, p.v1), 1); poly = clipPoly(poly, 1, Math.max(p.v0, p.v1), -1);
  if (poly.length < 3) return null;
  const X = (u) => p.x0 + ((u - p.u0) / (p.u1 - p.u0)) * (p.x1 - p.x0), Z = (v) => p.z0 + ((v - p.v0) / (p.v1 - p.v0)) * (p.z1 - p.z0);
  // facing up: counter-clockwise seen from above (the uv's v runs against z — the order flips with it)
  const [a, b, c] = poly, cy = (Z(b[1]) - Z(a[1])) * (X(c[0]) - X(a[0])) - (X(b[0]) - X(a[0])) * (Z(c[1]) - Z(a[1]));
  if (cy < 0) poly = poly.slice().reverse();
  const n = (poly.length - 2) * 3, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  let k = 0;
  for (let i = 1; i + 1 < poly.length; i++) for (const q of [poly[0], poly[i], poly[i + 1]]) {
    pos[k * 3] = X(q[0]); pos[k * 3 + 1] = p.y; pos[k * 3 + 2] = Z(q[1]); nor[k * 3 + 1] = 1;
    uv[k * 2] = q[0]; uv[k * 2 + 1] = q[1];
    k++;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

/**
 * D225 (the lighting audit L7: a sconce lit the floor, never its own wall): where a wall lamp's wash lies —
 * `{ x, z, ry, a0, a1, y0, y1, u0, u1, v0, v1 }`: a plane just off the wall face, turned (ry) to the lamp's front; a0…a1
 * along the wall, y0…y1 up it; its part of the pools' picture (u along its local x, v up) — or null. The wall: a drawn
 * solid one (not glass, a fence, an edge) whose face is within 5 of where the lamp says (data/lighting.js WALL_WASH
 * `back`); the wash cut to that wall's piece (no light hanging in a doorway), to the room in front of it (none through
 * a partition into the next room) and to the wall's height.
 */
export function wallWash(level, p, [back, at, wide, tall]) {
  if (p.yaw) return null;
  const rot = (p.rot | 0) & 3, fx = [0, -1, 0, 1][rot], fz = [1, 0, -1, 0][rot], horiz = fz !== 0, out = horiz ? fz : fx;
  const T = level.wallThickness || 20, along = horiz ? p.x : p.y, faceAt = horiz ? p.y + fz * back : p.x + fx * back;
  let w = null, face = 0;
  for (const q of level.walls || []) {
    if ((q.y0 === q.y1) !== horiz || q.style === 'glass' || HIDDEN_WALLS.has(q.style) || SPRITE_WALLS[q.style]) continue;
    const lo = horiz ? Math.min(q.x0, q.x1) : Math.min(q.y0, q.y1), hi = horiz ? Math.max(q.x0, q.x1) : Math.max(q.y0, q.y1);
    if (along <= lo || along >= hi) continue;
    const f = (horiz ? q.y0 : q.x0) + (out * (q.thick || T)) / 2;
    if (Math.abs(f - faceAt) < 5) { w = q; face = f; break; } // (the flat's sconces stand 3.2 off their thin walls)
  }
  if (!w) return null;
  const piece = drawPieces(level, w, T / 2).find(([a, b]) => along > a && along < b);
  if (!piece) return null;
  let [lo, hi] = piece;
  const zx = horiz ? p.x : face + out * 10, zy = horiz ? face + out * 10 : p.y;
  const room = level.zones.find((z) => { const r = z.rect; return zx >= r[0] && zx <= r[2] && zy >= r[1] && zy <= r[3]; });
  if (room) { lo = Math.max(lo, horiz ? room.rect[0] : room.rect[1]); hi = Math.min(hi, horiz ? room.rect[2] : room.rect[3]); }
  const c = (p.elev || 0) + at, EL = w.elev || 0, WH = WALL_H[w.style] || level.wallHeight;
  const a0 = Math.max(lo, along - wide / 2), a1 = Math.min(hi, along + wide / 2);
  const y0 = Math.max(EL + 0.5, c - tall / 2), y1 = Math.min(EL + WH - 0.5, c + tall / 2);
  if (a1 - a0 < 6 || y1 - y0 < 6) return null;
  // (turned to face its front, the plane's local +x runs along +x / +z for a lamp facing south / west, back for north / east)
  const s = rot <= 1 ? 1 : -1, ua = (v) => (v - (along - wide / 2)) / wide, mid = (a0 + a1) / 2, off = face + out * 0.25;
  return {
    x: horiz ? mid : off, z: horiz ? off : mid, ry: Math.atan2(fx, fz), a0, a1, y0, y1,
    u0: ua(s > 0 ? a0 : a1), u1: ua(s > 0 ? a1 : a0), v0: (y0 - (c - tall / 2)) / tall, v1: (y1 - (c - tall / 2)) / tall,
  };
}
// plain colours with a sheen (merged into the vcShiny mesh); the rest of COLORS are dull (vc mesh)
const SHINY = { leather: 0x34373d, cushion: 0x41444a, chrome: 0xbfc5cc, black: 0x17191d, metal: 0x7f858d, metalDark: 0x2c3037, stone: 0x36373c, alu: 0xaeb5bd }; // (D173: alu — the glass walls' frames)
const COLORS = {
  metalDark: 0x2a2e35, metal: 0x7f858d, chrome: 0xc4c9d0, black: 0x16181c, leather: 0x26282c, fabric: 0x4f555e,
  paint: 0xb9bcb8, // D162: road paint (a worn white)
  white: 0xe4e2dd, cream: 0xd6cdbe, stone: 0x36373c, pot: 0x8c8c88, soil: 0x3a2a1c, plant: 0x2c6629, plantLight: 0x4b8a35,
  cardboard: 0xb08559, tape: 0xd4c39a, red: 0xae2a22, binder: 0x2c4b76, baseboard: 0x26282c,
  yellow: 0x9c7420, cable: 0x2a5aa8, // D83 cable trays
  outside: 0x0c0f14, // D148: the dark surroundings join the vc mesh (one draw call less)
  craneHouse: 0x6f8fa3, // D168: the crane's machinery house (blue-grey panels, as the user's art)
  hullRed: 0x7a3a2c, navy: 0x1d2a3c, safety: 0xc4962c, // D200: the motorboat's antifouling and boot stripe; the access tower's safety yellow
  iznik: 0x2b6aa6, iznikTeal: 0x2f8f8a, // D200: the bazaar gate's tile band
  paleStone: 0xb3aea4, ice: 0xbcd8e8, iceDeep: 0x7ea6be, ironDark: 0x23262b, pavers: 0x8d887d, // D200: the mansion's fountain (stone, ice) and greenhouse (iron, pavers)
  machine: 0x4a6c5e, machineDark: 0x2c3e38, signalGreen: 0x3fbf5a, // D200: the plant's machine-green paint, its darker frames; a stack light's green
  casing: 0x4a2c1a, skirting: 0x3a2618, // D203: the doorways' wooden casings, the rooms' skirting boards (a building's inside)
  walnutDark: 0x3e2618, walnutLight: 0x6e4529, brass: 0xb08a3a, velvet: 0x5a1622, // D205: the auction's set
  wallTopIn: 0x6a5440, wallTopInLight: 0x8a8884, // D205: a building's rooms — the walls' tops warm dark / light grey, not black slabs
  rustSteel: 0x6e655c, rustDark: 0x403a35, // D212: the platform's legs and braces — weathered structural steel, its darker flanges
  // D216: the steel frames (the bulkheads' joints, the doorways), the walls' tops in a steel-framed block, a light steel
  // frame (the lab's); the crew doors' leaf, its window, its handle; a ceiling's deck plate and its rim
  frameSteel: 0x2a3442, wallTopInSteel: 0x2d3746, frameWhite: 0xd9dcdb, crewLeaf: 0xc8cac4, crewWindow: 0x1d2631, crewHandle: 0x8b9097,
  ceilingDeck: 0x323a44, ceilingRim: 0x232a33,
};
// D148: unlit plain colours (lamp shades, light strips, alarm lamps) — one vertex-coloured unlit mesh
const UNLIT = { lampShade: 0xffd9a0, alarm: 0xff3a2a, lightstrip: 0xffdcaa, screenGlow: 0xc9d6ea }; // (D205: a lit screen)

const texCache = new Map();
/** Loads (once) a repeating sRGB texture of the office set. */
// D88: 'training/x.webp' — a training-ground texture (assets/textures/training), repeated mirrored (atlas README)
const texUrl = (name) => (name.includes('/') ? `assets/textures/${name}` : `${TEX_DIR}${name}.png`);
// (D172: the training ground's natural grounds made seamless too — tools/build-training-assets.py; its regular ones mirrored)
const TRAINING_MIRRORED = new Set(['training/concrete_pavers.webp', 'training/rubber_tiles.webp', 'training/blue_mat.webp', 'training/smooth_concrete.webp']);
const texWrap = (name) => (TRAINING_MIRRORED.has(name) ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping); // (D145: Marseille's are seamless)

function officeTexture(name, aniso) {
  let t = texCache.get(name);
  if (!t) {
    t = new THREE.TextureLoader().load(texUrl(name));
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = texWrap(name);
    texCache.set(name, t);
  }
  if (aniso && t.anisotropy !== aniso) { t.anisotropy = aniso; if (t.image) t.needsUpdate = true; }
  return t;
}

/** D186: a scene texture by its name ('istanbul/road_city.webp') — the same cache (the chase's road). */
export const sceneTexture = (name, aniso) => officeTexture(name, aniso);

/** Resolves when every office texture has loaded (or failed — a missing file must not block the game). */
export function preloadOfficeTextures() {
  const names = new Set([...Object.values(FLOORS), ...Object.values(WALLS)].map((e) => e[0]).filter((n) => !isLocationTex(n)));
  return Promise.all([preloadPropAtlas(), preloadPropViews(), ...[...names].map((n) => new Promise((res) => {
    const t = new THREE.TextureLoader().load(texUrl(n), () => res(), undefined, () => res());
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = texWrap(n);
    texCache.set(n, t);
  }))]);
}

let sharedMats = null;
/** Materials shared by every office scene (game, menu backdrop, previews). */
export function officeMaterials(aniso = 4) {
  if (sharedMats) return sharedMats;
  const m = {};
  for (const [k, c] of Object.entries(COLORS)) m[k] = new THREE.MeshLambertMaterial({ color: c });
  // a little sheen where the catalogue shows it (leather, chrome, plastic, metal)
  const shiny = (c, spec, sh) => new THREE.MeshPhongMaterial({ color: c, specular: spec, shininess: sh });
  m.leather = shiny(0x34373d, 0x3a3a3a, 28);
  m.cushion = shiny(0x41444a, 0x3a3a3a, 22);
  m.chrome = shiny(0xbfc5cc, 0x9a9a9a, 70);
  m.black = shiny(0x17191d, 0x2a2a2a, 40);
  m.metal = shiny(0x7f858d, 0x444444, 30);
  m.metalDark = shiny(0x2c3037, 0x2a2a2a, 30);
  m.stone = shiny(0x36373c, 0x555555, 60);
  // the plain-colour furniture parts are merged into two vertex-coloured meshes (dull / with a sheen): 2 draw calls
  m.vc = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.vcShiny = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x333333, shininess: 34 });
  m.vcUnlit = new THREE.MeshBasicMaterial({ vertexColors: true }); // D148
  m.wood = new THREE.MeshLambertMaterial({ map: officeTexture('oak', aniso) });
  m.walnut = new THREE.MeshLambertMaterial({ map: officeTexture('walnut', aniso) });
  m.concrete = new THREE.MeshLambertMaterial({ map: officeTexture('concrete', aniso) });
  m.glass = new THREE.MeshLambertMaterial({ color: 0xa9d2e6, transparent: true, opacity: 0.26, depthWrite: false });
  m.lightstrip = new THREE.MeshBasicMaterial({ color: 0xffdcaa });
  const atlas = new THREE.CanvasTexture(paintOfficeAtlas());
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.anisotropy = aniso;
  m.screen = new THREE.MeshBasicMaterial({ map: atlas });
  m.decal = new THREE.MeshLambertMaterial({ map: atlas, alphaTest: 0.4 });
  m.wallTop = new THREE.MeshLambertMaterial({ color: 0x1b1e23 });
  m.wallTopLight = new THREE.MeshLambertMaterial({ color: 0x9a978f }); // D88: the training yards' concrete caps
  m.wallTopStone = new THREE.MeshLambertMaterial({ color: 0xb59c7c }); // D176 (the audit: black bands round every roof): Istanbul's walls' pale stone caps
  // D79: rugs (atlas), soft contact shadows under furniture and along the walls
  m.rug = new THREE.MeshLambertMaterial({ map: atlas, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const soft = (paint) => { const c = cpuCanvas(128, 128); paint(c.g); const t = new THREE.CanvasTexture(c.canvas); return t; };
  // alpha masks: white on black (alphaMap reads the green channel)
  const aoBox = soft((g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 24; i++) { g.fillStyle = 'rgba(255,255,255,0.075)'; const k = i * 2.4; roundRect(g, k, k, 128 - 2 * k, 128 - 2 * k, 26 - i); } });
  const aoEdge = soft((g) => { const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#e6e6e6'); gr.addColorStop(0.35, '#595959'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
  m.aoBox = new THREE.MeshBasicMaterial({ alphaMap: aoBox, color: 0x000000, transparent: true, opacity: 0.62, depthWrite: false });
  m.aoEdge = new THREE.MeshBasicMaterial({ alphaMap: aoEdge, color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false });
  for (const [k, [file]] of Object.entries(FLOORS)) if (!isLocationTex(file)) m[`floor_${k}`] = new THREE.MeshLambertMaterial({ map: officeTexture(file, aniso) });
  for (const [k, [file]] of Object.entries(WALLS)) if (!isLocationTex(file)) m[`wall_${k}`] = new THREE.MeshLambertMaterial({ map: officeTexture(file, aniso) });
  m.outside = new THREE.MeshLambertMaterial({ color: 0x0c0f14 });
  // soft light pools (ceiling lights seen on the floor). D225 (the lighting audit L5): the falloff (1 − r²)² — the stealth
  // light map's own (data/lighting.js lightAt: where the picture is lit, the guards see the hero lit), drawn per texel
  // (the three stops of a canvas gradient left a kink and 8-bit steps); its peak keeps the old pool's light in all
  const PN = 256, { canvas, g } = cpuCanvas(PN, PN), img = g.createImageData(PN, PN);
  for (let y = 0; y < PN; y++) for (let x = 0; x < PN; x++) {
    const dx = (2 * x + 1) / PN - 1, dy = (2 * y + 1) / PN - 1, t = Math.min(1, dx * dx + dy * dy), i = (y * PN + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
    img.data[i + 3] = Math.round(255 * POOL_PEAK * (1 - t) * (1 - t));
  }
  g.putImageData(img, 0, 0);
  const pool = new THREE.CanvasTexture(canvas);
  // D83: every light's pool carries its own colour / strength (vertex colours, render3d/officeLights.js)
  // D225 (user, the audit's option B: "soft addition"): src + dst·(1 − src) — one lamp as before, but where pools overlap
  // (or over a lit floor) each adds less: no white patches; dithered — no bands on the dark floors
  m.lightPool = new THREE.MeshBasicMaterial({
    map: pool, vertexColors: true, transparent: true, depthWrite: false, dithering: true, premultipliedAlpha: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor,
  });
  m.lampShade = new THREE.MeshBasicMaterial({ color: 0xffd9a0 });
  m.alarm = new THREE.MeshBasicMaterial({ color: 0xff3a2a });
  // D83: floor decals (blood, stains, scuffs, floor markings) — soft edges over the floor, under everything else
  m.stain = new THREE.MeshLambertMaterial({ map: atlas, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  // door leaves
  m.door_wood = m.walnut; m.door_metal = m.metal; m.door_secure = new THREE.MeshLambertMaterial({ color: 0x3b4048 }); m.door_glass = m.glass;
  // D88: the training ground's mesh gates — the user's gate picture on a thin leaf (alpha cut)
  m.door_gate = new THREE.MeshLambertMaterial({ color: 0x5d6168 });
  m.lockLight = new THREE.MeshBasicMaterial({ color: 0xffffff });
  // D81: the user's furniture sprites (pre-lit art: unlit, a touch darker to sit in the night office) and the
  // invisible material of their shadow casters
  // D83: lit by the baked lights near them (vertex colours: the night ambient + the lamps / screens around)
  m.propCards = sharpened(new THREE.MeshBasicMaterial({ map: propAtlasTexture(aniso), vertexColors: true, transparent: true, alphaTest: 0.04, depthWrite: true, side: THREE.DoubleSide }));
  m.shadowOnly = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  // D85: the furniture view boxes (the user's 5-view sheets): lit, cut out by alpha, both sides in the shadow map
  m.propViews = sharpened(new THREE.MeshLambertMaterial({ map: propViewTexture(aniso), vertexColors: true, alphaTest: 0.5, shadowSide: THREE.DoubleSide, side: THREE.DoubleSide })); // D93: outline walls seen through the gaps
  m.propViewsTraining = sharpened(new THREE.MeshLambertMaterial({ map: propViewTexture(aniso, 'training'), vertexColors: true, alphaTest: 0.5, shadowSide: THREE.DoubleSide, side: THREE.DoubleSide }));
  sharedMats = m;
  return m;
}

/** D145: the view-box material of an atlas (a story location's level atlas: made — and loaded — on first use). */
function viewMaterial(mats, atlas, aniso) {
  if (atlas === 'office') return mats.propViews;
  if (atlas === 'training') return mats.propViewsTraining;
  const key = `propViews_${atlas}`;
  if (!mats[key]) mats[key] = sharpened(new THREE.MeshLambertMaterial({ map: propViewTexture(aniso, atlas), vertexColors: true, alphaTest: 0.5, shadowSide: THREE.DoubleSide, side: THREE.DoubleSide }));
  return mats[key];
}

/**
 * D228 (user: "work over the environment's sprite textures" — the filing cabinets soft as smudges): the things' pictures
 * sampled `MIP_BIAS` mip levels sharper (drawn at a quarter of their size or less, the GPU took a blurred level); three's
 * own map chunk with the bias in it — one shader variant for them all (the warm-up compiles it).
 */
export function sharpened(m) {
  m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', SHARP_MAP); };
  m.customProgramCacheKey = () => 'mipSharp';
  return m;
}
const MIP_BIAS = -0.7;
const SHARP_MAP = THREE.ShaderChunk.map_fragment.replace('texture2D( map, vMapUv )', `texture2D( map, vMapUv, ${MIP_BIAS.toFixed(2)} )`);

/** D145: a floor / wall material of a story location — made (and its texture loaded) the first time a level uses it. */
function locationMat(mats, key, aniso) {
  if (mats[key]) return;
  const [kind, name] = key.startsWith('floor_') ? [FLOORS, key.slice(6)] : key.startsWith('wall_') ? [WALLS, key.slice(5)] : [null, null];
  const e = kind && kind[name];
  if (e) mats[key] = new THREE.MeshLambertMaterial({ map: officeTexture(e[0], aniso) });
}

// D148 (draw calls): all the floors of a level are one mesh over one texture array (a layer per floor texture), all its
// walls likewise — one draw call each instead of one per texture. Layers are 512² (every floor / wall texture is).
const ARRAY_SIZE = 512;
const liveArrays = new Set();
const arrayImages = new THREE.ImageLoader();
const noMap = new THREE.Texture(); // gives the material USE_MAP / vMapUv (identity transform); the array is sampled instead
/** A texture array of these files (layer = index); layers whose image is not loaded yet fill in when it arrives. */
function textureArray(files, aniso) {
  const S = ARRAY_SIZE, bytes = S * S * 4;
  const data = new Uint8Array(bytes * files.length);
  const tex = new THREE.DataArrayTexture(data, S, S, files.length);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = aniso;
  const { g } = cpuCanvas(S, S);
  const fill = (i, img) => {
    if (!liveArrays.has(tex)) return; // the level is gone already
    g.setTransform(1, 0, 0, -1, 0, S); // bottom-up rows, like an image texture's flipY
    // D172 (the audit: a thin line across the ground every tile): a same-size copy unsmoothed — the flipped, smoothed
    // draw blended the layer's edge rows with the canvas' empty border (a dark seam where the tiles meet)
    g.imageSmoothingEnabled = img.width !== S || img.height !== S;
    g.clearRect(0, 0, S, S);
    g.drawImage(img, 0, 0, S, S);
    data.set(g.getImageData(0, 0, S, S).data, i * bytes);
    tex.addLayerUpdate(i);
    tex.needsUpdate = true;
  };
  liveArrays.add(tex);
  files.forEach((f, i) => {
    const t = texCache.get(f);
    if (t && t.image && t.image.width) fill(i, t.image);
    else arrayImages.load(texUrl(f), (img) => fill(i, img), undefined, () => console.warn('texture missing', f));
  });
  return tex;
}
/** A lit material that samples a texture array by the per-vertex `layer` attribute. */
function arrayMaterial(tex) {
  const m = new THREE.MeshLambertMaterial({ map: noMap });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.layerMap = tex.isTexture ? { value: tex } : tex; // (D203: or a holder filled once the scenes are built)
    sh.vertexShader = 'attribute float layer;\nflat varying float vLayer;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n\tvLayer = layer;');
    sh.fragmentShader = 'uniform sampler2DArray layerMap;\nflat varying float vLayer;\n' + sh.fragmentShader.replace('#include <map_fragment>', 'diffuseColor *= texture(layerMap, vec3(vMapUv, vLayer));');
  };
  m.customProgramCacheKey = () => 'layerMap';
  return m;
}

/** Sets the anisotropy of every office texture (graphics preset, applied live). */
export function setOfficeAnisotropy(aniso) {
  for (const t of texCache.values()) if (t.anisotropy !== aniso) { t.anisotropy = aniso; if (t.image) t.needsUpdate = true; }
  propAtlasTexture(aniso);
  for (const a of loadedViewAtlases()) propViewTexture(aniso, a); // (D145: the location atlases made so far too)
  for (const t of liveArrays) if (t.anisotropy !== aniso) { t.anisotropy = aniso; t.needsUpdate = true; } // D148
}

function roundRect(g, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); g.fill();
}

/**
 * D148: a stair zone (`steps`: axis, from, to, n) — n steps along its axis (boxes, the zone's floor texture, world uv);
 * characters climb it smoothly (zoneElev). D149 (user: the stairs looked like a slab with a rail): a flight going DOWN
 * (below 0) sinks into a stairwell — its steps stand on the well's bottom and the well's sides (the `side` wall
 * texture) close it round, so the way down reads as a real opening in the floor; a flight going up rises to its wall.
 */
function buildSteps(z, putTex, file, tile) {
  const [x0, y0, x1, y1] = z.rect, s = z.steps, n = s.n || 6, alongX = s.axis === 'x';
  const e = (t) => s.from + (s.to - s.from) * t;
  const base = Math.min(0, s.from, s.to) - 1;
  // (D151: a flight drawn by its prop — the user's oak / steel stair pictures, `flight` on the zone — only its well here)
  // D212 (the platform's steel stairs over the sea / up to a raised walkway): `side: 'open'` — a flight of treads on its
  // stringers, the air under it (not a solid block of steps down to the ground)
  const open = z.side === 'open';
  for (let i = 0; i < (z.flight ? 0 : n); i++) {
    const a = i / n, b = (i + 1) / n, top = Math.max(base + 0.6, e((a + b) / 2) + (s.to > s.from ? (s.to - s.from) / n / 2 : (s.from - s.to) / n / 2));
    const sx0 = alongX ? x0 + (x1 - x0) * a : x0, sx1 = alongX ? x0 + (x1 - x0) * b : x1;
    const sz0 = alongX ? y0 : y0 + (y1 - y0) * a, sz1 = alongX ? y1 : y0 + (y1 - y0) * b;
    const h = open ? 4 : top - base, w = sx1 - sx0, d = sz1 - sz0, g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
    const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const j = f * 4 + k; uv.setXY(j, uv.getX(j) * dims[f][0] / tile, uv.getY(j) * dims[f][1] / tile); }
    g.translate((sx0 + sx1) / 2, open ? top - h / 2 : base + h / 2, (sz0 + sz1) / 2);
    putTex('floorArr', file, `floor_${z.floor}`, g.toNonIndexed());
  }
  if (base >= -1 || open) return; // (D212: an open flight hangs over the sea — no well round it)
  // the stairwell's four sides, from its bottom up to the floor, facing in
  const side = WALLS[z.side] ? z.side : 'plaster', [sf, st] = WALLS[side], depth = -base;
  for (const [cx, cz, len, ry] of [[(x0 + x1) / 2, y0, x1 - x0, 0], [(x0 + x1) / 2, y1, x1 - x0, Math.PI], [x0, (y0 + y1) / 2, y1 - y0, Math.PI / 2], [x1, (y0 + y1) / 2, y1 - y0, -Math.PI / 2]]) {
    const g = new THREE.PlaneGeometry(len, depth), uv = g.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * len / st, uv.getY(k) * depth / st);
    g.rotateY(ry);
    g.translate(cx, base / 2, cz);
    putTex('wallArr', sf, `wall_${side}`, g.toNonIndexed());
  }
}

/**
 * D149: a tiled gable roof (level.roofs — the neighbours' roofs on level 2): two slopes from its eaves (`eave`, 0) up to
 * the ridge (`height`) along `ridge` ('x' or 'y'), its gable ends in stone. Not walked (the level's edges keep walkers off).
 */
function buildGable(R, putTex) {
  const [x0, y0, x1, y1] = R.rect, H = R.height || 80, E = R.eave || 0, alongX = (R.ridge || 'x') === 'x';
  const [tf, tt] = WALLS[R.tiles || 'tiles'], [gf, gt] = WALLS[R.gable || 'limestone'];
  // a triangle from {p, uv} points, wound so its normal faces `out` (single-sided materials)
  const tri = (a, b, c, out) => {
    const ux = b.p[0] - a.p[0], uy = b.p[1] - a.p[1], uz = b.p[2] - a.p[2], vx = c.p[0] - a.p[0], vy = c.p[1] - a.p[1], vz = c.p[2] - a.p[2];
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) [b, c] = [c, b];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([...a.p, ...b.p, ...c.p], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([...a.uv, ...b.uv, ...c.uv], 2));
    g.computeVertexNormals();
    return g;
  };
  const mid = alongX ? (y0 + y1) / 2 : (x0 + x1) / 2, half = alongX ? (y1 - y0) / 2 : (x1 - x0) / 2, slope = Math.hypot(half, H - E);
  const len = alongX ? x1 - x0 : y1 - y0;
  for (const sgn of [-1, 1]) { // the two slopes: their eave lines either side of the ridge
    const ec = mid + sgn * half;
    const c = alongX ? [[x0, E, ec], [x1, E, ec], [x1, H, mid], [x0, H, mid]] : [[ec, E, y0], [ec, E, y1], [mid, H, y1], [mid, H, y0]];
    const uvs = [[0, 0], [len / tt, 0], [len / tt, slope / tt], [0, slope / tt]];
    const v = c.map((q, k) => ({ p: q, uv: uvs[k] }));
    const out = alongX ? [0, 1, sgn] : [sgn, 1, 0];
    putTex('wallArr', tf, 'wall_tiles', tri(v[0], v[1], v[2], out));
    putTex('wallArr', tf, 'wall_tiles', tri(v[0], v[2], v[3], out));
  }
  for (const end of alongX ? [x0, x1] : [y0, y1]) { // the gable ends
    const sgn = end === (alongX ? x0 : y0) ? -1 : 1;
    const a = alongX ? [end, E, mid - half] : [mid - half, E, end], b = alongX ? [end, E, mid + half] : [mid + half, E, end], c = alongX ? [end, H, mid] : [mid, H, end];
    const out = alongX ? [sgn, 0, 0] : [0, 0, sgn];
    putTex('wallArr', gf, 'wall_limestone', tri({ p: a, uv: [0, 0] }, { p: b, uv: [2 * half / gt, 0] }, { p: c, uv: [half / gt, (H - E) / gt] }, out));
  }
}

/**
 * D157 (user: model the houses — no black empty place round the flat): a neighbouring house (level.blocks) — its
 * walls in the level's stone / plaster / brick from the street (the outside ground, `outY`) up to its eaves `h`, a
 * tiled gable roof (`ridge` 'x' | 'y', `rise`) or a flat bitumen roof with a low lip. Render only (never walked).
 */
function buildBlock(B, putTex, outY, put = null) {
  const [x0, y0, x1, y1] = B.rect, h = B.h, style = WALLS[B.wall] ? B.wall : 'limestone', [wf, wt] = WALLS[style], H = h - outY;
  // D228 (user: "model the empty places round the levels"): `windows` — rows of windows (the office's night-window
  // picture, unlit material: lit) down its front to the camera (its south face), a storey apart from under its eaves
  if (B.windows > 0 && put) {
    const [u0, v0, u1, v1] = tileUV(TILE.window), n = Math.max(1, Math.floor((x1 - x0 - 40) / 84)), step = (x1 - x0) / n;
    for (let r = 0; r < B.windows; r++) {
      const wy = h - 40 - r * 64;
      if (wy < 30) break;
      for (let k = 0; k < n; k++) {
        const g = new THREE.PlaneGeometry(Math.min(54, step - 24), 34), uv = g.attributes.uv;
        for (let q = 0; q < uv.count; q++) uv.setXY(q, uv.getX(q) ? u1 : u0, uv.getY(q) ? v1 : v0);
        g.translate(x0 + step * (k + 0.5), wy, y1 + 0.4);
        put('screen', g.toNonIndexed());
      }
    }
  }
  const side = (cx, cz, len, ry, y = outY, hh = H) => {
    const g = new THREE.PlaneGeometry(len, hh), uv = g.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * len / wt, uv.getY(k) * hh / wt);
    g.rotateY(ry);
    g.translate(cx, y + hh / 2, cz);
    putTex('wallArr', wf, `wall_${style}`, g.toNonIndexed());
  };
  side((x0 + x1) / 2, y1, x1 - x0, 0); side((x0 + x1) / 2, y0, x1 - x0, Math.PI);
  side(x1, (y0 + y1) / 2, y1 - y0, Math.PI / 2); side(x0, (y0 + y1) / 2, y1 - y0, -Math.PI / 2);
  if (B.roof === 'flat') {
    const top = FLOORS[B.top] ? B.top : 'roof', [rf, rt] = FLOORS[top]; // (D159: a slab of its own floor — the road's pavements)
    putTex('floorArr', rf, `floor_${top}`, floorRect(x0, y0, x1, y1, rt, h));
    if (B.lip === false) return;
    const L = 5, lw = 3; // the parapet's lip round it (inner faces)
    side((x0 + x1) / 2, y1 - lw, x1 - x0, Math.PI, h, L); side((x0 + x1) / 2, y0 + lw, x1 - x0, 0, h, L);
    side(x1 - lw, (y0 + y1) / 2, y1 - y0, -Math.PI / 2, h, L); side(x0 + lw, (y0 + y1) / 2, y1 - y0, Math.PI / 2, h, L);
    side((x0 + x1) / 2, y1, x1 - x0, 0, h, L); side(x0, (y0 + y1) / 2, y1 - y0, -Math.PI / 2, h, L); side(x1, (y0 + y1) / 2, y1 - y0, Math.PI / 2, h, L);
  } else buildGable({ rect: B.rect, eave: h, height: h + (B.rise || 36), ridge: B.ridge || 'x', gable: style, tiles: B.tiles }, putTex); // (D176: its own tiles)
}

/** Merges non-indexed geometries (position / normal / uv) into one. */
function merge(list) {
  let n = 0;
  for (const g of list) n += g.attributes.position.count;
  const withColor = list.some((g) => g.attributes.color), withLayer = list.some((g) => g.attributes.layer);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  const col = withColor ? new Float32Array(n * 3) : null, lay = withLayer ? new Float32Array(n) : null;
  let o = 0;
  for (const g of list) {
    const c = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3);
    if (g.attributes.normal) nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    if (col && g.attributes.color) col.set(g.attributes.color.array, o * 3);
    if (lay && g.attributes.layer) lay.set(g.attributes.layer.array, o);
    o += c;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (col) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (lay) out.setAttribute('layer', new THREE.BufferAttribute(lay, 1)); // D148: the texture-array layer
  out.computeBoundingSphere();
  return out;
}

/** A horizontal rectangle on the floor with world uv / tile. */
function floorRect(x0, z0, x1, z1, tile, y = 0) {
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
  g.rotateX(-Math.PI / 2);
  g.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / tile, -p.getZ(i) / tile);
  return g.toNonIndexed();
}

/**
 * Wall pieces for DRAWING (D81 — the flickering / see-through joints): like wallPieces() (collision), but no two walls
 * overlap, so no faces lie in one plane and fight: a wall that ends on another wall's body stops at its face, at an L
 * corner the horizontal wall owns the corner square, collinear walls meet end to end. Glass never owns a joint (a solid
 * wall ignores glass; glass stops at the solid wall's face).
 */
export function drawPieces(level, w, h) {
  const horiz = w.y0 === w.y1, glass = w.style === 'glass';
  const lo = horiz ? Math.min(w.x0, w.x1) : Math.min(w.y0, w.y1), hi = horiz ? Math.max(w.x0, w.x1) : Math.max(w.y0, w.y1);
  const line = horiz ? w.y0 : w.x0;
  const ext = (p, atStart) => {
    let corner = false, stem = false, collinear = false;
    for (const o of level.walls) {
      if (o === w || (!glass && o.style === 'glass') || HIDDEN_WALLS.has(o.style)) continue; // (D148: an edge is not there)
      const oh = o.y0 === o.y1;
      const olo = oh ? Math.min(o.x0, o.x1) : Math.min(o.y0, o.y1), ohi = oh ? Math.max(o.x0, o.x1) : Math.max(o.y0, o.y1);
      const oline = oh ? o.y0 : o.x0;
      if (oh === horiz) { if (oline === line && (atStart ? ohi === p : olo === p)) collinear = true; continue; }
      if (oline !== p || line < olo || line > ohi) continue; // the other wall's line does not pass this end
      if (line === olo || line === ohi) corner = true; else stem = true;
    }
    if (glass) return corner || stem ? -h : h;
    if (collinear) return 0;
    if (stem) return -h;
    if (corner) return horiz ? h : -h;
    return h;
  };
  let a = lo - ext(lo, true);
  const end = hi + ext(hi, false);
  const out = [];
  for (const [g0, g1] of [...(w.gaps || [])].sort((p, q) => p[0] - q[0])) {
    if (g0 > a) out.push([a, g0]);
    a = Math.max(a, g1);
  }
  if (end > a) out.push([a, end]);
  return out;
}

/**
 * Builds the 3D office of a level (one picture). D203: `keepAtlases` — the atlases to keep loaded (the whole level's, when
 * it is built as scenes); `shared` — its scenes' common texture arrays (one per kind, built after them). Without `shared`
 * its own arrays. @returns {{group, doors, update(run, time), dispose()}}
 */
function buildOneScene(level, { aniso = 4, shadows = true, keepAtlases = null, shared = null } = {}) {
  const mats = officeMaterials(aniso);
  const group = new THREE.Group();
  const buckets = new Map(); // material key → geometry list
  const put = (k, g) => { let l = buckets.get(k); if (!l) { l = []; buckets.set(k, l); } l.push(g); };
  const H = level.wallHeight, T = level.wallThickness, h = T / 2;
  // D148: floors / walls go into the level's two texture arrays (layer per texture file); the mirrored training-ground
  // textures keep their own materials (an array has one wrap mode)
  const arrays = shared ? shared.files : { floorArr: [], wallArr: [] };
  const putTex = (arr, file, key, g) => {
    if (texWrap(file) !== THREE.RepeatWrapping) { put(key, g); return; }
    const l = arrays[arr];
    let i = l.indexOf(file);
    if (i < 0) { i = l.length; l.push(file); }
    g.setAttribute('layer', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(i), 1));
    put(arr, g);
  };

  // floors (one per room) + the dark surroundings
  for (const z of level.zones) {
    const [x0, y0, x1, y1] = z.rect;
    const key = FLOORS[z.floor] ? z.floor : 'concrete', [file, tile] = FLOORS[key];
    if (z.bridge) { // D173: a gangway drawn by its own model (lowered by the run — bridges below); under it what is there
      for (const [ux0, uy0, ux1, uy1, f] of z.bridge.under || []) { const uk = FLOORS[f] ? f : 'concrete', [uf, ut] = FLOORS[uk]; putTex('floorArr', uf, `floor_${uk}`, floorRect(ux0, uy0, ux1, uy1, ut, 0)); }
      continue;
    }
    if (z.noFloor) continue; // D173: a room inside another's floor (the plant's glass office)
    if (z.steps) { buildSteps(z, putTex, file, tile); continue; } // D148: a stair up to a platform
    putTex('floorArr', file, `floor_${key}`, floorRect(x0, y0, x1, y1, tile, z.elev || 0));
    if (z.side === 'open') { // D200 (the audit TE-10: the watch platform read as a solid block): a deck on legs — only its slab here (its legs: a prop); D212: a catwalk over the sea too (at 0: the ground lies below it — level.scenes.outY)
      const g = new THREE.BoxGeometry(x1 - x0, 5, y1 - y0); g.translate((x0 + x1) / 2, (z.elev || 0) - 5.4, (y0 + y1) / 2); put('metalDark', g.toNonIndexed());
    } else if (z.elev > 0) { // D148: a raised platform — its sides down to the ground (the side style's texture)
      const side = WALLS[z.side] ? z.side : 'painted_steel', [sf, st] = WALLS[side];
      const g = new THREE.BoxGeometry(x1 - x0, z.elev - 0.4, y1 - y0), uv = g.attributes.uv;
      const dims = [[y1 - y0, z.elev], [y1 - y0, z.elev], [x1 - x0, y1 - y0], [x1 - x0, y1 - y0], [x1 - x0, z.elev], [x1 - x0, z.elev]];
      for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / st, uv.getY(i) * dims[f][1] / st); }
      g.translate((x0 + x1) / 2, (z.elev - 0.4) / 2, (y0 + y1) / 2);
      putTex('wallArr', sf, `wall_${side}`, g.toNonIndexed());
    }
  }
  for (const R of level.roofs || []) buildGable(R, putTex); // D149: the neighbours' tiled roofs
  const pad = 1600;
  // D88: outdoors (the training ground) the ground goes on as the level's own floor
  const outKey = level.outside && FLOORS[level.outside] ? level.outside : null;
  // D149: a flight going down sinks into its stairwell — the surroundings go below its bottom (else they hide its treads)
  let pit = 0;
  for (const z of level.zones) if (z.steps) pit = Math.min(pit, z.steps.from, z.steps.to);
  // D212 (the platform over the sea): `outY` — the ground round the level lies that far below its floors (the sea under
  // the deck and the catwalks; per scene: level.scenes.outY[area])
  const outY = Number.isFinite(level.outY) ? level.outY : Math.min(outKey ? -0.6 : -2, pit < 0 ? pit - 4 : 0);
  for (const B of level.blocks || []) buildBlock(B, putTex, outY, put); // D157: the houses round the level
  if (!level.noGround) { // (D203: a scene inside a building — nothing round its walls: the street is gone)
    const outRect = floorRect(-pad, -pad, level.width + pad, level.height + pad, outKey ? FLOORS[outKey][1] : 100, outY);
    if (outKey) putTex('floorArr', FLOORS[outKey][0], `floor_${outKey}`, outRect); else put('outside', outRect);
  }

  // walls
  const spriteWalls = []; // D88: render-only sprites along the fence lines
  for (const w of level.walls) {
    const horiz = w.y0 === w.y1;
    if (HIDDEN_WALLS.has(w.style)) continue; // D148
    if (SPRITE_WALLS[w.style]) {
      const type = (level.spriteWalls || {})[w.style] || SPRITE_WALLS[w.style], step = PROP_TYPES[type].w; // (D148: a level's own fence picture)
      for (const [a, b] of drawPieces(level, w, 0)) {
        const n = Math.max(1, Math.round((b - a) / step)), len = (b - a) / n;
        for (let i = 0; i < n; i++) {
          const c = a + len * (i + 0.5);
          spriteWalls.push({ type, x: horiz ? c : w.x0, y: horiz ? w.y0 : c, rot: horiz ? 0 : 1, w: len, elev: w.elev || 0 }); // (D148: a railing up on a platform)
        }
      }
      continue;
    }
    for (const [a, b] of drawPieces(level, w, h)) {
      const len = b - a;
      if (w.style === 'glass') {
        // D173 (user: the glass room "bad — remove it or make it properly": its black rails and posts read as black
        // furniture from above): a light aluminium frame — a thin head and sill rail, slim mullions — and the glass
        // between them; `sill` (units) — a solid panel up to that height under the glass (a booth's / an office's
        // half wall, its `sillStyle` texture)
        const mid = (a + b) / 2, cx = horiz ? mid : w.x0, cz = horiz ? w.y0 : mid, sill = w.sill || 0;
        if (sill > 0) {
          const st = WALLS[w.sillStyle] ? w.sillStyle : 'int', [, tile] = WALLS[st];
          const g = new THREE.BoxGeometry(horiz ? len : 8, sill, horiz ? 8 : len), uv = g.attributes.uv;
          const sx = horiz ? len : 8, sz = horiz ? 8 : len, dims = [[sz, sill], [sz, sill], [sx, sz], [sx, sz], [sx, sill], [sx, sill]];
          for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile); }
          g.translate(cx, sill / 2, cz);
          putTex('wallArr', WALLS[st][0], `wall_${st}`, g.toNonIndexed());
        }
        const g0 = sill > 0 ? sill : 3;
        const glass = new THREE.BoxGeometry(horiz ? len : 1.6, H - 3 - g0, horiz ? 1.6 : len);
        glass.translate(cx, g0 + (H - 3 - g0) / 2, cz);
        put('glass', glass.toNonIndexed());
        for (const [yy, hh, th] of [[sill > 0 ? sill : 0, 3, sill > 0 ? 9 : 4], [H - 3, 3, 4]]) {
          const rail = new THREE.BoxGeometry(horiz ? len : th, hh, horiz ? th : len);
          rail.translate(cx, yy + hh / 2, cz);
          put('alu', rail.toNonIndexed());
        }
        const n = Math.max(1, Math.round(len / 90));
        for (let i = 0; i <= n; i++) {
          const s = a + 1.2 + (len - 2.4) * (i / n);
          const post = new THREE.BoxGeometry(2.4, H, 3.2);
          if (!horiz) post.rotateY(Math.PI / 2);
          post.translate(horiz ? s : w.x0, H / 2, horiz ? w.y0 : s);
          put('alu', post.toNonIndexed());
        }
        continue;
      }
      const [, tile] = WALLS[w.style] || WALLS.int;
      const WH = WALL_H[w.style] || H; // D148: a parapet / bulwark is low
      const TT = w.thick || T, sx = horiz ? len : TT, sz = horiz ? TT : len; // (D203: `thick` — a thin one, a steel plate)
      const g = new THREE.BoxGeometry(sx, WH, sz);
      // world uv on the sides
      const uv = g.attributes.uv;
      const dims = [[sz, WH], [sz, WH], [sx, sz], [sx, sz], [sx, WH], [sx, WH]];
      for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile); }
      const EL = w.elev || 0; // (D203: a low wall up on a platform — the watch platform's steel bulwark)
      g.translate(horiz ? (a + b) / 2 : w.x0, EL + WH / 2, horiz ? w.y0 : (a + b) / 2);
      const style = WALLS[w.style] ? w.style : 'int';
      putTex('wallArr', WALLS[style][0], `wall_${style}`, g.toNonIndexed());
      // D191 (user: "remodel level 7's walls"): a dressed stone wall is not a flat box — its plinth stands out at its
      // foot (the picture's own bottom courses on it), a coping overhangs its top
      if (MOULDED.has(w.style) && !level.sceneInside) { // (D203: inside a building — a plain wall, its skirting below: the plinth and the coping are its street face's)
        const out = 3, ph = MOULDED_PLINTH * WH, cw = (horiz ? T : T) + 2 * out + 2;
        const pg = new THREE.BoxGeometry(horiz ? len : T + 2 * out, ph, horiz ? T + 2 * out : len), puv = pg.attributes.uv;
        const pd = [[horiz ? T : len, ph], [horiz ? T : len, ph], [1, 1], [1, 1], [horiz ? len : T, ph], [horiz ? len : T, ph]];
        for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; puv.setXY(i, puv.getX(i) * pd[f][0] / tile, puv.getY(i) * pd[f][1] / tile); }
        pg.translate(horiz ? (a + b) / 2 : w.x0, ph / 2, horiz ? w.y0 : (a + b) / 2);
        putTex('wallArr', WALLS[style][0], `wall_${style}`, pg.toNonIndexed());
        const cg = new THREE.BoxGeometry(horiz ? len + 2 : cw, 4, horiz ? cw : len + 2);
        cg.translate(horiz ? (a + b) / 2 : w.x0, WH + 2, horiz ? w.y0 : (a + b) / 2);
        put('wallTopStone', cg.toNonIndexed());
        // (its slabs on top; where two copings cross at a corner the wall along x lies over the other — no two in one plane)
        putTex('floorArr', CAP_SLABS, 'floor_rs_cap', capRect(horiz, a - 1, b + 1, horiz ? w.y0 : w.x0, cw / 2, WH + (horiz ? 4.16 : 4.08)));
        continue;
      }
      // (D203, user: "remodel the walls — their corners, their joints: not real, not neat": inside a building one plain
      // pale top — no slabs' seams meeting crooked at every joint)
      if (w.style.startsWith('rs_') && level.sceneInside) { put('wallTopStone', floorRect(horiz ? a : w.x0 - h, horiz ? w.y0 - h : a, horiz ? b : w.x0 + h, horiz ? w.y0 + h : b, 100, WH + 0.2)); continue; }
      if (w.style.startsWith('rs_')) { putTex('floorArr', CAP_SLABS, 'floor_rs_cap', capRect(horiz, a, b, horiz ? w.y0 : w.x0, h, WH + 0.2)); continue; }
      // (D148: a low wall's cap is its own stone, not the dark floor-plan cap of the tall walls)
      if (w.thick) { const th = w.thick / 2; put('metalDark', floorRect(horiz ? a : w.x0 - th, horiz ? w.y0 - th : a, horiz ? b : w.x0 + th, horiz ? w.y0 + th : b, 100, EL + WH + 0.2)); continue; } // (D203: a steel plate's dark top edge)
      put(STONE_CAPS.has(w.style) ? 'wallTopStone' : w.style === 'yard' || WALL_H[w.style] ? 'wallTopLight' : inTop(level), floorRect(horiz ? a : w.x0 - h, horiz ? w.y0 - h : a, horiz ? b : w.x0 + h, horiz ? w.y0 + h : b, 100, EL + WH + 0.2));
    }
    // D156 (user: the doors fitted to their frames, as real): a level with doors' height (`doorHeight`) — the wall goes
    // on over each doorway of a full-height wall (a lintel from the door's head up), the frame stands under it
    const DH = level.doorHeight;
    if (DH && !WALL_H[w.style] && WALLS[w.style] && !w.noLintel) {
      const [, tile] = WALLS[w.style], style = w.style;
      for (const [g0, g1] of w.gaps || []) {
        const len = g1 - g0, lh = H - DH, sx = horiz ? len : T, sz = horiz ? T : len;
        const g = new THREE.BoxGeometry(sx, lh, sz), uv = g.attributes.uv;
        const dims = [[sz, lh], [sz, lh], [sx, sz], [sx, sz], [sx, lh], [sx, lh]];
        for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile); }
        g.translate(horiz ? (g0 + g1) / 2 : w.x0, DH + lh / 2, horiz ? w.y0 : (g0 + g1) / 2);
        putTex('wallArr', WALLS[style][0], `wall_${style}`, g.toNonIndexed());
        if (style.startsWith('rs_') && !level.sceneInside) putTex('floorArr', CAP_SLABS, 'floor_rs_cap', capRect(horiz, g0, g1, horiz ? w.y0 : w.x0, h, H + 0.2));
        else put(style.startsWith('rs_') ? 'wallTopStone' : inTop(level), floorRect(horiz ? g0 : w.x0 - h, horiz ? w.y0 - h : g0, horiz ? g1 : w.x0 + h, horiz ? w.y0 + h : g1, 100, H + 0.2));
        // D203 (user: "the doorways — their frames and all the rest"): `doorCasing` — a wooden casing round each doorway
        // (no wider than a door's): its jambs and head standing out of both faces of the wall
        if (level.doorCasing && len <= (level.doorCasing.max || 110)) {
          const J = 6, D = T + 4, mid = (g0 + g1) / 2;
          const cm = level.doorCasing.mat || 'casing'; // (D216: a steel frame — the platform's, the plant's; a white one — the lab's)
          for (const e of [g0 - 0.5, g1 + 0.5]) { /* (half on the wall's end, half in the opening) */ const jb = new THREE.BoxGeometry(horiz ? J : D, DH, horiz ? D : J); jb.translate(horiz ? e : w.x0, DH / 2, horiz ? w.y0 : e); put(cm, jb.toNonIndexed()); }
          const hd = new THREE.BoxGeometry(horiz ? len + 4 : D + 1, 6, horiz ? D + 1 : len + 4); hd.translate(horiz ? mid : w.x0, DH - 2, horiz ? w.y0 : mid); put(cm, hd.toNonIndexed());
        }
      }
    }
  }

  // D79: baseboards, soft shadow strips along the walls, night windows on the outer walls
  const [bx0, by0, bx1, by1] = buildingRect(level);
  for (const w of level.walls) {
    if (w.style === 'glass' || SPRITE_WALLS[w.style] || HIDDEN_WALLS.has(w.style) || w.elev) continue; // (D203: none under a raised wall)
    const horiz = w.y0 === w.y1;
    const outer = !level.outdoor && level.nightWindows !== false && !WALL_H[w.style] && (horiz ? (w.y0 === by0 || w.y0 === by1) : (w.x0 === bx0 || w.x0 === bx1)); // D88: no night windows outdoors (D148: nor on a parapet)
    for (const [a, b] of drawPieces(level, w, h)) {
      const len = b - a, mid = (a + b) / 2;
      const bb = new THREE.BoxGeometry(horiz ? len : T + 2.4, 4, horiz ? T + 2.4 : len);
      bb.translate(horiz ? mid : w.x0, 2, horiz ? w.y0 : mid);
      if ((!level.outdoor || level.sceneInside) && !WALL_H[w.style] && w.style !== 'brick') put(level.sceneInside ? 'skirting' : 'baseboard', bb.toNonIndexed()); // (D148: not on a parapet / brick; D203: a building's rooms — wooden)
      for (const side of [-1, 1]) {
        const g = new THREE.PlaneGeometry(len, 30);
        g.rotateX(-Math.PI / 2);                    // v = 1 (the dark edge) on −z
        if (side < 0) g.rotateY(Math.PI);           // dark edge on +z
        if (!horiz) g.rotateY(Math.PI / 2);
        const off = h + 15;
        g.translate(horiz ? mid : w.x0 + side * off, 0.22, horiz ? w.y0 + side * off : mid);
        put('aoEdge', g.toNonIndexed());
      }
      if (!outer) continue;
      // which side faces into the building
      const inward = horiz ? Math.sign((by0 + by1) / 2 - w.y0) : Math.sign((bx0 + bx1) / 2 - w.x0);
      const lo = horiz ? bx0 : by0, hi = horiz ? bx1 : by1;
      const s0 = Math.max(a + 14, lo + 18), s1 = Math.min(b - 14, hi - 18);
      if (s1 - s0 < 40) continue;
      const n = Math.max(1, Math.round((s1 - s0) / 96)), pw = (s1 - s0) / n;
      const [u0, v0, u1, v1] = tileUV(TILE.window);
      for (let i = 0; i < n; i++) {
        const c = s0 + pw * (i + 0.5);
        const g = new THREE.PlaneGeometry(pw - 10, 52);
        const uv = g.attributes.uv;
        for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) ? u1 : u0, uv.getY(k) ? v1 : v0);
        if (horiz) { if (inward < 0) g.rotateY(Math.PI); } else g.rotateY(inward > 0 ? Math.PI / 2 : -Math.PI / 2);
        const off = h + 0.5;
        g.translate(horiz ? c : w.x0 + inward * off, 44, horiz ? w.y0 + inward * off : c);
        put('screen', g.toNonIndexed());
      }
    }
  }

  // props + door frames. D81: props with the user's sprite art are drawn as sprite cards (propSprites.js); their 3D
  // build only casts the shadow (an invisible mesh)
  const pb = new PropBuilder(), shadowOnly = new PropBuilder();
  // D83: render-only decor of the lighting (wall lights over each room's north wall) + the level's props
  const extras = level.outdoor ? spriteWalls : [...wallLights(level), ...spriteWalls]; // D88: no wall lamps outdoors
  const allProps = [...level.props, ...extras];
  for (const p of extras) if (!hasView(p)) buildProp(pb, p);
  for (const p of level.props) {
    if (hasView(p) || p.drawn === false) continue; // D85: drawn as a view box (it casts its own silhouette shadow)
    if (!hasSprite(p)) { if (!(PROP_MODELS[p.type] || {}).custom) buildProp(pb, p); continue; } // (D200: a custom-built kind with no picture — a boulder — is its module's)
    const t = PROP_TYPES[p.type];
    // D95 (user: wrong shadows): a sprite card casts no 3D shadow — its primitive stand-in cast a different shape; the
    // soft contact shadow under it stays

  }
  for (const d of level.doors) {
    if (d.kind === 'bar') continue; // D173: a door with no leaf nor frame (the gangway's foot)
    // (D216: a level with its doorways' frames — the door's is that frame, under the wall's lintel)
    if (d.kind !== 'glass' && d.kind !== 'gate' && level.doorHeight && level.doorCasing && d.width <= (level.doorCasing.max || 110)) continue;
    const hw = d.width / 2, gl = d.kind === 'glass' || d.frame === 'alu'; // (D222: a hinged door in a glass wall — its slim frame)
    for (const s of [-1, 1]) {
      pb.place(d.axis === 'x' ? d.x + s * (hw + 1) : d.x, d.axis === 'x' ? d.y : d.y + s * (hw + 1), d.axis === 'x' ? 0 : 1);
      if (gl) pb.box('alu', 2.4, H, 4, 0, 0, 0); // D173: a glass door's jambs — the frame's aluminium, as slim as its mullions
      else pb.box('metalDark', 3, H - 4, T + 2, 0, 0, 0);
    }
    if (gl) { pb.place(d.x, d.y, d.axis === 'x' ? 0 : 1); pb.box('alu', d.width + 4.8, 3, 4, 0, H - 3, 0); continue; } // D173: its head — the walls' thin aluminium rail on over it
    if (d.kind === 'gate' || d.kind === 'glass') continue; // D92 (user): the yard gates have no header beam over the passage (a black plank); D172 (the audit: over the parking booth's glass door it read as a black table) — nor a glass door
    pb.place(d.x, d.y, d.axis === 'x' ? 0 : 1);
    pb.box('metalDark', d.width + 6, 6, T + 2, 0, H - 8, 0);
  }
  for (const [k, list] of pb.parts) for (const g of list) put(k, g);
  // D79: a soft contact shadow under every standing object (ambient occlusion look)
  // D226 (the lighting audit C2: always at 0.45 — the lab's test tubes on their tables darkened the floor under the
  // tables over the tables' own, the bazaar's roof finials laid dark squares on the street): on its floor (a raised
  // deck's); none for a thing standing on another (its elev over its floor's)
  const floorOf = (x, y) => { const z = level.zones.find((q) => { const r = q.rect; return x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3]; }); return z ? zoneElev(z, x, y) : 0; };
  for (const p of level.props) {
    const t = PROP_TYPES[p.type];
    if (!t || t.flat || t.wall || t.decor || t.noAo || p.solid === false || p.when || p.unless || !(t.h > 2)) continue; // (D148: noAo — a lattice / legs: no dark slab under it; D151: not under a thing shown by a fact)
    const base = p.elev || 0;
    if (base > floorOf(p.x, p.y) + 1) continue;
    const pad = 6 + Math.min(16, t.h * 0.22);
    for (const [x0, y0, x1, y1] of [propBox(p)]) { // (one soft quad — overlapping quads under parts would stack darker)
      const ao = new THREE.PlaneGeometry(x1 - x0 + 2 * pad, y1 - y0 + 2 * pad);
      ao.rotateX(-Math.PI / 2);
      ao.translate((x0 + x1) / 2, base + 0.45, (y0 + y1) / 2);
      put('aoBox', ao.toNonIndexed());
    }
  }

  // D83: the baked lights — a soft additive pool per light, in its own colour / strength (render3d/officeLights.js)
  // D224 (L6): each piece of it on the floor it lights (poolPieces)
  // D228 (user: "no glowing spots under the things — under the desks, low down in random places"): no floor pool for a
  // screen, a rack, a vending machine, a lamp on a table — the picture only (their glows stay; the stealth light map
  // keeps them: data/lighting.js levelLights)
  // (a room with `pools: false` — the office's parking with no ceiling over it — draws no pools of its ceiling grid)
  const lights = levelLights({ ...level, zones: level.zones.map((z) => (z.pools === false ? { ...z, light: 'dark' } : z)), props: allProps }).filter((l) => !NO_FLOOR_POOL.has(l.kind));
  for (const l of lights) {
    const K = LIGHT_KINDS[l.kind];
    const k = K.power * POOL_GAIN * (level.lampGain ?? 1); // (D189: a level by daylight — its lamps hardly show yet)
    for (const p of poolPieces(level, l)) {
      const ng = poolGeometry(p); // (D229: the octagon round its circle — the square's empty corners not drawn)
      if (!ng) continue;
      const n = ng.attributes.position.count, a = new Float32Array(n * 3);
      const pk = k * p.k;
      for (let i = 0; i < n; i++) { a[i * 3] = K.color[0] * pk; a[i * 3 + 1] = K.color[1] * pk; a[i * 3 + 2] = K.color[2] * pk; }
      ng.setAttribute('color', new THREE.BufferAttribute(a, 3));
      put('lightPool', ng);
    }
  }
  // D83: floor decals of the level (blood, stains, scuffs, floor markings)
  for (const d of level.decals || []) {
    const tile = DECAL_TILES[d.t];
    if (tile === undefined) continue;
    const g = new THREE.PlaneGeometry(d.w || 40, d.d || d.w || 40);
    const [u0, v0, u1, v1] = tileUV(tile), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) ? u1 : u0, uv.getY(i) ? v1 : v0);
    g.rotateX(-Math.PI / 2);
    g.rotateY(d.r || 0);
    g.translate(d.x, 0.4, d.y);
    put('stain', g.toNonIndexed());
  }

  // D164 (user: the light from the lamp itself, not a patch on the ground): an outdoor lamp's glow at its head — a soft
  // halo facing the camera and a hot core (additive, the pools' material: no draw call more); on a rainy level a
  // standing lamp's reflection on the wet ground where the camera sees it (h·tan(tilt) towards it), drawn out towards it
  const TILT = (CAMERA.tilt * Math.PI) / 180, wet = !!(level.ambience && level.ambience.rain);
  const glow = (g, rgb, k) => {
    const ng = g.toNonIndexed(), n = ng.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = rgb[0] * k; a[i * 3 + 1] = rgb[1] * k; a[i * 3 + 2] = rgb[2] * k; }
    ng.setAttribute('color', new THREE.BufferAttribute(a, 3));
    g.dispose();
    put('lightPool', ng);
  };
  for (const p of allProps) {
    const L = LAMP_GLOWS[p.type];
    if (!L || p.lit === false) continue;
    const [f, sd, hy, size, kind, wetToo] = L, K = LIGHT_KINDS[kind], rot = (p.rot | 0) & 3, B = (rot * Math.PI) / 2 + (p.yaw || 0);
    const fx = p.yaw ? -Math.sin(B) : [0, -1, 0, 1][rot], fz = p.yaw ? Math.cos(B) : [1, 0, -1, 0][rot]; // (D189: + its own turn)
    // (a picture standing turned to the camera — render3d/propViews.js m.sprite — leans back: its head is on it)
    const spr = (PROP_MODELS[p.type] || {}).sprite, lean = spr ? (Math.PI / 2 - TILT) * (spr.lean ?? 1) : 0;
    const x = p.x + fx * f - fz * sd, y = (p.elev || 0) + hy * Math.cos(lean);
    const z = p.y + fz * f + fx * sd - hy * Math.sin(lean), zg = p.y + fz * f + fx * sd;
    for (const [sz, k] of [[size, 0.5], [size * 0.32, 1.1]]) {
      const g = new THREE.PlaneGeometry(sz, sz);
      g.rotateX(TILT - Math.PI / 2); // (its face to the camera)
      g.translate(x, y + Math.cos(TILT) * 8, z + Math.sin(TILT) * 8); // (a little towards it: clear of the lamp's faces)
      glow(g, K.color, k * (level.lampGain ?? 1));
    }
    if (wet && wetToo && !p.elev) {
      const g = new THREE.PlaneGeometry(size * 0.36, size * 2.0);
      g.rotateX(-Math.PI / 2);
      g.translate(x, 0.38, zg + hy * Math.tan(TILT) + size * 0.3);
      glow(g, K.color, 0.22);
    }
  }
  // D225 (the lighting audit L7): a wall lamp's wash on its wall (wallWash) — the pools' mesh: no draw call more
  for (const p of allProps) {
    const W = WALL_WASH[p.type], q = W && p.lit !== false ? wallWash(level, p, W) : null;
    if (!q) continue;
    const K = LIGHT_KINDS[W[4]], g = new THREE.PlaneGeometry(q.a1 - q.a0, q.y1 - q.y0), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, q.u0 + (q.u1 - q.u0) * uv.getX(i), q.v0 + (q.v1 - q.v0) * uv.getY(i));
    g.rotateY(q.ry);
    g.translate(q.x, (q.y0 + q.y1) / 2, q.z);
    glow(g, K.color, K.power * WASH_GAIN * (level.lampGain ?? 1));
  }

  // D162 (user: a realistic road): painted markings (level.paint — the road's lines, its crossing): flat strips of a
  // worn white just over the floor (and over the road's slabs past the level's edges)
  for (const m of level.paint || []) {
    const g = new THREE.PlaneGeometry(m.w, m.d);
    g.rotateX(-Math.PI / 2);
    g.rotateY(m.r || 0);
    g.translate(m.x, 0.45 + (m.elev || 0), m.y); // (D222: `elev` — a road lying lower)
    put('paint', g.toNonIndexed());
  }

  // plain-colour parts → vertex colours in two shared buckets
  for (const [k, list] of [...buckets]) {
    const shinyHex = SHINY[k], flatHex = COLORS[k], unlitHex = UNLIT[k];
    const hex = unlitHex ?? shinyHex ?? flatHex;
    if (hex === undefined) continue;
    const c = new THREE.Color(hex);
    for (const g of list) {
      const n = g.attributes.position.count, a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
      g.setAttribute('color', new THREE.BufferAttribute(a, 3));
      put(unlitHex !== undefined ? 'vcUnlit' : shinyHex !== undefined ? 'vcShiny' : 'vc', g);
    }
    buckets.delete(k);
  }

  // one mesh per material
  const meshes = [];
  for (const [k, list] of buckets) {
    locationMat(mats, k, aniso); // D145: a story location's floor / wall — made now (its level only)
    const layered = k === 'floorArr' || k === 'wallArr', arr = layered && !shared ? textureArray(arrays[k], aniso) : null; // D148
    const mat = layered ? (shared ? shared.mats[k] || (shared.mats[k] = arrayMaterial(shared.holders[k])) : arrayMaterial(arr)) : mats[k]; // (D203: the scenes' one material per kind)
    if (!mat) { console.warn('office material missing', k); continue; }
    const mesh = new THREE.Mesh(merge(list), mat);
    mesh.name = k;
    if (layered && !shared) { mesh.userData.ownMaterial = true; mesh.userData.ownTexture = arr; }
    const flat = k.startsWith('floor') || k === 'outside' || k === 'lightPool' || k === 'rug' || k === 'stain';
    // D81: walls take no shadows — at the grazing angles of their sides the shadow map drew moving stripes (acne)
    // D227 (the lighting audit S1): their tops do (flat, facing the sun — a shadow over a wall no longer stops at its
    // foot); their faces — a test of High (Renderer3D.setWallShadows: QUALITY_PRESETS.wallShadows / the debug switch)
    const wallFace = k === 'wallArr' || k.startsWith('wall_');
    mesh.receiveShadow = shadows && k !== 'lightPool' && k !== 'screen' && (k.startsWith('wallTop') || !k.startsWith('wall'));
    if (wallFace) mesh.userData.wallFace = true;
    // (D229, the lighting audit E4: the walls' flat caps — one quad facing up each — cast nothing the wall does not: the
    // depth pass drew their back faces, i.e. none; a draw call less there. The stone copings are boxes — they stay)
    const capOnly = k.startsWith('wallTop') && k !== 'wallTopStone';
    mesh.castShadow = shadows && !flat && !capOnly && k !== 'glass' && k !== 'screen' && k !== 'decal' && k !== 'vcUnlit';
    if (k === 'lightPool') mesh.renderOrder = 1;
    if (k === 'stain') { mesh.renderOrder = 1; mesh.castShadow = false; }
    if (k === 'aoEdge' || k === 'aoBox') { mesh.renderOrder = 2; mesh.receiveShadow = false; mesh.castShadow = false; }
    if (k === 'glass') mesh.renderOrder = 5;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    group.add(mesh);
    meshes.push(mesh);
  }

  // D164 (user: darken and texture the road): overlays that only darken the ground under them (the road's wear — its
  // tyre tracks, oil, wet kerbs, cracks, patches: tools/build-road-wear.py): a strip each, u world-anchored along x
  // (`tile` units a repeat), v across the strip (its north edge = the image's top)
  for (const o of level.overlays || []) {
    const [x0, z0, x1, z1] = o.rect, key = `overlay:${o.tex}`;
    if (!mats[key]) {
      const t = officeTexture(o.tex, aniso);
      t.wrapT = THREE.ClampToEdgeWrapping;
      if (t.image) t.needsUpdate = true;
      mats[key] = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: o.opacity ?? 1 });
    }
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
    g.rotateX(-Math.PI / 2);
    g.translate((x0 + x1) / 2, 0.3 + (o.elev || 0), (z0 + z1) / 2); // (D222: `elev` — over a road's slab / a road lying lower)
    const pa = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < pa.count; i++) uv.setXY(i, pa.getX(i) / o.tile, (z1 - pa.getZ(i)) / (z1 - z0));
    const om = new THREE.Mesh(g, mats[key]);
    om.name = 'overlay';
    om.renderOrder = 0.5; // (before the light pools: they light it)
    om.matrixAutoUpdate = false;
    om.updateMatrix();
    group.add(om);
    meshes.push(om);
  }

  // D81: the sprite cards (one mesh) + the invisible shadow casters of those props
  // D85: the view boxes (one mesh) — every prop with the user's 5-view art
  // D145: the atlases this level's props use (a story location's level atlas joins only where it is used)
  const atlasList = [...new Set(['office', 'training', ...allProps.map((p) => (PROP_MODELS[p.type] || {}).atlas).filter(Boolean)])];
  // D148: another story level's atlas (and its material) is let go — only the game's own level does it (a preview
  // never: it is built beside the level running)
  if (shadows) for (const k of releaseViewAtlases(keepAtlases || atlasList)) { const key = `propViews_${k}`; if (mats[key]) { mats[key].dispose(); delete mats[key]; } }
  // D177 (the chase's long road: everything drawn every frame — 200 thousand triangles): a big level's props in squares
  // of the map (CHUNK), one mesh per atlas per square — the camera (and the shadow's) cull those out of view
  const CHUNK = 2400, chunks = new Map();
  if (Math.max(level.width || 0, level.height || 0) > 6000) for (const p of allProps) { const k = `${Math.floor(p.x / CHUNK)}_${Math.floor(p.y / CHUNK)}`; if (!chunks.has(k)) chunks.set(k, []); chunks.get(k).push(p); }
  else chunks.set('all', allProps);
  for (const [atlas, mat] of atlasList.map((a) => [a, viewMaterial(mats, a, aniso)])) for (const [ck, list] of chunks) { // D88: one mesh per atlas (D177: per square)
    const viewGeo = buildPropViews(list, lights, atlas);
    if (!viewGeo) continue;
    const vm = new THREE.Mesh(viewGeo, mat);
    vm.name = `views_${atlas}_${ck}`;
    vm.castShadow = shadows;
    vm.receiveShadow = shadows;
    vm.matrixAutoUpdate = false;
    group.add(vm);
    meshes.push(vm);
  }
  // D128: the range targets — each its own mesh on a pivot at its foot (they fall back when hit, then stand up again)
  const targets = [];
  for (const [atlas, mat] of [['office', mats.propViews], ['training', mats.propViewsTraining]]) {
    for (const { prop, geo } of buildTargetViews(allProps, lights, atlas)) {
      const pivot = new THREE.Group();
      pivot.position.set(prop.x, prop.elev || 0, prop.y);
      const tm = new THREE.Mesh(geo, mat);
      tm.castShadow = shadows; tm.receiveShadow = shadows;
      pivot.add(tm);
      group.add(pivot);
      meshes.push(tm);
      targets.push({ prop, pivot, hitAt: -Infinity });
    }
  }
  // D151: the props shown by a fact of the run (Renderer3D shows / hides each: the bath's panel, the police cars)
  const flagged = [];
  for (const atlas of atlasList) {
    const flags = buildFlagViews(allProps, lights, atlas);
    if (!flags.length) continue;
    const mat = viewMaterial(mats, atlas, aniso);
    for (const { prop, geo } of flags) {
      const fm = new THREE.Mesh(geo, mat);
      fm.castShadow = shadows; fm.receiveShadow = shadows;
      fm.matrixAutoUpdate = false;
      fm.visible = !prop.when; // (until the first frame reads the run)
      group.add(fm);
      meshes.push(fm);
      flagged.push({ prop, mesh: fm });
    }
  }
  // D116: props built in code (the conference table)
  // D117: the workstations (the new PC equipment) too
  for (const cm of [...buildCustomProps(allProps, shadows), ...buildWorkstations(allProps, shadows, lights), ...buildTrees(allProps, shadows), ...buildConsoles(allProps, shadows, lights), ...buildParkedCars(allProps, shadows)]) { group.add(cm); meshes.push(cm); } // D120: + the trees; D199: + the parked cars
  // D96: the props drawn from the user's 3D models (impostor pictures / instanced meshes)
  const modelMeshes = buildPropModels(level.props, shadows);
  for (const mm of modelMeshes) group.add(mm);
  // the old sprite cards: only the props without views (overturned chair, broken monitor, papers, trolley)
  const cardGeo = buildPropCards({ ...level, props: level.props.filter((p) => !hasView(p)) }, lights);
  if (cardGeo) {
    const cards = new THREE.Mesh(cardGeo, mats.propCards);
    cards.renderOrder = 3; // after the floor decals (pools, contact shadows), before glass
    cards.matrixAutoUpdate = false;
    group.add(cards);
    meshes.push(cards);
  }
  const casters = [];
  for (const list of shadowOnly.parts.values()) casters.push(...list);
  if (casters.length) {
    const sm = new THREE.Mesh(merge(casters), mats.shadowOnly);
    sm.castShadow = true;
    // invisible on screen (writes neither colour nor depth); the shadow map draws it with its own depth material
    sm.matrixAutoUpdate = false;
    group.add(sm);
    meshes.push(sm);
  }

  // doors: one instanced mesh per kind (sliding leaves). D216: under a doorway's lintel (`doorHeight`) the leaf is that
  // tall; a crew door (the platform's cabins) — its light steel leaf, its window, its handle (vertex colours); a `swing`
  // door turns on its hinge into its room (its second zone) instead of sliding
  const LH = level.doorHeight ? level.doorHeight - 3 : H - 8;
  const leafGeo = new THREE.BoxGeometry(1, LH, 6);
  leafGeo.translate(0, LH / 2, 0);
  // a door leaf of its own colours (vertex colours, unit long on x — scaled to the doorway): the leaf, both faces' parts
  const colouredLeaf = (build) => {
    const parts = [], col = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3), cc = new THREE.Color(c); for (let i = 0; i < n; i++) { a[i * 3] = cc.r; a[i * 3 + 1] = cc.g; a[i * 3 + 2] = cc.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); parts.push(g); };
    build(col);
    const pos = [], nor = [], cl = [];
    for (const g of parts) { g.computeVertexNormals(); pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); cl.push(...g.attributes.color.array); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3));
    return geo;
  };
  let crewGeo = null;
  if (level.doors.some((d) => d.kind === 'crew')) {
    crewGeo = colouredLeaf((col) => {
      col(new THREE.BoxGeometry(1, LH, 4).translate(0, LH / 2, 0).toNonIndexed(), COLORS.crewLeaf);
      for (const z of [-2.2, 2.2]) {
        col(new THREE.BoxGeometry(0.34, LH * 0.2, 0.6).translate(-0.05, LH * 0.7, z).toNonIndexed(), COLORS.crewWindow);   // the window, both faces
        col(new THREE.BoxGeometry(0.42, 1.6, 0.5).translate(-0.05, LH * 0.84, z * 1.02).toNonIndexed(), COLORS.frameSteel); // its frame's head
        col(new THREE.BoxGeometry(0.07, 2.2, 1.6).translate(0.36, LH * 0.47, z * 1.15).toNonIndexed(), COLORS.crewHandle);  // the handle
      }
    });
  }
  // D222 (user: "normal doors that open" — a hinged leaf read as a grey slab): a hinged wooden / steel / security door —
  // its leaf with a lighter edge band round it (its stile and rails), a lever handle and its plate on both faces, a kick
  // plate at the foot; a security door a little window too
  const HINGED = { wood: [0x6e4a2e, 0x8a5e3b], metal: [0x7d848c, 0x9aa1a8], secure: [0x3b4048, 0x545b64] };
  const hingedGeo = {};
  for (const kind of Object.keys(HINGED)) {
    if (!level.doors.some((d) => d.kind === kind && d.swing)) continue;
    const [leaf, band] = HINGED[kind];
    hingedGeo[kind] = colouredLeaf((col) => {
      col(new THREE.BoxGeometry(1, LH, 4).translate(0, LH / 2, 0).toNonIndexed(), leaf);
      for (const z of [-2.05, 2.05]) {
        col(new THREE.BoxGeometry(0.9, LH * 0.62, 0.3).translate(0, LH * 0.52, z).toNonIndexed(), band);                 // the panel
        col(new THREE.BoxGeometry(0.92, LH * 0.09, 0.3).translate(0, LH * 0.06, z * 1.02).toNonIndexed(), 0x8d9399);      // the kick plate
        col(new THREE.BoxGeometry(0.05, 7, 0.6).translate(0.39, LH * 0.46, z * 1.12).toNonIndexed(), 0x4b4f55);           // the handle's plate
        col(new THREE.BoxGeometry(0.11, 1.3, 1.6).translate(0.35, LH * 0.48, z * 1.6).toNonIndexed(), 0xd6d9dc);          // the lever
        if (kind === 'secure') col(new THREE.BoxGeometry(0.16, LH * 0.14, 0.45).translate(0, LH * 0.74, z * 1.1).toNonIndexed(), COLORS.crewWindow);
      }
    });
  }
  const kinds = {};
  for (const d of level.doors) if (d.kind !== 'bar') { const k = d.swing && hingedGeo[d.kind] ? `${d.kind}:hinged` : d.kind; (kinds[k] = kinds[k] || []).push(d); }
  const doorViews = [];
  // D88: the training ground's gates — the user's mesh gate picture (both sides, alpha cut) as the sliding leaf
  const gateGeo = kinds.gate ? gateLeafGeometry(H) : null;
  const vcMat = () => mats.crewDoor || (mats.crewDoor = new THREE.MeshLambertMaterial({ vertexColors: true }));
  for (const [key, list] of Object.entries(kinds)) {
    const kind = key.split(':')[0], hinged = key.endsWith(':hinged') && hingedGeo[kind];
    const gate = kind === 'gate' && gateGeo, crew = kind === 'crew' && crewGeo;
    const im = new THREE.InstancedMesh(gate ? gateGeo : crew ? crewGeo : hinged || leafGeo, gate ? mats.propViewsTraining : crew || hinged ? vcMat() : mats[`door_${kind}`] || mats.door_wood, list.length);
    im.castShadow = shadows && kind !== 'glass';
    im.frustumCulled = false;
    if (kind === 'glass') im.renderOrder = 5;
    group.add(im);
    list.forEach((d, i) => doorViews.push({ def: d, im, i, shown: -1 }));
  }
  // lock lights on the locked doors (red → green)
  const lockDoors = level.doors.filter((d) => d.lock && d.lock !== 'never' && d.kind !== 'bar');
  const lockMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(4, 5, 2), mats.lockLight, Math.max(1, lockDoors.length * 2));
  lockMesh.frustumCulled = false;
  lockMesh.setColorAt(0, new THREE.Color(1, 0, 0));
  group.add(lockMesh);

  const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const RED = new THREE.Color(1.6, 0.15, 0.1), GREEN = new THREE.Color(0.2, 1.6, 0.4);
  // D92: the side of a gate's wall where its yard is (its first zone) — the leaf slides there, clear of the path fences
  const yardSide = (d) => {
    const z = d.zones && level.zones.find((q) => q.id === d.zones[0]);
    if (!z) return 1;
    const c = d.axis === 'x' ? (z.rect[1] + z.rect[3]) / 2 - d.y : (z.rect[0] + z.rect[2]) / 2 - d.x;
    return c < 0 ? -1 : 1;
  };
  // D216: a swing door's room side (+1 / −1 across its wall: its second zone's) and its hinge end (`hinge`, +1 the +x / +y end)
  const swingOf = (d) => doorSwing(level, d);
  const placeLeaf = (v, open) => {
    const d = v.def, off = open * d.width * 0.98;
    if (d.swing) {
      const [side, hg] = swingOf(d), hw = d.width / 2 - 4, L = d.width - 8, a = open * Math.PI * 0.5, c = Math.cos(a), sn = Math.sin(a);
      // the leaf from its hinge (on the frame, 4 in from the doorway's end): closed across the doorway, open into the room
      const hx = d.axis === 'x' ? d.x + hg * hw : d.x, hy = d.axis === 'x' ? d.y : d.y + hg * hw;
      const dx = d.axis === 'x' ? -hg * c : side * sn, dy = d.axis === 'x' ? side * sn : -hg * c;
      P.set(hx + dx * L / 2, 2, hy + dy * L / 2); Q.setFromAxisAngle(UP, Math.atan2(-dy, dx)); S.set(L, 1, 1);
      M.compose(P, Q, S); v.im.setMatrixAt(v.i, M); v.im.instanceMatrix.needsUpdate = true;
      return;
    }
    // D92 (user: the open gates flickered in the wall): a yard gate first steps out of the wall line, then slides along
    // its outer face (not inside the wall — its picture is taller than the fence and fought the wall's faces)
    const out = d.kind === 'gate' ? Math.min(1, open * 5) * (T / 2 + 2.5) * yardSide(d) : 0;
    if (d.axis === 'x') { P.set(d.x - off, 4, d.y + out); Q.identity(); } else { P.set(d.x + out, 4, d.y - off); Q.setFromAxisAngle(UP, Math.PI / 2); }
    S.set(d.width, 1, 1);
    M.compose(P, Q, S);
    v.im.setMatrixAt(v.i, M);
    v.im.instanceMatrix.needsUpdate = true;
  };
  for (const v of doorViews) placeLeaf(v, 0);
  // D216 (user: "the rooms he must get into — not seen through before: a ceiling over them, no gap, gone once the door is
  // blown"): `level.ceilings` [{ rect, unless / when }] — a deck slab over the room out to its walls' outer faces (over
  // their tops), its rim; shown by the run's facts as the flagged props are (Renderer3D._syncFlagged). Each a little
  // higher than the one before (two meeting over a partition never fight)
  (level.ceilings || []).forEach((c, i) => {
    const [x0, y0, x1, y1] = c.rect, e = H + 0.6 + i * 0.25, w = x1 - x0 + T, d = y1 - y0 + T;
    const g = new THREE.Group();
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 3, d), mats.ceilingDeck);
    slab.position.set((x0 + x1) / 2, e + 1.5, (y0 + y1) / 2);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(w + 2, 1.2, d + 2), mats.ceilingRim);
    rim.position.set((x0 + x1) / 2, e + 0.6, (y0 + y1) / 2);
    for (const m of [slab, rim]) { m.castShadow = shadows; m.receiveShadow = shadows; }
    g.add(slab, rim);
    meshes.push(slab, rim); // (disposed with the scene)
    g.visible = !c.when;
    group.add(g);
    flagged.push({ prop: { when: c.when, unless: c.unless }, mesh: g });
  });
  let lockKey = '';
  const placeLocks = (lockedOf) => {
    let k = 0, key = '';
    for (const d of lockDoors) {
      const locked = lockedOf(d.id);
      key += locked ? '1' : '0';
      for (const s of [-1, 1]) {
        const off = d.width / 2 + 7;
        if (d.axis === 'x') P.set(d.x + off, 44, d.y + s * (T / 2 + 1.2)); else P.set(d.x + s * (T / 2 + 1.2), 44, d.y + off);
        Q.identity(); S.set(1, 1, 1);
        if (d.axis !== 'x') Q.setFromAxisAngle(UP, Math.PI / 2);
        M.compose(P, Q, S);
        lockMesh.setMatrixAt(k, M);
        lockMesh.setColorAt(k, locked ? RED : GREEN);
        k++;
      }
    }
    lockMesh.count = k;
    lockMesh.instanceMatrix.needsUpdate = true;
    if (lockMesh.instanceColor) lockMesh.instanceColor.needsUpdate = true;
    return key;
  };
  lockKey = placeLocks((id) => !!level.doors.find((d) => d.id === id).lock);
  let stateRun = null, lockStates = []; // (D229: update — the run whose door states are looked up)
  const bridges = level.zones.filter((z) => z.bridge && z.steps).map((z) => buildBridge(z, shadows));
  for (const b of bridges) group.add(b.pivot);

  return {
    group,
    meshes,
    targets, // D128: [{ prop, pivot, hitAt }] the range targets (Renderer3D drops / raises them)
    flagged, // D151: [{ prop, mesh }] shown by the run's facts (Renderer3D._syncFlagged)
    /**
     * Door leaves follow the run's door state (only changed doors are written). D229: true when a leaf / a bridge moved
     * (Renderer3D._shadowPass: their shadows); each door's state found once per run (was a search per door per frame),
     * the lamps' red / green compared without a string made each frame (the audit E5).
     */
    update(run) {
      if (!run || !run.doors) return false;
      let moved = false;
      for (const b of bridges) if (b.update(run)) moved = true;
      if (stateRun !== run) {
        stateRun = run;
        for (const v of doorViews) v.st = run.doors.find((x) => x.def === v.def) || null;
        lockStates = lockDoors.map((d) => run.doors.find((x) => x.def === d) || null);
      }
      for (const v of doorViews) {
        const st = v.st;
        if (!st) continue;
        const o = Math.round(st.open * 100) / 100;
        if (o !== v.shown) { v.shown = o; placeLeaf(v, o); moved = true; }
      }
      let same = lockKey.length === lockStates.length;
      for (let i = 0; same && i < lockStates.length; i++) if ((lockKey.charCodeAt(i) === 49) !== !!(lockStates[i] && lockStates[i].locked)) same = false;
      if (!same) lockKey = placeLocks((id) => { const st = run.doors.find((x) => x.id === id); return !!(st && st.locked); });
      return moved;
    },
    dispose() {
      for (const m of meshes) { if (!m.userData.sharedGeometry) m.geometry.dispose(); if (m.userData.ownMaterial) m.material.dispose(); } // (D122: the shared crown model stays)
      for (const m of meshes) if (m.userData.ownTexture) { liveArrays.delete(m.userData.ownTexture); m.userData.ownTexture.dispose(); } // D148
      // D96: their own materials; the merged impostor quads (an instanced model keeps the shared, cached geometry)
      for (const mm of modelMeshes) { mm.material.dispose(); if (!mm.isInstancedMesh) mm.geometry.dispose(); }
      leafGeo.dispose();
      if (gateGeo) gateGeo.dispose();
      for (const b of bridges) b.dispose();
      lockMesh.geometry.dispose();
      for (const c of [...group.children]) group.remove(c);
    },
  };
}

/**
 * D203 (user: "a building is its own zone — through its door, the street simply gone; a roof on it, never seen through;
 * the same for a roof, the underground — no zones merged into one"): a level with `scenes` ({ inside: [area ids],
 * shells: [{ rect, rise, ridge, tiles, gable }] }) is drawn as one picture per area of its zones (zone.area; none — the
 * street, ''), only the hero's shown (`show`). An inside area is its rooms alone (nothing round its walls); from the
 * street a building is its outer walls under its roof (`shells`) — its rooms never seen. Presentation only.
 */
export function buildOfficeScene(level, opts = {}) {
  if (!level.scenes) return buildOneScene(level, opts);
  const areas = sceneAreas(level);
  const atl = (t) => (PROP_MODELS[t] || {}).atlas;
  const keep = [...new Set(['office', 'training', ...level.props.map((p) => atl(p.type)), ...Object.values({ ...SPRITE_WALLS, ...(level.spriteWalls || {}) }).map(atl)].filter(Boolean))];
  const shared = { files: { floorArr: [], wallArr: [] }, mats: {}, holders: { floorArr: { value: null }, wallArr: { value: null } }, tex: [] };
  const group = new THREE.Group(), parts = new Map();
  for (const a of areas) {
    const one = buildOneScene(sceneLevel(level, a), { ...opts, keepAtlases: keep, shared });
    one.group.visible = false;
    group.add(one.group);
    parts.set(a, one);
  }
  for (const k of ['floorArr', 'wallArr']) if (shared.files[k].length) { const t = textureArray(shared.files[k], opts.aniso || 4); shared.holders[k].value = t; shared.tex.push(t); }
  const all = [...parts.values()];
  let shown;
  const out = {
    group,
    scenes: parts,
    meshes: all.flatMap((o) => o.meshes),
    targets: all.flatMap((o) => o.targets),
    flagged: all.flatMap((o) => o.flagged),
    /** The hero's area: its picture alone (an unknown area — the picture stays). */
    show(a) { if (a === shown || !parts.has(a)) return; for (const [k, o] of parts) o.group.visible = k === a; shown = a; },
    update(run) { let moved = false; for (const o of all) if (o.update(run)) moved = true; return moved; }, // (D229: true — something moved)
    dispose() {
      for (const o of all) o.dispose();
      for (const m of Object.values(shared.mats)) m.dispose();
      for (const t of shared.tex) { liveArrays.delete(t); t.dispose(); }
      for (const c of [...group.children]) group.remove(c);
    },
  };
  const z0 = level.playerSpawn ? sceneAreaAt(level, level.playerSpawn.x, level.playerSpawn.y) : undefined;
  out.show(z0 === undefined ? areas[0] : z0);
  return out;
}

/** D205: the cut walls' top inside a building's scene — warm dark (or light grey: `scenes.wallTop: 'light'`); else the plan's black. */
function inTop(level) { const t = level.scenes && level.scenes.wallTop; return level.sceneInside ? (t === 'light' ? 'wallTopInLight' : t === 'steel' ? 'wallTopInSteel' : 'wallTopIn') : 'wallTop'; } // (D216: 'steel')

/** D203: the areas of a level's scenes ('' — the zones with none). */
export function sceneAreas(level) { return [...new Set(level.zones.map((z) => z.area || ''))]; }

/** D203: the area at a ground point ('' — a zone with none), undefined — in no zone (a wall's body, the city round). */
export function sceneAreaAt(level, x, y) {
  for (const z of level.zones) { const r = z.rect; if (x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3]) return z.area || ''; }
  return undefined;
}

/** D203: is an area of the level's scenes in the open (not listed `inside`)? */
export function sceneOutdoor(level, a) { return !(level.scenes && (level.scenes.inside || []).includes(a)); }

/**
 * D203: one area's part of the level — its rooms, the walls along them (an outer wall in both scenes), the things on
 * its ground; what stands in no zone (the city's blocks round it) — the open air's. In the open: the buildings' roofs
 * over their outer walls (`shells`); inside: no ground round it.
 */
function sceneLevel(level, area) {
  const out = sceneOutdoor(level, area), h = level.wallThickness / 2, H = level.wallHeight;
  const here = (a) => (a === undefined ? out : a === area);
  const pt = (x, y) => here(sceneAreaAt(level, x, y));
  const rc = (r) => pt((r[0] + r[2]) / 2, (r[1] + r[3]) / 2);
  const wallHere = (w) => {
    const horiz = w.y0 === w.y1, lo = horiz ? Math.min(w.x0, w.x1) : Math.min(w.y0, w.y1), hi = horiz ? Math.max(w.x0, w.x1) : Math.max(w.y0, w.y1);
    const n = Math.max(1, Math.ceil((hi - lo) / 40));
    let any = false;
    for (let i = 0; i < n; i++) { // (along its body — not its ends: there the next wall's rooms begin)
      const s = lo + ((hi - lo) * (i + 0.5)) / n;
      for (const side of [-1, 1]) {
        const a = horiz ? sceneAreaAt(level, s, w.y0 + side * (h + 4)) : sceneAreaAt(level, w.x0 + side * (h + 4), s);
        if (a === undefined) continue;
        if (a === area) return true;
        any = true;
      }
    }
    return !any && out;
  };
  const zoneArea = (id) => { const z = level.zones.find((q) => q.id === id); return z ? z.area || '' : undefined; };
  const shells = out ? ((level.scenes && level.scenes.shells) || []).map((S) => {
    const e = h + (S.over ?? 8), [x0, y0, x1, y1] = S.rect, eave = (S.h ?? H) + 6;
    return { rect: [x0 - e, y0 - e, x1 + e, y1 + e], eave, height: eave + (S.rise ?? 60), ridge: S.ridge || (x1 - x0 >= y1 - y0 ? 'x' : 'y'), tiles: S.tiles, gable: S.gable };
  }) : [];
  return {
    ...level,
    zones: level.zones.filter((z) => (z.area || '') === area),
    walls: level.walls.filter(wallHere),
    props: level.props.filter((p) => pt(p.x, p.y)),
    doors: level.doors.filter((d) => (d.zones ? d.zones.some((id) => zoneArea(id) === area) : pt(d.x, d.y))),
    lights: (level.lights || []).filter((l) => pt(l.x, l.y)),
    decals: (level.decals || []).filter((d) => pt(d.x, d.y)),
    paint: (level.paint || []).filter((m) => pt(m.x, m.y)),
    overlays: (level.overlays || []).filter((o) => rc(o.rect)),
    blocks: (level.blocks || []).filter((b) => (b.area !== undefined ? b.area === area : rc(b.rect))), // (D213, the QA: the island's rocks stood as pillars round the lamp room — a block may say its area)
    ceilings: (level.ceilings || []).filter((c) => rc(c.rect)), // (D216: a room's ceiling — its own area's picture)
    roofs: out ? [...(level.roofs || []), ...shells] : [],
    noGround: !out,
    sceneInside: !out,
    outY: level.scenes && level.scenes.outY && Number.isFinite(level.scenes.outY[area]) ? level.scenes.outY[area] : level.outY, // D212
  };
}

/**
 * D173 (user: "the gangway already stands there, yet the task makes you wait for it"): a ship's gangway as its own model
 * — a steel deck with tread cleats, its stringers, white handrails on posts — hinged at its top (the zone's high end) and
 * swung up against the hull until the crew lowers it: the angle follows the run (its `task` objective's progress — the
 * cover's 90 s; its `fact` given — down). Plain vertex colours, one mesh; render only (the walk: the zone, its lock).
 */
function buildBridge(z, shadows) {
  const [x0, y0, x1, y1] = z.rect, s = z.steps, alongX = s.axis === 'x';
  const hiAtStart = s.from > s.to, top = Math.max(s.from, s.to), drop = Math.abs(s.from - s.to);
  const run0 = alongX ? x1 - x0 : y1 - y0, width = alongX ? y1 - y0 : x1 - x0, L = Math.hypot(run0, drop);
  const slope = Math.atan2(drop, run0), RAISED = -1.22;
  const parts = [];
  const box = (w, h, d, x, y, zz, hex) => {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
    g.translate(x, y, zz);
    const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    parts.push(g);
  };
  const W = width - 8; // (local: x across, the deck down along +z from the hinge)
  box(W, 2.2, L, 0, -1.1, L / 2, 0x4c535b);                                     // the deck
  for (let i = 1; i < 12; i++) box(W - 4, 0.9, 2, 0, 0.4, (L * i) / 12, 0x8b939c); // the treads' cleats
  for (const sx of [-1, 1]) {
    box(2.4, 6, L, (sx * W) / 2, -1, L / 2, 0x33383e);                          // the stringers
    for (let i = 0; i <= 5; i++) box(1.4, 26, 1.4, (sx * W) / 2, 13, (L * i) / 5, 0xd9dde1); // the handrail posts
    box(1.6, 1.6, L, (sx * W) / 2, 26, L / 2, 0xeef0f2);                          // the handrail
    box(1, 1, L, (sx * W) / 2, 14, L / 2, 0xbfc4c9);                              // the mid rail
  }
  const geo = mergeColored(parts);
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.castShadow = shadows; mesh.receiveShadow = shadows;
  const pivot = new THREE.Group();
  pivot.add(mesh);
  // the hinge: the zone's high end, mid-width; the deck runs towards the low end
  const hx = alongX ? (hiAtStart ? x0 : x1) : (x0 + x1) / 2, hz = alongX ? (y0 + y1) / 2 : hiAtStart ? y0 : y1;
  pivot.position.set(hx, top, hz);
  const yaw = alongX ? (hiAtStart ? -Math.PI / 2 : Math.PI / 2) : hiAtStart ? 0 : Math.PI;
  pivot.rotation.order = 'YXZ';
  pivot.rotation.y = yaw;
  let shown = -1;
  const place = (k) => { pivot.rotation.x = RAISED + (slope - RAISED) * (k * k * (3 - 2 * k)); };
  place(0);
  return {
    pivot,
    update(run) {
      const B = z.bridge, o = run.objective;
      let k = run.has && run.has[B.fact] === true ? 1 : 0;
      if (!k && o && o.id === B.task && run.mode && o.duration > 0) k = Math.min(1, Math.max(0, (run.mode.defendTime || 0) / o.duration));
      k = Math.round(k * 200) / 200;
      if (k !== shown) { shown = k; place(k); return true; } // (D229: it moved)
      return false;
    },
    dispose() { geo.dispose(); mesh.material.dispose(); },
  };
}

/** Merges non-indexed geometries with position / normal / colour. */
function mergeColored(list) {
  let n = 0;
  for (const g of list) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  for (const g of list) {
    const c = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); col.set(g.attributes.color.array, o * 3);
    o += c; g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}

/** D88: a gate leaf 1 unit wide (scaled to the door's width like the box leaves), the mesh gate's front picture. */
function gateLeafGeometry(wallH) {
  const A = VIEW_ATLASES.training, item = A.items.mesh_gate_closed;
  const rect = item && (item.front || item.back);
  const g = new THREE.PlaneGeometry(1, 1).toNonIndexed();
  const h = rect ? Math.max(wallH, (PROP_TYPES.mesh_gate_closed.w * rect[3]) / rect[2]) : wallH;
  g.scale(1, h, 1);
  g.translate(0, h / 2 - 4, 0); // (the leaves are placed 4 above the floor)
  if (rect) {
    const [rx, ry, rw, rh] = rect, uv = g.attributes.uv;
    const u0 = (rx + 0.5) / A.width, u1 = (rx + rw - 0.5) / A.width, v0 = 1 - (ry + rh - 0.5) / A.height, v1 = 1 - (ry + 0.5) / A.height;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) > 0.5 ? u1 : u0, uv.getY(i) > 0.5 ? v1 : v0);
  }
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
  return g;
}

/**
 * D83: wall lights along the inside of every room's north wall (the face the camera sees) — one per ~260 units, kept
 * clear of door gaps and of other things hung on that wall. Render-only props (render3d/officeLights.js lights them).
 */
function wallLights(level) {
  const out = [], T = level.wallThickness;
  for (const z of level.zones) {
    if (z.wallLights === false) continue;
    const [x0, y0, x1] = z.rect;
    const wall = level.walls.find((w) => w.y0 === w.y1 && w.y0 === y0 && Math.min(w.x0, w.x1) <= x0 + 1 && Math.max(w.x0, w.x1) >= x1 - 1 && w.style !== 'glass');
    if (!wall) continue;
    const n = Math.max(1, Math.round((x1 - x0) / 260));
    for (let i = 0; i < n; i++) {
      const x = x0 + ((i + 0.5) * (x1 - x0)) / n;
      const y = y0 + T / 2 + 1.5;
      if ((wall.gaps || []).some(([a, b]) => x > a - 30 && x < b + 30)) continue;
      if (level.props.some((p) => { const t = PROP_TYPES[p.type]; return t && t.wall && Math.abs(p.y - y) < 14 && Math.abs(p.x - x) < (t.w / 2 + 26); })) continue;
      out.push({ type: 'wall_light', x, y, rot: 0 });
    }
  }
  return out;
}

/** The building's outer rectangle: the walls that bound most rooms (the stairwell sticks out of it). */
function buildingRect(level) {
  if (level.buildingRect) return level.buildingRect; // D145: the office floor itself (its parking / street are not the façade)
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const z of level.zones) {
    if (z.id === 'stairs') continue;
    x0 = Math.min(x0, z.rect[0]); y0 = Math.min(y0, z.rect[1]); x1 = Math.max(x1, z.rect[2]); y1 = Math.max(y1, z.rect[3]);
  }
  return [x0, y0, x1, y1];
}
