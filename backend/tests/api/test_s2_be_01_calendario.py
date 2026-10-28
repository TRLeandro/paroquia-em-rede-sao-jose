"""S2-BE-01: mês único e homologação conforme contrato MVP."""
from tests import fabricas as f
from tests.base import BaseAPITest, issue


@issue("s2-be-01")
class CalendarioTest(BaseAPITest):
    def test_admin_e_padre_criam(self):
        for mes, usuario in enumerate((self.admin, self.padre), 1):
            r = self.cliente(usuario).post("/api/escalas-mes/", {"ano": 2027, "mes": mes})
            self.assertStatus(r, 201)
            self.assertEqual(set(r.data), {"id", "ano", "mes", "status_calendario", "status_escala", "inicio_coleta", "fim_coleta"})
            self.assertEqual(r.data["status_calendario"], "EM_ELABORACAO")
            self.assertEqual(r.data["status_escala"], "RASCUNHO")

    def test_coordenador_nao_cria(self):
        self.assertStatus(self.cliente(self.coord).post("/api/escalas-mes/", {"ano": 2027, "mes": 1}), 403)

    def test_duplicado_409(self):
        f.calendario()
        r = self.cliente(self.admin).post("/api/escalas-mes/", {"ano": 2026, "mes": 11})
        self.assertStatus(r, 409)
        self.assertEqual(set(r.data), {"detail", "code"})

    def test_mes_ano_invalidos(self):
        for dados in ({"ano": 2026, "mes": 0}, {"ano": 2026, "mes": 13}, {"ano": 0, "mes": 1}):
            self.assertStatus(self.cliente(self.admin).post("/api/escalas-mes/", dados), 400)

    def test_sem_login(self):
        self.assertNaoAutenticado(self.cliente().get("/api/escalas-mes/"))
        self.assertNaoAutenticado(self.cliente().post("/api/escalas-mes/", {"ano": 2027, "mes": 1}))

    def test_listagem_filtros(self):
        cal = f.calendario()
        f.calendario(2027, 1)
        for usuario in (self.coord, self.admin, self.padre):
            r = self.cliente(usuario).get("/api/escalas-mes/", {"ano": 2026, "mes": 11})
            self.assertEqual([item["id"] for item in r.data], [cal.pk])

    def test_filtro_invalido(self):
        for valor in ("abc", "", "2026.5"):
            self.assertStatus(self.cliente(self.coord).get("/api/escalas-mes/", {"ano": valor}), 400)

    def test_sem_missas(self):
        cal = f.calendario()
        r = self.cliente(self.padre).post(f"/api/escalas-mes/{cal.pk}/homologar-calendario/")
        self.assertStatus(r, 400)
        self.assertEqual(r.data["code"], "sem_missas")

    def test_homologacao_idempotente(self):
        cal = f.calendario()
        f.missa(cal, f.quando(2026, 11, 1))
        url = f"/api/escalas-mes/{cal.pk}/homologar-calendario/"
        self.assertStatus(self.cliente(self.coord).post(url), 403)
        primeira = self.cliente(self.padre).post(url)
        self.assertEqual(primeira.data["status_calendario"], "HOMOLOGADO")
        self.assertEqual(self.cliente(self.admin).post(url).data, primeira.data)

    def test_sem_rotas_antigas_ou_edicao_indevida(self):
        cal = f.calendario()
        self.assertStatus(self.cliente(self.padre).get("/api/calendarios/"), 404)
        self.assertStatus(self.cliente(self.padre).delete(f"/api/escalas-mes/{cal.pk}/"), 404, 405)
