// IDs são estáveis: regras e seleção não dependem do texto exibido.
export const UPGRADES = [
  {
    id: 'fire-rate',
    name: 'Gatilho elétrico',
    symbol: 'ϟ',
    desc: 'Dispare 18% mais rápido.',
    apply: (p) => {
      p.rate = Math.max(0.09, p.rate * 0.82);
    },
  },
  {
    id: 'multishot',
    name: 'Disparo duplo',
    symbol: '↟',
    desc: 'Mais um projétil em cada ataque.',
    available: (p) => p.projectiles < 6,
    apply: (p) => {
      p.projectiles++;
    },
  },
  {
    id: 'damage',
    name: 'Núcleo instável',
    symbol: '✳',
    desc: 'Cada projétil causa +1 de dano.',
    apply: (p) => {
      p.damage++;
    },
  },
  {
    id: 'speed',
    name: 'Passo fantasma',
    symbol: '»',
    desc: 'Mova-se 12% mais rápido.',
    apply: (p) => {
      p.speed *= 1.12;
    },
  },
  {
    id: 'repair',
    name: 'Reparo de emergência',
    symbol: '♡',
    desc: 'Recupere toda a integridade e ganhe +1 de vida máxima.',
    apply: (p) => {
      p.maxHp++;
      p.hp = p.maxHp;
    },
  },
  {
    id: 'magnet',
    name: 'Campo magnético',
    symbol: '◎',
    desc: 'Colete energia a uma distância 45% maior.',
    apply: (p) => {
      p.magnet *= 1.45;
    },
  },
];

export function chooseUpgrades(player, rng) {
  const available = UPGRADES.filter((item) => !item.available || item.available(player));
  // Fisher–Yates: embaralhamento sem comparador aleatório instável.
  for (let i = available.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [available[i], available[j]] = [available[j], available[i]];
  }
  return available.slice(0, 3).map((item) => item.id);
}
