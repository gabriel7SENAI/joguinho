import { orbitStats } from '../content/weapons.js';

const coordinate = (entity, key, alpha) => {
  const previous = entity[key === 'x' ? 'previousX' : 'previousY'] ?? entity[key];
  return previous + (entity[key] - previous) * alpha;
};

// Até três lâminas e um escudo: formas pequenas sem desfoque por quadro.
export function drawWeapons(ctx, world, playerX, playerY, alpha) {
  if (world.player.orbit > 0) {
    ctx.strokeStyle = '#31485b';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(playerX, playerY, orbitStats(world.player).radius, 0, Math.PI * 2);
    ctx.stroke();
    for (const blade of world.orbiters) {
      ctx.save();
      ctx.translate(coordinate(blade, 'x', alpha), coordinate(blade, 'y', alpha));
      ctx.rotate(blade.angle + Math.PI / 2);
      ctx.fillStyle = '#4eeaff';
      ctx.strokeStyle = '#e4ffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-3, -15);
      ctx.lineTo(5, -5);
      ctx.lineTo(3, 15);
      ctx.lineTo(-5, 5);
      ctx.closePath();
      ctx.fill();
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
