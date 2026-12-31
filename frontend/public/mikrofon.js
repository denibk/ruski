// Radi u zvučnoj niti: spušta zvuk na 16 kHz i šalje komade od 100 ms.
const RATE = 16000;
const CHUNK = 1600;

class Mikrofon extends AudioWorkletProcessor {
  constructor() {
    super();
    this.step = sampleRate / RATE;
    this.sum = 0;
    this.count = 0;
    this.position = 0;
    this.out = new Int16Array(CHUNK);
    this.length = 0;
  }

  process([input]) {
    const samples = input[0];
    if (!samples) return true;
    for (const sample of samples) {
      this.sum += sample;
      this.count++;
      this.position++;
      if (this.position < this.step) continue;
      // Prosek umesto preskakanja uzoraka, da visoki tonovi ne prave šum.
      const value = Math.max(-1, Math.min(1, this.sum / this.count));
      this.out[this.length++] = value * 0x7fff;
      this.position -= this.step;
      this.sum = 0;
      this.count = 0;
      if (this.length === CHUNK) {
        this.port.postMessage(this.out.buffer, [this.out.buffer]);
        this.out = new Int16Array(CHUNK);
        this.length = 0;
      }
    }
    return true;
  }
}

registerProcessor("mikrofon", Mikrofon);
