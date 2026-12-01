// Lanternwood's rules and state, with no drawing and no browser in it: the
// keeper, the wood's resources, the day-and-night clock, hunger and health,
// the things the keeper builds, and the wisps that hunt after dark. step()
// advances one fixed step and returns what happened as bit flags, so the
// caller can react without the world knowing about screens or sound. Nothing
// here allocates after createWorld returns.

import { CRAFT, DAY, FIELD, GATHER, KEEPER, POOL, SCORE, VITALS, WORLD } from './config.js';
import { ACTION_EAT, ACTION_FIRE, ACTION_GATHER, ACTION_TORCH, ACTION_WALL } from './input.js';

export const KIND_TREE = 0;
export const KIND_ROCK = 1;
export const KIND_BUSH = 2;

export const EVENT_HIT = 1;
export const EVENT_GATHER = 2;
export const EVENT_CRAFT = 4;
export const EVENT_OVER = 8;
export const EVENT_DAWN = 16;

/** Length of one full day, in seconds: daylight, dusk, then night. */
export const CYCLE = DAY.daySeconds + DAY.duskSeconds + DAY.nightSeconds;

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function createWorld(random) {
  const keeper = { x: FIELD.width / 2, y: FIELD.height / 2, invulnerable: 0, gatherCooldown: 0, torches: 0 };
  const inventory = { wood: 0, stone: 0, berries: 0 };
  const resources = [];
  for (let index = 0; index < POOL.resources; index += 1) {
    resources.push({ active: false, kind: KIND_TREE, x: 0, y: 0, size: 0 });
  }
  const wisps = [];
  for (let index = 0; index < POOL.wisps; index += 1) {
    wisps.push({ active: false, x: 0, y: 0, speed: 0, chew: 0 });
  }
  const fires = [];
  for (let index = 0; index < POOL.fires; index += 1) {
    fires.push({ active: false, x: 0, y: 0, flicker: 0 });
  }
  const walls = [];
  for (let index = 0; index < POOL.walls; index += 1) {
    walls.push({ active: false, x: 0, y: 0, hits: 0 });
  }
  const floats = [];
  for (let index = 0; index < POOL.floats; index += 1) {
    floats.push({ active: false, x: 0, y: 0, text: '', life: 0 });
  }
  const state = {
    keeper, inventory, resources, wisps, fires, walls, floats,
    health: VITALS.healthMax, hunger: VITALS.hungerMax,
    day: 1, clock: 0, score: 0, elapsed: 0,
    wispsSpawned: 0, spawnTimer: 0,
  };

  /** 1 in full daylight, fading through dusk, 0 in full night. */
  function lightLevel() {
    if (state.clock < DAY.daySeconds) return 1;
    if (state.clock < DAY.daySeconds + DAY.duskSeconds) {
      return 1 - (state.clock - DAY.daySeconds) / DAY.duskSeconds;
    }
    return 0;
  }

  function isNight() {
    return state.clock >= DAY.daySeconds + DAY.duskSeconds;
  }

  function wispsTonight() {
    return Math.min(WORLD.wispsMax, WORLD.wispsFirstNight + WORLD.wispsPerNight * (state.day - 1));
  }

  function scatter(kind, count, minX, maxX, minY, maxY) {
    let placed = 0;
    let tries = 0;
    while (placed < count && tries < 200) {
      tries += 1;
      const x = minX + random() * (maxX - minX);
      const y = minY + random() * (maxY - minY);
      // Keep the keeper's starting clearing open.
      if (distance(x, y, FIELD.width / 2, FIELD.height / 2) < 130) continue;
      let crowded = false;
      for (let index = 0; index < resources.length; index += 1) {
        const other = resources[index];
        if (other.active && distance(x, y, other.x, other.y) < 56) { crowded = true; break; }
      }
      if (crowded) continue;
      for (let index = 0; index < resources.length; index += 1) {
        const slot = resources[index];
        if (!slot.active) {
          slot.active = true;
          slot.kind = kind;
          slot.x = x;
          slot.y = y;
          slot.size = kind === KIND_TREE ? 26 + random() * 10 : kind === KIND_ROCK ? 18 + random() * 8 : 20 + random() * 6;
          placed += 1;
          break;
        }
      }
    }
  }

  function growDawn() {
    const counts = { trees: 0, rocks: 0, bushes: 0 };
    for (const resource of resources) {
      if (!resource.active) continue;
      if (resource.kind === KIND_TREE) counts.trees += 1;
      else if (resource.kind === KIND_ROCK) counts.rocks += 1;
      else counts.bushes += 1;
    }
    scatter(KIND_TREE, Math.max(0, WORLD.trees - counts.trees), 40, FIELD.width - 40, 90, FIELD.height - 40);
    scatter(KIND_ROCK, Math.max(0, WORLD.rocks - counts.rocks), 40, FIELD.width - 40, 90, FIELD.height - 40);
    scatter(KIND_BUSH, Math.max(0, WORLD.bushes - counts.bushes), 40, FIELD.width - 40, 90, FIELD.height - 40);
  }

  function reset() {
    keeper.x = FIELD.width / 2;
    keeper.y = FIELD.height / 2;
    keeper.invulnerable = 0;
    keeper.gatherCooldown = 0;
    keeper.torches = 0;
    inventory.wood = 0;
    inventory.stone = 0;
    inventory.berries = 0;
    for (const resource of resources) resource.active = false;
    for (const wisp of wisps) wisp.active = false;
    for (const fire of fires) fire.active = false;
    for (const wall of walls) wall.active = false;
    for (const float of floats) float.active = false;
    state.health = VITALS.healthMax;
    state.hunger = VITALS.hungerMax;
    state.day = 1;
    state.clock = 0;
    state.score = 0;
    state.elapsed = 0;
    state.wispsSpawned = 0;
    state.spawnTimer = 2;
    growDawn();
  }

  function freeSlot(pool) {
    for (let index = 0; index < pool.length; index += 1) {
      if (!pool[index].active) return pool[index];
    }
    return null;
  }

  function addFloat(x, y, text) {
    const slot = freeSlot(floats);
    if (slot === null) return;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.text = text;
    slot.life = 1.1;
  }

  function nearestResource() {
    let best = null;
    let bestDistance = KEEPER.reach + 26;
    for (const resource of resources) {
      if (!resource.active) continue;
      const d = distance(keeper.x, keeper.y, resource.x, resource.y);
      if (d < bestDistance) {
        bestDistance = d;
        best = resource;
      }
    }
    return best;
  }

  function gather() {
    if (keeper.gatherCooldown > 0) return 0;
    const resource = nearestResource();
    if (resource === null) return 0;
    keeper.gatherCooldown = KEEPER.gatherCooldown;
    resource.active = false;
    let text = '';
    if (resource.kind === KIND_TREE) {
      inventory.wood += GATHER.woodPerTree;
      text = `+${GATHER.woodPerTree} wood`;
    } else if (resource.kind === KIND_ROCK) {
      inventory.stone += GATHER.stonePerRock;
      text = `+${GATHER.stonePerRock} stone`;
    } else {
      inventory.berries += GATHER.berriesPerBush;
      text = `+${GATHER.berriesPerBush} berries`;
    }
    state.score += SCORE.gather;
    addFloat(resource.x, resource.y - 24, text);
    return EVENT_GATHER;
  }

  function eat() {
    if (inventory.berries < 1 || state.hunger >= VITALS.hungerMax) return 0;
    inventory.berries -= 1;
    state.hunger = Math.min(VITALS.hungerMax, state.hunger + VITALS.berryFood);
    addFloat(keeper.x, keeper.y - 30, `+${VITALS.berryFood} hunger`);
    return EVENT_CRAFT;
  }

  function craftTorch() {
    if (inventory.wood < CRAFT.torchWood) return 0;
    inventory.wood -= CRAFT.torchWood;
    keeper.torches += 1;
    state.score += SCORE.craft;
    addFloat(keeper.x, keeper.y - 30, 'torch lit');
    return EVENT_CRAFT;
  }

  function buildFire() {
    if (inventory.wood < CRAFT.fireWood || inventory.stone < CRAFT.fireStone) return 0;
    const slot = freeSlot(fires);
    if (slot === null) return 0;
    inventory.wood -= CRAFT.fireWood;
    inventory.stone -= CRAFT.fireStone;
    slot.active = true;
    slot.x = keeper.x;
    slot.y = keeper.y + 26;
    slot.flicker = random() * 10;
    state.score += SCORE.craft;
    addFloat(slot.x, slot.y - 30, 'campfire built');
    return EVENT_CRAFT;
  }

  function buildWall(pointer) {
    if (inventory.wood < CRAFT.wallWood) return 0;
    const slot = freeSlot(walls);
    if (slot === null) return 0;
    // The wall goes between the keeper and the pointer (or straight up when
    // the pointer has never been seen): the keeper builds toward the dark.
    let dx = 0;
    let dy = -1;
    if (pointer !== null && pointer.seen) {
      dx = pointer.x - keeper.x;
      dy = pointer.y - keeper.y;
      const len = Math.hypot(dx, dy);
      if (len > 4) {
        dx /= len;
        dy /= len;
      } else {
        dx = 0;
        dy = -1;
      }
    }
    inventory.wood -= CRAFT.wallWood;
    slot.active = true;
    slot.x = keeper.x + dx * 44;
    slot.y = keeper.y + dy * 44;
    slot.hits = CRAFT.wallHits;
    state.score += SCORE.craft;
    addFloat(slot.x, slot.y - 24, 'wall raised');
    return EVENT_CRAFT;
  }

  function spawnWisp() {
    const slot = freeSlot(wisps);
    if (slot === null) return;
    // Wisps slip in from a random edge of the wood.
    const edge = Math.floor(random() * 4);
    if (edge === 0) { slot.x = random() * FIELD.width; slot.y = 20; }
    else if (edge === 1) { slot.x = random() * FIELD.width; slot.y = FIELD.height - 20; }
    else if (edge === 2) { slot.x = 20; slot.y = random() * FIELD.height; }
    else { slot.x = FIELD.width - 20; slot.y = random() * FIELD.height; }
    slot.active = true;
    slot.speed = WORLD.wispSpeed + WORLD.wispSpeedPerNight * (state.day - 1) + random() * 14;
    slot.chew = 0;
    state.wispsSpawned += 1;
  }

  function keeperLight() {
    return KEEPER.nightLight + keeper.torches * CRAFT.torchLight;
  }

  /**
   * One fixed step. `steer` is {x, y} in -1..1; `actions` is the input's
   * ACTION_* flags; `pointer` is the mouse's playfield position for walls.
   * With `harmless` set (the title screen's backdrop) the clock and the
   * fireflies move but nothing hungers, nothing hunts and nothing scores.
   */
  function step(dt, steer, actions, pointer, harmless) {
    let events = 0;
    state.elapsed += dt;
    if (harmless) {
      state.clock = (state.clock + dt) % CYCLE;
      return events;
    }

    const night = isNight();
    state.clock += dt;
    if (state.clock >= CYCLE) {
      state.clock -= CYCLE;
      state.day += 1;
      state.score += SCORE.dawn;
      state.wispsSpawned = 0;
      state.spawnTimer = 2;
      for (const wisp of wisps) wisp.active = false;
      growDawn();
      events |= EVENT_DAWN;
    }

    // Hunger drains faster in the dark; an empty belly eats health instead.
    state.hunger -= (night ? VITALS.hungerNight : VITALS.hungerDay) * dt;
    if (state.hunger <= 0) {
      state.hunger = 0;
      state.health -= VITALS.starveRate * dt;
    }
    if (keeper.invulnerable > 0) keeper.invulnerable = Math.max(0, keeper.invulnerable - dt);
    if (keeper.gatherCooldown > 0) keeper.gatherCooldown = Math.max(0, keeper.gatherCooldown - dt);

    keeper.x = Math.min(FIELD.width - KEEPER.radius, Math.max(KEEPER.radius, keeper.x + steer.x * KEEPER.speed * dt));
    keeper.y = Math.min(FIELD.height - KEEPER.radius, Math.max(KEEPER.radius, keeper.y + steer.y * KEEPER.speed * dt));

    if (actions & ACTION_GATHER) events |= gather();
    if (actions & ACTION_EAT) events |= eat();
    if (actions & ACTION_TORCH) events |= craftTorch();
    if (actions & ACTION_FIRE) events |= buildFire();
    if (actions & ACTION_WALL) events |= buildWall(pointer);

    // The night brings wisps, a few at a time, until tonight's count is out.
    if (night) {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0 && state.wispsSpawned < wispsTonight()) {
        spawnWisp();
        state.spawnTimer = 1.6;
      }
    }

    for (const fire of fires) {
      if (fire.active) fire.flicker += dt;
    }
    for (const float of floats) {
      if (!float.active) continue;
      float.life -= dt;
      float.y -= 22 * dt;
      if (float.life <= 0) float.active = false;
    }

    for (const wisp of wisps) {
      if (!wisp.active) continue;
      if (!night) {
        wisp.active = false;
        continue;
      }
      // A burning fire holds a wisp off: it slides around the safe circle.
      let repelled = false;
      for (const fire of fires) {
        if (!fire.active) continue;
        const d = distance(wisp.x, wisp.y, fire.x, fire.y);
        if (d < CRAFT.fireRepel) {
          const pushX = (wisp.x - fire.x) / (d || 1);
          const pushY = (wisp.y - fire.y) / (d || 1);
          wisp.x += pushX * wisp.speed * dt;
          wisp.y += pushY * wisp.speed * dt;
          repelled = true;
          break;
        }
      }
      if (repelled) continue;
      // A wall in the way is chewed, not walked through.
      let blocked = false;
      for (const wall of walls) {
        if (!wall.active) continue;
        if (distance(wisp.x, wisp.y, wall.x, wall.y) < 30) {
          blocked = true;
          wisp.chew += dt;
          if (wisp.chew >= 0.6) {
            wisp.chew = 0;
            wall.hits -= 1;
            if (wall.hits <= 0) wall.active = false;
          }
          break;
        }
      }
      if (blocked) continue;
      const dx = keeper.x - wisp.x;
      const dy = keeper.y - wisp.y;
      const len = Math.hypot(dx, dy) || 1;
      wisp.x += (dx / len) * wisp.speed * dt;
      wisp.y += (dy / len) * wisp.speed * dt;
      if (distance(wisp.x, wisp.y, keeper.x, keeper.y) < KEEPER.radius + 14) {
        if (keeper.invulnerable === 0) {
          state.health -= VITALS.wispDamage;
          keeper.invulnerable = KEEPER.invulnerable;
          events |= EVENT_HIT;
        }
      }
    }

    if (state.health <= 0) {
      state.health = 0;
      events |= EVENT_OVER;
    }
    return events;
  }

  reset();
  return { state, reset, step, lightLevel, isNight, keeperLight, wispsTonight };
}
