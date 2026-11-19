import { ENEMIES } from '../content/enemies.js';

// Cada forma e seu brilho são rasterizados uma vez em um Canvas pequeno.
// O quadro principal só copia a imagem, evitando shadowBlur por objeto por quadro.
export class SpriteAtlas {
  constructor(createCanvas) {
    this.createCanvas = createCanvas;
    this.cache = new Map();
  }

  get(key, radius, color, glow, paint) {
    if (this.cache.has(key)) return this.cache.get(key);
    const canvas = this.createCanvas?.();
    if (!canvas) {
      this.cache.set(key, null);
      return null;
    }
    const size = Math.ceil((radius + (glow ? 24 : 4)) * 2);
    canvas.width = size * 2;
    canvas.height = size * 2;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      this.cache.set(key, null);
      return null;
    }
    ctx.setTransform(2, 0, 0, 2, size, size);
    ctx.shadowColor = color;
    ctx.shadowBlur = glow ? 12 : 0;
    paint(ctx);
    const sprite = { canvas, size };
    this.cache.set(key, sprite);
    return sprite;
  }

  enemy(type, hit, glow) {
    const definition = ENEMIES[type],
      visual = definition.visual;
    const color = hit ? '#fff' : visual.color;
    return this.get(`enemy:${type}:${hit}:${glow}`, definition.radius, color, glow, (ctx) => {
      polygon(ctx, definition.radius, visual.sides, visual.rotation);
      ctx.fillStyle = visual.fill;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = color;
      ctx.fillRect(-3, -3, 6, 6);
    });
  }

  gem(large, glow) {
    return this.get(`gem:${large}:${glow}`, large ? 7 : 4, '#4eeaff', glow, (ctx) => {
      ctx.fillStyle = '#4eeaff';
      polygon(ctx, large ? 7 : 4, 4);
      ctx.fill();
    });
  }

  player(glow) {
    return this.get(`player:${glow}`, 14, '#b6ff49', glow, (ctx) => {
      ctx.fillStyle = '#b6ff49';
      polygon(ctx, 14, 6);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#122424';
      polygon(ctx, 7, 6);
      ctx.fill();
      ctx.fillStyle = '#efffd5';
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0, Math.PI * 2);
      ctx.fill();
    });
  }
}

function polygon(ctx, radius, sides, rotation = 0) {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const angle = rotation + i * Math.PI * 2;
    if (i === 0) ctx.moveTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
    else ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  ctx.closePath();
}

export function drawSprite(ctx, sprite, x, y, angle = 0) {
  if (!sprite) return false;
  ctx.save();
  ctx.translate(x, y);
  if (angle) ctx.rotate(angle);
  ctx.drawImage(sprite.canvas, -sprite.size / 2, -sprite.size / 2, sprite.size, sprite.size);
  ctx.restore();
  return true;
}
