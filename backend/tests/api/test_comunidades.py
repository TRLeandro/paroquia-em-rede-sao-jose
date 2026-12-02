"""Testes de comunidades/capelas, geração simultânea de missas e rotas públicas."""

from datetime import time, timedelta

from django.utils import timezone
from freezegun import freeze_time

from administrativo.catalogo_acessos import DEPENDENCIAS
from administrativo.models import Comunidade, EscalaMes, HorarioSemanal, Missa, Permissao, PermissaoUsuario, Pessoa, Usuario
from administrativo.services.magic_link import gerar_token, gerar_token_ciencia
from tests import fabricas as f
from tests.base import BaseAPITest, ComWhatsAppFalso, issue


@issue("comunidades")
class ComunidadesTest(ComWhatsAppFalso, BaseAPITest):
    def setUp(self):
        super().setUp()
        self.sem_perm = f.usuario("semperm@paroquia.org", f.COORDENADOR, pastoral=self.cor)
        self.gestor = f.usuario("gestor@paroquia.org", f.COORDENADOR, pastoral=self.cor)
        for codigo in ("comunidades.cadastrar", "comunidades.editar", "comunidades.excluir"):
            self._conceder(self.gestor, codigo)
        p_raiz = Pessoa.objects.create(nome_completo="Raiz", data_nascimento=f.date(1980, 1, 1))
        self.raiz = Usuario.objects.create_user("raiz@paroquia.org", p_raiz, f.SENHA, is_superuser=True)

    def _conceder(self, usuario, codigo):
        for dep in DEPENDENCIAS.get(codigo, []):
            self._conceder(usuario, dep)
        perm = Permissao.objects.get(codigo=codigo)
        PermissaoUsuario.objects.update_or_create(
            usuario=usuario,
            permissao=perm,
            defaults={"permitido": True, "todas_pastorais": False},
        )

    def test_crud_unicidade_ci_normalizacao_sigla_conflito_e_usa_comunidades(self):
        c = self.cliente(self.gestor)
        # Sem comunidades ativas -> usa_comunidades = False
        self.assertFalse(self.cliente().get("/api/publico/instituicao/").data["usa_comunidades"])

        # Cadastro normaliza sigla para maiúsculas
        r1 = c.post("/api/comunidades/", {"nome": "Paróquia São José", "sigla": " psj "}, format="json")
        self.assertStatus(r1, 201)
        self.assertEqual(r1.data["sigla"], "PSJ")
        self.assertTrue(r1.data["ativa"])
        self.assertTrue(self.cliente().get("/api/publico/instituicao/").data["usa_comunidades"])

        # Unicidade case-insensitive de nome e sigla
        self.assertStatus(c.post("/api/comunidades/", {"nome": "paróquia são josé", "sigla": "OUT"}, format="json"), 400)
        self.assertStatus(c.post("/api/comunidades/", {"nome": "Outra Capela", "sigla": "PsJ"}, format="json"), 400)

        # Edição com version e conflito 409
        url = f"/api/comunidades/{r1.data['id']}/"
        r_patch = c.patch(url, {"ativa": False, "version": r1.data["version"]}, format="json")
        self.assertStatus(r_patch, 200)
        self.assertFalse(r_patch.data["ativa"])
        # Todas as comunidades inativas -> usa_comunidades volta a False
        self.assertFalse(self.cliente().get("/api/publico/instituicao/").data["usa_comunidades"])

        r_409 = c.patch(url, {"ativa": True, "version": 0}, format="json")
        self.assertStatus(r_409, 409)
        self.assertEqual(r_409.data["code"], "conflito_versao")

        # Exclusão quando sem vínculos
        self.assertStatus(c.delete(url), 204)
        self.assertFalse(Comunidade.objects.filter(pk=r1.data["id"]).exists())

    def test_permissoes_e_rota_escolha(self):
        Comunidade.objects.create(nome="Nossa Senhora do Rosário", sigla="NSR", ativa=True)
        Comunidade.objects.create(nome="Capela Inativa", sigla="INA", ativa=False)

        self.assertNaoAutenticado(self.cliente().get("/api/comunidades/"))
        self.assertProibido(self.cliente(self.sem_perm).get("/api/comunidades/"))
        self.assertProibido(self.cliente(self.sem_perm).post("/api/comunidades/", {"nome": "A", "sigla": "A"}, format="json"))

        # Coordenador com calendario.consultar/escalas.consultar (sem comunidades.consultar) acessa /escolha/ com só ativas
        r_escolha = self.cliente(self.sem_perm).get("/api/comunidades/escolha/")
        self.assertStatus(r_escolha, 200)
        self.assertEqual([item["sigla"] for item in r_escolha.data], ["NSR"])

        # Usuário sem nenhuma permissão operacional recebe 403 em /escolha/
        p = Pessoa.objects.create(nome_completo="Sem Acesso", data_nascimento=f.date(1990, 1, 1))
        sem_nada = Usuario.objects.create_user("semnada@paroquia.org", p, f.SENHA)
        self.assertProibido(self.cliente(sem_nada).get("/api/comunidades/escolha/"))

        # Raiz acessa CRUD sem concessões
        self.assertStatus(self.cliente(self.raiz).get("/api/comunidades/"), 200)

    def test_protect_impede_exclusao_em_uso_e_rejeita_comunidade_inativa_em_novas_celebracoes(self):
        psj = Comunidade.objects.create(nome="Paróquia São José", sigla="PSJ", ativa=True)
        inativa = Comunidade.objects.create(nome="Capela Antiga", sigla="ANT", ativa=False)
        cal = f.calendario()
        c_padre = self.cliente(self.padre)
        c_gestor = self.cliente(self.gestor)

        # Rejeita vínculo com comunidade inativa em horário e missa
        r_h_inativa = c_padre.post(
            "/api/horarios-semanais/",
            {"dia_semana": 0, "hora": "08:00", "comunidade_id": inativa.pk},
            format="json",
        )
        self.assertStatus(r_h_inativa, 400)

        r_m_inativa = c_padre.post(
            "/api/missas/",
            {"escala_mes": cal.pk, "nome": "Missa", "data": "2026-11-01T08:00:00-03:00", "comunidade_id": inativa.pk},
            format="json",
        )
        self.assertStatus(r_m_inativa, 400)

        # Cria horário vinculado a PSJ -> PROTECT impede exclusão (409 comunidade_em_uso)
        r_h = c_padre.post(
            "/api/horarios-semanais/",
            {"dia_semana": 0, "hora": "08:00", "comunidade_id": psj.pk},
            format="json",
        )
        self.assertStatus(r_h, 201)
        r_del = c_gestor.delete(f"/api/comunidades/{psj.pk}/")
        self.assertStatus(r_del, 409)
        self.assertEqual(r_del.data["code"], "comunidade_em_uso")

    def test_gerar_missas_cria_duas_comunidades_no_mesmo_dia_e_horario_e_mantem_idempotencia(self):
        psj = Comunidade.objects.create(nome="Paróquia São José", sigla="PSJ", ativa=True)
        nsr = Comunidade.objects.create(nome="Nossa Senhora do Rosário", sigla="NSR", ativa=True)
        inativa = Comunidade.objects.create(nome="Capela Desativada", sigla="DES", ativa=False)

        h1 = HorarioSemanal.objects.create(dia_semana=0, hora=time(8, 0), nome="Missa Dominical", tipo_missa="DOMINICAL", comunidade=psj)
        h2 = HorarioSemanal.objects.create(dia_semana=0, hora=time(8, 0), nome="Missa Dominical", tipo_missa="DOMINICAL", comunidade=nsr)
        # Horário de comunidade inativa deve ser ignorado na geração
        HorarioSemanal.objects.create(dia_semana=0, hora=time(10, 0), nome="Ignorada", tipo_missa="COMUM", comunidade=inativa)
        for h in (h1, h2):
            h.vagas.create(pastoral=self.cor, vagas=2)

        cal = f.calendario()  # nov/2026 tem 5 domingos
        url = f"/api/escalas-mes/{cal.pk}/gerar-missas/"
        c = self.cliente(self.padre)

        r1 = c.post(url)
        self.assertStatus(r1, 200)
        self.assertEqual(r1.data["criadas"], 10)
        self.assertEqual(r1.data["mantidas"], [])
        self.assertEqual(Missa.objects.filter(escala_mes=cal).count(), 10)
        self.assertEqual(Missa.objects.filter(escala_mes=cal, comunidade=psj).count(), 5)
        self.assertEqual(Missa.objects.filter(escala_mes=cal, comunidade=nsr).count(), 5)

        # Filtro por comunidade em GET /api/missas/
        r_filtro = c.get("/api/missas/", {"escala_mes": cal.pk, "comunidade": psj.pk})
        self.assertStatus(r_filtro, 200)
        self.assertEqual(len(r_filtro.data), 5)
        self.assertTrue(all(m["comunidade_sigla"] == "PSJ" for m in r_filtro.data))

        # Idempotência inclui a sigla em mantidas
        r2 = c.post(url)
        self.assertStatus(r2, 200)
        self.assertEqual(r2.data["criadas"], 0)
        self.assertEqual(len(r2.data["mantidas"]), 10)
        self.assertIn("Dom 08:00 PSJ", r2.data["mantidas"])
        self.assertIn("Dom 08:00 NSR", r2.data["mantidas"])

    @freeze_time("2026-10-15 12:00:00")
    def test_rotas_publicas_disponibilidade_e_ciencia_expoem_comunidade(self):
        psj = Comunidade.objects.create(nome="Paróquia São José", sigla="PSJ", ativa=True)
        cal = f.calendario(status=f.CAL_PUBLICADO)
        cal.status_escala = "EM_COLETA"
        cal.inicio_coleta = timezone.now()
        cal.fim_coleta = timezone.now() + timedelta(days=5)
        cal.save()
        missa = f.missa(cal, f.quando(2026, 11, 1, 19), "Missa Solene")
        missa.comunidade = psj
        missa.save()

        membro = f.membro("Maria", self.cor)
        token_disp = gerar_token(membro, cal)
        r_disp = self.cliente().get(f"/api/publico/disponibilidade/{token_disp}/")
        self.assertStatus(r_disp, 200)
        self.assertEqual(r_disp.data["missas"][0]["comunidade_id"], psj.pk)
        self.assertEqual(r_disp.data["missas"][0]["comunidade_nome"], "Paróquia São José")
        self.assertEqual(r_disp.data["missas"][0]["comunidade_sigla"], "PSJ")

        EscalaMes.objects.filter(pk=cal.pk).update(status_escala="PUBLICADA")
        esc = f.escalacao(missa, membro)
        token_ci = gerar_token_ciencia(esc)
        r_ci = self.cliente().get(f"/api/publico/ciencia/{token_ci}/")
        self.assertStatus(r_ci, 200)
        self.assertEqual(r_ci.data["missa"]["comunidade_id"], psj.pk)
        self.assertEqual(r_ci.data["missa"]["comunidade_nome"], "Paróquia São José")
        self.assertEqual(r_ci.data["missa"]["comunidade_sigla"], "PSJ")
