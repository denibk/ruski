/** Granica prema glasovnom modelu. Ostatak aplikacije ne zna da je to Gemini. */

export interface Connection {
  provider: string;
  url: string;
  setup: Record<string, unknown>;
}

export interface VoiceEvents {
  onReady(): void;
  onAudio(pcm: Int16Array<ArrayBuffer>): void;
  onText(role: "ja" | "tutor", text: string): void;
  /** Korisnik je upao u reč: zvuk koji čeka treba baciti. */
  onInterrupted(): void;
  /** Tekst odgovora je ceo, iako se zvuk još pušta. */
  onGenerated(): void;
  onTurnComplete(): void;
  onUsage(raw: Record<string, unknown>): void;
  onHandle(handle: string): void;
  /** Veza je pukla ili uskoro ističe. */
  onLost(reason: string): void;
}

export interface VoiceClient {
  sendAudio(pcm: ArrayBuffer): void;
  sendText(text: string): void;
  /** Zapisnik starijeg dela razgovora. Tekst je mnogo jeftiniji od zvuka koji se zaboravlja. */
  remember(notes: string): void;
  close(): void;
}

export type ConnectVoice = (connection: Connection, events: VoiceEvents) => VoiceClient;

export interface AudioIO {
  /** Mora da se pozove direktno iz klika, inače iPhone ne pušta zvuk. */
  open(onChunk: (pcm: ArrayBuffer) => void): Promise<void>;
  play(pcm: Int16Array<ArrayBuffer>): void;
  flush(): void;
  /** Tačno i dok zvuk još odjekuje, jer bi ga mikrofon uhvatio. */
  isPlaying(): boolean;
  setMuted(muted: boolean): void;
  close(): void;
}
