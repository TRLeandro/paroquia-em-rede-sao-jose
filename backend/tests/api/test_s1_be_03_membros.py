"""#S1-BE-03 — CRUD de Membros, Responsáveis Legais, Termo LGPD e Fluxo de Homologação Pastoral.

Contrato (alinhado ao diagrama de classes):
  POST  /api/membros/                 (Coordenador da pastoral ou Admin)
        {nome, data_nascimento, telefone, pastoral_id, responsavel{nome, telefone, data_nascimento}}
        -> 201 {id, nome, status_aprovacao, ativo, data_consentimento_lgpd, pastoral{id, nome}}
  GET   /api/membros/{id}/
  PUT   /api/membros/{id}/
  PATCH /api/membros/{id}/homologar/  (Pároco ou Admin) {acao: APROVAR | RECUSAR} -> {id, status_aprovacao}
  PATCH /api/membros/{id}/desativar/  (Pároco ou Admin) -> {id, ativo: false}
Critérios de aceite:
  - Membro cadastrado pelo Coordenador entra com status_aprovacao PENDENTE.
  - Membro cadastrado pelo Pároco ou Admin já entra APROVADO (eles mesmos homologam).
  - Tentativa de aprovação por coordenador retorna 403.
  - Desativação mantém histórico e não exclui fisicamente o registro.
  - Telefone: adulto exige o do membro; menor exige o do responsável (o do membro é opcional).
  - O cadastro não trata de LGPD: data_consentimento_lgpd nasce vazia (o membro aceita no Magic Link, #S4-BE-04).
Checklist (testes pedidos): cadastro de menor sem responsável -> 400; aprovação por coordenador -> 403.
"""

from datetime import date

from .. import fabricas as f
from ..base import BaseAPITest, issue

ADULTO = {
    "nome": "Carlos Souza", "data_nascimento": "1999-02-10", "telefone": "+5563999990001",
}


def dados_menor(pastoral_id, **extra):
    nasc = date(date.today().year - 13, 5, 15).isoformat()
    base = {
        "nome": "Pedro Henrique", "data_nascimento": nasc, "telefone": "+5563999990001",
        "pastoral_id": pastoral_id,
        "responsavel": {"nome": "Ana Souza", "telefone": "+5563999990002", "data_nascimento": "1985-03-10"},
    }
    base.update(extra)
    return base


