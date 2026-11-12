"""Funções por pastoral (cadastro pelo Administrador) e atribuição na escala da missa."""
from administrativo.models import Escalacao, FuncaoPastoral
from tests import fabricas as f
from tests.base import BaseAPITest, issue


@issue("api")
class FuncoesTest(BaseAPITest):
    def setUp(self):
        super().setUp()
        self.cal = f.calendario(status="HOMOLOGADO")
        self.missa = f.missa(self.cal, f.quando(2026, 11, 5))
        self.m = f.membro("Ana", self.cor)
        f.escalacao(self.missa, self.m)
        self.turibulo = FuncaoPastoral.objects.create(pastoral=self.cor, nome="Turíbulo")

    def test_so_admin_cadastra(self):
        dados = {"pastoral_id": self.cor.pk, "nome": "Naveta"}
        for usuario in (self.padre, self.coord):
            self.assertStatus(self.cliente(usuario).post("/api/funcoes/", dados, format="json"), 403)
        self.assertStatus(self.cliente(self.admin).post("/api/funcoes/", dados, format="json"), 201)
        r = self.cliente(self.coord).get(f"/api/funcoes/?pastoral={self.cor.pk}")
        self.assertStatus(r, 200)
        self.assertEqual(sorted(x["nome"] for x in r.data), ["Naveta", "Turíbulo"])

    def test_nome_repetido_na_mesma_pastoral(self):
        r = self.cliente(self.admin).post("/api/funcoes/", {"pastoral_id": self.cor.pk, "nome": "turíbulo"}, format="json")
        self.assertStatus(r, 400)

    def test_coordenador_define_funcao_e_aparece_na_escala(self):
        url = f"/api/missas/{self.missa.pk}/escalacoes/{self.m.pk}/funcao/"
        self.assertStatus(self.cliente(self.coord).patch(url, {"funcao_id": self.turibulo.pk}, format="json"), 204)
        escala = self.cliente(self.padre).get(f"/api/escalas-mes/{self.cal.pk}/escala/").data["missas"][0]
        self.assertEqual(escala["escalados"][0]["funcao"], "Turíbulo")
        self.assertStatus(self.cliente(self.padre).patch(url, {"funcao_id": None}, format="json"), 204)
        self.assertIsNone(Escalacao.objects.get(missa=self.missa, membro=self.m).funcao)

    def test_escala_publicada_nao_muda_funcao(self):
        self.cal.status_escala = "PUBLICADA"
        self.cal.save()
        url = f"/api/missas/{self.missa.pk}/escalacoes/{self.m.pk}/funcao/"
        self.assertStatus(self.cliente(self.padre).patch(url, {"funcao_id": self.turibulo.pk}, format="json"), 400)

    def test_categorias_de_missa_da_funcao(self):
        r = self.cliente(self.admin).post(
            "/api/funcoes/", {"pastoral_id": self.cor.pk, "nome": "Naveta", "tipos_missa": ["SOLENE"]}, format="json")
        self.assertStatus(r, 201)
        self.assertEqual(r.data["tipos_missa"], ["SOLENE"])
        # Missa comum: a Naveta (só solenidade) é recusada.
        url = f"/api/missas/{self.missa.pk}/escalacoes/{self.m.pk}/funcao/"
        self.assertStatus(self.cliente(self.padre).patch(url, {"funcao_id": r.data["id"]}, format="json"), 400)
        self.assertEqual(self.turibulo.tipos_missa, ["COMUM", "DOMINICAL", "SOLENE", "OUTRA"])
        sem_categoria = {"pastoral_id": self.cor.pk, "nome": "Cruz", "tipos_missa": []}
        self.assertStatus(self.cliente(self.admin).post("/api/funcoes/", sem_categoria, format="json"), 400)

    def test_funcao_de_outra_pastoral_recusada(self):
        outra = FuncaoPastoral.objects.create(pastoral=self.aco, nome="Cerimoniário")
        url = f"/api/missas/{self.missa.pk}/escalacoes/{self.m.pk}/funcao/"
        self.assertStatus(self.cliente(self.padre).patch(url, {"funcao_id": outra.pk}, format="json"), 400)

    def test_excluir_funcao_sem_uso_apaga(self):
        naveta = FuncaoPastoral.objects.create(pastoral=self.cor, nome="Naveta")
        self.assertStatus(self.cliente(self.admin).delete(f"/api/funcoes/{naveta.pk}/"), 204)
        self.assertFalse(FuncaoPastoral.objects.filter(pk=naveta.pk).exists())

    def test_excluir_funcao_usada_arquiva_e_preserva_escala(self):
        e = Escalacao.objects.get(missa=self.missa, membro=self.m)
        e.funcao = self.turibulo
        e.save()
        self.assertEqual(self.cliente(self.admin).get(f"/api/funcoes/?pastoral={self.cor.pk}").data[0]["total_escalacoes"], 1)
        self.assertStatus(self.cliente(self.admin).delete(f"/api/funcoes/{self.turibulo.pk}/"), 204)
        e.refresh_from_db()
        self.assertEqual(e.funcao_id, self.turibulo.pk)
        self.turibulo.refresh_from_db()
        self.assertFalse(self.turibulo.ativa)
        # Some da lista e da edição, mas a escala antiga continua mostrando a função.
        self.assertEqual(self.cliente(self.admin).get("/api/funcoes/").data, [])
        self.assertStatus(self.cliente(self.admin).patch(
            f"/api/funcoes/{self.turibulo.pk}/", {"nome": "X"}, format="json"), 404)
        escala = self.cliente(self.padre).get(f"/api/escalas-mes/{self.cal.pk}/escala/").data["missas"][0]
        self.assertEqual(escala["escalados"][0]["funcao"], "Turíbulo")
        # E não pode mais ser atribuída.
        url = f"/api/missas/{self.missa.pk}/escalacoes/{self.m.pk}/funcao/"
        self.assertStatus(self.cliente(self.padre).patch(url, {"funcao_id": self.turibulo.pk}, format="json"), 400)

    def test_recadastrar_funcao_arquivada_reativa(self):
        Escalacao.objects.filter(missa=self.missa, membro=self.m).update(funcao=self.turibulo)
        self.cliente(self.admin).delete(f"/api/funcoes/{self.turibulo.pk}/")
        r = self.cliente(self.admin).post("/api/funcoes/", {"pastoral_id": self.cor.pk, "nome": "turíbulo"}, format="json")
        self.assertStatus(r, 201)
        self.assertEqual((r.data["id"], r.data["nome"]), (self.turibulo.pk, "turíbulo"))
        self.assertEqual(FuncaoPastoral.objects.filter(pastoral=self.cor).count(), 1)

    def test_renomear_para_nome_de_funcao_arquivada_recusa(self):
        Escalacao.objects.filter(missa=self.missa, membro=self.m).update(funcao=self.turibulo)
        self.cliente(self.admin).delete(f"/api/funcoes/{self.turibulo.pk}/")
        naveta = FuncaoPastoral.objects.create(pastoral=self.cor, nome="Naveta")
        r = self.cliente(self.admin).patch(f"/api/funcoes/{naveta.pk}/", {"nome": "Turíbulo"}, format="json")
        self.assertStatus(r, 400)

    def test_nao_move_funcao_para_outra_pastoral(self):
        r = self.cliente(self.admin).patch(
            f"/api/funcoes/{self.turibulo.pk}/", {"pastoral_id": self.aco.pk}, format="json")
        self.assertStatus(r, 400)
        self.turibulo.refresh_from_db()
        self.assertEqual(self.turibulo.pastoral_id, self.cor.pk)

    def test_versao_desatualizada_recusa_renomear(self):
        url = f"/api/funcoes/{self.turibulo.pk}/"
        self.assertStatus(self.cliente(self.admin).patch(url, {"nome": "Turíbulo 1", "version": 0}, format="json"), 200)
        r = self.cliente(self.admin).patch(url, {"nome": "Turíbulo 2", "version": 0}, format="json")
        self.assertStatus(r, 409)
        self.assertEqual(r.data["code"], "conflito_versao")


