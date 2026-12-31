import { afterEach, expect, it, vi } from "vitest";
import { connectionFor } from "./token.ts";

const KEY = "tajni-kljuc";
const google = (status = 200) => {
  const fetch = vi.fn(async (_url: string, _options: RequestInit) => Response.json({ name: "auth_tokens/kratak" }, { status }));
  vi.stubGlobal("fetch", fetch);
  return fetch;
};
afterEach(() => vi.unstubAllGlobals());

it("ključ ide samo u zaglavlju, a veza dobija kratkotrajni token", async () => {
  const fetch = google();
  const connection = await connectionFor(KEY, "Uputstvo");
  const [url, options] = fetch.mock.calls[0]!;
  expect(options.headers).toMatchObject({ "x-goog-api-key": KEY });
  expect(url + options.body + JSON.stringify(connection)).not.toContain(KEY);
  expect(connection.url).toMatch(/^wss:.*access_token=auth_tokens\/kratak$/);
  expect(connection.setup).toMatchObject({
    systemInstruction: { parts: [{ text: "Uputstvo" }] },
    sessionResumption: {},
    contextWindowCompression: { triggerTokens: "3000" },
  });
});

it("token ne zaključava uputstvo, inače Google prekida vezu kad stigne zapisnik", async () => {
  const fetch = google();
  await connectionFor(KEY, "Uputstvo", "h1");
  const body = JSON.parse(fetch.mock.calls[0]![1].body as string);
  expect(body.fieldMask).toBe("model,generationConfig,contextWindowCompression");
  expect(Object.keys(body.bidiGenerateContentSetup)).toEqual(body.fieldMask.split(","));
  expect(body.uses).toBe(1);
});

it.each([[400, "kljuc"], [401, "kljuc"], [402, "kredit"], [403, "pristup"], [429, "limit"], [500, "servis"]])(
  "greška %i",
  async (status, code) => {
    google(status);
    await expect(connectionFor(KEY)).rejects.toMatchObject({ code });
  },
);

it("bez interneta", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("mreža")));
  await expect(connectionFor(KEY)).rejects.toMatchObject({ code: "internet" });
});
