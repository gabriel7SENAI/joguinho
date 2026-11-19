import { CONFIG } from '../core/config.js';
import { segmentCircleHit } from '../core/math.js';
import { spawnBullet } from './combat.js';

export function updatePowers(world, dt, emit) {
  const player = world.player;
  if (player.plasma > 0 && world.dashActive) {
    const start = { x: player.previousX ?? player.x, y: player.previousY ?? player.y };
    let hits = 0;
    for (const enemy of world.enemies) {
      if (enemy.hp <= 0 || enemy.lastDashId === world.dashId) continue;
      if (segmentCircleHit(start, player, enemy, enemy.r + player.r + 8) === null) continue;
      enemy.hp -= player.damage * (2 + player.plasma);
      enemy.hit = 0.12;
      enemy.lastDashId = world.dashId;
      hits++;
    }
    if (hits) emit({ type: 'plasma', x: player.x, y: player.y });
  }

  // Uma cadeia é distribuída entre passos: nunca detona todos os inimigos em um quadro.
  const explosions = world.pendingExplosions.splice(0, CONFIG.powers.explosionBatch);
  for (const explosion of explosions) {
    for (const enemy of world.enemies) {
      if (enemy.hp <= 0) continue;
      const radius = explosion.radius + enemy.r;
      const dx = enemy.x - explosion.x,
        dy = enemy.y - explosion.y;
      if (dx * dx + dy * dy > radius * radius) continue;
      enemy.hp -= explosion.damage;
      enemy.hit = 0.12;
    }
    emit({ type: 'explosion', ...explosion });
  }

  if (player.nova <= 0) return;
  world.radialClock -= dt;
  if (world.radialClock > 0) return;
  world.radialClock = 2.2 - player.nova * 0.4;
  const count = 6 + player.nova * 2;
  let fired = 0;
  for (let i = 0; i < count; i++) {
    if (spawnBullet(world, world.elapsed * 0.6 + (i / count) * Math.PI * 2, 'radial')) fired++;
  }
  if (fired) emit({ type: 'nova', x: player.x, y: player.y });
}
