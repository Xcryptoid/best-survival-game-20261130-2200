// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin
// filled with the backdrop colour. The wood is painted in flat shapes with a
// canvas-text HUD, and at night a darkness layer is laid over everything
// with the keeper's lantern and every campfire cut out of it as light. Text
// that holds a number is rebuilt only when the number changes, so a frame
// allocates nothing.

import { FIELD, FONT, KEEPER, PALETTE, VITALS } from './config.js';
import { CYCLE, KIND_BUSH, KIND_ROCK, KIND_TREE } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 150, line: 32, bottom: 76 };
const BAR = { width: 210, height: 16 };

function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) + (((pb >> 16) & 255) - ((pa >> 16) & 255)) * t);
  const g = Math.round(((pa >> 8) & 255) + (((pb >> 8) & 255) - ((pa >> 8) & 255)) * t);
  const bl = Math.round((pa & 255) + ((pb & 255) - (pa & 255)) * t);
  return `rgb(${r},${g},${bl})`;
}

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  // The night layer is painted once per frame onto this playfield-sized
  // canvas, then stamped over the field: dark everywhere, light cut out
  // around the keeper and every fire.
  const night = document.createElement('canvas');
  night.width = FIELD.width;
  night.height = FIELD.height;
  const nightContext = night.getContext('2d');
  const scoreLabel = cachedLabel('Score ');
  const dayLabel = cachedLabel('Day ');
  const finalLabel = cachedLabel('Score ');
  const daysLabel = cachedLabel('Days survived ');
  const bestLabel = cachedLabel('Best ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
    canvas.__view = view;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function bar(x, y, width, height, fraction, color) {
    context.fillStyle = PALETTE.barBack;
    context.fillRect(x, y, width, height);
    context.fillStyle = color;
    context.fillRect(x, y, width * Math.max(0, Math.min(1, fraction)), height);
  }

  function drawGround(state, light) {
    const grass = light > 0.66 ? PALETTE.grassDay : light > 0.33 ? PALETTE.grassDusk : PALETTE.grassNight;
    context.fillStyle = grass;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // A pond in the north-east corner, for the world to have a landmark.
    context.fillStyle = light > 0.5 ? PALETTE.pond : PALETTE.pondNight;
    context.beginPath();
    context.ellipse(1060, 130, 130, 62, 0, 0, Math.PI * 2);
    context.fill();
    // Grass tufts and flowers, placed by a fixed hash so the field is the
    // same every frame without storing them.
    for (let index = 0; index < 90; index += 1) {
      const hx = (index * 733 + 41) % FIELD.width;
      const hy = 60 + ((index * 389 + 17) % (FIELD.height - 120));
      if (index % 7 === 0) {
        context.fillStyle = light > 0.5 ? '#e8d44d' : '#6b6b2e';
        context.beginPath();
        context.arc(hx, hy, 3, 0, Math.PI * 2);
        context.fill();
      } else {
        context.strokeStyle = light > 0.5 ? '#4c7a3c' : '#243d28';
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(hx, hy);
        context.lineTo(hx - 3, hy - 8);
        context.moveTo(hx + 3, hy);
        context.lineTo(hx + 5, hy - 7);
        context.stroke();
      }
    }
  }

  function drawResource(resource, light) {
    if (resource.kind === KIND_TREE) {
      context.fillStyle = PALETTE.treeTrunk;
      context.fillRect(resource.x - 4, resource.y - 6, 8, 22);
      context.fillStyle = light > 0.5 ? PALETTE.treeLeafDay : PALETTE.treeLeafNight;
      context.beginPath();
      context.arc(resource.x, resource.y - 18, resource.size, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.arc(resource.x - resource.size * 0.55, resource.y - 4, resource.size * 0.6, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.arc(resource.x + resource.size * 0.55, resource.y - 4, resource.size * 0.6, 0, Math.PI * 2);
      context.fill();
    } else if (resource.kind === KIND_ROCK) {
      context.fillStyle = light > 0.5 ? PALETTE.rockDay : PALETTE.rockNight;
      context.beginPath();
      context.ellipse(resource.x, resource.y, resource.size, resource.size * 0.7, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = light > 0.5 ? '#a9adb3' : '#4a4f57';
      context.beginPath();
      context.ellipse(resource.x - resource.size * 0.3, resource.y - resource.size * 0.3, resource.size * 0.4, resource.size * 0.25, 0, 0, Math.PI * 2);
      context.fill();
    } else {
      context.fillStyle = PALETTE.berryBush;
      context.beginPath();
      context.arc(resource.x, resource.y, resource.size, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.berry;
      for (let berry = 0; berry < 5; berry += 1) {
        const angle = berry * 1.2566 + 0.4;
        context.beginPath();
        context.arc(resource.x + Math.cos(angle) * resource.size * 0.55, resource.y + Math.sin(angle) * resource.size * 0.55, 3.5, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function drawFires(state, light) {
    for (const fire of state.fires) {
      if (!fire.active) continue;
      const flicker = Math.sin(fire.flicker * 9) * 3 + Math.sin(fire.flicker * 23) * 2;
      context.fillStyle = PALETTE.fireEdge;
      context.beginPath();
      context.arc(fire.x, fire.y, 20 + flicker * 0.4, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.fireCore;
      context.beginPath();
      context.arc(fire.x, fire.y - 4, 11 + flicker * 0.3, 0, Math.PI * 2);
      context.fill();
      // A ring of stones holds the fire in place.
      context.fillStyle = PALETTE.rockDay;
      for (let stone = 0; stone < 6; stone += 1) {
        const angle = stone * 1.047;
        context.beginPath();
        context.arc(fire.x + Math.cos(angle) * 26, fire.y + Math.sin(angle) * 26, 5, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function drawWalls(state) {
    for (const wall of state.walls) {
      if (!wall.active) continue;
      context.fillStyle = PALETTE.wallWood;
      context.fillRect(wall.x - 20, wall.y - 7, 40, 14);
      context.fillStyle = '#6b4a26';
      context.fillRect(wall.x - 20, wall.y - 7, 40, 4);
      // Cracks show how much chewing a wall has left.
      if (wall.hits < 3) {
        context.strokeStyle = '#3d2a14';
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(wall.x - 8, wall.y - 6);
        context.lineTo(wall.x + 2, wall.y + 6);
        context.stroke();
      }
    }
  }

  function drawWisps(state, light) {
    for (const wisp of state.wisps) {
      if (!wisp.active) continue;
      const bob = Math.sin(state.elapsed * 3 + wisp.x * 0.05) * 4;
      const glow = context.createRadialGradient(wisp.x, wisp.y + bob, 2, wisp.x, wisp.y + bob, 26);
      glow.addColorStop(0, 'rgba(191,233,255,0.85)');
      glow.addColorStop(1, 'rgba(191,233,255,0)');
      context.fillStyle = glow;
      context.beginPath();
      context.arc(wisp.x, wisp.y + bob, 26, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.wispBody;
      context.beginPath();
      context.arc(wisp.x, wisp.y + bob, 11, 0, Math.PI * 2);
      context.fill();
      // Two dark eyes, always looking at the keeper.
      const dx = state.keeper.x - wisp.x;
      const dy = state.keeper.y - (wisp.y + bob);
      const len = Math.hypot(dx, dy) || 1;
      const lookX = (dx / len) * 2.5;
      const lookY = (dy / len) * 2.5;
      context.fillStyle = PALETTE.wispEye;
      context.beginPath();
      context.arc(wisp.x - 4 + lookX, wisp.y + bob - 2 + lookY, 2.2, 0, Math.PI * 2);
      context.arc(wisp.x + 4 + lookX, wisp.y + bob - 2 + lookY, 2.2, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawKeeper(state, light) {
    const keeper = state.keeper;
    // Blink while invulnerable after a wisp's touch.
    if (keeper.invulnerable > 0 && Math.floor(keeper.invulnerable * 10) % 2 === 0) return;
    // The lantern swings as the keeper walks.
    const swing = Math.sin(state.elapsed * 6) * 3;
    context.fillStyle = PALETTE.keeperCloak;
    context.beginPath();
    context.arc(keeper.x, keeper.y, KEEPER.radius, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.keeperHood;
    context.beginPath();
    context.arc(keeper.x, keeper.y - 4, 9, 0, Math.PI * 2);
    context.fill();
    // A warm lantern dot, held out to one side.
    context.fillStyle = PALETTE.lanternGlow;
    context.beginPath();
    context.arc(keeper.x + 16, keeper.y + 6 + swing, 5, 0, Math.PI * 2);
    context.fill();
  }

  function drawFloats(state) {
    context.textBaseline = 'alphabetic';
    for (const float of state.floats) {
      if (!float.active) continue;
      context.globalAlpha = Math.max(0, float.life);
      text(float.text, float.x, float.y, 18, PALETTE.text, 'center');
      context.globalAlpha = 1;
    }
  }

  function drawFireflies(state, light) {
    if (light > 0.25) return;
    for (let index = 0; index < 26; index += 1) {
      const x = (index * 331 + 97) % FIELD.width;
      const y = 80 + ((index * 211 + 53) % (FIELD.height - 160));
      const drift = Math.sin(state.elapsed * 0.7 + index * 1.7) * 14;
      const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(state.elapsed * 1.4 + index * 2.3));
      context.globalAlpha = twinkle * (1 - light);
      context.fillStyle = '#cfe86a';
      context.beginPath();
      context.arc(x + drift, y, 2.5, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawNight(state, light, keeperLight) {
    if (light >= 1) return;
    const alpha = (1 - light) * 0.86;
    nightContext.setTransform(1, 0, 0, 1, 0, 0);
    nightContext.clearRect(0, 0, FIELD.width, FIELD.height);
    nightContext.fillStyle = `rgba(4, 9, 20, ${alpha})`;
    nightContext.fillRect(0, 0, FIELD.width, FIELD.height);
    nightContext.globalCompositeOperation = 'destination-out';
    function hole(x, y, radius) {
      const gradient = nightContext.createRadialGradient(x, y, radius * 0.25, x, y, radius);
      gradient.addColorStop(0, 'rgba(0,0,0,1)');
      gradient.addColorStop(0.7, 'rgba(0,0,0,0.75)');
      gradient.addColorStop(1, 'rgba(0,0,0,0)');
      nightContext.fillStyle = gradient;
      nightContext.beginPath();
      nightContext.arc(x, y, radius, 0, Math.PI * 2);
      nightContext.fill();
    }
    hole(state.keeper.x, state.keeper.y, keeperLight);
    for (const fire of state.fires) {
      if (fire.active) hole(fire.x, fire.y, 230);
    }
    nightContext.globalCompositeOperation = 'source-over';
    context.drawImage(night, 0, 0);
  }

  function drawClock(state) {
    // A small sun-and-moon dial: the marker rides an arc from dawn to dawn.
    const cx = FIELD.width - 150;
    const cy = 46;
    const radius = 26;
    const fraction = state.clock / CYCLE;
    const angle = Math.PI * (1 - fraction);
    const mx = cx + Math.cos(angle) * radius;
    const my = cy + 12 - Math.sin(angle) * radius;
    const night = state.clock >= 55 + 10;
    context.strokeStyle = PALETTE.muted;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(cx, cy + 12, radius, Math.PI, 0);
    context.stroke();
    context.fillStyle = night ? '#e8ecf2' : '#f2c94c';
    context.beginPath();
    context.arc(mx, my, 9, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.text;
    context.font = `15px ${FONT}`;
    context.textAlign = 'left';
    context.fillText(night ? 'Night' : state.clock < 55 ? 'Day' : 'Dusk', cx + radius + 14, cy + 6);
  }

  function drawHud(state, keeperLight) {
    context.textBaseline = 'top';
    // Health and hunger, top left.
    text('Health', 24, 16, 16, PALETTE.text, 'left');
    bar(24, 38, BAR.width, BAR.height, state.health / VITALS.healthMax, PALETTE.health);
    text('Hunger', 24, 62, 16, PALETTE.text, 'left');
    bar(24, 84, BAR.width, BAR.height, state.hunger / VITALS.hungerMax, PALETTE.hunger);
    // Day and score, top centre.
    text(dayLabel(state.day), FIELD.width / 2, 16, 22, PALETTE.text, 'center');
    text(scoreLabel(state.score), FIELD.width / 2, 44, 22, PALETTE.text, 'center');
    drawClock(state);
    // Inventory, bottom left, with the keys that spend it.
    const inv = state.inventory;
    const invY = FIELD.height - 34;
    context.textBaseline = 'alphabetic';
    text(`Wood ${inv.wood}   Stone ${inv.stone}   Berries ${inv.berries}   Torches ${state.keeper.torches}`, 24, invY, 18, PALETTE.text, 'left');
    text('E gather   1 eat   2 torch   3 campfire   4 wall', 24, invY - 26, 15, PALETTE.muted, 'left');
    text('WASD move   P pause', FIELD.width - 24, invY, 15, PALETTE.muted, 'right');
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 46, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 22, PALETTE.lanternGlow, 'center');
  }

  const TITLE_LINES = [
    'Gather wood, stone and berries by day.',
    'Craft torches, campfires and walls before dark.',
    'At night the wisps come. Only firelight holds them back.',
    '',
  ];
  const PAUSED_LINES = ['The wood will wait for you.'];
  const OVER_LINES = ['', ''];

  /** Paint one frame: the wood, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, keeperLight, light) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawGround(state, light);
    for (const resource of state.resources) {
      if (resource.active) drawResource(resource, light);
    }
    drawWalls(state);
    drawFires(state, light);
    drawKeeper(state, light);
    drawWisps(state, light);
    drawFireflies(state, light);
    drawFloats(state);
    drawNight(state, light, keeperLight);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[3] = bestLabel(best);
      drawPanel('Lanternwood', TITLE_LINES, 'Press Space or click to start');
      return;
    }
    drawHud(state, keeperLight);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(state.score);
      OVER_LINES[1] = daysLabel(state.day - 1) + '  ·  ' + bestLabel(best);
      drawPanel('The night takes you', OVER_LINES, 'Press Space or click to play again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
