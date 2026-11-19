import { CONFIG } from '../core/config.js';

// Círculos limitados e sem blur. A marcação fica fixa no ponto escolhido pelo ataque.
export function drawHazards(ctx, world) {
  for (const hazard of world.hazards) {
    const progress = Math.min(1, hazard.age / hazard.delay);
    const fading = hazard.detonated
      ? Math.max(0, 1 - (hazard.age - hazard.delay) / CONFIG.hazards.flashDuration)
      : 1;
    ctx.save();
    ctx.globalAlpha = hazard.detonated ? 0.3 * fading : 0.13;
    ctx.fillStyle = '#ff466e';
    ctx.beginPath();
    ctx.arc(hazard.x, hazard.y, hazard.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = hazard.detonated ? fading : 0.9;
    ctx.strokeStyle = hazard.detonated ? '#fff0f2' : '#ff6384';
    ctx.lineWidth = 2;
    ctx.stroke();
    if (!hazard.detonated) {
      ctx.strokeStyle = '#ffd17c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(
        hazard.x,
        hazard.y,
        hazard.radius + 5,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * progress,
      );
      ctx.stroke();
      ctx.fillStyle = '#ffdce4';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', hazard.x, hazard.y - hazard.radius - 10);
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

export function drawEliteIndicators(ctx, world, width, height, cameraX, cameraY) {
  const centerX = width / 2,
    centerY = height / 2;
  const top = Math.min(180, height * 0.35),
    bottom = height - Math.min(175, height * 0.3);
  for (const enemy of world.enemies) {
    if (!enemy.elite || enemy.hp <= 0) continue;
    const dx = enemy.x - cameraX,
      dy = enemy.y - cameraY;
    const screenX = centerX + dx,
      screenY = centerY + dy;
    if (screenX >= 0 && screenX <= width && screenY >= 0 && screenY <= height) continue;
    const horizontal = dx === 0 ? Infinity : (dx > 0 ? width - 24 - centerX : 24 - centerX) / dx;
    const vertical = dy === 0 ? Infinity : (dy > 0 ? bottom - centerY : top - centerY) / dy;
    const scale = Math.min(horizontal, vertical);
    const x = centerX + dx * scale,
      y = centerY + dy * scale;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(dy, dx));
    ctx.fillStyle = '#ffd17c';
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(-6, -6);
    ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.fillStyle = '#ffd17c';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ELITE', x, y + 19);
    ctx.restore();
  }
}
