import { orbitStats } from '../content/weapons.js';
import { clamp01, easeOutBack, easeOutCubic, pulse } from './motion.js';

const coordinate = (entity, key, alpha) => {
  const previous = entity[key === 'x' ? 'previousX' : 'previousY'] ?? entity[key];
  return previous + (entity[key] - previous) * alpha;
};

export function drawWeapons(
  ctx,
  world,
  playerX,
  playerY,
  alpha,
  time = 0,
  qualityLevel = 0,
  reducedMotion = false,
) {
  const weaponPulse = reducedMotion ? 0.5 : pulse(time * 0.001, 1.8);
  if (world.player.spear > 0 && world.spearCharge > 0) {
    const charge = clamp01(world.spearCharge);
    ctx.strokeStyle = charge > 0.85 ? '#f0ffff' : '#80c6ff';
    ctx.lineWidth = 2 + charge * 4;
    ctx.beginPath();
    ctx.arc(
      playerX,
      playerY,
      28,
      -Math.PI / 2,
      -Math.PI / 2 + charge * Math.PI * 2,
    );
    ctx.stroke();
    ctx.globalAlpha = 0.25 + charge * 0.45;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(playerX, playerY, 34 + charge * 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  for (const mine of world.mines) {
    const arming = clamp01(mine.age / 0.65);
    const scale = reducedMotion ? 1 : easeOutBack(arming) * (1 + weaponPulse * 0.12);
    ctx.save();
    ctx.translate(mine.x, mine.y);
    ctx.scale(scale, scale);
    ctx.globalAlpha = mine.age < 0.65 ? 0.45 + arming * 0.4 : 1;
    ctx.strokeStyle = '#b17bff';
    ctx.lineWidth = 1;
    ctx.globalAlpha *= 0.35;
    ctx.beginPath();
    ctx.arc(0, 0, 13 + weaponPulse * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = mine.age < 0.65 ? 0.45 + arming * 0.4 : 1;
    ctx.fillStyle = '#2a1740';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.rotate(reducedMotion ? 0 : mine.age * 1.8);
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(12, 0);
      ctx.stroke();
    }
    ctx.fillStyle = '#f0dcff';
    ctx.fillRect(-2, -2, 4, 4);
    ctx.restore();
  }
  if (world.player.orbit > 0) {
    const stats = orbitStats(world.player);
    ctx.globalAlpha = 0.3 + weaponPulse * 0.2;
    ctx.strokeStyle = '#31485b';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(playerX, playerY, stats.outerRadius, 0, Math.PI * 2);
    ctx.stroke();
    for (const blade of world.orbiters) {
      ctx.globalAlpha = qualityLevel === 0 ? 0.22 : 0.12;
      ctx.strokeStyle = '#4eeaff';
      ctx.lineWidth = qualityLevel === 0 ? 7 : 4;
      ctx.beginPath();
      ctx.arc(playerX, playerY, stats.radius, blade.angle - 0.6, blade.angle);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.save();
      ctx.translate(coordinate(blade, 'x', alpha), coordinate(blade, 'y', alpha));
      ctx.rotate(blade.angle);
      ctx.fillStyle = '#b9f5ff';
      ctx.strokeStyle = '#4eeaff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      const halfLength = stats.bladeLength / 2;
      ctx.moveTo(-halfLength + 12, -3);
      ctx.lineTo(halfLength - 14, -stats.halfWidth);
      ctx.lineTo(halfLength, 0);
      ctx.lineTo(halfLength - 14, stats.halfWidth);
      ctx.lineTo(-halfLength + 12, 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#f0ffff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-halfLength + 14, 0);
      ctx.lineTo(halfLength - 5, 0);
      ctx.stroke();
      ctx.strokeStyle = '#4eeaff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-halfLength, 0);
      ctx.lineTo(-halfLength + 10, 0);
      ctx.moveTo(-halfLength + 9, -10);
      ctx.lineTo(-halfLength + 9, 10);
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
  if (world.player.shieldReady) {
    ctx.globalAlpha = reducedMotion ? 0.9 : 0.65 + weaponPulse * 0.3;
    ctx.strokeStyle = '#88eaff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(playerX, playerY, 23, 0, Math.PI * 2);
    ctx.stroke();
    if (!reducedMotion) {
      ctx.globalAlpha = 0.18 + weaponPulse * 0.2;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(playerX, playerY, 18 + weaponPulse * 3, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
}

function chainPath(ctx, chain, reducedMotion) {
  const points = chain.points;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) {
    const from = points[i - 1],
      to = points[i],
      dx = to.x - from.x,
      dy = to.y - from.y,
      length = Math.hypot(dx, dy) || 1;
    if (reducedMotion) {
      ctx.lineTo(to.x, to.y);
      continue;
    }
    const jitter = Math.sin(i * 9.7 + chain.life * 95) * Math.min(12, length * 0.13);
    ctx.lineTo((from.x + to.x) / 2 - (dy / length) * jitter, (from.y + to.y) / 2 + (dx / length) * jitter);
    ctx.lineTo(to.x, to.y);
  }
}

export function drawWeaponEffects(ctx, effects, qualityLevel = 0, reducedMotion = false) {
  ctx.save();
  ctx.lineCap = 'round';
  for (const chain of effects.chains) {
    const remaining = Math.max(0, chain.life / chain.max);
    ctx.globalAlpha = remaining;
    ctx.strokeStyle = '#80c6ff';
    ctx.lineWidth = qualityLevel === 0 ? 6 : 3;
    chainPath(ctx, chain, reducedMotion);
    ctx.stroke();
    ctx.strokeStyle = '#f0ffff';
    ctx.lineWidth = 1.5;
    chainPath(ctx, chain, reducedMotion);
    ctx.stroke();
    if (!reducedMotion && qualityLevel < 2) {
      ctx.globalAlpha = remaining * 0.45;
      ctx.lineWidth = 1;
      for (let i = 1; i < chain.points.length; i++) {
        const from = chain.points[i - 1],
          to = chain.points[i],
          x = (from.x + to.x) / 2,
          y = (from.y + to.y) / 2;
        const side = i % 2 ? 1 : -1;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + side * 9, y + side * (8 + i * 2));
        ctx.stroke();
      }
    }
    ctx.globalAlpha = remaining * 0.8;
    ctx.fillStyle = '#f0ffff';
    for (const point of chain.points) {
      ctx.beginPath();
      ctx.arc(point.x, point.y, 2 + remaining * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (const spear of effects.spears) {
    const remaining = Math.max(0, spear.life / spear.max);
    const progress = 1 - remaining;
    const reveal = easeOutCubic(clamp01(progress * 1.25));
    const dx = spear.endX - spear.x,
      dy = spear.endY - spear.y;
    const tipX = spear.x + dx * reveal,
      tipY = spear.y + dy * reveal;
    ctx.globalAlpha = remaining * 0.25;
    ctx.strokeStyle = '#4eeaff';
    ctx.lineWidth = qualityLevel === 0 ? 12 : 6;
    ctx.beginPath();
    ctx.moveTo(spear.x, spear.y);
    ctx.lineTo(spear.endX, spear.endY);
    ctx.stroke();
    ctx.globalAlpha = remaining;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(spear.x, spear.y);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    ctx.strokeStyle = '#f0ffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(spear.x, spear.y);
    ctx.lineTo(spear.endX, spear.endY);
    ctx.stroke();
    ctx.fillStyle = '#f0ffff';
    ctx.fillRect(tipX - 7, tipY - 2, 14, 4);
    ctx.globalAlpha = remaining * clamp01(progress * 5);
    ctx.strokeStyle = '#80c6ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(spear.endX, spear.endY, 7 + remaining * 9, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const arc of effects.arcs) {
    const remaining = Math.max(0, arc.life / arc.max);
    const progress = 1 - remaining;
    ctx.globalAlpha = remaining;
    if (arc.type === 'bladeImpact') {
      const radius = 5 + easeOutCubic(progress) * 18;
      ctx.strokeStyle = '#4eeaff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(arc.x, arc.y, radius, 0, Math.PI * 2);
      ctx.stroke();
      const dx = Math.cos(arc.angle + 0.7) * (14 + progress * 8),
        dy = Math.sin(arc.angle + 0.7) * (14 + progress * 8);
      ctx.strokeStyle = '#dfffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(arc.x - dx, arc.y - dy);
      ctx.lineTo(arc.x + dx, arc.y + dy);
      ctx.moveTo(arc.x - dy * 0.5, arc.y + dx * 0.5);
      ctx.lineTo(arc.x + dy * 0.5, arc.y - dx * 0.5);
      ctx.stroke();
      continue;
    }
    const sweep = reducedMotion
      ? arc.halfArc
      : arc.halfArc * easeOutCubic(clamp01(progress * 2.5)) * (1 - progress * 0.55);
    ctx.strokeStyle = '#b17bff';
    ctx.lineWidth = qualityLevel === 0 ? 5 : 3;
    ctx.beginPath();
    ctx.arc(arc.x, arc.y, arc.radius, arc.angle - sweep, arc.angle + sweep);
    ctx.stroke();
    ctx.strokeStyle = '#f0dcff';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(arc.x, arc.y, arc.radius - 4, arc.angle - sweep, arc.angle + sweep);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(arc.x, arc.y);
    ctx.lineTo(arc.x + Math.cos(arc.angle) * arc.radius, arc.y + Math.sin(arc.angle) * arc.radius);
    ctx.stroke();
  }
  ctx.restore();
}
