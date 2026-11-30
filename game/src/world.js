// Emberfall Isle — the world and its rules. A seeded island (grass, forest,
// rocks, berry bushes, one pond, a sand beach), a survivor with health,
// hunger, stamina and warmth, gathering by axe, four things to build, and
// wolves that come out at night. Everything the renderer draws and the
// screenshots stage lives in `state`; `step` is the only thing that moves it.
import {
  ATTACK_RANGE, AXE_SWING_SECONDS, BERRIES_PER_BUSH, BERRY_FOOD, BUSH_REGROW_SECONDS,
  COOKED_FOOD, COLD_DAMAGE_PER_SECOND, EAT_COOLDOWN_SECONDS, FIRE_WARM_RADIUS,
  GATHER_RANGE, HUNGER_PER_SECOND, NIGHT_END, NIGHT_START, PLAYER_RADIUS,
  PLAYER_SPEED, RECIPES, ROCK_HITS, SCORE_PER_BUILD, SCORE_PER_DAY, SCORE_PER_WOLF,
  STARVE_DAMAGE_PER_SECOND, STEP, STONE_PER_ROCK, TILE, WARMTH_LOSS_PER_SECOND,
  WOLF_ATTACK_SECONDS, WOLF_DAMAGE, WOLF_HP, WOLF_SPEED, WOOD_PER_TREE, WORLD_SIZE,
  WORLD_TILES, DAY_LENGTH, TREE_HITS,
} from './config.js';

export const EVENT_NONE = 0;
export const EVENT_CHOP = 1;
export const EVENT_PICKUP = 2;
export const EVENT_BREAK = 4;
export const EVENT_CRAFT = 8;
export const EVENT_HURT = 16;
export const EVENT_GROWL = 32;
export const EVENT_WOLF_DOWN = 64;
export const EVENT_EAT = 128;
export const EVENT_DAWN = 256;
export const EVENT_OVER = 512;
export const EVENT_FIRE = 1024;

export const TILE_GRASS = 0;
export const TILE_SAND = 1;
export const TILE_WATER = 2;
export const TILE_FOREST = 3;

const ISLAND_TILES = 30; // island radius, in tiles, from the centre

function tileAt(tiles, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= WORLD_TILES || ty >= WORLD_TILES) return TILE_WATER;
  return tiles[ty * WORLD_TILES + tx];
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Grow the island: terrain tiles, then trees, rocks, bushes and the pond. */
function generateIsland(rng) {
  const tiles = new Uint8Array(WORLD_TILES * WORLD_TILES);
  const centre = WORLD_TILES / 2;
  const pondX = centre + rng.range(-9, 9);
  const pondY = centre + rng.range(-9, 9);
  for (let ty = 0; ty < WORLD_TILES; ty += 1) {
    for (let tx = 0; tx < WORLD_TILES; tx += 1) {
      const d = dist(tx, ty, centre, centre) + rng.range(-1.2, 1.2);
      let tile = TILE_GRASS;
      if (d > ISLAND_TILES) tile = TILE_WATER;
      else if (d > ISLAND_TILES - 3) tile = TILE_SAND;
      else if (dist(tx, ty, pondX, pondY) < 4.2) tile = TILE_WATER;
      else if (rng.chance(0.16)) tile = TILE_FOREST;
      tiles[ty * WORLD_TILES + tx] = tile;
    }
  }
  // Carve a clearing at the centre so the survivor always has somewhere to stand.
  for (let ty = 0; ty < WORLD_TILES; ty += 1) {
    for (let tx = 0; tx < WORLD_TILES; tx += 1) {
      if (dist(tx, ty, centre, centre) < 3.5 && tiles[ty * WORLD_TILES + tx] === TILE_FOREST) {
        tiles[ty * WORLD_TILES + tx] = TILE_GRASS;
      }
    }
  }

  const trees = [];
  const rocks = [];
  const bushes = [];
  for (let ty = 2; ty < WORLD_TILES - 2; ty += 1) {
    for (let tx = 2; tx < WORLD_TILES - 2; tx += 1) {
      const tile = tiles[ty * WORLD_TILES + tx];
      const x = (tx + 0.5) * TILE;
      const y = (ty + 0.5) * TILE;
      if (tile === TILE_FOREST && rng.chance(0.55)) {
        trees.push({ x: x + rng.range(-8, 8), y: y + rng.range(-8, 8), hp: TREE_HITS, alive: true, sway: rng.range(0, 6.28) });
      } else if (tile === TILE_GRASS && rng.chance(0.02)) {
        rocks.push({ x, y, hp: ROCK_HITS, alive: true, size: rng.range(0.8, 1.25) });
      } else if (tile === TILE_GRASS && rng.chance(0.03)) {
        bushes.push({ x, y, berries: BERRIES_PER_BUSH, regrow: 0 });
      }
    }
  }
  return { tiles, trees, rocks, bushes, pond: { x: pondX * TILE, y: pondY * TILE } };
}

