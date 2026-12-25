"""Workers AI REST adapter. Never upgrades a plan or falls back to another provider."""
import base64
import json
from urllib.parse import quote
import httpx
from .config import Settings


class ProviderUnavailable(RuntimeError):
    pass


# Curated Deepgram Aura-2 speakers served by Workers AI (id -> label, accent, gender, short description).
VOICES = [
    {"id": "pandora", "label": "Pandora", "accent": "gb", "gender": "female", "description": "spokojny, wyraźny"},
    {"id": "draco", "label": "Draco", "accent": "gb", "gender": "male", "description": "ciepły, rzeczowy"},
    {"id": "luna", "label": "Luna", "accent": "us", "gender": "female", "description": "młody, energiczny"},
    {"id": "asteria", "label": "Asteria", "accent": "us", "gender": "female", "description": "pewny, wyrazisty"},
    {"id": "thalia", "label": "Thalia", "accent": "us", "gender": "female", "description": "naturalny, rozmowny"},
    {"id": "orion", "label": "Orion", "accent": "us", "gender": "male", "description": "spokojny, uprzejmy"},
    {"id": "arcas", "label": "Arcas", "accent": "us", "gender": "male", "description": "naturalny, przyjazny"},
    {"id": "apollo", "label": "Apollo", "accent": "us", "gender": "male", "description": "swobodny, pewny siebie"},
]
VOICE_IDS = {voice["id"]: voice for voice in VOICES}


def sized_wav(data: bytearray) -> bytes:
    """The voice is streamed, so its header claims about 2 GB (12 hours) of sound; write the real sizes for strict players."""
    position = 12
    while position + 8 <= len(data):
        if data[position:position + 4] == b"data":
            data[position + 4:position + 8] = (len(data) - position - 8).to_bytes(4, "little")
            data[4:8] = (len(data) - 8).to_bytes(4, "little")
            break
        size = int.from_bytes(data[position + 4:position + 8], "little")
        position += 8 + size + size % 2
    return bytes(data)


class CloudflareAI:
    def __init__(self, cfg: Settings, transport=None):
        self.cfg = cfg
        self.transport = transport

    def run(self, model: str, payload: dict, audio=False):
        endpoint = ("https://api.cloudflare.com/client/v4/accounts/" + self.cfg.cloudflare_account_id
                    + "/ai/run/" + quote(model, safe="@/"))
        with httpx.Client(timeout=45, transport=self.transport, follow_redirects=False) as client:
            with client.stream("POST", endpoint, headers={"Authorization": "Bearer " + self.cfg.cloudflare_api_token},
                               json=payload) as response:
                if response.status_code in (402, 429):
                    raise ProviderUnavailable("Limit dostawcy AI został osiągnięty. Spróbuj później; nie przełączono na płatne API.")
                if not response.is_success:
                    raise ProviderUnavailable("Cloudflare AI jest niedostępne. Sprawdź konfigurację lub spróbuj później.")
                data = bytearray()
                for part in response.iter_bytes():
                    data.extend(part)
                    if len(data) > 8 * 1024 * 1024:
                        raise ProviderUnavailable("Odpowiedź dostawcy AI przekracza limit rozmiaru.")
                mime = response.headers.get("content-type", "").split(";")[0]
        if audio:
            if not data or not bytes(data).startswith(b"RIFF"):
                raise ProviderUnavailable("Dostawca nie zwrócił prawidłowego audio WAV.")
            return sized_wav(data), "audio/wav"
        if "json" not in mime:
            raise ProviderUnavailable("Dostawca AI zwrócił nieprawidłową odpowiedź.")
        try:
            body = json.loads(data)
            if body.get("success") is False:
                raise ProviderUnavailable("Cloudflare AI odrzuciło żądanie. Nie zmieniono dostawcy.")
            result = body.get("result", body)
            if not isinstance(result, dict):
                raise ValueError()
            return result
        except (ValueError, AttributeError):
            raise ProviderUnavailable("Dostawca AI zwrócił nieprawidłowy JSON.") from None

    def text(self, instructions: str, prompt: str, max_tokens: int, schema: dict | None = None) -> str:
        payload = {
            "messages": [{"role": "system", "content": instructions}, {"role": "user", "content": prompt}],
            "max_completion_tokens": max_tokens, "stream": False,
        }
        if schema:
            payload["response_format"] = {"type": "json_schema",
                "json_schema": {"name": "structured_reply", "schema": schema, "strict": True}}
        result = self.run(self.cfg.cloudflare_text_model, payload)
        text = result.get("response")
        if isinstance(text, (dict, list)):
            # Structured output (json_schema) may come back already parsed.
            text = json.dumps(text, ensure_ascii=False)
        if text is None:
            try:
                text = result["choices"][0]["message"]["content"]
            except (KeyError, IndexError, TypeError):
                raise ProviderUnavailable("Dostawca AI nie zwrócił tekstu.") from None
        if not isinstance(text, str) or not text.strip():
            raise ProviderUnavailable("Dostawca AI nie zwrócił tekstu.")
        return text.strip()

    def embed(self, texts: list[str]) -> list[list[float]]:
        result = self.run(self.cfg.cloudflare_embedding_model, {"text": texts})
        if not isinstance(result.get("data"), list):
            raise ProviderUnavailable("Dostawca AI nie zwrócił embeddingów.")
        return result["data"]

    def audio(self, sentence: str, accent: str, voice: str | None = None):
        if voice not in VOICE_IDS:
            voice = self.cfg.cloudflare_voice_gb if accent == "gb" else self.cfg.cloudflare_voice_us
        return self.run(self.cfg.cloudflare_tts_model,
                        {"text": sentence, "speaker": voice, "encoding": "linear16", "container": "wav"}, audio=True)

    def transcribe(self, audio: bytes) -> str:
        result = self.run(self.cfg.cloudflare_stt_model,
                          {"audio": base64.b64encode(audio).decode(), "language": "en", "task": "transcribe"})
        text = result.get("text")
        if not isinstance(text, str):
            raise ProviderUnavailable("Dostawca AI nie zwrócił transkrypcji.")
        return text.strip()
