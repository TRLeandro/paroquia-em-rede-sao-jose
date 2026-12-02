"""Configurações do backend Paróquia em Rede.

Tudo que muda entre ambientes vem de variáveis de ambiente (ver .env.example).
Em desenvolvimento, o arquivo backend/.env é carregado automaticamente.
"""

import os
from datetime import timedelta
from pathlib import Path

from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent

load_dotenv(BASE_DIR / ".env")


def env_bool(nome, padrao=False):
    valor = os.getenv(nome)
    if valor is None:
        return padrao
    return valor.strip().lower() in ("1", "true", "yes", "sim", "on")


def env_lista(nome, padrao=""):
    return [item.strip() for item in os.getenv(nome, padrao).split(",") if item.strip()]


# ------------------------------------------------------------------ segurança
DEBUG = env_bool("DJANGO_DEBUG", False)

SECRET_KEY = os.getenv("DJANGO_SECRET_KEY", "")
if not SECRET_KEY:
    if not DEBUG:
        raise RuntimeError("Defina DJANGO_SECRET_KEY no .env (obrigatória com DJANGO_DEBUG=false).")
    SECRET_KEY = "dev-inseguro-somente-para-desenvolvimento-local"

ALLOWED_HOSTS = env_lista("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1")
# O healthcheck do Docker e do deploy chama http://127.0.0.1:8000/api/health/ de dentro do
# container. A porta 8000 não sai da rede interna e o Caddy só repassa o domínio da API.
for _interno in ("127.0.0.1", "localhost"):
    if _interno not in ALLOWED_HOSTS:
        ALLOWED_HOSTS.append(_interno)
CSRF_TRUSTED_ORIGINS = env_lista("CSRF_TRUSTED_ORIGINS", "")

# Produção atrás do Caddy (HTTPS termina no proxy, que repassa X-Forwarded-Proto).
if not DEBUG:
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    SECURE_SSL_REDIRECT = env_bool("SECURE_SSL_REDIRECT", True)
    SECURE_REDIRECT_EXEMPT = [r"^api/health/$"]
    SECURE_HSTS_SECONDS = int(os.getenv("SECURE_HSTS_SECONDS", "31536000"))
    SECURE_HSTS_INCLUDE_SUBDOMAINS = False
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_REFERRER_POLICY = "same-origin"
X_FRAME_OPTIONS = "DENY"

# Caminho do Django Admin (troque em produção para não ficar no óbvio /admin/).
ADMIN_URL = os.getenv("DJANGO_ADMIN_URL", "admin/")
if not DEBUG and (ADMIN_URL in ("admin/", "") or not ADMIN_URL.endswith("/")):
    raise RuntimeError("Em produção, defina DJANGO_ADMIN_URL com um caminho secreto terminado em / (ex.: painel-7f3k9q/).")
# Swagger/OpenAPI: ligado em desenvolvimento, desligado em produção salvo API_DOCS=true.
API_DOCS = env_bool("API_DOCS", DEBUG)

# ------------------------------------------------------------------ aplicações
INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "django.contrib.postgres",
    # terceiros
    "rest_framework",
    "rest_framework_simplejwt",
    "rest_framework_simplejwt.token_blacklist",  # "Sair" e refresh rotativo cancelam tokens no servidor
    "corsheaders",
    "drf_spectacular",
    # projeto
    "administrativo",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "corsheaders.middleware.CorsMiddleware",  # antes do CommonMiddleware
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "administrativo.autenticacao.CsrfAPI",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

# Estáticos do admin servidos pelo próprio gunicorn em produção (no dev, o runserver serve).
if not DEBUG:
    MIDDLEWARE.insert(1, "whitenoise.middleware.WhiteNoiseMiddleware")

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

