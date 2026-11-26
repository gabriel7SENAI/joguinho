import {
  orbitStats,
  whipStats,
  teslaStats,
  mineStats,
  spearStats,
  chainStats,
} from '../content/weapons.js';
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
    const cos = Math.cos(angle),
      sin = Math.sin(angle);
    const x = player.x + cos * stats.radius,
      y = player.y + sin * stats.radius;
    const innerX = player.x + cos * stats.innerRadius,
      innerY = player.y + sin * stats.innerRadius;
    const tipX = player.x + cos * stats.outerRadius,
      tipY = player.y + sin * stats.outerRadius;
    if (!world.orbiters[i]) world.orbiters.push({ x, y, innerX, innerY, tipX, tipY, angle });
    const blade = world.orbiters[i];
    blade.previousX = blade.x;
    blade.previousY = blade.y;
    blade.previousInnerX = blade.innerX;
    blade.previousInnerY = blade.innerY;
    blade.previousTipX = blade.tipX;
    blade.previousTipY = blade.tipY;
    blade.x = x;
    blade.y = y;
    blade.angle = angle;
    blade.innerX = innerX;
    blade.innerY = innerY;
    blade.tipX = tipX;
    blade.tipY = tipY;
  }
  let hits = 0;
  for (const enemy of world.enemies) {
    enemy.orbitCooldown = Math.max(0, (enemy.orbitCooldown ?? 0) - dt);
  }
  let impacts = 0;
  for (const blade of world.orbiters) {
    const inner = { x: blade.innerX, y: blade.innerY },
      tip = { x: blade.tipX, y: blade.tipY };
    const previousInner = { x: blade.previousInnerX, y: blade.previousInnerY };
    const previousTip = { x: blade.previousTipX, y: blade.previousTipY };
    for (const enemy of world.enemies) {
      if (enemy.hp <= 0 || enemy.orbitCooldown > 0) continue;
      const dx = enemy.x - player.x,
        dy = enemy.y - player.y;
      if (
        dx * dx + dy * dy >
        (stats.outerRadius + enemy.r + stats.halfWidth + player.speed * dt * 4) ** 2
      )
        continue;
      const radius = enemy.r + stats.halfWidth;
      // Verifica a lâmina inteira e as bordas percorridas entre os passos.
      if (
        segmentCircleHit(inner, tip, enemy, radius) === null &&
        segmentCircleHit(previousInner, previousTip, enemy, radius) === null &&
        segmentCircleHit(previousTip, tip, enemy, radius) === null &&
        segmentCircleHit(previousInner, inner, enemy, radius) === null
      )
        continue;
      hitEnemy(world, enemy, stats.damage);
      enemy.orbitCooldown = stats.hitInterval;
      const length = Math.hypot(dx, dy) || 1;
      const knockback = stats.knockback * (enemy.elite ? 0.3 : 1);
      enemy.x = clamp(enemy.x + (dx / length) * knockback, 20, CONFIG.worldSize - 20);
      enemy.y = clamp(enemy.y + (dy / length) * knockback, 20, CONFIG.worldSize - 20);
      if (impacts < 4) {
        emit({ type: 'bladeImpact', x: enemy.x, y: enemy.y, angle: blade.angle });
        impacts++;
      }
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

function updateMines(world, dt, emit) {
  const player = world.player;
  if (player.mine <= 0) {
    world.mines.length = 0;
    return;
  }
  const stats = mineStats(player);
  const moved = Math.hypot(player.x - player.previousX, player.y - player.previousY) > 0.01;
  world.mineClock = Math.max(0, world.mineClock - dt);
  if (moved && world.mineClock === 0 && world.mines.length < stats.max) {
    const mine = { x: player.previousX, y: player.previousY, age: 0 };
    world.mines.push(mine);
    world.mineClock = stats.interval;
    emit({ type: 'minePlanted', x: mine.x, y: mine.y });
  }
  let alive = 0;
  for (const mine of world.mines) {
    mine.age += dt;
    const triggered =
      mine.age >= stats.armTime &&
      world.enemies.some(
        (enemy) =>
          enemy.hp > 0 &&
          Math.hypot(enemy.x - mine.x, enemy.y - mine.y) <= stats.trigger + enemy.r,
      );
    if (!triggered) {
      world.mines[alive++] = mine;
      continue;
    }
    for (const enemy of world.enemies) {
      if (
        enemy.hp > 0 &&
        Math.hypot(enemy.x - mine.x, enemy.y - mine.y) <= stats.radius + enemy.r
      ) {
        enemy.hp -= stats.damage;
        enemy.hit = 0.12;
      }
    }
    emit({ type: 'mineExplosion', x: mine.x, y: mine.y, radius: stats.radius });
  }
  world.mines.length = alive;
}

function updateSpear(world, dt, emit) {
  const player = world.player;
  if (player.spear <= 0) {
    world.spearCharge = 0;
    return;
  }
  world.spearClock = Math.max(0, world.spearClock - dt);
  if (world.spearClock > 0) {
    world.spearCharge = 0;
    return;
  }
  const stats = spearStats(player);
  let nearest = null,
    best = Infinity;
  for (const enemy of world.enemies) {
    if (enemy.hp <= 0) continue;
    const squared = (enemy.x - player.x) ** 2 + (enemy.y - player.y) ** 2;
    if (squared <= (stats.acquire + enemy.r) ** 2 && squared < best) {
      nearest = enemy;
      best = squared;
    }
  }
  if (!nearest) {
    world.spearCharge = 0;
    return;
  }
  world.spearCharge = Math.min(1, world.spearCharge + dt / stats.chargeTime);
  if (world.spearCharge < 1) return;
  world.spearCharge = 0;
  world.spearClock = stats.cooldown;
  const angle = Math.atan2(nearest.y - player.y, nearest.x - player.x);
  const start = { x: player.x, y: player.y };
  const end = {
    x: player.x + Math.cos(angle) * stats.range,
    y: player.y + Math.sin(angle) * stats.range,
  };
  for (const enemy of world.enemies) {
    if (
      enemy.hp > 0 &&
      segmentCircleHit(start, end, enemy, enemy.r + stats.halfWidth) !== null
    ) {
      enemy.hp -= stats.damage;
      enemy.hit = 0.12;
    }
  }
  emit({
    type: 'spear',
    x: start.x,
    y: start.y,
    endX: end.x,
    endY: end.y,
    angle,
    length: stats.range,
  });
}

function updateChain(world, dt, emit) {
  const player = world.player;
  if (player.chain <= 0) return;
  world.chainClock = Math.max(0, world.chainClock - dt);
  if (world.chainClock > 0) return;
  const stats = chainStats(player);
  const hit = new Set();
  const points = [{ x: player.x, y: player.y }];
  let origin = points[0];
  for (let i = 0; i < stats.targets; i++) {
    const range = i === 0 ? stats.acquire : stats.jump;
    let nearest = null,
      best = Infinity;
    for (const enemy of world.enemies) {
      if (enemy.hp <= 0 || hit.has(enemy)) continue;
      const squared = (enemy.x - origin.x) ** 2 + (enemy.y - origin.y) ** 2;
      if (squared <= (range + enemy.r) ** 2 && squared < best) {
        nearest = enemy;
        best = squared;
      }
    }
    if (!nearest) break;
    hit.add(nearest);
    nearest.hp -= stats.damage * stats.falloff ** i;
    nearest.hit = 0.12;
    origin = { x: nearest.x, y: nearest.y };
    points.push(origin);
  }
  if (points.length > 1) {
    world.chainClock = stats.interval;
    emit({ type: 'chain', points });
  }
}

export function updateWeapons(world, dt, emit) {
  updateMines(world, dt, emit);
  updateSpear(world, dt, emit);
  updateChain(world, dt, emit);
  updateOrbit(world, dt, emit);
  updateWhip(world, dt, emit);
  updateTesla(world, dt, emit);
}
