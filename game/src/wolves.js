// Shade-wolves: the night's threat. They slip out of the dark treeline
// after dusk, circle a lit campfire instead of charging through it, and
// bite anything warm that strays beyond the firelight. Two axe hits end
// one, and its pelt becomes fibre.

import { makeRng } from './random.js';
import { WORLD_W, WORLD_H } from './world.js';

export const WOLF_SPEED = 132;
export const WOLF_BITE = 12;
const FIRE_KEEP_OUT = 165;

export function createWolves() {
  return [];
}

export function spawnWolf(wolves, rng, player, state) {
  // Arrive from the dark edge farthest from the player, never on screen.
  const side = rng.int(0, 3);
  let x = 0;
  let y = 0;
  if (side === 0) { x = rng.range(80, WORLD_W - 80); y = 60; }
  if (side === 1) { x = rng.range(80, WORLD_W - 80); y = WORLD_H - 60; }
  if (side === 2) { x = 60; y = rng.range(80, WORLD_H - 80); }
  if (side === 3) { x = WORLD_W - 60; y = rng.range(80, WORLD_H - 80); }
  wolves.push({
    x, y, hp: 2, biteCooldown: 0, flee: 0, dead: false,
    phase: rng.range(0, Math.PI * 2), howl: rng.range(2, 9),
  });
}

export function updateWolves(wolves, player, state, dt, rng) {
  for (const w of wolves) {
    if (w.dead) continue;
    w.phase += dt * 6;
    if (w.biteCooldown > 0) w.biteCooldown -= dt;
    if (w.flee > 0) {
      w.flee -= dt;
      const dx = w.x - player.x;
      const dy = w.y - player.y;
      const d = Math.hypot(dx, dy) || 1;
      w.x += (dx / d) * WOLF_SPEED * 1.5 * dt;
      w.y += (dy / d) * WOLF_SPEED * 1.5 * dt;
      continue;
    }
    const dx = player.x - w.x;
    const dy = player.y - w.y;
    const d = Math.hypot(dx, dy) || 1;
    // Firelight burns: a wolf inside a lit fire's ring takes damage
    // and backs off to circle the glow instead of pressing in.
    let fire = null;
    for (const s of state.structures) {
      if (s.kind === 'campfire' && s.lit && Math.hypot(s.x - w.x, s.y - w.y) < FIRE_KEEP_OUT) fire = s;
    }
    if (fire) {
      w.hp -= dt * 0.55;
      if (w.hp <= 0) { w.dead = true; player.wolvesDrivenOff += 1; continue; }
      const fx = w.x - fire.x;
      const fy = w.y - fire.y;
      const fd = Math.hypot(fx, fy) || 1;
      const tangent = Math.atan2(fy, fx) + Math.PI / 2;
      w.x += Math.cos(tangent) * WOLF_SPEED * 0.7 * dt + (fx / fd) * 26 * dt;
      w.y += Math.sin(tangent) * WOLF_SPEED * 0.7 * dt + (fy / fd) * 26 * dt;
    } else if (d < 46) {
      if (w.biteCooldown <= 0) {
        w.biteCooldown = 1.4;
        state.events.push({ type: 'bite', x: player.x, y: player.y });
      }
    } else {
      w.x += (dx / d) * WOLF_SPEED * dt;
      w.y += (dy / d) * WOLF_SPEED * dt;
    }
    w.x = Math.max(30, Math.min(WORLD_W - 30, w.x));
    w.y = Math.max(30, Math.min(WORLD_H - 30, w.y));
    w.howl -= dt;
    if (w.howl <= 0) {
      w.howl = rng.range(7, 16);
      state.events.push({ type: 'howl', x: w.x, y: w.y });
    }
  }
  for (let i = wolves.length - 1; i >= 0; i--) {
    if (wolves[i].dead) wolves.splice(i, 1);
  }
}

// Night wants up to three wolves on the field, arriving one at a time.
export function maybeSpawnWolves(wolves, player, state, isNight, dt, rng) {
  if (!isNight) return;
  state.spawnTimer -= dt;
  if (state.spawnTimer > 0) return;
  const cap = state.day === 1 ? 2 : 3;
  if (wolves.length < cap) {
    spawnWolf(wolves, rng, player, state);
    state.spawnTimer = rng.range(4, 8);
  } else {
    state.spawnTimer = 3;
  }
}
