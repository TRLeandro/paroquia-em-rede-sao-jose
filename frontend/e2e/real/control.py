"""Ajuste de relógio/fixtures só no banco descartável, sem endpoint na aplicação."""
import os
import sys
from datetime import timedelta
from pathlib import Path

os.environ.update(DB_NAME='paroquia_e2e', DJANGO_SETTINGS_MODULE='config.settings', DJANGO_DEBUG='true')
sys.path.insert(0, str(Path(__file__).resolve().parents[3] / 'backend'))
from freezegun import freeze_time  # noqa: E402
# Relógio determinístico somente neste processo de teste, sem mock de HTTP/ORM.
_clock = freeze_time(os.getenv('E2E_NOW', '2026-10-28T12:00:00-03:00'), tick=True)
_clock.start()
import django  # noqa: E402

django.setup()
from django.conf import settings  # noqa: E402
from django.utils import timezone  # noqa: E402
from administrativo.models import Disponibilidade, EscalaMes  # noqa: E402

assert settings.DATABASES['default']['NAME'] == 'paroquia_e2e'
if sys.argv[1] == 'encerrar':
    mes = EscalaMes.objects.get(pk=int(sys.argv[2]))
    # O navegador fica no instante-base, enquanto o processo Python usa tick=True.
    mes.fim_coleta = timezone.now() - timedelta(minutes=5)
    mes.save()
elif sys.argv[1] == 'fifo':
    # Os IDs são passados pelo teste depois de respostas reais por HTTP.
    for i, pk in enumerate(map(int, sys.argv[2:])):
        Disponibilidade.objects.filter(membro_id=pk).update(data_resposta=timezone.now() - timedelta(minutes=10 - i))
else:
    raise ValueError('Operação desconhecida')
