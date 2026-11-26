import { CONFIG } from '../core/config.js';
import { createRandom, randomBetween } from '../core/math.js';
import { ENEMIES } from '../content/enemies.js';
import { RenderQuality } from './quality.js';
import { SpriteAtlas, drawSprite } from './sprite-atlas.js';
import { drawWeapons, drawWeaponEffects } from './weapon-renderer.js';
import { drawHazards, drawEliteIndicators } from './hazard-renderer.js';
import { easeOutBack, easeOutCubic, pulse } from './motion.js';

const WORLD = CONFIG.worldSize;

export class CanvasRenderer {
  constructor(canvas, { reducedMotion = false, random = createRandom() } = {}) {
    this.canvas = canvas;
    this.random = random;
    this.ctx = canvas.getContext('2d', { alpha: false });
    if (!this.ctx) throw new Error('Canvas 2D indisponível neste navegador.');
    this.viewport = { width: 1, height: 1, dpr: 1 };
    this.quality = new RenderQuality();
    this.reducedMotion = reducedMotion;
    this.pixelRatio = 1;
    this.atlas = new SpriteAtlas(() => canvas.ownerDocument?.createElement('canvas'));
    for (const glow of [false, true]) {
      for (const type of Object.keys(ENEMIES)) {
        this.atlas.enemy(type, false, glow);
        this.atlas.enemy(type, true, glow);
      }
      this.atlas.gem(false, glow);
      this.atlas.gem(true, glow);
      this.atlas.player(glow);
    }
  }

  resize(width, height, pixelRatio = 1) {
    this.pixelRatio = pixelRatio;
    const baseDpr = Math.min(
      pixelRatio,
      CONFIG.graphics.maxDpr,
      Math.sqrt(CONFIG.graphics.maxPixels / (width * height)),
    );
    const dpr = Math.max(Math.min(1, baseDpr), baseDpr * this.quality.scale);
    this.viewport = { width, height, dpr };
    const physicalWidth = Math.max(1, Math.floor(width * dpr));
    const physicalHeight = Math.max(1, Math.floor(height * dpr));
    if (this.canvas.width !== physicalWidth) this.canvas.width = physicalWidth;
    if (this.canvas.height !== physicalHeight) this.canvas.height = physicalHeight;
  }

