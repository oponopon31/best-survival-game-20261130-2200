// Emberfall Isle — tuning constants. One place for every number the game
// balances on, so the world, the renderer and the screenshots agree.
export const TILE = 32;
export const WORLD_TILES = 72;
export const WORLD_SIZE = WORLD_TILES * TILE;

export const STEP = 1 / 60;
export const DAY_LENGTH = 150; // seconds for one full day/night cycle
export const NIGHT_START = 0.58; // fraction of the day when dusk begins
export const NIGHT_END = 0.96; // fraction when dawn breaks

export const PLAYER_SPEED = 175;
export const PLAYER_RADIUS = 14;
export const GATHER_RANGE = 78;
export const ATTACK_RANGE = 84;
export const AXE_SWING_SECONDS = 0.38;

export const TREE_HITS = 3;
export const ROCK_HITS = 3;
export const WOOD_PER_TREE = 4;
export const STONE_PER_ROCK = 3;
export const BERRIES_PER_BUSH = 3;
export const BUSH_REGROW_SECONDS = 45;

export const WOLF_HP = 3;
export const WOLF_SPEED = 128;
export const WOLF_DAMAGE = 9;
export const WOLF_ATTACK_SECONDS = 1.1;
export const WOLF_DESPAWN_AT_DAWN = true;

export const HUNGER_PER_SECOND = 0.32;
export const STARVE_DAMAGE_PER_SECOND = 2.5;
export const COLD_DAMAGE_PER_SECOND = 1.6;
export const WARMTH_LOSS_PER_SECOND = 2.2;
export const FIRE_LIGHT_RADIUS = 230;
export const FIRE_WARM_RADIUS = 170;

export const BERRY_FOOD = 22;
export const COOKED_FOOD = 55;
export const EAT_COOLDOWN_SECONDS = 0.6;

// What each buildable costs, in gathered resources.
export const RECIPES = {
  campfire: { name: 'Campfire', wood: 5, stone: 3, blurb: 'Light, warmth, cooks berries' },
  shelter: { name: 'Wooden Shelter', wood: 10, stone: 0, blurb: 'Rest here: slow healing' },
  wall: { name: 'Spike Wall', wood: 4, stone: 0, blurb: 'Wolves will not cross it' },
  workbench: { name: 'Workbench', wood: 6, stone: 2, blurb: 'Crafting bench for the camp' },
};
export const RECIPE_ORDER = ['campfire', 'shelter', 'wall', 'workbench'];

// Hotbar slots, in order: 1 is the axe, the rest are carried goods.
export const HOTBAR = [
  { key: 'axe', label: 'Axe', hint: 'Chop · Fight' },
  { key: 'wood', label: 'Wood', hint: 'Build' },
  { key: 'stone', label: 'Stone', hint: 'Build' },
  { key: 'berry', label: 'Berries', hint: 'Eat: +22' },
  { key: 'cooked', label: 'Cooked Meal', hint: 'Eat: +55' },
];

export const BEST_KEY = 'emberfall-isle-best-days';
export const SCORE_PER_DAY = 100;
export const SCORE_PER_WOLF = 25;
export const SCORE_PER_BUILD = 15;
