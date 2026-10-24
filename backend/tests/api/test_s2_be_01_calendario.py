"""#S2-BE-01 — Módulo de Calendário Litúrgico Mensal e Fluxo de Homologação pelo Pároco.

Contrato:
  POST   /api/calendarios/                 (Coordenador ou Pároco) {ano, mes, descricao} -> 201 {id, ano, mes, status: RASCUNHO, criado_por}
  GET    /api/calendarios/?ano=2026        -> {results[{id, ano, mes, status, total_missas}]}
  GET    /api/calendarios/{id}/
  PUT    /api/calendarios/{id}/            (Coordenador, Pároco ou Admin; somente em RASCUNHO)
  DELETE /api/calendarios/{id}/            (Pároco ou Admin)
  PATCH  /api/calendarios/{id}/homologar/  (Pároco ou Admin) {acao: APROVAR} -> {id, status: PUBLICADO, aprovado_por, aprovado_em}
Critérios de aceite:
  - Não permite criar dois calendários para o mesmo mês/ano.
  - Apenas o Pároco ou o Admin consegue homologar e publicar o calendário.
Checklist (testes pedidos): exclusão por coordenadores e idempotência de aprovação.
"""

from .. import fabricas as f
from ..base import BaseAPITest, issue, itens, lacuna

NOVO = {"ano": 2026, "mes": 11, "descricao": "Mês de Finados e Solenidade de Cristo Rei"}


@issue("s2-be-01", "uc3.1", "api")
class CriarCalendarioTest(BaseAPITest):
    def test_coordenador_cria_rascunho(self):
        r = self.cliente(self.coord).post("/api/calendarios/", NOVO, format="json")
        self.assertStatus(r, 201)
        self.assertCampos(r.data, "id", "ano", "mes", "status", "criado_por")
        self.assertEqual(r.data["status"], f.CAL_RASCUNHO)

    def test_padre_cria(self):
        self.assertStatus(self.cliente(self.padre).post("/api/calendarios/", NOVO, format="json"), 201)

    def test_mesmo_mes_e_ano_duas_vezes(self):
        """Critério: não permite criar dois calendários para o mesmo mês/ano."""
        self.cliente(self.coord).post("/api/calendarios/", NOVO, format="json")
        r = self.cliente(self.padre).post("/api/calendarios/", NOVO, format="json")
        self.assertStatus(r, 400, 409)
        self.assertEqual(f.M("CalendarioLiturgico").objects.filter(ano=2026, mes=11).count(), 1)

    def test_mes_invalido(self):
        for mes in (0, 13):
            r = self.cliente(self.coord).post("/api/calendarios/", {**NOVO, "mes": mes}, format="json")
            self.assertStatus(r, 400)

    def test_sem_login(self):
        self.assertNaoAutenticado(self.cliente().post("/api/calendarios/", NOVO, format="json"))


@issue("s2-be-01", "uc3.3", "api")
class ListarCalendarioTest(BaseAPITest):
    def test_lista_por_ano_com_total_de_missas(self):
        cal = f.calendario(2026, 11)
        f.missa(cal, f.quando(2026, 11, 1, 7))
        f.calendario(2027, 1)
        r = self.cliente(self.coord).get("/api/calendarios/", {"ano": 2026})
        self.assertStatus(r, 200)
        dados = itens(r)
        self.assertEqual([c["mes"] for c in dados], [11])
        self.assertCampos(dados[0], "id", "ano", "mes", "status", "total_missas")
        self.assertEqual(dados[0]["total_missas"], 1)

    def test_lista_sem_filtro_de_ano(self):
        calendarios = [f.calendario(2026, 11), f.calendario(2027, 1)]
        r = self.cliente(self.coord).get("/api/calendarios/")
        self.assertStatus(r, 200)
        self.assertEqual({c["id"] for c in itens(r)}, {c.pk for c in calendarios})

    def test_filtro_ano_invalido(self):
        for ano in ("abc", "2026.5", ""):
            with self.subTest(ano=ano):
                r = self.cliente(self.coord).get("/api/calendarios/", {"ano": ano})
                self.assertStatus(r, 400)
                self.assertIn("ano", r.data)

    def test_detalhe(self):
        cal = f.calendario()
        r = self.cliente(self.padre).get(f"/api/calendarios/{cal.pk}/")
        self.assertStatus(r, 200)
        self.assertEqual((r.data["ano"], r.data["mes"]), (2026, 11))


