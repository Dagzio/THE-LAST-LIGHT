// D83 (user request: "the lighting as in the level reference — a night office lit by its lamps"): baked lights of the
// office. No real-time lights are added (weak phones): every light is drawn as a soft additive pool on the floor (one
// mesh for the level) and tints the furniture sprites near it (vertex colours of the sprite cards). The key light of
// the renderer still casts the shadows; the hemisphere fill is dimmed for the night.
// Where the lights are: the rooms' ceiling lights (data: zone.light — the room's mood), lights that come with props
// (screens, lamps, the reception's LED strip, vending machines, server racks) and the level's own list (alarms).
/** Light kinds: colour, pool radius (units), power (pool brightness / sprite lift), stretch of the pool (x, z). */
export const LIGHT_KINDS = {
  ceiling: { color: [1.0, 0.88, 0.7], radius: 160, power: 0.48 },
  cool: { color: [0.8, 0.9, 1.0], radius: 160, power: 0.42 },
  dim: { color: [1.0, 0.84, 0.62], radius: 140, power: 0.3 },
  lamp: { color: [1.0, 0.64, 0.3], radius: 105, power: 1.0 },
  desk: { color: [1.0, 0.72, 0.42], radius: 50, power: 0.85 },
  screen: { color: [0.42, 0.68, 1.0], radius: 54, power: 0.6 },
  vend: { color: [0.75, 0.9, 1.0], radius: 52, power: 0.62 },
  rack: { color: [0.3, 0.75, 1.0], radius: 34, power: 0.42 },
  red: { color: [1.0, 0.18, 0.12], radius: 105, power: 0.75 },
  led: { color: [1.0, 0.72, 0.42], radius: 48, power: 0.9 },
  wall: { color: [1.0, 0.92, 0.8], radius: 80, power: 0.6 }, // (D199, the audit FL-02: 0.4 → 0.6 — the sconces' pools seen under the night's light)
  // D148 (Marseille 2–3): the bars' neon over the alleys, the terminal's floodlights
  neonPink: { color: [1.0, 0.3, 0.72], radius: 90, power: 0.55 },
  neonCyan: { color: [0.3, 0.88, 1.0], radius: 90, power: 0.55 },
  flood: { color: [0.92, 0.95, 1.0], radius: 260, power: 0.5 },
  // D164: a street light's pool — warm white, wide, under its head over the road
  street: { color: [1.0, 0.76, 0.48], radius: 145, power: 1.25 },
};

/** Room moods (zone.light): which ceiling light kind, how dense the grid (units between lights). */
const MOODS = {
  warm: { kind: 'ceiling', step: 230 },
  cool: { kind: 'cool', step: 260 },
  dim: { kind: 'dim', step: 300 },
  dark: { kind: 'dim', step: 0 },     // no ceiling lights: lit by its own lamps / screens only
  day: { kind: 'dim', step: 0 },      // D88: outdoors in daylight (the training ground): no pools, lit everywhere
};

