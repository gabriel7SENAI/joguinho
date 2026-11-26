import test from 'node:test';
import assert from 'node:assert/strict';
import { CanvasRenderer } from '../dist/js/rendering/canvas-renderer.js';
import { RenderQuality } from '../dist/js/rendering/quality.js';
import { GameSession } from '../dist/js/core/session.js';
import { CONFIG } from '../dist/js/core/config.js';
import { Effects } from '../dist/js/rendering/effects.js';
import { createEnemy, createElite } from '../dist/js/content/enemies.js';
import { orbitStats } from '../dist/js/content/weapons.js';
import { AudioService } from '../dist/js/platform/audio.js';
import {
  drawWeapons,
  drawWeaponEffects,
} from '../dist/js/rendering/weapon-renderer.js';
import { drawHazards } from '../dist/js/rendering/hazard-renderer.js';

function canvasFixture() {
  const calls = [],
    writes = [],
    gradient = { addColorStop() {} };
  let created = 0;
  function context(record = false) {
    return new Proxy(
      {},
      {
        get: (target, key) =>
          key in target
            ? target[key]
            : (...args) => {
                if (record) calls.push({ key, args });
                if (key === 'createRadialGradient') return gradient;
              },
        set: (target, key, value) => {
          target[key] = value;
          if (record) writes.push({ key, value });
          return true;
        },
      },
    );
  }
  const main = context(true);
  const canvas = {
    getContext: () => main,
    ownerDocument: {
      createElement() {
        created++;
        const ctx = context();
        return { getContext: () => ctx };
      },
    },
  };
  return { canvas, calls, writes, created: () => created };
}

test('arena usa sprites em cache, sem criar Canvas nem recalcular desfoque a cada quadro', () => {
  const fixture = canvasFixture(),
    renderer = new CanvasRenderer(fixture.canvas);
  renderer.resize(390, 844, 3);
  const count = fixture.created(),
    game = new GameSession();
  game.start();
  game.world.enemies = Array.from({ length: 200 }, (_, i) =>
    createEnemy('normal', 1000 + (i % 20), 1100),
  );
  game.world.gems = [{ x: 1100, y: 1200, value: 1 }];
  const effects = new Effects();
  renderer.render(game.world, effects, 1000);
  renderer.render(game.world, effects, 1016);
  assert.equal(fixture.created(), count, 'nenhuma imagem alocada durante a horda');
  assert(fixture.calls.filter((call) => call.key === 'drawImage').length >= 400);
  assert(
    !fixture.writes.some(({ key, value }) => key === 'shadowBlur' && value > 0),
    'desfoque só nas imagens pré-calculadas',
  );
  assert.equal(renderer.atlas.cache.size, 18, 'cache limitado às variantes visuais');
});

test('interpolação suaviza o desenho sem modificar posições da simulação', () => {
  const fixture = canvasFixture(),
    renderer = new CanvasRenderer(fixture.canvas);
  renderer.resize(390, 844, 1);
  const game = new GameSession();
  game.start();
  game.world.player.invincible = 0;
  game.world.player.previousX = 1000;
  game.world.player.previousY = 1100;
  game.world.player.x = 1010;
  game.world.player.y = 1100;
  const snapshot = structuredClone(game.world);
  renderer.render(game.world, new Effects(), 1000, 0.5);
  assert(
    fixture.calls.some(
      ({ key, args }) => key === 'translate' && args[0] === 1005 && args[1] === 1100,
    ),
  );
  assert.deepEqual(game.world, snapshot);
});

test('qualidade reduz resolução em quedas persistentes e recupera devagar', () => {
  const quality = new RenderQuality();
  let timestamp = 0;
  quality.observe(timestamp, true);
  for (let i = 0; i < 110; i++) {
    timestamp += 33;
    quality.observe(timestamp, true);
  }
  assert.equal(quality.level, 2);
  assert.equal(quality.scale, 0.65);
  for (let i = 0; i < 200; i++) {
    timestamp += 16;
    quality.observe(timestamp, true);
  }
  assert.equal(quality.level, 2, 'não alterna qualidade em poucos quadros bons');
  for (let i = 0; i < 700; i++) {
    timestamp += 16;
    quality.observe(timestamp, true);
  }
  assert(quality.level < 2);
  const before = quality.level;
  quality.observe(timestamp + 60000, false);
  quality.observe(timestamp + 120000, true);
  assert.equal(quality.level, before, 'pausas longas não contam como queda de FPS');
});

