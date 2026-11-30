// Emberfall Isle — boot and the one loop. Input is read every frame, the
// world advances in fixed 1/60 s steps, sounds fire on the events the world
// returns, and the renderer paints what is there. The game moves between
// four screens: title, play, paused and game over.
//
// ?seed=N fixes the island. ?shot=start|day|night|base (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot. window.__ember exposes the live
// world for play-testing: state, the world object, the screen and the audio.
import { BEST_KEY, RECIPE_ORDER, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BREAK, EVENT_CHOP, EVENT_CRAFT, EVENT_DAWN, EVENT_EAT, EVENT_FIRE, EVENT_GROWL, EVENT_HURT, EVENT_OVER, EVENT_PICKUP, EVENT_WOLF_DOWN } from './world.js';
import { ACTION_CONFIRM, ACTION_CRAFT, ACTION_EAT, ACTION_INTERACT, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function playEventSound(events) {
  if (events & EVENT_CHOP) audio.chop();
  if (events & EVENT_BREAK) audio.breakDown();
  if (events & EVENT_PICKUP) audio.pickup();
  if (events & EVENT_CRAFT) audio.craft();
  if (events & EVENT_EAT) audio.eat();
  if (events & EVENT_HURT) audio.hurt();
  if (events & EVENT_GROWL) audio.growl();
  if (events & EVENT_WOLF_DOWN) audio.wolfDown();
  if (events & EVENT_DAWN) audio.dawn();
  if (events & EVENT_FIRE) audio.firePop();
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, false, world.daylight(), world.isNight());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let craftOpen = false;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    craftOpen = false;
    screen = SCREEN_PLAY;
    announce('Playing. Gather by day, survive the night.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    craftOpen = false;
    const days = world.state.day;
    if (days > best) {
      best = days;
      saveBest(best);
    }
    announce(`Game over. You survived ${days} days. Score ${world.state.score}.`);
  }

  /** The mouse position in world coordinates, for aiming the axe. */
  function mouseWorld() {
    const rect = canvas.getBoundingClientRect();
    const m = input.mouse;
    const camX = Math.max(0, Math.min(world.state.player.x - canvas.width / 2, 2304 - canvas.width));
    const camY = Math.max(0, Math.min(world.state.player.y - canvas.height / 2, 2304 - canvas.height));
    return { x: m.x - rect.left + camX, y: m.y - rect.top + camY };
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    const pick = input.takeHotbarPick();
    if (pick >= 1 && pick <= 5) {
      world.state.player.selected = pick - 1;
      audio.unlock();
    }
    if (craftOpen) {
      const craftPick = input.takeCraftPick();
      if (craftPick >= 0 && craftPick < RECIPE_ORDER.length) {
        if (world.craft(RECIPE_ORDER[craftPick])) playEventSound(EVENT_CRAFT);
      } else if (craftPick === 4) {
        if (world.cook()) playEventSound(EVENT_EAT);
      }
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
    }
    if (actions & ACTION_RESTART && screen === SCREEN_OVER) startGame();
    if (actions & ACTION_CRAFT && screen === SCREEN_PLAY) {
      craftOpen = !craftOpen;
      input.setCraftMenuOpen(craftOpen);
      announce(craftOpen ? 'Crafting open.' : 'Crafting closed.');
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        craftOpen = false;
        input.setCraftMenuOpen(false);
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (actions & ACTION_EAT && screen === SCREEN_PLAY) {
      const kind = world.state.player.selected === 3 ? 'berry' : world.state.player.selected === 4 ? 'cooked' : null;
      if (kind && world.eat(kind)) playEventSound(EVENT_EAT);
    }
    if (actions & ACTION_INTERACT && screen === SCREEN_PLAY) {
      // E gathers what is in reach, the same as a click.
      const events = world.swing();
      playEventSound(events);
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // The island lives behind the title: time passes, nothing hunts yet.
      world.step(STEP, { x: 0, y: 0, swing: false, eat: false });
      return;
    }
    const dir = input.direction();
    const swing = input.mouseHeld && !craftOpen;
    const events = world.step(STEP, { x: dir.x, y: dir.y, swing, eat: false });
    playEventSound(events);
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_HURT) announce(`A wolf bites! Health ${Math.ceil(world.state.player.hp)}.`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, craftOpen, world.daylight(), world.isNight());
  }

  // Leaving the tab pauses a running game rather than letting wolves hunt unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      craftOpen = false;
      input.setCraftMenuOpen(false);
      announce('Paused.');
    }
  });

  // Play-testing hook: the live world, the screen and the audio, nothing more.
  window.__ember = {
    world,
    audio,
    get state() {
      return world.state;
    },
    get screen() {
      return screen;
    },
    start: startGame,
    mouseWorld,
  };

  announce('Emberfall Isle. Click or press Enter to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