@issue("api")
class MensagensTest(BaseAPITest):
    def test_so_admin_ve_e_altera(self):
        for usuario in (self.padre, self.coord):
            self.assertStatus(self.cliente(usuario).get("/api/mensagens/"), 403)
        r = self.cliente(self.admin).get("/api/mensagens/")
        self.assertStatus(r, 200)
        self.assertIn("convocacao", [m["chave"] for m in r.data])

    def test_altera_valida_e_restaura(self):
        c = self.cliente(self.admin)
        url = "/api/mensagens/lembrete/"
        self.assertStatus(c.put(url, {"texto": "Oi {nome}, amanhã tem {missa} às {hora}."}, format="json"), 200)
        from administrativo.services.mensagens import renderizar
        self.assertEqual(renderizar("lembrete", nome="Ana", missa="Missa", hora="19:00"),
                         "Oi Ana, amanhã tem Missa às 19:00.")
        self.assertStatus(c.put(url, {"texto": "Oi {apelido}"}, format="json"), 400)
        self.assertStatus(c.put("/api/mensagens/coleta/", {"texto": "Responda, {nome}."}, format="json"), 400)
        r = c.delete(url)
        self.assertStatus(r, 200)
        self.assertFalse(r.data["alterada"])


@issue("api")
class PdfComFuncaoTest(BaseAPITest):
    def test_pdf_mostra_nome_e_funcao(self):
        from io import BytesIO

        from pypdf import PdfReader

        from administrativo.services.pdf import gerar_pdf
        cal = f.calendario(status="HOMOLOGADO")
        missa = f.missa(cal, f.quando(2026, 11, 5))
        m = f.membro("Ana Lima", self.cor)
        e = f.escalacao(missa, m)
        e.funcao = FuncaoPastoral.objects.create(pastoral=self.cor, nome="Turíbulo")
        e.save()
        texto = " ".join(p.extract_text() for p in PdfReader(BytesIO(gerar_pdf(cal))).pages)
        self.assertIn("ANA LIMA: Turíbulo", texto)


@issue("api")
class MembroFuncoesTest(BaseAPITest):
    def test_conta_servidas_e_agendadas_por_funcao(self):
        from datetime import timedelta

        from django.utils import timezone
        cal = f.calendario(status="HOMOLOGADO")
        m = f.membro("Ana", self.cor)
        tur = FuncaoPastoral.objects.create(pastoral=self.cor, nome="Turíbulo")
        agora = timezone.now()
        for dias, funcao in ((-10, tur), (-3, tur), (-1, None), (5, tur)):
            e = f.escalacao(f.missa(cal, agora + timedelta(days=dias)), m)
            e.funcao = funcao
            e.save()
        r = self.cliente(self.coord).get(f"/api/membros/{m.pk}/funcoes/")
        self.assertStatus(r, 200)
        self.assertEqual([(x["funcao"], x["servidas"], x["agendadas"]) for x in r.data],
                         [("Turíbulo", 2, 1), ("Sem função", 1, 0)])
        self.assertIsNotNone(r.data[0]["proxima"])
        self.assertIsNone(r.data[1]["proxima"])
        self.assertStatus(self.cliente(self.coord_aco).get(f"/api/membros/{m.pk}/funcoes/"), 403)