test('qualidade baixa corta apenas efeitos; regras e limites da horda são preservados', () => {
  const fixture = canvasFixture(),
    renderer = new CanvasRenderer(fixture.canvas);
  renderer.resize(390, 844, 3);
  const initialPixels = fixture.canvas.width * fixture.canvas.height;
  const game = new GameSession();
  game.start();
  const snapshot = structuredClone(game.world);
  const effects = new Effects();
  for (let i = 0; i < 120; i++) renderer.render(game.world, effects, i * 33);
  assert(fixture.canvas.width * fixture.canvas.height < initialPixels);
  assert.deepEqual(game.world, snapshot);
  assert.equal(CONFIG.maxEnemies, 200);
  effects.burst(0, 0, '#fff', CONFIG.graphics.maxParticles);
  effects.setQuality(2);
  assert(effects.particles.length <= CONFIG.graphics.maxParticles * 0.3);
});

test('personagem e inimigos mantêm brilho, contorno e núcleo vetorial na qualidade baixa', () => {
  const fixture = canvasFixture(),
    renderer = new CanvasRenderer(fixture.canvas);
  renderer.resize(390, 844, 3);
  const game = new GameSession();
  game.start();
  game.world.player.invincible = 0;
  game.world.enemies = [
    createEnemy('normal', 1150, 1100),
    createEnemy('fast', 1100, 1150),
    createEnemy('tank', 1050, 1100),
  ];
  const effects = new Effects();
  for (let i = 0; i < 120; i++) renderer.render(game.world, effects, i * 33);
  assert.equal(renderer.quality.level, 2);
  assert(renderer.viewport.dpr >= 1, 'resolução não fica abaixo do tamanho CSS no celular');
  fixture.calls.length = 0;
  renderer.render(game.world, effects, 4000);
  assert(
    fixture.calls.some(({ key }) => key === 'arc'),
    'centro do personagem preservado',
  );
  assert(
    fixture.calls.filter(({ key }) => key === 'fillRect').length >= 4,
    'núcleos dos três inimigos preservados',
  );
  const actorSprites = fixture.calls
    .filter(({ key }) => key === 'drawImage')
    .map(({ args }) => args[0]);
  assert(actorSprites.includes(renderer.atlas.player(true).canvas));
  for (const type of ['normal', 'fast', 'tank'])
    assert(actorSprites.includes(renderer.atlas.enemy(type, false, true).canvas));
  assert(!fixture.writes.some(({ key, value }) => key === 'shadowBlur' && value > 0));
});

test('coleta em massa limita vozes de áudio e libera nós ao terminar', () => {
  let created = 0;
  const oscillators = [];
  const parameter = { setValueAtTime() {}, exponentialRampToValueAtTime() {} };
  const context = {
    currentTime: 0,
    state: 'running',
    destination: {},
    createOscillator() {
      created++;
      const oscillator = {
        frequency: parameter,
        connect() {},
        disconnect() {},
        start() {},
        stop() {},
      };
      oscillators.push(oscillator);
      return oscillator;
    },
    createGain: () => ({ gain: parameter, connect() {}, disconnect() {} }),
    close: () => Promise.resolve(),
  };
  const audio = new AudioService(() => context);
  audio.toggle();
  for (let i = 0; i < 700; i++) audio.handle({ type: 'energy' });
  assert.equal(created, 2, 'um som de ativação e um de coleta');
  for (let i = 0; i < 100; i++) audio.play(440);
  assert.equal(created, 8);
  assert.equal(audio.activeVoices.size, 8);
  for (const oscillator of oscillators) oscillator.onended();
  assert.equal(audio.activeVoices.size, 0);
  audio.dispose();
});

