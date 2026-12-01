// Emberwild — Survive the Hollow Night.
// Bootstrap and game loop: one canvas, one state, one clock. Wren gathers
// by day, builds before dark, and the shade-wolves come out at night.
// WASD/arrows walk, click chops and places, 1-3 pick a blueprint, F eats.

import { generateWorld, regrowWorld, WORLD_W, WORLD_H } from './world.js';
import { createPlayer, updatePlayer, startSwing, resolveSwing, eatBerry, hurtPlayer, nearFire } from './player.js';
import { createWolves, updateWolves, maybeSpawnWolves } from './wolves.js';
import { createInventory, RECIPES, recipeById, placeStructure, hungerDrainMultiplier } from './crafting.js';
import { render, isNight } from './render.js';
import { ensureAudio, sfx, startCrackle } from './audio.js';
import { applyShot } from './shots.js';
import { makeRng } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const SEED = Number(params.get('seed') || 7);

const state = {
  phase: 'title',
  world: generateWorld(SEED),
  player: createPlayer(),
  wolves: createWolves(),
  structures: [],
  inventory: createInventory(),
  recipes: RECIPES,
  selectedRecipe: null,
  cycle: 0.12,
  day: 1,
  animTime: 0,
  spawnTimer: 5,
  rain: 0,
  rainDrops: [],
  fireflies: [],
  messages: [],
  blinkOn: true,
  blinkTimer: 0,
  camera: { x: 560, y: 440 },
  mouse: { x: 0, y: 0, inWorld: false, worldX: 0, worldY: 0 },
  events: [],
  rng: makeRng(SEED * 13 + 5),
  over: false,
};

const input = { left: false, right: false, up: false, down: false };

function toast(text) {
  state.messages.push({ text, life: 3.2 });
  if (state.messages.length > 3) state.messages.shift();
}

function screenToWorld(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const sx = (clientX - rect.left) / rect.width * 1280;
  const sy = (clientY - rect.top) / rect.height * 720;
  return { x: sx + state.camera.x, y: sy + state.camera.y, sx, sy };
}

function handleClick(clientX, clientY) {
  ensureAudio();
  if (state.phase === 'title') {
    state.phase = 'playing';
    startCrackle();
    toast('Gather wood, stone and berries before dark.');
    return;
  }
  if (state.phase === 'over') return;
  const { x, y } = screenToWorld(clientX, clientY);
  if (state.selectedRecipe) {
    const built = placeStructure(state, state.selectedRecipe, x, y);
    if (built) {
      sfx.build();
      toast(`${state.selectedRecipe.name} built.`);
      if (built.kind === 'campfire') startCrackle();
    } else {
      sfx.denied();
      toast('Cannot build there — need resources or clearer ground.');
    }
    state.selectedRecipe = null;
    return;
  }
  startSwing(state.player, state.world, state, x, y);
}

canvas.addEventListener('pointerdown', (e) => {
  handleClick(e.clientX, e.clientY);
});
canvas.addEventListener('pointermove', (e) => {
  const { x, y, sx, sy } = screenToWorld(e.clientX, e.clientY);
  state.mouse.x = sx;
  state.mouse.y = sy;
  state.mouse.worldX = x;
  state.mouse.worldY = y;
  state.mouse.inWorld = true;
});
canvas.addEventListener('pointerleave', () => { state.mouse.inWorld = false; });

window.addEventListener('keydown', (e) => {
  if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') input.left = true;
  if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') input.right = true;
  if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') input.up = true;
  if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') input.down = true;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
  if (state.phase !== 'playing') {
    if ((e.key === 'r' || e.key === 'R') && state.phase === 'over') restart();
    return;
  }
  if (e.key === '1' || e.key === '2' || e.key === '3') {
    const recipe = RECIPES[Number(e.key) - 1];
    state.selectedRecipe = state.selectedRecipe && state.selectedRecipe.id === recipe.id ? null : recipe;
    ensureAudio();
  }
  if (e.key === 'f' || e.key === 'F') {
    if (eatBerry(state.player, state.inventory)) { sfx.eat(); toast('Ate a berry. +26 hunger.'); }
    else { sfx.denied(); toast('No berries — or already full.'); }
  }
  if (e.key === 'r' || e.key === 'R') restart();
});
window.addEventListener('keyup', (e) => {
  if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') input.left = false;
  if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') input.right = false;
  if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') input.up = false;
  if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') input.down = false;
});

