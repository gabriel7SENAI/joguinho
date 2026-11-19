import { CONFIG } from '../core/config.js';

function power(id, stat, name, symbol, describe) {
  return {
    id,
    stat,
    name,
    symbol,
    kind: 'power',
    maxRank: CONFIG.powers.maxRank,
    desc: describe(1),
    describe: (player) => describe(player[stat] + 1),
    available: (player) => player[stat] < CONFIG.powers.maxRank,
    apply: (player) => {
      player[stat] = Math.min(CONFIG.powers.maxRank, player[stat] + 1);
    },
  };
}

// IDs são estáveis: regras e seleção não dependem do texto exibido.
export const UPGRADES = [
  power(
    'piercing',
    'pierce',
    'Agulhas de neon',
    '➤',
    (rank) =>
      `Todos os tiros atravessam ${rank} ${rank === 1 ? 'inimigo extra' : 'inimigos extras'}. Combina com outros disparos!`,
  ),
  power(
    'nova',
    'nova',
    'Supernova',
    '✺',
    (rank) =>
      `Dispare ${6 + rank * 2} tiros em 360° a cada ${(2.2 - rank * 0.4).toFixed(1)}s. Ativação automática.`,
  ),
  power(
    'volatile',
    'volatile',
    'Reação em cadeia',
    '✹',
    (rank) =>
      `Inimigos eliminados explodem e causam ${(0.75 + rank * 0.25).toFixed(2)}× o dano do tiro ao redor. A área cresce a cada nível. Pode encadear!`,
  ),
  power(
    'plasma-dash',
    'plasma',
    'Rastro de plasma',
    'ϟ',
    (rank) =>
      `A arrancada causa ${2 + rank}× o dano do tiro em quem atravessar. Recarga reduzida em ${Math.round((1 - 0.85 ** rank) * 100)}%.`,
  ),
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
  const choices = available.slice(0, 3);
  // Enquanto houver poderes para evoluir, ao menos uma opção muda a jogabilidade.
  if (!choices.some((item) => item.kind === 'power')) {
    const special = available.slice(3).find((item) => item.kind === 'power');
    if (special) choices[choices.length - 1] = special;
  }
  return choices.map((item) => item.id);
}