test('novas armas têm desenho próprio e o escudo aparece sem alterar a simulação', () => {
  const fixture = canvasFixture(),
    renderer = new CanvasRenderer(fixture.canvas);
  renderer.resize(390, 844, 1);
  const game = new GameSession();
  game.start('orbit');
  game.world.player.whip = 1;
  game.world.player.tesla = 1;
  game.world.player.shield = 1;
  game.world.player.shieldReady = true;
  game.world.spawnClock = 1000;
  const enemy = createEnemy('normal', 1200, 1100);
  enemy.hp = 100;
  enemy.speed = 0;
  game.world.enemies.push(enemy);
  game.update(CONFIG.step);
  const effects = new Effects();
  for (const event of game.drainEvents()) effects.handle(event);
  const snapshot = structuredClone(game.world);
  renderer.render(game.world, effects, 1000);
  assert(
    fixture.calls.some(({ key, args }) => key === 'arc' && args[2] === 23),
    'escudo',
  );
  assert(
    fixture.calls.some(
      ({ key, args }) =>
        key === 'lineTo' &&
        args[0] === orbitStats(game.world.player).bladeLength / 2 &&
        args[1] === 0,
    ),
    'lâmina',
  );
  assert(
    fixture.calls.some(
      ({ key, args }) =>
        key === 'arc' && args[2] === effects.arcs.find((arc) => arc.type === 'whip').radius,
    ),
    'chicote',
  );
  assert(
    effects.rings.some((ring) => ring.color === '#80c6ff'),
    'pulso elétrico',
  );
  assert.deepEqual(game.world, snapshot);
});

test('corrente desenha todos os saltos entre os inimigos', () => {
  const fixture = canvasFixture(),
    renderer = new CanvasRenderer(fixture.canvas),
    game = new GameSession(),
    effects = new Effects();
  renderer.resize(390, 844, 1);
  game.start('chain');
  effects.handle({
    type: 'chain',
    points: [
      { x: 1100, y: 1100 },
      { x: 1200, y: 1100 },
      { x: 1320, y: 1100 },
    ],
  });
  assert(Array.isArray(effects.chains));
  assert.equal(effects.chains.length, 1);
  renderer.render(game.world, effects, 1000);
  for (const [x, y] of [
    [1200, 1100],
    [1320, 1100],
  ])
    assert(fixture.calls.some(({ key, args }) => key === 'lineTo' && args[0] === x && args[1] === y));
});

test('lança mostra carregamento e dispara uma linha perfurante', () => {
  const fixture = canvasFixture(),
    renderer = new CanvasRenderer(fixture.canvas),
    game = new GameSession(),
    effects = new Effects();
  renderer.resize(390, 844, 1);
  game.start('spear');
  game.world.spearCharge = 0.5;
  renderer.render(game.world, effects, 1000);
  assert(fixture.calls.some(({ key, args }) => key === 'arc' && args[2] === 28));
  effects.handle({
    type: 'spear',
    x: 1100,
    y: 1100,
    endX: 1400,
    endY: 1100,
    angle: 0,
    length: 300,
  });
  assert.equal(effects.spears.length, 1);
  renderer.render(game.world, effects, 1016);
  assert(
    fixture.calls.some(
      ({ key, args }) => key === 'moveTo' && args[0] === 1100 && args[1] === 1100,
    ),
  );
  assert(
    fixture.calls.some(
      ({ key, args }) => key === 'lineTo' && args[0] === 1400 && args[1] === 1100,
    ),
  );
});

test('minas têm desenho e explosão próprios', () => {
  const fixture = canvasFixture(),
    renderer = new CanvasRenderer(fixture.canvas);
  renderer.resize(390, 844, 1);
  const game = new GameSession();
  game.start('mine');
  game.world.mines.push({ x: game.world.player.x + 30, y: game.world.player.y, age: 1 });
  renderer.render(game.world, new Effects(), 1000);
  assert(fixture.calls.some(({ key, args }) => key === 'arc' && args[2] === 8));
  const effects = new Effects();
  effects.handle({ type: 'mineExplosion', x: 1100, y: 1100, radius: 100 });
  assert(effects.rings.some((ring) => ring.color === '#b17bff'));
});

