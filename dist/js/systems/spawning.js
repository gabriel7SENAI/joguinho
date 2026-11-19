import { CONFIG } from '../core/config.js';
import { clamp, distance, randomBetween } from '../core/math.js';
import { createEnemy, selectEnemy } from '../content/enemies.js';

export function getSpawnBudget(elapsed) {
  const tuning = CONFIG.spawning;
  const progress = clamp(elapsed / tuning.capRampSeconds, 0, 1);
  const intervalProgress = clamp(elapsed / tuning.intervalRampSeconds, 0, 1);
  return {
    cap: Math.floor(tuning.initialCap + (CONFIG.maxEnemies - tuning.initialCap) * progress),
    interval:
      tuning.initialInterval + (tuning.finalInterval - tuning.initialInterval) * intervalProgress,
  };
}

export function spawnEnemies(world, viewport, dt, rng) {
  const budget = getSpawnBudget(world.elapsed);
  world.spawnClock -= dt;
  while (world.spawnClock <= 0) {
    if (world.enemies.length < budget.cap) {
      const angle = rng() * Math.PI * 2;
      const radius = Math.hypot(viewport.width, viewport.height) / 2 + 65;
      let x = clamp(world.player.x + Math.cos(angle) * radius, 24, CONFIG.worldSize - 24);
      let y = clamp(world.player.y + Math.sin(angle) * radius, 24, CONFIG.worldSize - 24);
      if (distance({ x, y }, world.player) < 250) {
        x = world.player.x < CONFIG.worldSize / 2 ? CONFIG.worldSize - 30 : 30;
        y = randomBetween(rng, 30, CONFIG.worldSize - 30);
      }
      world.enemies.push(createEnemy(selectEnemy(world.elapsed, rng()), x, y, world.elapsed));
    }
    world.spawnClock += budget.interval;
  }
}
