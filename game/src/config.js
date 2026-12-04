// LETTERFALL — config: one place for every tuning number.
// 90 seconds, 3 lives: the game ends when the clock hits zero or the lives run out.
export const CONFIG = {
  WIDTH: 720,
  HEIGHT: 1280,
  // Playfield: tiles spawn below the HUD strip and fall to the bottom edge.
  HUD_HEIGHT: 216,
  DURATION_MS: 90000,
  LIVES: 3,

  TILE_SIZE: 78,
  BASE_SPEED: 150, // px per second at level 1
  SPEED_PER_LEVEL: 18,
  SPEED_MAX: 340,

  DECOY_INTERVAL_MS: 950, // ms between decoy spawns at level 1
  DECOY_MIN_INTERVAL_MS: 520,
  BOMB_INTERVAL_MS: 6500,
  BOMB_MIN_LEVEL: 3,
  TARGET_RESPAWN_MS: 650, // ms after a catch/miss before the next needed letter drops
  MAX_TILES: 14,

  POINTS_PER_LETTER: 10,
  COMBO_STEP: 5, // every 5 combo raises the multiplier by 1
  MULT_MAX: 3,
  WORD_BONUS_PER_LETTER: 25,

  BEST_KEY: 'letterfall-best',
};
