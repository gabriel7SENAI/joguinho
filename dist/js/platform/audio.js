const SOUNDS = {
  started: [600, 0.16],
  shot: [450, 0.035, 'triangle', 0.018],
  damaged: [90, 0.2, 'sawtooth', 0.07],
  energy: [900, 0.025, 'sine', 0.012],
  dash: [180, 0.15, 'sawtooth'],
  level: [1000, 0.2],
  upgradeSelected: [850, 0.15],
};

export class AudioService {
  constructor(contextFactory) {
    this.contextFactory = contextFactory;
    this.muted = true;
    this.context = null;
  }

  toggle() {
    this.muted = !this.muted;
    this.play(700, 0.1);
    return this.muted;
  }

  handle(event) {
    if (event.type === 'ended') this.play(event.result.won ? 900 : 100, 0.4, 'sawtooth', 0.05);
    else if (SOUNDS[event.type]) this.play(...SOUNDS[event.type]);
  }

  play(frequency, duration = 0.06, type = 'sine', volume = 0.035) {
    if (this.muted) return;
    try {
      this.context ??= this.contextFactory();
      const context = this.context;
      Promise.resolve(context.resume()).catch(() => {});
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
      oscillator.start();
      oscillator.stop(context.currentTime + duration);
    } catch {
      /* Áudio é opcional. */
    }
  }

  dispose() {
    this.context?.close()?.catch(() => {});
    this.context = null;
  }
}
