"""Filiação de Pessoa existente preserva identidade, conta e consentimento."""
from datetime import date

from django.test import override_settings
from django.utils import timezone

from administrativo.models import Membro, Permissao, PermissaoUsuario, Pessoa, Responsavel, Usuario
from tests.base import BaseAPITest, issue


@issue("s1-be-03")
@override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
class MembroPessoaExistenteTest(BaseAPITest):
    def setUp(self):
        super().setUp()
        self.pessoa = Pessoa.objects.create(nome_completo="Pessoa reutilizável fictícia", data_nascimento=date(1980, 1, 1),
            telefone="63999990000", data_consentimento_lgpd=timezone.now())
        raiz_pessoa = Pessoa.objects.create(nome_completo="Raiz fictícia", data_nascimento=date(1980, 1, 1))
        self.raiz = Usuario.objects.create_superuser("raiz-pessoa@example.test", raiz_pessoa, "Senha-Ficticia-2026!")
        self.api = self.cliente(self.padre)

    def corpo(self, pessoa=None):
        pessoa = pessoa or self.pessoa
        return {"pessoa_id": pessoa.pk, "pessoa_version": pessoa.version, "nome": pessoa.nome_completo,
            "data_nascimento": str(pessoa.data_nascimento), "telefone": pessoa.telefone, "pastoral_id": self.cor.pk}

    def test_preserva_pessoa_conta_consentimento_e_data_de_cadastro(self):
        conta = Usuario.objects.create_user("reutilizada@example.test", self.pessoa, "Senha-Ficticia-2026!")
        antes = Pessoa.objects.count()
        r = self.api.post("/api/membros/", self.corpo(), format="json")
        self.assertStatus(r, 201)
        self.assertEqual(r.data["id"], self.pessoa.pk)
        self.assertEqual(Pessoa.objects.count(), antes)
        membro = Membro.objects.get(pk=self.pessoa.pk)
        self.assertEqual(membro.data_consentimento_lgpd, self.pessoa.data_consentimento_lgpd)
        self.assertEqual(membro.data_cadastro, self.pessoa.data_cadastro)
        conta.refresh_from_db()
        self.assertEqual(conta.pessoa_id, membro.pk)
        self.assertEqual(membro.status_aprovacao, "APROVADO")

    def test_reutiliza_pessoa_depois_de_excluir_somente_a_conta(self):
        conta = Usuario.objects.create_user("excluida@example.test", self.pessoa, "Senha-Ficticia-2026!")
        conta.delete()
        self.assertStatus(self.api.post("/api/membros/", self.corpo(), format="json"), 201)
        self.assertEqual(Membro.objects.get(pk=self.pessoa.pk).nome_completo, self.pessoa.nome_completo)

    def ocultar(self, pessoa):
        conta = Usuario.objects.create_user("oculta@example.test", pessoa, "Senha-Ficticia-2026!")
        PermissaoUsuario.objects.create(usuario=conta, permissao=Permissao.objects.get(codigo="membros.ocultar"), permitido=True)

    def test_pessoa_oculta_nao_aparece_entre_as_disponiveis(self):
        self.ocultar(self.pessoa)
        ids = [p["id"] for p in self.api.get("/api/membros/pessoas-disponiveis/").data]
        self.assertNotIn(self.pessoa.pk, ids)
        self.assertStatus(self.api.get(f"/api/membros/pessoas-disponiveis/{self.pessoa.pk}/"), 404)

    def test_nao_cadastra_membro_com_pessoa_oculta_mesmo_por_requisicao(self):
        self.ocultar(self.pessoa)
        antes = Membro.objects.count()
        self.assertStatus(self.api.post("/api/membros/", self.corpo(), format="json"), 404)
        self.assertEqual(Membro.objects.count(), antes)
        self.assertFalse(Membro.objects.filter(pk=self.pessoa.pk).exists())

    def test_identidade_pode_ser_informada_so_por_id_e_versao(self):
        self.assertStatus(self.api.post("/api/membros/", {"pessoa_id": self.pessoa.pk,
            "pessoa_version": self.pessoa.version, "pastoral_id": self.cor.pk}, format="json"), 201)

    def test_completa_somente_telefone_ausente_sem_apagar_consentimento(self):
        self.pessoa.telefone = ""
        self.pessoa.save()
        dados = self.corpo()
        dados["telefone"] = "63999990001"
        self.assertStatus(self.api.post("/api/membros/", dados, format="json"), 201)
        self.pessoa.refresh_from_db()
        self.assertEqual(self.pessoa.telefone, "63999990001")
        self.assertIsNotNone(self.pessoa.data_consentimento_lgpd)

    def test_listagem_minima_e_detalhe_sem_expor_raiz(self):
        r = self.api.get("/api/membros/pessoas-disponiveis/")
        self.assertStatus(r, 200)
        self.assertTrue(all(set(p) == {"id", "nome_completo"} for p in r.data))
        self.assertIn(self.pessoa.pk, [p["id"] for p in r.data])
        self.assertStatus(self.api.get(f"/api/membros/pessoas-disponiveis/{self.pessoa.pk}/"), 200)
        self.assertStatus(self.api.get(f"/api/membros/pessoas-disponiveis/{self.raiz.pessoa_id}/"), 404)

    def test_versao_alterada_impede_sobrescrita(self):
        dados = self.corpo()
        self.pessoa.nome_completo = "Pessoa alterada"
        self.pessoa.save()
        self.assertStatus(self.api.post("/api/membros/", dados, format="json"), 409)
        self.assertFalse(Membro.objects.filter(pk=self.pessoa.pk).exists())

    def test_recusa_alteracao_dos_dados_e_repeticao_de_filiacao(self):
        dados = self.corpo()
        dados["nome"] = "Outro nome"
        self.assertStatus(self.api.post("/api/membros/", dados, format="json"), 400)
        dados = self.corpo()
        self.assertStatus(self.api.post("/api/membros/", dados, format="json"), 201)
        self.assertStatus(self.api.post("/api/membros/", dados, format="json"), 404)

    def test_sem_gestao_de_pessoas_recusa_reutilizar_mas_preserva_cadastro_novo(self):
        c = self.cliente(self.coord)
        self.assertStatus(c.get("/api/membros/pessoas-disponiveis/"), 403)
        self.assertStatus(c.post("/api/membros/", self.corpo(), format="json"), 403)
        dados = self.corpo()
        dados.pop("pessoa_id")
        dados.pop("pessoa_version")
        self.assertStatus(c.post("/api/membros/", dados, format="json"), 201)

    def test_recusa_inativa_anonimizada_e_raiz(self):
        for campo in ("ativo", "anonimizado"):
            setattr(self.pessoa, campo, campo == "anonimizado")
            self.pessoa.save()
            self.assertStatus(self.api.post("/api/membros/", self.corpo(), format="json"), 404)
            setattr(self.pessoa, campo, campo == "ativo")
        self.assertStatus(self.api.post("/api/membros/", self.corpo(self.raiz.pessoa), format="json"), 404)

    def test_menor_exige_responsavel_e_telefone_vazio_pode_ser_completado(self):
        self.pessoa.data_nascimento = date(timezone.now().year - 10, 1, 1)
        self.pessoa.save()
        self.assertStatus(self.api.post("/api/membros/", self.corpo(), format="json"), 400)
        dados = self.corpo()
        dados["responsavel"] = {"nome": "Responsável Fictício", "data_nascimento": "1980-01-01", "telefone": "63999990001"}
        self.assertStatus(self.api.post("/api/membros/", dados, format="json"), 201)

    def test_nao_divulga_responsavel_de_membro_fora_do_alcance(self):
        responsavel = Responsavel.objects.create(nome_completo="Responsável de outra pastoral", data_nascimento=date(1980, 1, 1),
            telefone="63999990000")
        Membro.objects.create(nome_completo="Menor fictício", data_nascimento=date(2015, 1, 1), pastoral=self.aco,
            responsavel=responsavel)
        PermissaoUsuario.objects.create(usuario=self.coord, permissao=Permissao.objects.get(codigo="acessos.gerenciar"), permitido=True)
        c = self.cliente(Usuario.objects.get(pk=self.coord.pk))
        r = c.get("/api/membros/pessoas-disponiveis/")
        self.assertStatus(r, 200)
        self.assertNotIn(responsavel.pk, [p["id"] for p in r.data])
        self.assertStatus(c.get(f"/api/membros/pessoas-disponiveis/{responsavel.pk}/"), 404)
