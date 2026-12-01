// The vale: one fixed-size world grown from a seed, with pine trees to
// chop, berry bushes to pick, stones to crack and flax tufts to pull.
// Everything the player gathers or builds on lives in these lists.

import { makeRng } from './random.js';

export const WORLD_W = 2400;
export const WORLD_H = 1600;

export function generateWorld(seed) {
  const rng = makeRng(seed);
  const trees = [];
  const bushes = [];
  const stones = [];
  const flax = [];
  const clearings = [
    { x: 1200, y: 800, r: 190 },
    { x: 520, y: 420, r: 130 },
    { x: 1900, y: 1150, r: 150 },
  ];
  const inClearing = (x, y) => clearings.some((c) => (x - c.x) ** 2 + (y - c.y) ** 2 < c.r * c.r);
  const scatter = (list, count, kind) => {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < count * 40) {
      guard++;
      const x = rng.range(70, WORLD_W - 70);
      const y = rng.range(70, WORLD_H - 70);
      if (inClearing(x, y)) continue;
      if (list.some((e) => (e.x - x) ** 2 + (e.y - y) ** 2 < 90 * 90)) continue;
      list.push({ kind, x, y, hp: kind === 'tree' ? 3 : kind === 'stone' ? 2 : 1, maxHp: kind === 'tree' ? 3 : kind === 'stone' ? 2 : 1, regrow: 0, sway: rng.range(0, Math.PI * 2) });
      placed++;
    }
  };
  scatter(trees, 46, 'tree');
  scatter(bushes, 26, 'bush');
  scatter(stones, 22, 'stone');
  scatter(flax, 18, 'flax');
  // A still pond in the south-west, good for the eye and for cover.
  const pond = { x: 430, y: 1250, rx: 190, ry: 105 };
  const flowers = [];
  for (let i = 0; i < 90; i++) {
    flowers.push({ x: rng.range(40, WORLD_W - 40), y: rng.range(40, WORLD_H - 40), hue: rng.pick(['#e8a0b4', '#f2d06b', '#b7a6e8', '#f4f4f4']) });
  }
  return { seed, trees, bushes, stones, flax, pond, flowers, clearings };
}

export function allGatherables(world) {
  return [...world.trees, ...world.bushes, ...world.stones, ...world.flax];
}

export function nearestGatherable(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist * maxDist;
  for (const e of allGatherables(world)) {
    if (e.hp <= 0) continue;
    const d = (e.x - x) ** 2 + (e.y - y) ** 2;
    if (d < bestD) { bestD = d; best = e; }
  }
  return best;
}

// Dead things come back with the dawn, so the vale never runs dry.
export function regrowWorld(world, dt) {
  for (const e of allGatherables(world)) {
    if (e.hp <= 0) {
      e.regrow += dt;
      if (e.regrow > 45) { e.hp = e.maxHp; e.regrow = 0; }
    }
  }
}