/** Lights that come with a prop: [kind, forward offset (towards its front), sideways, stretch x, stretch z]. */
export const PROP_LIGHTS = { // (D205: exported — the chase's knockable lamps draw their own)
  workstation: [['screen', 6, 0, 1.3, 0.9]],
  terminal: [['screen', 4, 0, 1.2, 0.9]],
  console: [['screen', 10, 0, 2.6, 1.0]],
  reception: [['led', 26, 0, 3.4, 0.55]],
  vending: [['vend', 18, 0, 1.0, 1.0]],
  coffee_counter: [['desk', 14, 0, 1.4, 1.0]],
  server_rack: [['rack', 16, 0, 1, 1]],
  server_rack_open: [['rack', 16, 0, 1, 1]],
  floor_lamp: [['lamp', 0, 0, 1, 1]],
  desk_lamp: [['desk', 0, 0, 1, 1]],
  wall_light: [['wall', 14, 0, 1.6, 0.8]],
  alarm_light: [['red', 10, 0, 1, 1]],
  tv_wall: [['screen', 18, 0, 2.2, 0.8]],
  // D145: the parking (Marseille, level 1): cold strip lights on its walls, the booth's monitors, the street lantern
  strip_light: [['cool', 26, 0, 1.7, 0.9]],
  booth_desk: [['screen', 10, 0, 2.0, 1.0]],
  street_lantern: [['lamp', 0, 0, 1.5, 1.5]],
  // D148: Marseille levels 2–3
  mf_lamp: [['lamp', 0, 0, 1, 1]], mf_lamp_small: [['desk', 0, 0, 1.2, 1.2]], mf_sconce: [['wall', 14, 0, 1.4, 0.9]],
  mf_entry_lantern: [['lamp', 16, 0, 1.5, 1.5]], mf_roof_lantern: [['lamp', 12, 0, 1.2, 1.2]], mf_alley_lantern: [['lamp', 14, 0, 1.3, 1.3]],
  mf_neon_pink: [['neonPink', 12, 0, 1.6, 0.9]], mf_neon_cyan: [['neonCyan', 12, 0, 1.6, 0.9]],
  mt_jetty_lantern: [['lamp', 0, 0, 1.4, 1.4]], mt_fence_lantern: [['lamp', 12, 0, 1.2, 1.2]], mt_gooseneck: [['lamp', 18, 0, 1.4, 1.4]],
  mt_caged_lantern: [['lamp', 12, 0, 1.2, 1.2]], mt_work_light: [['cool', 18, 0, 1.2, 1.0]],
  mt_monitor_blue: [['screen', 6, 0, 1, 1]], mt_monitor_cyan: [['screen', 6, 0, 1, 1]], mt_mast: [['flood', 0, 0, 1, 1]],
  street_light: [['street', 54, 0, 1.25, 1.0]], // D164: the pool under its head (the arm reaches 54 over the road)
  // D169: Corvin's plant — the caged lamps on its walls, the gate's red beacons, the server crates' LEDs, the screens
  ee_lamp: [['lamp', 16, 0, 1.4, 1.2]], ee_beacon: [['red', 10, 0, 0.8, 0.8]], ee_servers: [['rack', 22, 0, 1.2, 1.0]],
  ee_laptop: [['screen', 4, 0, 0.8, 0.8]], ee_desk_lamp: [['desk', 0, 0, 1, 1]],
  // D170: Corvin's mansion — its sconces and lanterns, lamps, the chandelier, the fire, the monitors, the garage's lights
  em_interior_sconce_on: [['wall', 14, 0, 1.3, 0.9]], em_wall_lantern_on: [['lamp', 14, 0, 1.2, 1.1]],
  em_pier_lantern_on: [['lamp', 0, 0, 1, 1]], em_garden_lamp_on: [['lamp', 0, 0, 1.3, 1.3]],
  em_shaded_lamp_on: [['desk', 0, 0, 1.2, 1.2]], em_brass_desk_lamp_on: [['desk', 0, 0, 1.1, 1.1]],
  em_study_floor_lamp_on: [['lamp', 0, 0, 1.1, 1.1]], em_chandelier_on: [['ceiling', 0, 0, 1.4, 1.4]],
  em_billiard_light_on: [['ceiling', 0, 0, 1.3, 0.8]], em_candelabrum_lit: [['desk', 0, 0, 0.9, 0.9]],
  em_fireplace_lit: [['lamp', 22, 0, 1.6, 1.2]], em_cctv_desk_on: [['screen', 12, 0, 2.2, 1.0]],
  em_garage_pendant_on: [['lamp', 0, 0, 1, 1]], em_garage_strip_on: [['cool', 14, 0, 1.4, 0.8]],
  em_window_mansion_glass_warm: [['led', 10, 0, 1.2, 0.8]],
  // D176: Istanbul, level 6 — the bazaar's brass lanterns, the shops' pendants and globes, the café's table lamps, the
  // cistern's few work lamps
  ib_wall_lantern_on: [['lamp', 14, 0, 1.2, 1.1]], ib_pendant_on: [['dim', 0, 0, 0.6, 0.6]], ib_globe_on: [['dim', 0, 0, 0.55, 0.55]], // (D181: a soft warm glow — white blobs in the sunset before)
  ib_table_lamp_on: [['desk', 0, 0, 0.9, 0.9]], ib_utility_lantern_on: [['lamp', 12, 0, 1.4, 1.3]],
  // D185: Istanbul, level 7 — the station: the garden's lamps and the gate's lanterns, the walls' sconces, the windows'
  // warm glow on the garden, the desks' lamps and screens, the security room's bank of screens and rack, the radio sets,
  // the yard's floodlights, the booth, Lyra's headlights
  rs_garden_lamp_lit: [['lamp', 0, 0, 1.2, 1.2]], rs_gate_lantern_lit: [['lamp', 0, 0, 1, 1]], rs_ground_uplight_lit: [['led', 0, 0, 0.6, 0.6]],
  rs_exterior_sconce_lit: [['lamp', 14, 0, 1.1, 1.0]], rs_interior_sconce_lit: [['wall', 12, 0, 1.1, 0.9]],
  rs_front_window_lit: [['led', 12, 0, 1.0, 0.7]], rs_rear_window_lit: [['led', 10, 0, 0.7, 0.6]], rs_floor_lamp_lit: [['lamp', 0, 0, 0.9, 0.9]],
  rs_desk_lamp_lit: [['desk', 0, 0, 1, 1]], rs_chief_terminal_on: [['screen', 4, 0, 1, 0.8]], rs_cctv_desk_on: [['screen', 14, 0, 2.4, 1.0]],
  rs_server_rack_on: [['rack', 16, 0, 1, 1]], rs_radio_rack_on: [['rack', 14, 0, 1.2, 1]], rs_wall_floodlight_lit: [['flood', 40, 0, 0.7, 0.6]],
  rs_pole_floodlight_lit: [['flood', 0, 0, 0.8, 0.8]], rs_booth_window_lit: [['lamp', 10, 0, 0.7, 0.6]], rs_garage_strip_lit: [['cool', 14, 0, 1.2, 0.7]],
  // D200 (the audit VI-10: no Alps lamp cast any light — the pools were hand-placed, often on bare ground): the villa's
  // sconces, the façade's uplights, the table lamps, the road's bollards, the garage's blue strips, the pool's lights
  av_villa_wall_sconce_on: [['wall', 12, 0, 1.1, 0.9]], av_facade_uplight_on: [['led', 0, 0, 0.6, 0.6]],
  av_compact_table_lamp_on: [['desk', 0, 0, 1, 1]], av_lounge_table_lamp_on: [['desk', 0, 0, 1, 1]],
  av_road_bollard_on: [['lamp', 0, 0, 0.55, 0.5]], av_garage_blue_strip_on: [['cool', 10, 0, 1.2, 0.6]], av_pool_recessed_light_on: [['screen', 0, 0, 0.8, 0.8]],
  // (the audit LB-06: the lab's light bars and its racks' LEDs)
  al_lab_horizontal_light_on: [['cool', 10, 0, 1.6, 0.6]], al_lab_vertical_light_on: [['cool', 8, 0, 0.6, 1.2]], al_server_rack_on: [['rack', 16, 0, 1, 1]],
  // D212: the oil platform — its work lamps and bollard lamps (warm sodium), the rails' cold deck lights and strip
  // lights, the red obstruction beacons on the legs and the rails; the living block's strips, the helipad's lights
  tp_work_lamp_on: [['lamp', 0, 0, 0.8, 0.8]], tp_short_lamp_on: [['lamp', 0, 0, 0.9, 0.9]], tp_tall_lamp_on: [['lamp', 0, 0, 1.2, 1.2]],
  tp_deck_light_on: [['cool', 26, 0, 1.2, 1.0]], tp_rail_light_on: [['cool', 14, 0, 0.6, 0.6]], tp_strip_light_on: [['cool', 18, 0, 1.4, 0.8]],
  tp_door_light_on: [['lamp', 18, 0, 0.9, 0.8]], tp_post_beacon_on: [['red', 0, 0, 0.7, 0.7]], // (the legs' beacons hang high over the sea: their glow only — no pool)
  tq_interior_strip_on: [['cool', 26, 0, 1.5, 0.9]], tq_desk_lamp_on: [['desk', 0, 0, 1.2, 1.2]], tq_exam_lamp_on: [['cool', 20, 0, 0.9, 0.9]],
  tq_beacon_post_on: [['red', 0, 0, 0.7, 0.7]], tq_inset_pad_light_on: [['lamp', 0, 0, 0.7, 0.7]], tq_rail_floodlight_on: [['flood', 60, 0, 0.6, 0.6]],
  tq_twin_worklight_on: [['flood', 40, 0, 0.7, 0.7]], tq_server_container_open: [['rack', 46, 0, 2.0, 1.2]], tq_server_rack_on: [['rack', 30, 0, 0.8, 1.2]],
  // D213: Skerry — the shelter's lamps, the masts' red beacons, the lamp room's lens and screens, the stair's lamp
  sk_work_light_on: [['lamp', 30, 0, 1.4, 1.2]], sk_entry_light_on: [['lamp', 20, 0, 1.0, 0.9]], sk_stair_light_on: [['lamp', 16, 0, 0.8, 0.8]],
  sk_lens: [['lamp', 0, 0, 2.6, 2.6]], sk_monitor_radar_on: [['screen', 8, 0, 1, 0.8]], sk_monitor_wave_on: [['screen', 8, 0, 1, 0.8]],
};

