import test from 'node:test';
import assert from 'node:assert/strict';
import { GameSession } from '../dist/js/core/session.js';
import { CONFIG, PHASE } from '../dist/js/core/config.js';
import { SpatialGrid } from '../dist/js/core/spatial-grid.js';
import { UPGRADES, chooseUpgrades } from '../dist/js/content/upgrades.js';
import { createEnemy } from '../dist/js/content/enemies.js';
import { updateBullets } from '../dist/js/systems/combat.js';
import { updatePowers } from '../dist/js/systems/powers.js';
import { Effects } from '../dist/js/rendering/effects.js';

function gameWithNoSpawns() {
  const game = new GameSession({ random: () => 0.5 });
  game.start();
  game.world.spawnClock = 1000;
  game.world.shotClock = 1000;
  return game;
}

test('perfurante acerta alvos em ordem e para no limite, mesmo no mesmo passo', () => {
  const enemies = [110, 90, 60, 30].map((x) => ({ x, y: 0, r: 5, hp: 10 }));
  const world = {
    enemies,
    bullets: [{ x: 0, y: 0, vx: 1000, vy: 0, life: 1, damage: 1, penetration: 2 }],
  };
  updateBullets(world, new SpatialGrid(24), 0.1, () => {});
  assert.deepEqual(
    enemies.map((e) => e.hp),
    [10, 9, 9, 9],
  );
  assert.equal(world.bullets.length, 0);
});

test('perfurante não repete dano enquanto permanece dentro do mesmo inimigo', () => {
  const first = { x: 0, y: 0, r: 5, hp: 10 };
  const world = {
    enemies: [first],
    bullets: [{ x: 0, y: 0, vx: 1, vy: 0, life: 1, damage: 1, penetration: 1 }],
  };
  const grid = new SpatialGrid(24);
  updateBullets(world, grid, 0.1, () => {});
  updateBullets(world, grid, 0.1, () => {});
  assert.equal(first.hp, 9);
  assert.equal(world.bullets.length, 1);
  const second = { x: 0.3, y: 0, r: 5, hp: 10 };
  world.enemies.push(second);
  updateBullets(world, grid, 0.1, () => {});
  assert.equal(first.hp, 9);
  assert.equal(second.hp, 9);
  assert.equal(world.bullets.length, 0);
});

test('supernova cria tiros ao redor, combina com perfuração e respeita cooldown e limite global', () => {
  const game = gameWithNoSpawns(),
    world = game.world;
  world.player.nova = 3;
  world.player.pierce = 2;
  game.update(CONFIG.step);
  assert.equal(world.bullets.length, 12);
  assert(world.bullets.every((b) => b.penetration === 2 && b.kind === 'radial'));
  assert(world.bullets.some((b) => b.vx > 0) && world.bullets.some((b) => b.vx < 0));
  assert(world.bullets.some((b) => b.vy > 0) && world.bullets.some((b) => b.vy < 0));
  game.update(CONFIG.step);
  assert.equal(world.bullets.length, 12);
  world.bullets = Array.from({ length: CONFIG.maxBullets - 1 }, () => ({}));
  world.radialClock = 0;
  updatePowers(world, CONFIG.step, () => {});
  assert.equal(world.bullets.length, CONFIG.maxBullets);
  game.pause();
  const cooldown = world.radialClock;
  game.update(2);
  assert.equal(world.radialClock, cooldown);
});

test('rastro de plasma causa dano uma vez por inimigo por arrancada', () => {
  const game = gameWithNoSpawns(),
    world = game.world,
    player = world.player;
  player.plasma = 1;
  player.damage = 2;
  const enemy = createEnemy('tank', player.x, player.y);
  enemy.hp = 100;
  enemy.speed = 0;
  world.enemies.push(enemy);
  assert.equal(game.dash(), true);
  assert(player.dash < CONFIG.dash.cooldown);
  game.update(CONFIG.step);
  assert.equal(enemy.hp, 94);
  game.update(CONFIG.step);
  assert.equal(enemy.hp, 94);
  enemy.x = player.x;
  enemy.y = player.y;
  player.dash = 0;
  game.dash();
  game.update(CONFIG.step);
  assert.equal(enemy.hp, 88);
});

test('explosões encadeiam em passos separados sem duplicar mortes ou energia', () => {
  const game = gameWithNoSpawns(),
    world = game.world;
  world.player.volatile = 1;
  world.player.damage = 5;
  world.enemies = [1350, 1400, 1450].map((x, i) => {
    const enemy = createEnemy('normal', x, 1100);
    enemy.speed = 0;
    enemy.hp = i === 0 ? 0 : 5;
    return enemy;
  });
  game.update(CONFIG.step);
  assert.equal(world.kills, 1);
  assert.equal(world.pendingExplosions.length, 1);
  game.update(CONFIG.step);
  assert.equal(world.kills, 2);
  game.update(CONFIG.step);
  assert.equal(world.kills, 3);
  game.update(CONFIG.step);
  assert.equal(world.kills, 3);
  assert.equal(world.gems.length, 3);
  assert.equal(world.pendingExplosions.length, 0);
});

test('cadeia limita trabalho por passo e efeitos visuais continuam limitados', () => {
  const game = gameWithNoSpawns(),
    world = game.world;
  world.pendingExplosions = Array.from({ length: 200 }, () => ({
    x: 0,
    y: 0,
    radius: 100,
    damage: 1,
  }));
  const events = [];
  updatePowers(world, CONFIG.step, (event) => events.push(event));
  assert.equal(events.length, CONFIG.powers.explosionBatch);
  assert.equal(world.pendingExplosions.length, 200 - CONFIG.powers.explosionBatch);
  const effects = new Effects();
  for (let i = 0; i < 200; i++) effects.handle({ type: 'explosion', x: 0, y: 0, radius: 100 });
  assert(effects.rings.length <= CONFIG.graphics.maxRings);
  assert(effects.particles.length <= CONFIG.graphics.maxParticles);
  effects.update(1, world.player);
  assert.equal(effects.rings.length, 0);
});

test('escolhas oferecem um poder disponível, respeitam três níveis e reiniciar limpa poderes', () => {
  const powers = UPGRADES.filter((item) => item.kind === 'power');
  for (const random of [() => 0, () => 0.5, () => 0.9999]) {
    const player = { ...CONFIG.player };
    const choices = chooseUpgrades(player, random);
    assert.equal(new Set(choices).size, 3);
    assert(choices.some((id) => powers.some((item) => item.id === id)));
    for (const power of powers) {
      for (let i = 0; i < 3; i++) power.apply(player);
      assert.equal(power.available(player), false);
      assert.equal(player[power.stat], 3);
    }
    assert(!chooseUpgrades(player, random).some((id) => powers.some((item) => item.id === id)));
  }
  const game = gameWithNoSpawns();
  game.world.player.nova = 3;
  game.start();
  assert.equal(game.world.player.nova, 0);
  assert.equal(game.world.phase, PHASE.PLAYING);
});