export function createWorld(rng) {
  const world = {
    rng,
    state: null,
  };

  function freshState() {
    const island = generateIsland(rng);
    const centre = WORLD_SIZE / 2;
    return {
      seed: rng,
      tiles: island.tiles,
      trees: island.trees,
      rocks: island.rocks,
      bushes: island.bushes,
      pond: island.pond,
      time: 0.06, // just after dawn on day one
      day: 1,
      score: 0,
      player: {
        x: centre, y: centre + 40, hp: 100, hunger: 100, stamina: 100, warmth: 100,
        facing: 1, swing: 0, eatCooldown: 0, selected: 0, hurtFlash: 0,
      },
      inv: { wood: 0, stone: 0, berry: 0, cooked: 0 },
      structures: [],
      wolves: [],
      particles: [],
      floats: [],
      messages: [],
      over: false,
      nightSpawned: false,
      growled: false,
      fireTimer: 0,
      elapsed: 0,
    };
  }

  function reset() {
    world.state = freshState();
  }

  function addFloat(state, x, y, text, color) {
    state.floats.push({ x, y, text, color, life: 1.2 });
    if (state.floats.length > 24) state.floats.shift();
  }

  function addMessage(state, text) {
    state.messages.push({ text, life: 4 });
    if (state.messages.length > 3) state.messages.shift();
  }

  function burst(state, x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      state.particles.push({
        x, y,
        vx: (rng.next() - 0.5) * 160, vy: (rng.next() - 0.5) * 160 - 40,
        life: rng.range(0.3, 0.7), color,
      });
    }
    if (state.particles.length > 220) state.particles.splice(0, state.particles.length - 220);
  }

  function isNight(state) {
    return state.time >= NIGHT_START && state.time < NIGHT_END;
  }

  function daylight(state) {
    // 1 at noon, 0 in the deep night; dusk and dawn fade between.
    const t = state.time;
    if (t < 0.08) return 0.25 + (t / 0.08) * 0.75;
    if (t < NIGHT_START - 0.08) return 1;
    if (t < NIGHT_START) return 1 - ((t - (NIGHT_START - 0.08)) / 0.08) * 0.85;
    if (t < NIGHT_END - 0.06) return 0.15;
    if (t < NIGHT_END) return 0.15 + ((t - (NIGHT_END - 0.06)) / 0.06) * 0.85;
    return 1;
  }

  function nearestFire(state, x, y, radius) {
    let best = null;
    let bestD = radius;
    for (const s of state.structures) {
      if (s.type !== 'campfire' || !s.lit) continue;
      const d = dist(x, y, s.x, s.y);
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    return best;
  }

  function blockedAt(state, x, y) {
    const tx = Math.floor(x / TILE);
    const ty = Math.floor(y / TILE);
    if (tileAt(state.tiles, tx, ty) === TILE_WATER) return true;
    for (const t of state.trees) {
      if (t.alive && dist(x, y, t.x, t.y) < PLAYER_RADIUS + 12) return true;
    }
    for (const r of state.rocks) {
      if (r.alive && dist(x, y, r.x, r.y) < PLAYER_RADIUS + 12 * r.size) return true;
    }
    for (const s of state.structures) {
      if (s.type === 'wall' && dist(x, y, s.x, s.y) < PLAYER_RADIUS + 16) return true;
      if ((s.type === 'shelter' || s.type === 'workbench') && dist(x, y, s.x, s.y) < PLAYER_RADIUS + 20) return true;
    }
    return false;
  }

  function nearestGatherable(state, x, y) {
    let best = null;
    let bestD = GATHER_RANGE;
    for (const t of state.trees) {
      if (!t.alive) continue;
      const d = dist(x, y, t.x, t.y);
      if (d < bestD) { bestD = d; best = { kind: 'tree', ref: t }; }
    }
    for (const r of state.rocks) {
      if (!r.alive) continue;
      const d = dist(x, y, r.x, r.y);
      if (d < bestD) { bestD = d; best = { kind: 'rock', ref: r }; }
    }
    for (const b of state.bushes) {
      if (b.berries <= 0) continue;
      const d = dist(x, y, b.x, b.y);
      if (d < bestD) { bestD = d; best = { kind: 'bush', ref: b }; }
    }
    return best;
  }

  function nearestWolf(state, x, y) {
    let best = null;
    let bestD = ATTACK_RANGE;
    for (const w of state.wolves) {
      const d = dist(x, y, w.x, w.y);
      if (d < bestD) { bestD = d; best = w; }
    }
    return best;
  }

  /** Swing the axe: hit a wolf first, else gather what is in reach. */
  function swing(state) {
    const p = state.player;
    p.swing = AXE_SWING_SECONDS;
    p.stamina = Math.max(0, p.stamina - 6);
    const wolf = nearestWolf(state, p.x, p.y);
    if (wolf) {
      wolf.hp -= 1;
      wolf.flash = 0.25;
      burst(state, wolf.x, wolf.y, '#e8e8e8', 8);
      if (wolf.hp <= 0) {
        wolf.dead = true;
        state.score += SCORE_PER_WOLF;
        addFloat(state, wolf.x, wolf.y - 20, `Wolf driven off +${SCORE_PER_WOLF}`, '#ffd76a');
        addMessage(state, 'Wolf driven off!');
        return EVENT_WOLF_DOWN;
      }
      return EVENT_CHOP;
    }
    const target = nearestGatherable(state, p.x, p.y);
    if (!target) return EVENT_NONE;
    if (target.kind === 'tree') {
      const t = target.ref;
      t.hp -= 1;
      burst(state, t.x, t.y - 10, '#8a6b3f', 7);
      if (t.hp <= 0) {
        t.alive = false;
        state.inv.wood += WOOD_PER_TREE;
        addFloat(state, t.x, t.y - 30, `+${WOOD_PER_TREE} wood`, '#e8b25c');
        return EVENT_BREAK;
      }
      state.inv.wood += 1;
      addFloat(state, t.x, t.y - 30, '+1 wood', '#e8b25c');
      return EVENT_CHOP;
    }
    if (target.kind === 'rock') {
      const r = target.ref;
      r.hp -= 1;
      burst(state, r.x, r.y - 6, '#9aa3ad', 7);
      if (r.hp <= 0) {
        r.alive = false;
        state.inv.stone += STONE_PER_ROCK;
        addFloat(state, r.x, r.y - 26, `+${STONE_PER_ROCK} stone`, '#c7ced6');
        return EVENT_BREAK;
      }
      state.inv.stone += 1;
      addFloat(state, r.x, r.y - 26, '+1 stone', '#c7ced6');
      return EVENT_CHOP;
    }
    const b = target.ref;
    const got = b.berries;
    b.berries = 0;
    b.regrow = BUSH_REGROW_SECONDS;
    state.inv.berry += got;
    burst(state, b.x, b.y - 8, '#d94f6b', 8);
    addFloat(state, b.x, b.y - 26, `+${got} berries`, '#ff7d9c');
    return EVENT_PICKUP;
  }

  function canAfford(state, recipe) {
    return state.inv.wood >= recipe.wood && state.inv.stone >= recipe.stone;
  }

  /** Build `key` beside the player, facing the way they face. Returns true on success. */
  function craft(state, key) {
    const recipe = RECIPES[key];
    if (!recipe || !canAfford(state, recipe)) return false;
    const p = state.player;
    const px = p.x + p.facing * 56;
    const py = p.y + 26;
    const tx = Math.floor(px / TILE);
    const ty = Math.floor(py / TILE);
    if (tileAt(state.tiles, tx, ty) === TILE_WATER) {
      addMessage(state, 'Too wet to build there — move to dry ground.');
      return false;
    }
    for (const s of state.structures) {
      if (dist(px, py, s.x, s.y) < 44) {
        addMessage(state, 'Something is already built there.');
        return false;
      }
    }
    state.inv.wood -= recipe.wood;
    state.inv.stone -= recipe.stone;
    state.structures.push({ type: key, x: px, y: py, lit: key === 'campfire', hp: key === 'wall' ? 5 : 99 });
    state.score += SCORE_PER_BUILD;
    burst(state, px, py, '#ffb347', 14);
    addFloat(state, px, py - 28, `${recipe.name} built!`, '#ffd76a');
    addMessage(state, `${recipe.name} built.`);
    return true;
  }

  /** Cook one berry into a meal at a lit campfire nearby. */
  function cook(state) {
    if (state.inv.berry <= 0) {
      addMessage(state, 'No berries to cook.');
      return false;
    }
    const fire = nearestFire(state, state.player.x, state.player.y, FIRE_WARM_RADIUS + 40);
    if (!fire) {
      addMessage(state, 'Cooking needs a lit campfire nearby.');
      return false;
    }
    state.inv.berry -= 1;
    state.inv.cooked += 1;
    addFloat(state, state.player.x, state.player.y - 30, 'Cooked a meal', '#ffd76a');
    return true;
  }

  function eat(state, kind) {
    const p = state.player;
    if (p.eatCooldown > 0) return false;
    if (kind === 'berry' && state.inv.berry > 0) {
      state.inv.berry -= 1;
      p.hunger = Math.min(100, p.hunger + BERRY_FOOD);
      p.eatCooldown = EAT_COOLDOWN_SECONDS;
      addFloat(state, p.x, p.y - 30, `+${BERRY_FOOD} hunger`, '#ff9db1');
      return true;
    }
    if (kind === 'cooked' && state.inv.cooked > 0) {
      state.inv.cooked -= 1;
      p.hunger = Math.min(100, p.hunger + COOKED_FOOD);
      p.hp = Math.min(100, p.hp + 8);
      p.eatCooldown = EAT_COOLDOWN_SECONDS;
      addFloat(state, p.x, p.y - 30, `+${COOKED_FOOD} hunger`, '#ffd76a');
      return true;
    }
    return false;
  }

  function spawnWolves(state) {
    const count = Math.min(2 + state.day, 6);
    const p = state.player;
    for (let i = 0; i < count; i += 1) {
      const angle = rng.range(0, Math.PI * 2);
      const radius = rng.range(420, 560);
      const x = Math.max(60, Math.min(WORLD_SIZE - 60, p.x + Math.cos(angle) * radius));
      const y = Math.max(60, Math.min(WORLD_SIZE - 60, p.y + Math.sin(angle) * radius));
      state.wolves.push({ x, y, hp: WOLF_HP, attack: 0, flash: 0, dead: false, phase: rng.range(0, 6.28) });
    }
  }

  function step(state, dt, input) {
    let events = EVENT_NONE;
    if (state.over) return events;
    state.elapsed += dt;

    const wasNight = isNight(state);
    state.time += dt / DAY_LENGTH;
    if (state.time >= 1) {
      state.time -= 1;
      state.day += 1;
      state.score += SCORE_PER_DAY;
      state.nightSpawned = false;
      state.growled = false;
      addMessage(state, `Day ${state.day} — the isle wakes.`);
      events |= EVENT_DAWN;
    }
    const night = isNight(state);
    if (night && !state.nightSpawned) {
      state.nightSpawned = true;
      spawnWolves(state);
      if (!state.growled) {
        state.growled = true;
        events |= EVENT_GROWL;
        addMessage(state, 'Growls in the dark — wolves!');
      }
    }
    if (!night && state.wolves.length > 0 && WOLF_DESPAWN_AT_DAWN) {
      state.wolves = [];
    }

    const p = state.player;
    // Movement, axis by axis so sliding along obstacles works.
    let mx = input.x;
    let my = input.y;
    const len = Math.hypot(mx, my);
    if (len > 0) {
      mx /= len;
      my /= len;
      p.facing = mx !== 0 ? Math.sign(mx) : p.facing;
      const stepX = mx * PLAYER_SPEED * dt;
      const stepY = my * PLAYER_SPEED * dt;
      if (!blockedAt(state, p.x + stepX, p.y)) p.x += stepX;
      if (!blockedAt(state, p.x, p.y + stepY)) p.y += stepY;
      p.x = Math.max(PLAYER_RADIUS, Math.min(WORLD_SIZE - PLAYER_RADIUS, p.x));
      p.y = Math.max(PLAYER_RADIUS, Math.min(WORLD_SIZE - PLAYER_RADIUS, p.y));
    }
    p.swing = Math.max(0, p.swing - dt);
    p.eatCooldown = Math.max(0, p.eatCooldown - dt);
    p.hurtFlash = Math.max(0, p.hurtFlash - dt);
    p.stamina = Math.min(100, p.stamina + dt * 9);

    if (input.swing && p.swing <= 0) {
      events |= swing(state);
    }
    if (input.eat) {
      const kind = p.selected === 3 ? 'berry' : p.selected === 4 ? 'cooked' : null;
      if (kind && eat(state, kind)) events |= EVENT_EAT;
    }

    // Hunger, warmth, and what they cost.
    p.hunger = Math.max(0, p.hunger - HUNGER_PER_SECOND * dt);
    if (p.hunger <= 0) {
      p.hp -= STARVE_DAMAGE_PER_SECOND * dt;
      if (Math.floor(state.elapsed * 2) !== Math.floor((state.elapsed - dt) * 2)) {
        addFloat(state, p.x, p.y - 30, 'Starving!', '#ff6b6b');
      }
    }
    const fire = nearestFire(state, p.x, p.y, FIRE_WARM_RADIUS);
    if (night && !fire) {
      p.warmth = Math.max(0, p.warmth - WARMTH_LOSS_PER_SECOND * dt);
      if (p.warmth <= 0) p.hp -= COLD_DAMAGE_PER_SECOND * dt;
    } else {
      p.warmth = Math.min(100, p.warmth + dt * 6);
    }
    // A shelter heals a resting survivor, slowly.
    const shelter = state.structures.find((s) => s.type === 'shelter' && dist(p.x, p.y, s.x, s.y) < 90);
    if (shelter && p.hp < 100) p.hp = Math.min(100, p.hp + dt * 1.5);

    // Bushes grow their berries back.
    for (const b of state.bushes) {
      if (b.berries <= 0) {
        b.regrow -= dt;
        if (b.regrow <= 0) b.berries = BERRIES_PER_BUSH;
      }
    }

    // Wolves hunt.
    for (const w of state.wolves) {
      if (w.dead) continue;
      w.attack = Math.max(0, w.attack - dt);
      w.flash = Math.max(0, w.flash - dt);
      const d = dist(w.x, w.y, p.x, p.y);
      const wallBetween = state.structures.some((s) => s.type === 'wall' && dist(w.x, w.y, s.x, s.y) < 70 && dist(p.x, p.y, s.x, s.y) < 130);
      if (d > 34 && !wallBetween) {
        const dx = (p.x - w.x) / d;
        const dy = (p.y - w.y) / d;
        const speed = WOLF_SPEED * (night ? 1 : 0.55);
        const nx = w.x + dx * speed * dt;
        const ny = w.y + dy * speed * dt;
        const tx = Math.floor(nx / TILE);
        const ty = Math.floor(ny / TILE);
        if (tileAt(state.tiles, tx, ty) !== TILE_WATER) {
          w.x = nx;
          w.y = ny;
        }
      } else if (d <= 40 && w.attack <= 0) {
        w.attack = WOLF_ATTACK_SECONDS;
        p.hp -= WOLF_DAMAGE;
        p.hurtFlash = 0.4;
        addFloat(state, p.x, p.y - 30, `-${WOLF_DAMAGE}`, '#ff6b6b');
        events |= EVENT_HURT;
      }
    }
    state.wolves = state.wolves.filter((w) => !w.dead);

    // Campfire pops and embers.
    state.fireTimer -= dt;
    if (state.fireTimer <= 0) {
      state.fireTimer = 0.4 + rng.next() * 0.5;
      const lit = state.structures.find((s) => s.type === 'campfire' && s.lit);
      if (lit) {
        state.particles.push({
          x: lit.x + rng.range(-8, 8), y: lit.y - 6,
          vx: rng.range(-8, 8), vy: rng.range(-50, -28),
          life: rng.range(0.5, 1), color: rng.chance(0.5) ? '#ffb347' : '#ff7d3c',
        });
        events |= EVENT_FIRE;
      }
    }

    // Particles and floating text fade.
    for (const pt of state.particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 60 * dt;
      pt.life -= dt;
    }
    state.particles = state.particles.filter((pt) => pt.life > 0);
    for (const f of state.floats) {
      f.y -= 26 * dt;
      f.life -= dt;
    }
    state.floats = state.floats.filter((f) => f.life > 0);
    for (const m of state.messages) m.life -= dt;
    state.messages = state.messages.filter((m) => m.life > 0);

    if (p.hp <= 0) {
      p.hp = 0;
      state.over = true;
      events |= EVENT_OVER;
    }
    return events;
  }

  reset();
  return {
    get state() {
      return world.state;
    },
    reset,
    step: (dt, input) => step(world.state, dt, input),
    swing: () => swing(world.state),
    craft: (key) => craft(world.state, key),
    cook: () => cook(world.state),
    eat: (kind) => eat(world.state, kind),
    canAfford: (key) => canAfford(world.state, RECIPES[key]),
    isNight: () => isNight(world.state),
    daylight: () => daylight(world.state),
    nearestGatherable: () => nearestGatherable(world.state, world.state.player.x, world.state.player.y),
    addMessage: (text) => addMessage(world.state, text),
    spawnWolves: () => spawnWolves(world.state),
    STEP,
  };
}
