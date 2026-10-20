"""#S1-BE-03 — CRUD de Membros, Responsáveis Legais, Termo LGPD e Fluxo de Homologação Pastoral.

Contrato:
  POST  /api/membros/                 (Coordenador da pastoral ou Admin) -> 201 {id, nome, status, pastoral{id, nome}}
  GET   /api/membros/{id}/
  PUT   /api/membros/{id}/
  PATCH /api/membros/{id}/homologar/  (Pároco ou Admin) {acao: APROVAR | REPROVAR, motivo}
                                       -> {id, status, homologado_por, homologado_em}
  PATCH /api/membros/{id}/desativar/  (Pároco ou Admin) {motivo} -> {id, status: INATIVO}
Critérios de aceite:
  - Membro recém-cadastrado entra com status PENDENTE.
  - Tentativa de aprovação por coordenador retorna 403.
  - Desativação mantém histórico e não exclui fisicamente o registro.
Checklist (testes pedidos): cadastro de menor sem responsável -> 400; aprovação por coordenador -> 403.
"""

from datetime import date

from .. import fabricas as f
from ..base import BaseAPITest, issue

ADULTO = {
    "nome": "Carlos Souza", "data_nascimento": "1999-02-10", "telefone": "+5563999990001",
    "is_menor": False, "consentimento_lgpd": True,
}


def dados_menor(pastoral_id, **extra):
    nasc = date(date.today().year - 13, 5, 15).isoformat()
    base = {
        "nome": "Pedro Henrique", "data_nascimento": nasc, "telefone": "+5563999990001",
        "pastoral_id": pastoral_id, "is_menor": True,
        "responsavel": {"nome": "Ana Souza", "grau_parentesco": "MÃE", "telefone": "+5563999990002"},
        "consentimento_lgpd": True,
    }
    base.update(extra)
    return base


@issue("s1-be-03", "uc1.1", "api")
class CadastrarMembroTest(BaseAPITest):
    def test_coordenador_cadastra_menor_com_responsavel(self):
        r = self.cliente(self.coord).post("/api/membros/", dados_menor(self.cor.pk), format="json")
        self.assertStatus(r, 201)
        self.assertCampos(r.data, "id", "nome", "status", "pastoral")
        self.assertEqual(r.data["pastoral"]["id"], self.cor.pk)

    def test_recem_cadastrado_entra_pendente(self):
        """Critério: membro recém-cadastrado entra com status PENDENTE."""
        r = self.cliente(self.coord).post("/api/membros/", dados_menor(self.cor.pk), format="json")
        self.assertEqual(r.data["status"], f.PENDENTE)

    def test_status_enviado_pelo_cliente_e_ignorado(self):
        r = self.cliente(self.coord).post("/api/membros/", dados_menor(self.cor.pk, status=f.ATIVO), format="json")
        self.assertEqual(r.data["status"], f.PENDENTE)

    def test_admin_cadastra(self):
        r = self.cliente(self.admin).post("/api/membros/", {**ADULTO, "pastoral_id": self.aco.pk}, format="json")
        self.assertStatus(r, 201)

    @issue("uc1.1-rn-01")
    def test_telefone_repetido_e_permitido(self):
        """UC1.1-RN-01: o telefone pode ser registrado mais de uma vez (irmãos com o mesmo responsável)."""
        c = self.cliente(self.coord)
        self.assertStatus(c.post("/api/membros/", dados_menor(self.cor.pk), format="json"), 201)
        self.assertStatus(c.post("/api/membros/", dados_menor(self.cor.pk, nome="Irmão"), format="json"), 201)

    def test_menor_sem_responsavel_400(self):
        """Checklist: cadastro de menor sem responsável deve falhar com 400."""
        dados = dados_menor(self.cor.pk)
        dados.pop("responsavel")
        r = self.cliente(self.coord).post("/api/membros/", dados, format="json")
        self.assertStatus(r, 400)

    def test_menor_sem_telefone_do_responsavel_400(self):
        dados = dados_menor(self.cor.pk, responsavel={"nome": "Ana", "grau_parentesco": "MÃE", "telefone": ""})
        self.assertStatus(self.cliente(self.coord).post("/api/membros/", dados, format="json"), 400)

    def test_menor_sem_consentimento_lgpd_400(self):
        r = self.cliente(self.coord).post("/api/membros/", dados_menor(self.cor.pk, consentimento_lgpd=False),
                                          format="json")
        self.assertStatus(r, 400)

    def test_campos_obrigatorios_400(self):
        r = self.cliente(self.coord).post("/api/membros/", {}, format="json")
        self.assertStatus(r, 400)
        for campo in ("nome", "data_nascimento", "pastoral_id"):
            self.assertIn(campo, r.data)

    @issue("uc1.3-rn-04")
    def test_coordenador_nao_cadastra_em_outra_pastoral(self):
        r = self.cliente(self.coord).post("/api/membros/", dados_menor(self.aco.pk), format="json")
        self.assertProibido(r)

    def test_padre_nao_cadastra(self):
        """Contrato: POST só 'Coordenador da pastoral ou Admin'."""
        r = self.cliente(self.padre).post("/api/membros/", dados_menor(self.cor.pk), format="json")
        self.assertProibido(r)

    def test_sem_login(self):
        self.assertNaoAutenticado(self.cliente().post("/api/membros/", dados_menor(self.cor.pk), format="json"))