test('elite usa contorno dourado, halo dimensionado e barra de vida', () => {
  const fixture = canvasFixture(),
    renderer = new CanvasRenderer(fixture.canvas);
  renderer.resize(390, 844, 1);
  const game = new GameSession();
  game.start();
  const elite = createElite(1200, 1100, 90);
  game.world.enemies.push(elite);
  renderer.render(game.world, new Effects(), 1000);
  assert(fixture.writes.some(({ key, value }) => key === 'strokeStyle' && value === '#ffd17c'));
  assert(fixture.calls.some(({ key, args }) => key === 'arc' && args[2] === elite.r + 5));
  assert(
    fixture.calls.some(
      ({ key, args }) => key === 'fillRect' && args[2] === elite.r * 2 && args[3] === 4,
    ),
  );
  const sprite = renderer.atlas.enemy(elite.type, false, true);
  assert(
    fixture.calls.some(
      ({ key, args }) => key === 'drawImage' && args[0] === sprite.canvas && args[3] > sprite.size,
    ),
  );
});

test('perigo no chão mostra área e aviso antes de explodir', () => {
  const fixture = canvasFixture(),
    renderer = new CanvasRenderer(fixture.canvas);
  renderer.resize(390, 844, 1);
  const game = new GameSession();
  game.start();
  game.world.hazards.push({
    x: 1100,
    y: 1100,
    radius: 54,
    age: 0.5,
    delay: 1,
    detonated: false,
    source: 'elite',
  });
  renderer.render(game.world, new Effects(), 1000);
  assert(fixture.calls.some(({ key, args }) => key === 'arc' && args[2] === 54));
  assert(fixture.calls.some(({ key, args }) => key === 'fillText' && args[0] === '!'));
  assert(!fixture.writes.some(({ key, value }) => key === 'shadowBlur' && value > 0));
});

test('setas indicam elites fora da tela para que o objetivo seja localizável', () => {
  const fixture = canvasFixture(),
    renderer = new CanvasRenderer(fixture.canvas);
  renderer.resize(390, 844, 1);
  const game = new GameSession();
  game.start();
  game.world.enemies.push(createElite(2000, 1100, 90));
  renderer.render(game.world, new Effects(), 1000);
  assert(fixture.calls.some(({ key, args }) => key === 'fillText' && args[0] === 'ELITE'));
});

test('partículas têm vida máxima, tamanho, rotação e perda de velocidade', () => {
  const effects = new Effects(() => 0.25);
  effects.handle({ type: 'hit', x: 10, y: 20 });
  const particle = effects.particles[0];
  assert.equal(particle.maxLife, particle.life);
  assert(particle.size > 0);
  assert(particle.spin < 0);
  const speed = Math.hypot(particle.vx, particle.vy);
  const rotation = particle.rotation;
  effects.update(1 / 60, { dashTime: 0 });
  assert(Math.hypot(particle.vx, particle.vy) < speed);
  assert(particle.rotation < rotation);
});

test('ecos de morte e imagens do dash têm vida e orçamentos próprios', () => {
  const effects = new Effects(() => 0.5);
  for (let i = 0; i < 100; i++) {
    effects.handle({ type: 'kill', x: i, y: 0, enemyType: 'normal' });
    effects.handle({ type: 'dash', x: i, y: 0 });
  }
  assert.equal(effects.echoes.length, 24);
  assert.equal(effects.afterimages.length, 10);
  assert.equal(effects.echoes[0].enemyType, 'normal');
  effects.update(1, { dashTime: 0 });
  assert.equal(effects.echoes.length, 0);
  assert.equal(effects.afterimages.length, 0);
});

test('efeitos e renderização não alteram a aleatoriedade da simulação', () => {
  const originalRandom = Math.random;
  let randomState = 12345;
  Math.random = () => {
    randomState = (1664525 * randomState + 1013904223) >>> 0;
    return randomState / 4294967296;
  };
  try {
    const makeGame = () => {
      randomState = 12345;
      const game = new GameSession();
      game.start();
      game.world.player.invincible = Infinity;
      game.world.spawnClock = 0;
      return game;
    };
    const presented = makeGame(),
      untouched = makeGame(),
      effects = new Effects(),
      fixture = canvasFixture(),
      renderer = new CanvasRenderer(fixture.canvas);
    renderer.resize(390, 844, 1);
    effects.handle({ type: 'kill', x: 1100, y: 1100, enemyType: 'normal' });
    effects.shake = 15;
    renderer.render(presented.world, effects, 1000);
    const input = { x: 1, y: 0 },
      viewport = { width: 390, height: 844 };
    presented.update(CONFIG.step, input, viewport);
    untouched.update(CONFIG.step, input, viewport);
    assert.deepEqual(presented.world, untouched.world);
  } finally {
    Math.random = originalRandom;
  }
});

