import { randomBetween } from '../core/math.js';
import { ENEMIES } from '../content/enemies.js';
import { CONFIG } from '../core/config.js';

// Efeitos visuais não participam de dano, colisão nem aleatoriedade da partida.
export class Effects {
  constructor(random = Math.random) {
    this.random = random;
    this.particleLimit = CONFIG.graphics.maxParticles;
    this.reset();
  }
  reset() {
    this.particles = [];
    this.rings = [];
    this.arcs = [];
    this.shake = 0;
  }

  burst(x, y, color, count = 12) {
    // Respeita o orçamento antes de alocar partículas, mesmo em muitas mortes juntas.
    count = Math.min(count, this.particleLimit - this.particles.length);
    for (let i = 0; i < count; i++) {
      const angle = this.random() * Math.PI * 2;
      const speed = randomBetween(this.random, 35, 190);
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: randomBetween(this.random, 0.2, 0.55),
        color,
      });
    }
  }

  handle(event) {
    const { x, y, type } = event;
    if (type === 'started') this.reset();
    if (type === 'hit') this.burst(x, y, '#b6ff49', 3);
    if (type === 'kill') this.burst(x, y, ENEMIES[event.enemyType].visual.color);
    if (type === 'damaged') {
      this.shake = 12;
      this.burst(x, y, '#ffffff', 18);
    }
    if (type === 'dash') this.addRing(x, y, '#b6ff49', 0.35, 92);
    if (type === 'nova') this.addRing(x, y, '#4eeaff', 0.3, 68);
    if (type === 'explosion') {
      this.addRing(x, y, '#ffb15d', 0.3, event.radius);
      this.burst(x, y, '#ffb15d', 8);
    }
    if (type === 'plasma') this.burst(x, y, '#b17bff', 6);
    if (type === 'whip' && this.arcs.length < CONFIG.graphics.maxWeaponEffects) {
      this.arcs.push({ ...event, life: 0.18, max: 0.18 });
    }
    // Reserva espaço para golpes completos de chicote em meio aos impactos das espadas.
    if (type === 'bladeImpact' && this.arcs.length < CONFIG.graphics.maxWeaponEffects - 2) {
      this.arcs.push({ ...event, life: 0.12, max: 0.12 });
    }
    if (type === 'tesla') this.addRing(x, y, '#80c6ff', 0.35, event.radius);
    if (type === 'shieldBreak') this.addRing(x, y, '#88eaff', 0.3, 54);
    if (type === 'healed') {
      this.addRing(x, y, '#b6ff49', 0.4, 40);
      this.burst(x, y, '#b6ff49', 8);
    }
  }

  addRing(x, y, color, life, radius) {
    if (this.rings.length >= CONFIG.graphics.maxRings) return;
    this.rings.push({ x, y, color, r: 12, life, max: life, speed: (radius - 12) / life });
  }

  setQuality(level) {
    this.particleLimit = Math.floor(CONFIG.graphics.maxParticles * [1, 0.6, 0.3][level]);
    if (this.particles.length > this.particleLimit) this.particles.length = this.particleLimit;
  }

  update(dt, player) {
    if (player.dashTime > 0) this.burst(player.x, player.y, '#b6ff49', 2);
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    let alive = 0;
    for (const particle of this.particles)
      if (particle.life > 0) this.particles[alive++] = particle;
    this.particles.length = alive;
    for (const ring of this.rings) {
      ring.r += dt * ring.speed;
      ring.life -= dt;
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
    this.shake = Math.max(0, this.shake - dt * 45);
  }
}
