"""Lažni Gemini Live server za probu bez interneta i bez ključa.

Govori isti protokol kao pravi, ali odgovara unapred spremljenim rečenicama i
zvukom iz fajla (ili tonom). Pokretanje iz glavnog foldera:

  pip install fastapi "uvicorn[standard]"
  uvicorn --app-dir alati lazni_gemini:app --port 8099
  cd frontend && VITE_GEMINI_URL=http://127.0.0.1:8099 npm run dev
"""

import asyncio
import base64
import json
import math
import struct

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI()
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
RATE = 24000
REPLIES = [
    "Здравствуйте! Как вас зовут?",
    "Очень приятно! Вы живёте в Сербии?",
    "Хорошо. А где вы сейчас, дома?",
    "Благословите. Вы паломник?",
]
HEARD = ["Меня зовут Иван.", "Да, я жить в Сербии.", "Да, я дома.", "Да, я паломник."]
log: list[dict] = []


def tone(seconds: float) -> bytes:
    n = int(RATE * seconds)
    return struct.pack(f"<{n}h", *(int(4000 * math.sin(2 * math.pi * 220 * i / RATE)) for i in range(n)))


@app.post("/v1beta/auth_tokens")
def token() -> dict:
    return {"name": "auth_tokens/proba"}


@app.get("/log")
def get_log() -> list[dict]:
    return log


@app.websocket("/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained")
async def live(socket: WebSocket) -> None:
    await socket.accept()

    async def send(message: dict) -> None:
        # Pravi server šalje JSON u binarnim porukama.
        await socket.send_bytes(json.dumps(message, ensure_ascii=False).encode())

    setup = (await socket.receive_json())["setup"]
    resumed = bool(setup["sessionResumption"].get("handle"))
    log.append({"setup": resumed})
    await send({"setupComplete": {}})
    count, loud, context = (1 if resumed else 0), 0, 400
    speaking: asyncio.Task | None = None

    async def reply(heard: str | None) -> None:
        nonlocal count, context
        text = REPLIES[count % len(REPLIES)]
        count += 1
        if heard:
            await send({"serverContent": {"inputTranscription": {"text": heard}}})
        audio = tone(2.5)
        for i, word in enumerate(text.split(" ")):
            chunk = audio[i * 24000 : (i + 1) * 24000]
            await send(
                {
                    "serverContent": {
                        "outputTranscription": {"text": (" " if i else "") + word},
                        "modelTurn": {
                            "parts": [
                                {
                                    "inlineData": {
                                        "mimeType": "audio/pcm;rate=24000",
                                        "data": base64.b64encode(chunk).decode(),
                                    }
                                }
                            ]
                        },
                    }
                }
            )
            await asyncio.sleep(0.15)
        # Pravi server završava odgovor tek kad zvuk istekne, pa do tada može da se upadne u reč.
        await send({"serverContent": {"generationComplete": True}})
        await asyncio.sleep(2)
        context += 300
        details = [
            {"modality": "TEXT", "tokenCount": 400},
            {"modality": "AUDIO", "tokenCount": context - 400},
        ]
        await send(
            {
                "serverContent": {"turnComplete": True},
                "usageMetadata": {
                    "promptTokenCount": context,
                    "promptTokensDetails": details,
                    "responseTokenCount": 70,
                    "responseTokensDetails": [{"modality": "AUDIO", "tokenCount": 70}],
                },
            }
        )
        await send({"sessionResumptionUpdate": {"newHandle": f"h{count}", "resumable": True}})
        if count == 3:
            await send({"goAway": {"timeLeft": "5s"}})

    try:
        while True:
            message = await socket.receive_json()
            if content := message.get("clientContent"):
                log.append({"text": content["turns"][0]["parts"][0]["text"]})
                speaking = asyncio.create_task(reply(None))
            elif audio := message.get("realtimeInput", {}).get("audio"):
                pcm = base64.b64decode(audio["data"])
                samples = struct.unpack(f"<{len(pcm) // 2}h", pcm)
                level = math.sqrt(sum(s * s for s in samples) / len(samples))
                log.append({"audio": len(pcm), "mime": audio["mimeType"], "level": round(level)})
                loud = loud + 1 if level > 500 else 0
                if loud == 3 and speaking and not speaking.done():
                    speaking.cancel()
                    log.append({"interrupted": True})
                    await send({"serverContent": {"interrupted": True}})
                # Oko sekund govora računa se kao jedna moja replika.
                if loud == 10 and (speaking is None or speaking.done()):
                    speaking = asyncio.create_task(reply(HEARD[(count - 1) % len(HEARD)]))
    except WebSocketDisconnect:
        if speaking:
            speaking.cancel()
