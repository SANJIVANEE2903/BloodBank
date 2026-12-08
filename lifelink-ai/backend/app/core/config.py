from functools import lru_cache
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file='.env', env_file_encoding='utf-8', extra='ignore')

    app_name: str = 'LifeLink AI API'
    app_env: str = 'development'
    database_url: str = 'sqlite:///./lifelink_dev.db'
    supabase_url: str = ''
    supabase_anon_key: str = ''
    supabase_jwt_secret: str = 'dev-local-jwt-secret-change-in-production'
    allow_dev_auth_header: bool = True
    cors_origins: str = 'http://localhost:3000,http://127.0.0.1:3000'
    fcm_server_key: str = ''
    smtp_host: str = ''
    smtp_port: int = 587
    smtp_user: str = ''
    smtp_pass: str = ''
    smtp_from: str = 'alerts@lifelink.ai'

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(',') if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