@issue("s1-be-03", "uc1.1", "api")
class CadastrarMembroTest(BaseAPITest):
    def test_coordenador_cadastra_menor_com_responsavel(self):
        r = self.cliente(self.coord).post("/api/membros/", dados_menor(self.cor.pk), format="json")
        self.assertStatus(r, 201)
        self.assertCampos(r.data, "id", "nome", "status_aprovacao", "ativo", "pastoral")
        self.assertEqual(r.data["pastoral"]["id"], self.cor.pk)

    def test_recem_cadastrado_entra_pendente(self):
        """Critério: membro recém-cadastrado entra com status PENDENTE."""
        r = self.cliente(self.coord).post("/api/membros/", dados_menor(self.cor.pk), format="json")
        self.assertEqual(r.data["status_aprovacao"], f.PENDENTE)
        self.assertTrue(r.data["ativo"])

    def test_status_enviado_pelo_cliente_e_ignorado(self):
        r = self.cliente(self.coord).post(
            "/api/membros/", dados_menor(self.cor.pk, status_aprovacao=f.APROVADO), format="json",
        )
        self.assertEqual(r.data["status_aprovacao"], f.PENDENTE)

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
        dados = dados_menor(self.cor.pk, responsavel={"nome": "Ana", "telefone": "", "data_nascimento": "1985-03-10"})
        self.assertStatus(self.cliente(self.coord).post("/api/membros/", dados, format="json"), 400)

    def test_responsavel_sem_data_de_nascimento_400(self):
        dados = dados_menor(self.cor.pk, responsavel={"nome": "Ana", "telefone": "+5563999990002"})
        self.assertStatus(self.cliente(self.coord).post("/api/membros/", dados, format="json"), 400)

    def test_cadastro_nasce_sem_consentimento(self):
        """O Coordenador não aceita o termo pelo membro: a data só é gravada no Magic Link (#S4-BE-04)."""
        r = self.cliente(self.coord).post("/api/membros/", dados_menor(self.cor.pk), format="json")
        self.assertStatus(r, 201)
        self.assertIsNone(r.data["data_consentimento_lgpd"])
        membro = f.M("Membro").objects.get(pk=r.data["id"])
        self.assertIsNone(membro.data_consentimento_lgpd)
        self.assertIsNone(membro.responsavel.data_consentimento_lgpd)

    def test_adulto_sem_telefone_400(self):
        dados = {**ADULTO, "telefone": "", "pastoral_id": self.cor.pk}
        r = self.cliente(self.coord).post("/api/membros/", dados, format="json")
        self.assertStatus(r, 400)
        self.assertIn("telefone", r.data["detail"])

    def test_menor_sem_telefone_do_membro_e_permitido(self):
        """Para menor, o telefone obrigatório é o do responsável; o do membro é opcional."""
        r = self.cliente(self.coord).post("/api/membros/", dados_menor(self.cor.pk, telefone=""), format="json")
        self.assertStatus(r, 201)

    def test_campos_obrigatorios_400(self):
        r = self.cliente(self.coord).post("/api/membros/", {}, format="json")
        self.assertStatus(r, 400)
        for campo in ("nome", "data_nascimento", "pastoral_id"):
            self.assertIn(campo, r.data["campos"])

    @issue("uc1.3-rn-04")
    def test_coordenador_nao_cadastra_em_outra_pastoral(self):
        r = self.cliente(self.coord).post("/api/membros/", dados_menor(self.aco.pk), format="json")
        self.assertProibido(r)

    def test_padre_cadastra(self):
        """MVP: Pároco e Admin têm acesso global."""
        r = self.cliente(self.padre).post("/api/membros/", dados_menor(self.cor.pk), format="json")
        self.assertStatus(r, 201)

    def test_padre_e_admin_cadastram_ja_aprovado(self):
        """Critério: cadastro feito pelo Pároco ou Admin não passa pela homologação."""
        for autor in (self.padre, self.admin):
            r = self.cliente(autor).post(
                "/api/membros/", dados_menor(self.cor.pk, nome=f"Novo {autor.pk}"), format="json",
            )
            self.assertStatus(r, 201)
            self.assertEqual(r.data["status_aprovacao"], f.APROVADO)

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

    def test_put_adulto_sem_telefone_400(self):
        dados = {**ADULTO, "telefone": "", "pastoral_id": self.cor.pk}
        self.assertStatus(self.cliente(self.coord).put(self.url, dados, format="json"), 400)

    def test_put_invalido_nao_salva(self):
        r = self.cliente(self.coord).put(self.url, {**ADULTO, "nome": "", "pastoral_id": self.cor.pk}, format="json")
        self.assertStatus(r, 400)
        self.m.refresh_from_db()
        self.assertEqual(self.m.nome, "Carlos Souza")

    def test_padre_visualiza_e_edita(self):
        """MVP: Pároco também pode editar."""
        self.assertStatus(self.cliente(self.padre).get(self.url), 200)
        r = self.cliente(self.padre).put(self.url, {**ADULTO, "pastoral_id": self.cor.pk}, format="json")
        self.assertStatus(r, 200)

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
        self.assertCampos(r.data, "id", "status_aprovacao")
        self.assertEqual(r.data["status_aprovacao"], f.APROVADO)

    def test_padre_recusa(self):
        r = self.cliente(self.padre).patch(self.url, {"acao": "RECUSAR"}, format="json")
        self.assertStatus(r, 200)
        self.assertEqual(r.data["status_aprovacao"], f.RECUSADO)

    def test_acao_invalida_400(self):
        self.assertStatus(self.cliente(self.padre).patch(self.url, {"acao": "TALVEZ"}, format="json"), 400)

    def test_coordenador_aprovar_403(self):
        """Critério: tentativa de aprovação por coordenador retorna 403."""
        self.assertProibido(self.cliente(self.coord).patch(self.url, {"acao": "APROVAR"}, format="json"))
        self.m.refresh_from_db()
        self.assertEqual(self.m.status_aprovacao, f.PENDENTE)

    def test_admin_aprova(self):
        self.assertStatus(self.cliente(self.admin).patch(self.url, {"acao": "APROVAR"}, format="json"), 200)

    def test_so_homologa_quem_esta_pendente(self):
        aprovado = f.membro("Já aprovado", self.cor)
        r = self.cliente(self.padre).patch(f"/api/membros/{aprovado.pk}/homologar/", {"acao": "APROVAR"},
                                           format="json")
        self.assertStatus(r, 400, 409)


