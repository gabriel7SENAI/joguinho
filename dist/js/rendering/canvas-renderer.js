import { CONFIG } from '../core/config.js';
import { randomBetween } from '../core/math.js';
import { ENEMIES } from '../content/enemies.js';

const WORLD = CONFIG.worldSize;
const random = (min, max) => randomBetween(Math.random, min, max);

export class CanvasRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    if (!this.ctx) throw new Error('Canvas 2D indisponível neste navegador.');
    this.viewport = { width: 1, height: 1, dpr: 1 };
  }

  resize(width, height, pixelRatio = 1) {
    // Limita a área real do Canvas, inclusive em telas grandes com DPR alto.
    const dpr = Math.min(pixelRatio, 2, Math.sqrt(CONFIG.graphics.maxPixels / (width * height)));
    this.viewport = { width, height, dpr };
    this.canvas.width = Math.floor(width * dpr);
    this.canvas.height = Math.floor(height * dpr);
  }

  render(world, effects, time) {
    draw(this.ctx, world, effects, this.viewport, time);
  }
}

function poly(ctx, x, y, r, sides, rot = 0) {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = rot + (i * Math.PI * 2) / sides;
    i
      ? ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r)
      : ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
}
function draw(ctx, world, effects, viewport, t) {
  const { player, camera, enemies, bullets, gems, phase: state } = world;
  const { particles, rings, shake } = effects;
  const { width: w, height: h, dpr } = viewport;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#080d1b';
  ctx.fillRect(0, 0, w, h);
  const home = state === 'home';
  let cx = home ? CONFIG.worldSize / 2 : camera.x,
    cy = home ? CONFIG.worldSize / 2 : camera.y;
  ctx.save();
  ctx.translate(
    w / 2 - cx + (shake ? random(-shake, shake) : 0),
    h / 2 - cy + (shake ? random(-shake, shake) : 0),
  );
  const left = cx - w / 2,
    top = cy - h / 2;
  const margin = CONFIG.graphics.cullMargin;
  const visible = (entity) =>
    entity.x >= left - margin &&
    entity.x <= left + w + margin &&
    entity.y >= top - margin &&
    entity.y <= top + h + margin;
  const glow = enemies.length <= CONFIG.graphics.glowEnemyLimit;
  ctx.strokeStyle = '#192638';
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  for (let x = Math.floor(left / 64) * 64; x < left + w; x += 64) {
    ctx.moveTo(x, top);
    ctx.lineTo(x, top + h);
  }
  for (let y = Math.floor(top / 64) * 64; y < top + h; y += 64) {
    ctx.moveTo(left, y);
    ctx.lineTo(left + w, y);
  }
  ctx.stroke();
  ctx.strokeStyle = '#26384d';
  for (let x = Math.floor(left / 256) * 256; x < left + w; x += 256)
    for (let y = Math.floor(top / 256) * 256; y < top + h; y += 256) {
      ctx.beginPath();
      ctx.moveTo(x - 3, y);
      ctx.lineTo(x + 3, y);
      ctx.moveTo(x, y - 3);
      ctx.lineTo(x, y + 3);
      ctx.stroke();
    }
  ctx.strokeStyle = '#ff508b';
  ctx.lineWidth = 4;
  ctx.strokeRect(0, 0, WORLD, WORLD);
  if (home) {
    drawHero(ctx, t, left, top, w, h);
    ctx.restore();
    return;
  }
  for (const g of gems) {
    if (!visible(g)) continue;
    ctx.shadowBlur = glow ? 12 : 0;
    ctx.shadowColor = '#4eeaff';
    ctx.fillStyle = '#4eeaff';
    poly(ctx, g.x, g.y, g.value > 1 ? 7 : 4, 4, t * 0.0005);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  for (const e of enemies) {
    if (!visible(e)) continue;
    const visual = ENEMIES[e.type].visual;
    const color = e.hit > 0 ? '#fff' : visual.color;
    ctx.shadowBlur = glow ? 15 : 0;
    ctx.shadowColor = color;
    ctx.fillStyle = visual.fill;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    poly(
      ctx,
      e.x,
      e.y,
      e.r,
      visual.sides,
      Math.atan2(player.y - e.y, player.x - e.x) + visual.rotation,
    );
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.fillRect(e.x - 3, e.y - 3, 6, 6);
  }
  ctx.shadowColor = '#b6ff49';
  ctx.shadowBlur = glow ? 15 : 0;
  ctx.strokeStyle = '#b6ff49';
  ctx.lineWidth = 3;
  for (const b of bullets) {
    if (!visible(b)) continue;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - b.vx * 0.018, b.y - b.vy * 0.018);
    ctx.stroke();
  }
  if (!(player.invincible > 0 && Math.floor(t / 80) % 2)) {
    ctx.fillStyle = '#b6ff49';
    ctx.shadowBlur = 24;
    poly(ctx, player.x, player.y, player.r, 6, t * 0.001);
    ctx.fill();
    ctx.fillStyle = '#122424';
    poly(ctx, player.x, player.y, 7, 6, -t * 0.001);
    ctx.fill();
    ctx.fillStyle = '#efffd5';
    ctx.beginPath();
    ctx.arc(player.x, player.y, 3, 0, 7);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  for (const r of rings) {
    if (!visible(r)) continue;
    ctx.globalAlpha = r.life / r.max;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.r, 0, 7);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const p of particles) {
    if (!visible(p)) continue;
    ctx.globalAlpha = Math.min(1, p.life * 3);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, 3, 3);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  if (player.hp === 1 && state === 'playing') {
    ctx.fillStyle =
      '#ff205b' +
      Math.floor(10 + Math.sin(t * 0.005) * 6)
        .toString(16)
        .padStart(2, '0');
    ctx.fillRect(0, 0, w, h);
  }
}
function drawHero(ctx, t, left, top, w, h) {
  const px = left + w * (w > 650 ? 0.73 : 0.82),
    py = top + h * 0.5,
    s = w > 650 ? 1 : 0.65;
  const glow = ctx.createRadialGradient(px, py, 5, px, py, 330 * s);
  glow.addColorStop(0, '#287f6933');
  glow.addColorStop(1, '#080d1b00');
  ctx.fillStyle = glow;
  ctx.fillRect(left, top, w, h);
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = ['#b6ff4920', '#4eeaff15', '#4eeaff0c'][i];
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(px, py, (95 + i * 64) * s, 0, 7);
    ctx.stroke();
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + t * 0.00008,
      r = (150 + (i % 3) * 50) * s,
      x = px + Math.cos(a) * r,
      y = py + Math.sin(a) * r;
    ctx.strokeStyle = i % 2 ? '#ff508baa' : '#b17bff99';
    ctx.fillStyle = '#171c30';
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = 18;
    poly(ctx, x, y, (i % 2 ? 14 : 20) * s, i % 2 ? 4 : 6, t * 0.0002);
    ctx.fill();
    ctx.stroke();
  }
  ctx.shadowColor = '#b6ff49';
  ctx.shadowBlur = 40;
  ctx.fillStyle = '#b6ff49';
  poly(ctx, px, py, 37 * s, 6, t * 0.0003);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#13352c';
  poly(ctx, px, py, 20 * s, 6, -t * 0.0003);
  ctx.fill();
  ctx.fillStyle = '#e2ffb0';
  poly(ctx, px, py, 8 * s, 6, t * 0.0003);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = -0.9,
      d = (65 + i * 24 + ((t * 0.07) % 24)) * s;
    ctx.fillStyle = `rgba(182,255,73,${0.8 - i * 0.14})`;
    ctx.save();
    ctx.translate(px + Math.cos(a) * d, py + Math.sin(a) * d);
    ctx.rotate(a);
    ctx.fillRect(0, 0, 12 * s, 3 * s);
    ctx.restore();
  }
}
