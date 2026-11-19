import test from 'node:test';
import assert from 'node:assert/strict';
import { GameSession } from '../dist/js/core/session.js';
import { CONFIG, PHASE } from '../dist/js/core/config.js';
import { WEAPONS } from '../dist/js/content/weapons.js';
import { UPGRADES, chooseUpgrades } from '../dist/js/content/upgrades.js';
import { createEnemy } from '../dist/js/content/enemies.js';
import { moveEnemies } from '../dist/js/systems/movement.js';
import { Effects } from '../dist/js/rendering/effects.js';

function setup(weapon = 'blaster') {
  const game = new GameSession({ random: () => 0.5 });
  game.start(weapon);
  game.world.spawnClock = 1000;
  return game;
}
function addEnemy(world, x, y) {
  const enemy = createEnemy('normal', x, y);
  enemy.hp = 100;
  enemy.speed = 0;
  world.enemies.push(enemy);
  return enemy;
}
const upgrade = (id, player) => UPGRADES.find((item) => item.id === id).apply(player);

test('quatro armas iniciais válidas; alternativas iniciam sem tiros nem Supernova', () => {
  for (const weapon of Object.values(WEAPONS)) {
    const game = setup(weapon.id),
      world = game.world;
    assert.equal(world.player[weapon.stat], 1);
    for (const other of Object.values(WEAPONS))
      if (other.id !== weapon.id) assert.equal(world.player[other.stat], 0);
    addEnemy(world, 1200, 1100);
    game.update(CONFIG.step);
    assert.equal(world.initialWeapon, weapon.id);
    if (weapon.id !== 'blaster') {
      assert.equal(world.bullets.length, 0);
      assert.equal(world.player.nova, 0);
    }
  }
  const game = setup();
  const world = game.world;
  assert.equal(game.start('arma-inexistente'), false);
  assert.equal(game.start('__proto__'), false);
  assert.equal(game.world, world);
});

test('lâminas causam dano por contato, têm cooldown e ficam limitadas a três', () => {
  const game = setup('orbit'),
    world = game.world;
  const enemy = addEnemy(world, 1164, 1100);
  game.update(CONFIG.step);
  assert(enemy.hp < 100);
  const hp = enemy.hp;
  game.update(CONFIG.step);
  assert.equal(enemy.hp, hp);
  upgrade('weapon-orbit', world.player);
  upgrade('weapon-orbit', world.player);
  game.update(CONFIG.step);
  assert.equal(world.orbiters.length, 3);
  assert.equal(world.bullets.length, 0);
});

test('chicote acerta o arco à frente e não atinge quem está atrás ou ao lado', () => {
  const game = setup('whip'),
    world = game.world;
  const front = addEnemy(world, 1200, 1100),
    back = addEnemy(world, 1000, 1100),
    side = addEnemy(world, 1100, 1220);
  game.update(CONFIG.step);
  assert(front.hp < 100);
  assert.equal(back.hp, 100);
  assert.equal(side.hp, 100);
  const hp = front.hp;
  game.update(CONFIG.step);
  assert.equal(front.hp, hp);
  assert(game.drainEvents().some((event) => event.type === 'whip'));
});

test('Pulso Tesla atinge ao redor, empurra, respeita alcance e não repete a cada passo', () => {
  const game = setup('tesla'),
    world = game.world;
  const near = addEnemy(world, 1190, 1100),
    far = addEnemy(world, 1400, 1100);
  game.update(CONFIG.step);
  assert(near.hp < 100);
  assert(near.x > 1190);
  assert.equal(far.hp, 100);
  const hp = near.hp;
  game.update(CONFIG.step);
  assert.equal(near.hp, hp);
  assert.equal(world.bullets.length, 0);
});

test('alcance torna golpe distante possível; congelamento reduz movimento e expira', () => {
  const game = setup('whip'),
    world = game.world,
    player = world.player;
  const enemy = addEnemy(world, 1290, 1100);
  enemy.speed = 60;
  game.update(CONFIG.step);
  assert.equal(enemy.hp, 100);
  upgrade('reach', player);
  upgrade('reach', player);
  upgrade('frost', player);
  world.weaponTimers.whip = 0;
  game.update(CONFIG.step);
  assert(enemy.hp < 100);
  assert(enemy.slowTime > 0);
  const x = enemy.x;
  moveEnemies(world, 0.1);
  assert(x - enemy.x < 6);
  moveEnemies(world, 2);
  assert.equal(enemy.slowTime, 0);
  assert.equal(enemy.speed, 60);
});

