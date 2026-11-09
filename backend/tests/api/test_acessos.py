"""Contrato e fronteiras de confiança da gestão de contas e modelos copiados."""

from datetime import date
from unittest.mock import patch

from django.db import IntegrityError, transaction
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from administrativo.catalogo_acessos import CATALOGO, DEPENDENCIAS
from administrativo.models import GrupoModelo, Membro, Pastoral, Permissao, PermissaoUsuario, Pessoa, Responsavel, Usuario
from administrativo.services.acessos import normalizar, substituir
from tests import fabricas as f
from tests.base import issue


@issue("acessos")
@override_settings(MFA_EMAIL=False, EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
class AcessosTest(TestCase):
    def setUp(self):
        from django.core.cache import cache

        cache.clear()
        self.api = APIClient()
        self.raiz = self.conta("raiz", raiz=True)
        self.gestor = self.conta("gestor")
        self.alvo = self.conta("alvo")
        self.a = Pastoral.objects.create(nome="Pastoral A")
        self.b = Pastoral.objects.create(nome="Pastoral B")
        self.conceder(self.gestor, "acessos.gerenciar")
        self.api.force_authenticate(self.gestor)

    def conta(self, nome, raiz=False):
        p = Pessoa.objects.create(nome_completo=nome, data_nascimento=date(1980, 1, 1))
        return Usuario.objects.create_user(f"{nome}@example.test", p, "Senha-Ficticia-2026!", is_superuser=raiz)

    def conceder(self, usuario, codigo, ids=None):
        for dep in DEPENDENCIAS.get(codigo, []):
            self.conceder(usuario, dep, ids)
        p = Permissao.objects.get(codigo=codigo)
        grant, _ = PermissaoUsuario.objects.update_or_create(
            usuario=usuario, permissao=p, defaults={"permitido": True, "todas_pastorais": p.alcance == "POR_PASTORAL" and ids is None}
        )
        grant.pastorais.set(ids or [])

    def membro(self, pastoral):
        return Membro.objects.create(
            nome_completo="Pessoa fictícia",
            data_nascimento=date(2000, 1, 1),
            telefone="11900000000",
            pastoral=pastoral,
            status_aprovacao="APROVADO",
        )

    def test_gestao_nao_concede_outras_acoes(self):
        self.assertEqual(self.api.get("/api/usuarios/").status_code, 200)
        self.assertEqual(self.api.get("/api/membros/").status_code, 403)

    def test_raiz_oculta_e_protegida_por_id_em_todas_as_operacoes(self):
        self.assertNotIn(self.raiz.pk, [u["id"] for u in self.api.get("/api/usuarios/").data])
        url = f"/api/usuarios/{self.raiz.pk}/"
        self.assertEqual(self.api.get(url).status_code, 404)
        self.assertEqual(self.api.patch(url, {"email": "outro@example.test", "version": 0}, format="json").status_code, 404)
        self.assertEqual(self.api.delete(url, {"version": 0}, format="json").status_code, 404)
        self.assertEqual(self.api.post(url + "atividade/", {"conta_ativa": False, "version": 0}, format="json").status_code, 404)

    def test_raiz_e_unica_no_banco_e_permite_acoes_sem_concessoes(self):
        self.assertFalse(self.raiz.concessoes.exists())
        self.assertTrue(all(self.raiz.pode(c, self.a.pk) for c in CATALOGO))
        with self.assertRaises(IntegrityError), transaction.atomic():
            self.conta("segunda-raiz", raiz=True)

    def test_permissao_futura_negada_em_comum_e_liberada_na_raiz(self):
        with patch.dict(CATALOGO, {"futura.acao": {"alcance": "SEM_PASTORAL", "nome": "Futura"}}):
            self.assertTrue(self.raiz.pode("futura.acao"))
            self.assertFalse(self.gestor.pode("futura.acao"))

    def test_cria_conta_sem_membro_e_link_de_senha_sem_senha_do_gestor(self):
        body = {"email": "nova@example.test", "pessoa": {"nome_completo": "Pessoa Nova", "data_nascimento": "1980-01-01"}, "permissoes": []}
        with self.captureOnCommitCallbacks(execute=True):
            r = self.api.post("/api/usuarios/", body, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        u = Usuario.objects.get(pk=r.data["id"])
        self.assertFalse(u.has_usable_password())
        self.assertFalse(Membro.objects.filter(pk=u.pessoa_id).exists())
        from django.core import mail

        self.assertIn("definir-senha", mail.outbox[-1].body)
        self.assertNotIn("password", r.data)

    def test_conta_com_ocultar_permitido_continua_na_gestao_de_usuarios(self):
        self.conceder(self.alvo, "membros.ocultar")
        self.assertIn(self.alvo.pk, [u["id"] for u in self.api.get("/api/usuarios/").data])

    def test_nao_concede_ocultar_a_quem_ja_e_membro(self):
        membro = self.membro(self.a)
        conta = Usuario.objects.create_user("membro@example.test", Pessoa.objects.get(pk=membro.pk), "Senha-Ficticia-2026!")
        permissoes = [{"codigo": c, "permitido": True} for c in ("acessos.consultar", "acessos.gerenciar", "membros.ocultar")]
        r = self.api.patch(f"/api/usuarios/{conta.pk}/", {"version": conta.version, "permissoes": permissoes}, format="json")
        self.assertEqual(r.status_code, 400, r.data)
        self.assertFalse(conta.concessoes.filter(permissao__codigo="membros.ocultar").exists())

    def test_pessoa_existente_e_preservada_e_nao_recebe_segunda_conta(self):
        body = {"email": "duplicado@example.test", "pessoa_id": self.alvo.pessoa_id}
        self.assertEqual(self.api.post("/api/usuarios/", body, format="json").status_code, 400)

    def test_autoexclusao_e_autodesativacao_proibidas(self):
        url = f"/api/usuarios/{self.gestor.pk}/"
        self.assertEqual(self.api.delete(url, {"version": 0}, format="json").status_code, 403)
        self.assertEqual(self.api.post(url + "atividade/", {"version": 0, "conta_ativa": False}, format="json").status_code, 403)

    def test_retirar_propria_gestao_pede_confirmacao_e_revoga_com_jwt_aberto(self):
        access = str(f.refresh_sessao(self.gestor).access_token)
        self.api.force_authenticate(user=None)
        self.api.credentials(HTTP_AUTHORIZATION="Bearer " + access)
        url = f"/api/usuarios/{self.gestor.pk}/"
        body = {"version": 0, "permissoes": []}
        self.assertEqual(self.api.patch(url, body, format="json").status_code, 400)
        body["confirmar_perda_gestao"] = True
        self.assertEqual(self.api.patch(url, body, format="json").status_code, 200)
        self.assertEqual(self.api.get("/api/usuarios/").status_code, 403)

    def test_desativacao_revoga_token_anterior_e_preserva_pessoa(self):
        access = str(f.refresh_sessao(self.alvo).access_token)
        r = self.api.post(f"/api/usuarios/{self.alvo.pk}/atividade/", {"version": 0, "conta_ativa": False}, format="json")
        self.assertEqual(r.status_code, 200, r.data)
        self.api.force_authenticate(user=None)
        self.api.credentials(HTTP_AUTHORIZATION="Bearer " + access)
        self.assertEqual(self.api.get("/api/auth/me/").status_code, 401)
        self.assertTrue(Pessoa.objects.filter(pk=self.alvo.pessoa_id).exists())

    def test_excluir_conta_preserva_pessoa(self):
        r = self.api.delete(f"/api/usuarios/{self.alvo.pk}/", {"version": 0}, format="json")
        self.assertEqual(r.status_code, 204)
        self.assertTrue(Pessoa.objects.filter(pk=self.alvo.pessoa_id).exists())

    def test_membro_inativo_nao_desativa_conta(self):
        self.alvo.pessoa.ativo = False
        self.alvo.pessoa.save()
        self.alvo.refresh_from_db()
        self.assertTrue(self.alvo.is_active)

    def test_consulta_e_edicao_tem_alcances_distintos_inclusive_destino(self):
        self.conceder(self.alvo, "membros.editar", [self.a.pk])
        self.conceder(self.alvo, "membros.consultar", [self.a.pk, self.b.pk])
        mb = self.membro(self.b)
        self.api.force_authenticate(self.alvo)
        self.assertEqual(self.api.get(f"/api/membros/{mb.pk}/").status_code, 200)
        self.assertEqual(self.api.put(f"/api/membros/{mb.pk}/", {}, format="json").status_code, 403)
        ma = self.membro(self.a)
        body = {"nome": "Fictício", "data_nascimento": "2000-01-01", "telefone": "11900000000", "pastoral_id": self.b.pk}
        self.assertEqual(self.api.put(f"/api/membros/{ma.pk}/", body, format="json").status_code, 403)

    def test_filtro_explicitamente_fora_do_alcance_retorna_403(self):
        self.conceder(self.alvo, "membros.consultar", [self.a.pk])
        self.api.force_authenticate(self.alvo)
        self.assertEqual(self.api.get(f"/api/membros/?pastoral_id={self.b.pk}").status_code, 403)

    def test_todas_inclui_futuras_e_lista_nominal_nao(self):
        self.conceder(self.alvo, "membros.consultar", [self.a.pk, self.b.pk])
        nova = Pastoral.objects.create(nome="Pastoral futura")
        self.assertFalse(self.alvo.pode("membros.consultar", nova.pk))
        self.conceder(self.alvo, "membros.consultar")
        self.assertTrue(self.alvo.pode("membros.consultar", nova.pk))

    def test_dependencia_e_alcance_obrigatorio_validados(self):
        with self.assertRaises(Exception) as erro:
            normalizar([{"codigo": "membros.editar", "permitido": True, "pastorais": [self.a.pk]}])
        self.assertIn("exige", str(erro.exception))
        with self.assertRaises(Exception):
            normalizar([{"codigo": "membros.consultar", "permitido": True}])

    def test_modelos_sem_heranca_e_aplicacao_com_previa(self):
        grupo = GrupoModelo.objects.create(nome="Modelo fictício")
        self.conceder(self.alvo, "membros.consultar", [self.a.pk])
        substituir(grupo, [{"codigo": "acessos.consultar", "permitido": True},
                           {"codigo": "acessos.gerenciar", "permitido": True}])
        url = f"/api/usuarios/{self.alvo.pk}/aplicar-grupo/"
        previa = self.api.post(url, {"grupo_id": grupo.pk}, format="json")
        self.assertEqual(previa.status_code, 200)
        self.assertFalse(self.alvo.pode("acessos.gerenciar"))
        r = self.api.post(url, {"grupo_id": grupo.pk, "previa": previa.data["previa"]}, format="json")
        self.assertEqual(r.status_code, 200, r.data)
        self.assertEqual(r.data["ultimo_modelo_id"], grupo.pk)
        self.assertTrue(self.alvo.pode("acessos.gerenciar"))
        self.assertFalse(self.alvo.pode("membros.consultar"))
        substituir(grupo, [])
        grupo.nome = "Modelo renomeado"
        grupo.save()
        self.alvo.refresh_from_db()
        self.assertEqual(self.alvo.ultimo_modelo_id, grupo.pk)
        grupo.delete()
        self.assertTrue(self.alvo.pode("acessos.gerenciar"))
        self.alvo.refresh_from_db()
        self.assertIsNone(self.alvo.ultimo_modelo_id)
        self.assertEqual(self.alvo.ultimo_modelo_nome, "Modelo fictício")

    def test_ultimo_modelo_muda_por_id_sem_somar_aplicacoes(self):
        modelos = [GrupoModelo.objects.create(nome=nome) for nome in ["Primeiro modelo", "Segundo modelo"]]
        url = f"/api/usuarios/{self.alvo.pk}/aplicar-grupo/"
        for grupo in [modelos[0], modelos[0], modelos[1]]:
            previa = self.api.post(url, {"grupo_id": grupo.pk}, format="json")
            resposta = self.api.post(url, {"grupo_id": grupo.pk, "previa": previa.data["previa"]}, format="json")
            self.assertEqual(resposta.status_code, 200, resposta.data)
        self.assertEqual(Usuario.objects.filter(ultimo_modelo=modelos[0]).count(), 0)
        self.assertEqual(Usuario.objects.filter(ultimo_modelo=modelos[1]).count(), 1)

    def test_migracao_nao_confunde_modelo_recriado_com_aplicacao_antiga(self):
        from datetime import timedelta
        from importlib import import_module
        from types import SimpleNamespace

        from django.apps import apps
        from django.utils import timezone

        grupo = GrupoModelo.objects.create(nome="Modelo compatível")
        Usuario.objects.filter(pk=self.alvo.pk).update(
            ultimo_modelo_nome=grupo.nome, ultimo_modelo_aplicado_em=timezone.now()
        )
        Usuario.objects.filter(pk=self.gestor.pk).update(
            ultimo_modelo_nome=grupo.nome, ultimo_modelo_aplicado_em=grupo.data_cadastro - timedelta(days=1)
        )
        migracao = import_module("administrativo.migrations.0019_usuario_ultimo_modelo")
        migracao.vincular_ultimos_modelos(apps, SimpleNamespace(connection=SimpleNamespace(alias="default")))
        self.alvo.refresh_from_db()
        self.gestor.refresh_from_db()
        self.assertEqual(self.alvo.ultimo_modelo_id, grupo.pk)
        self.assertIsNone(self.gestor.ultimo_modelo_id)

    def test_previa_concorrente_nao_aplica_configuracao_diferente(self):
        g = GrupoModelo.objects.create(nome="Modelo")
        url = f"/api/usuarios/{self.alvo.pk}/aplicar-grupo/"
        p = self.api.post(url, {"grupo_id": g.pk}, format="json").data
        g.nome = "Alterado"
        g.save()
        self.assertEqual(self.api.post(url, {"grupo_id": g.pk, "previa": p["previa"]}, format="json").status_code, 409)

    def test_formulario_antigo_nao_sobrescreve_permissoes(self):
        self.alvo.save()
        r = self.api.patch(f"/api/usuarios/{self.alvo.pk}/", {"version": 0, "permissoes": []}, format="json")
        self.assertEqual(r.status_code, 409)

    def test_sem_grupos_iniciais_e_catalogo_sem_raiz_em_pessoas(self):
        self.assertEqual(GrupoModelo.objects.count(), 0)
        r = self.api.get("/api/acessos/catalogo/")
        self.assertEqual(len(r.data["permissoes"]), len(CATALOGO))
        self.assertNotIn(self.raiz.pessoa_id, [p["id"] for p in r.data["pessoas"]])


    def test_criacao_com_modelo_copia_acessos_e_registra_origem_atomicamente(self):
        grupo = GrupoModelo.objects.create(nome="Modelo inicial fictício")
        substituir(grupo, [
            {"codigo": codigo, "permitido": True, "todas_pastorais": True, "pastorais": []}
            for codigo in ["pastorais.consultar", "membros.consultar"]
        ])
        body = {"email": "modelo-novo@example.test", "grupo_id": grupo.pk,
                "pessoa": {"nome_completo": "Pessoa do modelo", "data_nascimento": "1980-01-01"}}
        with patch("administrativo.acessos_views.enviar_boas_vindas_usuario") as convite:
            with self.captureOnCommitCallbacks(execute=True):
                resposta = self.api.post("/api/usuarios/", body, format="json")
            self.assertEqual(resposta.status_code, 201, resposta.data)
            convite.assert_called_once()
        usuario = Usuario.objects.get(pk=resposta.data["id"])
        self.assertEqual(usuario.ultimo_modelo_id, grupo.pk)
        self.assertTrue(usuario.pode("membros.consultar", self.a.pk))
        substituir(grupo, [])
        self.assertTrue(Usuario.objects.get(pk=usuario.pk).pode("membros.consultar", self.a.pk))
        quantidade = Pessoa.objects.count()
        body["email"] = "invalido-modelo@example.test"
        body["grupo_id"] = 99999999
        self.assertEqual(self.api.post("/api/usuarios/", body, format="json").status_code, 404)
        self.assertEqual(Pessoa.objects.count(), quantidade)
        body["grupo_id"] = grupo.pk
        body["permissoes"] = []
        self.assertEqual(self.api.post("/api/usuarios/", body, format="json").status_code, 400)
        self.assertEqual(Pessoa.objects.count(), quantidade)


    def test_edicao_dados_pessoais_preserva_vinculo_e_concorrencia(self):
        detalhe = self.api.get(f"/api/usuarios/{self.alvo.pk}/").data
        self.assertIn("pessoa_version", detalhe)
        self.assertNotIn("data_nascimento", self.api.get("/api/usuarios/").data[0])
        body = {"version": detalhe["version"], "pessoa_version": detalhe["pessoa_version"],
                "email": "pessoal-editado@example.test", "dados_pessoais": {
                    "nome_completo": "Nome editado", "data_nascimento": "1985-02-03", "telefone": ""}}
        resposta = self.api.patch(f"/api/usuarios/{self.alvo.pk}/", body, format="json")
        self.assertEqual(resposta.status_code, 200, resposta.data)
        self.assertEqual(resposta.data["nome_completo"], "Nome editado")
        self.assertEqual(resposta.data["pessoa_id"], self.alvo.pessoa_id)
        body["version"] = resposta.data["version"]
        self.assertEqual(self.api.patch(f"/api/usuarios/{self.alvo.pk}/", body, format="json").status_code, 409)

    def test_edicao_pessoal_de_membro_mantem_validacoes(self):
        membro = self.membro(self.a)
        self.conceder(self.gestor, "membros.editar", [self.a.pk])
        usuario = Usuario.objects.create_user("membro-editado@example.test", membro)
        detalhe = self.api.get(f"/api/usuarios/{usuario.pk}/").data
        body = {"version": detalhe["version"], "pessoa_version": detalhe["pessoa_version"],
                "dados_pessoais": {"nome_completo": "Membro editado", "data_nascimento": "2000-01-01", "telefone": ""}}
        self.assertEqual(self.api.patch(f"/api/usuarios/{usuario.pk}/", body, format="json").status_code, 400)
        body["dados_pessoais"]["telefone"] = "11900000001"
        resposta = self.api.patch(f"/api/usuarios/{usuario.pk}/", body, format="json")
        self.assertEqual(resposta.status_code, 200, resposta.data)
        membro.refresh_from_db()
        self.assertEqual(membro.nome_completo, "Membro editado")

    def test_dados_de_membro_pela_conta_exigem_editar_membros_na_pastoral(self):
        membro = self.membro(self.a)
        usuario = Usuario.objects.create_user("membro-protegido@example.test", membro)
        detalhe = self.api.get(f"/api/usuarios/{usuario.pk}/").data
        body = {"version": detalhe["version"], "pessoa_version": detalhe["pessoa_version"],
                "dados_pessoais": {"nome_completo": "Sem permissão", "data_nascimento": "2000-01-01",
                                   "telefone": "11900000001"}}
        self.assertEqual(self.api.patch(f"/api/usuarios/{usuario.pk}/", body, format="json").status_code, 403)
        self.conceder(self.gestor, "membros.editar", [self.b.pk])
        self.assertEqual(self.api.patch(f"/api/usuarios/{usuario.pk}/", body, format="json").status_code, 403)
        membro.refresh_from_db()
        self.assertEqual(membro.nome_completo, "Pessoa fictícia")

    def test_consulta_de_acessos_e_somente_leitura(self):
        leitor = self.conta("leitor")
        self.conceder(leitor, "acessos.consultar")
        api = APIClient()
        api.force_authenticate(leitor)
        self.assertEqual(api.get("/api/usuarios/").status_code, 200)
        self.assertEqual(api.get(f"/api/usuarios/{self.alvo.pk}/").status_code, 200)
        self.assertEqual(api.get("/api/grupos/").status_code, 200)
        self.assertEqual(api.get("/api/acessos/catalogo/").status_code, 200)
        url = f"/api/usuarios/{self.alvo.pk}/"
        self.assertEqual(api.patch(url, {"version": 0, "email": "x@example.test"}, format="json").status_code, 403)
        self.assertEqual(api.post(url + "atividade/", {"version": 0, "conta_ativa": False}, format="json").status_code, 403)
        self.assertEqual(api.post("/api/grupos/", {"nome": "Modelo", "permissoes": []}, format="json").status_code, 403)
        self.assertEqual(api.get("/api/membros/").status_code, 403)

    def test_gerenciar_exige_consultar(self):
        with self.assertRaises(Exception):
            normalizar([{"codigo": "acessos.gerenciar", "permitido": True}])
        self.assertTrue(normalizar([
            {"codigo": "acessos.consultar", "permitido": True},
            {"codigo": "acessos.gerenciar", "permitido": True},
        ]))

    def test_troca_de_email_avisa_endereco_antigo_e_encerra_sessoes(self):
        from django.core import mail

        refresh = f.refresh_sessao(self.alvo)
        with self.captureOnCommitCallbacks(execute=True):
            r = self.api.patch(f"/api/usuarios/{self.alvo.pk}/", {"version": 0, "email": "novo-alvo@example.test"},
                               format="json")
        self.assertEqual(r.status_code, 200, r.data)
        self.assertTrue(any("alvo@example.test" in m.to and "alterado" in m.subject for m in mail.outbox))
        cliente = APIClient()
        cliente.cookies["paroquia_refresh"] = str(refresh)
        renovar = cliente.post("/api/auth/refresh/", {}, format="json")
        self.assertEqual(renovar.status_code, 401)

    def test_desativar_encerra_refresh_tokens(self):
        refresh = f.refresh_sessao(self.alvo)
        r = self.api.post(f"/api/usuarios/{self.alvo.pk}/atividade/", {"version": 0, "conta_ativa": False}, format="json")
        self.assertEqual(r.status_code, 200, r.data)
        # Reativa direto no banco: o refresh antigo deve continuar bloqueado mesmo com a conta ativa.
        Usuario.objects.filter(pk=self.alvo.pk).update(conta_ativa=True)
        cliente = APIClient()
        cliente.cookies["paroquia_refresh"] = str(refresh)
        renovar = cliente.post("/api/auth/refresh/", {}, format="json")
        self.assertEqual(renovar.status_code, 401)

    def test_definir_senha_encerra_sessoes_abertas(self):
        from django.contrib.auth.tokens import default_token_generator
        from django.utils.encoding import force_bytes
        from django.utils.http import urlsafe_base64_encode

        refresh = f.refresh_sessao(self.alvo)
        r = APIClient().post("/api/auth/definir-senha/", {
            "uid": urlsafe_base64_encode(force_bytes(self.alvo.pk)),
            "token": default_token_generator.make_token(self.alvo),
            "password": "Nova-Senha-Ficticia-2026!",
        }, format="json")
        self.assertEqual(r.status_code, 200, r.data)
        cliente = APIClient()
        cliente.cookies["paroquia_refresh"] = str(refresh)
        renovar = cliente.post("/api/auth/refresh/", {}, format="json")
        self.assertEqual(renovar.status_code, 401)

    def test_rota_antiga_de_pessoas_removida(self):
        self.assertEqual(self.api.get("/api/pessoas/").status_code, 404)


    def test_colisao_email_no_save_reverte_dados_e_permissoes(self):
        salvar = Usuario.save

        def ocupar_email(alvo, *args, **kwargs):
            # Reproduz a colisão no banco depois da consulta preventiva.
            if alvo.pk == self.alvo.pk:
                alvo.email = self.gestor.email
            return salvar(alvo, *args, **kwargs)

        body = {"version": self.alvo.version, "pessoa_version": self.alvo.pessoa.version,
                "email": "livre@example.test", "dados_pessoais": {
                    "nome_completo": "Alteração revertida", "data_nascimento": "1980-01-01"},
                "permissoes": [{"codigo": "acessos.consultar", "permitido": True}]}
        with patch.object(Usuario, "save", ocupar_email), self.captureOnCommitCallbacks(execute=True), \
                patch("administrativo.acessos_views.enviar_aviso_troca_email") as aviso:
            resposta = self.api.patch(f"/api/usuarios/{self.alvo.pk}/", body, format="json")
        self.assertEqual(resposta.status_code, 400, resposta.data)
        self.assertIn("email", resposta.data["campos"])
        aviso.assert_not_called()
        self.alvo.refresh_from_db()
        self.assertEqual(self.alvo.email, "alvo@example.test")
        self.assertEqual(self.alvo.version, 0)
        self.assertEqual(self.alvo.pessoa.nome_completo, "alvo")
        self.assertEqual(self.alvo.pessoa.version, 0)
        self.assertFalse(self.alvo.concessoes.exists())

    def test_responsavel_exige_edicao_em_todas_as_pastorais_vinculadas(self):
        responsavel = Responsavel.objects.create(nome_completo="Responsável fictício",
                                                data_nascimento=date(1980, 1, 1), telefone="11900000000")
        for pastoral in (self.a, self.b):
            membro = self.membro(pastoral)
            membro.responsavel = responsavel
            membro.save()
        usuario = Usuario.objects.create_user("responsavel@example.test", responsavel)
        body = {"version": usuario.version, "pessoa_version": responsavel.version,
                "dados_pessoais": {"nome_completo": "Responsável editado", "data_nascimento": "1980-01-01",
                                   "telefone": "11900000001"}}
        url = f"/api/usuarios/{usuario.pk}/"
        self.assertEqual(self.api.patch(url, body, format="json").status_code, 403)
        self.conceder(self.gestor, "membros.editar", [self.a.pk])
        self.assertEqual(self.api.patch(url, body, format="json").status_code, 403)
        responsavel.refresh_from_db()
        self.assertEqual(responsavel.telefone, "11900000000")
        self.assertEqual(responsavel.nome_completo, "Responsável fictício")
        self.conceder(self.gestor, "membros.editar", [self.a.pk, self.b.pk])
        resposta = self.api.patch(url, body, format="json")
        self.assertEqual(resposta.status_code, 200, resposta.data)
        responsavel.refresh_from_db()
        self.assertEqual(responsavel.telefone, "11900000001")