  render(world, effects, time, alpha = 1) {
    if (this.quality.observe(time, world.phase === 'playing')) {
      this.resize(this.viewport.width, this.viewport.height, this.pixelRatio);
    }
    draw(
      this.ctx,
      world,
      effects,
      this.viewport,
      time,
      alpha,
      this.atlas,
      this.quality.level,
      this.reducedMotion,
      this.random,
    );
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

const renderX = (entity, alpha) =>
  (entity.previousX ?? entity.x) + (entity.x - (entity.previousX ?? entity.x)) * alpha;
const renderY = (entity, alpha) =>
  (entity.previousY ?? entity.y) + (entity.y - (entity.previousY ?? entity.y)) * alpha;

function draw(
  ctx,
  world,
  effects,
  viewport,
  t,
  alpha,
  atlas,
  qualityLevel,
  reducedMotion,
  random,
) {
  const randomOffset = (min, max) => randomBetween(random, min, max);
  const { player, camera, enemies, bullets, gems, phase: state } = world;
  const { particles, rings, shake, afterimages, echoes, recoil, recoilAngle, damageFlash } = effects;
  const { width: w, height: h, dpr } = viewport;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#080d1b';
  ctx.fillRect(0, 0, w, h);
  const home = state === 'home';
  const playing = state === 'playing';
  const worldTime = home ? t : world.elapsed * 1000;
  const playerX = renderX(player, alpha),
    playerY = renderY(player, alpha);
  let cx = home ? CONFIG.worldSize / 2 : renderX(camera, alpha),
    cy = home ? CONFIG.worldSize / 2 : renderY(camera, alpha);
  ctx.shadowBlur = 0;
  ctx.save();
  ctx.translate(
    w / 2 - cx + (shake && playing && !reducedMotion ? randomOffset(-shake, shake) : 0),
    h / 2 - cy + (shake && playing && !reducedMotion ? randomOffset(-shake, shake) : 0),
  );
  const left = cx - w / 2,
    top = cy - h / 2;
  const margin = CONFIG.graphics.cullMargin;
  const visible = (entity) =>
    entity.x >= left - margin &&
    entity.x <= left + w + margin &&
    entity.y >= top - margin &&
    entity.y <= top + h + margin;
  const glow = qualityLevel === 0 && enemies.length <= CONFIG.graphics.glowEnemyLimit;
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
  ctx.beginPath();
  for (let x = Math.floor(left / 256) * 256; x < left + w; x += 256)
    for (let y = Math.floor(top / 256) * 256; y < top + h; y += 256) {
      ctx.moveTo(x - 3, y);
      ctx.lineTo(x + 3, y);
      ctx.moveTo(x, y - 3);
      ctx.lineTo(x, y + 3);
    }
  ctx.stroke();
  ctx.strokeStyle = '#ff508b';
  ctx.lineWidth = 4;
  ctx.strokeRect(0, 0, WORLD, WORLD);
  if (home) {
    drawHero(ctx, t, left, top, w, h, reducedMotion);
    ctx.restore();
    return;
  }
  ctx.shadowBlur = 0;
  for (const e of enemies) {
    if (!visible(e)) continue;
    const x = renderX(e, alpha),
      y = renderY(e, alpha);
    const angle = Math.atan2(playerY - y, playerX - x);
    const dx = e.x - (e.previousX ?? e.x),
      dy = e.y - (e.previousY ?? e.y);
    const speedRatio = Math.min(1, Math.hypot(dx, dy) / (CONFIG.step * (e.speed || 1)));
    const age = world.elapsed - (e.spawnedAt ?? world.elapsed);
    const spawnScale = age < 0 || age >= 0.24 ? 1 : easeOutBack(age / 0.24);
    const hitScale = e.hit > 0 ? Math.sin((e.hit / 0.1) * Math.PI) * 0.14 : 0;
    const scaleX = spawnScale * (1 + speedRatio * 0.035 + hitScale);
    const scaleY = spawnScale * (1 - speedRatio * 0.02 - hitScale * 0.45);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scaleX, scaleY);
    ctx.translate(-x, -y);
    drawSprite(
      ctx,
      atlas.enemy(e.type, e.hit > 0, true),
      x,
      y,
      angle,
      e.r / ENEMIES[e.type].radius,
    );
    const visual = ENEMIES[e.type].visual;
    const color =
      e.hit > 0 ? '#fff' : e.slowTime > 0 ? '#90f4ff' : e.elite ? '#ffd17c' : visual.color;
    ctx.fillStyle = e.elite ? '#34261a' : visual.fill;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    poly(ctx, x, y, e.r, visual.sides, angle + visual.rotation);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.fillRect(x - 3, y - 3, 6, 6);
    if (e.elite) {
      ctx.strokeStyle = '#ffd17c';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x, y, e.r + 5, 0, Math.PI * 2);
      ctx.stroke();
      const width = e.r * 2,
        health = Math.max(0, Math.min(1, e.hp / e.maxHp));
      ctx.fillStyle = '#1c1720';
      ctx.fillRect(x - e.r, y - e.r - 12, width, 4);
      ctx.fillStyle = '#ffd17c';
      ctx.fillRect(x - e.r, y - e.r - 12, width * health, 4);
    }
    ctx.restore();
  }
  for (const echo of echoes) {
    if (!visible(echo)) continue;
    const progress = 1 - echo.life / echo.max;
    const scale = 1 + easeOutCubic(progress) * 0.65;
    ctx.save();
    ctx.globalAlpha = (1 - progress) * 0.65;
    ctx.strokeStyle = echo.color;
    ctx.lineWidth = 2 + (1 - progress) * 2;
    poly(
      ctx,
      echo.x,
      echo.y,
      echo.radius * scale,
      echo.sides,
      reducedMotion ? echo.angle : echo.angle + progress * 0.8,
    );
    ctx.stroke();
    ctx.restore();
  }
  drawHazards(ctx, world, worldTime, qualityLevel, reducedMotion);
  for (const gem of gems) {
    if (!visible(gem)) continue;
    const x = renderX(gem, alpha),
      y = renderY(gem, alpha);
    const large = gem.value > 1;
    const bob = reducedMotion
      ? 0
      : Math.sin(worldTime * 0.006 + gem.x * 0.02) * (qualityLevel === 0 ? 1.8 : 0);
    const scale = reducedMotion ? 1 : 1 + Math.sin(worldTime * 0.008 + gem.y * 0.01) * 0.06;
    const rotation = reducedMotion ? 0 : worldTime * 0.0005;
    ctx.save();
    ctx.translate(x, y + bob);
    ctx.scale(scale, scale);
    drawSprite(ctx, atlas.gem(large, glow), 0, 0, rotation);
    ctx.fillStyle = large ? '#96ffff' : '#4eeaff';
    ctx.strokeStyle = '#e0ffff';
    ctx.lineWidth = 1;
    poly(
      ctx,
      0,
      0,
      large ? CONFIG.graphics.largeGemRadius : CONFIG.graphics.gemRadius,
      4,
      rotation,
    );
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f0ffff';
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  drawWeapons(ctx, world, playerX, playerY, alpha, worldTime, qualityLevel, reducedMotion);
  ctx.lineCap = 'round';
  for (const [kind, color] of [
    ['primary', '#b6ff49'],
    ['piercing', '#ffb15d'],
    ['radial', '#4eeaff'],
  ]) {
    ctx.globalAlpha = qualityLevel === 0 ? 0.22 : 0.12;
    ctx.strokeStyle = color;
    ctx.lineWidth = kind === 'piercing' ? 9 : 7;
    ctx.beginPath();
    for (const b of bullets) {
      if ((b.kind ?? 'primary') !== kind || !visible(b)) continue;
      const x = renderX(b, alpha),
        y = renderY(b, alpha);
      ctx.moveTo(x, y);
      ctx.lineTo(x - b.vx * 0.026, y - b.vy * 0.026);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = color;
    ctx.lineWidth = kind === 'piercing' ? 3.5 : 2.5;
    ctx.beginPath();
    for (const b of bullets) {
      if ((b.kind ?? 'primary') !== kind || !visible(b)) continue;
      const x = renderX(b, alpha),
        y = renderY(b, alpha);
      ctx.moveTo(x, y);
      ctx.lineTo(x - b.vx * 0.018, y - b.vy * 0.018);
    }
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
  if (player.plasma > 0 && world.dashActive) {
    ctx.strokeStyle = '#b17bff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(playerX - world.direction.x * 40, playerY - world.direction.y * 40);
    ctx.lineTo(playerX, playerY);
    ctx.stroke();
  }
  for (const image of afterimages) {
    if (!visible(image)) continue;
    ctx.save();
    ctx.globalAlpha = (image.life / image.max) * 0.24;
    ctx.translate(image.x, image.y);
    ctx.rotate(image.angle || Math.atan2(world.direction.y, world.direction.x));
    drawSprite(ctx, atlas.player(false), 0, 0, 0, 1);
    ctx.restore();
  }
  if (!(player.invincible > 0 && !reducedMotion && Math.floor(worldTime / 80) % 2)) {
    const dx = player.x - (player.previousX ?? player.x),
      dy = player.y - (player.previousY ?? player.y);
    const speedRatio = Math.min(1, Math.hypot(dx, dy) / (CONFIG.step * player.speed));
    const stretch = player.dashTime > 0 ? 0.24 : speedRatio * 0.045;
    const squash =
      playing && damageFlash > 0 && !reducedMotion ? Math.sin(damageFlash * Math.PI) * 0.08 : 0;
    const aimAngle = Number.isFinite(recoilAngle)
      ? recoilAngle
      : Math.atan2(world.direction.y, world.direction.x);
    const recoilX = -Math.cos(aimAngle) * recoil * 3,
      recoilY = -Math.sin(aimAngle) * recoil * 3;
    const px = playerX + recoilX,
      py = playerY + recoilY;
    const movementAngle = Math.hypot(dx, dy) > 0
      ? Math.atan2(dy, dx)
      : Math.atan2(world.direction.y, world.direction.x);
    ctx.save();
    ctx.translate(px, py);
    if (stretch > 0) ctx.rotate(movementAngle);
    ctx.scale(1 + stretch + squash, 1 - stretch * 0.55 - squash);
    if (stretch > 0) ctx.rotate(-movementAngle);
    ctx.translate(-px, -py);
    const rotation = reducedMotion ? 0 : worldTime * 0.001;
    drawSprite(ctx, atlas.player(true), px, py, rotation);
    ctx.fillStyle = '#b6ff49';
    poly(ctx, px, py, player.r, 6, rotation);
    ctx.fill();
    ctx.fillStyle = '#122424';
    poly(ctx, px, py, 7, 6, -rotation);
    ctx.fill();
    ctx.fillStyle = '#efffd5';
    ctx.beginPath();
    ctx.arc(px, py, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (recoil > 0.2) {
      const mx = px + Math.cos(aimAngle) * 21,
        my = py + Math.sin(aimAngle) * 21;
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(aimAngle);
      ctx.globalAlpha = recoil;
      ctx.fillStyle = '#f4ffd8';
      poly(ctx, 0, 0, 5 + recoil * 4, 3, 0);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.shadowBlur = 0;
  for (const r of rings) {
    if (!visible(r)) continue;
    const remaining = Math.max(0, r.life / r.max);
    ctx.globalAlpha = remaining;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = 1 + remaining * 4;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = remaining * 0.45;
    ctx.strokeStyle = '#f4ffff';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(r.x, r.y, Math.max(1, r.r - 5), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  drawWeaponEffects(ctx, effects, qualityLevel, reducedMotion);
  for (const p of particles) {
    if (!visible(p)) continue;
    const remaining = Math.max(0, p.life / p.maxLife);
    const size = p.size * (0.4 + remaining * 0.6);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    ctx.globalAlpha = Math.min(1, remaining * 2.2);
    ctx.fillStyle = p.color;
    if (p.shape === 'spark') ctx.fillRect(-size * 1.8, -size * 0.35, size * 3.6, size * 0.7);
    else ctx.fillRect(-size / 2, -size / 2, size, size);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  if (damageFlash > 0 && playing && !reducedMotion) {
    ctx.fillStyle = `rgba(255,32,91,${damageFlash * 0.16})`;
    ctx.fillRect(0, 0, w, h);
  }
  if (player.hp === 1 && state === 'playing') {
    ctx.fillStyle =
      '#ff205b' +
      Math.floor(reducedMotion ? 10 : 10 + Math.sin(t * 0.005) * 6)
        .toString(16)
        .padStart(2, '0');
    ctx.fillRect(0, 0, w, h);
  }
  drawEliteIndicators(ctx, world, w, h, cx, cy);
}

function drawHero(ctx, t, left, top, w, h, reducedMotion) {
  const motionTime = reducedMotion ? 0 : t;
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
    ctx.arc(px, py, (95 + i * 64 + pulse(motionTime * 0.001, 1.4) * 5) * s, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + motionTime * 0.00008,
      r = (150 + (i % 3) * 50) * s,
      x = px + Math.cos(a) * r,
      y = py + Math.sin(a) * r;
    ctx.strokeStyle = i % 2 ? '#ff508baa' : '#b17bff99';
    ctx.fillStyle = '#171c30';
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = 18;
    poly(ctx, x, y, (i % 2 ? 14 : 20) * s, i % 2 ? 4 : 6, motionTime * 0.0002);
    ctx.fill();
    ctx.stroke();
  }
  ctx.shadowColor = '#b6ff49';
  ctx.shadowBlur = 40;
  ctx.fillStyle = '#b6ff49';
  poly(ctx, px, py, (37 + pulse(motionTime * 0.002) * 2) * s, 6, motionTime * 0.0003);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#13352c';
  poly(ctx, px, py, 20 * s, 6, -motionTime * 0.0003);
  ctx.fill();
  ctx.fillStyle = '#e2ffb0';
  poly(ctx, px, py, 8 * s, 6, motionTime * 0.0003);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = -0.9,
      d = (65 + i * 24 + ((motionTime * 0.07) % 24)) * s;
    ctx.fillStyle = `rgba(182,255,73,${0.8 - i * 0.14})`;
    ctx.save();
    ctx.translate(px + Math.cos(a) * d, py + Math.sin(a) * d);
    ctx.rotate(a);
    ctx.fillRect(0, 0, 12 * s, 3 * s);
    ctx.restore();
  }
}