@issue("s2-be-01", "uc3.2", "api")
class EditarCalendarioTest(BaseAPITest):
    def test_edita_em_rascunho(self):
        cal = f.calendario()
        for usuario in (self.coord, self.padre, self.admin):
            with self.subTest(perfis=usuario.perfis):
                descricao = f"Editado por {usuario.email}"
                r = self.cliente(usuario).put(
                    f"/api/calendarios/{cal.pk}/", {**NOVO, "descricao": descricao}, format="json",
                )
                self.assertStatus(r, 200)
                cal.refresh_from_db()
                self.assertEqual(cal.descricao, descricao)

    def test_nao_edita_fora_do_rascunho(self):
        cal = f.calendario()
        for estado in (f.CAL_PENDENTE, f.CAL_PUBLICADO, f.CAL_CANCELADO):
            cal.status = estado
            cal.save()
            for usuario in (self.coord, self.padre, self.admin):
                with self.subTest(status=estado, perfis=usuario.perfis):
                    r = self.cliente(usuario).put(
                        f"/api/calendarios/{cal.pk}/", {**NOVO, "descricao": "X"}, format="json",
                    )
                    self.assertStatus(r, 400)
                    cal.refresh_from_db()
                    self.assertEqual(cal.status, estado)
                    self.assertNotEqual(cal.descricao, "X")

    def test_edicao_sem_login(self):
        cal = f.calendario()
        r = self.cliente().put(f"/api/calendarios/{cal.pk}/", NOVO, format="json")
        self.assertNaoAutenticado(r)


@issue("s2-be-01", "uc3.4", "api")
class ExcluirCalendarioTest(BaseAPITest):
    def test_coordenador_nao_exclui(self):
        """Checklist: tentativa de exclusão por coordenador."""
        cal = f.calendario()
        self.assertProibido(self.cliente(self.coord).delete(f"/api/calendarios/{cal.pk}/"))
        self.assertTrue(f.M("CalendarioLiturgico").objects.filter(pk=cal.pk).exists())

    @issue("uc3.4-rn-24")
    def test_padre_exclui(self):
        cal = f.calendario()
        self.assertStatus(self.cliente(self.padre).delete(f"/api/calendarios/{cal.pk}/"), 204)


@issue("s2-be-01", "uc3.1", "api")
class HomologarCalendarioTest(BaseAPITest):
    def setUp(self):
        super().setUp()
        self.cal = f.calendario(status=f.CAL_PENDENTE)
        self.url = f"/api/calendarios/{self.cal.pk}/homologar/"

    def test_padre_aprova_e_publica(self):
        r = self.cliente(self.padre).patch(self.url, {"acao": "APROVAR"}, format="json")
        self.assertStatus(r, 200)
        self.assertCampos(r.data, "id", "status", "aprovado_por", "aprovado_em")
        self.assertEqual(r.data["status"], f.CAL_PUBLICADO)
        self.assertEqual(r.data["aprovado_por"], "Pe. Geraldo")

    def test_coordenador_nao_homologa(self):
        """Critério: apenas o Pároco ou o Admin consegue homologar e publicar o calendário."""
        self.assertProibido(self.cliente(self.coord).patch(self.url, {"acao": "APROVAR"}, format="json"))
        self.cal.refresh_from_db()
        self.assertEqual(self.cal.status, f.CAL_PENDENTE)

    def test_admin_homologa(self):
        self.assertStatus(self.cliente(self.admin).patch(self.url, {"acao": "APROVAR"}, format="json"), 200)

    def test_aprovacao_idempotente(self):
        """Checklist: idempotência de aprovação — aprovar de novo não muda nada."""
        c = self.cliente(self.padre)
        primeira = c.patch(self.url, {"acao": "APROVAR"}, format="json").data
        segunda = c.patch(self.url, {"acao": "APROVAR"}, format="json")
        self.assertStatus(segunda, 200)
        self.assertEqual(segunda.data["status"], f.CAL_PUBLICADO)
        self.assertEqual(segunda.data["aprovado_em"], primeira["aprovado_em"])

    def test_acao_invalida(self):
        self.assertStatus(self.cliente(self.padre).patch(self.url, {"acao": "XYZ"}, format="json"), 400)

    @lacuna("O status PENDENTE_APROVACAO existe, mas nenhuma issue define a rota para o coordenador "
            "'Submeter para Homologação' (botão pedido em S2-FE-01).")
    def test_coordenador_submete_para_o_padre(self):
        pass
