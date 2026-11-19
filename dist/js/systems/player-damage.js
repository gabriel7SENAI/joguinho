// Contato e ataques de área compartilham escudo e a mesma invulnerabilidade.
export function damagePlayer(world, damage, emit) {
  const player = world.player;
  if (player.invincible > 0 || player.hp <= 0) return false;
  if (player.shieldReady) {
    player.shieldReady = false;
    player.shieldCooldown = 15 - player.shield * 3;
    emit({ type: 'shieldBreak', x: player.x, y: player.y });
  } else {
    player.hp = Math.max(0, player.hp - damage);
    emit({ type: 'damaged', x: player.x, y: player.y });
  }
  player.invincible = 1.15;
  return true;
}
