"""Nomeações limitadas por pastoral e retiradas que preservam acessos de outra origem."""

from datetime import date

from django.core import mail
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from administrativo.models import ConfiguracaoCoordenacao, GrupoModelo, Membro, NomeacaoCoordenacao, Pastoral, Pessoa, Usuario
from administrativo.serializers import UsuarioLogadoSerializer
from administrativo.services.acessos import configuracao_efetiva, normalizar, substituir
from tests import fabricas as f
from tests.base import issue


@issue("coordenacoes")
@override_settings(MFA_EMAIL=False, EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
class CoordenacoesTest(TestCase):
    def setUp(self):
        self.a = Pastoral.objects.create(nome="Pastoral A")
        self.b = Pastoral.objects.create(nome="Pastoral B")
        self.raiz_membro = self.membro("Raiz", self.a)
        self.raiz = Usuario.objects.create_superuser("raiz@example.test", self.raiz_membro, "Senha-Ficticia-2026!")
        self.operador_membro = self.membro("Operador", self.a)
        self.operador = Usuario.objects.create_user("operador@example.test", self.operador_membro, "Senha-Ficticia-2026!")
        self.alvo = self.membro("Alvo", self.a)
        self.outro = self.membro("Outra pastoral", self.b)
        substituir(self.operador, self.concessoes("coordenacoes.gerenciar", self.a.pk))
        self.grupo = GrupoModelo.objects.create(nome="Modelo fictício de coordenação")
        substituir(self.grupo, self.concessoes("membros.editar", self.a.pk))
        self.politica = ConfiguracaoCoordenacao.objects.get(geral=True)
        self.politica.modelos.add(self.grupo)
        self.api = APIClient()
        self.api.force_authenticate(self.operador)

    def membro(self, nome, pastoral):
        return Membro.objects.create(nome_completo=nome, data_nascimento=date(1990, 1, 1), telefone="11900000000",
                                     pastoral=pastoral, ativo=True, status_aprovacao="APROVADO")

    def concessoes(self, codigo, pastoral):
        from administrativo.catalogo_acessos import CATALOGO

        return [{"codigo": c, "permitido": True,
                 "pastorais": [pastoral] if CATALOGO[c]["alcance"] == "POR_PASTORAL" else []}
                for c in dict.fromkeys(["pastorais.consultar", "membros.consultar", codigo])]

    def escolha(self, membro=None, grupo=None):
        membro = membro or self.alvo
        return {"membro_id": membro.pk, "grupo_id": (grupo or self.grupo).pk,
                "email": "alvo@example.test"}

    def nomear(self, dados=None):
        dados = dados or self.escolha()
        previa = self.api.post("/api/coordenacoes/previa/", dados, format="json")
        self.assertEqual(previa.status_code, 200, previa.data)
        return self.api.post("/api/coordenacoes/nomear/", {**dados, "previa": previa.data["previa"]}, format="json")

    def test_pessoa_oculta_nao_aparece_na_gestao_simplificada(self):
        oculta = Pessoa.objects.create(nome_completo="Pessoa oculta", data_nascimento=date(1990, 1, 1))
        conta = Usuario.objects.create_user("oculta@example.test", oculta, "Senha-Ficticia-2026!")
        substituir(conta, [{"codigo": c, "permitido": True, "pastorais": []}
                           for c in ("acessos.consultar", "acessos.gerenciar", "membros.ocultar")])
        visivel = Pessoa.objects.create(nome_completo="Pessoa visível", data_nascimento=date(1990, 1, 1))
        ids = [p["id"] for p in self.api.get("/api/coordenacoes/").data["pessoas"]]
        self.assertIn(visivel.pk, ids)
        self.assertNotIn(oculta.pk, ids)
        previa = self.api.post("/api/coordenacoes/previa/", {"pessoa_id": oculta.pk, "grupo_id": self.grupo.pk,
                                                              "email": "oculta@example.test"}, format="json")
        self.assertEqual(previa.status_code, 404)

    def test_operador_ve_somente_pastoral_e_nao_administra_acessos(self):
        resposta = self.api.get("/api/coordenacoes/")
        self.assertEqual(resposta.status_code, 200, resposta.data)
        self.assertFalse(resposta.data["pode_configurar"])
        self.assertEqual(resposta.data["configuracoes"][0]["pastoral_id"], None)
        self.assertNotIn(self.raiz_membro.pk, [m["id"] for m in resposta.data["membros"]])
        # Gestão simplificada só lista membros das pastorais que o operador pode consultar.
        self.assertNotIn(self.outro.pk, [m["id"] for m in resposta.data["membros"]])
        self.assertIn(self.alvo.pk, [m["id"] for m in resposta.data["membros"]])
        self.assertEqual(self.api.get("/api/usuarios/").status_code, 403)
        self.assertEqual(self.api.put("/api/coordenacoes/configuracao/",
                                     {"version": 0, "grupos": [self.grupo.pk]}, format="json").status_code, 403)

    def test_nomear_cria_conta_sem_senha_envia_link_apos_commit_e_nao_cria_acesso_direto(self):
        with self.captureOnCommitCallbacks(execute=True):
            resposta = self.nomear()
        self.assertEqual(resposta.status_code, 200, resposta.data)
        usuario = Usuario.objects.get(pessoa_id=self.alvo.pk)
        self.assertFalse(usuario.has_usable_password())
        self.assertFalse(usuario.concessoes.exists())
        self.assertTrue(usuario.pode("membros.editar", self.a.pk))
        self.assertFalse(usuario.pode("membros.editar", self.b.pk))
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn("/definir-senha", mail.outbox[0].body)
        self.assertEqual(mail.outbox[0].to, ["alvo@example.test"])

    def test_retirar_preserva_conta_e_concessoes_diretas_inclusive_edicoes_posteriores(self):
        usuario = Usuario.objects.create_user("alvo@example.test", self.alvo)
        substituir(usuario, self.concessoes("membros.enviar_aviso", self.b.pk))
        self.assertEqual(self.nomear().status_code, 200)
        # O administrador muda os acessos diretos enquanto a nomeação está ativa.
        substituir(usuario, self.concessoes("membros.reativar", self.b.pk))
        self.assertTrue(usuario.pode("membros.editar", self.a.pk))
        self.assertTrue(usuario.pode("membros.reativar", self.b.pk))
        nomeacao = NomeacaoCoordenacao.objects.get(usuario=usuario)
        resposta = self.api.post(f"/api/coordenacoes/{nomeacao.pk}/retirar/", {"version": nomeacao.version}, format="json")
        self.assertEqual(resposta.status_code, 200, resposta.data)
        usuario.refresh_from_db()
        self.assertTrue(usuario.conta_ativa)
        self.assertFalse(usuario.pode("membros.editar", self.a.pk))
        self.assertTrue(usuario.pode("membros.reativar", self.b.pk))

    def test_reaplicar_substitui_somente_nomeacao_na_pastoral_e_nao_herda_edicoes(self):
        self.assertEqual(self.nomear().status_code, 200)
        usuario = Usuario.objects.get(pessoa_id=self.alvo.pk)
        substituir(self.grupo, self.concessoes("membros.enviar_aviso", self.a.pk))
        self.assertTrue(usuario.pode("membros.editar", self.a.pk))
        self.assertFalse(usuario.pode("membros.enviar_aviso", self.a.pk))
        self.assertEqual(self.nomear().status_code, 200)
        self.assertEqual(NomeacaoCoordenacao.objects.filter(usuario=usuario).count(), 1)
        self.assertFalse(usuario.pode("membros.editar", self.a.pk))
        self.assertTrue(usuario.pode("membros.enviar_aviso", self.a.pk))

    def test_global_autorizada_preserva_consultas_amplas_e_edicao_local(self):
        dados = self.concessoes("membros.editar", self.a.pk)
        dados[0] = {"codigo": "pastorais.consultar", "permitido": True, "todas_pastorais": True}
        dados += [{"codigo": "calendario.consultar", "permitido": True},
                  {"codigo": "calendario.homologar", "permitido": True}]
        substituir(self.grupo, dados)
        self.assertEqual(self.nomear().status_code, 200)
        usuario = Usuario.objects.get(pessoa_id=self.alvo.pk)
        self.assertTrue(usuario.pode("calendario.homologar"))
        self.assertTrue(usuario.pode("pastorais.consultar", self.b.pk))
        self.assertFalse(usuario.pode("membros.editar", self.b.pk))

    def test_nao_aceita_modelo_nao_autorizado_nem_outro_alcance_nem_raiz(self):
        outro = GrupoModelo.objects.create(nome="Não autorizado")
        self.assertEqual(self.api.post("/api/coordenacoes/previa/", self.escolha(grupo=outro), format="json").status_code, 403)
        self.assertEqual(self.api.post("/api/coordenacoes/previa/", self.escolha(membro=self.outro), format="json").status_code, 404)
        self.assertEqual(self.api.post("/api/coordenacoes/previa/", self.escolha(membro=self.raiz_membro), format="json").status_code, 403)
        self.assertFalse(NomeacaoCoordenacao.objects.exists())

    def test_bloqueia_modelo_com_gestao_inclusive_se_editado_depois_da_autorizacao(self):
        substituir(self.grupo, [{"codigo": "acessos.consultar", "permitido": True},
                                {"codigo": "acessos.gerenciar", "permitido": True}])
        self.assertEqual(self.api.post("/api/coordenacoes/previa/", self.escolha(), format="json").status_code, 400)
        self.api.force_authenticate(self.raiz)
        self.assertEqual(self.api.put("/api/coordenacoes/configuracao/",
                                     {"version": 0, "grupos": [self.grupo.pk]}, format="json").status_code, 400)

    def test_previa_invalidada_por_mudanca_no_modelo_sem_criar_conta(self):
        escolha = self.escolha()
        previa = self.api.post("/api/coordenacoes/previa/", escolha, format="json")
        self.grupo.nome = "Modelo alterado"
        self.grupo.save()
        resposta = self.api.post("/api/coordenacoes/nomear/", {**escolha, "previa": previa.data["previa"]}, format="json")
        self.assertEqual(resposta.status_code, 409)
        self.assertFalse(Usuario.objects.filter(pessoa_id=self.alvo.pk).exists())

    def test_revogacao_imediata_na_identidade_e_autorizacao_com_token_anterior(self):
        self.assertEqual(self.nomear().status_code, 200)
        usuario = Usuario.objects.get(pessoa_id=self.alvo.pk)
        token = str(f.refresh_sessao(usuario).access_token)
        cliente = APIClient()
        cliente.credentials(HTTP_AUTHORIZATION="Bearer " + token)
        self.assertEqual(cliente.get("/api/membros/").status_code, 200)
        self.assertTrue(any(c["codigo"] == "membros.editar" for c in UsuarioLogadoSerializer(usuario).data["permissoes"]))
        nomeacao = NomeacaoCoordenacao.objects.get(usuario=usuario)
        self.api.post(f"/api/coordenacoes/{nomeacao.pk}/retirar/", {"version": nomeacao.version}, format="json")
        self.assertEqual(cliente.get("/api/membros/").status_code, 403)
        self.assertEqual(configuracao_efetiva(usuario), [])

    def test_sem_permissao_nao_lista_e_conta_desativada_nao_recebe_nomeacao(self):
        usuario = Usuario.objects.create_user("alvo@example.test", self.alvo, conta_ativa=False)
        self.assertEqual(self.api.post("/api/coordenacoes/previa/", self.escolha(), format="json").status_code, 403)
        self.api.force_authenticate(usuario)
        self.assertIn(self.api.get("/api/coordenacoes/").status_code, [401, 403])

    def test_admin_autoriza_varios_modelos_e_configuracao_tem_conflito_de_versao(self):
        outro = GrupoModelo.objects.create(nome="Segundo modelo autorizado")
        self.api.force_authenticate(self.raiz)
        url = "/api/coordenacoes/configuracao/"
        resposta = self.api.put(url, {"version": 0, "grupos": [self.grupo.pk, outro.pk]}, format="json")
        self.assertEqual(resposta.status_code, 200, resposta.data)
        self.assertEqual(resposta.data["version"], 1)
        self.assertEqual(set(ConfiguracaoCoordenacao.objects.get(geral=True).modelos.values_list("pk", flat=True)),
                         {self.grupo.pk, outro.pk})
        self.assertEqual(self.api.put(url, {"version": 0, "grupos": []}, format="json").status_code, 409)

    def test_retirar_uma_origem_preserva_outra_nomeacao(self):
        self.assertEqual(self.nomear().status_code, 200)
        usuario = Usuario.objects.get(pessoa_id=self.alvo.pk)
        outra = NomeacaoCoordenacao.objects.create(
            usuario=usuario, pastoral=self.b, modelo=self.grupo, modelo_nome=self.grupo.nome,
            permissoes=normalizar(self.concessoes("membros.editar", self.b.pk)),
        )
        primeira = NomeacaoCoordenacao.objects.get(usuario=usuario, pastoral__isnull=True)
        resposta = self.api.post(f"/api/coordenacoes/{primeira.pk}/retirar/", {"version": primeira.version}, format="json")
        self.assertEqual(resposta.status_code, 200, resposta.data)
        self.assertFalse(usuario.pode("membros.editar", self.a.pk))
        self.assertTrue(usuario.pode("membros.editar", self.b.pk))
        self.assertTrue(NomeacaoCoordenacao.objects.filter(pk=outra.pk).exists())

    def test_pessoa_sem_membro_pode_receber_acesso_sem_virar_membro(self):
        pessoa = Pessoa.objects.create(nome_completo="Secretária fictícia", data_nascimento=date(1985, 1, 1))
        resposta = self.api.get("/api/coordenacoes/")
        self.assertIn(pessoa.pk, [p["id"] for p in resposta.data["pessoas"]])
        self.assertNotIn(pessoa.pk, [p["id"] for p in resposta.data["membros"]])
        dados = {"pessoa_id": pessoa.pk, "grupo_id": self.grupo.pk,
                 "email": "secretaria@example.test"}
        self.assertEqual(self.nomear(dados).status_code, 200)
        usuario = Usuario.objects.get(pessoa=pessoa)
        self.assertTrue(usuario.pode("membros.editar", self.a.pk))
        self.assertFalse(usuario.pode("membros.editar", self.b.pk))
        self.assertFalse(Membro.objects.filter(pk=pessoa.pk).exists())

    def test_nova_pessoa_so_e_criada_apos_confirmacao_e_dados_assinados_nao_mudam(self):
        dados = {"pessoa": {"nome_completo": "Funcionário fictício", "data_nascimento": "1980-03-02"},
                 "grupo_id": self.grupo.pk, "email": "funcionario@example.test"}
        antes = Pessoa.objects.count()
        previa = self.api.post("/api/coordenacoes/previa/", dados, format="json")
        self.assertEqual(previa.status_code, 200, previa.data)
        self.assertEqual(Pessoa.objects.count(), antes)
        adulterado = {**dados, "pessoa": {**dados["pessoa"], "nome_completo": "Outro nome"},
                      "previa": previa.data["previa"]}
        self.assertEqual(self.api.post("/api/coordenacoes/nomear/", adulterado, format="json").status_code, 409)
        self.assertEqual(Pessoa.objects.count(), antes)
        with self.captureOnCommitCallbacks(execute=True):
            resposta = self.api.post("/api/coordenacoes/nomear/", {**dados, "previa": previa.data["previa"]}, format="json")
        self.assertEqual(resposta.status_code, 200, resposta.data)
        usuario = Usuario.objects.get(email=dados["email"])
        self.assertFalse(Membro.objects.filter(pk=usuario.pessoa_id).exists())
        self.assertFalse(usuario.has_usable_password())
        self.assertEqual(mail.outbox[-1].to, [dados["email"]])

    def test_pessoa_raiz_e_origens_ambiguas_sao_rejeitadas(self):
        dados = {"pessoa_id": self.raiz_membro.pk, "grupo_id": self.grupo.pk}
        self.assertEqual(self.api.post("/api/coordenacoes/previa/", dados, format="json").status_code, 403)
        dados = {**self.escolha(), "pessoa_id": self.alvo.pk}
        self.assertEqual(self.api.post("/api/coordenacoes/previa/", dados, format="json").status_code, 400)


    def test_modelo_liberado_preserva_alcance_fora_do_operador_e_todas_futuras(self):
        substituir(self.grupo, self.concessoes("membros.editar", self.b.pk))
        self.assertEqual(self.nomear().status_code, 200)
        usuario = Usuario.objects.get(pessoa_id=self.alvo.pk)
        self.assertTrue(usuario.pode("membros.editar", self.b.pk))
        self.assertFalse(usuario.pode("membros.editar", self.a.pk))
        substituir(self.grupo, [{"codigo": c, "permitido": True, "todas_pastorais": True}
                                for c in ["pastorais.consultar", "membros.consultar", "membros.editar"]])
        self.assertEqual(self.nomear().status_code, 200)
        futura = Pastoral.objects.create(nome="Pastoral futura fictícia")
        self.assertTrue(Usuario.objects.get(pk=usuario.pk).pode("membros.editar", futura.pk))

    def test_legado_rejeitado_e_modelo_removido_da_lista_invalida_previa(self):
        escolha = self.escolha()
        self.assertEqual(self.api.post("/api/coordenacoes/previa/", {**escolha, "pastoral_id": self.a.pk}, format="json").status_code, 400)
        previa = self.api.post("/api/coordenacoes/previa/", escolha, format="json").data
        self.politica.modelos.clear()
        resposta = self.api.post("/api/coordenacoes/nomear/", {**escolha, "previa": previa["previa"]}, format="json")
        self.assertEqual(resposta.status_code, 403)
        self.assertFalse(Usuario.objects.filter(pessoa_id=self.alvo.pk).exists())

    def test_alteracao_legada_por_id_preserva_outros_acessos_e_rejeita_outro_usuario(self):
        usuario = Usuario.objects.create_user("alvo@example.test", self.alvo)
        antiga = NomeacaoCoordenacao.objects.create(usuario=usuario, pastoral=self.a, modelo=self.grupo,
            modelo_nome=self.grupo.nome, permissoes=normalizar(self.concessoes("membros.editar", self.a.pk)))
        outra = NomeacaoCoordenacao.objects.create(usuario=usuario, pastoral=self.b, modelo=self.grupo,
            modelo_nome=self.grupo.nome, permissoes=normalizar(self.concessoes("membros.enviar_aviso", self.b.pk)))
        substituir(self.grupo, self.concessoes("membros.reativar", self.b.pk))
        self.assertEqual(self.nomear({**self.escolha(), "nomeacao_id": antiga.pk}).status_code, 200)
        self.assertTrue(NomeacaoCoordenacao.objects.filter(pk=outra.pk).exists())
        self.assertTrue(Usuario.objects.get(pk=usuario.pk).pode("membros.enviar_aviso", self.b.pk))
        # Pessoa visível ao operador (mesma pastoral), mas que não é a dona da concessão informada.
        terceiro = self.membro("Terceiro fictício", self.a)
        indevida = {**self.escolha(membro=terceiro), "nomeacao_id": antiga.pk}
        self.assertEqual(self.api.post("/api/coordenacoes/previa/", indevida, format="json").status_code, 400)

    def test_operador_nao_concede_nem_retira_acesso_de_si_mesmo(self):
        dados = {"membro_id": self.operador_membro.pk, "grupo_id": self.grupo.pk}
        self.assertEqual(self.api.post("/api/coordenacoes/previa/", dados, format="json").status_code, 403)
        nomeacao = NomeacaoCoordenacao.objects.create(
            usuario=self.operador, pastoral=None, modelo=self.grupo, modelo_nome=self.grupo.nome,
            permissoes=normalizar(self.concessoes("membros.editar", self.a.pk)),
        )
        resposta = self.api.post(f"/api/coordenacoes/{nomeacao.pk}/retirar/", {"version": nomeacao.version}, format="json")
        self.assertEqual(resposta.status_code, 403)
        self.assertTrue(NomeacaoCoordenacao.objects.filter(pk=nomeacao.pk).exists())

    def test_operador_com_consulta_ampla_ve_todas_as_pastorais(self):
        dados = self.concessoes("coordenacoes.gerenciar", self.a.pk)
        dados[1] = {"codigo": "membros.consultar", "permitido": True, "todas_pastorais": True}
        dados[0] = {"codigo": "pastorais.consultar", "permitido": True, "todas_pastorais": True}
        substituir(self.operador, dados)
        resposta = self.api.get("/api/coordenacoes/")
        self.assertIn(self.outro.pk, [m["id"] for m in resposta.data["membros"]])

    def test_acessos_de_membros_aparecem_na_conta(self):
        self.assertEqual(self.nomear().status_code, 200)
        usuario = Usuario.objects.get(pessoa_id=self.alvo.pk)
        admin = APIClient()
        admin.force_authenticate(self.raiz)
        detalhe = admin.get(f"/api/usuarios/{usuario.pk}/")
        self.assertEqual(detalhe.status_code, 200, detalhe.data)
        codigos = {item["codigo"] for item in detalhe.data["acessos_por_nomeacao"]}
        self.assertIn("membros.editar", codigos)

