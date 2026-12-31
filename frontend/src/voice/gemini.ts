import type { ConnectVoice } from "./types.ts";

interface ServerMessage {
  setupComplete?: object;
  serverContent?: {
    modelTurn?: { parts?: { inlineData?: { data: string } }[] };
    inputTranscription?: { text?: string };
    outputTranscription?: { text?: string };
    interrupted?: boolean;
    generationComplete?: boolean;
    turnComplete?: boolean;
  };
  usageMetadata?: Record<string, unknown>;
  sessionResumptionUpdate?: { newHandle?: string; resumable?: boolean };
  goAway?: object;
}

function toBase64(buffer: ArrayBuffer): string {
  let binary = "";
  for (const byte of new Uint8Array(buffer)) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(data: string): Int16Array<ArrayBuffer> {
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length & ~1);
  for (let i = 0; i < bytes.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Int16Array(bytes.buffer);
}

export const connectGemini: ConnectVoice = ({ url, setup }, events) => {
  const socket = new WebSocket(url);
  socket.binaryType = "arraybuffer";
  let ready = false;
  let finished = false;

  const lost = (reason: string) => {
    if (finished) return;
    finished = true;
    socket.close();
    events.onLost(reason);
  };
  const send = (message: object) => {
    if (ready && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
  };

  socket.onopen = () => socket.send(JSON.stringify({ setup }));
  socket.onclose = (event) => lost(event.reason || `zatvoreno (${event.code})`);
  socket.onmessage = ({ data }: MessageEvent<string | ArrayBuffer>) => {
    if (finished) return;
    const message = JSON.parse(typeof data === "string" ? data : new TextDecoder().decode(data)) as ServerMessage;
    if (message.setupComplete) {
      ready = true;
      events.onReady();
    }
    // Jedna poruka može da nosi više stvari odjednom, zato nema "else".
    const { usageMetadata, sessionResumptionUpdate: resumption, serverContent: content } = message;
    if (content?.inputTranscription?.text) events.onText("ja", content.inputTranscription.text);
    if (content?.outputTranscription?.text) events.onText("tutor", content.outputTranscription.text);
    if (content?.interrupted) events.onInterrupted();
    for (const part of content?.modelTurn?.parts ?? []) {
      if (part.inlineData) events.onAudio(fromBase64(part.inlineData.data));
    }
    if (usageMetadata) events.onUsage(usageMetadata);
    if (resumption?.resumable && resumption.newHandle) events.onHandle(resumption.newHandle);
    if (content?.generationComplete) events.onGenerated();
    if (content?.turnComplete) events.onTurnComplete();
    if (message.goAway) lost("goAway");
  };

  return {
    sendAudio: (pcm) => send({ realtimeInput: { audio: { data: toBase64(pcm), mimeType: "audio/pcm;rate=16000" } } }),
    sendText: (text) => send({ clientContent: { turns: [{ role: "user", parts: [{ text }] }], turnComplete: true } }),
    remember: (notes) => {
      const base = (setup.systemInstruction as { parts: { text: string }[] }).parts[0]!.text;
      send({ contextUpdate: { systemInstruction: { parts: [{ text: `${base}\n\n${notes}` }] } } });
    },
    close: () => {
      finished = true;
      socket.close(1000);
    },
  };
};
