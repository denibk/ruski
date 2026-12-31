/// <reference types="vite/client" />

/** Verzija podataka za akcenat, upisuje je Vite. */
declare const __IZVOR__: string;

interface ImportMetaEnv {
  /** Samo za probu na lažnom serveru. */
  readonly VITE_GEMINI_URL?: string;
}
