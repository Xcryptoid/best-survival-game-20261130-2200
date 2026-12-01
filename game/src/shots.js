// Screenshot staging: each shot is a scene the game reaches by actually
// playing itself forward from a seed, so the frame is what a short game
// really looks like — never posed by hand. The autopilot walks to the
// nearest resource, gathers, eats when hungry, and builds a campfire before
// dusk; the night shot then stands in the firelight while the wisps close
// in, and the end shot walks into the dark until the night takes it.

import { createRandom } from './random.js';
import { ACTION_EAT, ACTION_FIRE, ACTION_GATHER, ACTION_TORCH } from './input.js';
import { CYCLE, EVENT_OVER } from './world.js';
import { FIELD, STEP } from './config.js';

function nearestResource(state) {
  let best = null;
  let bestDistance = Infinity;
  for (const resource of state.resources) {
    if (!resource.active) continue;
    const d = Math.hypot(resource.x - state.keeper.x, resource.y - state.keeper.y);
    if (d < bestDistance) {
      bestDistance = d;
      best = resource;
    }
  }
  return { resource: best, distance: bestDistance };
}

function nearestFire(state) {
  let best = null;
  let bestDistance = Infinity;
  for (const fire of state.fires) {
    if (!fire.active) continue;
    const d = Math.hypot(fire.x - state.keeper.x, fire.y - state.keeper.y);
    if (d < bestDistance) {
      bestDistance = d;
      best = fire;
    }
  }
  return { fire: best, distance: bestDistance };
}

function nearestWisp(state) {
  let best = null;
  let bestDistance = Infinity;
  for (const wisp of state.wisps) {
    if (!wisp.active) continue;
    const d = Math.hypot(wisp.x - state.keeper.x, wisp.y - state.keeper.y);
    if (d < bestDistance) {
      bestDistance = d;
      best = wisp;
    }
  }
  return { wisp: best, distance: bestDistance };
}

/** One autopilot decision: where to walk and what to do this step. */
function autopilot(world, state, mode) {
  let steer = { x: 0, y: 0 };
  let actions = 0;
  const inv = state.inventory;
  const keeper = state.keeper;
  if (state.hunger < 55 && inv.berries > 0) actions |= ACTION_EAT;
  // Once the pack holds enough for a torch, a fire and a wall, the keeper
  // stops stripping the wood and waits beside a tree instead: the play scene
  // should still show a living wood, not an empty field.
  const stocked = inv.wood >= 10 && inv.stone >= 6 && inv.berries >= 9;
  const centre = { x: FIELD.width / 2, y: FIELD.height / 2 };
  const toCentre = Math.hypot(centre.x - keeper.x, centre.y - keeper.y);
  if (mode === 'night' || mode === 'play') {
    // Build one campfire near the middle of the clearing while there is
    // still light to build in, then keep a torch in hand for the walk home.
    if (inv.wood >= 6 && inv.stone >= 2 && state.fires.every((fire) => !fire.active) && state.clock > 30) {
      if (toCentre < 260) {
        actions |= ACTION_FIRE;
      } else {
        // Walk home first: a fire at the field's edge lights nothing.
        const dx = centre.x - keeper.x;
        const dy = centre.y - keeper.y;
        const len = Math.hypot(dx, dy) || 1;
        return { steer: { x: dx / len, y: dy / len }, actions };
      }
    } else if (inv.wood >= 4 && state.keeper.torches === 0 && state.clock < 40) {
      actions |= ACTION_TORCH;
    }
  }
  const night = world.isNight();
  if (mode === 'end' && night) {
    // The end shot walks toward the nearest wisp, on purpose.
    const { wisp } = nearestWisp(state);
    if (wisp !== null) {
      const dx = wisp.x - state.keeper.x;
      const dy = wisp.y - state.keeper.y;
      const len = Math.hypot(dx, dy) || 1;
      steer = { x: dx / len, y: dy / len };
    }
    return { steer, actions };
  }
  if (night) {
    // Stand in the firelight when there is one; drift toward it otherwise.
    const { fire, distance } = nearestFire(state);
    if (fire !== null && distance > 40) {
      const dx = fire.x - state.keeper.x;
      const dy = fire.y - state.keeper.y;
      const len = Math.hypot(dx, dy) || 1;
      steer = { x: dx / len, y: dy / len };
    }
    return { steer, actions };
  }
  const { resource, distance } = nearestResource(state);
  if (resource !== null) {
    if (stocked) {
      // Stocked: walk up to the nearest tree or bush and wait beside it, so
      // the scene shows the keeper in a wood that is still standing.
      if (distance > 95) {
        const dx = resource.x - state.keeper.x;
        const dy = resource.y - state.keeper.y;
        const len = Math.hypot(dx, dy) || 1;
        steer = { x: dx / len, y: dy / len };
      }
    } else if (distance < 60) {
      actions |= ACTION_GATHER;
    } else {
      const dx = resource.x - state.keeper.x;
      const dy = resource.y - state.keeper.y;
      const len = Math.hypot(dx, dy) || 1;
      steer = { x: dx / len, y: dy / len };
    }
  }
  return { steer, actions };
}

function run(world, state, seconds, mode) {
  const steps = Math.round(seconds / STEP);
  let events = 0;
  for (let index = 0; index < steps; index += 1) {
    const { steer, actions } = autopilot(world, state, mode);
    events = world.step(STEP, steer, actions, null, false);
    if (events & EVENT_OVER) break;
  }
  return events;
}

/**
 * Stage one named scene from a seed and return the world, ready to paint.
 * start: a fresh morning behind the title. play: mid-day, the keeper
 * gathering with a stocked pack. night: first night, a campfire lit and
 * wisps closing in. end: the night takes the keeper.
 */
export function stageShot(createWorld, name, seed) {
  const world = createWorld(createRandom(seed));
  const state = world.state;
  if (name === 'start') {
    state.clock = 6;
    return world;
  }
  if (name === 'play') {
    run(world, state, 38, 'play');
    return world;
  }
  if (name === 'night') {
    run(world, state, 72, 'night');
    return world;
  }
  if (name === 'end') {
    // A whole day of gathering, then a night with no fire and no flight.
    run(world, state, 58, 'play');
    // Walk the dark down: keep stepping into the night until it ends.
    let events = 0;
    for (let round = 0; round < 8 && !(events & EVENT_OVER); round += 1) {
      events = run(world, state, 25, 'end');
    }
    return world;
  }
  return world;
}

export { CYCLE };
