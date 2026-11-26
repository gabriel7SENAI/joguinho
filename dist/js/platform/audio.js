const SOUNDS = {
  started: [600, 0.16],
  shot: [450, 0.035, 'triangle', 0.018],
  damaged: [90, 0.2, 'sawtooth', 0.07],
  energy: [900, 0.025, 'sine', 0.012],
  dash: [180, 0.15, 'sawtooth'],
  level: [1000, 0.2],
  upgradeSelected: [850, 0.15],
  nova: [650, 0.15, 'triangle', 0.025],
  explosion: [130, 0.12, 'triangle', 0.025],
  plasma: [350, 0.08, 'triangle', 0.02],
  bladeHit: [720, 0.035, 'triangle', 0.012],
  whip: [320, 0.1, 'triangle', 0.02],
  tesla: [180, 0.16, 'sine', 0.025],
  minePlanted: [260, 0.06, 'triangle', 0.015],
  mineExplosion: [110, 0.18, 'sawtooth', 0.03],
  spear: [420, 0.12, 'sawtooth', 0.022],
  chain: [520, 0.1, 'square', 0.018],
  healed: [900, 0.18, 'sine', 0.025],
  shieldBreak: [240, 0.1, 'triangle', 0.03],
  eliteSpawned: [180, 0.25, 'triangle', 0.035],
  invasion: [240, 0.2, 'triangle', 0.03],
  groundWarning: [750, 0.12, 'triangle', 0.025],
  groundBlast: [100, 0.15, 'triangle', 0.03],
};

export class AudioService {
  constructor(contextFactory) {
    this.contextFactory = contextFactory;
    this.muted = true;
    this.context = null;
    this.activeVoices = new Set();
    this.lastPlayed = new Map();
  }

  toggle() {
    this.muted = !this.muted;
    this.play(700, 0.1);
    return this.muted;
  }

  handle(event) {
    if (this.muted) return;
    // Coletar dezenas de cristais em um passo não cria dezenas de osciladores.
    const now = this.context?.currentTime ?? 0;
    const interval = event.type === 'energy' ? 0.06 : event.type === 'shot' ? 0.04 : 0.08;
    if (now - (this.lastPlayed.get(event.type) ?? -Infinity) < interval) return;
    this.lastPlayed.set(event.type, now);
    if (event.type === 'ended') this.play(event.result.won ? 900 : 100, 0.4, 'sawtooth', 0.05);
    else if (SOUNDS[event.type]) this.play(...SOUNDS[event.type]);
  }

  play(frequency, duration = 0.06, type = 'sine', volume = 0.035) {
    if (this.muted) return;
    if (this.activeVoices.size >= 8) return;
    try {
      this.context ??= this.contextFactory();
      const context = this.context;
      if (context.state === 'suspended') Promise.resolve(context.resume()).catch(() => {});
      const oscillator = context.createOscillator(),
        gain = context.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, context.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(
        Math.max(40, frequency / 2),
        context.currentTime + duration,
      );
      gain.gain.setValueAtTime(volume, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + duration);
      oscillator.connect(gain);
      gain.connect(context.destination);
      this.activeVoices.add(oscillator);
      oscillator.onended = () => {
        oscillator.disconnect();
        gain.disconnect();
        this.activeVoices.delete(oscillator);
      };
      oscillator.start();
      oscillator.stop(context.currentTime + duration);
    } catch {
      /* Áudio é opcional. */
    }
  }

  dispose() {
    this.context?.close()?.catch(() => {});
    this.context = null;
    this.activeVoices.clear();
    this.lastPlayed.clear();
  }
}
