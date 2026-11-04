"""CRUD de pastorais: consulta por todos os perfis administrativos; gravação só pelo Administrador."""

from django.utils import timezone

from administrativo.models import Escalacao, FuncaoPastoral

from .. import fabricas as f
from ..base import BaseAPITest


class PastoraisAPITest(BaseAPITest):
    url = "/api/pastorais/"

    def test_lista_pastorais(self):
        response = self.cliente(self.admin).get(self.url)
        self.assertStatus(response, 200)
        self.assertEqual(
            [{"id": pastoral["id"], "nome": pastoral["nome"]} for pastoral in response.data],
            [
                {"id": self.aco.pk, "nome": "Acólitos"},
                {"id": self.cor.pk, "nome": "Coroinhas"},
            ],
        )
        for pastoral in response.data:
            self.assertEqual(
                set(pastoral),
                {"id", "nome", "data_cadastro", "data_atualizacao", "version", "total_membros", "total_funcoes"},
            )
            self.assertTrue(pastoral["data_cadastro"])
            self.assertTrue(pastoral["data_atualizacao"])
            self.assertEqual(pastoral["version"], 0)

    def test_consulta_pastoral(self):
        response = self.cliente(self.padre).get(f"{self.url}{self.cor.pk}/")
        self.assertStatus(response, 200)
        self.assertEqual(
            response.data,
            {
                "id": self.cor.pk,
                "nome": "Coroinhas",
                "data_cadastro": timezone.localtime(self.cor.data_cadastro).isoformat(),
                "data_atualizacao": timezone.localtime(self.cor.data_atualizacao).isoformat(),
                "version": self.cor.version,
                "total_membros": 0,
                "total_funcoes": 0,
            },
        )

    def test_cria_pastoral(self):
        response = self.cliente(self.admin).post(self.url, {"nome": "Leitores"}, format="json")
        self.assertStatus(response, 201)
        self.assertEqual(response.data["nome"], "Leitores")

    def test_nome_duplicado_nao_cria_pastoral(self):
        response = self.cliente(self.admin).post(self.url, {"nome": "Coroinhas"}, format="json")
        self.assertStatus(response, 400)

    def test_edita_pastoral(self):
        response = self.cliente(self.admin).patch(
            f"{self.url}{self.cor.pk}/", {"nome": "Coroinhas e Acólitos"}, format="json",
        )
        self.assertStatus(response, 200)
        self.cor.refresh_from_db()
        self.assertEqual(self.cor.nome, "Coroinhas e Acólitos")

    def test_exclui_pastoral_sem_vinculos(self):
        pastoral = f.pastoral("Pastoral sem vínculos")
        response = self.cliente(self.admin).delete(f"{self.url}{pastoral.pk}/")
        self.assertStatus(response, 204)
        self.assertFalse(f.M("Pastoral").objects.filter(pk=pastoral.pk).exists())

    def test_nao_exclui_pastoral_com_membros(self):
        pastoral = f.pastoral("Pastoral com membro")
        f.membro("Membro vinculado", pastoral)
        response = self.cliente(self.admin).delete(f"{self.url}{pastoral.pk}/")
        self.assertStatus(response, 409)
        self.assertTrue(response.data["detail"])

    def test_sem_login(self):
        self.assertNaoAutenticado(self.cliente().get(self.url))

    def test_pastoral_inexistente_404(self):
        response = self.cliente(self.admin).get(f"{self.url}999999/")
        self.assertStatus(response, 404)

    def test_so_admin_cria_edita_e_exclui(self):
        pastoral = f.pastoral("Pastoral do Batismo")
        for usuario in (self.padre, self.coord):
            cliente = self.cliente(usuario)
            self.assertProibido(cliente.post(self.url, {"nome": "Leitores"}, format="json"))
            self.assertProibido(cliente.patch(f"{self.url}{pastoral.pk}/", {"nome": "Outra"}, format="json"))
            self.assertProibido(cliente.put(f"{self.url}{pastoral.pk}/", {"nome": "Outra"}, format="json"))
            self.assertProibido(cliente.delete(f"{self.url}{pastoral.pk}/"))
        pastoral.refresh_from_db()
        self.assertEqual(pastoral.nome, "Pastoral do Batismo")

    def test_coordenador_nao_renomeia_a_propria_pastoral(self):
        response = self.cliente(self.coord).patch(f"{self.url}{self.cor.pk}/", {"nome": "Renomeada"}, format="json")
        self.assertProibido(response)
        self.cor.refresh_from_db()
        self.assertEqual(self.cor.nome, "Coroinhas")

    def test_coordenador_e_paroco_continuam_consultando(self):
        self.assertStatus(self.cliente(self.coord).get(f"{self.url}{self.cor.pk}/"), 200)
        self.assertProibido(self.cliente(self.coord).get(f"{self.url}{self.aco.pk}/"))
        self.assertEqual(len(self.cliente(self.padre).get(self.url).data), 2)

    def test_nome_duplicado_ignora_maiusculas(self):
        response = self.cliente(self.admin).post(self.url, {"nome": "  coroinhas "}, format="json")
        self.assertStatus(response, 400)
        response = self.cliente(self.admin).patch(f"{self.url}{self.aco.pk}/", {"nome": "COROINHAS"}, format="json")
        self.assertStatus(response, 400)

    def test_lista_conta_membros_e_funcoes_ativas(self):
        f.membro("Ana", self.cor)
        f.membro("Bia", self.cor, ativo=False)
        FuncaoPastoral.objects.create(pastoral=self.cor, nome="Turíbulo")
        FuncaoPastoral.objects.create(pastoral=self.cor, nome="Naveta")
        FuncaoPastoral.objects.create(pastoral=self.cor, nome="Antiga", ativa=False)
        dados = {p["id"]: p for p in self.cliente(self.admin).get(self.url).data}
        self.assertEqual((dados[self.cor.pk]["total_membros"], dados[self.cor.pk]["total_funcoes"]), (2, 2))
        self.assertEqual((dados[self.aco.pk]["total_membros"], dados[self.aco.pk]["total_funcoes"]), (0, 0))

    def test_versao_desatualizada_recusa_edicao(self):
        url = f"{self.url}{self.cor.pk}/"
        primeira = self.cliente(self.admin).patch(url, {"nome": "Coroinhas A", "version": 0}, format="json")
        self.assertStatus(primeira, 200)
        self.assertEqual(primeira.data["version"], 1)
        atrasada = self.cliente(self.admin).patch(url, {"nome": "Coroinhas B", "version": 0}, format="json")
        self.assertStatus(atrasada, 409)
        self.assertEqual(atrasada.data["code"], "conflito_versao")
        self.cor.refresh_from_db()
        self.assertEqual(self.cor.nome, "Coroinhas A")
        self.assertStatus(self.cliente(self.admin).patch(url, {"nome": "X", "version": "abc"}, format="json"), 400)

    def test_exclusao_leva_funcoes_sem_historico(self):
        pastoral = f.pastoral("Pastoral nova")
        FuncaoPastoral.objects.create(pastoral=pastoral, nome="Leitor")
        self.assertStatus(self.cliente(self.admin).delete(f"{self.url}{pastoral.pk}/"), 204)
        self.assertFalse(FuncaoPastoral.objects.filter(pastoral_id=pastoral.pk).exists())

    def test_nao_exclui_pastoral_com_funcao_usada_em_escala(self):
        # Membro que serviu com a função e depois mudou de pastoral: a escala antiga ainda aponta para ela.
        antiga = f.pastoral("Pastoral antiga")
        funcao = FuncaoPastoral.objects.create(pastoral=antiga, nome="Cruciferário")
        membro = f.membro("Caio", self.cor)
        missa = f.missa(f.calendario(status="HOMOLOGADO"), f.quando(2026, 11, 5))
        Escalacao.objects.create(missa=missa, membro=membro, funcao=funcao)
        response = self.cliente(self.admin).delete(f"{self.url}{antiga.pk}/")
        self.assertStatus(response, 409)
        self.assertEqual(response.data["code"], "pastoral_com_historico")
        self.assertTrue(FuncaoPastoral.objects.filter(pk=funcao.pk).exists())