test('movimento reduzido remove tremor e imagens residuais sem bloquear efeitos', () => {
  const effects = new Effects(() => 0.25);
  effects.setReducedMotion(true);
  effects.handle({ type: 'damaged', x: 0, y: 0 });
  effects.handle({ type: 'dash', x: 0, y: 0 });
  assert.equal(effects.shake, 0);
  assert.equal(effects.afterimages.length, 0);
  assert(effects.particleLimit < CONFIG.graphics.maxParticles);
  assert(effects.particles.length > 0);
  const rotation = effects.particles[0].rotation;
  effects.update(1 / 60, { dashTime: 0 });
  assert.equal(effects.particles[0].rotation, rotation);
});

test('ondas desaceleram durante a expansão', () => {
  const effects = new Effects();
  effects.addRing(0, 0, '#fff', 1, 100);
  effects.update(0.5, { dashTime: 0 });
  assert(effects.rings[0].r > 80);
});

test('pausa e resultado congelam a cena e removem tremor e flash de dano', () => {
  const fixture = canvasFixture(),
    renderer = new CanvasRenderer(fixture.canvas),
    game = new GameSession(),
    effects = new Effects(() => 0.25);
  renderer.resize(390, 844, 1);
  game.start();
  game.world.elapsed = 0.4;
  game.world.player.invincible = 0;
  game.world.gems = [{ x: 1120, y: 1100, value: 1 }];
  game.world.enemies = [createEnemy('normal', 1200, 1100, 0.39)];
  effects.shake = 12;
  effects.damageFlash = 0.8;
  effects.addRing(1100, 1100, '#fff', 0.4, 60);
  const assertFrozen = () => {
    fixture.calls.length = 0;
    fixture.writes.length = 0;
    renderer.render(game.world, effects, 1000);
    const firstCalls = fixture.calls.slice(),
      firstWrites = fixture.writes.slice();
    fixture.calls.length = 0;
    fixture.writes.length = 0;
    renderer.render(game.world, effects, 1016);
    assert.deepEqual(fixture.calls, firstCalls);
    assert.deepEqual(fixture.writes, firstWrites);
    assert(
      !fixture.writes.some(
        ({ key, value }) => key === 'fillStyle' && String(value).includes('rgba(255,32,91'),
      ),
    );
  };
  game.pause();
  assertFrozen();
  game.resume();
  game.finish(false);
  assertFrozen();
});

test('movimento reduzido estabiliza a cena inicial', () => {
  const fixture = canvasFixture(),
    renderer = new CanvasRenderer(fixture.canvas, { reducedMotion: true }),
    game = new GameSession();
  renderer.resize(390, 844, 1);
  renderer.render(game.world, new Effects(), 1000);
  const firstCalls = fixture.calls.slice(),
    firstWrites = fixture.writes.slice();
  fixture.calls.length = 0;
  fixture.writes.length = 0;
  renderer.render(game.world, new Effects(), 5000);
  assert.deepEqual(fixture.calls, firstCalls);
  assert.deepEqual(fixture.writes, firstWrites);
});

test('movimento reduzido estabiliza rotações e pulsos decorativos do mundo', () => {
  const fixture = canvasFixture(),
    renderer = new CanvasRenderer(fixture.canvas, { reducedMotion: true }),
    game = new GameSession(),
    effects = new Effects(() => 0.25);
  renderer.resize(390, 844, 1);
  game.start('mine');
  game.world.elapsed = 0.2;
  game.world.player.invincible = 0;
  game.world.player.shield = 1;
  game.world.player.shieldReady = true;
  game.world.gems = [{ x: 1120, y: 1100, value: 1 }];
  game.world.mines = [{ x: 1160, y: 1100, age: 1 }];
  effects.echoes.push({
    x: 1200,
    y: 1100,
    enemyType: 'normal',
    elite: false,
    radius: 16,
    sides: 4,
    color: '#fff',
    angle: 0.3,
    life: 0.3,
    max: 0.34,
  });
  renderer.render(game.world, effects, 1000);
  const firstCalls = fixture.calls.slice(),
    firstWrites = fixture.writes.slice();
  fixture.calls.length = 0;
  fixture.writes.length = 0;
  game.world.elapsed = 0.8;
  renderer.render(game.world, effects, 5000);
  assert.deepEqual(fixture.calls, firstCalls);
  assert.deepEqual(fixture.writes, firstWrites);
});

