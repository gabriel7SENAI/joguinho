// Armas iniciais e seus atributos; todas também podem ser adquiridas nas evoluções.
export const WEAPONS = {
  blaster: {
    id: 'blaster',
    stat: 'blaster',
    name: 'Disparador',
    symbol: '↟',
    description: 'Tiros automáticos no inimigo mais próximo.',
    describe: (rank) =>
      rank === 1
        ? 'Adicione tiros automáticos ao seu arsenal.'
        : `Disparador com ${Math.round((rank - 1) * 30)}% mais dano e ${Math.round((rank - 1) * 15)}% menos intervalo entre tiros.`,
  },
  orbit: {
    id: 'orbit',
    stat: 'orbit',
    name: 'Lâminas orbitais',
    symbol: '✦',
    description: 'Espadas longas giram ao seu redor, cortam e empurram inimigos próximos.',
    describe: (rank) =>
      `${Math.min(3, rank + 1)} espadas longas cortam ao seu redor. Evoluir aumenta o dano, o giro e a área de corte.`,
  },
  whip: {
    id: 'whip',
    stat: 'whip',
    name: 'Chicote de plasma',
    symbol: '∿',
    description: 'Golpes em arco atingem vários inimigos à frente.',
    describe: (rank) =>
      `Corte em arco nível ${rank}: atinge vários inimigos à frente. Evoluir aumenta o dano e a abertura do golpe.`,
  },
  tesla: {
    id: 'tesla',
    stat: 'tesla',
    name: 'Pulso Tesla',
    symbol: '⌁',
    description: 'Uma onda elétrica atinge e empurra inimigos ao redor.',
    describe: (rank) =>
      `Onda elétrica nível ${rank}: causa dano e empurra ao redor. Evoluir aumenta a área, a força e a frequência.`,
  },
  mine: {
    id: 'mine',
    stat: 'mine',
    name: 'Minas de neon',
    symbol: '✣',
    description: 'Plante minas no rastro que explodem por proximidade.',
    describe: (rank) =>
      `Minas nível ${rank}: maior dano, área e frequência de plantio.`,
  },
  spear: {
    id: 'spear',
    stat: 'spear',
    name: 'Lança de ruptura',
    symbol: '↯',
    description: 'Carregue e dispare uma linha de energia perfurante.',
    describe: (rank) =>
      `Lança nível ${rank}: carregamento mais rápido, linha mais longa e dano maior.`,
  },
  chain: {
    id: 'chain',
    stat: 'chain',
    name: 'Corrente de raios',
    symbol: '≋',
    description: 'Salte entre inimigos próximos com dano decrescente.',
    describe: (rank) =>
      `Corrente nível ${rank}: mais saltos, alcance e dano.`,
  },
};

export function meleeStats(player) {
  return { reach: 1 + player.reach * 0.2, cooldown: 1 - player.overdrive * 0.15 };
}

export function orbitStats(player) {
  const modifiers = meleeStats(player);
  const radius = 58 * modifiers.reach;
  const bladeLength = (66 + player.orbit * 6) * modifiers.reach;
  return {
    count: player.orbit > 0 ? Math.min(3, player.orbit + 1) : 0,
    radius,
    bladeLength,
    innerRadius: Math.max(player.r + 6, radius - bladeLength / 2),
    outerRadius: radius + bladeLength / 2,
    halfWidth: 6 + player.orbit,
    damage: player.damage * (1.6 + player.orbit * 0.45),
    speed: (3.7 + player.orbit * 0.5) / modifiers.cooldown,
    hitInterval: Math.max(0.3, 0.52 * modifiers.cooldown),
    knockback: 6 + player.orbit * 2,
  };
}

export function whipStats(player) {
  const modifiers = meleeStats(player);
  return {
    radius: (130 + player.whip * 15) * modifiers.reach,
    halfArc: 0.95 + player.whip * 0.1,
    damage: player.damage * (2 + player.whip * 0.5),
    interval: (1 - player.whip * 0.08) * modifiers.cooldown,
  };
}

export function teslaStats(player) {
  const modifiers = meleeStats(player);
  return {
    radius: (100 + player.tesla * 15) * modifiers.reach,
    damage: player.damage * (1.75 + player.tesla * 0.25),
    interval: (1.8 - player.tesla * 0.2) * modifiers.cooldown,
    knockback: 12 + player.tesla * 8,
  };
}

export function mineStats(player) {
  return {
    interval: 2.2 - player.mine * 0.25,
    armTime: 0.65,
    trigger: 52 + player.mine * 4,
    radius: 92 + player.mine * 12,
    damage: player.damage * (3.2 + player.mine * 0.8),
    max: Math.min(6, 3 + player.mine),
  };
}

export function spearStats(player) {
  return {
    acquire: 540 + player.spear * 20,
    chargeTime: 1.25 - (player.spear - 1) * 0.15,
    cooldown: 0.5,
    range: 360 + player.spear * 35,
    halfWidth: 10 + player.spear * 2,
    damage: player.damage * (3.4 + player.spear * 0.65),
  };
}

export function chainStats(player) {
  return {
    acquire: 300 + player.chain * 25,
    jump: 150 + player.chain * 15,
    targets: Math.min(4, player.chain + 2),
    damage: player.damage * (2.1 + player.chain * 0.35),
    falloff: 0.76,
    interval: 1.65 - (player.chain - 1) * 0.15,
  };
}
