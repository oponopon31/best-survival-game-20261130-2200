// Emberfall Isle — the painter. One canvas, drawn in layers: the island
// tiles and everything standing on them, the survivor and the wolves, then a
// night darkness with holes cut for firelight, then the HUD, the craft menu
// and the title / pause / game-over screens. The HUD is drawn in the same
// flat, warm art as the world, so a still frame reads as one game.
import { FIRE_LIGHT_RADIUS, HOTBAR, RECIPES, RECIPE_ORDER, TILE, WORLD_SIZE, WORLD_TILES } from './config.js';
import { TILE_FOREST, TILE_GRASS, TILE_SAND, TILE_WATER } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const GRASS_SHADES = ['#6fae4e', '#67a348', '#74b453', '#5f9c44'];
const FOREST_SHADES = ['#4d8a3a', '#478234', '#548f3e'];
const SAND_SHADES = ['#e3cd8f', '#ddc683', '#e8d39a'];

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const light = document.createElement('canvas');
  const lightCtx = light.getContext('2d');

  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      light.width = w;
      light.height = h;
    }
  }

  function camera(state) {
    const w = canvas.width;
    const h = canvas.height;
    const x = clamp(state.player.x - w / 2, 0, Math.max(0, WORLD_SIZE - w));
    const y = clamp(state.player.y - h / 2, 0, Math.max(0, WORLD_SIZE - h));
    return { x, y, w, h };
  }

  function drawTiles(state, cam, elapsed) {
    const x0 = Math.max(0, Math.floor(cam.x / TILE));
    const y0 = Math.max(0, Math.floor(cam.y / TILE));
    const x1 = Math.min(WORLD_TILES - 1, Math.ceil((cam.x + cam.w) / TILE));
    const y1 = Math.min(WORLD_TILES - 1, Math.ceil((cam.y + cam.h) / TILE));
    for (let ty = y0; ty <= y1; ty += 1) {
      for (let tx = x0; tx <= x1; tx += 1) {
        const tile = state.tiles[ty * WORLD_TILES + tx];
        const px = tx * TILE - cam.x;
        const py = ty * TILE - cam.y;
        const shade = (tx * 7 + ty * 13) % 4;
        if (tile === TILE_WATER) {
          const wave = Math.sin(elapsed * 1.4 + tx * 0.7 + ty * 0.9) * 3;
          ctx.fillStyle = '#2f6f9e';
          ctx.fillRect(px, py, TILE, TILE);
          ctx.fillStyle = '#3a80b5';
          ctx.fillRect(px + 4, py + 8 + wave, 12, 2);
          ctx.fillRect(px + 16, py + 20 - wave, 10, 2);
        } else if (tile === TILE_SAND) {
          ctx.fillStyle = SAND_SHADES[shade];
          ctx.fillRect(px, py, TILE, TILE);
          ctx.fillStyle = 'rgba(120, 90, 40, 0.25)';
          ctx.fillRect(px + ((tx * 5 + ty * 3) % 24), py + ((tx * 3 + ty * 7) % 24), 3, 2);
        } else if (tile === TILE_FOREST) {
          ctx.fillStyle = FOREST_SHADES[shade % 3];
          ctx.fillRect(px, py, TILE, TILE);
        } else {
          ctx.fillStyle = GRASS_SHADES[shade];
          ctx.fillRect(px, py, TILE, TILE);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
          ctx.fillRect(px + ((tx * 11 + ty * 5) % 26), py + ((tx * 7 + ty * 11) % 26), 2, 5);
        }
      }
    }
  }

  function drawTree(state, cam, tree) {
    const px = tree.x - cam.x;
    const py = tree.y - cam.y;
    const sway = Math.sin(state.elapsed * 0.9 + tree.sway) * 2;
    ctx.fillStyle = '#6b4a2b';
    ctx.fillRect(px - 4, py - 2, 8, 18);
    ctx.fillStyle = '#2f6b2a';
    ctx.beginPath();
    ctx.moveTo(px + sway, py - 44);
    ctx.lineTo(px - 20 + sway, py - 6);
    ctx.lineTo(px + 20 + sway, py - 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3a7d33';
    ctx.beginPath();
    ctx.moveTo(px + sway, py - 56);
    ctx.lineTo(px - 14 + sway, py - 26);
    ctx.lineTo(px + 14 + sway, py - 26);
    ctx.closePath();
    ctx.fill();
  }

  function drawRock(state, cam, rock) {
    const px = rock.x - cam.x;
    const py = rock.y - cam.y;
    const s = rock.size;
    ctx.fillStyle = '#8b939e';
    ctx.beginPath();
    ctx.moveTo(px - 16 * s, py + 8);
    ctx.lineTo(px - 10 * s, py - 12 * s);
    ctx.lineTo(px + 6 * s, py - 15 * s);
    ctx.lineTo(px + 16 * s, py + 2);
    ctx.lineTo(px + 10 * s, py + 10);
    ctx.lineTo(px - 8 * s, py + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#aab2bd';
    ctx.beginPath();
    ctx.moveTo(px - 10 * s, py - 12 * s);
    ctx.lineTo(px + 6 * s, py - 15 * s);
    ctx.lineTo(px + 2 * s, py - 4 * s);
    ctx.lineTo(px - 8 * s, py - 2);
    ctx.closePath();
    ctx.fill();
  }

  function drawBush(state, cam, bush) {
    const px = bush.x - cam.x;
    const py = bush.y - cam.y;
    ctx.fillStyle = '#3c7a35';
    ctx.beginPath();
    ctx.arc(px - 8, py, 11, 0, Math.PI * 2);
    ctx.arc(px + 8, py - 2, 11, 0, Math.PI * 2);
    ctx.arc(px, py - 9, 11, 0, Math.PI * 2);
    ctx.fill();
    if (bush.berries > 0) {
      ctx.fillStyle = '#e14b6a';
      for (let i = 0; i < bush.berries; i += 1) {
        const bx = px - 10 + i * 10;
        const by = py - 6 + (i % 2) * 6;
        ctx.beginPath();
        ctx.arc(bx, by, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawStructure(state, cam, s) {
    const px = s.x - cam.x;
    const py = s.y - cam.y;
    if (s.type === 'campfire') {
      ctx.fillStyle = '#7a7d84';
      ctx.beginPath();
      ctx.arc(px - 9, py + 6, 7, 0, Math.PI * 2);
      ctx.arc(px + 9, py + 6, 7, 0, Math.PI * 2);
      ctx.arc(px, py + 9, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5d4a33';
      ctx.fillRect(px - 14, py + 2, 28, 4);
      ctx.fillRect(px - 14, py + 6, 28, 4);
      if (s.lit) {
        const flick = Math.sin(state.elapsed * 9 + s.x) * 3;
        ctx.fillStyle = '#ff8c2e';
        ctx.beginPath();
        ctx.moveTo(px, py - 26 + flick * 0.4);
        ctx.quadraticCurveTo(px + 11, py - 6, px, py + 4);
        ctx.quadraticCurveTo(px - 11, py - 6, px, py - 26 + flick * 0.4);
        ctx.fill();
        ctx.fillStyle = '#ffd76a';
        ctx.beginPath();
        ctx.moveTo(px, py - 16 + flick * 0.3);
        ctx.quadraticCurveTo(px + 6, py - 2, px, py + 4);
        ctx.quadraticCurveTo(px - 6, py - 2, px, py - 16 + flick * 0.3);
        ctx.fill();
      }
    } else if (s.type === 'shelter') {
      ctx.fillStyle = '#8a5f36';
      ctx.beginPath();
      ctx.moveTo(px - 34, py + 14);
      ctx.lineTo(px - 34, py - 10);
      ctx.lineTo(px, py - 30);
      ctx.lineTo(px + 34, py - 10);
      ctx.lineTo(px + 34, py + 14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#6e4a28';
      ctx.fillRect(px - 34, py - 10, 68, 5);
      ctx.fillStyle = '#3d2c17';
      ctx.fillRect(px - 8, py - 2, 16, 16);
      ctx.fillStyle = '#a97a45';
      ctx.fillRect(px - 34, py + 10, 68, 4);
    } else if (s.type === 'wall') {
      ctx.fillStyle = '#7c5230';
      for (let i = -2; i <= 2; i += 1) {
        const sx = px + i * 11;
        ctx.beginPath();
        ctx.moveTo(sx - 5, py + 12);
        ctx.lineTo(sx - 5, py - 8);
        ctx.lineTo(sx, py - 20);
        ctx.lineTo(sx + 5, py - 8);
        ctx.lineTo(sx + 5, py + 12);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#5f3d22';
      ctx.fillRect(px - 28, py + 2, 56, 4);
    } else if (s.type === 'workbench') {
      ctx.fillStyle = '#8a5f36';
      ctx.fillRect(px - 22, py - 4, 44, 8);
      ctx.fillRect(px - 18, py + 4, 5, 12);
      ctx.fillRect(px + 13, py + 4, 5, 12);
      ctx.fillStyle = '#c9a35f';
      ctx.fillRect(px - 12, py - 12, 24, 8);
      ctx.fillStyle = '#6b6f76';
      ctx.fillRect(px + 2, py - 10, 10, 4);
    }
  }

  function drawWolf(state, cam, w) {
    const px = w.x - cam.x;
    const py = w.y - cam.y;
    const bob = Math.sin(state.elapsed * 8 + w.phase) * 2;
    const dir = state.player.x >= w.x ? 1 : -1;
    ctx.fillStyle = w.flash > 0 ? '#ffffff' : '#767b8c';
    ctx.beginPath();
    ctx.ellipse(px, py + bob, 20, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px + 18 * dir, py - 6 + bob, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(px + 12 * dir, py - 14 + bob);
    ctx.lineTo(px + 16 * dir, py - 24 + bob);
    ctx.lineTo(px + 20 * dir, py - 14 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3a3e48';
    ctx.beginPath();
    ctx.moveTo(px - 18, py + 2 + bob);
    ctx.lineTo(px - 28, py - 8 + bob);
    ctx.lineTo(px - 26, py + 6 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ff3b30';
    ctx.beginPath();
    ctx.arc(px + 21 * dir, py - 8 + bob, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd7d2';
    ctx.beginPath();
    ctx.arc(px + 21 * dir, py - 8 + bob, 1.2, 0, Math.PI * 2);
    ctx.fill();
    // Health pips above a hurt wolf.
    if (w.hp < 3) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(px - 14, py - 34, 28, 5);
      ctx.fillStyle = '#ff5a4e';
      ctx.fillRect(px - 13, py - 33, 26 * (w.hp / 3), 3);
    }
  }

  function drawPlayer(state, cam) {
    const p = state.player;
    const px = p.x - cam.x;
    const py = p.y - cam.y;
    const bob = Math.abs(Math.sin(state.elapsed * 6)) * 2;
    const swinging = p.swing > 0;
    ctx.save();
    if (p.hurtFlash > 0) ctx.globalAlpha = 0.6 + 0.4 * Math.sin(p.hurtFlash * 40);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(px, py + 14, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body: tunic, head, hair, boots.
    ctx.fillStyle = '#c96f3b';
    ctx.fillRect(px - 9, py - 8 - bob, 18, 18);
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath();
    ctx.arc(px, py - 16 - bob, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4a2f1d';
    ctx.beginPath();
    ctx.arc(px, py - 19 - bob, 9, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5d3a1e';
    ctx.fillRect(px - 8, py + 8, 6, 7);
    ctx.fillRect(px + 2, py + 8, 6, 7);
    // Axe in hand, raised while swinging.
    const armAngle = swinging ? -1.2 : 0.5;
    const ax = px + p.facing * 12;
    const ay = py - 2 - bob;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(p.facing * armAngle);
    ctx.fillStyle = '#8a5f36';
    ctx.fillRect(-2, -14, 4, 20);
    ctx.fillStyle = '#b9c0c9';
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(12, -10);
    ctx.lineTo(12, -2);
    ctx.lineTo(0, -6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.restore();
  }

  function drawNight(state, cam) {
    const lightLevel = state.daylight;
    if (lightLevel > 0.92) return;
    const darkness = 1 - lightLevel;
    lightCtx.clearRect(0, 0, light.width, light.height);
    lightCtx.fillStyle = `rgba(8, 12, 34, ${0.78 * darkness})`;
    lightCtx.fillRect(0, 0, light.width, light.height);
    lightCtx.globalCompositeOperation = 'destination-out';
    function hole(x, y, radius, strength) {
      const g = lightCtx.createRadialGradient(x, y, 0, x, y, radius);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lightCtx.fillStyle = g;
      lightCtx.beginPath();
      lightCtx.arc(x, y, radius, 0, Math.PI * 2);
      lightCtx.fill();
    }
    hole(state.player.x - cam.x, state.player.y - cam.y, 130, 0.55);
    for (const s of state.structures) {
      if (s.type === 'campfire' && s.lit) {
        const flick = FIRE_LIGHT_RADIUS + Math.sin(state.elapsed * 7 + s.x) * 12;
        hole(s.x - cam.x, s.y - cam.y, flick, 0.95);
      }
    }
    lightCtx.globalCompositeOperation = 'source-over';
    ctx.drawImage(light, 0, 0);
    // Stars, only when it is properly dark.
    if (darkness > 0.5) {
      ctx.fillStyle = `rgba(255,255,255,${(darkness - 0.5) * 1.2})`;
      for (let i = 0; i < 40; i += 1) {
        const sx = ((i * 173 + 41) % 1280) / 1280 * canvas.width;
        const sy = ((i * 97 + 13) % 300) / 300 * canvas.height * 0.55;
        ctx.fillRect(sx, sy, 2, 2);
      }
    }
  }

  function bar(x, y, w, h, frac, fill, label, value) {
    ctx.fillStyle = 'rgba(10, 14, 10, 0.55)';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 6, y + h / 2 + 0.5);
    ctx.textAlign = 'right';
    ctx.fillText(String(value), x + w - 6, y + h / 2 + 0.5);
  }

  function drawHotbarIcon(key, cx, cy) {
    // Small vector icons: headless Chrome has no colour emoji font, so the
    // hotbar draws its own pictograms instead of relying on emoji glyphs.
    if (key === 'axe') {
      ctx.fillStyle = '#8a5f36';
      ctx.fillRect(cx - 2, cy - 8, 4, 16);
      ctx.fillStyle = '#b9c0c9';
      ctx.beginPath();
      ctx.moveTo(cx - 1, cy - 9);
      ctx.lineTo(cx + 9, cy - 5);
      ctx.lineTo(cx + 9, cy + 1);
      ctx.lineTo(cx - 1, cy - 3);
      ctx.closePath();
      ctx.fill();
    } else if (key === 'wood') {
      ctx.fillStyle = '#a97a45';
      ctx.fillRect(cx - 9, cy - 5, 18, 10);
      ctx.fillStyle = '#d9b380';
      ctx.beginPath();
      ctx.arc(cx + 9, cy, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8a5f36';
      ctx.beginPath();
      ctx.arc(cx + 9, cy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (key === 'stone') {
      ctx.fillStyle = '#9aa3ad';
      ctx.beginPath();
      ctx.moveTo(cx - 8, cy + 6);
      ctx.lineTo(cx - 4, cy - 7);
      ctx.lineTo(cx + 5, cy - 8);
      ctx.lineTo(cx + 9, cy + 3);
      ctx.lineTo(cx + 3, cy + 7);
      ctx.lineTo(cx - 5, cy + 7);
      ctx.closePath();
      ctx.fill();
    } else if (key === 'berry') {
      ctx.fillStyle = '#e14b6a';
      ctx.beginPath();
      ctx.arc(cx - 5, cy + 2, 4.5, 0, Math.PI * 2);
      ctx.arc(cx + 5, cy + 2, 4.5, 0, Math.PI * 2);
      ctx.arc(cx, cy - 4, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3c7a35';
      ctx.fillRect(cx - 1, cy - 10, 2, 4);
    } else {
      ctx.fillStyle = '#c96f3b';
      ctx.beginPath();
      ctx.arc(cx, cy + 2, 8, 0, Math.PI);
      ctx.fill();
      ctx.fillRect(cx - 8, cy - 6, 16, 4);
      ctx.fillStyle = '#ffd76a';
      ctx.beginPath();
      ctx.arc(cx, cy - 2, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawHud(state, craftOpen) {
    const p = state.player;
    const w = canvas.width;
    const h = canvas.height;
    // Top-left: vitals.
    bar(16, 16, 210, 18, p.hp / 100, '#d64541', 'HEALTH', Math.ceil(p.hp));
    bar(16, 40, 210, 18, p.hunger / 100, '#e8912d', 'HUNGER', Math.ceil(p.hunger));
    bar(16, 64, 210, 18, p.stamina / 100, '#58a34a', 'STAMINA', Math.ceil(p.stamina));
    if (state.isNight) bar(16, 88, 210, 18, p.warmth / 100, '#4f9fd8', 'WARMTH', Math.ceil(p.warmth));

    // Top-centre: day and clock.
    const dayLabel = `DAY ${state.day}`;
    const clock = state.isNight ? '☾ NIGHT' : '☀ DAY';
    ctx.fillStyle = 'rgba(10, 14, 10, 0.55)';
    const pillW = 190;
    ctx.fillRect(w / 2 - pillW / 2, 12, pillW, 30);
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${dayLabel}  ·  ${clock}`, w / 2, 27);
    // Clock arc under the pill.
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(w / 2, 62, 14, Math.PI, 0);
    ctx.stroke();
    const angle = Math.PI + state.time * Math.PI;
    ctx.fillStyle = state.isNight ? '#e8ecff' : '#ffd76a';
    ctx.beginPath();
    ctx.arc(w / 2 + Math.cos(angle) * 14, 62 - Math.sin(angle) * 14, 5, 0, Math.PI * 2);
    ctx.fill();

    // Top-right: score.
    ctx.fillStyle = 'rgba(10, 14, 10, 0.55)';
    ctx.fillRect(w - 176, 12, 160, 30);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`SCORE ${state.score}`, w - 28, 27);

    // Bottom: hotbar.
    const slot = 52;
    const gap = 8;
    const total = HOTBAR.length * slot + (HOTBAR.length - 1) * gap;
    const startX = (w - total) / 2;
    const y = h - slot - 16;
    const counts = { wood: state.inv.wood, stone: state.inv.stone, berry: state.inv.berry, cooked: state.inv.cooked };
    HOTBAR.forEach((item, i) => {
      const x = startX + i * (slot + gap);
      const selected = p.selected === i;
      ctx.fillStyle = selected ? 'rgba(255, 215, 106, 0.9)' : 'rgba(10, 14, 10, 0.6)';
      ctx.fillRect(x, y, slot, slot);
      ctx.fillStyle = selected ? '#2b1d05' : 'rgba(255,255,255,0.9)';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      drawHotbarIcon(item.key, x + slot / 2, y + 17);
      ctx.font = '10px sans-serif';
      ctx.fillText(item.label, x + slot / 2, y + 34);
      if (item.key !== 'axe') {
        ctx.font = 'bold 12px sans-serif';
        ctx.fillText(String(counts[item.key]), x + slot / 2, y + 47);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(String(i + 1), x + 5, y + 11);
    });
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('1-5 select · E gather · C craft · F eat', w / 2, y - 12);

    // Messages above the hotbar.
    ctx.font = 'bold 14px sans-serif';
    state.messages.forEach((m, i) => {
      ctx.globalAlpha = clamp(m.life, 0, 1);
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.fillText(m.text, w / 2, y - 18 - i * 22);
    });
    ctx.globalAlpha = 1;

    if (craftOpen) drawCraftMenu(state);
  }

  function drawCraftMenu(state) {
    const w = canvas.width;
    const h = canvas.height;
    const pw = 460;
    const ph = 300;
    const x = (w - pw) / 2;
    const y = (h - ph) / 2;
    ctx.fillStyle = 'rgba(8, 10, 8, 0.82)';
    ctx.fillRect(x, y, pw, ph);
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, pw, ph);
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CRAFTING', w / 2, y + 32);
    ctx.fillStyle = '#fff';
    ctx.font = '13px sans-serif';
    ctx.fillText(`Wood ${state.inv.wood}   ·   Stone ${state.inv.stone}   ·   Berries ${state.inv.berry}`, w / 2, y + 56);
    RECIPE_ORDER.forEach((key, i) => {
      const r = RECIPES[key];
      const ry = y + 78 + i * 46;
      const afford = state.inv.wood >= r.wood && state.inv.stone >= r.stone;
      ctx.fillStyle = afford ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.03)';
      ctx.fillRect(x + 16, ry, pw - 32, 38);
      ctx.fillStyle = afford ? '#fff' : '#9aa39a';
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${i + 1}. ${r.name}`, x + 28, ry + 15);
      ctx.font = '12px sans-serif';
      ctx.fillText(r.blurb, x + 28, ry + 31);
      ctx.textAlign = 'right';
      ctx.fillStyle = afford ? '#ffd76a' : '#c96a5a';
      ctx.fillText(`${r.wood} wood  ${r.stone} stone`, x + pw - 28, ry + 22);
    });
    ctx.fillStyle = '#fff';
    ctx.font = '13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Press 1-4 to build · 5 cooks a berry at a campfire · C to close', w / 2, y + ph - 14);
  }

  function drawTitle(state, best) {
    const w = canvas.width;
    const h = canvas.height;
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, 'rgba(10, 20, 14, 0.45)');
    grad.addColorStop(1, 'rgba(10, 20, 14, 0.78)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 64px Georgia, serif';
    ctx.fillText('EMBERFALL ISLE', w / 2, h / 2 - 130);
    ctx.fillStyle = '#ff9d5c';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('🔥  Survive the island. Gather by day. Endure the night.  🔥', w / 2, h / 2 - 96);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('HOW TO PLAY', w / 2, h / 2 - 56);
    const lines = [
      'WASD / Arrows — move      ·      Mouse click — chop, mine, attack',
      'E — gather what is near      ·      1-5 — choose hotbar slot      ·      F — eat',
      'C — crafting: campfire, shelter, spike wall, workbench',
      'Chop trees for wood, mine rocks for stone, pick berries to eat.',
      'Build a campfire before dark — wolves hunt at night, and the cold bites.',
      'Eat when hungry. Rest at a shelter to heal. Survive as many days as you can.',
    ];
    ctx.font = '15px sans-serif';
    lines.forEach((line, i) => ctx.fillText(line, w / 2, h / 2 - 26 + i * 26));
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 20px sans-serif';
    const blink = 0.65 + 0.35 * Math.sin(state.elapsed * 3);
    ctx.globalAlpha = blink;
    ctx.fillText('Click or press Enter to begin', w / 2, h / 2 + 150);
    ctx.globalAlpha = 1;
    if (best > 0) {
      ctx.fillStyle = '#fff';
      ctx.font = '14px sans-serif';
      ctx.fillText(`Best: ${best} days survived`, w / 2, h / 2 + 180);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '12px sans-serif';
    ctx.fillText('P pause · M mute · R restart', w / 2, h - 24);
  }

  function drawPaused(state) {
    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = 'rgba(8, 10, 14, 0.6)';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 44px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', w / 2, h / 2 - 10);
    ctx.font = '16px sans-serif';
    ctx.fillText('Press P or Esc to keep surviving', w / 2, h / 2 + 26);
  }

  function drawOver(state, best) {
    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = 'rgba(12, 6, 6, 0.72)';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ff6b5e';
    ctx.font = 'bold 52px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('THE ISLE CLAIMS YOU', w / 2, h / 2 - 70);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(`You survived ${state.day} ${state.day === 1 ? 'day' : 'days'}  ·  Score ${state.score}`, w / 2, h / 2 - 20);
    ctx.font = '16px sans-serif';
    ctx.fillText(`Wood ${state.inv.wood} · Stone ${state.inv.stone} · Berries ${state.inv.berry} · Wolves driven off: see your score`, w / 2, h / 2 + 14);
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 20px sans-serif';
    const blink = 0.65 + 0.35 * Math.sin(state.elapsed * 3);
    ctx.globalAlpha = blink;
    ctx.fillText('Press R to try again', w / 2, h / 2 + 60);
    ctx.globalAlpha = 1;
    if (best > 0) {
      ctx.fillStyle = '#fff';
      ctx.font = '14px sans-serif';
      ctx.fillText(`Best: ${best} days`, w / 2, h / 2 + 92);
    }
  }

  function draw(state, screen, best, craftOpen, daylightLevel, nightFlag) {
    resize();
    const cam = camera(state);
    state.daylight = daylightLevel;
    state.isNight = nightFlag;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawTiles(state, cam, state.elapsed);
    // Draw order: ground clutter, structures, player, wolves — y-sorted roughly by depth.
    const drawables = [];
    for (const t of state.trees) if (t.alive) drawables.push({ y: t.y, fn: () => drawTree(state, cam, t) });
    for (const r of state.rocks) if (r.alive) drawables.push({ y: r.y, fn: () => drawRock(state, cam, r) });
    for (const b of state.bushes) drawables.push({ y: b.y, fn: () => drawBush(state, cam, b) });
    for (const s of state.structures) drawables.push({ y: s.y, fn: () => drawStructure(state, cam, s) });
    drawables.push({ y: state.player.y, fn: () => drawPlayer(state, cam) });
    for (const w of state.wolves) drawables.push({ y: w.y, fn: () => drawWolf(state, cam, w) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.fn();

    // Particles.
    for (const pt of state.particles) {
      ctx.globalAlpha = clamp(pt.life * 2, 0, 1);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - cam.x - 2, pt.y - cam.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;
    // Floating pickups.
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    for (const f of state.floats) {
      ctx.globalAlpha = clamp(f.life, 0, 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x - cam.x, f.y - cam.y);
    }
    ctx.globalAlpha = 1;

    drawNight(state, cam);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state, craftOpen);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused(state);
    else if (screen === SCREEN_OVER) drawOver(state, best);
  }

  return { draw, resize };
}
