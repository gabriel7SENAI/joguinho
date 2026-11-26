import test from 'node:test';
import assert from 'node:assert/strict';
import { GameSession } from '../dist/js/core/session.js';
import { CONFIG, PHASE } from '../dist/js/core/config.js';
import { missionComplete } from '../dist/js/core/mission.js';
import { createElite } from '../dist/js/content/enemies.js';
import { updateHazards } from '../dist/js/systems/hazards.js';
import { moveEnemies, movePlayer } from '../dist/js/systems/movement.js';

function setup() {
  const game = new GameSession({ random: () => 0.5 });
  game.start();
  game.world.spawnClock = 1000;
  game.world.shotClock = 1000;
  game.world.player.invincible = 0;
  return game;
}

function seededRandom(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

const upgradePriority = [
  'repair',
  'shield',
  'leech',
  'damage',
  'multishot',
  'fire-rate',
  'weapon-orbit',
  'weapon-whip',
  'weapon-tesla',
  'weapon-mine',
  'weapon-spear',
  'weapon-chain',
  'magnet',
  'nova',
  'volatile',
  'piercing',
  'reach',
  'overdrive',
  'frost',
  'speed',
  'plasma-dash',
];

function activeInput(world) {
  const player = world.player,
    center = CONFIG.worldSize / 2;
  let x = -(player.y - center),
    y = player.x - center;
  const distance = Math.hypot(x, y) || 1;
  const correction = (250 - distance) * 0.8;
  x = x / distance + ((player.x - center) / distance) * correction;
  y = y / distance + ((player.y - center) / distance) * correction;
  let danger = 0;
  for (const enemy of world.enemies) {
    const dx = player.x - enemy.x,
      dy = player.y - enemy.y,
      length = Math.hypot(dx, dy) || 1;
    const range = enemy.elite ? 150 : 105;
    if (length < range) {
      const force = ((range - length) / range) * 5;
      x += (dx / length) * force;
      y += (dy / length) * force;
      if (length < 65) danger = Math.max(danger, 1 - length / 65);
    }
  }
  for (const hazard of world.hazards) {
    const dx = player.x - hazard.x,
      dy = player.y - hazard.y,
      length = Math.hypot(dx, dy) || 1;
    const range = hazard.radius + 85;
    if (length < range) {
      const force = ((range - length) / range) * 12;
      x += (dx / length) * force;
      y += (dy / length) * force;
      danger = Math.max(danger, 1 - length / (hazard.radius + 45));
    }
  }
  let nearestGem = null,
    gemDistance = 260;
  for (const gem of world.gems) {
    const distance = Math.hypot(player.x - gem.x, player.y - gem.y);
    if (distance < gemDistance) {
      nearestGem = gem;
      gemDistance = distance;
    }
  }
  if (nearestGem && danger < 0.2) {
    x += ((nearestGem.x - player.x) / (gemDistance || 1)) * 1.5;
    y += ((nearestGem.y - player.y) / (gemDistance || 1)) * 1.5;
  }
  const edge = 180;
  if (player.x < edge) x += ((edge - player.x) / edge) * 8;
  if (player.x > CONFIG.worldSize - edge)
    x -= ((player.x - (CONFIG.worldSize - edge)) / edge) * 8;
  if (player.y < edge) y += ((edge - player.y) / edge) * 8;
  if (player.y > CONFIG.worldSize - edge)
    y -= ((player.y - (CONFIG.worldSize - edge)) / edge) * 8;
  const length = Math.hypot(x, y) || 1;
  return { input: { x: x / length, y: y / length }, danger };
}

function simulateNaturalMatch(weapon, seed, mode) {
  const game = new GameSession({ random: seededRandom(seed) });
  game.start(weapon);
  let dashDirection = 1;
  for (let step = 0; step <= CONFIG.duration * 60 && game.world.phase === PHASE.PLAYING; step++) {
    let input = { x: 0, y: 0 };
    if (mode === 'micro') {
      const phase = step % 60;
      input = phase < 5 ? { x: 1, y: 0 } : phase < 10 ? { x: -1, y: 0 } : input;
    } else if (mode === 'dash') {
      if (step > 0 && game.world.player.dash <= 0) {
        dashDirection *= -1;
        game.dash();
      }
      if (game.world.player.dashTime > 0) input = { x: dashDirection, y: 0 };
    } else if (mode === 'active') {
      const movement = activeInput(game.world);
      input = movement.input;
      if (movement.danger > 0.65 && game.world.player.dash <= 0) game.dash();
    }
    game.update(CONFIG.step, input, { width: 390, height: 844 });
    game.drainEvents();
    while (game.world.phase === PHASE.UPGRADE) {
      const id =
        upgradePriority.find((upgrade) => game.world.choices.includes(upgrade)) ??
        game.world.choices[0];
      game.selectUpgrade(id);
      game.drainEvents();
    }
  }
  return game.world.result;
}

test('somente sobreviver ou cumprir apenas um objetivo não concede vitória', () => {
  for (const [kills, elites] of [
    [0, 0],
    [CONFIG.mission.kills, 0],
    [0, CONFIG.mission.elites],
  ]) {
    const game = setup();
    game.world.elapsed = CONFIG.duration - 0.001;
    game.world.kills = kills;
    game.world.eliteKills = elites;
    game.update(CONFIG.step, { x: 1, y: 0 });
    assert.equal(game.world.result.won, false);
    assert.equal(game.world.result.reason, 'objectives');
  }
  const game = setup();
  game.world.elapsed = CONFIG.duration - 0.001;
  game.world.kills = CONFIG.mission.kills;
  game.world.eliteKills = CONFIG.mission.elites;
  game.update(CONFIG.step);
  assert.equal(game.world.result.won, true);
});

test('missão exige 250 eliminações e quatro elites após os cinco minutos', () => {
  const world = { elapsed: 300, kills: 249, eliteKills: 4 };
  assert.equal(missionComplete(world), false);
  world.kills = 250;
  world.eliteKills = 3;
  assert.equal(missionComplete(world), false);
  world.eliteKills = 4;
  assert.equal(missionComplete(world), true);
});

test('área avisa antes de causar dano, fica fixa e permite esquiva', () => {
  const game = setup(),
    world = game.world;
  world.elapsed = 30;
  world.idleTime = 3;
  updateHazards(world, CONFIG.step, () => {});
  assert.equal(world.hazards.length, 1);
  assert.equal(world.player.hp, 5);
  const hazard = world.hazards[0],
    x = hazard.x,
    y = hazard.y;
  updateHazards(world, 0.8, () => {});
  assert.equal(world.player.hp, 5);
  assert.equal(hazard.detonated, false);
  world.player.x += 200;
  updateHazards(world, 0.21, () => {});
  assert.equal(hazard.x, x);
  assert.equal(hazard.y, y);
  assert.equal(hazard.detonated, true);
  assert.equal(world.player.hp, 5, 'sair do círculo evita dano');
});

test('microMovimento de ida e volta não evita a pressão da arena', () => {
  const game = setup(),
    world = game.world;
  world.elapsed = CONFIG.hazards.arenaStart;
  for (let i = 0; i < 10 * 60 && world.player.hp > 0; i++) {
    const phase = i % 60;
    const input = phase < 5 ? { x: 1, y: 0 } : phase < 10 ? { x: -1, y: 0 } : { x: 0, y: 0 };
    world.elapsed += CONFIG.step;
    movePlayer(world, input, CONFIG.step);
    updateHazards(world, CONFIG.step, () => {});
  }
  assert(world.player.hp < CONFIG.player.hp, 'o jogador precisa se deslocar de forma sustentada');
});

test('usar apenas dash periodicamente não evita a pressão da arena', () => {
  const game = setup(),
    world = game.world;
  let direction = 1;
  world.elapsed = CONFIG.hazards.arenaStart;
  for (let i = 0; i < 10 * 60 && world.player.hp > 0; i++) {
    if (i > 0 && world.player.dash <= 0) {
      direction *= -1;
      game.dash();
    }
    const input = world.player.dashTime > 0 ? { x: direction, y: 0 } : { x: 0, y: 0 };
    world.elapsed += CONFIG.step;
    movePlayer(world, input, CONFIG.step);
    updateHazards(world, CONFIG.step, () => {});
  }
  assert(world.player.hp < CONFIG.player.hp, 'dash não substitui movimento contínuo');
});

test('espadas não bloqueiam ataque no chão; escudo e invulnerabilidade são respeitados', () => {
  const game = setup(),
    world = game.world;
  world.player.orbit = 3;
  world.elapsed = 30;
  world.idleTime = 3;
  updateHazards(world, CONFIG.step, () => {});
  updateHazards(world, 1, () => {});
  assert.equal(world.player.hp, 2);
  const fresh = () => ({
    x: world.player.x,
    y: world.player.y,
    radius: 54,
    age: 0,
    delay: 1,
    damage: 3,
    detonated: false,
    source: 'arena',
  });
  world.player.invincible = 0;
  world.player.shield = 3;
  world.player.shieldReady = true;
  world.hazards = [fresh(), fresh()];
  updateHazards(world, 1, () => {});
  assert.equal(world.player.hp, 2);
  assert.equal(world.player.shieldReady, false);
});

test('elite mantém distância e lança área que persiste após sua eliminação', () => {
  const game = setup(),
    world = game.world;
  const elite = createElite(world.player.x + 260, world.player.y, 90);
  elite.spellClock = 0;
  world.enemies.push(elite);
  const x = elite.x;
  moveEnemies(world, CONFIG.step);
  assert(Math.abs(elite.x - x) < 0.01, 'não avança diretamente contra as espadas nessa distância');
  updateHazards(world, CONFIG.step, () => {});
  assert.equal(world.hazards.length, 1);
  world.enemies = [];
  updateHazards(world, 1, () => {});
  assert.equal(world.player.hp, 3);
});

test('perigos têm limite e ficam congelados durante pausa e evolução', () => {
  const game = setup(),
    world = game.world;
  world.enemies = Array.from({ length: 50 }, () => {
    const enemy = createElite(1400, 1100);
    enemy.spellClock = 0;
    return enemy;
  });
  updateHazards(world, CONFIG.step, () => {});
  assert.equal(world.hazards.length, CONFIG.hazards.maxActive);
  game.pause();
  const snapshot = structuredClone(world.hazards);
  game.update(5);
  assert.deepEqual(world.hazards, snapshot);
  game.resume();
  world.player.xp = world.player.needed;
  game.offerUpgrade();
  game.update(5);
  assert.deepEqual(world.hazards, snapshot);
});

test('build forte de três espadas com escudo e vampirismo não vence ficando parada', () => {
  const game = new GameSession({ random: () => 0.5 });
  game.start('orbit');
  Object.assign(game.world.player, {
    orbit: 3,
    damage: 10,
    reach: 3,
    overdrive: 3,
    shield: 3,
    shieldReady: true,
    leech: 3,
    maxHp: 20,
    hp: 20,
    invincible: 0,
    needed: Infinity,
  });
  let blasts = 0;
  for (let i = 0; i < 90 * 60 && game.world.phase === PHASE.PLAYING; i++) {
    game.update(CONFIG.step);
    blasts += game.drainEvents().filter((event) => event.type === 'groundBlast').length;
  }
  assert(blasts > 0);
  assert.equal(game.world.phase, PHASE.ENDED);
  assert.equal(game.world.player.hp, 0);
  assert.equal(game.world.result.won, false);
  assert(game.world.elapsed < 90);
});

test('partidas naturais paradas, com microMovimento ou só dash não vencem com nenhuma arma', () => {
  for (const weapon of ['blaster', 'orbit', 'whip', 'tesla', 'mine', 'spear', 'chain']) {
    for (const mode of ['zero', 'micro', 'dash']) {
      for (let seed = 1; seed <= 3; seed++) {
        const result = simulateNaturalMatch(weapon, seed, mode);
        assert.equal(result?.won, false, `${weapon}/${mode}/${seed}`);
        assert.equal(result?.reason, 'defeated', `${weapon}/${mode}/${seed}`);
        assert(result.elapsed < CONFIG.duration, `${weapon}/${mode}/${seed}`);
      }
    }
  }
});

test('jogador que se move e desvia ainda consegue cumprir a missão', () => {
  for (const weapon of ['blaster', 'orbit', 'mine', 'spear', 'chain']) {
    const results = Array.from({ length: 10 }, (_, index) => index + 1).map((seed) => ({
      seed,
      result: simulateNaturalMatch(weapon, seed, 'active'),
    }));
    const winner = results.find(({ result }) => result?.won);
    assert(winner, `${weapon}: ${JSON.stringify(results)}`);
    assert(winner.result.kills >= CONFIG.mission.kills);
    assert(winner.result.eliteKills >= CONFIG.mission.elites);
  }
});

test('derrotar elite conta para ambos os objetivos uma única vez', () => {
  const game = setup(),
    world = game.world;
  const elite = createElite(1400, 1100, 90);
  elite.hp = 0;
  world.enemies.push(elite);
  game.update(CONFIG.step);
  assert.equal(world.kills, 1);
  assert.equal(world.eliteKills, 1);
  game.update(CONFIG.step);
  assert.equal(world.kills, 1);
  assert.equal(world.eliteKills, 1);
});