@issue("s1-be-03", "uc1.5", "api")
class DesativarMembroTest(BaseAPITest):
    def setUp(self):
        super().setUp()
        self.m = f.membro("Pedro Henrique", self.cor)
        self.url = f"/api/membros/{self.m.pk}/desativar/"

    def test_coordenador_nao_desativa(self):
        self.assertProibido(self.cliente(self.coord).patch(self.url))
        self.m.refresh_from_db()
        self.assertTrue(self.m.ativo)

    def test_padre_desativa(self):
        self.assertStatus(self.cliente(self.padre).patch(self.url), 200)

    def test_admin_desativa(self):
        r = self.cliente(self.admin).patch(self.url)
        self.assertStatus(r, 200)
        self.assertCampos(r.data, "id", "ativo")
        self.assertFalse(r.data["ativo"])

    def test_so_desativa_aprovado_e_ativo(self):
        pendente = f.membro("Pendente", self.cor, status=f.PENDENTE)
        inativo = f.membro("Já inativo", self.cor, ativo=False)
        for m in (pendente, inativo):
            self.assertStatus(self.cliente(self.admin).patch(f"/api/membros/{m.pk}/desativar/"), 400)

    @issue("uc1.5-rn-08")
    def test_desativacao_nao_exclui_fisicamente(self):
        """Critério: desativação mantém histórico e não exclui fisicamente o registro."""
        self.cliente(self.admin).patch(self.url)
        self.assertTrue(f.M("Membro").objects.filter(pk=self.m.pk).exists())
        r = self.cliente(self.admin).get(f"/api/membros/{self.m.pk}/")
        self.assertStatus(r, 200)
        self.assertFalse(r.data["ativo"])
        self.assertEqual(r.data["status_aprovacao"], f.APROVADO)

    @issue("uc1.5-rn-08")
    def test_delete_nao_apaga_o_registro(self):
        self.cliente(self.admin).delete(f"/api/membros/{self.m.pk}/")
        self.assertTrue(f.M("Membro").objects.filter(pk=self.m.pk).exists())

    @issue("uc1.5-rn-10")
    def test_coordenador_de_outra_pastoral_nao_desativa(self):
        self.assertProibido(self.cliente(self.coord_aco).patch(self.url))


class HabilidadesTest(BaseAPITest):
    def setUp(self):
        super().setUp()
        from administrativo.models import FuncaoPastoral

        self.membro = f.membro("Ana", self.cor)
        self.cruz = FuncaoPastoral.objects.create(pastoral=self.cor, nome="Cruz")
        self.alheia = FuncaoPastoral.objects.create(pastoral=self.aco, nome="Turíbulo")
        self.url = f"/api/membros/{self.membro.pk}/habilidades/"

    def test_grava_no_perfil_e_aparece_no_detalhe(self):
        r = self.cliente(self.coord).patch(self.url, {"habilidades": [self.cruz.pk]}, format="json")
        self.assertStatus(r, 200)
        detalhe = self.cliente(self.coord).get(f"/api/membros/{self.membro.pk}/")
        self.assertEqual(detalhe.data["habilidades"], [self.cruz.pk])

    def test_recusa_funcao_de_outra_pastoral(self):
        r = self.cliente(self.admin).patch(self.url, {"habilidades": [self.alheia.pk]}, format="json")
        self.assertStatus(r, 400)

    def test_coordenador_de_outra_pastoral_nao_edita(self):
        self.assertStatus(self.cliente(self.coord_aco).patch(self.url, {"habilidades": []}, format="json"), 403)
