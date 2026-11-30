// Cross-system tuning values (04_ARCH §9, 02_SPEC §5–6). KILL LIST (D78): only what the mission systems use.

export const DAMAGE = {
  minDamage: 1,                // clamp
  illuminatedBonus: 0,         // no light beam in KILL LIST
  // where a bullet lands relative to the target's facing (the hero's rounds into enemies). D161 (user, the audit: the
  // flank was punished — the side took ×0.85, the back ×1): the side × sideMult, the back × backMult — going round
  // an enemy pays
  directional: { frontCos: 0.5, backCos: -0.5, sideMult: 1, backMult: 1.5 },
};

export const PROJECTILES = {
  radius: 3,
  rangeSlack: 1.1,             // a bullet flies up to range × slack, then disappears
  maxHitsCap: 4,               // hard cap of distinct targets per bullet (1 + penetration)
};

export const CAPS = {
  projectiles: 200,            // hero + enemy rounds; the oldest is recycled only if the pool is full
  particles: 240,              // decorative; scaled by the quality preset
};