/**
 * D164 (user: the light from the lamp itself, not only a patch on the ground): where an outdoor lamp's light is — its
 * head. Render only: a glow there (render3d/OfficeScene.js), on a rainy level its reflection on the wet ground towards
 * the camera (`wet`: a standing lamp — a wall lamp's ground is not known). [forward, sideways, height, size, kind, wet]
 */
export const LAMP_GLOWS = {
  street_light: [54, 0, 177, 84, 'street', true],
  street_lantern: [0, 0, 90, 46, 'lamp', true],
  mt_jetty_lantern: [0, 0, 26, 24, 'lamp', true],
  mt_fence_lantern: [7, 0, 57, 26, 'lamp'], mt_caged_lantern: [6, 0, 61, 24, 'lamp'], mt_gooseneck: [8, 0, 59, 26, 'lamp'],
  mf_alley_lantern: [8, 0, 63, 28, 'lamp'], mf_entry_lantern: [8, 0, 58, 28, 'lamp'], mf_roof_lantern: [5, 0, 57, 20, 'lamp'],
  ib_wall_lantern_on: [7, 0, 62, 24, 'lamp'], ib_utility_lantern_on: [6, 0, 58, 22, 'lamp'], // D176
  rs_garden_lamp_lit: [0, 0, 66, 26, 'lamp', true], rs_gate_lantern_lit: [0, 0, 10, 22, 'lamp'] /* (D200, the audit ST-04: on its pier — its elev is added) */, rs_exterior_sconce_lit: [6, 0, 68, 22, 'lamp'], // D185
  rs_pole_floodlight_lit: [0, 0, 148, 40, 'flood', true],
  // D199 (the audit FL-02): the flat's lamps glow on their fixtures (not only a pool on the floor)
  mf_sconce: [6, 0, 58, 16, 'wall'], mf_lamp: [0, 0, 27, 18, 'lamp'], mf_lamp_small: [0, 0, 26, 12, 'desk'],
  ee_highbay: [0, 0, 100, 26, 'ceiling'], // D200 (the audit FA-06): the plant hall's high-bay lamps over its pools
  // D200 (the audit MA-08: the mansion's lanterns lit the ground but their heads were black): their glows
  em_wall_lantern_on: [7, 0, 58, 20, 'lamp'], em_pier_lantern_on: [0, 0, 8, 18, 'lamp'], em_garden_lamp_on: [0, 0, 46, 22, 'lamp', true],
  // D212: the platform's lamps glow at their heads (the wet deck mirrors the standing ones)
  tp_work_lamp_on: [0, 0, 8, 16, 'lamp', true], tp_short_lamp_on: [0, 0, 19, 18, 'lamp', true], tp_tall_lamp_on: [0, 0, 49, 24, 'lamp', true],
  tp_deck_light_on: [0, 0, 42, 24, 'cool', true], tp_rail_light_on: [2, 0, 28, 12, 'cool'], tp_post_beacon_on: [0, 0, 34, 16, 'red', true],
  tp_column_beacon_on: [4, 0, 8, 18, 'red'], tp_door_light_on: [3, 0, 3, 14, 'lamp'],
  tq_beacon_post_on: [0, 0, 42, 16, 'red', true], tq_inset_pad_light_on: [0, 0, 3, 14, 'lamp'], tq_twin_worklight_on: [4, 0, 72, 30, 'flood', true],
  tq_rail_floodlight_on: [4, 0, 3, 16, 'flood'],
  sk_work_light_on: [3, 0, 2, 16, 'lamp'], sk_entry_light_on: [3, 0, 3, 14, 'lamp'], sk_stair_light_on: [3, 0, 4, 12, 'lamp'], sk_mast_beacon_on: [0, 0, 6, 20, 'red'], // D213
  // D225 (the lighting audit L8: indoors the lamps' shades were lit, their light not seen): the rooms' lamps glow too —
  // the sconces and wall strips at their mounts (render3d/propViews: `at`), the floor and table lamps at their shades
  wall_light: [1, 0, 66, 30, 'wall'], floor_lamp: [0, 0, 45, 24, 'lamp'], desk_lamp: [2.6, 0, 11, 12, 'desk'],
  em_interior_sconce_on: [4, 0, 61, 18, 'wall'], em_shaded_lamp_on: [0, 0, 11, 14, 'desk'], em_brass_desk_lamp_on: [0, 0, 11, 12, 'desk'],
  em_study_floor_lamp_on: [0, 0, 44, 24, 'lamp'], em_candelabrum_lit: [0, 0, 12, 10, 'desk'], em_chandelier_on: [0, 0, 10, 40, 'ceiling'],
  em_billiard_light_on: [0, 0, 3, 34, 'ceiling'], em_garage_pendant_on: [0, 0, 4, 18, 'lamp'],
  rs_interior_sconce_lit: [4, 0, 60, 16, 'wall'], rs_floor_lamp_lit: [0, 0, 41, 22, 'lamp'], rs_desk_lamp_lit: [0, 0, 10, 12, 'desk'],
  av_villa_wall_sconce_on: [3, 0, 56, 16, 'wall'], av_compact_table_lamp_on: [0, 0, 9, 12, 'desk'], av_lounge_table_lamp_on: [0, 0, 13, 14, 'desk'],
  ee_lamp: [5, 0, 70, 20, 'lamp'], ee_desk_lamp: [0, 0, 9, 10, 'desk'], tq_desk_lamp_on: [0, 0, 10, 12, 'desk'], ib_table_lamp_on: [0, 0, 7, 10, 'desk'],
};

