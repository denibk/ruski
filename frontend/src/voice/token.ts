import { ApiError } from "../api/error.ts";
import config from "../model.json";
import type { Connection } from "./types.ts";

const SERVER = import.meta.env.VITE_GEMINI_URL ?? "https://generativelanguage.googleapis.com";
const LANGUAGES = ["ru", "sr"];
// Token zaključava samo ovo. Uputstvo ostaje otvoreno, jer u njega usred razgovora
// ide zapisnik starijih replika, a Google to odbija kad je i ono zaključano.
const LOCKED = ["model", "generationConfig", "contextWindowCompression"] as const;
// Veza traje do 60 minuta, pa token mora da pokrije i nastavak iste sesije.
const LIFETIME = 70 * 60_000;
const START_WITHIN = 2 * 60_000;

const MESSAGES: Record<number, [code: string, message: string]> = {
  400: ["kljuc", "Gemini ključ nije ispravan. Proveri ga u podešavanjima."],
  401: ["kljuc", "Gemini ključ nije ispravan. Proveri ga u podešavanjima."],
  402: ["kredit", "Gemini projekat nema više kredita. Dopuni ga u Google AI Studiju ili upiši drugi ključ."],
  403: ["pristup", "Google ne dozvoljava pristup ovim ključem. Proveri projekat u Google AI Studiju."],
  404: ["model", "Glasovni model više nije dostupan."],
  429: ["limit", "Gemini limit je potrošen. Rečnik i dalje radi, a razgovor pokušaj kasnije."],
};

const setupFor = (instruction: string, handle: string | null) => ({
  model: `models/${config.model}`,
  generationConfig: {
    responseModalities: ["AUDIO"],
    // Bez jezika glas podrazumevano dobija američki izgovor.
    speechConfig: { languageCode: "ru-RU", voiceConfig: { prebuiltVoiceConfig: { voiceName: config.glas } } },
  },
  systemInstruction: { parts: [{ text: instruction }] },
  inputAudioTranscription: { languageCodes: LANGUAGES },
  outputAudioTranscription: { languageCodes: LANGUAGES },
  // Šum u sobi ne sme da se računa kao govor. Pola sekunde pre govora se čuva, da se reč ne odseče.
  realtimeInputConfig: {
    automaticActivityDetection: { startOfSpeechSensitivity: "START_SENSITIVITY_LOW", prefixPaddingMs: 500 },
  },
  sessionResumption: handle ? { handle } : {},
  // Najstariji zvuk se zaboravlja, a uputstvo sa planom i zapisnikom uvek ostaje.
  contextWindowCompression: {
    triggerTokens: String(config.pamti_do_tokena),
    slidingWindow: { targetTokens: String(config.skrati_na_tokena) },
  },
});

/** Od ključa pravi kratkotrajni token za jednu vezu. Ključ ide samo Google-u, u zaglavlju. */
export async function connectionFor(key: string, instruction = "", handle: string | null = null): Promise<Connection> {
  const setup = setupFor(instruction, handle);
  const inTime = (ms: number) => new Date(Date.now() + ms).toISOString().replace(/\.\d+Z$/, "Z");
  let response: Response;
  try {
    response = await fetch(`${SERVER}/v1beta/auth_tokens`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        uses: 1,
        expireTime: inTime(LIFETIME),
        newSessionExpireTime: inTime(START_WITHIN),
        bidiGenerateContentSetup: Object.fromEntries(LOCKED.map((name) => [name, setup[name]])),
        fieldMask: LOCKED.join(","),
      }),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new ApiError("Nema veze sa Gemini servisom. Proveri internet.", [], null, "internet");
  }
  if (!response.ok) {
    const [code, message] = MESSAGES[response.status] ?? ["servis", "Gemini trenutno ne radi. Pokušaj ponovo za minut."];
    throw new ApiError(message, [], null, code);
  }
  const { name } = (await response.json()) as { name: string };
  const path = "/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained";
  return { provider: "gemini", url: `${SERVER.replace("http", "ws")}${path}?access_token=${name}`, setup };
}
