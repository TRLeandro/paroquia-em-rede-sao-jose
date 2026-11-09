# Imagem de produção do backend (API Django + Celery). Construída na própria VM.
FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app

COPY requirements.txt .
RUN pip install -r requirements.txt

COPY . .

# Usuário sem privilégios: a aplicação nunca roda como root.
RUN useradd --create-home --uid 1000 app \
    && DJANGO_DEBUG=false DJANGO_SECRET_KEY=build-only DJANGO_ADMIN_URL=build-only/ CACHE_REDIS_URL=redis://build-only:6379/0 python manage.py collectstatic --noinput \
    && chown -R app:app /app
USER app

EXPOSE 8000
CMD ["gunicorn", "config.wsgi:application", "--bind", "0.0.0.0:8000", "--workers", "2", "--timeout", "60", "--access-logfile", "-"]