test('escudo bloqueia uma colisão e recarrega apenas com a partida em andamento', () => {
  const game = setup(),
    world = game.world,
    player = world.player;
  world.shotClock = 1000;
  player.hp = 2;
  player.invincible = 0;
  upgrade('shield', player);
  addEnemy(world, player.x, player.y);
  game.update(CONFIG.step);
  assert.equal(player.hp, 2);
  assert.equal(player.shieldReady, false);
  const cooldown = player.shieldCooldown;
  game.pause();
  game.update(20);
  assert.equal(player.shieldCooldown, cooldown);
  game.resume();
  world.enemies = [];
  for (let i = 0; i < 121; i++) game.update(0.1);
  assert.equal(player.shieldReady, true);
  assert.equal(player.hp, 2);
});

test('vampirismo cura por eliminações sem ultrapassar a vida máxima', () => {
  const game = setup(),
    world = game.world;
  world.shotClock = 1000;
  upgrade('leech', world.player);
  world.player.hp = 1;
  world.enemies = Array.from({ length: 25 }, () => {
    const enemy = createEnemy('normal', 1400, 1100);
    enemy.hp = 0;
    return enemy;
  });
  game.update(CONFIG.step);
  assert.equal(world.kills, 25);
  assert.equal(world.player.hp, 2);
  world.player.hp = world.player.maxHp;
  world.enemies = Array.from({ length: 25 }, () => {
    const enemy = createEnemy('normal', 1400, 1100);
    enemy.hp = 0;
    return enemy;
  });
  game.update(CONFIG.step);
  assert.equal(world.player.hp, world.player.maxHp);
});

test('armas podem combinar; jogador de disparador recebe alternativa nas cartas', () => {
  for (const random of [() => 0, () => 0.5, () => 0.9999]) {
    const player = { ...CONFIG.player };
    const choices = chooseUpgrades(player, random);
    assert.equal(new Set(choices).size, 3);
    assert(choices.some((id) => UPGRADES.find((item) => item.id === id).kind === 'weapon'));
    assert(choices.some((id) => UPGRADES.find((item) => item.id === id).kind === 'power'));
  }
  const game = setup('orbit');
  upgrade('weapon-blaster', game.world.player);
  addEnemy(game.world, 1400, 1100);
  game.update(CONFIG.step);
  assert(game.world.bullets.length > 0);
  assert.equal(game.world.orbiters.length, 1);
});

test('armas e passivas respeitam níveis, pré-requisitos e limites de efeitos', () => {
  const game = setup('whip'),
    player = game.world.player;
  const meleeOnly = UPGRADES.find((item) => item.id === 'frost');
  assert.equal(meleeOnly.available({ ...CONFIG.player }), false);
  assert.equal(meleeOnly.available(player), true);
  assert.equal(UPGRADES.find((item) => item.id === 'fire-rate').available(player), false);
  for (const item of UPGRADES.filter((item) => item.kind === 'weapon' || item.kind === 'passive')) {
    for (let i = 0; i < 3; i++) item.apply(player);
    assert.equal(player[item.stat], 3);
    assert.equal(item.available(player), false);
  }
  const effects = new Effects();
  for (let i = 0; i < 200; i++)
    effects.handle({ type: 'whip', x: 0, y: 0, radius: 200, angle: 0, halfArc: 1 });
  assert.equal(effects.arcs.length, CONFIG.graphics.maxWeaponEffects);
  effects.update(1, player);
  assert.equal(effects.arcs.length, 0);
  game.start('whip');
  assert.equal(game.world.player.frost, 0);
  assert.equal(game.world.player.shield, 0);
  assert.equal(game.world.orbiters.length, 0);
  assert.equal(game.world.phase, PHASE.PLAYING);
});

test('Overdrive aumenta a frequência dos golpes sem criar projéteis', () => {
  function countAttacks(upgraded) {
    const game = setup('whip');
    const target = addEnemy(game.world, 1200, 1100);
    target.hp = Infinity;
    if (upgraded) for (let i = 0; i < 3; i++) upgrade('overdrive', game.world.player);
    for (let i = 0; i < 360; i++) game.update(CONFIG.step);
    assert.equal(game.world.bullets.length, 0);
    return game.drainEvents().filter((event) => event.type === 'whip').length;
  }
  assert(countAttacks(true) > countAttacks(false) * 1.5);
});

test('chicote e Tesla guardam a recarga e atacam assim que o alvo entra no alcance', () => {
  for (const weapon of ['whip', 'tesla']) {
    const game = setup(weapon);
    for (let i = 0; i < 180; i++) game.update(CONFIG.step);
    assert.equal(game.world.weaponTimers[weapon], 0);
    assert(!game.drainEvents().some((event) => event.type === weapon));
    const target = addEnemy(game.world, 1200, 1100);
    game.update(CONFIG.step);
    assert(target.hp < 100);
    assert(game.world.weaponTimers[weapon] > 0);
    const hp = target.hp;
    game.update(CONFIG.step);
    assert.equal(target.hp, hp);
  }
});

test('chicote reconhece inimigo cuja borda já está no alcance', () => {
  const game = setup('whip');
  const target = addEnemy(game.world, 1255, 1100);
  game.update(CONFIG.step);
  assert(target.hp < 100);
});
