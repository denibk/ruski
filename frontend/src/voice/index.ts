import { useSyncExternalStore } from "react";
import { api } from "../api/client.ts";
import { BrowserAudio } from "./audio.ts";
import { Conversation } from "./conversation.ts";
import { connectGemini } from "./gemini.ts";
import type { ConnectVoice } from "./types.ts";

/** Novi glasovni model se dodaje ovde i u token.ts. */
const PROVIDERS: Record<string, ConnectVoice> = { gemini: connectGemini };

const connect: ConnectVoice = (connection, events) => {
  const provider = PROVIDERS[connection.provider];
  if (!provider) throw new Error(`Nepoznat glasovni servis: ${connection.provider}`);
  return provider(connection, events);
};

export const conversation = new Conversation(
  {
    start: api.startConversation,
    resume: api.resumeConversation,
    progress: api.saveProgress,
    accents: async (text) => (await api.accentText(text)).text,
  },
  connect,
  new BrowserAudio(),
);

// Zatvaranje stranice čuva razgovor i gasi mikrofon.
addEventListener("pagehide", () => void conversation.end());

export const useConversation = () => useSyncExternalStore(conversation.subscribe, conversation.getState);