/**
 * D225 (the lighting audit L7: a sconce lit the floor, never its own wall): a wall lamp's wash on its wall — render only
 * (render3d/OfficeScene.js: a soft patch just off the wall face, cut to the wall's piece and its room, under its top).
 * [back, height, width, tall, kind] — back: the wall face behind the prop's spot (along its front; a model's spot is on
 * the face, the code-built wall_light stands 1.5 off it), height: the lamp's over its floor, width × tall: the wash.
 */
export const WALL_WASH = {
  wall_light: [-1.5, 66, 130, 96, 'wall'],
  mf_sconce: [0, 58, 76, 90, 'wall'], em_interior_sconce_on: [0, 60, 76, 90, 'wall'], rs_interior_sconce_lit: [0, 58.5, 76, 90, 'wall'],
  av_villa_wall_sconce_on: [0, 54, 70, 84, 'wall'],
  // (the wall strips: a wide low wash)
  strip_light: [0, 70, 110, 70, 'cool'], em_garage_strip_on: [0, 84, 100, 70, 'cool'], rs_garage_strip_lit: [0, 78, 90, 64, 'cool'],
  tq_interior_strip_on: [0, 68, 104, 70, 'cool'], al_lab_horizontal_light_on: [0, 74, 96, 64, 'cool'],
};