test('eliminação de elite preserva o estilo dourado no eco de morte', () => {
  const game = new GameSession({ random: () => 0.5 }),
    events = [];
  game.emit = (event) => events.push(event);
  game.start();
  const elite = createElite(1200, 1100, 90);
  elite.hp = 0;
  game.world.enemies = [elite];
  game.world.player.invincible = Infinity;
  game.world.spawnClock = 100;
  game.world.shotClock = 100;
  game.update(CONFIG.step);
  const kill = events.find(({ type }) => type === 'kill');
  assert.equal(kill.elite, true);
  const effects = new Effects(() => 0.5);
  effects.handle(kill);
  assert.equal(effects.echoes[0].elite, true);
  assert.equal(effects.echoes[0].color, '#ffd17c');
  assert.equal(effects.echoes[0].radius, elite.r);
});

test('recuo e clarão seguem o ângulo do tiro, não o movimento', () => {
  const fixture = canvasFixture(),
    renderer = new CanvasRenderer(fixture.canvas),
    game = new GameSession(),
    effects = new Effects(() => 0.25);
  renderer.resize(390, 844, 1);
  game.start();
  game.world.player.invincible = 0;
  game.world.direction = { x: 1, y: 0 };
  effects.handle({ type: 'shot', x: 1100, y: 1100, angle: Math.PI / 2 });
  effects.particles.length = 0;
  renderer.render(game.world, effects, 1000);
  assert(
    fixture.calls.some(
      ({ key, args }) =>
        key === 'translate' && Math.abs(args[0] - 1100) < 0.001 && Math.abs(args[1] - 1097) < 0.001,
    ),
  );
  assert(fixture.calls.some(({ key, args }) => key === 'rotate' && args[0] === Math.PI / 2));
});

test('dash estica o personagem e deixa uma imagem residual', () => {
  const fixture = canvasFixture(),
    renderer = new CanvasRenderer(fixture.canvas),
    game = new GameSession(),
    effects = new Effects();
  renderer.resize(390, 844, 1);
  game.start();
  game.world.player.invincible = 0;
  game.world.player.dashTime = 0.1;
  game.world.direction = { x: 1, y: 0 };
  renderer.render(game.world, effects, 1000);
  const before = fixture.calls.filter(({ key }) => key === 'drawImage').length;
  effects.handle({ type: 'dash', x: game.world.player.x, y: game.world.player.y });
  fixture.calls.length = 0;
  fixture.writes.length = 0;
  renderer.render(game.world, effects, 1016);
  assert(fixture.calls.filter(({ key }) => key === 'drawImage').length > before);
  assert(fixture.calls.some(({ key, args }) => key === 'scale' && args[0] > 1));
});

test('dash vertical alonga o personagem no eixo do movimento', () => {
  const fixture = canvasFixture(),
    renderer = new CanvasRenderer(fixture.canvas),
    game = new GameSession(),
    effects = new Effects();
  renderer.resize(390, 844, 1);
  game.start();
  game.world.player.invincible = 0;
  game.world.player.dashTime = 0.1;
  game.world.direction = { x: 0, y: 1 };
  renderer.render(game.world, effects, 1000);
  const stretchIndex = fixture.calls.findIndex(
    ({ key, args }) => key === 'scale' && Math.abs(args[0] - 1.24) < 0.0001,
  );
  assert(stretchIndex > 0);
  assert(
    fixture.calls.slice(0, stretchIndex).some(
      ({ key, args }) => key === 'rotate' && Math.abs(args[0] - Math.PI / 2) < 0.0001,
    ),
    'o dash vertical gira o eixo de esticamento',
  );
  assert(
    fixture.calls.slice(stretchIndex + 1).some(
      ({ key, args }) => key === 'rotate' && Math.abs(args[0] + Math.PI / 2) < 0.0001,
    ),
    'o eixo de esticamento retorna à orientação original',
  );
});

