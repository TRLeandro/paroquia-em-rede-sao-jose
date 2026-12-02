"""S2-BE-03: missas e convocação direta do contrato MVP."""
from freezegun import freeze_time

from administrativo.models import Disponibilidade, Escalacao, Missa
from administrativo.services.magic_link import gerar_token_ciencia
from tests import fabricas as f
from tests.base import BaseAPITest, ComWhatsAppFalso, issue


@issue("s2-be-03")
@freeze_time("2026-10-20 12:00:00")
class MissaTest(ComWhatsAppFalso, BaseAPITest):
    def setUp(self):
        super().setUp()
        self.cal = f.calendario()
        self.c = self.cliente(self.padre)
        self.dados = {"escala_mes": self.cal.pk, "nome": "Missa avulsa", "data": "2026-11-15T20:00:00-03:00",
                      "cor_liturgica": "BRANCO", "tipo_missa": "SOLENE",
                      "vagas": [{"pastoral_id": self.cor.pk, "vagas": 2}]}

    def homologar(self):
        self.cal.status_calendario = "HOMOLOGADO"
        self.cal.save()

    def test_crud(self):
        r = self.c.post("/api/missas/", self.dados, format="json")
        self.assertStatus(r, 201)
        self.assertEqual(
            set(r.data),
            {
                "id",
                "escala_mes",
                "nome",
                "data",
                "cor_liturgica",
                "tipo_missa",
                "comunidade_id",
                "comunidade_nome",
                "comunidade_sigla",
                "vagas",
                "ultima_hora",
                "celebracao_id",
            },
        )
        self.assertEqual(r.data["vagas"], [{"pastoral_id": self.cor.pk, "pastoral_nome": "Coroinhas", "vagas": 2}])
        url = f"/api/missas/{r.data['id']}/"
        self.assertStatus(self.c.patch(url, {"nome": "Alterada", "vagas": [{"pastoral_id": self.aco.pk, "vagas": 3}]},
                                       format="json"), 200)
        self.assertEqual(Missa.objects.get().vagas.get().pastoral_id, self.aco.pk)
        self.assertStatus(self.c.delete(url), 204)

    def test_filtros(self):
        self.c.post("/api/missas/", self.dados, format="json")
        self.assertEqual(len(self.c.get("/api/missas/", {"escala_mes": self.cal.pk, "pastoral": self.cor.pk}).data), 1)
        self.assertEqual(self.c.get("/api/missas/", {"pastoral": self.aco.pk}).data, [])

    def test_validacoes(self):
        for alteracao in ({"data": "2026-12-01T08:00:00-03:00"}, {"tipo_missa": "INVALIDO"},
                          {"cor_liturgica": "AZUL"}, {"vagas": [{"pastoral_id": self.cor.pk, "vagas": -1}]},
                          {"vagas": [{"pastoral_id": self.cor.pk, "vagas": 1}] * 2}):
            self.assertStatus(self.c.post("/api/missas/", {**self.dados, **alteracao}, format="json"), 400)
        self.assertFalse(Missa.objects.exists())

    def test_campos_obrigatorios(self):
        self.assertStatus(self.c.post("/api/missas/", {"escala_mes": self.cal.pk}), 400)

    def test_admin_cria(self):
        self.assertStatus(self.cliente(self.admin).post("/api/missas/", self.dados, format="json"), 201)

    def test_coordenador_proibido(self):
        m = f.missa(self.cal, f.quando(2026, 11, 1))
        c = self.cliente(self.coord)
        self.assertStatus(c.get("/api/missas/"), 403)
        self.assertStatus(c.post("/api/missas/", self.dados, format="json"), 403)
        self.assertStatus(c.patch(f"/api/missas/{m.pk}/", {"nome": "X"}), 403)
        self.assertStatus(c.delete(f"/api/missas/{m.pk}/"), 403)

    def test_homologado_trava_crud(self):
        m = f.missa(self.cal, f.quando(2026, 11, 1))
        self.homologar()
        for r in (self.c.post("/api/missas/", self.dados, format="json"),
                  self.c.patch(f"/api/missas/{m.pk}/", {"nome": "X"})):
            self.assertStatus(r, 409)
            self.assertEqual(r.data["code"], "calendario_homologado")

    def test_homologado_permite_excluir_missa_e_leva_a_escala(self):
        m = f.missa(self.cal, f.quando(2026, 11, 1))
        f.escalacao(m, f.membro("Ana", self.cor))
        self.homologar()
        self.assertStatus(self.c.delete(f"/api/missas/{m.pk}/"), 204)
        self.assertFalse(Missa.objects.filter(pk=m.pk).exists())
        self.assertFalse(Escalacao.objects.filter(missa_id=m.pk).exists())

    def test_nao_transfere_mes(self):
        m = f.missa(self.cal, f.quando(2026, 11, 1))
        outro = f.calendario(2026, 12)
        self.assertStatus(self.c.patch(f"/api/missas/{m.pk}/", {"escala_mes": outro.pk}), 400)

    def test_ultima_hora_convoca_e_confirma_disponibilidade(self):
        self.homologar()
        membro = f.membro("Ana", self.cor)
        r = self.c.post("/api/missas/ultima-hora/", {**self.dados, "membros": [membro.pk]}, format="json")
        self.assertStatus(r, 201)
        e = Escalacao.objects.get(membro=membro)
        self.assertFalse(Disponibilidade.objects.exists())
        self.assertEqual(len(self.whats.enviadas), 1)
        token = gerar_token_ciencia(e)
        url = f"/api/publico/ciencia/{token}/"
        pub = self.cliente()
        self.assertIsNone(pub.get(url).data["confirmado_em"])
        primeira = pub.post(url)
        self.assertIsNotNone(primeira.data["confirmado_em"])
        self.assertEqual(pub.post(url).data, primeira.data)
        self.assertEqual(Disponibilidade.objects.get().missa_id, r.data["id"])
        ciencias = self.c.get(f"/api/missas/{e.missa_id}/ciencias/")
        self.assertEqual(ciencias.data[0]["membro_id"], membro.pk)
        self.assertIsNotNone(ciencias.data[0]["confirmado_em"])

    def test_ultima_hora_marcada_na_lista_e_na_escala_com_ciencia(self):
        self.homologar()
        membro = f.membro("Ana", self.cor)
        r = self.c.post("/api/missas/ultima-hora/", {**self.dados, "membros": [membro.pk]}, format="json")
        self.assertStatus(r, 201)
        self.assertTrue(r.data["ultima_hora"])
        mes = r.data["escala_mes"]
        lista = self.c.get(f"/api/missas/?escala_mes={mes}").data
        self.assertTrue(next(m for m in lista if m["id"] == r.data["id"])["ultima_hora"])
        escala = self.c.get(f"/api/escalas-mes/{mes}/escala/").data["missas"]
        missa = next(m for m in escala if m["id"] == r.data["id"])
        self.assertTrue(missa["ultima_hora"])
        self.assertIsNone(missa["escalados"][0]["confirmado_em"])
        self.cliente().post(f"/api/publico/ciencia/{gerar_token_ciencia(Escalacao.objects.get(membro=membro))}/")
        escala = self.c.get(f"/api/escalas-mes/{mes}/escala/").data["missas"]
        missa = next(m for m in escala if m["id"] == r.data["id"])
        self.assertIsNotNone(missa["escalados"][0]["confirmado_em"])

    def test_ultima_hora_admin_e_responsavel(self):
        self.homologar()
        menor = f.menor("Pedro", self.cor)
        r = self.cliente(self.admin).post("/api/missas/ultima-hora/", {**self.dados, "membros": [menor.pk]}, format="json")
        self.assertStatus(r, 201)
        self.assertEqual(self.whats.telefones(), [menor.responsavel.telefone])

    def test_ultima_hora_recusa_data_passada(self):
        self.homologar()
        membro = f.membro("Ana", self.cor)
        passada = {**self.dados, "data": "2026-10-19T20:00:00-03:00", "membros": [membro.pk]}
        passada["escala_mes"] = f.calendario(2026, 10, status=f.CAL_PUBLICADO).pk
        self.assertStatus(self.c.post("/api/missas/ultima-hora/", passada, format="json"), 400)
        self.assertFalse(Escalacao.objects.exists())

    def test_ultima_hora_grava_a_funcao_do_convocado(self):
        from administrativo.models import FuncaoPastoral

        self.homologar()
        membro = f.membro("Ana", self.cor)
        turibulo = FuncaoPastoral.objects.create(pastoral=self.cor, nome="Turíbulo")
        r = self.c.post("/api/missas/ultima-hora/",
                        {**self.dados, "membros": [membro.pk], "funcoes": {str(membro.pk): turibulo.pk}}, format="json")
        self.assertStatus(r, 201)
        self.assertEqual(Escalacao.objects.get(membro=membro).funcao_id, turibulo.pk)

    def test_ultima_hora_recusa_funcao_de_outra_pastoral(self):
        from administrativo.models import FuncaoPastoral

        self.homologar()
        membro = f.membro("Ana", self.cor)
        alheia = FuncaoPastoral.objects.create(pastoral=self.aco, nome="Cruz")
        r = self.c.post("/api/missas/ultima-hora/",
                        {**self.dados, "membros": [membro.pk], "funcoes": {str(membro.pk): alheia.pk}}, format="json")
        self.assertStatus(r, 400)
        self.assertFalse(Missa.objects.filter(nome="Missa avulsa").exists())

    def test_ultima_hora_recusa_chave_de_funcao_invalida(self):
        self.homologar()
        membro = f.membro("Ana", self.cor)
        r = self.c.post("/api/missas/ultima-hora/",
                        {**self.dados, "membros": [membro.pk], "funcoes": {"abc": 1}}, format="json")
        self.assertStatus(r, 400)

    def test_ultima_hora_coordenador_proibido(self):
        self.assertStatus(self.cliente(self.coord).post("/api/missas/ultima-hora/", self.dados, format="json"), 403)

    def test_ultima_hora_membro_invalido_reverte_tudo(self):
        self.homologar()
        for membro in (f.membro("Outra", self.aco), f.membro("Pendente", self.cor, status=f.PENDENTE),
                       f.membro("Inativo", self.cor, ativo=False)):
            self.assertStatus(self.c.post("/api/missas/ultima-hora/", {**self.dados, "membros": [membro.pk]}, format="json"), 400, 404)
        self.assertFalse(Missa.objects.exists())
        self.assertEqual(self.whats.enviadas, [])

    def test_ultima_hora_lista_vazia(self):
        self.homologar()
        self.assertStatus(self.c.post("/api/missas/ultima-hora/", {**self.dados, "membros": []}, format="json"), 400)

    def test_ultima_hora_exige_homologacao(self):
        m = f.membro("Ana", self.cor)
        self.assertStatus(self.c.post("/api/missas/ultima-hora/", {**self.dados, "membros": [m.pk]}, format="json"), 400)