# ------------------------------------------------------------------ banco (PostgreSQL 16)
DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": os.getenv("DB_NAME", "paroquia"),
        "USER": os.getenv("DB_USER", "paroquia"),
        "PASSWORD": os.getenv("DB_PASSWORD", ""),
        # 127.0.0.1 e não "localhost": no Windows o "localhost" tenta IPv6 (::1) primeiro e
        # cada conexão espera esse IPv6 falhar antes de cair no IPv4 do container.
        "HOST": os.getenv("DB_HOST", "127.0.0.1"),
        "PORT": os.getenv("DB_PORT", "5432"),
        # Reaproveita a conexão entre requisições em vez de abrir uma nova a cada uma.
        "CONN_MAX_AGE": int(os.getenv("DB_CONN_MAX_AGE", "60")),
        "CONN_HEALTH_CHECKS": True,
        # Azure Database for PostgreSQL exige SSL: DB_SSLMODE=require em produção.
        "OPTIONS": {"connect_timeout": 5, "sslmode": os.getenv("DB_SSLMODE", "prefer")},
    }
}

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# ------------------------------------------------------------------ usuário (login por e-mail)
AUTH_USER_MODEL = "administrativo.Usuario"

# ------------------------------------------------------------------ senhas
AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

# ------------------------------------------------------------------ idioma e fuso
LANGUAGE_CODE = "pt-br"
TIME_ZONE = "America/Sao_Paulo"
USE_I18N = True
USE_TZ = True

# ------------------------------------------------------------------ arquivos estáticos
STATIC_URL = "static/"
STATIC_ROOT = Path(os.getenv("STATIC_ROOT", BASE_DIR / "staticfiles"))
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage"},
}
if DEBUG:
    STORAGES["staticfiles"] = {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"}

# ------------------------------------------------------------------ CORS (frontend Angular)
CORS_ALLOWED_ORIGINS = env_lista("CORS_ALLOWED_ORIGINS", "http://localhost:4200")

# ------------------------------------------------------------------ Django REST Framework
REST_FRAMEWORK = {
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "administrativo.autenticacao.AutenticacaoCookie",
    ],
    "DEFAULT_PERMISSION_CLASSES": [
        "rest_framework.permissions.IsAuthenticated",
    ],
    # Conflito de versão (edição simultânea) vira 409.
    "EXCEPTION_HANDLER": "administrativo.excecoes.tratar_excecao",
    # Limite de tentativas nas rotas sensíveis (login, senha, links públicos).
    "DEFAULT_THROTTLE_CLASSES": ["rest_framework.throttling.ScopedRateThrottle"],
    # Atrás do Caddy, o IP real do visitante chega em X-Forwarded-For (1 proxy).
    "NUM_PROXIES": int(os.getenv("NUM_PROXIES", "0" if DEBUG else "1")),
    "DEFAULT_THROTTLE_RATES": {
        "login": os.getenv("THROTTLE_LOGIN", "10/min"),
        "senha": os.getenv("THROTTLE_SENHA", "5/min"),
        "publico": os.getenv("THROTTLE_PUBLICO", "60/min"),
        "health": "60/min",
    },
}
# Cache do throttle: Redis em produção (vale entre os processos do gunicorn).
_REDIS_CACHE = os.getenv("CACHE_REDIS_URL", "")
if not DEBUG and not _REDIS_CACHE.startswith(("redis://", "rediss://")):
    raise RuntimeError("Configure CACHE_REDIS_URL compartilhado em produção.")
CACHES = {
    "health": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache", "LOCATION": "health"},
    "default": (
        {"BACKEND": "django.core.cache.backends.redis.RedisCache", "LOCATION": _REDIS_CACHE}
        if _REDIS_CACHE
        else {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}
    )
}

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {"simples": {"format": "{asctime} {levelname} {name}: {message}", "style": "{"}},
    "handlers": {"console": {"class": "logging.StreamHandler", "formatter": "simples"}},
    "root": {"handlers": ["console"], "level": os.getenv("LOG_LEVEL", "INFO")},
}

