// D228 (user: "at the start, beyond the fence — a full black void; model the empty places round the levels"): the city
// round the office block (Marseille, at night) — render only, out of every walk: the pavement all round (office.js
// `outside`), the street past the lobby going on east of the block and before the lobby, streets along the block's
// north, west and east sides and south beyond the parking, their dashed middle lines; the neighbours' houses across them
// (limestone, plaster, brick; flat or tiled roofs; their fronts to the camera lit by rows of windows — `windows`),
// street lights and plane trees on the pavements. World units (x → east, y → south), merged into data/levels/office.js.

const ROAD = (rect) => ({ rect, h: 0.3, wall: 'limestone', roof: 'flat', top: 'road', lip: false });
const HOUSE = (rect, h, wall, roof, windows = 0, extra = {}) => ({ rect, h, wall, ...(roof === 'flat' ? { roof: 'flat' } : { ridge: roof, rise: 46 }), windows, ...extra });
// a road's middle line: dashes `step` apart along x (`along` 'x') or y
const DASHES = (along, at, from, to, step = 130) => {
  const out = [];
  for (let s = from + 40; s < to - 30; s += step) out.push(along === 'x' ? { x: s, y: at, w: 72, d: 3.5 } : { x: at, y: s, w: 72, d: 3.5, r: Math.PI / 2 });
  return out;
};

export const OFFICE_CITY = {
  blocks: [
    // the roads (slabs of asphalt over the pavement)
    ROAD([2372, 1790, 3300, 1990]),   // the main street going on east past the site fence
    ROAD([572, 1790, 1948, 1978]),    // …and before the lobby (a kerb's width off the stairwell's, the parking's, the corner's walls)
    ROAD([-700, -240, 3300, 60]),     // the street north of the block
    ROAD([-240, 60, 60, 3500]),       // …west of it
    ROAD([2440, 60, 2740, 1790]),     // …east of it, into the main street
    ROAD([60, 2900, 3300, 3200]),     // …south beyond the parking
    // the houses across the north street
    HOUSE([-700, -900, 300, -300], 200, 'limestone', 'flat', 3),
    HOUSE([330, -820, 1000, -300], 150, 'plaster', 'x', 2),
    HOUSE([1030, -900, 1700, -300], 240, 'brick', 'flat', 3),
    HOUSE([1730, -860, 2400, -300], 180, 'limestone', 'x', 2),
    HOUSE([2430, -900, 3300, -300], 210, 'plaster', 'flat', 3),
    // …across the west street
    HOUSE([-900, 100, -300, 900], 190, 'brick', 'flat', 3),
    HOUSE([-880, 930, -300, 1700], 160, 'limestone', 'y', 2),
    HOUSE([-900, 1730, -300, 2500], 220, 'plaster', 'flat', 3),
    HOUSE([-860, 2530, -300, 3300], 170, 'brick', 'y', 2),
    // …across the east street, north of the main street
    HOUSE([2800, 100, 3400, 800], 200, 'limestone', 'flat', 3),
    HOUSE([2800, 830, 3400, 1720], 180, 'plaster', 'y', 2),
    // …across the main street, east of the parking's ramp
    HOUSE([2200, 2080, 2760, 2600], 190, 'brick', 'flat', 3),
    HOUSE([2790, 2080, 3400, 2700], 230, 'limestone', 'flat', 3),
    // …across the south street
    HOUSE([-300, 3230, 900, 3800], 180, 'plaster', 'flat', 2),
    HOUSE([930, 3230, 2000, 3800], 220, 'brick', 'flat', 3),
    HOUSE([2030, 3230, 3300, 3800], 170, 'limestone', 'x', 2),
  ],
  // (`scenery`: things drawn only — no body, no light in the stealth map: their lamps light the picture alone)
  scenery: [
    // street lights over the roads (their arm over the road: `rot` — the way it reaches)
    ...[700, 1100, 1500].map((x) => ({ type: 'street_light', x, y: 1752, rot: 0 })),
    ...[2560, 2900, 3220].map((x) => ({ type: 'street_light', x, y: 1752, rot: 0 })),
    ...[2380, 2900, 3220].map((x) => ({ type: 'street_light', x, y: 2030, rot: 2 })),
    ...[400, 900, 1400, 1900, 2350].map((x) => ({ type: 'street_light', x, y: 92, rot: 2 })),
    ...[700, 1300, 2000, 2700].map((y) => ({ type: 'street_light', x: 92, y, rot: 1 })),
    ...[400, 1000, 1500].map((y) => ({ type: 'street_light', x: 2408, y, rot: 3 })),
    ...[600, 1500, 2400].map((x) => ({ type: 'street_light', x, y: 2870, rot: 0 })),
    // plane trees in their pits
    ...[[900, 1752], [1300, 1752], [1700, 1752], [2740, 1752], [3060, 1752], [650, 95], [1150, 95], [1650, 95], [2150, 95], [95, 1000], [95, 1650], [95, 2350], [2405, 700], [2405, 1250], [2560, 2032], [3060, 2032]]
      .flatMap(([x, y]) => [{ type: 'tree_pit', x, y }, { type: 'street_tree', x, y }]),
  ],
  paint: [
    ...DASHES('x', 1890, 2360, 3300), ...DASHES('x', 1890, 560, 1960), ...DASHES('x', -90, -700, 3300),
    ...DASHES('y', -90, 60, 3500), ...DASHES('y', 2590, 60, 1790), ...DASHES('x', 3050, 60, 3300),
  ],
};
