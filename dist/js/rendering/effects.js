import { createRandom, randomBetween } from '../core/math.js';
import { ENEMIES } from '../content/enemies.js';
import { CONFIG } from '../core/config.js';
import { easeOutCubic } from './motion.js';

export class Effects {
  constructor(random = createRandom()) {
    this.random = random;
    this.reducedMotion = false;
    this.qualityLevel = 0;
    this.particleLimit = CONFIG.graphics.maxParticles;
    this.reset();
  }

  reset() {
    this.particles = [];
    this.rings = [];
    this.arcs = [];
    this.spears = [];
    this.chains = [];
    this.afterimages = [];
    this.echoes = [];
    this.shake = 0;
    this.recoil = 0;
    this.recoilAngle = null;
    this.damageFlash = 0;
  }

  burst(x, y, color, count = 12) {
    count = Math.min(count, this.particleLimit - this.particles.length);
    for (let i = 0; i < count; i++) {
      const angle = this.random() * Math.PI * 2;
      const speed = randomBetween(this.random, 45, 210);
      const life = randomBetween(this.random, 0.22, 0.58);
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life,
        maxLife: life,
        color,
        size: randomBetween(this.random, 2, 5),
        rotation: this.random() * Math.PI * 2,
        spin: randomBetween(this.random, -9, 9),
        drag: randomBetween(this.random, 2.5, 6),
        shape: this.random() < 0.68 ? 'spark' : 'square',
      });
    }
  }

  handle(event) {
    const { x, y, type } = event;
    const weaponEffects = this.arcs.length + this.spears.length + this.chains.length;
    if (type === 'started') this.reset();
    if (type === 'shot') {
      this.recoil = 1;
      if (Number.isFinite(event.angle)) this.recoilAngle = event.angle;
      if (Number.isFinite(x) && Number.isFinite(y)) this.burst(x, y, '#eaffb8', 2);
    }
    if (type === 'hit') this.burst(x, y, '#eaffb8', 4);
    if (type === 'kill') {
      this.burst(x, y, ENEMIES[event.enemyType].visual.color, 14);
      this.addEcho(event);
    }
    if (type === 'damaged') {
      if (!this.reducedMotion) this.shake = 15;
      this.damageFlash = 1;
      this.burst(x, y, '#ffffff', 18);
    }
    if (type === 'dash') {
      this.addRing(x, y, '#b6ff49', 0.35, 92);
      if (!this.reducedMotion) this.addAfterimage(event);
    }
    if (type === 'nova') this.addRing(x, y, '#4eeaff', 0.3, 68);
    if (type === 'explosion') {
      this.addRing(x, y, '#ffb15d', 0.3, event.radius);
      this.burst(x, y, '#ffb15d', 10);
    }
    if (type === 'plasma') this.burst(x, y, '#b17bff', 8);
    if (type === 'minePlanted') this.addRing(x, y, '#b17bff', 0.18, 22);
    if (type === 'mineExplosion') {
      this.addRing(x, y, '#b17bff', 0.32, event.radius);
      this.burst(x, y, '#b17bff', 14);
    }
    if (type === 'spear' && weaponEffects < CONFIG.graphics.maxWeaponEffects) {
      this.spears.push({ ...event, life: 0.22, max: 0.22 });
    }
    if (type === 'chain' && weaponEffects < CONFIG.graphics.maxWeaponEffects) {
      this.chains.push({ ...event, life: 0.2, max: 0.2 });
    }
    if (type === 'whip' && weaponEffects < CONFIG.graphics.maxWeaponEffects) {
      this.arcs.push({ ...event, life: 0.2, max: 0.2 });
    }
    if (type === 'bladeImpact' && weaponEffects < CONFIG.graphics.maxWeaponEffects - 2) {
      this.arcs.push({ ...event, life: 0.14, max: 0.14 });
    }
    if (type === 'tesla') this.addRing(x, y, '#80c6ff', 0.35, event.radius);
    if (type === 'shieldBreak') this.addRing(x, y, '#88eaff', 0.3, 54);
    if (type === 'healed') {
      this.addRing(x, y, '#b6ff49', 0.4, 40);
      this.burst(x, y, '#b6ff49', 8);
    }
  }

  addAfterimage({ x, y, angle = 0 }) {
    const limit = this.reducedMotion
      ? 0
      : Math.floor(CONFIG.graphics.maxAfterimages * [1, 0.6, 0.3][this.qualityLevel]);
    if (this.afterimages.length >= limit) return;
    this.afterimages.push({ x, y, angle, life: 0.24, max: 0.24 });
  }

  addEcho({ x, y, enemyType, elite = false }) {
    const limit = Math.floor(CONFIG.graphics.maxEchoes * [1, 0.7, 0.4][this.qualityLevel]);
    if (this.echoes.length >= limit) return;
    const definition = ENEMIES[enemyType];
    this.echoes.push({
      x,
      y,
      enemyType,
      elite,
      radius: definition.radius * (elite ? 1.25 : 1),
      sides: definition.visual.sides,
      color: elite ? '#ffd17c' : definition.visual.color,
      angle: this.random() * Math.PI * 2,
      life: 0.34,
      max: 0.34,
    });
  }

  addRing(x, y, color, life, radius) {
    if (this.rings.length >= CONFIG.graphics.maxRings) return;
    this.rings.push({ x, y, color, r: 12, startR: 12, endR: radius, life, max: life });
  }

  setQuality(level) {
    this.qualityLevel = level;
    this.applyLimits();
  }

  setReducedMotion(reduced) {
    this.reducedMotion = reduced;
    if (reduced) {
      this.shake = 0;
      this.afterimages.length = 0;
    }
    this.applyLimits();
  }

  applyLimits() {
    const qualityScale = [1, 0.6, 0.3][this.qualityLevel];
    this.particleLimit = Math.floor(
      CONFIG.graphics.maxParticles * qualityScale * (this.reducedMotion ? 0.3 : 1),
    );
    if (this.particles.length > this.particleLimit) this.particles.length = this.particleLimit;
    const afterimageLimit = this.reducedMotion
      ? 0
      : Math.floor(CONFIG.graphics.maxAfterimages * qualityScale);
    if (this.afterimages.length > afterimageLimit) this.afterimages.length = afterimageLimit;
    const echoLimit = Math.floor(CONFIG.graphics.maxEchoes * [1, 0.7, 0.4][this.qualityLevel]);
    if (this.echoes.length > echoLimit) this.echoes.length = echoLimit;
  }

  update(dt, player) {
    if (player.dashTime > 0 && !this.reducedMotion) this.burst(player.x, player.y, '#b6ff49', 1);
    this.recoil = Math.max(0, this.recoil - dt * 7);
    this.damageFlash = Math.max(0, this.damageFlash - dt * 4);
    for (const p of this.particles) {
      const drag = Math.exp(-p.drag * dt);
      p.vx *= drag;
      p.vy *= drag;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (!this.reducedMotion) p.rotation += p.spin * dt;
      p.life -= dt;
    }
    let alive = 0;
    for (const particle of this.particles)
      if (particle.life > 0) this.particles[alive++] = particle;
    this.particles.length = alive;
    for (const ring of this.rings) {
      ring.life -= dt;
      const progress = 1 - ring.life / ring.max;
      ring.r = ring.startR + (ring.endR - ring.startR) * easeOutCubic(progress);
    }
    alive = 0;
    for (const ring of this.rings) if (ring.life > 0) this.rings[alive++] = ring;
    this.rings.length = alive;
    alive = 0;
    for (const arc of this.arcs) {
      arc.life -= dt;
      if (arc.life > 0) this.arcs[alive++] = arc;
    }
    this.arcs.length = alive;
    alive = 0;
    for (const spear of this.spears) {
      spear.life -= dt;
      if (spear.life > 0) this.spears[alive++] = spear;
    }
    this.spears.length = alive;
    alive = 0;
    for (const chain of this.chains) {
      chain.life -= dt;
      if (chain.life > 0) this.chains[alive++] = chain;
    }
    this.chains.length = alive;
    alive = 0;
    for (const image of this.afterimages) {
      image.life -= dt;
      if (image.life > 0) this.afterimages[alive++] = image;
    }
    this.afterimages.length = alive;
    alive = 0;
    for (const echo of this.echoes) {
      echo.life -= dt;
      if (echo.life > 0) this.echoes[alive++] = echo;
    }
    this.echoes.length = alive;
    this.shake = Math.max(0, this.shake - dt * 45);
  }
}
