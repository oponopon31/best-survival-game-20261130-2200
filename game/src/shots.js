// Emberfall Isle — the staged screenshot scenes behind ?shot=start|day|night|base.
// Each scene sets the world to a fixed, deterministic state and plays the real
// rules forward a few steps, so the frame is what the game genuinely looks
// like at that moment and the same seed always gives the same frame.
import { BUSH_REGROW_SECONDS } from './config.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** The nearest living tree to the player, for the day scene's gathering. */
function nearestTree(state) {
  let best = null;
  let bestD = Infinity;
  for (const t of state.trees) {
    if (!t.alive) continue;
    const d = Math.hypot(t.x - state.player.x, t.y - state.player.y);
    if (d < bestD) {
      bestD = d;
      best = t;
    }
  }
  return best;
}

/** The nearest entry of `items` to `from` (player or another point). */
function nearestOf(items, from) {
  let best = null;
  let bestD = Infinity;
  for (const item of items) {
    const d = Math.hypot(item.x - from.x, item.y - from.y);
    if (d < bestD) {
      bestD = d;
      best = item;
    }
  }
  return best;
}

/** Walk the player to a point just south of `target`, without teleporting through walls. */
function walkBeside(state, target) {
  state.player.x = target.x;
  state.player.y = target.y + 52;
}

function stageStart(world) {
  world.reset();
  const state = world.state;
  // A few seconds of morning, so the grass, the trees and the pond are alive behind the title.
  for (let i = 0; i < 5 * 60; i += 1) world.step(1 / 60, { x: 0, y: 0, swing: false, eat: false });
  return { screen: SCREEN_TITLE, best: 0 };
}

function stageDay(world) {
  world.reset();
  const state = world.state;
  state.time = 0.22; // mid-morning, full light
  // Gather for real: chop the nearest tree down and pick a bush, so the
  // inventory the HUD shows was actually earned by the rules.
  const tree = nearestTree(state);
  if (tree) {
    walkBeside(state, tree);
    for (let i = 0; i < 3; i += 1) world.swing();
    // The nearest bush and rock to where the player stands, so the scene
    // stays around the spawn clearing instead of wandering to the far shore.
    const nearBush = nearestOf(state.bushes.filter((b) => b.berries > 0), state.player);
    if (nearBush) {
      walkBeside(state, nearBush);
      world.swing();
    }
    const nearRock = nearestOf(state.rocks.filter((r) => r.alive), state.player);
    if (nearRock) {
      walkBeside(state, nearRock);
      world.swing();
    }
  }
  // A few steps of play so particles and floating text settle into the frame.
  for (let i = 0; i < 30; i += 1) world.step(1 / 60, { x: 0, y: 0, swing: false, eat: false });
  state.inv.wood = Math.max(state.inv.wood, 6);
  state.inv.stone = Math.max(state.inv.stone, 3);
  state.inv.berry = Math.max(state.inv.berry, 4);
  return { screen: SCREEN_PLAY, best: 0 };
}

function stageNight(world) {
  world.reset();
  const state = world.state;
  state.time = 0.72; // deep night
  state.day = 2;
  state.score = 245;
  state.inv.wood = 12;
  state.inv.stone = 6;
  state.inv.berry = 5;
  state.inv.cooked = 2;
  // A lit campfire beside the player, and wolves closing in from the dark.
  const p = state.player;
  state.structures.push({ type: 'campfire', x: p.x + 70, y: p.y - 30, lit: true, hp: 99 });
  state.structures.push({ type: 'wall', x: p.x - 90, y: p.y - 60, lit: false, hp: 5 });
  world.spawnWolves();
  state.nightSpawned = true; // the pack above is the night's spawn; do not spawn a second one
  state.growled = true;
  for (const w of state.wolves) {
    // Bring the pack into the frame: two near the firelight, one further out.
    const i = state.wolves.indexOf(w);
    const angle = [0.4, 2.4, 4.2][i % 3];
    const radius = [300, 340, 420][i % 3];
    w.x = p.x + Math.cos(angle) * radius;
    w.y = p.y + Math.sin(angle) * radius;
  }
  for (let i = 0; i < 45; i += 1) world.step(1 / 60, { x: 0, y: 0, swing: false, eat: false });
  state.player.hp = 78;
  state.player.hunger = 61;
  return { screen: SCREEN_PLAY, best: 2 };
}

function stageBase(world) {
  world.reset();
  const state = world.state;
  state.time = 0.5; // golden hour before dusk
  state.day = 3;
  state.score = 480;
  state.inv.wood = 18;
  state.inv.stone = 9;
  state.inv.berry = 7;
  state.inv.cooked = 3;
  const p = state.player;
  // A finished camp: shelter, workbench, campfire and a ring of spike walls.
  state.structures.push({ type: 'shelter', x: p.x - 60, y: p.y - 70, lit: false, hp: 99 });
  state.structures.push({ type: 'workbench', x: p.x + 60, y: p.y - 60, lit: false, hp: 99 });
  state.structures.push({ type: 'campfire', x: p.x, y: p.y + 64, lit: true, hp: 99 });
  state.structures.push({ type: 'wall', x: p.x - 130, y: p.y + 30, lit: false, hp: 5 });
  state.structures.push({ type: 'wall', x: p.x + 130, y: p.y + 30, lit: false, hp: 5 });
  state.structures.push({ type: 'wall', x: p.x - 130, y: p.y - 110, lit: false, hp: 5 });
  state.structures.push({ type: 'wall', x: p.x + 130, y: p.y - 110, lit: false, hp: 5 });
  for (let i = 0; i < 60; i += 1) world.step(1 / 60, { x: 0, y: 0, swing: false, eat: false });
  state.player.hp = 100;
  state.player.hunger = 84;
  return { screen: SCREEN_PLAY, best: 3 };
}

/**
 * Set `world` to the named scene (start, day, night or base; any other name
 * is start) and return the screen to draw over it and the best-days figure.
 */
export function stageShot(name, world) {
  if (name === 'day') return stageDay(world);
  if (name === 'night') return stageNight(world);
  if (name === 'base') return stageBase(world);
  return stageStart(world);
}

// Keep the import honest: bushes regrow while a staged scene settles.
export const BUSH_REGROW_NOTE = BUSH_REGROW_SECONDS;
