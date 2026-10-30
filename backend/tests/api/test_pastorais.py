"""CRUD de pastorais."""

from django.utils import timezone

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
                {"id", "nome", "data_cadastro", "data_atualizacao", "version"},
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
        response = self.cliente(self.padre).patch(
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
