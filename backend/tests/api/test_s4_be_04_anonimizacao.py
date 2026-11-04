"""Desativar, desligar (anonimização agendada), reativar e revogar consentimento (S4-BE-04, UC 1.5)."""
from datetime import timedelta

from django.test import override_settings
from django.utils import timezone

from administrativo.models import Escalacao, Membro, Pessoa
from administrativo.services.anonimizacao import anonimizar_vencidos
from tests import fabricas as f
from tests.base import BaseAPITest, issue


@issue("s4-be-04", "uc1.5", "api")
class AnonimizacaoTest(BaseAPITest):
    def setUp(self):
        super().setUp()
        self.m = f.membro("Lucas Lima", self.cor)

    def desativar(self, modo=None, usuario=None):
        corpo = {"modo": modo} if modo else None
        return self.cliente(usuario or self.padre).patch(f"/api/membros/{self.m.pk}/desativar/", corpo, format="json")

    def test_temporario_mantem_dados_e_reativa(self):
        self.assertStatus(self.desativar(), 200)
        self.m.refresh_from_db()
        self.assertFalse(self.m.ativo)
        self.assertIsNone(self.m.anonimizar_em)
        self.assertStatus(self.cliente(self.padre).patch(f"/api/membros/{self.m.pk}/reativar/"), 200)
        self.m.refresh_from_db()
        self.assertTrue(self.m.ativo)

    @override_settings(PRAZO_ANONIMIZACAO_SEGUNDOS=30)
    def test_desligar_agenda_e_anonimiza_no_prazo(self):
        r = self.desativar("DESLIGAR")
        self.assertStatus(r, 200)
        self.assertIsNotNone(r.data["anonimizar_em"])
        self.assertEqual(anonimizar_vencidos(), 0)
        self.assertEqual(anonimizar_vencidos(timezone.now() + timedelta(seconds=31)), 1)
        self.m.refresh_from_db()
        self.assertTrue(self.m.anonimizado)
        self.assertEqual(self.m.nome_completo, f"Membro removido #{self.m.pk}")
        self.assertEqual(self.m.telefone, "")
        self.assertIsNone(self.m.data_consentimento_lgpd)

    def test_reativar_cancela_desligamento(self):
        self.desativar("DESLIGAR")
        self.cliente(self.padre).patch(f"/api/membros/{self.m.pk}/reativar/")
        self.m.refresh_from_db()
        self.assertIsNone(self.m.anonimizar_em)
        self.assertEqual(anonimizar_vencidos(timezone.now() + timedelta(days=365)), 0)

    @override_settings(PRAZO_ANONIMIZACAO_SEGUNDOS=30)
    def test_reativado_depois_da_selecao_nao_e_anonimizado(self):
        """A rotina selecionou o membro como vencido, mas ele foi reativado antes do apagamento."""
        from administrativo.services.anonimizacao import anonimizar
        self.desativar("DESLIGAR")
        agora = timezone.now() + timedelta(seconds=31)
        selecionado = Membro.objects.get(pk=self.m.pk)  # seleção feita pela rotina
        self.assertStatus(self.cliente(self.padre).patch(f"/api/membros/{self.m.pk}/reativar/"), 200)
        anonimizar(selecionado, vencido_em=agora)
        self.m.refresh_from_db()
        self.assertFalse(self.m.anonimizado)
        self.assertEqual(self.m.nome_completo, "Lucas Lima")

    def test_formulario_antigo_nao_restaura_dados_anonimizados(self):
        """Coordenador com o formulário aberto salva depois da revogação do consentimento."""
        url = f"/api/membros/{self.m.pk}/"
        antigo = dict(self.cliente(self.coord).get(url).data)
        self.cliente(self.admin).post(f"/api/membros/{self.m.pk}/revogar-consentimento/",
                                      {"confirmacao": "Lucas Lima"}, format="json")
        dados = {"nome": antigo["nome"], "data_nascimento": antigo["data_nascimento"],
                 "telefone": antigo["telefone"], "pastoral_id": self.cor.pk}
        self.assertStatus(self.cliente(self.coord).put(url, dados, format="json"), 400, 404)
        self.m.refresh_from_db()
        self.assertTrue(self.m.anonimizado)
        self.assertEqual(self.m.nome_completo, f"Membro removido #{self.m.pk}")
        self.assertEqual(self.m.telefone, "")

    def test_revogar_so_admin_e_com_confirmacao(self):
        url = f"/api/membros/{self.m.pk}/revogar-consentimento/"
        self.assertStatus(self.cliente(self.padre).post(url, {"confirmacao": "Lucas Lima"}, format="json"), 403)
        self.assertStatus(self.cliente(self.admin).post(url, {"confirmacao": "Outro"}, format="json"), 400)
        self.assertStatus(self.cliente(self.admin).post(url, {"confirmacao": "lucas lima"}, format="json"), 200)
        self.m.refresh_from_db()
        self.assertTrue(self.m.anonimizado)
        self.assertStatus(self.cliente(self.padre).patch(f"/api/membros/{self.m.pk}/reativar/"), 400)

    def test_escalas_passadas_continuam(self):
        cal = f.calendario()
        missa = f.missa(cal, f.quando(2026, 11, 1))
        f.escalacao(missa, self.m)
        self.cliente(self.admin).post(f"/api/membros/{self.m.pk}/revogar-consentimento/",
                                      {"confirmacao": "Lucas Lima"}, format="json")
        self.assertEqual(Escalacao.objects.filter(membro=self.m).count(), 1)

    def test_responsavel_anonimizado_se_nao_tiver_outro_menor(self):
        menor = f.menor("Pedro", self.cor)
        resp_id = menor.responsavel_id
        self.cliente(self.admin).post(f"/api/membros/{menor.pk}/revogar-consentimento/",
                                      {"confirmacao": "Pedro"}, format="json")
        self.assertTrue(Pessoa.objects.get(pk=resp_id).anonimizado)

    def test_lista_esconde_anonimizados(self):
        self.cliente(self.admin).post(f"/api/membros/{self.m.pk}/revogar-consentimento/",
                                      {"confirmacao": "Lucas Lima"}, format="json")
        ids = [m["id"] for m in self.cliente(self.padre).get("/api/membros/").data["results"]]
        self.assertNotIn(self.m.pk, ids)
        ids = [m["id"] for m in self.cliente(self.admin).get("/api/membros/?anonimizados=true").data["results"]]
        self.assertIn(self.m.pk, ids)
        self.assertTrue(Membro.objects.filter(pk=self.m.pk).exists())