# ------------------------------------------------------------------ JWT (djangorestframework-simplejwt)
SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=int(os.getenv("JWT_ACCESS_MINUTOS", "30"))),
    "REFRESH_TOKEN_LIFETIME": timedelta(hours=int(os.getenv("JWT_REFRESH_HORAS", "12"))),
    # Cada renovação gera um refresh novo e cancela o anterior: token copiado vira inútil no próximo uso legítimo.
    "ROTATE_REFRESH_TOKENS": True,
    "BLACKLIST_AFTER_ROTATION": True,
    "AUTH_HEADER_TYPES": ("Bearer",),
    "UPDATE_LAST_LOGIN": True,
}

# ------------------------------------------------------------------ e-mail (recuperação de senha)
# Em DEBUG todo e-mail vai para o terminal (salvo EMAIL_REAL_EM_DEV=true); fora do DEBUG o console é proibido.
# Espelho no terminal (só com DJANGO_DEBUG=true): mostra no terminal o que sai de verdade.
# Em produção fica sempre desligado, independente do .env.
EMAIL_NO_TERMINAL = DEBUG and env_bool("EMAIL_NO_TERMINAL", True)
WHATSAPP_NO_TERMINAL = DEBUG and env_bool("WHATSAPP_NO_TERMINAL", True)

_EMAIL_CONSOLE = "django.core.mail.backends.console.EmailBackend"
if DEBUG and not env_bool("EMAIL_REAL_EM_DEV", False):
    EMAIL_BACKEND = _EMAIL_CONSOLE if EMAIL_NO_TERMINAL else "django.core.mail.backends.dummy.EmailBackend"
else:
    EMAIL_BACKEND = os.getenv("EMAIL_BACKEND", "django.core.mail.backends.smtp.EmailBackend")
    if EMAIL_NO_TERMINAL and EMAIL_BACKEND != _EMAIL_CONSOLE:
        # Envia de verdade pelo backend real e também imprime no terminal.
        EMAIL_BACKEND_REAL = EMAIL_BACKEND
        EMAIL_BACKEND = "administrativo.email_backends.EspelhoTerminalEmailBackend"
if not DEBUG and EMAIL_BACKEND == _EMAIL_CONSOLE:
    raise ImproperlyConfigured("EMAIL_BACKEND de console só é permitido com DJANGO_DEBUG=true.")
EMAIL_HOST = os.getenv("EMAIL_HOST", "localhost")
EMAIL_PORT = int(os.getenv("EMAIL_PORT", "587"))
EMAIL_TIMEOUT = int(os.getenv("EMAIL_TIMEOUT", "10"))
EMAIL_HOST_USER = os.getenv("EMAIL_HOST_USER", "")
EMAIL_HOST_PASSWORD = os.getenv("EMAIL_HOST_PASSWORD", "")
EMAIL_USE_TLS = env_bool("EMAIL_USE_TLS", True)
# ------------------------------------------------------------------ identidade institucional (White-Label)
# Fallbacks do ambiente; quando houver registro no banco (ConfiguracaoInstituicao), o banco prevalece.
PAROQUIA_SISTEMA_NOME = os.getenv("PAROQUIA_SISTEMA_NOME", "Paróquia em Rede")
PAROQUIA_NOME_CURTO = os.getenv("PAROQUIA_NOME_CURTO", "Santuário N. Sra. de Fátima")
PAROQUIA_NOME_COMPLETO = os.getenv("PAROQUIA_NOME_COMPLETO", "Santuário Nossa Senhora de Fátima")
PAROQUIA_SECRETARIA_LABEL = os.getenv("PAROQUIA_SECRETARIA_LABEL", "secretaria do Santuário")
PAROQUIA_SECRETARIA_CONTATO = os.getenv("PAROQUIA_SECRETARIA_CONTATO", "(63) 3218-8500")
PAROQUIA_LGPD_ARMAZENAMENTO = os.getenv(
    "PAROQUIA_LGPD_ARMAZENAMENTO",
    "Em servidores da Microsoft nos Estados Unidos. São apagados em até 90 dias depois que você sai da pastoral ou revoga o aceite.",
)
PAROQUIA_COR_PRIMARIA = os.getenv("PAROQUIA_COR_PRIMARIA", "#16305A")
PAROQUIA_PDF_MODELO = os.getenv("PAROQUIA_PDF_MODELO", "padrao")

