// Wren, the forager: walks the vale, swings an axe, eats what she picks.
// Hunger always falls; health falls with it, and only a lit campfire
// coaxes health back. The numbers here are the whole survival loop.

import { WORLD_W, WORLD_H, nearestGatherable } from './world.js';

export const PLAYER_SPEED = 215;
export const GATHER_RANGE = 105;

export function createPlayer() {
  return {
    x: 1200, y: 800, vx: 0, vy: 0, facing: 1,
    health: 100, maxHealth: 100,
    hunger: 100, maxHunger: 100,
    swing: 0, swingTarget: null, swingHitDone: false,
    hurtFlash: 0, walkPhase: 0, moving: false,
    gathered: 0, built: 0, wolvesDrivenOff: 0, daysLived: 1,
  };
}

export function updatePlayer(player, input, world, state, dt, hungerScale = 1) {
  let mx = 0;
  let my = 0;
  if (input.left) mx -= 1;
  if (input.right) mx += 1;
  if (input.up) my -= 1;
  if (input.down) my += 1;
  const len = Math.hypot(mx, my) || 1;
  player.moving = mx !== 0 || my !== 0;
  player.vx = (mx / len) * PLAYER_SPEED;
  player.vy = (my / len) * PLAYER_SPEED;
  player.x = Math.max(24, Math.min(WORLD_W - 24, player.x + player.vx * dt));
  player.y = Math.max(24, Math.min(WORLD_H - 24, player.y + player.vy * dt));
  if (mx !== 0) player.facing = mx > 0 ? 1 : -1;
  if (player.moving) player.walkPhase += dt * 11;

  // Hunger drains about one point every 2.4 seconds; starving eats health.
  // hungerScale lets a lean-to slow the drain without slowing the walk.
  player.hunger = Math.max(0, player.hunger - dt * 0.42 * hungerScale);
  if (player.hunger <= 0) {
    player.health = Math.max(0, player.health - dt * 2.2);
  } else if (nearFire(state, player.x, player.y)) {
    player.health = Math.min(player.maxHealth, player.health + dt * 2.5);
  }
  if (player.hurtFlash > 0) player.hurtFlash -= dt;
  if (player.swing > 0) player.swing -= dt;
}

export function nearFire(state, x, y) {
  for (const s of state.structures) {
    if (s.kind === 'campfire' && s.lit) {
      const d = Math.hypot(s.x - x, s.y - y);
      if (d < 170) return true;
    }
  }
  return false;
}

export function eatBerry(player, inventory) {
  if (inventory.berry <= 0) return false;
  if (player.hunger >= player.maxHunger) return false;
  inventory.berry -= 1;
  player.hunger = Math.min(player.maxHunger, player.hunger + 26);
  player.health = Math.min(player.maxHealth, player.health + 4);
  return true;
}

// One axe swing: chop the nearest gatherable, or swat the nearest wolf.
export function startSwing(player, world, state, targetX, targetY) {
  if (player.swing > 0) return;
  player.swing = 0.38;
  player.swingHitDone = false;
  player.swingTarget = { x: targetX, y: targetY };
  const node = nearestGatherable(world, targetX, targetY, GATHER_RANGE);
  if (node) {
    player.swingNode = node;
    return;
  }
  let bestWolf = null;
  let bestD = 110 * 110;
  for (const w of state.wolves) {
    const d = (w.x - targetX) ** 2 + (w.y - targetY) ** 2;
    if (d < bestD) { bestD = d; bestWolf = w; }
  }
  player.swingWolf = bestWolf || null;
}

export function resolveSwing(player, inventory, state, onChop, onWolfHit) {
  if (player.swing <= 0.2 && !player.swingHitDone) {
    player.swingHitDone = true;
    if (player.swingNode) {
      const node = player.swingNode;
      node.hp -= 1;
      onChop(node.x, node.y);
      if (node.hp <= 0) {
        const yieldFor = { tree: 'wood', bush: 'berry', stone: 'stone', flax: 'fiber' };
        const kind = yieldFor[node.kind];
        const amount = node.kind === 'tree' ? 2 : 1;
        inventory[kind] = (inventory[kind] || 0) + amount;
        player.gathered += amount;
      }
      player.swingNode = null;
    } else if (player.swingWolf) {
      const wolf = player.swingWolf;
      wolf.hp -= 1;
      wolf.flee = 1.6;
      onWolfHit(wolf.x, wolf.y);
      if (wolf.hp <= 0) {
        wolf.dead = true;
        inventory.fiber = (inventory.fiber || 0) + 1;
        player.wolvesDrivenOff += 1;
      }
      player.swingWolf = null;
    }
  }
}

export function hurtPlayer(player, amount) {
  player.health = Math.max(0, player.health - amount);
  player.hurtFlash = 0.35;
}
