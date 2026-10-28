"""S4-BE-03: Beat, comandos e transição automática ao fim da coleta."""
from datetime import timedelta

from django.conf import settings
from django.core.management import call_command
from django.utils import timezone
from freezegun import freeze_time

from administrativo.tasks import encerrar_coletas_expiradas, enviar_lembretes_24h
from tests import fabricas as f
from tests.base import BaseAPITest, ComWhatsAppFalso, issue


@issue("s4-be-03")
@freeze_time("2026-10-31 11:00:00")
class RotinasTest(ComWhatsAppFalso, BaseAPITest):
    def setUp(self):
        super().setUp()
        self.cal = f.calendario(status=f.CAL_PUBLICADO)
        self.cal.status_escala = "PUBLICADA"
        self.cal.save()
        self.m = f.membro("Ana", self.cor)

    def test_lembrete_vespera_janela_sem_sobreposicao(self):
        for horas in (23, 24, 25, 26):
            missa = f.missa(self.cal, timezone.now() + timedelta(hours=horas), f"Missa {horas}")
            f.escalacao(missa, self.m)
        enviar_lembretes_24h()
        self.assertEqual(len(self.whats.enviadas), 1)
        self.assertIn("Missa 24", self.whats.enviadas[0]["texto"])
        self.assertNotIn("/ciencia/", self.whats.enviadas[0]["texto"])

    def test_menor_recebe_responsavel(self):
        menor = f.menor("Pedro", self.cor)
        f.escalacao(f.missa(self.cal, timezone.now() + timedelta(hours=24)), menor)
        call_command("enviar_lembretes")
        self.assertEqual(self.whats.telefones(), [menor.responsavel.telefone])

    def test_sem_publicacao_nao_envia(self):
        self.cal.status_escala = "AGUARDANDO_PAROCO"
        self.cal.save()
        f.escalacao(f.missa(self.cal, timezone.now() + timedelta(hours=24)), self.m)
        enviar_lembretes_24h()
        self.assertEqual(self.whats.enviadas, [])

    def test_inativo_nao_recebe(self):
        self.m.ativo = False
        self.m.save()
        f.escalacao(f.missa(self.cal, timezone.now() + timedelta(hours=24)), self.m)
        enviar_lembretes_24h()
        self.assertEqual(self.whats.enviadas, [])

    def test_encerrar_coleta_no_prazo(self):
        self.cal.status_escala = "EM_COLETA"
        self.cal.fim_coleta = timezone.now()
        self.cal.save()
        call_command("encerrar_coletas")
        self.cal.refresh_from_db()
        self.assertEqual(self.cal.status_escala, "EM_MONTAGEM")
        encerrar_coletas_expiradas()

    def test_nao_encerra_antes_prazo(self):
        self.cal.status_escala = "EM_COLETA"
        self.cal.fim_coleta = timezone.now() + timedelta(days=10)
        self.cal.save()
        encerrar_coletas_expiradas()
        self.cal.refresh_from_db()
        self.assertEqual(self.cal.status_escala, "EM_COLETA")

    def test_beat_e_redis(self):
        tarefas = {v["task"] for v in settings.CELERY_BEAT_SCHEDULE.values()}
        self.assertIn("administrativo.tasks.enviar_lembretes_24h", tarefas)
        self.assertIn("administrativo.tasks.encerrar_coletas_expiradas", tarefas)
        self.assertTrue(settings.CELERY_BROKER_URL.startswith("redis://"))
