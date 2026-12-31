import type { AudioIO } from "./types.ts";

const OUTPUT_RATE = 24000;
/** Koliko sekundi posle poslednjeg zvuka zvučnik i soba još odjekuju. */
const ECHO = 0.3;

export class MicrophoneError extends Error {}

function explain(error: unknown): string {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError")
    return "Mikrofon nije dozvoljen. Uključi ga za ovu stranicu u podešavanjima browsera, pa pokušaj ponovo.";
  if (name === "NotFoundError") return "Mikrofon nije pronađen. Priključi ga, pa pokušaj ponovo.";
  if (name === "NotReadableError") return "Mikrofon koristi druga aplikacija. Zatvori je, pa pokušaj ponovo.";
  return "Mikrofon ne može da se uključi. Osveži stranicu i pokušaj ponovo.";
}

export class BrowserAudio implements AudioIO {
  private context: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private sources = new Set<AudioBufferSourceNode>();
  private playUntil = -Infinity;

  async open(onChunk: (pcm: ArrayBuffer) => void): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia)
      throw new MicrophoneError("Mikrofon radi samo preko bezbedne adrese (https) ili na ovom računaru.");
    const context = new AudioContext();
    this.context = context;
    const resumed = context.resume(); // još smo u kliku
    // iPhone zaustavi zvuk kad stigne poziv ili pređeš u drugu aplikaciju.
    context.onstatechange = () => void this.wake();
    document.addEventListener("visibilitychange", this.wake);
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
    } catch (error) {
      this.close();
      throw new MicrophoneError(explain(error));
    }
    await resumed;
    await context.audioWorklet.addModule(`${import.meta.env.BASE_URL}mikrofon.js`);
    const worklet = new AudioWorkletNode(context, "mikrofon", { numberOfOutputs: 0 });
    worklet.port.onmessage = ({ data }: MessageEvent<ArrayBuffer>) => onChunk(data);
    context.createMediaStreamSource(this.stream).connect(worklet);
  }

  private wake = () => {
    if (this.context && this.context.state !== "running" && this.context.state !== "closed")
      if (document.visibilityState === "visible") void this.context.resume().catch(() => {});
  };

  play(pcm: Int16Array<ArrayBuffer>): void {
    const context = this.context;
    if (!context || pcm.length === 0) return;
    const buffer = context.createBuffer(1, pcm.length, OUTPUT_RATE);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < pcm.length; i++) channel[i] = pcm[i]! / 0x8000;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    // Komadi stižu brže nego što se puštaju, pa se nižu jedan za drugim.
    const at = Math.max(this.playUntil, context.currentTime + 0.05);
    source.start(at);
    this.playUntil = at + buffer.duration;
    this.sources.add(source);
    source.onended = () => this.sources.delete(source);
  }

  flush(): void {
    for (const source of this.sources) source.stop();
    this.sources.clear();
    this.playUntil = Math.min(this.playUntil, this.context?.currentTime ?? 0);
  }

  isPlaying(): boolean {
    const { context } = this;
    return context !== null && this.playUntil + ECHO + (context.outputLatency || 0) > context.currentTime;
  }

  setMuted(muted: boolean): void {
    for (const track of this.stream?.getTracks() ?? []) track.enabled = !muted;
  }

  close(): void {
    this.flush();
    document.removeEventListener("visibilitychange", this.wake);
    if (this.context) this.context.onstatechange = null;
    for (const track of this.stream?.getTracks() ?? []) track.stop();
    void this.context?.close();
    this.stream = null;
    this.context = null;
    this.playUntil = -Infinity;
  }
}
