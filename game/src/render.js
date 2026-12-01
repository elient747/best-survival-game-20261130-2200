// Every pixel of Emberwild: the vale, its trees and pond, Wren and the
// wolves, the campfire's glow against the night, and the HUD that shows
// health, hunger, the hour and what the pouch holds. Nothing here loads
// from the network; every shape is drawn from code.

import { WORLD_W, WORLD_H } from './world.js';

const VIEW_W = 1280;
const VIEW_H = 720;

let lightCanvas = null;

function getLightCanvas() {
  if (!lightCanvas) {
    lightCanvas = document.createElement('canvas');
    lightCanvas.width = VIEW_W;
    lightCanvas.height = VIEW_H;
  }
  return lightCanvas;
}

// 0 = high noon, 1 = deep night. Dawn and dusk pass through amber.
export function darknessAt(state) {
  const t = state.cycle;
  if (t < 0.5) return 0;
  if (t < 0.6) return (t - 0.5) / 0.1 * 0.55;
  if (t < 0.92) return 0.55 + Math.sin((t - 0.6) / 0.32 * Math.PI) * 0.18;
  return 0.55 * (1 - (t - 0.92) / 0.08);
}

export function isNight(state) {
  return state.cycle >= 0.58 && state.cycle < 0.94;
}

function drawGrass(ctx, cam, state) {
  // The base lawn covers the whole screen, in screen space: the camera
  // only shifts what is drawn on top of it, never the lawn itself.
  ctx.fillStyle = '#69a24b';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Mown patches of darker and lighter grass, fixed to the world.
  const patch = (x, y, r, color) => {
    const sx = x - cam.x;
    const sy = y - cam.y;
    if (sx < -r || sy < -r || sx > VIEW_W + r || sy > VIEW_H + r) return;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(sx, sy, r, r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  for (let i = 0; i < 46; i++) {
    const px = ((i * 397) % WORLD_W);
    const py = ((i * 251) % WORLD_H);
    patch(px, py, 44 + (i % 4) * 15, i % 2 ? '#5d8f3e' : '#77b25a');
  }
  // Dirt clearings where the camp sits and paths cross.
  for (const c of state.world.clearings) {
    const sx = c.x - cam.x;
    const sy = c.y - cam.y;
    ctx.fillStyle = '#b59a68';
    ctx.beginPath();
    ctx.ellipse(sx, sy, c.r, c.r * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a68a5c';
    ctx.beginPath();
    ctx.ellipse(sx, sy, c.r * 0.6, c.r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // The pond, south-west, with a slow shimmer.
  const pond = state.world.pond;
  const psx = pond.x - cam.x;
  const psy = pond.y - cam.y;
  ctx.fillStyle = '#4d8fb5';
  ctx.beginPath();
  ctx.ellipse(psx, psy, pond.rx, pond.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6fb0d4';
  ctx.beginPath();
  ctx.ellipse(psx - 30, psy - 18, pond.rx * 0.55, pond.ry * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  const shimmer = (state.animTime * 0.7) % 1;
  ctx.beginPath();
  ctx.ellipse(psx, psy, pond.rx * shimmer, pond.ry * shimmer * 0.6, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Wildflowers.
  for (const f of state.world.flowers) {
    const sx = f.x - cam.x;
    const sy = f.y - cam.y;
    if (sx < 0 || sy < 0 || sx > VIEW_W || sy > VIEW_H) continue;
    ctx.fillStyle = f.hue;
    ctx.fillRect(sx, sy, 3, 3);
  }
}

function drawTree(ctx, cam, tree, state) {
  const sx = tree.x - cam.x;
  const sy = tree.y - cam.y;
  if (sx < -60 || sy < -90 || sx > VIEW_W + 60 || sy > VIEW_H + 90) return;
  const sway = Math.sin(state.animTime * 0.9 + tree.sway) * 2;
  const health = tree.hp / tree.maxHp;
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(sx - 4, sy - 8, 8, 26);
  ctx.fillStyle = tree.hp <= 0 ? '#7a8a6a' : '#2f6b2f';
  for (let i = 0; i < 3; i++) {
    const w = 46 - i * 12;
    const y = sy - 6 - i * 22;
    ctx.beginPath();
    ctx.moveTo(sx - w / 2 + sway * (i + 1) * 0.3, y);
    ctx.lineTo(sx + sway * (i + 1) * 0.3, y - 30);
    ctx.lineTo(sx + w / 2 + sway * (i + 1) * 0.3, y);
    ctx.closePath();
    ctx.fill();
  }
  if (tree.hp <= 0) {
    ctx.fillStyle = '#8a7a5c';
    ctx.fillRect(sx - 10, sy - 14, 20, 8);
    ctx.fillStyle = '#fff';
    ctx.font = '11px system-ui';
    ctx.fillText('regrows at dawn', sx - 30, sy - 20);
  } else if (health < 1) {
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 12px system-ui';
    ctx.fillText('×'.repeat(tree.hp), sx - 8, sy - 66);
  }
}

function drawBush(ctx, cam, bush) {
  const sx = bush.x - cam.x;
  const sy = bush.y - cam.y;
  if (sx < -50 || sy < -50 || sx > VIEW_W + 50 || sy > VIEW_H + 50) return;
  ctx.fillStyle = bush.hp <= 0 ? '#6a7a55' : '#3e7d33';
  ctx.beginPath();
  ctx.arc(sx - 10, sy, 16, 0, Math.PI * 2);
  ctx.arc(sx + 10, sy - 4, 17, 0, Math.PI * 2);
  ctx.arc(sx, sy - 14, 15, 0, Math.PI * 2);
  ctx.fill();
  if (bush.hp > 0) {
    ctx.fillStyle = '#d94545';
    for (const [ox, oy] of [[-14, -6], [4, -16], [14, -2], [-2, 4]]) {
      ctx.beginPath();
      ctx.arc(sx + ox, sy + oy, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawStone(ctx, cam, stone) {
  const sx = stone.x - cam.x;
  const sy = stone.y - cam.y;
  if (sx < -40 || sy < -40 || sx > VIEW_W + 40 || sy > VIEW_H + 40) return;
  ctx.fillStyle = stone.hp <= 0 ? '#8d8d8d' : '#9aa0a8';
  ctx.beginPath();
  ctx.moveTo(sx - 18, sy + 8);
  ctx.lineTo(sx - 10, sy - 14);
  ctx.lineTo(sx + 8, sy - 18);
  ctx.lineTo(sx + 18, sy + 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c8ccd2';
  ctx.beginPath();
  ctx.moveTo(sx - 8, sy - 10);
  ctx.lineTo(sx + 4, sy - 14);
  ctx.lineTo(sx + 10, sy - 2);
  ctx.closePath();
  ctx.fill();
}

function drawFlax(ctx, cam, tuft, state) {
  const sx = tuft.x - cam.x;
  const sy = tuft.y - cam.y;
  if (sx < -30 || sy < -30 || sx > VIEW_W + 30 || sy > VIEW_H + 30) return;
  const sway = Math.sin(state.animTime * 1.4 + tuft.sway) * 3;
  ctx.strokeStyle = tuft.hp <= 0 ? '#8a8a6a' : '#d9b64a';
  ctx.lineWidth = 2.5;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(sx + i * 5, sy + 6);
    ctx.quadraticCurveTo(sx + i * 6 + sway, sy - 12, sx + i * 7 + sway * 1.6, sy - 22);
    ctx.stroke();
  }
}

function drawCampfire(ctx, cam, fire, state) {
  const sx = fire.x - cam.x;
  const sy = fire.y - cam.y;
  if (sx < -90 || sy < -90 || sx > VIEW_W + 90 || sy > VIEW_H + 90) return;
  const flick = 1 + Math.sin(state.animTime * 9 + fire.x) * 0.12 + Math.sin(state.animTime * 23) * 0.06;
  // Warm glow on the ground.
  const glow = ctx.createRadialGradient(sx, sy, 8, sx, sy, 130 * flick);
  glow.addColorStop(0, 'rgba(255,170,60,0.5)');
  glow.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sx, sy, 130 * flick, 0, Math.PI * 2);
  ctx.fill();
  // Stone ring and crossed logs.
  ctx.fillStyle = '#8d8d8d';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(sx + Math.cos(a) * 20, sy + Math.sin(a) * 14, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#5d3d22';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(sx - 13, sy - 6);
  ctx.lineTo(sx + 13, sy + 6);
  ctx.moveTo(sx + 13, sy - 6);
  ctx.lineTo(sx - 13, sy + 6);
  ctx.stroke();
  // Flame, two tongues.
  ctx.fillStyle = '#ff7a1a';
  ctx.beginPath();
  ctx.moveTo(sx - 12 * flick, sy + 4);
  ctx.quadraticCurveTo(sx - 8, sy - 26 * flick, sx, sy - 34 * flick);
  ctx.quadraticCurveTo(sx + 8, sy - 26 * flick, sx + 12 * flick, sy + 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.moveTo(sx - 6 * flick, sy + 4);
  ctx.quadraticCurveTo(sx - 4, sy - 14 * flick, sx, sy - 20 * flick);
  ctx.quadraticCurveTo(sx + 4, sy - 14 * flick, sx + 6 * flick, sy + 4);
  ctx.closePath();
  ctx.fill();
}

function drawSpikes(ctx, cam, s) {
  const sx = s.x - cam.x;
  const sy = s.y - cam.y;
  ctx.fillStyle = '#7a5a34';
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(sx + i * 12 - 5, sy + 12);
    ctx.lineTo(sx + i * 12, sy - 16);
    ctx.lineTo(sx + i * 12 + 5, sy + 12);
    ctx.closePath();
    ctx.fill();
  }
}

function drawShelter(ctx, cam, s) {
  const sx = s.x - cam.x;
  const sy = s.y - cam.y;
  ctx.fillStyle = '#8a6a42';
  ctx.fillRect(sx - 34, sy - 6, 5, 26);
  ctx.fillRect(sx + 29, sy - 6, 5, 26);
  ctx.fillStyle = '#a8845a';
  ctx.beginPath();
  ctx.moveTo(sx - 40, sy - 4);
  ctx.lineTo(sx, sy - 44);
  ctx.lineTo(sx + 40, sy - 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#6da34a';
  ctx.beginPath();
  ctx.moveTo(sx - 34, sy - 10);
  ctx.lineTo(sx, sy - 40);
  ctx.lineTo(sx + 34, sy - 10);
  ctx.closePath();
  ctx.fill();
}

function drawPlayer(ctx, cam, player, state) {
  const sx = player.x - cam.x;
  const sy = player.y - cam.y;
  const bob = player.moving ? Math.sin(player.walkPhase) * 2 : 0;
  const flash = player.hurtFlash > 0;
  // Soft shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 20, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  ctx.fillStyle = flash ? '#e8e8e8' : '#3d6b8e';
  ctx.beginPath();
  ctx.moveTo(sx, sy - 34 + bob);
  ctx.quadraticCurveTo(sx - 15, sy - 6 + bob, sx - 12, sy + 18);
  ctx.lineTo(sx + 12, sy + 18);
  ctx.quadraticCurveTo(sx + 15, sy - 6 + bob, sx, sy - 34 + bob);
  ctx.closePath();
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = flash ? '#e8e8e8' : '#2f5670';
  ctx.beginPath();
  ctx.arc(sx, sy - 30 + bob, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(sx + player.facing * 3, sy - 29 + bob, 6.5, 0, Math.PI * 2);
  ctx.fill();
  // Axe, mid-swing when swinging.
  const swingAngle = player.swing > 0 ? -0.9 + (0.38 - player.swing) / 0.38 * 2.4 : 0.5;
  ctx.save();
  ctx.translate(sx + player.facing * 10, sy - 8 + bob);
  ctx.rotate(player.facing * swingAngle);
  ctx.strokeStyle = '#7a5a34';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(player.facing * 16, -8);
  ctx.stroke();
  ctx.fillStyle = '#c8ccd2';
  ctx.beginPath();
  ctx.moveTo(player.facing * 14, -16);
  ctx.lineTo(player.facing * 26, -10);
  ctx.lineTo(player.facing * 14, -4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Name tag.
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = 'bold 12px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText('Wren', sx, sy - 48 + bob);
  ctx.textAlign = 'left';
}

function drawWolf(ctx, cam, wolf, state) {
  const sx = wolf.x - cam.x;
  const sy = wolf.y - cam.y;
  if (sx < -70 || sy < -70 || sx > VIEW_W + 70 || sy > VIEW_H + 70) return;
  const bob = Math.sin(wolf.phase) * 2;
  const dir = state.player.x >= wolf.x ? 1 : -1;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 14, 22, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body, head, ears, tail.
  ctx.fillStyle = '#2b2b38';
  ctx.beginPath();
  ctx.ellipse(sx, sy + bob, 24, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(sx + dir * 22, sy - 6 + bob, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(sx + dir * 16, sy - 14 + bob);
  ctx.lineTo(sx + dir * 20, sy - 24 + bob);
  ctx.lineTo(sx + dir * 24, sy - 13 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#2b2b38';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(sx - dir * 22, sy - 2 + bob);
  ctx.quadraticCurveTo(sx - dir * 34, sy - 12 + bob, sx - dir * 30, sy - 20 + bob);
  ctx.stroke();
  // Legs, mid-stride.
  ctx.lineWidth = 4;
  for (const [ox, ph] of [[-14, 0], [-4, Math.PI], [8, 0], [16, Math.PI]]) {
    const lift = Math.sin(wolf.phase + ph) * 4;
    ctx.beginPath();
    ctx.moveTo(sx + ox, sy + 6 + bob);
    ctx.lineTo(sx + ox + Math.sin(wolf.phase + ph) * 5, sy + 16 + lift * 0.4);
    ctx.stroke();
  }
  // Glowing eyes — the thing you see first in the dark.
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.arc(sx + dir * 25, sy - 8 + bob, 2.2, 0, Math.PI * 2);
  ctx.arc(sx + dir * 20, sy - 8 + bob, 2.2, 0, Math.PI * 2);
  ctx.fill();
  // Health pips when hurt.
  if (wolf.hp < 2) {
    ctx.fillStyle = '#ff5a4e';
    ctx.fillRect(sx - 14, sy - 32 + bob, 28 * (wolf.hp / 2), 4);
  }
}

function drawBlueprintGhost(ctx, cam, state) {
  const recipe = state.selectedRecipe;
  if (!recipe || !state.mouse.inWorld) return;
  const wx = state.mouse.worldX;
  const wy = state.mouse.worldY;
  const ok = state.structures.every((s) => (s.x - wx) ** 2 + (s.y - wy) ** 2 >= 70 * 70);
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = ok ? '#7dff8a' : '#ff6a5e';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.arc(wx - cam.x, wy - cam.y, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = ok ? '#7dff8a' : '#ff6a5e';
  ctx.font = 'bold 13px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText(recipe.name, wx - cam.x, wy - cam.y - 42);
  ctx.restore();
  ctx.textAlign = 'left';
}

function drawNight(ctx, cam, state) {
  const dark = darknessAt(state);
  if (dark <= 0.01) return;
  const light = getLightCanvas();
  const lctx = light.getContext('2d');
  lctx.clearRect(0, 0, VIEW_W, VIEW_H);
  lctx.fillStyle = `rgba(7,11,32,${dark.toFixed(3)})`;
  lctx.fillRect(0, 0, VIEW_W, VIEW_H);
  lctx.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r, a) => {
    const g = lctx.createRadialGradient(x, y, 4, x, y, r);
    g.addColorStop(0, `rgba(0,0,0,${a})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.arc(x, y, r, 0, Math.PI * 2);
    lctx.fill();
  };
  const p = state.player;
  hole(p.x - cam.x, p.y - cam.y, 150, 0.85);
  for (const s of state.structures) {
    if (s.kind === 'campfire' && s.lit) hole(s.x - cam.x, s.y - cam.y, 230, 0.95);
  }
  // The moon lends a little light of its own.
  hole(VIEW_W - 150, 90, 260, 0.25);
  lctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(light, 0, 0);
  // Dusk amber wash.
  if (state.cycle >= 0.5 && state.cycle < 0.62) {
    ctx.fillStyle = `rgba(255,120,50,${(0.12 * (1 - Math.abs(state.cycle - 0.56) / 0.06)).toFixed(3)})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

function drawWeather(ctx, state) {
  if (state.rain > 0) {
    ctx.strokeStyle = 'rgba(180,200,230,0.45)';
    ctx.lineWidth = 1.5;
    for (const drop of state.rainDrops) {
      ctx.beginPath();
      ctx.moveTo(drop.x, drop.y);
      ctx.lineTo(drop.x - 4, drop.y + 16);
      ctx.stroke();
    }
  }
  if (isNight(state)) {
    ctx.fillStyle = '#ffe98a';
    for (const f of state.fireflies) {
      const a = 0.4 + 0.6 * Math.abs(Math.sin(state.animTime * 1.3 + f.phase));
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(f.x, f.y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

function bar(ctx, x, y, w, h, frac, fill, label, icon) {
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x + 2, y + 2, Math.max(0, (w - 4) * Math.max(0, Math.min(1, frac))), h - 4, 4);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px system-ui';
  ctx.textAlign = 'left';
  ctx.fillText(`${icon} ${label}`, x + 8, y + h - 6);
}

function drawHud(ctx, state) {
  const p = state.player;
  ctx.fillStyle = 'rgba(10,16,10,0.55)';
  ctx.beginPath();
  ctx.roundRect(14, 12, 330, 92, 10);
  ctx.fill();
  bar(ctx, 26, 22, 210, 20, p.health / p.maxHealth, p.health > 30 ? '#e84c3d' : '#ff7a1a', `${Math.ceil(p.health)}`, '♥');
  bar(ctx, 26, 48, 210, 20, p.hunger / p.maxHunger, '#e8a13c', `${Math.ceil(p.hunger)}`, '🍖');
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px system-ui';
  const clock = state.cycle < 0.58 ? '☀ Day' : '☾ Night';
  ctx.fillText(`Day ${state.day} · ${clock}`, 26, 92);
  // Clock dial.
  const cx = 312;
  const cy = 58;
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.beginPath();
  ctx.arc(cx, cy, 24, 0, Math.PI * 2);
  ctx.fill();
  const ang = state.cycle * Math.PI * 2 - Math.PI / 2;
  ctx.fillStyle = isNight(state) ? '#cfd8ff' : '#ffd23e';
  ctx.beginPath();
  ctx.arc(cx + Math.cos(ang) * 16, cy + Math.sin(ang) * 16, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.beginPath();
  ctx.arc(cx, cy, 24, 0, Math.PI * 2);
  ctx.stroke();

  // Inventory: four pouches, bottom left.
  ctx.fillStyle = 'rgba(10,16,10,0.55)';
  ctx.beginPath();
  ctx.roundRect(14, VIEW_H - 66, 300, 52, 10);
  ctx.fill();
  const inv = state.inventory;
  const items = [
    ['🪵', 'Wood', inv.wood],
    ['🪨', 'Stone', inv.stone],
    ['🫐', 'Berry', inv.berry],
    ['🌾', 'Fibre', inv.fiber],
  ];
  ctx.font = 'bold 15px system-ui';
  items.forEach(([icon, name, count], i) => {
    const x = 28 + i * 72;
    ctx.fillStyle = '#fff';
    ctx.fillText(`${icon} ${count}`, x, VIEW_H - 30);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = '11px system-ui';
    ctx.fillText(name, x, VIEW_H - 16);
    ctx.font = 'bold 15px system-ui';
  });

  // Build blueprints, bottom right.
  ctx.fillStyle = 'rgba(10,16,10,0.55)';
  ctx.beginPath();
  ctx.roundRect(VIEW_W - 344, VIEW_H - 66, 330, 52, 10);
  ctx.fill();
  ctx.font = 'bold 13px system-ui';
  state.recipes.forEach((r, i) => {
    const x = VIEW_W - 330 + i * 108;
    const affordable = Object.entries(r.cost).every(([k, v]) => (inv[k] || 0) >= v);
    const selected = state.selectedRecipe && state.selectedRecipe.id === r.id;
    ctx.fillStyle = selected ? '#ffd23e' : affordable ? '#fff' : 'rgba(255,255,255,0.45)';
    ctx.fillText(`[${r.key}] ${r.name}`, x, VIEW_H - 44);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = '11px system-ui';
    ctx.fillText(Object.entries(r.cost).map(([k, v]) => `${v} ${k}`).join(' + '), x, VIEW_H - 28);
    ctx.font = 'bold 13px system-ui';
  });
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = '12px system-ui';
  ctx.fillText('F: eat berry · R: restart · Click: chop / place', 330, VIEW_H - 30);

  // Toasts.
  ctx.textAlign = 'center';
  state.messages.forEach((m, i) => {
    ctx.globalAlpha = Math.max(0, Math.min(1, m.life));
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 16px system-ui';
    ctx.fillText(m.text, VIEW_W / 2, 130 + i * 24);
  });
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(8,14,8,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 84px Georgia, serif';
  ctx.fillText('EMBERWILD', VIEW_W / 2, 250);
  ctx.fillStyle = '#fff';
  ctx.font = '28px Georgia, serif';
  ctx.fillText('Survive the Hollow Night', VIEW_W / 2, 300);
  ctx.font = '17px system-ui';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('Gather by day. Build a fire before dark. The shade-wolves hunt at night.', VIEW_W / 2, 350);
  ctx.fillText('WASD / arrows to walk · Click to chop, gather and place · 1-3 build · F eat a berry', VIEW_W / 2, 386);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 22px system-ui';
  ctx.fillText(state.blinkOn ? '— Click anywhere to begin —' : '', VIEW_W / 2, 450);
  ctx.textAlign = 'left';
}

function drawGameOver(ctx, state) {
  ctx.fillStyle = 'rgba(10,4,4,0.7)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff6a5e';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('The night takes Wren', VIEW_W / 2, 280);
  ctx.fillStyle = '#fff';
  ctx.font = '20px system-ui';
  const p = state.player;
  ctx.fillText(`Survived ${p.daysLived} day${p.daysLived === 1 ? '' : 's'} · gathered ${p.gathered} · built ${p.built} · wolves driven off ${p.wolvesDrivenOff}`, VIEW_W / 2, 340);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 22px system-ui';
  ctx.fillText('Press R to try again', VIEW_W / 2, 400);
  ctx.textAlign = 'left';
}

export function render(ctx, state) {
  const cam = state.camera;
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  drawGrass(ctx, cam, state);
  const drawables = [];
  for (const t of state.world.trees) drawables.push({ y: t.y, draw: () => drawTree(ctx, cam, t, state) });
  for (const b of state.world.bushes) drawables.push({ y: b.y, draw: () => drawBush(ctx, cam, b) });
  for (const s of state.world.stones) drawables.push({ y: s.y, draw: () => drawStone(ctx, cam, s) });
  for (const f of state.world.flax) drawables.push({ y: f.y, draw: () => drawFlax(ctx, cam, f, state) });
  for (const s of state.structures) {
    drawables.push({
      y: s.y,
      draw: () => {
        if (s.kind === 'campfire') drawCampfire(ctx, cam, s, state);
        if (s.kind === 'spikes') drawSpikes(ctx, cam, s);
        if (s.kind === 'shelter') drawShelter(ctx, cam, s);
      },
    });
  }
  for (const w of state.wolves) drawables.push({ y: w.y, draw: () => drawWolf(ctx, cam, w, state) });
  drawables.push({ y: state.player.y, draw: () => drawPlayer(ctx, cam, state.player, state) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();
  drawBlueprintGhost(ctx, cam, state);
  drawNight(ctx, cam, state);
  drawWeather(ctx, state);
  // Vignette.
  const vg = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.45, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  if (state.phase === 'playing' || state.phase === 'over') drawHud(ctx, state);
  if (state.phase === 'title') drawTitle(ctx, state);
  if (state.phase === 'over') drawGameOver(ctx, state);
}
