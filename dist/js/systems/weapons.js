import { orbitStats, whipStats, teslaStats } from '../content/weapons.js';
import { segmentCircleHit, clamp } from '../core/math.js';
import { CONFIG } from '../core/config.js';

function hitEnemy(world, enemy, damage) {
  enemy.hp -= damage;
  enemy.hit = 0.12;
  if (world.player.frost > 0) {
    enemy.slowTime = 1 + world.player.frost * 0.25;
    enemy.slowFactor = 0.75 - world.player.frost * 0.1;
  }
}

function updateOrbit(world, dt, emit) {
  const player = world.player;
  if (player.orbit <= 0) {
    world.orbiters.length = 0;
    return;
  }
  const stats = orbitStats(player);
  world.orbitPhase = (world.orbitPhase + dt * stats.speed) % (Math.PI * 2);
  world.orbiters.length = Math.min(world.orbiters.length, stats.count);
  for (let i = 0; i < stats.count; i++) {
    const angle = world.orbitPhase + (i / stats.count) * Math.PI * 2;
    const x = player.x + Math.cos(angle) * stats.radius,
      y = player.y + Math.sin(angle) * stats.radius;
    if (!world.orbiters[i]) world.orbiters.push({ x, y, previousX: x, previousY: y, angle });
    const blade = world.orbiters[i];
    blade.previousX = blade.x;
    blade.previousY = blade.y;
    blade.x = x;
    blade.y = y;
    blade.angle = angle;
  }
  let hits = 0;
  for (const enemy of world.enemies) {
    enemy.orbitCooldown = Math.max(0, (enemy.orbitCooldown ?? 0) - dt);
  }
  for (const blade of world.orbiters) {
    const start = { x: blade.previousX, y: blade.previousY };
    for (const enemy of world.enemies) {
      if (enemy.hp <= 0 || enemy.orbitCooldown > 0) continue;
      if (segmentCircleHit(start, blade, enemy, enemy.r + 10) === null) continue;
      hitEnemy(world, enemy, stats.damage);
      enemy.orbitCooldown = stats.hitInterval;
      hits++;
    }
  }
  if (hits) emit({ type: 'bladeHit', x: player.x, y: player.y });
}

function updateWhip(world, dt, emit) {
  const player = world.player;
  if (player.whip <= 0) return;
  world.weaponTimers.whip = Math.max(0, world.weaponTimers.whip - dt);
  if (world.weaponTimers.whip > 0) return;
  const stats = whipStats(player);
  let nearest = null,
    best = Infinity;
  for (const enemy of world.enemies) {
    if (enemy.hp <= 0) continue;
    const squared = (enemy.x - player.x) ** 2 + (enemy.y - player.y) ** 2;
    if (squared <= (stats.radius + enemy.r) ** 2 && squared < best) {
      nearest = enemy;
      best = squared;
    }
  }
  if (!nearest) return;
  world.weaponTimers.whip = stats.interval;
  const angle = Math.atan2(nearest.y - player.y, nearest.x - player.x);
  const aimX = Math.cos(angle),
    aimY = Math.sin(angle),
    threshold = Math.cos(stats.halfArc);
  for (const enemy of world.enemies) {
    if (enemy.hp <= 0) continue;
    const dx = enemy.x - player.x,
      dy = enemy.y - player.y;
    const squared = dx * dx + dy * dy;
    if (squared > (stats.radius + enemy.r) ** 2) continue;
    if (squared > 0 && dx * aimX + dy * aimY < Math.sqrt(squared) * threshold) continue;
    hitEnemy(world, enemy, stats.damage);
  }
  emit({
    type: 'whip',
    x: player.x,
    y: player.y,
    angle,
    radius: stats.radius,
    halfArc: stats.halfArc,
  });
}

function updateTesla(world, dt, emit) {
  const player = world.player;
  if (player.tesla <= 0) return;
  world.weaponTimers.tesla = Math.max(0, world.weaponTimers.tesla - dt);
  if (world.weaponTimers.tesla > 0) return;
  const stats = teslaStats(player);
  let hits = 0;
  for (const enemy of world.enemies) {
    if (enemy.hp <= 0) continue;
    const dx = enemy.x - player.x,
      dy = enemy.y - player.y;
    const squared = dx * dx + dy * dy;
    if (squared > (stats.radius + enemy.r) ** 2) continue;
    hitEnemy(world, enemy, stats.damage);
    hits++;
    const length = Math.sqrt(squared) || 1;
    enemy.x = clamp(enemy.x + (dx / length) * stats.knockback, 20, CONFIG.worldSize - 20);
    enemy.y = clamp(enemy.y + (dy / length) * stats.knockback, 20, CONFIG.worldSize - 20);
  }
  if (hits > 0) {
    world.weaponTimers.tesla = stats.interval;
    emit({ type: 'tesla', x: player.x, y: player.y, radius: stats.radius });
  }
}

// Armas de contato não criam projéteis: no máximo três lâminas persistentes.
export function updateWeapons(world, dt, emit) {
  updateOrbit(world, dt, emit);
  updateWhip(world, dt, emit);
  updateTesla(world, dt, emit);
}
