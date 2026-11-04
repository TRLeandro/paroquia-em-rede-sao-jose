"""Excluir só a escala do mês ou excluir as missas do mês (com as escalas)."""
from administrativo.models import Disponibilidade, Escalacao, EscalaMes, Missa
from tests import fabricas as f
from tests.base import BaseAPITest, issue


@issue("api")
class ExclusaoMesTest(BaseAPITest):
    def setUp(self):
        super().setUp()
        self.cal = f.calendario(status="HOMOLOGADO")
        self.cal.status_escala = "PUBLICADA"
        self.cal.save()
        self.missa = f.missa(self.cal, f.quando(2026, 11, 5))
        self.m = f.membro("Ana", self.cor)
        f.escalacao(self.missa, self.m)
        f.disponibilidade(self.m, self.missa)
        outro = f.membro("Bia", self.cor)
        Escalacao.objects.create(missa=self.missa, membro=outro, convocacao_direta=True)
        self.base = f"/api/escalas-mes/{self.cal.pk}/"

    def test_excluir_escala_mantem_missas_e_ultima_hora(self):
        r = self.cliente(self.padre).post(self.base + "excluir-escala/")
        self.assertStatus(r, 200)
        self.assertEqual(r.data["status_escala"], "EM_MONTAGEM")
        self.assertTrue(Missa.objects.filter(pk=self.missa.pk).exists())
        self.assertFalse(Escalacao.objects.filter(convocacao_direta=False).exists())
        self.assertTrue(Escalacao.objects.filter(convocacao_direta=True).exists())
        self.assertTrue(Disponibilidade.objects.exists())

    def test_excluir_missas_apaga_tudo_e_reinicia_o_mes(self):
        r = self.cliente(self.padre).post(self.base + "excluir-missas/")
        self.assertStatus(r, 200)
        self.assertFalse(Missa.objects.filter(escala_mes=self.cal).exists())
        self.assertFalse(Escalacao.objects.exists())
        self.assertFalse(Disponibilidade.objects.exists())
        cal = EscalaMes.objects.get(pk=self.cal.pk)
        self.assertEqual((cal.status_calendario, cal.status_escala), ("EM_ELABORACAO", "RASCUNHO"))

    def test_coordenador_nao_exclui(self):
        for acao in ("excluir-escala/", "excluir-missas/"):
            self.assertStatus(self.cliente(self.coord).post(self.base + acao), 403)
        self.assertTrue(Escalacao.objects.filter(convocacao_direta=False).exists())


@issue("api")
class AplicarAlgoritmoTest(BaseAPITest):
    def setUp(self):
        super().setUp()
        from datetime import timedelta

        from django.utils import timezone
        self.cal = f.calendario(status="HOMOLOGADO")
        self.cal.status_escala = "EM_MONTAGEM"
        self.cal.save()
        self.missa = f.missa(self.cal, f.quando(2026, 11, 5), vagas_coroinhas=1, vagas_acolitos=0)
        agora = timezone.now()
        self.primeiro = f.membro("Primeiro", self.cor)
        self.segundo = f.membro("Segundo", self.cor)
        f.disponibilidade(self.segundo, self.missa, agora)
        f.disponibilidade(self.primeiro, self.missa, agora - timedelta(hours=1))
        # Segundo já estava escalado (montagem anterior); o FIFO refaz a escala.
        f.escalacao(self.missa, self.segundo)
        self.url = f"/api/escalas-mes/{self.cal.pk}/aplicar-algoritmo/"

    def test_fifo_escala_quem_respondeu_primeiro(self):
        self.assertStatus(self.cliente(self.padre).post(self.url, {"algoritmo": "FIFO"}, format="json"), 200)
        escalados = list(Escalacao.objects.filter(missa=self.missa).values_list("membro_id", flat=True))
        self.assertEqual(escalados, [self.primeiro.pk])

    def test_algoritmo_desconhecido(self):
        self.assertStatus(self.cliente(self.padre).post(self.url, {"algoritmo": "XYZ"}, format="json"), 400)

    def test_publicada_nao_aceita(self):
        self.cal.status_escala = "PUBLICADA"
        self.cal.save()
        self.assertStatus(self.cliente(self.padre).post(self.url, {"algoritmo": "FIFO"}, format="json"), 400)
