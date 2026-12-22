import { SoundTone } from '../types';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private customAudio: HTMLAudioElement | null = null;

  private init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
  }

  private withAudioContext(fn: (ctx: AudioContext) => void) {
    try {
      this.init();
      const ctx = this.ctx;
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        ctx.resume().then(() => fn(ctx)).catch(() => {});
      } else {
        fn(ctx);
      }
    } catch {
      // Audio fallback
    }
  }

  playTone(tone: SoundTone = 'chime', customUrl?: string) {
    if (tone === 'custom' && customUrl) {
      try {
        if (this.customAudio) {
          this.customAudio.pause();
          this.customAudio.currentTime = 0;
        }
        this.customAudio = new Audio(customUrl);
        this.customAudio.play().catch(() => {
          this.playChime();
        });
        return;
      } catch {
        // fallback
      }
    }

    switch (tone) {
      case 'splash':
        this.playWaterSplash();
        break;
      case 'zen':
        this.playZenBell();
        break;
      case 'bell':
        this.playSoftBell();
        break;
      case 'marimba':
        this.playMarimba();
        break;
      case 'digital':
        this.playDigitalBeep();
        break;
      case 'chime':
      default:
        this.playChime();
        break;
    }
  }

  playChime() {
    this.withAudioContext((ctx) => {
      const now = ctx.currentTime;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(523.25, now); // C5
      osc1.frequency.exponentialRampToValueAtTime(659.25, now + 0.3); // E5

      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(783.99, now + 0.1); // G5
      osc2.frequency.exponentialRampToValueAtTime(1046.5, now + 0.5); // C6

      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);

      osc1.start(now);
      osc2.start(now + 0.1);
      osc1.stop(now + 0.8);
      osc2.stop(now + 0.8);
    });
  }

  playWaterSplash() {
    this.withAudioContext((ctx) => {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(300, now);
      osc.frequency.exponentialRampToValueAtTime(1400, now + 0.15);

      gain.gain.setValueAtTime(0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.2);
    });
  }

  playZenBell() {
    this.withAudioContext((ctx) => {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, now); // A4 singing bowl
      osc.frequency.exponentialRampToValueAtTime(432, now + 1.2);

      gain.gain.setValueAtTime(0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.5);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 1.5);
    });
  }

  playSoftBell() {
    this.withAudioContext((ctx) => {
      const now = ctx.currentTime;
      const freqs = [587.33, 1174.66]; // D5 + D6 harmonic bell
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now);
        gain.gain.setValueAtTime(idx === 0 ? 0.22 : 0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 1.1);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 1.1);
      });
    });
  }

  playMarimba() {
    this.withAudioContext((ctx) => {
      const now = ctx.currentTime;
      const notes = [392.0, 493.88, 587.33]; // G4 - B4 - D5 warm triad
      notes.forEach((freq, i) => {
        const t = now + i * 0.09;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.24, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.28);
      });
    });
  }

  playDigitalBeep() {
    this.withAudioContext((ctx) => {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'square';
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.setValueAtTime(1760, now + 0.08);

      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.2);
    });
  }
}

export const soundEngine = new SoundEngine();
