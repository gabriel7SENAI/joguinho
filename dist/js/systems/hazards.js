import { CONFIG } from '../core/config.js';
import { damagePlayer } from './player-damage.js';

function markGround(world, source, damage, emit) {
  if (world.hazards.length >= CONFIG.hazards.maxActive) return false;
  world.hazards.push({
    x: world.player.x,
    y: world.player.y,
    radius: CONFIG.hazards.radius,
    age: 0,
    delay: CONFIG.hazards.telegraph,
    damage,
    detonated: false,
    source,
  });
  emit({ type: 'groundWarning', source });
  return true;
}

export function updateHazards(world, dt, emit) {
  const player = world.player;
  advanceHazards(world, dt, emit);
  if (player.hp <= 0) return;
  // Acumula deslocamento em relação a um ponto; ruído mínimo no analógico não conta.
  const dx = player.x - world.idleAnchor.x,
    dy = player.y - world.idleAnchor.y;
  if (dx * dx + dy * dy > CONFIG.hazards.idleMovement ** 2) {
    world.idleAnchor.x = player.x;
    world.idleAnchor.y = player.y;
    world.idleTime = 0;
    world.idleStrikeClock = 0;
  } else world.idleTime += dt;

  world.idleStrikeClock = Math.max(0, world.idleStrikeClock - dt);
  if (
    world.elapsed >= CONFIG.hazards.arenaStart &&
    world.idleTime >= CONFIG.hazards.idleDelay &&
    world.idleStrikeClock === 0
  ) {
    if (markGround(world, 'arena', CONFIG.hazards.arenaDamage, emit)) {
      world.idleStrikeClock = CONFIG.hazards.idleInterval;
    }
  }

  for (const enemy of world.enemies) {
    if (!enemy.elite || enemy.hp <= 0) continue;
    enemy.spellClock = Math.max(0, enemy.spellClock - dt);
    if (enemy.spellClock > 0) continue;
    const ex = enemy.x - player.x,
      ey = enemy.y - player.y;
    if (ex * ex + ey * ey > CONFIG.hazards.eliteRange ** 2) continue;
    if (markGround(world, 'elite', CONFIG.hazards.eliteDamage, emit))
      enemy.spellClock = CONFIG.hazards.eliteInterval;
  }
}

function advanceHazards(world, dt, emit) {
  const player = world.player;
  let active = 0;
  for (const hazard of world.hazards) {
    hazard.age += dt;
    if (!hazard.detonated && hazard.age >= hazard.delay) {
      hazard.detonated = true;
      const hx = player.x - hazard.x,
        hy = player.y - hazard.y;
      if (hx * hx + hy * hy <= (hazard.radius + player.r) ** 2)
        damagePlayer(world, hazard.damage, emit);
      emit({ type: 'groundBlast', x: hazard.x, y: hazard.y });
    }
    if (hazard.age < hazard.delay + CONFIG.hazards.flashDuration) world.hazards[active++] = hazard;
  }
  world.hazards.length = active;
}
