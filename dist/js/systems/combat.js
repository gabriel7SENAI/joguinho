import { CONFIG } from '../core/config.js';
import { distance, segmentCircleHit } from '../core/math.js';

export function spawnBullet(world, angle, kind = 'primary') {
  if (world.bullets.length >= CONFIG.maxBullets) return false;
  const player = world.player;
  world.bullets.push({
    x: player.x,
    y: player.y,
    vx: Math.cos(angle) * CONFIG.weapon.speed,
    vy: Math.sin(angle) * CONFIG.weapon.speed,
    life: CONFIG.weapon.lifetime,
    damage: player.damage * (kind === 'primary' ? 1 + (player.blaster - 1) * 0.3 : 1),
    penetration: player.pierce,
    kind: kind === 'primary' && player.pierce > 0 ? 'piercing' : kind,
  });
  return true;
}

export function fireWeapon(world, dt, emit) {
  if (world.player.blaster <= 0) return;
  world.shotClock -= dt;
  if (world.shotClock > 0) return;
  const player = world.player;
  world.shotClock = Math.max(0.08, player.rate * (1 - (player.blaster - 1) * 0.15));
  let target = null,
    nearest = CONFIG.weapon.range;
  for (const enemy of world.enemies) {
    const length = distance(player, enemy);
    if (enemy.hp > 0 && length < nearest) {
      target = enemy;
      nearest = length;
    }
  }
  if (!target) return;
  const aim = Math.atan2(target.y - player.y, target.x - player.x);
  const shots = Math.min(player.projectiles, CONFIG.maxBullets - world.bullets.length);
  for (let i = 0; i < shots; i++) {
    const angle = aim + (i - (shots - 1) / 2) * CONFIG.weapon.spread;
    spawnBullet(world, angle);
  }
  if (shots > 0) emit({ type: 'shot' });
}

export function updateBullets(world, grid, dt, emit) {
  if (world.bullets.length === 0) return;
  grid.clear();
  for (const enemy of world.enemies) if (enemy.hp > 0) grid.insert(enemy);
  // Uma única coleção temporária por passo, reutilizada por todos os tiros.
  const candidates = new Set();
  for (const bullet of world.bullets) {
    if (bullet.life <= 0) continue;
    bullet.previousX = bullet.x;
    bullet.previousY = bullet.y;
    const start = { x: bullet.x, y: bullet.y };
    const travel = Math.min(dt, bullet.life);
    bullet.x += bullet.vx * travel;
    bullet.y += bullet.vy * travel;
    bullet.life -= dt;
    const radius = CONFIG.weapon.radius;
    grid.query(
      Math.min(start.x, bullet.x) - radius,
      Math.min(start.y, bullet.y) - radius,
      Math.max(start.x, bullet.x) + radius,
      Math.max(start.y, bullet.y) + radius,
      candidates,
    );
    const maxHits = 1 + Math.min(CONFIG.powers.maxRank, bullet.penetration ?? 0);
    for (let contact = 0; contact < maxHits; contact++) {
      let target = null,
        firstHit = Infinity;
      for (const enemy of candidates) {
        if (enemy.hp <= 0 || bullet.hitTargets?.has(enemy)) continue;
        const hit = segmentCircleHit(start, bullet, enemy, enemy.r + radius);
        if (hit !== null && hit < firstHit) {
          target = enemy;
          firstHit = hit;
        }
      }
      if (!target) break;
      target.hp -= bullet.damage;
      target.hit = 0.1;
      emit({
        type: 'hit',
        x: start.x + (bullet.x - start.x) * firstHit,
        y: start.y + (bullet.y - start.y) * firstHit,
      });
      if (!(bullet.penetration > 0)) {
        bullet.life = 0;
        break;
      }
      bullet.penetration--;
      bullet.hitTargets ??= new Set();
      bullet.hitTargets.add(target);
    }
  }
  world.bullets = world.bullets.filter((bullet) => bullet.life > 0);
}

export function resolveEnemies(world, emit) {
  const player = world.player;
  for (const enemy of world.enemies) {
    if (enemy.hp <= 0) {
      world.kills++;
      if (
        player.leech > 0 &&
        world.kills % (30 - player.leech * 5) === 0 &&
        player.hp < player.maxHp
      ) {
        player.hp++;
        emit({ type: 'healed', x: player.x, y: player.y });
      }
      world.gems.push({
        x: enemy.x,
        y: enemy.y,
        value: enemy.experience,
        pickupDelay: CONFIG.energy.dropDelay,
      });
      if (player.volatile > 0 && world.pendingExplosions.length < CONFIG.maxEnemies) {
        world.pendingExplosions.push({
          x: enemy.x,
          y: enemy.y,
          radius: 64 + player.volatile * 12,
          damage: player.damage * (0.75 + player.volatile * 0.25),
        });
      }
      emit({ type: 'kill', x: enemy.x, y: enemy.y, enemyType: enemy.type });
      continue;
    }
    const length = distance(player, enemy);
    if (length < enemy.r + player.r && player.invincible <= 0) {
      if (player.shieldReady) {
        player.shieldReady = false;
        player.shieldCooldown = 15 - player.shield * 3;
        emit({ type: 'shieldBreak', x: player.x, y: player.y });
      } else {
        player.hp = Math.max(0, player.hp - (enemy.contactDamage ?? 1));
        emit({ type: 'damaged', x: player.x, y: player.y });
      }
      player.invincible = 1.15;
      enemy.x -= ((player.x - enemy.x) / (length || 1)) * 45;
      enemy.y -= ((player.y - enemy.y) / (length || 1)) * 45;
      if (player.hp <= 0) return;
    }
  }
  world.enemies = world.enemies.filter((enemy) => enemy.hp > 0);
}
