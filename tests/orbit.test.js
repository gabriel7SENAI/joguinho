import test from 'node:test';
import assert from 'node:assert/strict';
import { GameSession } from '../dist/js/core/session.js';
import { CONFIG } from '../dist/js/core/config.js';
import { createEnemy } from '../dist/js/content/enemies.js';
import { orbitStats } from '../dist/js/content/weapons.js';
import { Effects } from '../dist/js/rendering/effects.js';

function setup() {
  const game = new GameSession();
  game.start('orbit');
  game.world.spawnClock = 1000;
  return game;
}

test('duas espadas iniciais cortam pela haste e protegem regiões próximas dos dois lados', () => {
  const game = setup(),
    world = game.world;
  world.player.invincible = 0;
  world.enemies = [28, -28].map((offset) => {
    const enemy = createEnemy('normal', world.player.x + offset, world.player.y);
    enemy.hp = 1;
    enemy.speed = 0;
    return enemy;
  });
  game.update(CONFIG.step);
  assert.equal(world.orbiters.length, 2);
  assert.equal(world.kills, 2);
  assert.equal(world.player.hp, CONFIG.player.hp);
});

test('espadas acertam de acordo com o giro e não viram dano instantâneo em círculo', () => {
  const game = setup(),
    world = game.world;
  const enemy = createEnemy('normal', world.player.x, world.player.y + 80);
  enemy.hp = 100;
  enemy.speed = 0;
  world.enemies.push(enemy);
  game.update(CONFIG.step);
  assert.equal(enemy.hp, 100);
  for (let i = 0; i < 30; i++) game.update(CONFIG.step);
  assert(enemy.hp < 100);
});

test('evoluir melhora a espada mantendo no máximo três objetos persistentes', () => {
  const game = setup(),
    base = orbitStats(game.world.player);
  game.world.player.orbit = 3;
  const upgraded = orbitStats(game.world.player);
  assert(upgraded.damage > base.damage);
  assert(upgraded.speed > base.speed);
  assert(upgraded.bladeLength > base.bladeLength);
  assert.equal(upgraded.count, 3);
  game.update(CONFIG.step);
  assert.equal(game.world.orbiters.length, 3);
  assert.equal(game.world.bullets.length, 0);
});

test('impactos em massa das espadas preservam espaço para mostrar o chicote', () => {
  const effects = new Effects();
  for (let i = 0; i < 200; i++) effects.handle({ type: 'bladeImpact', x: 0, y: 0, angle: 0 });
  effects.handle({ type: 'whip', x: 0, y: 0, angle: 0, radius: 145, halfArc: 1 });
  assert(effects.arcs.some((arc) => arc.type === 'whip'));
  assert(effects.arcs.length <= CONFIG.graphics.maxWeaponEffects);
});
