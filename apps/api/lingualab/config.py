from functools import lru_cache
import os
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import model_validator


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    app_env: str = "production"
    database_url: str = ""
    auth_mode: str = "neon"
    neon_auth_base_url: str = ""
    local_auth_secret: str = ""
    ai_mode: str = "cloudflare"
    openai_api_key: str = ""
    openai_text_model: str = "gpt-4.1-mini"
    openai_embedding_model: str = "text-embedding-3-small"
    openai_tts_model: str = "gpt-4o-mini-tts"
    openai_stt_model: str = "gpt-4o-mini-transcribe"
    # Empty task overrides inherit AI_MODE; no automatic cross-provider fallback.
    text_provider: str = ""
    embedding_provider: str = ""
    tts_provider: str = ""
    stt_provider: str = ""
    compatible_base_url: str = ""
    compatible_api_key: str = ""
    compatible_text_model: str = ""
    compatible_embedding_model: str = ""
    compatible_tts_model: str = ""
    compatible_stt_model: str = ""
    compatible_tts_voice_gb: str = ""
    compatible_tts_voice_us: str = ""
    cloudflare_account_id: str = ""
    cloudflare_api_token: str = ""
    cloudflare_text_model: str = "@cf/mistralai/mistral-small-3.1-24b-instruct"
    cloudflare_embedding_model: str = "@cf/baai/bge-base-en-v1.5"
    cloudflare_tts_model: str = "@cf/deepgram/aura-2-en"
    cloudflare_stt_model: str = "@cf/openai/whisper-large-v3-turbo"
    cloudflare_voice_gb: str = "pandora"
    cloudflare_voice_us: str = "luna"
    vector_dimensions: int = 768
    qdrant_url: str = "http://qdrant:6333"
    qdrant_api_key: str = ""
    qdrant_collection: str = "lingualab"
    storage_mode: str = "s3"
    s3_endpoint_url: str = ""
    s3_access_key_id: str = ""
    s3_secret_access_key: str = ""
    s3_bucket: str = "lingualab"
    local_storage_path: str = "/data/files"
    public_api_url: str = "http://localhost:8000"
    cors_origins: str = "http://localhost:3000"
    max_upload_bytes: int = 10 * 1024 * 1024
    max_documents: int = 100
    max_daily_dictations: int = 200
    max_daily_turns: int = 150
    max_vocab_items: int = 1000
    max_daily_vocab_items: int = 200
    max_daily_translation_checks: int = 300
    max_turn_audio_bytes: int = 3 * 1024 * 1024
    pronunciation_check: bool = True
    max_daily_readings: int = 60
    max_daily_reading_attempts: int = 150
    max_daily_live_requests: int = 1000
    max_live_audio_bytes: int = 300 * 1024  # about 9 s

    def provider(self, task: str) -> str:
        return getattr(self, f"{task}_provider") or self.ai_mode

    @model_validator(mode="after")
    def check_modes(self):
        local = self.app_env in ("local", "test")
        hosted = bool(os.environ.get("VERCEL") or os.environ.get("CF_PAGES"))
        if self.auth_mode not in ("neon", "local") or self.ai_mode not in ("mock", "openai", "cloudflare", "compatible"):
            raise ValueError("Nieznany tryb auth/AI")
        if self.storage_mode not in ("s3", "local"):
            raise ValueError("Nieznany tryb storage")
        if self.auth_mode == "local" and (not local or hosted or len(self.local_auth_secret) < 32):
            raise ValueError("Lokalne logowanie wymaga środowiska local/test i sekretu min. 32 znaki; zabronione na hostingu")
        if self.storage_mode == "local" and (not local or hosted):
            raise ValueError("Lokalne pliki są dozwolone wyłącznie lokalnie")
        if self.auth_mode == "neon" and not self.neon_auth_base_url.startswith("https://"):
            raise ValueError("Skonfiguruj HTTPS NEON_AUTH_BASE_URL")
        providers = {task: self.provider(task) for task in ("text", "embedding", "tts", "stt")}
        if any(p not in ("mock", "openai", "cloudflare", "compatible") for p in providers.values()):
            raise ValueError("Nieznany dostawca AI dla zadania")
        if "openai" in providers.values() and not self.openai_api_key:
            raise ValueError("Skonfiguruj OPENAI_API_KEY dla wybranych zadań OpenAI")
        if "cloudflare" in providers.values():
            import re
            if not re.fullmatch(r"[a-fA-F0-9]{32}", self.cloudflare_account_id) or not self.cloudflare_api_token:
                raise ValueError("Skonfiguruj CLOUDFLARE_ACCOUNT_ID i CLOUDFLARE_API_TOKEN")
        if "compatible" in providers.values():
            from urllib.parse import urlsplit
            url = urlsplit(self.compatible_base_url)
            if url.scheme != "https" or not url.netloc or url.username or url.password or url.query or url.fragment:
                raise ValueError("COMPATIBLE_BASE_URL musi być adresem HTTPS bez poświadczeń i query")
            if not self.compatible_api_key:
                raise ValueError("Skonfiguruj COMPATIBLE_API_KEY")
            for task, provider in providers.items():
                # Speech recognition is optional: a missing model only disables voice turns when they are used.
                if task != "stt" and provider == "compatible" and not getattr(self, f"compatible_{task}_model"):
                    raise ValueError(f"Skonfiguruj COMPATIBLE_{task.upper()}_MODEL")
            if providers["tts"] == "compatible" and not (self.compatible_tts_voice_gb and self.compatible_tts_voice_us):
                raise ValueError("Skonfiguruj oba głosy COMPATIBLE_TTS_VOICE_GB/US")
        if self.vector_dimensions <= 0:
            raise ValueError("VECTOR_DIMENSIONS musi być dodatnie")
        if providers["embedding"] == "cloudflare" and self.cloudflare_embedding_model == "@cf/baai/bge-base-en-v1.5" and self.vector_dimensions != 768:
            raise ValueError("Model Cloudflare bge-base-en-v1.5 wymaga VECTOR_DIMENSIONS=768")
        if not self.database_url:
            raise ValueError("Skonfiguruj DATABASE_URL")
        return self


@lru_cache
def settings():
    return Settings()
