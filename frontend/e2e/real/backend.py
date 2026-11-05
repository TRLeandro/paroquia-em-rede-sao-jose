"""Servidor isolado do E2E: nunca conecta ao banco de desenvolvimento."""
import os
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
os.environ.update({
    'DB_NAME': 'paroquia_e2e', 'DJANGO_DEBUG': 'true',
    'CELERY_TASK_ALWAYS_EAGER': 'true', 'WHATSAPP_BACKEND': 'console',
    'EMAIL_BACKEND': 'django.core.mail.backends.console.EmailBackend',
    'FRONTEND_URL': f"http://127.0.0.1:{os.getenv('E2E_FRONT_PORT', '4202')}",
    'DJANGO_SETTINGS_MODULE': 'config.settings',
    # A suíte exercita muitos logins na mesma origem; limites de abuso são cobertos no backend.
    'THROTTLE_LOGIN': '1000/min', 'THROTTLE_SENHA': '1000/min', 'THROTTLE_PUBLICO': '1000/min',
    'DB_CONN_MAX_AGE': '0',
})
sys.path.insert(0, str(ROOT / 'backend'))
from freezegun import freeze_time  # noqa: E402
# Relógio determinístico somente neste processo de teste, sem mock de HTTP/ORM.
_clock = freeze_time(os.getenv('E2E_NOW', '2026-10-28T12:00:00-03:00'), tick=True)
_clock.start()
import django  # noqa: E402

django.setup()
from rest_framework.throttling import SimpleRateThrottle  # noqa: E402
# freezegun substitui time.time por uma função Python; mantenha o timer sem binding de instância.
SimpleRateThrottle.timer = staticmethod(time.time)
from django.conf import settings  # noqa: E402
from django.core.management import call_command  # noqa: E402
from django.db import OperationalError, connections  # noqa: E402

if settings.DATABASES['default']['NAME'] != 'paroquia_e2e':
    raise RuntimeError('O E2E só pode recriar paroquia_e2e.')
# O Compose retorna antes de PostgreSQL aceitar conexões na primeira inicialização.
for tentativa in range(60):
    try:
        with connections['default']._nodb_cursor() as cursor:
            cursor.execute('SELECT 1')
        break
    except OperationalError:
        if tentativa == 59:
            raise
        time.sleep(0.5)
# Só este nome fixo é descartável; não usa flush nem toca no banco principal.
with connections['default']._nodb_cursor() as cursor:
    cursor.execute('DROP DATABASE IF EXISTS paroquia_e2e')
    cursor.execute('CREATE DATABASE paroquia_e2e')
call_command('migrate', interactive=False, verbosity=0)
call_command('seed_dev')
# Réplica fictícia da conta manual só no banco descartável; a conta local não é lida nem alterada.
from administrativo.models import Pessoa, Usuario  # noqa: E402
pessoa = Pessoa.objects.create(nome_completo='Admin manual fictício E2E', data_nascimento='1980-01-01')
Usuario.objects.create_user('admin@admin', pessoa, ['ADMINISTRADOR'], 'Teste1234')
pessoa_recuperacao = Pessoa.objects.create(nome_completo='Recuperação fictícia E2E', data_nascimento='1980-01-01')
Usuario.objects.create_user('cerimoniarios@paroquia.local', pessoa_recuperacao, ['ADMINISTRADOR'], 'DevParoquia123!')
call_command('runserver', f"127.0.0.1:{os.getenv('E2E_API_PORT', '8000')}", use_reloader=False)
