import test from 'node:test';
import assert from 'node:assert/strict';
import { GameSession } from '../dist/js/core/session.js';
import { CONFIG, PHASE } from '../dist/js/core/config.js';
import { createElite } from '../dist/js/content/enemies.js';
import { updateHazards } from '../dist/js/systems/hazards.js';
import { moveEnemies } from '../dist/js/systems/movement.js';

function setup() {
  const game = new GameSession({ random: () => 0.5 });
  game.start();
  game.world.spawnClock = 1000;
  game.world.shotClock = 1000;
  game.world.player.invincible = 0;
  return game;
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