function restart() {
  const keepSeed = SEED;
  state.world = generateWorld(keepSeed);
  state.player = createPlayer();
  state.wolves = createWolves();
  state.structures = [];
  state.inventory = createInventory();
  state.selectedRecipe = null;
  state.cycle = 0.12;
  state.day = 1;
  state.spawnTimer = 5;
  state.messages = [];
  state.phase = 'playing';
  toast('A new dawn in the vale. Gather before dark.');
}

function update(dt) {
  state.animTime += dt;
  state.blinkTimer += dt;
  if (state.blinkTimer > 0.55) { state.blinkTimer = 0; state.blinkOn = !state.blinkOn; }
  for (const m of state.messages) m.life -= dt;
  state.messages = state.messages.filter((m) => m.life > 0);
  if (state.phase !== 'playing') return;

  // One full day is 150 seconds: 90 of light, 60 of dark.
  const wasNight = isNight(state);
  state.cycle += dt / 150;
  if (state.cycle >= 1) {
    state.cycle -= 1;
    state.day += 1;
    state.player.daysLived = state.day;
    toast(`Day ${state.day} dawns. The vale regrows.`);
  }
  if (!wasNight && isNight(state)) {
    toast('Night falls — the shade-wolves are out.');
    sfx.howl();
  }

  // Hunger is cheaper under a roof: the lean-to slows the drain only,
  // never the walk — the scale rides along into updatePlayer.
  const drain = hungerDrainMultiplier(state);
  updatePlayer(state.player, input, state.world, state, dt, drain);

  resolveSwing(
    state.player,
    state.inventory,
    state,
    (x, y) => { sfx.chop(); state.events.push({ type: 'chop', x, y }); },
    (x, y) => { sfx.hurt(); state.events.push({ type: 'hit', x, y }); },
  );
  regrowWorld(state.world, dt);
  updateWolves(state.wolves, state.player, state, dt, state.rng);
  maybeSpawnWolves(state.wolves, state.player, state, isNight(state), dt, state.rng);

  // Bites land through the event queue, so the sound and the damage
  // happen in the same frame.
  for (const ev of state.events) {
    if (ev.type === 'bite') {
      hurtPlayer(state.player, 12);
      sfx.hurt();
      toast('A shade-wolf bites! Get to the fire!');
    }
    if (ev.type === 'howl') sfx.howl();
  }
  state.events.length = 0;

  // Weather: a short drizzle rolls in on some days.
  if (state.rain > 0) {
    state.rain -= dt;
    for (const d of state.rainDrops) {
      d.y += dt * 520;
      d.x -= dt * 60;
      if (d.y > 720) { d.y = -20; d.x = state.rng.range(0, 1280); }
    }
  } else if (state.rng.chance(dt * 0.004)) {
    state.rain = state.rng.range(6, 14);
    state.rainDrops = Array.from({ length: 70 }, () => ({ x: state.rng.range(0, 1280), y: state.rng.range(-20, 720) }));
  }

  // Fireflies drift at night.
  if (isNight(state) && state.fireflies.length < 24) {
    state.fireflies.push({ x: state.rng.range(0, 1280), y: state.rng.range(0, 720), phase: state.rng.range(0, 6) });
  }
  if (!isNight(state)) state.fireflies.length = 0;
  for (const f of state.fireflies) {
    f.x += Math.sin(state.animTime * 0.6 + f.phase) * 12 * dt;
    f.y += Math.cos(state.animTime * 0.4 + f.phase) * 8 * dt;
  }

  // Camera follows Wren, clamped to the vale.
  const p = state.player;
  const tx = Math.max(0, Math.min(WORLD_W - 1280, p.x - 640));
  const ty = Math.max(0, Math.min(WORLD_H - 720, p.y - 360));
  state.camera.x += (tx - state.camera.x) * Math.min(1, dt * 5);
  state.camera.y += (ty - state.camera.y) * Math.min(1, dt * 5);

  if (state.player.health <= 0 && !state.over) {
    state.over = true;
    state.phase = 'over';
  }
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  update(dt);
  render(ctx, state);
  requestAnimationFrame(loop);
}

// A staged screenshot scene starts playing at once, no title screen.
const staged = applyShot(state, params);
if (staged) {
  state.phase = 'playing';
  state.blinkOn = false;
}
requestAnimationFrame(loop);