@issue("s1-be-03", "uc1.3", "api")
class EditarMembroTest(BaseAPITest):
    def setUp(self):
        super().setUp()
        self.m = f.membro("Carlos Souza", self.cor)
        self.url = f"/api/membros/{self.m.pk}/"

    def test_detalhe(self):
        r = self.cliente(self.coord).get(self.url)
        self.assertStatus(r, 200)
        self.assertEqual(r.data["nome"], "Carlos Souza")

    def test_put_atualiza(self):
        r = self.cliente(self.coord).put(self.url, {**ADULTO, "nome": "Carlos S. Lima", "pastoral_id": self.cor.pk},
                                         format="json")
        self.assertStatus(r, 200)
        self.m.refresh_from_db()
        self.assertEqual(self.m.nome, "Carlos S. Lima")

    def test_put_invalido_nao_salva(self):
        r = self.cliente(self.coord).put(self.url, {**ADULTO, "nome": "", "pastoral_id": self.cor.pk}, format="json")
        self.assertStatus(r, 400)
        self.m.refresh_from_db()
        self.assertEqual(self.m.nome, "Carlos Souza")

    @issue("uc1.3-rn-04")
    def test_coordenador_de_outra_pastoral_nao_edita(self):
        r = self.cliente(self.coord_aco).put(self.url, {**ADULTO, "pastoral_id": self.cor.pk}, format="json")
        self.assertStatus(r, 403, 404)


@issue("s1-be-03", "uc1.2", "api")
class HomologarMembroTest(BaseAPITest):
    def setUp(self):
        super().setUp()
        self.m = f.membro("Pedro Henrique", self.cor, status=f.PENDENTE)
        self.url = f"/api/membros/{self.m.pk}/homologar/"

    def test_padre_aprova(self):
        r = self.cliente(self.padre).patch(self.url, {"acao": "APROVAR"}, format="json")
        self.assertStatus(r, 200)
        self.assertCampos(r.data, "id", "status", "homologado_por", "homologado_em")
        self.assertEqual(r.data["status"], f.ATIVO)
        self.assertEqual(r.data["homologado_por"], "Pe. Geraldo")
        self.assertTrue(r.data["homologado_em"])

    def test_padre_reprova_com_motivo(self):
        r = self.cliente(self.padre).patch(self.url, {"acao": "REPROVAR", "motivo": "Falta formação litúrgica"},
                                           format="json")
        self.assertStatus(r, 200)
        self.assertEqual(r.data["status"], f.REJEITADO)

    def test_reprovar_sem_motivo_400(self):
        r = self.cliente(self.padre).patch(self.url, {"acao": "REPROVAR"}, format="json")
        self.assertStatus(r, 400)

    def test_acao_invalida_400(self):
        self.assertStatus(self.cliente(self.padre).patch(self.url, {"acao": "TALVEZ"}, format="json"), 400)

    def test_coordenador_aprovar_403(self):
        """Critério: tentativa de aprovação por coordenador retorna 403."""
        self.assertProibido(self.cliente(self.coord).patch(self.url, {"acao": "APROVAR"}, format="json"))
        self.m.refresh_from_db()
        self.assertEqual(self.m.status, f.PENDENTE)

    def test_admin_aprova(self):
        self.assertStatus(self.cliente(self.admin).patch(self.url, {"acao": "APROVAR"}, format="json"), 200)

    def test_so_homologa_quem_esta_pendente(self):
        ativo = f.membro("Já ativo", self.cor)
        r = self.cliente(self.padre).patch(f"/api/membros/{ativo.pk}/homologar/", {"acao": "APROVAR"}, format="json")
        self.assertStatus(r, 400, 409)


@issue("s1-be-03", "uc1.5", "api")
class DesativarMembroTest(BaseAPITest):
    def setUp(self):
        super().setUp()
        self.m = f.membro("Pedro Henrique", self.cor)
        self.url = f"/api/membros/{self.m.pk}/desativar/"

    def test_coordenador_nao_desativa(self):
        r = self.cliente(self.coord).patch(self.url, {"motivo": "Mudança de cidade"}, format="json")
        self.assertProibido(r)
        self.m.refresh_from_db()
        self.assertEqual(self.m.status, f.ATIVO)

    def test_padre_desativa(self):
        self.assertStatus(self.cliente(self.padre).patch(self.url, {"motivo": "Afastado"}, format="json"), 200)

    def test_desativar_sem_motivo_400(self):
        self.assertStatus(self.cliente(self.admin).patch(self.url, {}, format="json"), 400)
        self.m.refresh_from_db()
        self.assertEqual(self.m.status, f.ATIVO)

    def test_admin_desativa(self):
        self.assertStatus(
            self.cliente(self.admin).patch(self.url, {"motivo": "Afastado"}, format="json"),
            200,
        )

    @issue("uc1.5-rn-08")
    def test_desativacao_nao_exclui_fisicamente(self):
        """Critério: desativação mantém histórico e não exclui fisicamente o registro."""
        self.cliente(self.admin).patch(self.url, {"motivo": "Mudança de cidade"}, format="json")
        self.assertTrue(f.M("Membro").objects.filter(pk=self.m.pk).exists())
        r = self.cliente(self.admin).get(f"/api/membros/{self.m.pk}/")
        self.assertStatus(r, 200)
        self.assertEqual(r.data["status"], f.INATIVO)

    @issue("uc1.5-rn-08")
    def test_delete_nao_apaga_o_registro(self):
        self.cliente(self.admin).delete(f"/api/membros/{self.m.pk}/")
        self.assertTrue(f.M("Membro").objects.filter(pk=self.m.pk).exists())

    @issue("uc1.5-rn-10")
    def test_coordenador_de_outra_pastoral_nao_desativa(self):
        r = self.cliente(self.coord_aco).patch(self.url, {"motivo": "x"}, format="json")
        self.assertProibido(r)