/**
 * Every light of a level: { x, z, kind, sx, sz } (sx / sz — the pool's stretch).
 * @param {object} level data/levels/*.js
 */
export function levelLights(level) {
  const out = [];
  for (const z of level.zones) {
    const mood = MOODS[z.light || 'warm'] || MOODS.warm;
    if (!mood.step) continue;
    const [x0, y0, x1, y1] = z.rect;
    const nx = Math.max(1, Math.round((x1 - x0) / mood.step)), ny = Math.max(1, Math.round((y1 - y0) / mood.step));
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      out.push({ x: x0 + ((i + 0.5) * (x1 - x0)) / nx, z: y0 + ((j + 0.5) * (y1 - y0)) / ny, kind: mood.kind, sx: 1, sz: 1 });
    }
  }
  for (const p of level.props) {
    const list = PROP_LIGHTS[p.type];
    if (!list || p.lit === false) continue;
    const rot = (p.rot | 0) & 3, B = (rot * Math.PI) / 2 + (p.yaw || 0); // (D189: + its own turn — a lamp along a bending road)
    const fx = p.yaw ? -Math.sin(B) : [0, -1, 0, 1][rot], fz = p.yaw ? Math.cos(B) : [1, 0, -1, 0][rot]; // the prop's front: south at 0, west at 1, north at 2, east at 3
    for (const [kind, f, s, sx, sz] of list) {
      const turned = p.yaw ? Math.abs(Math.sin(B)) > 0.707 : rot % 2 === 1;
      out.push({ x: p.x + fx * f - fz * s, z: p.y + fz * f + fx * s, kind, sx: turned ? sz : sx, sz: turned ? sx : sz });
    }
  }
  for (const l of level.lights || []) out.push({ x: l.x, z: l.y, kind: l.kind, sx: l.sx || 1, sz: l.sz || 1 });
  return out.filter((l) => LIGHT_KINDS[l.kind]);
}

/** The light reaching a floor point (x, z) → out [r, g, b] (0 = only the night ambient). */
export function lightAt(lights, x, z, out = [0, 0, 0]) {
  out[0] = out[1] = out[2] = 0;
  for (const l of lights) {
    const K = LIGHT_KINDS[l.kind], R = K.radius;
    const dx = (x - l.x) / (R * l.sx), dz = (z - l.z) / (R * l.sz), t = dx * dx + dz * dz;
    if (t >= 1) continue;
    const f = (1 - t) * (1 - t) * K.power;
    out[0] += K.color[0] * f; out[1] += K.color[1] * f; out[2] += K.color[2] * f;
  }
  return out;
}
