import { readFileSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { loadEnv, type Plugin } from "vite";
import { defineConfig } from "vitest/config";

const izvor = JSON.parse(readFileSync(new URL("./public/izvor/indeks.json", import.meta.url), "utf8")) as {
  verzija: string;
};

/** Stranica sme da priča samo sa sobom i sa Gemini servisom, jer telefon čuva ključ. */
function zastita(server: string): Plugin {
  const policy = [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    "img-src 'self' data:",
    "manifest-src 'self'",
    `connect-src 'self' ${server} ${server.replace("http", "ws")}`,
    "base-uri 'none'",
    "form-action 'none'",
  ].join("; ");
  return {
    name: "zastita",
    apply: "build",
    transformIndexHtml: () => [
      { tag: "meta", attrs: { "http-equiv": "Content-Security-Policy", content: policy }, injectTo: "head-prepend" },
    ],
  };
}

export default defineConfig(({ mode }) => ({
  // Relativno, pa radi i na adresi oblika nalog.github.io/ruski/.
  base: "./",
  define: { __IZVOR__: JSON.stringify(izvor.verzija) },
  plugins: [
    react(),
    zastita(loadEnv(mode, ".", "VITE_").VITE_GEMINI_URL ?? "https://generativelanguage.googleapis.com"),
  ],
  server: { host: "127.0.0.1", port: 5173, strictPort: true },
  preview: { host: "127.0.0.1", port: 8000, strictPort: true },
}));
