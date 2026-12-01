// Screenshot scenes: one query string stages one honest moment of play.
// ?shot=day|gather|night|build&seed=1 sets the clock, the pouch, the
// buildings and the wolves, then starts the game at once, so a headless
// browser can render the exact same frame every time. These are real
// game states, not mock-ups: the same code path runs them as live play.

export function applyShot(state, params) {
  const shot = params.get('shot');
  if (!shot) return false;
  const seed = Number(params.get('seed') || 7);
  state.phase = 'playing';
  const p = state.player;
  const inv = state.inventory;
  const world = state.world;

  const clearWolves = () => { state.wolves.length = 0; };
  const addFire = (x, y) => state.structures.push({ kind: 'campfire', x, y, lit: true, hp: Infinity });
  const addShelter = (x, y) => state.structures.push({ kind: 'shelter', x, y, lit: false, hp: Infinity });
  const addSpikes = (x, y) => state.structures.push({ kind: 'spikes', x, y, lit: false, hp: 3 });

  if (shot === 'day') {
    state.cycle = 0.22;
    state.day = 1;
    p.x = 1200; p.y = 800;
    p.health = 100; p.hunger = 86;
    inv.wood = 3; inv.stone = 1; inv.berry = 2; inv.fiber = 1;
    p.gathered = 6;
    clearWolves();
    state.rain = 0;
  } else if (shot === 'gather') {
    state.cycle = 0.3;
    state.day = 1;
    // Stand Wren beside a living pine and mid-swing, axe raised.
    const tree = world.trees.find((t) => t.hp > 0 && Math.hypot(t.x - 1200, t.y - 800) < 500) || world.trees[0];
    p.x = tree.x - 62; p.y = tree.y + 30;
    p.facing = 1;
    p.swing = 0.3;
    p.swingNode = tree;
    p.health = 96; p.hunger = 74;
    inv.wood = 6; inv.stone = 2; inv.berry = 4; inv.fiber = 2;
    p.gathered = 13;
    clearWolves();
    state.rain = 0;
  } else if (shot === 'night') {
    state.cycle = 0.78;
    state.day = 1;
    p.x = 1200; p.y = 800;
    p.health = 72; p.hunger = 58;
    inv.wood = 5; inv.stone = 3; inv.berry = 1; inv.fiber = 3;
    p.gathered = 18; p.built = 1;
    clearWolves();
    addFire(1200, 730);
    // Two wolves circling the firelight, one closer in the dark.
    state.wolves.push(
      { x: 1010, y: 640, hp: 2, biteCooldown: 0, flee: 0, dead: false, phase: 1.2, howl: 6 },
      { x: 1420, y: 900, hp: 2, biteCooldown: 0, flee: 0, dead: false, phase: 2.6, howl: 9 },
      { x: 950, y: 980, hp: 1, biteCooldown: 0, flee: 0, dead: false, phase: 0.4, howl: 4 },
    );
    state.rain = 0;
  } else if (shot === 'build') {
    state.cycle = 0.56;
    state.day = 2;
    p.x = 1180; p.y = 830;
    p.health = 100; p.hunger = 81;
    inv.wood = 4; inv.stone = 1; inv.berry = 5; inv.fiber = 2;
    p.gathered = 31; p.built = 3;
    clearWolves();
    addFire(1150, 760);
    addShelter(1270, 780);
    addSpikes(1090, 700);
    addSpikes(1090, 830);
    state.rain = 0;
  } else {
    return false;
  }
  state.messages.push({ text: shot === 'night' ? 'Night falls — the shade-wolves are out' : shot === 'build' ? 'Camp raised before dusk' : '', life: 3 });
  state.messages = state.messages.filter((m) => m.text);
  state.camera.x = Math.max(0, Math.min(2400 - 1280, p.x - 640));
  state.camera.y = Math.max(0, Math.min(1600 - 720, p.y - 360));
  return true;
}
