"""S4-BE-01: ciência de última hora, isolamento e PDF individual."""
from datetime import timedelta
from io import BytesIO
from unittest.mock import patch

from django.utils import timezone
from pypdf import PdfReader

from administrativo.models import Disponibilidade
from administrativo.services.magic_link import gerar_token_ciencia
from administrativo.tasks import enviar_ciencia, enviar_coleta, enviar_pdfs
from tests import fabricas as f
from tests.base import BaseAPITest, ComWhatsAppFalso, issue


@issue("s4-be-01")
class ConsultasNotificacoesTest(ComWhatsAppFalso, BaseAPITest):
    def setUp(self):
        super().setUp()
        self.cal = f.calendario(status=f.CAL_PUBLICADO)
        self.cal.status_escala = "EM_COLETA"
        self.cal.fim_coleta = timezone.now() + timedelta(days=1)
        self.cal.save()
        self.missa = f.missa(self.cal, timezone.now() + timedelta(days=2))
        self.menores = [
            f.menor(f"Menor fictício {i}", self.cor, resp=f.responsavel(telefone=f"+55639999900{i:02d}"))
            for i in range(4)
        ]

    def test_coleta_carrega_responsaveis_sem_consultas_por_menor(self):
        # Isola a busca de destinatários das consultas dos modelos de mensagem.
        with patch("administrativo.tasks.renderizar", return_value="Coleta fictícia"):
            with self.assertNumQueries(2):
                enviar_coleta(self.cal.pk)
        self.assertCountEqual(self.whats.telefones(), [m.responsavel.telefone for m in self.menores])

    def test_ciencia_carrega_responsavel_na_mesma_consulta(self):
        escalacao = f.escalacao(self.missa, self.menores[0])
        with patch("administrativo.tasks.renderizar", return_value="Convocação fictícia"):
            with self.assertNumQueries(1):
                enviar_ciencia(escalacao.pk)
        self.assertEqual(self.whats.telefones(), [self.menores[0].responsavel.telefone])

    def test_pdf_carrega_responsaveis_sem_consultas_por_menor(self):
        self.cal.status_escala = "PUBLICADA"
        self.cal.save()
        for membro in self.menores:
            f.escalacao(self.missa, membro)
        with patch("administrativo.tasks.renderizar", return_value="Escala fictícia"):
            with patch("administrativo.tasks.gerar_pdf", return_value=b"PDF ficticio"):
                with self.assertNumQueries(2):
                    enviar_pdfs(self.cal.pk)
        self.assertCountEqual(self.whats.telefones(), [m.responsavel.telefone for m in self.menores])


@issue("s4-be-01")
class NotificacoesTest(ComWhatsAppFalso, BaseAPITest):
    def setUp(self):
        super().setUp()
        self.cal = f.calendario(status=f.CAL_PUBLICADO)
        self.missa = f.missa(self.cal, timezone.now() + timedelta(days=2))
        self.m = f.membro("Ana", self.cor)
        self.e = f.escalacao(self.missa, self.m)
        self.token = gerar_token_ciencia(self.e)
        self.url = f"/api/publico/ciencia/{self.token}/"
        self.pub = self.cliente()

    def test_get_nao_confirma(self):
        r = self.pub.get(self.url)
        self.assertStatus(r, 200)
        self.assertEqual(set(r.data), {"membro_nome", "missa", "confirmado_em"})
        self.assertIsNone(r.data["confirmado_em"])
        self.assertFalse(Disponibilidade.objects.exists())

    def test_confirmacao_idempotente(self):
        primeira = self.pub.post(self.url)
        self.assertStatus(primeira, 200)
        self.assertEqual(self.pub.post(self.url).data, primeira.data)
        self.assertEqual(Disponibilidade.objects.count(), 1)
        self.assertFalse(hasattr(self.e, "data_ciencia"))

    def test_invalido(self):
        r = self.pub.post(self.url.replace(self.token, "falso"))
        self.assertStatus(r, 404)
        self.assertEqual(r.data["code"], "link_invalido")

    def test_expirado_no_inicio_missa(self):
        self.missa.data = timezone.now() - timedelta(seconds=1)
        self.missa.save()
        r = self.pub.post(self.url)
        self.assertStatus(r, 410)
        self.assertEqual(r.data["code"], "prazo_encerrado")

    def test_remocao_revoga_link(self):
        self.e.delete()
        self.assertStatus(self.pub.get(self.url), 404)

    def test_inativo_revoga_link(self):
        self.m.ativo = False
        self.m.save()
        self.assertStatus(self.pub.post(self.url), 404)

    def test_finalidade(self):
        self.assertStatus(self.pub.get(f"/api/publico/disponibilidade/{self.token}/"), 404)

    def test_coordenador_nao_ve_ciencias(self):
        self.assertStatus(self.cliente(self.coord).get(f"/api/missas/{self.missa.pk}/ciencias/"), 403)

    def test_pdf_individual_nao_vaza_outros_membros(self):
        outra = f.membro("Nome Exclusivo Outra Pessoa", self.cor)
        f.escalacao(self.missa, outra)
        self.cal.status_escala = "PUBLICADA"
        self.cal.save()
        enviar_pdfs(self.cal.pk)
        self.assertEqual(len(self.whats.enviadas), 2)
        pdf = self.whats.enviadas[0]["arquivo"]
        texto = " ".join(p.extract_text() for p in PdfReader(BytesIO(pdf)).pages)
        self.assertIn("ANA", texto)  # PDF no formato da escala impressa: nomes em maiúsculas
        self.assertNotIn("NOME EXCLUSIVO OUTRA PESSOA", texto.upper())
