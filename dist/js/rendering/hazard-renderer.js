import { CONFIG } from '../core/config.js';
import { clamp01, easeOutCubic, pulse } from './motion.js';

export function drawHazards(ctx, world, time = 0, qualityLevel = 0, reducedMotion = false) {
  const dangerPulse = reducedMotion ? 0.5 : pulse(time * 0.001, 2.4);
  for (const hazard of world.hazards) {
    const progress = clamp01(hazard.age / hazard.delay);
    const detonationProgress = hazard.detonated
      ? clamp01((hazard.age - hazard.delay) / CONFIG.hazards.flashDuration)
      : 0;
    const fading = hazard.detonated ? Math.max(0, 1 - detonationProgress) : 1;
    const radius = hazard.radius * (hazard.detonated ? 1 + easeOutCubic(detonationProgress) * 0.35 : 1);
    ctx.save();
    ctx.globalAlpha = hazard.detonated
      ? 0.3 * fading
      : 0.09 + dangerPulse * 0.06 + progress * 0.08;
    ctx.fillStyle = '#ff466e';
    ctx.beginPath();
    ctx.arc(hazard.x, hazard.y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = hazard.detonated ? fading : 0.9;
    ctx.strokeStyle = hazard.detonated ? '#fff0f2' : '#ff6384';
    ctx.lineWidth = 2;
    ctx.stroke();
    if (hazard.detonated) {
      ctx.globalAlpha = fading;
      ctx.strokeStyle = '#ffd17c';
      ctx.lineWidth = 1 + fading * 3;
      ctx.beginPath();
      ctx.arc(hazard.x, hazard.y, radius + 8 + detonationProgress * 18, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#ffd17c';
      ctx.lineWidth = 2 + progress * 2;
      ctx.beginPath();
      ctx.arc(
        hazard.x,
        hazard.y,
        hazard.radius * (1 - progress * 0.22),
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * progress,
      );
      ctx.stroke();
      ctx.save();
      ctx.translate(hazard.x, hazard.y);
      if (!reducedMotion) ctx.rotate(time * 0.0015);
      const segments = qualityLevel === 2 ? 6 : 12;
      ctx.globalAlpha = 0.35 + dangerPulse * 0.35;
      ctx.strokeStyle = '#ff8ca7';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < segments; i++) {
        const start = (i / segments) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(0, 0, hazard.radius + 10, start, start + (Math.PI * 2 / segments) * 0.55);
        ctx.stroke();
      }
      ctx.restore();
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
