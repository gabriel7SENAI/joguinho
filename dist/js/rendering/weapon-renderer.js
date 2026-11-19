import { orbitStats } from '../content/weapons.js';

const coordinate = (entity, key, alpha) => {
  const previous = entity[key === 'x' ? 'previousX' : 'previousY'] ?? entity[key];
  return previous + (entity[key] - previous) * alpha;
};

// Até três lâminas e um escudo: formas pequenas sem desfoque por quadro.
export function drawWeapons(ctx, world, playerX, playerY, alpha) {
  if (world.player.orbit > 0) {
    const stats = orbitStats(world.player);
    ctx.strokeStyle = '#31485b';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(playerX, playerY, stats.outerRadius, 0, Math.PI * 2);
    ctx.stroke();
    for (const blade of world.orbiters) {
      ctx.globalAlpha = 0.18;
      ctx.strokeStyle = '#4eeaff';
      ctx.lineWidth = 7;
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
  if (world.player.shieldReady) {
    ctx.strokeStyle = '#88eaff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(playerX, playerY, 23, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export function drawWeaponEffects(ctx, effects) {
  for (const arc of effects.arcs) {
    ctx.globalAlpha = Math.max(0, arc.life / arc.max);
    if (arc.type === 'bladeImpact') {
      const dx = Math.cos(arc.angle + 0.7) * 14,
        dy = Math.sin(arc.angle + 0.7) * 14;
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
    ctx.strokeStyle = '#b17bff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(arc.x, arc.y, arc.radius, arc.angle - arc.halfArc, arc.angle + arc.halfArc);
    ctx.stroke();
    ctx.strokeStyle = '#f0dcff';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(arc.x, arc.y, arc.radius - 4, arc.angle - arc.halfArc, arc.angle + arc.halfArc);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(arc.x, arc.y);
    ctx.lineTo(arc.x + Math.cos(arc.angle) * arc.radius, arc.y + Math.sin(arc.angle) * arc.radius);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