DEFAULT_FROM_EMAIL = os.getenv("DEFAULT_FROM_EMAIL", f"{PAROQUIA_SISTEMA_NOME} <nao-responda@paroquiaemrede.local>")

# Segundo fator por e-mail no login: ligado em produção (desligue só em teste/CI).
MFA_EMAIL = env_bool("MFA_EMAIL", not DEBUG)
# Horas em que um navegador confirmado com "lembrar" dispensa o código. 0 desativa.
MFA_DISPOSITIVO_HORAS = int(os.getenv("MFA_DISPOSITIVO_HORAS", "720"))

# Endereço do frontend, usado no link de redefinição de senha enviado por e-mail.
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:4200")

# ------------------------------------------------------------------ OpenAPI (drf-spectacular)
SPECTACULAR_SETTINGS = {
    "TITLE": f"{PAROQUIA_SISTEMA_NOME} API",
    "DESCRIPTION": f"API do sistema de escalas litúrgicas — {PAROQUIA_NOME_COMPLETO}.",
    "VERSION": "0.1.0",
    "SERVE_INCLUDE_SCHEMA": False,
}

# Filas e agendamento: worker e beat são processos separados.
CELERY_BROKER_URL = os.getenv("CELERY_BROKER_URL", "redis://127.0.0.1:6379/0")
CELERY_TASK_ALWAYS_EAGER = env_bool("CELERY_TASK_ALWAYS_EAGER", DEBUG)
CELERY_TASK_EAGER_PROPAGATES = True
CELERY_TIMEZONE = TIME_ZONE
CELERY_BEAT_SCHEDULE = {
    "expirar-contadores-login": {"task": "administrativo.tasks.expirar_contadores_login", "schedule": 3600.0},
    "lembretes-vespera": {"task": "administrativo.tasks.enviar_lembretes_24h", "schedule": 600.0},
    "encerrar-coletas": {"task": "administrativo.tasks.encerrar_coletas_expiradas", "schedule": 60.0},
    "anonimizar-desligados": {"task": "administrativo.tasks.anonimizar_vencidos", "schedule": 60.0},
    "vigiar-whatsapp": {"task": "administrativo.tasks.vigiar_whatsapp", "schedule": 300.0},
}
# Prazo entre o desligamento do membro e a anonimização dos dados (termo LGPD: até 90 dias).
# 90 dias = 7776000 segundos. Para testar, defina um valor menor no .env.
PRAZO_ANONIMIZACAO_SEGUNDOS = int(os.getenv("PRAZO_ANONIMIZACAO_SEGUNDOS", "7776000"))
WHATSAPP_BACKEND = os.getenv("WHATSAPP_BACKEND", "console")
EVOLUTION_API_URL = os.getenv("EVOLUTION_API_URL", "")
EVOLUTION_API_INSTANCE = os.getenv("EVOLUTION_API_INSTANCE", "")
EVOLUTION_API_KEY = os.getenv("EVOLUTION_API_KEY", "")

AUTH_COOKIE_SECURE = env_bool("AUTH_COOKIE_SECURE", not DEBUG)
AUTH_INATIVIDADE_SEGUNDOS = 1800
AUTH_CONFIRMACAO_SEGUNDOS = 300
REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"].update({"sessao": "120/min", "saida": "60/min"})
if not DEBUG and not AUTH_COOKIE_SECURE:
    raise RuntimeError("Cookies de autenticação exigem Secure em produção.")
CSRF_COOKIE_HTTPONLY = True
CORS_ALLOW_CREDENTIALS = True
