from functools import lru_cache
from typing import Literal

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=(".env", "../.env"), extra="ignore")

    database_url: str = "postgresql+asyncpg://cortex@localhost:5432/cortex"
    redis_url: str = "redis://localhost:6379/0"
    bootstrap_key: SecretStr = SecretStr("")
    owner_name: str = "Cortex owner"
    allowed_origins: str = "http://localhost:3000"
    max_upload_bytes: int = Field(20 * 1024 * 1024, ge=1024, le=50 * 1024 * 1024)
    max_document_chars: int = Field(700_000, ge=1000, le=2_000_000)
    embedding_provider: Literal["local", "openai"] = "local"
    embedding_model: str = "nomic-embed-text"
    embedding_dimensions: Literal[768] = 768
    chat_provider: Literal["local", "openai", "anthropic"] = "local"
    chat_model: str = "qwen2.5:3b"
    local_base_url: str = "http://localhost:11434"
    openai_base_url: str = "https://api.openai.com/v1"
    openai_api_key: SecretStr = SecretStr("")
    anthropic_api_key: SecretStr = SecretStr("")


@lru_cache
def settings() -> Settings:
    return Settings()