test('inimigos entram com overshoot e partículas alongadas giram no desenho', () => {
  const fixture = canvasFixture(),
    renderer = new CanvasRenderer(fixture.canvas),
    game = new GameSession(),
    effects = new Effects(() => 0.25);
  renderer.resize(390, 844, 1);
  game.start();
  game.world.player.invincible = 0;
  game.world.elapsed = 0.12;
  game.world.enemies = [createEnemy('normal', 1200, 1100, 0)];
  effects.particles.push({
    x: 1200,
    y: 1100,
    vx: 0,
    vy: 0,
    life: 0.2,
    maxLife: 0.2,
    color: '#fff',
    size: 4,
    rotation: Math.PI / 2,
    spin: 0,
    shape: 'spark',
  });
  renderer.render(game.world, effects, 1000);
  assert(fixture.calls.some(({ key, args }) => key === 'scale' && args[0] > 1));
  assert(fixture.calls.some(({ key, args }) => key === 'rotate' && args[0] === Math.PI / 2));
});

test('minas e escudo pulsam com o tempo do mundo sem modificar a simulação', () => {
  const fixture = canvasFixture(),
    renderer = new CanvasRenderer(fixture.canvas),
    game = new GameSession(),
    effects = new Effects();
  renderer.resize(390, 844, 1);
  game.start('mine');
  game.world.player.invincible = 0;
  game.world.player.shield = 1;
  game.world.player.shieldReady = true;
  game.world.mines.push({ x: 1100, y: 1100, age: 1 });
  let snapshot = structuredClone(game.world);
  renderer.render(game.world, effects, 0);
  assert.deepEqual(game.world, snapshot);
  const first = fixture.calls.filter(({ key }) => key === 'arc').map(({ args }) => args[2]);
  fixture.calls.length = 0;
  game.world.elapsed = 0.2;
  snapshot = structuredClone(game.world);
  renderer.render(game.world, effects, 200);
  const second = fixture.calls.filter(({ key }) => key === 'arc').map(({ args }) => args[2]);
  assert(first.some((radius) => radius > 13 && radius < 15), 'mina pulsante');
  assert(second.some((radius) => radius > 13 && radius < 15), 'mina pulsante');
  assert.notDeepEqual(first, second);
  assert(first.includes(23) && second.includes(23), 'escudo preserva o alcance visual');
  assert.deepEqual(game.world, snapshot);
});

test('carregamento da lança aumenta a tensão do anel', () => {
  const fixture = canvasFixture(),
    world = { player: { spear: 1 }, mines: [], orbiters: [] },
    ctx = fixture.canvas.getContext();
  world.spearCharge = 0.25;
  drawWeapons(ctx, world, 1100, 1100, 1, 1000);
  const low = Math.max(...fixture.writes.filter(({ key }) => key === 'lineWidth').map(({ value }) => value));
  fixture.writes.length = 0;
  world.spearCharge = 1;
  drawWeapons(ctx, world, 1100, 1100, 1, 1000);
  const high = Math.max(...fixture.writes.filter(({ key }) => key === 'lineWidth').map(({ value }) => value));
  assert(high > low, `carga maior deixa o anel mais espesso: ${low} → ${high}`);
});

test('corrente adiciona ramos elétricos sem perder os saltos principais', () => {
  const fixture = canvasFixture(),
    effects = new Effects();
  effects.handle({
    type: 'chain',
    points: [
      { x: 1100, y: 1100 },
      { x: 1200, y: 1100 },
      { x: 1320, y: 1100 },
    ],
  });
  drawWeaponEffects(fixture.canvas.getContext(), effects, 0, false);
  const joints = fixture.calls.filter(({ key }) => key === 'lineTo');
  assert(joints.length > 2, 'trajeto eletrificado com segmentos intermediários');
  for (const [x, y] of [[1200, 1100], [1320, 1100]])
    assert(joints.some(({ args }) => args[0] === x && args[1] === y));
  assert(joints.some(({ args }) => args[0] !== 1100 && args[0] !== 1200 && args[0] !== 1320));
});

