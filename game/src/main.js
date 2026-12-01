// Boot and the game loop. A normal visit starts on the title screen; Space
// or a click begins, P pauses, and the night ending the keeper shows the
// game-over screen with the final score. With ?shot=start|play|night|end the
// page instead stages that scene, paints it twice, and sets
// window.__shotReady so a screenshot knows the frame is settled. The loop is
// fixed-step at 60 updates a second, capped at 0.25 s of catch-up per frame,
// and pauses itself when the tab hides.

import { createInput, ACTION_CONFIRM, ACTION_PAUSE } from './input.js';
import { createRandom } from './random.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { BEST_KEY, STEP } from './config.js';
import { createWorld, EVENT_OVER } from './world.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shot = params.get('shot');
const status = document.getElementById('status');

const canvas = document.getElementById('game');
const input = createInput(canvas);
const renderer = createRenderer(canvas);

function loadBest() {
  try {
    return Number(localStorage.getItem(BEST_KEY) || '0') || 0;
  } catch {
    return 0;
  }
}
function saveBest(value) {
  try {
    localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Private browsing or a blocked store: the game plays on regardless.
  }
}

let best = loadBest();
let world;
let screen;

if (shot !== null) {
  // A staged scene: play it forward from the seed, then hold it still.
  world = stageShot(createWorld, shot, seed);
  screen = shot === 'start' ? SCREEN_TITLE : shot === 'end' ? SCREEN_OVER : SCREEN_PLAY;
  if (world.state.score > best) best = world.state.score;
  status.textContent = `Lanternwood. Screenshot: ${shot}.`;
  // Paint twice — the second pass settles every canvas layer — then say so.
  renderer.draw(world.state, screen, best, world.keeperLight(), world.lightLevel());
  requestAnimationFrame(() => {
    renderer.draw(world.state, screen, best, world.keeperLight(), world.lightLevel());
    window.__shotReady = true;
  });
} else {
  world = createWorld(createRandom(seed));
  screen = SCREEN_TITLE;
  status.textContent = 'Lanternwood. Press Space or click to start.';

  let last = performance.now();
  let accumulator = 0;
  let over = false;

  function frame(now) {
    requestAnimationFrame(frame);
    let delta = (now - last) / 1000;
    last = now;
    if (delta > 0.25) delta = 0.25;
    const actions = input.takeActions();
    if (screen === SCREEN_TITLE) {
      if (actions & ACTION_CONFIRM) {
        world.reset();
        screen = SCREEN_PLAY;
        status.textContent = 'Lanternwood. Gather by day, build before dark.';
      } else {
        // The title's backdrop is a live morning: the clock turns, nothing hunts.
        world.step(delta, { x: 0, y: 0 }, 0, null, true);
      }
    } else if (screen === SCREEN_PLAY) {
      if (actions & ACTION_PAUSE) {
        screen = SCREEN_PAUSED;
        status.textContent = 'Lanternwood. Paused.';
      } else {
        accumulator += delta;
        while (accumulator >= STEP) {
          accumulator -= STEP;
          const events = world.step(STEP, input.steer(), input.takeActions(), input.pointer(), false);
          if (events & EVENT_OVER) {
            screen = SCREEN_OVER;
            over = true;
            if (world.state.score > best) {
              best = world.state.score;
              saveBest(best);
            }
            status.textContent = `Lanternwood. The night takes you. Score ${world.state.score}.`;
            break;
          }
        }
      }
    } else if (screen === SCREEN_PAUSED) {
      if (actions & ACTION_PAUSE) {
        screen = SCREEN_PLAY;
        status.textContent = 'Lanternwood. Gather by day, build before dark.';
      } else if (actions & ACTION_CONFIRM) {
        screen = SCREEN_PLAY;
      }
    } else if (screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM) {
        world.reset();
        screen = SCREEN_PLAY;
        over = false;
        status.textContent = 'Lanternwood. Gather by day, build before dark.';
      }
    }
    renderer.draw(world.state, screen, best, world.keeperLight(), world.lightLevel());
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
  });

  requestAnimationFrame(frame);
}

// Live handles for the console: screen and best are getters, so they always
// read the game's current values instead of the values at load time.
window.__game = {
  world,
  get screen() { return screen; },
  get best() { return best; },
};
