// Inventory and building: what the hands hold, and what the hands make.
// Gathering fills the pouch; a campfire answers the night, a spike fence
// answers the wolves, and a lean-to answers the rain. Every build spends
// something real, so every build is a choice.

export const RECIPES = [
  { id: 'campfire', name: 'Campfire', key: '1', cost: { wood: 4, stone: 2 }, blurb: 'Light + warmth. Wolves keep their distance.' },
  { id: 'spikes', name: 'Spike fence', key: '2', cost: { wood: 3 }, blurb: 'Wolves that touch it yelp and back off.' },
  { id: 'shelter', name: 'Lean-to', key: '3', cost: { wood: 5, fiber: 2 }, blurb: 'Shelter. Hunger drains slower beneath it.' },
];

export function createInventory() {
  return { wood: 0, stone: 0, berry: 0, fiber: 0 };
}

export function canAfford(inventory, cost) {
  return Object.entries(cost).every(([k, v]) => (inventory[k] || 0) >= v);
}

export function payCost(inventory, cost) {
  for (const [k, v] of Object.entries(cost)) inventory[k] -= v;
}

export function recipeById(id) {
  return RECIPES.find((r) => r.id === id);
}

export function placeStructure(state, recipe, x, y) {
  if (!canAfford(state.inventory, recipe.cost)) return null;
  // Keep builds out of the pond and off each other's toes.
  const pond = state.world.pond;
  const inPond = ((x - pond.x) / pond.rx) ** 2 + ((y - pond.y) / pond.ry) ** 2 < 1.15;
  if (inPond) return null;
  if (state.structures.some((s) => (s.x - x) ** 2 + (s.y - y) ** 2 < 70 * 70)) return null;
  payCost(state.inventory, recipe.cost);
  const built = { kind: recipe.id, x, y, lit: recipe.id === 'campfire', hp: recipe.id === 'spikes' ? 3 : Infinity };
  state.structures.push(built);
  state.player.built += 1;
  return built;
}

// Standing under a lean-to stretches every berry further.
export function hungerDrainMultiplier(state) {
  const p = state.player;
  const sheltered = state.structures.some(
    (s) => s.kind === 'shelter' && Math.hypot(s.x - p.x, s.y - p.y) < 150,
  );
  return sheltered ? 0.55 : 1;
}