test('lança liberada revela a ponta e um clarão no ponto final', () => {
  const fixture = canvasFixture(),
    effects = new Effects();
  effects.handle({
    type: 'spear', x: 1100, y: 1100, endX: 1400, endY: 1100, angle: 0, length: 300,
  });
  effects.spears[0].life = 0.11;
  drawWeaponEffects(fixture.canvas.getContext(), effects, 0, false);
  assert(
    fixture.calls.some(({ key, args }) => key === 'arc' && args[0] === 1400 && args[1] === 1100),
    'clarão no impacto',
  );
  assert(
    fixture.calls.some(({ key, args }) => key === 'fillRect' && args[0] > 1100 && args[0] < 1400),
    'ponta viaja pelo trajeto',
  );
});

test('chicote abre e encolhe a varredura durante a animação', () => {
  const fixture = canvasFixture();
  const game = new GameSession(),
    effects = new Effects();
  game.start('whip');
  effects.handle({ type: 'whip', x: 1100, y: 1100, radius: 100, angle: 0, halfArc: 0.8 });
  effects.arcs[0].life = 0.1;
  drawWeaponEffects(fixture.canvas.getContext(), effects, 0, false);
  const first = fixture.calls.find(({ key, args }) => key === 'arc' && args[2] === 100);
  fixture.calls.length = 0;
  effects.arcs[0].life = 0.02;
  drawWeaponEffects(fixture.canvas.getContext(), effects, 0, false);
  const second = fixture.calls.find(({ key, args }) => key === 'arc' && args[2] === 100);
  assert(first && second);
  assert(Math.abs(second.args[4] - second.args[3]) < Math.abs(first.args[4] - first.args[3]));
});

test('impacto das lâminas ganha um anel de energia proporcional à animação', () => {
  const fixture = canvasFixture(),
    effects = new Effects();
  effects.handle({ type: 'bladeImpact', x: 1100, y: 1100, angle: 0 });
  drawWeaponEffects(fixture.canvas.getContext(), effects, 0, false);
  assert(
    fixture.calls.some(({ key, args }) => key === 'arc' && args[0] === 1100 && args[1] === 1100),
  );
});

test('perigo pulsa, gira e explode com expansão sem alterar a área de dano', () => {
  const fixture = canvasFixture(),
    game = new GameSession();
  game.start();
  game.world.hazards.push({
    x: 1100, y: 1100, radius: 54, age: 0.5, delay: 1, detonated: false, source: 'elite',
  });
  const ctx = fixture.canvas.getContext();
  drawHazards(ctx, game.world, 0, 0, false);
  const firstAlpha = fixture.writes.filter(({ key }) => key === 'globalAlpha').map(({ value }) => value);
  fixture.calls.length = 0;
  fixture.writes.length = 0;
  drawHazards(ctx, game.world, 200, 0, false);
  const secondAlpha = fixture.writes.filter(({ key }) => key === 'globalAlpha').map(({ value }) => value);
  assert.notDeepEqual(firstAlpha, secondAlpha, 'preenchimento pulsa');
  assert(fixture.calls.some(({ key }) => key === 'rotate'), 'anel segmentado gira');
  game.world.hazards[0].detonated = true;
  game.world.hazards[0].age = 1.1;
  const snapshot = structuredClone(game.world.hazards);
  fixture.calls.length = 0;
  drawHazards(ctx, game.world, 200, 0, false);
  assert(fixture.calls.some(({ key, args }) => key === 'arc' && args[2] > 54), 'flash expansivo');
  assert.equal(game.world.hazards[0].radius, 54);
  assert.deepEqual(game.world.hazards, snapshot, 'desenho não altera a área de dano');
});

test('movimento reduzido estabiliza o aviso de perigo sem remover a informação', () => {
  const fixture = canvasFixture(),
    game = new GameSession();
  game.start();
  game.world.hazards.push({
    x: 1100, y: 1100, radius: 54, age: 0.5, delay: 1, detonated: false, source: 'elite',
  });
  const ctx = fixture.canvas.getContext();
  drawHazards(ctx, game.world, 0, 2, true);
  const first = fixture.writes.filter(({ key }) => key === 'globalAlpha').map(({ value }) => value);
  fixture.calls.length = 0;
  fixture.writes.length = 0;
  drawHazards(ctx, game.world, 5000, 2, true);
  assert.deepEqual(fixture.writes.filter(({ key }) => key === 'globalAlpha').map(({ value }) => value), first);
  assert(!fixture.calls.some(({ key }) => key === 'rotate'));
  assert(fixture.calls.some(({ key, args }) => key === 'fillText' && args[0] === '!'));
});
