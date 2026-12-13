// Small generated sounds — no audio files, nothing over the network.
// The context is created on the first user gesture, as browsers require.

export class GardenSounds {
  constructor() {
    this.context = null;
    this.enabled = true;
  }

  wake() {
    if (!this.context) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (AudioCtor) this.context = new AudioCtor();
    }
    if (this.context && this.context.state === 'suspended') this.context.resume();
  }

  tone(freq, seconds, { type = 'sine', gain = 0.08, slideTo = null, delay = 0 } = {}) {
    if (!this.enabled || !this.context) return;
    const start = this.context.currentTime + delay;
    const osc = this.context.createOscillator();
    const amp = this.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(gain, start + 0.015);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(amp).connect(this.context.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  step() { this.tone(190, 0.05, { type: 'triangle', gain: 0.012 }); }
  bump() { this.tone(96, 0.09, { type: 'triangle', gain: 0.05, slideTo: 70 }); }
  firefly() { this.tone(1180, 0.16, { gain: 0.045, slideTo: 1560 }); }
  oil() { this.tone(420, 0.2, { type: 'triangle', gain: 0.06, slideTo: 640 }); }
  shearsPickup() { this.tone(880, 0.1, { type: 'square', gain: 0.025 }); this.tone(1320, 0.14, { type: 'square', gain: 0.02, delay: 0.07 }); }
  snip() { this.tone(2400, 0.05, { type: 'sawtooth', gain: 0.03, slideTo: 900 }); this.tone(1700, 0.07, { type: 'sawtooth', gain: 0.025, slideTo: 700, delay: 0.08 }); }
  seed(count) {
    const base = [523, 659, 784][Math.min(count - 1, 2)] || 523;
    this.tone(base, 0.28, { gain: 0.07 });
    this.tone(base * 1.5, 0.34, { gain: 0.05, delay: 0.09 });
  }
  gateOpen() { [392, 523, 659, 784].forEach((f, i) => this.tone(f, 0.4, { gain: 0.06, delay: i * 0.11 })); }
  thorn() { this.tone(300, 0.12, { type: 'sawtooth', gain: 0.035, slideTo: 180 }); }
  ui() { this.tone(660, 0.07, { type: 'triangle', gain: 0.035 }); }
  win() { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => this.tone(f, 0.42, { gain: 0.065, delay: i * 0.13 })); }
}
