// D222 (user: "the cars — their fronts and backs square and unreal: real models, rounded, of real sizes"): every car of
// the game is the code-built car (render3d/ChaseCar.js buildCar — a rounded lofted body, its cabin, glass, lights,
// wheels) of its body kind and paint, no longer the level atlas' pictures pulled over a hull. Sizes in game units
// (1 m ≈ 30; the hero 56 — 1.87 m): a saloon ~4.7 × 1.8 × 1.45 m, a hatchback ~4.1 m, a van ~5.4 × 2 × 2.2 m.

/** A body's colours: [base, highlight, shade, dark (the sill), flank (the lower sides — a police car's blue band)]. */
export const CAR_PAINTS = {
  silver: [0xa9b0ba, 0xc9cfd8, 0x8d949e, 0x4a4e55, 0x7c838c],
  black: [0x1e2024, 0x3a3e45, 0x141619, 0x0a0b0c, 0x1a1c20],
  darkGray: [0x3d4147, 0x5b6067, 0x2d3035, 0x15171a, 0x34383d],
  burgundy: [0x6e1a24, 0x8c2a36, 0x541219, 0x2a080c, 0x5a1520],
  red: [0x9a1d1d, 0xbe3a32, 0x761515, 0x380a0a, 0x841919],
  blue: [0x25496f, 0x3e6691, 0x1b3653, 0x0d1a28, 0x214061],
  white: [0xd9dbde, 0xf1f2f3, 0xb9bcc0, 0x5c6066, 0xa7aaae],
  green: [0x2e4a3c, 0x46644f, 0x223a2e, 0x101a14, 0x283f33],
  police: [0xe2e5e9, 0xf6f7f8, 0xc2c7cc, 0x4f5459, 0x1d3a7a], // (white, the blue band low on its sides)
};

/**
 * The cars by their old atlas picture (`atlas/view` — the props' propModels and the chase's traffic name them so):
 * { kind (CAR_SHAPES), paint, size: [length, width, height], police }.
 */
export const CAR_LOOKS = {
  'marseille_l01/dark_gray_sedan': { kind: 'sedan', paint: CAR_PAINTS.darkGray, size: [140, 54, 44] },
  'marseille_l01/black_sedan': { kind: 'sedan', paint: CAR_PAINTS.black, size: [143, 55, 44] },
  'marseille_l01/silver_sedan': { kind: 'sedan', paint: CAR_PAINTS.silver, size: [145, 55, 44] },
  'marseille_l01/silver_hatchback': { kind: 'hatch', paint: CAR_PAINTS.silver, size: [122, 53, 45] },
  'marseille_l01/red_compact': { kind: 'compact', paint: CAR_PAINTS.red, size: [116, 52, 45] },
  'marseille_l01/blue_wagon': { kind: 'wagon', paint: CAR_PAINTS.blue, size: [143, 54, 45] },
  'marseille_l01/white_van': { kind: 'van', paint: CAR_PAINTS.white, size: [162, 60, 66] },
  'marseille_l02/police_hatchback': { kind: 'hatch', paint: CAR_PAINTS.police, size: [123, 53, 45], police: true },
  'marseille_l02/police_van': { kind: 'van', paint: CAR_PAINTS.police, size: [162, 60, 68], police: true },
  'europe_l05/sedan_burgundy_lights_on': { kind: 'sedan', paint: CAR_PAINTS.burgundy, size: [150, 57, 43.5] },
  'europe_l05/suv_green_lights_on': { kind: 'suv', paint: CAR_PAINTS.green, size: [147, 60, 54] },
  'istanbul_l07/sedan_black_off': { kind: 'sedan', paint: CAR_PAINTS.black, size: [150, 56, 43.5] },
  'istanbul_l07/sedan_silver_on': { kind: 'sedan', paint: CAR_PAINTS.silver, size: [139.5, 54.6, 43.5] },
  'istanbul_l07/van_white_off': { kind: 'van', paint: CAR_PAINTS.white, size: [159, 60, 64] },
};
