import test from 'node:test';
import assert from 'node:assert/strict';
import { SpatialGrid } from '../dist/js/core/spatial-grid.js';
import { segmentCircleHit } from '../dist/js/core/math.js';
import { updateBullets } from '../dist/js/systems/combat.js';

test('índice inclui entidades nas bordas das células sem duplicá-las', () => {
  const grid = new SpatialGrid(96),
    enemy = { x: 95, y: 95, r: 23 };
  grid.insert(enemy);
  assert.deepEqual([...grid.query(96, 96, 97, 97)], [enemy]);
  assert.equal(grid.query(0, 0, 200, 200).size, 1);
  assert.equal(grid.query(500, 500, 600, 600).size, 0);
  grid.clear();
  assert.equal(grid.query(0, 0, 200, 200).size, 0);
});

test('consulta espacial exclui inimigos distantes', () => {
  const grid = new SpatialGrid(50);
  for (let i = 0; i < 180; i++) grid.insert({ x: i * 50, y: 1000, r: 10 });
  const near = { x: 20, y: 0, r: 10 };
  grid.insert(near);
  assert.deepEqual([...grid.query(0, 0, 30, 5)], [near]);
});

test('colisão contínua detecta travessia e ignora alvos fora do segmento', () => {
  const start = { x: 0, y: 0 },
    end = { x: 100, y: 0 };
  assert.equal(segmentCircleHit(start, end, { x: 50, y: 0 }, 10), 0.4);
  assert.equal(segmentCircleHit(start, end, { x: 50, y: 30 }, 10), null);
  assert.equal(segmentCircleHit(start, end, { x: -50, y: 0 }, 10), null);
  assert.equal(segmentCircleHit(start, start, start, 10), 0);
});

test('um tiro atinge só o primeiro alvo e não atravessa inimigos pequenos', () => {
  const far = { x: 80, y: 0, r: 5, hp: 2 },
    near = { x: 30, y: 0, r: 5, hp: 2 };
  const world = {
    enemies: [far, near],
    bullets: [{ x: 0, y: 0, vx: 1000, vy: 0, life: 1, damage: 1 }],
  };
  const events = [];
  updateBullets(world, new SpatialGrid(20), 0.1, (event) => events.push(event));
  assert.equal(near.hp, 1);
  assert.equal(far.hp, 2);
  assert.equal(world.bullets.length, 0);
  assert.equal(events.length, 1);
});
