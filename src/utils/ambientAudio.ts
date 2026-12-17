// Web Audio API Focus & Lofi Ambient Generator

export type AmbientSoundType = 'rain' | 'binaural' | 'cafe' | null;

class AmbientSoundPlayer {
  private ctx: AudioContext | null = null;
  private currentType: AmbientSoundType = null;
  private gainNode: GainNode | null = null;
  private activeNodes: (AudioNode | number)[] = [];
  private volume: number = 0.35;

  private initCtx(): AudioContext {
    if (!this.ctx) {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new AudioContextClass();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return this.ctx;
  }

  play(type: AmbientSoundType) {
    this.stop();
    if (!type) return;

    const ctx = this.initCtx();
    this.currentType = type;

    this.gainNode = ctx.createGain();
    this.gainNode.gain.setValueAtTime(this.volume, ctx.currentTime);
    this.gainNode.connect(ctx.destination);

    if (type === 'rain') {
      this.startRain(ctx, this.gainNode);
    } else if (type === 'binaural') {
      this.startBinaural(ctx, this.gainNode);
    } else if (type === 'cafe') {
      this.startCafe(ctx, this.gainNode);
    }
  }

  setVolume(val: number) {
    this.volume = Math.max(0, Math.min(1, val));
    if (this.gainNode && this.ctx) {
      this.gainNode.gain.setValueAtTime(this.volume, this.ctx.currentTime);
    }
  }

  getVolume(): number {
    return this.volume;
  }

  getCurrentType(): AmbientSoundType {
    return this.currentType;
  }

  stop() {
    this.activeNodes.forEach((node) => {
      if (typeof node === 'number') {
        window.clearInterval(node);
      } else {
        try {
          (node as any).stop?.();
          (node as any).disconnect?.();
        } catch (e) {}
      }
    });
    this.activeNodes = [];
    this.currentType = null;
  }

  private startRain(ctx: AudioContext, destination: GainNode) {
    // Generate pink noise for gentle rain
    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.05;
      b6 = white * 0.115926;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    // Filter to simulate soft raindrops
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1200, ctx.currentTime);

    noise.connect(filter);
    filter.connect(destination);
    noise.start();
    this.activeNodes.push(noise, filter);
  }

  private startBinaural(ctx: AudioContext, destination: GainNode) {
    // Alpha wave (10Hz difference: 200Hz Left, 210Hz Right)
    const merger = ctx.createChannelMerger(2);

    const oscLeft = ctx.createOscillator();
    oscLeft.type = 'sine';
    oscLeft.frequency.setValueAtTime(200, ctx.currentTime);

    const oscRight = ctx.createOscillator();
    oscRight.type = 'sine';
    oscRight.frequency.setValueAtTime(210, ctx.currentTime);

    oscLeft.connect(merger, 0, 0);
    oscRight.connect(merger, 0, 1);
    merger.connect(destination);

    oscLeft.start();
    oscRight.start();
    this.activeNodes.push(oscLeft, oscRight, merger);
  }

  private startCafe(ctx: AudioContext, destination: GainNode) {
    // Warm soothing low frequencies
    const osc1 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(140, ctx.currentTime);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(175, ctx.currentTime);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(450, ctx.currentTime);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(destination);

    osc1.start();
    osc2.start();
    this.activeNodes.push(osc1, osc2, filter);
  }
}

export const ambientPlayer = new AmbientSoundPlayer();
