"""#S1-BE-04 — Listagem de Membros por Pastoral, Filtros de Status e Disparo de Aviso Individual.

Contrato:
  GET  /api/membros/?pastoral_id=1&status_aprovacao=APROVADO&ativo=true&search=Maria
       -> {count, results[{id, nome, idade, telefone, pastoral, status_aprovacao, ativo, responsavel{nome, telefone}}]}
  POST /api/membros/{id}/enviar-aviso/  {mensagem}
       -> {status: ENVIADO, destinatario, enviado_para_responsavel}
Critérios de aceite:
  - Coordenador dos Coroinhas não consegue listar nem visualizar detalhes de membros dos Acólitos.
  - Envio de aviso para menor direciona o texto para o telefone do responsável.
"""

from .. import fabricas as f
from ..base import BaseAPITest, issue, itens


@issue("s1-be-04", "uc1.4", "api")
class ListarMembrosTest(BaseAPITest):
    def setUp(self):
        super().setUp()
        self.maria = f.menor("Maria Eduarda", self.cor, resp=f.responsavel("Carla Eduarda", "+5563999990002"))
        self.joao = f.membro("João Victor", self.cor, status=f.PENDENTE, telefone="+5563999990003")
        self.lucas = f.membro("Lucas Lima", self.aco, telefone="+5563999990004")

    def nomes(self, usuario, **filtros):
        r = self.cliente(usuario).get("/api/membros/", filtros)
        self.assertStatus(r, 200)
        return sorted(m["nome"] for m in itens(r))

    def test_resposta_paginada_com_campos_do_contrato(self):
        r = self.cliente(self.padre).get("/api/membros/", {"search": "Maria"})
        self.assertCampos(r.data, "count", "results")
        item = r.data["results"][0]
        self.assertCampos(item, "id", "nome", "idade", "telefone", "pastoral", "status_aprovacao", "ativo",
                          "responsavel")
        self.assertEqual(item["pastoral"], "Coroinhas")
        self.assertEqual(item["responsavel"]["telefone"], "+5563999990002")

    def test_idade_calculada(self):
        item = itens(self.cliente(self.padre).get("/api/membros/", {"search": "Maria"}))[0]
        self.assertEqual(item["idade"], 12)  # fabricas.menor nasce em 1º/jan de (ano atual - 12)

    @issue("uc1.4-rn-06")
    def test_padre_ve_todas_as_pastorais(self):
        self.assertEqual(self.nomes(self.padre), ["João Victor", "Lucas Lima", "Maria Eduarda"])

    @issue("uc1.4-rn-06")
    def test_coordenador_nao_lista_outra_pastoral(self):
        """Critério: coordenador dos Coroinhas não lista membros dos Acólitos."""
        self.assertEqual(self.nomes(self.coord), ["João Victor", "Maria Eduarda"])
        self.assertStatus(self.cliente(self.coord).get("/api/membros/", {"pastoral_id": self.aco.pk}), 403)

    @issue("uc1.4-rn-06")
    def test_coordenador_nao_ve_detalhe_de_outra_pastoral(self):
        """Critério: … nem visualizar detalhes de membros dos Acólitos."""
        r = self.cliente(self.coord).get(f"/api/membros/{self.lucas.pk}/")
        self.assertStatus(r, 403, 404)

    @issue("uc1.4-rn-06")
    def test_padre_ve_detalhe_de_qualquer_pastoral(self):
        r = self.cliente(self.padre).get(f"/api/membros/{self.lucas.pk}/")
        self.assertStatus(r, 200)
        self.assertEqual(r.data["nome"], "Lucas Lima")

    def test_filtro_pastoral(self):
        self.assertEqual(self.nomes(self.padre, pastoral_id=self.aco.pk), ["Lucas Lima"])

    def test_filtro_status_aprovacao(self):
        self.assertEqual(self.nomes(self.padre, status_aprovacao=f.PENDENTE), ["João Victor"])

    def test_filtro_ativo(self):
        self.lucas.ativo = False
        self.lucas.save()
        self.assertEqual(self.nomes(self.padre, ativo="false"), ["Lucas Lima"])
        self.assertEqual(self.nomes(self.padre, ativo="true"), ["João Victor", "Maria Eduarda"])

    def test_busca_por_nome(self):
        self.assertEqual(self.nomes(self.padre, search="lima"), ["Lucas Lima"])

    @issue("uc1.4-rn-07")
    def test_menor_traz_responsavel(self):
        item = itens(self.cliente(self.padre).get("/api/membros/", {"search": "Maria"}))[0]
        self.assertEqual(item["responsavel"]["nome"], "Carla Eduarda")

    def test_sem_login(self):
        self.assertNaoAutenticado(self.cliente().get("/api/membros/"))


@issue("s1-be-04", "uc1.6", "api")
class EnviarAvisoTest(BaseAPITest):
    def setUp(self):
        super().setUp()
        self.menor = f.menor("Maria Eduarda", self.cor, telefone="+5563999990001",
                             resp=f.responsavel("Carla Eduarda", "+5563999990002"))
        self.adulto = f.membro("João Victor", self.cor, telefone="+5563999990003")
        self.msg = {"mensagem": "Lembrete: reunião de formação amanhã às 19h no salão paroquial."}

    def aviso(self, usuario, membro, dados=None):
        return self.cliente(usuario).post(f"/api/membros/{membro.pk}/enviar-aviso/", dados or self.msg, format="json")

    @issue("uc1.6-rn-11")
    def test_menor_vai_para_o_responsavel(self):
        """Critério: envio de aviso para menor direciona o texto para o telefone do responsável."""
        r = self.aviso(self.coord, self.menor)
        self.assertStatus(r, 200)
        self.assertCampos(r.data, "status", "destinatario", "enviado_para_responsavel")
        self.assertEqual(r.data["status"], "ENVIADO")
        self.assertEqual(r.data["destinatario"], "+5563999990002")
        self.assertTrue(r.data["enviado_para_responsavel"])

    def test_adulto_vai_para_o_proprio_membro(self):
        r = self.aviso(self.coord, self.adulto)
        self.assertEqual(r.data["destinatario"], "+5563999990003")
        self.assertFalse(r.data["enviado_para_responsavel"])

    def test_mensagem_obrigatoria(self):
        self.assertStatus(self.aviso(self.coord, self.adulto, {"mensagem": ""}), 400)

    def test_coordenador_de_outra_pastoral(self):
        self.assertStatus(self.aviso(self.coord_aco, self.adulto), 403, 404)

    def test_sem_login(self):
        self.assertNaoAutenticado(self.aviso(None, self.adulto))
