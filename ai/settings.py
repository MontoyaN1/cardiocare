from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Configuración por entorno (.env del proyecto o variables del proceso).
    generator_backend: templates (IA-1 determinista) | llm (IA-2).
    El cliente LLM es OpenAI-compatible: mismo código para Ollama local,
    DeepSeek u OpenAI — solo cambia base_url/model/api_key."""

    generator_backend: str = "templates"
    llm_base_url: str = "http://localhost:11434/v1"
    llm_api_key: str = "ollama"  # Ollama ignora la llave; los proveedores remotos exigen la suya
    llm_model: str = "qwen2.5:3b"
    llm_timeout_seconds: float = 60.0


settings = Settings()
