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

test('todas as armas iniciais são válidas; alternativas iniciam sem tiros nem Supernova', () => {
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

test('minas, lança e corrente são armas iniciais válidas e exclusivas', () => {
  for (const id of ['mine', 'spear', 'chain']) {
    const game = setup(id),
      world = game.world;
    assert.equal(world.phase, PHASE.PLAYING, id);
    assert.equal(world.player[id], 1, id);
    assert.equal(world.player.blaster, 0, id);
    for (const other of ['mine', 'spear', 'chain'])
      if (other !== id) assert.equal(world.player[other], 0, `${id}/${other}`);
    assert.deepEqual(world.mines, []);
    assert.equal(world.spearCharge, 0);
    assert.equal(world.chainClock, 0);
  }
});

test('novas armas têm evolução própria até o nível três', () => {
  for (const id of ['mine', 'spear', 'chain']) {
    const upgrade = UPGRADES.find((item) => item.id === `weapon-${id}`);
    assert(upgrade, id);
    const player = { ...CONFIG.player };
    upgrade.apply(player);
    upgrade.apply(player);
    upgrade.apply(player);
    assert.equal(player[id], 3);
    assert.equal(upgrade.available(player), false);
  }
});

test('minas armam antes de causar dano e explodem em grupo por proximidade', () => {
  const game = setup('mine'),
    world = game.world;
  world.spawnClock = 1000;
  world.mineClock = 0;
  const enemies = [30, 42].map((offset) => {
    const enemy = createEnemy('normal', world.player.x + offset, world.player.y);
    enemy.hp = 100;
    enemy.speed = 0;
    return enemy;
  });
  world.enemies.push(...enemies);
  game.update(CONFIG.step, { x: 1, y: 0 });
  assert.equal(world.mines.length, 1);
  assert.equal(enemies[0].hp, 100);
  assert.equal(enemies[1].hp, 100);
  for (let i = 0; i < 45; i++) game.update(CONFIG.step);
  assert.equal(world.mines.length, 0);
  assert(enemies[0].hp < 100);
  assert(enemies[1].hp < 100);
  assert(game.drainEvents().some((event) => event.type === 'mineExplosion'));
});

test('mina nível um elimina um inimigo comum com uma explosão', () => {
  const game = setup('mine'),
    world = game.world,
    enemy = addEnemy(world, world.player.x + 30, world.player.y);
  enemy.hp = 3;
  game.update(CONFIG.step, { x: 1, y: 0 });
  for (let i = 0; i < 45; i++) game.update(CONFIG.step);
  assert.equal(world.mines.length, 0);
  assert.equal(world.enemies.length, 0);
  assert.equal(world.kills, 1);
});

test('minas só são plantadas durante movimento e respeitam o limite de seis', () => {
  const game = setup('mine'),
    world = game.world;
  world.spawnClock = 1000;
  world.mineClock = 0;
  game.update(CONFIG.step);
  assert.equal(world.mines.length, 0);
  game.update(CONFIG.step, { x: 1, y: 0 });
  assert.equal(world.mines.length, 1);
  world.player.mine = 3;
  world.mines = Array.from({ length: 6 }, () => ({
    x: world.player.x - 30,
    y: world.player.y,
    age: 1,
  }));
  world.mineClock = 0;
  game.update(CONFIG.step, { x: 1, y: 0 });
  assert.equal(world.mines.length, 6);
});

test('evoluir minas aumenta o dano da explosão', () => {
  const damageAtRank = (rank) => {
    const game = setup('mine'),
      world = game.world;
    world.spawnClock = 1000;
    world.mineClock = 0;
    world.player.mine = rank;
    const enemy = createEnemy('tank', world.player.x + 30, world.player.y);
    enemy.hp = 100;
    enemy.speed = 0;
    world.enemies.push(enemy);
    game.update(CONFIG.step, { x: 1, y: 0 });
    for (let i = 0; i < 45; i++) game.update(CONFIG.step);
    return 100 - enemy.hp;
  };
  assert(damageAtRank(3) > damageAtRank(1));
});

test('corrente salta entre inimigos próximos com dano decrescente', () => {
  const game = setup('chain'),
    world = game.world,
    enemies = [100, 220, 340].map((offset) => addEnemy(world, 1100 + offset, 1100));
  game.update(CONFIG.step);
  assert(enemies.every((enemy) => enemy.hp < 100));
  assert(100 - enemies[0].hp > 100 - enemies[1].hp);
  assert(100 - enemies[1].hp > 100 - enemies[2].hp);
  const event = game.drainEvents().find((item) => item.type === 'chain');
  assert.equal(event.points.length, 4);
  assert.equal(world.bullets.length, 0);
  const hp = enemies.map((enemy) => enemy.hp);
  game.update(CONFIG.step);
  assert.deepEqual(enemies.map((enemy) => enemy.hp), hp);
});

test('corrente ignora alvos distantes e não repete o mesmo inimigo', () => {
  const game = setup('chain'),
    world = game.world;
  for (let i = 0; i < 120; i++) game.update(CONFIG.step);
  assert.equal(world.chainClock, 0);
  assert(!game.drainEvents().some((event) => event.type === 'chain'));
  const target = addEnemy(world, 1200, 1100);
  game.update(CONFIG.step);
  assert(target.hp < 100);
  const event = game.drainEvents().find((item) => item.type === 'chain');
  assert.equal(event.points.length, 2);
});

test('evoluir corrente aumenta o dano e permite quatro alvos', () => {
  const measure = (rank) => {
    const game = setup('chain'),
      world = game.world,
      enemies = [100, 220, 340, 460].map((offset) => addEnemy(world, 1100 + offset, 1100));
    world.player.chain = rank;
    game.update(CONFIG.step);
    return {
      damage: 100 - enemies[0].hp,
      hits: enemies.filter((enemy) => enemy.hp < 100).length,
    };
  };
  const basic = measure(1),
    upgraded = measure(3);
  assert.equal(basic.hits, 3);
  assert.equal(upgraded.hits, 4);
  assert(upgraded.damage > basic.damage);
});

test('lança carrega sem dano e perfura todos os inimigos na linha', () => {
  const game = setup('spear'),
    world = game.world;
  const enemies = [80, 140, 200].map((offset) => addEnemy(world, 1100 + offset, 1100));
  game.update(CONFIG.step);
  assert(world.spearCharge > 0);
  assert.deepEqual(enemies.map((enemy) => enemy.hp), [100, 100, 100]);
  for (let i = 0; i < 90; i++) game.update(CONFIG.step);
  assert.equal(world.spearCharge, 0);
  assert(enemies.every((enemy) => enemy.hp < 100));
  assert.equal(new Set(enemies.map((enemy) => enemy.hp)).size, 1);
  assert.equal(world.bullets.length, 0);
  assert(game.drainEvents().some((event) => event.type === 'spear'));
  const hp = enemies[0].hp;
  game.update(CONFIG.step);
  assert.equal(enemies[0].hp, hp, 'recarga impede outro disparo imediato');
});

test('lança não carrega sem alvo e ignora inimigos fora do alcance', () => {
  for (const offset of [700]) {
    const game = setup('spear'),
      world = game.world,
      enemy = addEnemy(world, 1100 + offset, 1100);
    for (let i = 0; i < 120; i++) game.update(CONFIG.step);
    assert.equal(world.spearCharge, 0);
    assert.equal(enemy.hp, 100);
    assert(!game.drainEvents().some((event) => event.type === 'spear'));
  }
});

test('evoluir lança acelera a carga e aumenta o dano da linha', () => {
  const measure = (rank) => {
    const game = setup('spear'),
      world = game.world,
      enemy = addEnemy(world, 1220, 1100);
    world.player.spear = rank;
    for (let i = 0; i < 30; i++) game.update(CONFIG.step);
    const charge = world.spearCharge;
    for (let i = 0; i < 90; i++) game.update(CONFIG.step);
    return { charge, damage: 100 - enemy.hp };
  };
  const basic = measure(1),
    upgraded = measure(3);
  assert(upgraded.charge > basic.charge);
  assert(upgraded.damage > basic.damage);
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
  assert.equal(game.world.orbiters.length, 2);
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

test('lança, corrente e chicote compartilham o orçamento de efeitos de arma', () => {
  const effects = new Effects();
  for (let i = 0; i < 40; i++) {
    effects.handle({ type: 'spear', x: 0, y: 0, endX: 100, endY: 0 });
    effects.handle({
      type: 'chain',
      points: [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
      ],
    });
    effects.handle({ type: 'whip', x: 0, y: 0, radius: 100, angle: 0, halfArc: 1 });
  }
  assert.equal(
    effects.spears.length + effects.chains.length + effects.arcs.length,
    CONFIG.graphics.maxWeaponEffects,
  );
  effects.update(1, { dashTime: 0 });
  assert.equal(effects.spears.length + effects.chains.length + effects.arcs.length, 0);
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
