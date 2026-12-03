// AudioWorklet on the audio thread. Its input is already what whisper.cpp
// wants: the AudioContext runs at 16 kHz (Chromium resamples each source),
// all sources are summed into one input, and the node's channelCount 1 with
// 'speakers' interpretation downmixes stereo to mono by averaging. Here the
// samples are clamped to [-1, 1] and posted to the page in 1 s chunks
// (transferred, not copied), plus an input level ~10× a second for the meter.

declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}
declare function registerProcessor(name: string, processor: typeof AudioWorkletProcessor): void;
declare const sampleRate: number;

class PcmTap extends AudioWorkletProcessor {
  private chunk = new Float32Array(sampleRate);
  private filled = 0;
  private levelSum = 0;
  private levelCount = 0;

  constructor() {
    super();
    this.port.onmessage = (event: MessageEvent) => {
      if (event.data !== 'flush') return;
      this.post();
      this.port.postMessage('flushed');
    };
  }

  private post() {
    if (!this.filled) return;
    const out = this.chunk.slice(0, this.filled);
    this.port.postMessage(out, [out.buffer]);
    this.filled = 0;
  }

  process(inputs: Float32Array[][]) {
    const mono = inputs[0]?.[0];
    if (!mono) return true;
    for (let i = 0; i < mono.length; i++) {
      const s = Math.max(-1, Math.min(1, mono[i]!));
      this.chunk[this.filled++] = s;
      this.levelSum += s * s;
      if (this.filled === this.chunk.length) this.post();
    }
    this.levelCount += mono.length;
    if (this.levelCount >= sampleRate / 10) {
      this.port.postMessage(Math.sqrt(this.levelSum / this.levelCount));
      this.levelSum = 0;
      this.levelCount = 0;
    }
    return true;
  }
}

registerProcessor('pcm-tap', PcmTap);
