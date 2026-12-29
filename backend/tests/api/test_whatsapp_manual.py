"""Modo manual do WhatsApp: cliente sem rede, status sem falso alerta e campo em /auth/me/."""
from datetime import timedelta
from unittest import mock
from urllib.parse import parse_qs, urlparse

from django.core import mail
from django.core.cache import cache
from django.test import override_settings
from django.utils import timezone

from administrativo.models import Pessoa, VagasPastoral
from administrativo.services import conexao_whatsapp, whatsapp
from administrativo.tasks import vigiar_whatsapp
from tests import fabricas as f
from tests.base import BaseAPITest, issue


@issue("whatsapp-manual")
class WhatsAppManualClienteTest(BaseAPITest):
    @override_settings(WHATSAPP_BACKEND="manual")
    def test_get_cliente_retorna_manual_client_sem_rede_nem_log(self):
        cliente = whatsapp.get_cliente()
        self.assertIsInstance(cliente, whatsapp.ManualWhatsAppClient)
        with self.assertNoLogs("administrativo.services.whatsapp", level="DEBUG"), \
                mock.patch("administrativo.services.whatsapp.urlopen") as urlopen:
            self.assertTrue(cliente.enviar("+5563999990000", "mensagem secreta token-123"))
            self.assertTrue(cliente.enviar_documento("+5563999990000", b"%PDF-1.4", "escala.pdf", "legenda secreta"))
            urlopen.assert_not_called()
        self.assertEqual(cliente.estado(), "manual")
        with self.assertRaises(whatsapp.WhatsAppIndisponivel):
            cliente.conectar()

    def test_modo_whatsapp(self):
        with override_settings(WHATSAPP_BACKEND="manual"):
            self.assertEqual(whatsapp.modo_whatsapp(), "manual")
        with override_settings(WHATSAPP_BACKEND="console"):
            self.assertEqual(whatsapp.modo_whatsapp(), "automatico")
        with override_settings(WHATSAPP_BACKEND="evolution"):
            self.assertEqual(whatsapp.modo_whatsapp(), "automatico")

    @override_settings(WHATSAPP_BACKEND="invalido")
    def test_get_cliente_invalido_lanca_runtime_error(self):
        with self.assertRaises(RuntimeError):
            whatsapp.get_cliente()


@issue("whatsapp-manual")
class WhatsAppManualConexaoApiTest(BaseAPITest):
    def _semear_cache_desconectado(self, **extras):
        agora = timezone.now()
        dados = {"estado": "close", "conectado": False, "desde": agora, "verificado_em": agora, **extras}
        cache.set(conexao_whatsapp.CHAVE, dados, None)

    @override_settings(WHATSAPP_BACKEND="manual")
    def test_verificar_em_modo_manual_retorna_conectado_sem_email(self):
        self._semear_cache_desconectado()
        mail.outbox.clear()
        dados = conexao_whatsapp.verificar()
        self.assertTrue(dados["conectado"])
        self.assertEqual(dados["estado"], "manual")
        self.assertEqual(dados["modo"], "manual")
        self.assertIn("desde", dados)
        self.assertIn("verificado_em", dados)
        self.assertEqual(len(mail.outbox), 0)

    @override_settings(WHATSAPP_BACKEND="console")
    def test_verificar_e_estado_atual_em_modo_automatico_incluem_modo(self):
        dados = conexao_whatsapp.verificar()
        self.assertEqual(dados["modo"], "automatico")
        self.assertTrue(dados["conectado"])
        atual = conexao_whatsapp.estado_atual()
        self.assertEqual(atual["modo"], "automatico")

    @override_settings(WHATSAPP_BACKEND="manual")
    def test_estado_atual_nao_devolve_cache_stale_de_outro_modo(self):
        self._semear_cache_desconectado(modo="automatico")
        atual = conexao_whatsapp.estado_atual()
        self.assertIsNone(atual)

    @override_settings(WHATSAPP_BACKEND="manual")
    def test_status_em_modo_manual_ignora_cache_stale_e_nao_manda_email(self):
        self._semear_cache_desconectado(modo="automatico")
        mail.outbox.clear()
        r = self.cliente(self.admin).get("/api/whatsapp/status/")
        self.assertStatus(r, 200)
        self.assertTrue(r.data["conectado"])
        self.assertEqual(r.data["estado"], "manual")
        self.assertEqual(r.data["modo"], "manual")
        self.assertEqual(len(mail.outbox), 0)

    @override_settings(WHATSAPP_BACKEND="manual")
    def test_status_em_modo_manual_ignora_cache_sem_chave_modo(self):
        self._semear_cache_desconectado()
        mail.outbox.clear()
        r = self.cliente(self.padre).get("/api/whatsapp/status/")
        self.assertStatus(r, 200)
        self.assertTrue(r.data["conectado"])
        self.assertEqual(r.data["estado"], "manual")
        self.assertEqual(r.data["modo"], "manual")
        self.assertEqual(len(mail.outbox), 0)

    @override_settings(WHATSAPP_BACKEND="manual")
    def test_reconectar_em_modo_manual_retorna_200_sem_chamar_conectar(self):
        with mock.patch.object(whatsapp.ManualWhatsAppClient, "conectar") as conectar:
            r = self.cliente(self.admin).post("/api/whatsapp/reconectar/")
        self.assertStatus(r, 200)
        self.assertTrue(r.data["conectado"])
        self.assertEqual(r.data["estado"], "manual")
        self.assertEqual(r.data["modo"], "manual")
        self.assertEqual(r.data["qrcode"], "")
        self.assertEqual(r.data["codigo"], "")
        conectar.assert_not_called()

    @override_settings(WHATSAPP_BACKEND="manual")
    def test_vigiar_whatsapp_em_modo_manual_retorna_manual_sem_email(self):
        self._semear_cache_desconectado(modo="automatico")
        mail.outbox.clear()
        with mock.patch("administrativo.services.whatsapp.get_cliente") as get_cliente:
            resultado = vigiar_whatsapp()
        self.assertEqual(resultado, "manual")
        self.assertEqual(len(mail.outbox), 0)
        get_cliente.assert_not_called()

    def test_auth_me_retorna_whatsapp_modo(self):
        for backend, esperado in (("manual", "manual"), ("console", "automatico"), ("evolution", "automatico")):
            with self.subTest(backend=backend), override_settings(WHATSAPP_BACKEND=backend):
                r = self.cliente(self.admin).get("/api/auth/me/")
                self.assertStatus(r, 200)
                self.assertEqual(r.data["whatsapp_modo"], esperado)


def _sem_aceite(membro):
    Pessoa.objects.filter(pk=membro.pk).update(data_consentimento_lgpd=None)
    membro.refresh_from_db()
    return membro


def _sem_permissoes(usuario):
    usuario.concessoes.all().delete()
    usuario.coordenacoes.all().delete()
    return usuario


@issue("whatsapp-manual")
class WhatsAppManualLinksColetaTest(BaseAPITest):
    def setUp(self):
        super().setUp()
        self.mes = f.calendario(2026, 11, status=f.CAL_PUBLICADO)
        self.missa = f.missa(self.mes, f.quando(2026, 11, 10, 19), vagas_coroinhas=2, vagas_acolitos=1)
        self.mes.status_escala = "EM_COLETA"
        self.mes.inicio_coleta = timezone.now() - timedelta(hours=1)
        self.mes.fim_coleta = timezone.now() + timedelta(days=5)
        self.mes.save()

        self.resp = f.responsavel("Carla Souza", "+5563999990002")
        self.adulto = f.membro("Ana Adulta", self.cor, telefone="(63) 99999-0001")
        self.menor = f.menor("Beto Menor", self.cor, telefone="+5563999990011", resp=self.resp)
        self.acolito = f.membro("Carlos Acolito", self.aco, telefone="+5563999990003")
        f.disponibilidade(self.adulto, self.missa)

        # Não devem aparecer:
        f.membro("Pendente", self.cor, status=f.PENDENTE)
        f.membro("Inativo", self.cor, ativo=False)
        _sem_aceite(f.membro("Sem Aceite", self.cor))
        outra = f.pastoral("Leitores")
        f.membro("Sem Vagas", outra)
        vaga_zero = f.pastoral("Salmistas")
        VagasPastoral.objects.create(missa=self.missa, pastoral=vaga_zero, vagas=0)
        f.membro("Vaga Zero", vaga_zero)

        self.url = f"/api/escalas-mes/{self.mes.pk}/links-coleta/"

    def test_links_coleta_aberta_payload_cache_e_token_valido(self):
        with self.assertNoLogs("administrativo.services.whatsapp_manual", level="DEBUG"):
            r = self.cliente(self.padre).get(self.url)
        self.assertStatus(r, 200)
        cc = r["Cache-Control"]
        self.assertIn("no-store", cc)
        self.assertIn("private", cc)
        self.assertEqual(r.data["escala_mes_id"], self.mes.pk)
        self.assertEqual(r.data["ano"], self.mes.ano)
        self.assertEqual(r.data["mes"], self.mes.mes)
        self.assertIsNotNone(r.data["fim_coleta"])

        nomes = [m["nome"] for m in r.data["membros"]]
        self.assertEqual(nomes, ["Ana Adulta", "Beto Menor", "Carlos Acolito"])

        por_nome = {m["nome"]: m for m in r.data["membros"]}

        ana = por_nome["Ana Adulta"]
        self.assertTrue(ana["respondeu"])
        self.assertFalse(ana["menor"])
        self.assertFalse(ana["para_responsavel"])
        self.assertFalse(ana["sem_telefone"])
        self.assertEqual(ana["destinatario_nome"], "Ana Adulta")
        self.assertEqual(ana["destinatario_telefone"], "(63) 99999-0001")
        self.assertEqual(ana["pastoral_id"], self.cor.pk)
        self.assertEqual(ana["pastoral_nome"], "Coroinhas")
        self.assertTrue(ana["wa_url"].startswith("https://wa.me/5563999990001?text="))
        parsed = urlparse(ana["wa_url"])
        self.assertEqual(parse_qs(parsed.query)["text"][0], ana["mensagem"])
        token = ana["link"].rsplit("/d/", 1)[1]
        r_pub = self.cliente().get(f"/api/publico/disponibilidade/{token}/")
        self.assertStatus(r_pub, 200)
        self.assertEqual(r_pub.data["membro_nome"], "Ana Adulta")

        beto = por_nome["Beto Menor"]
        self.assertFalse(beto["respondeu"])
        self.assertTrue(beto["menor"])
        self.assertTrue(beto["para_responsavel"])
        self.assertEqual(beto["destinatario_nome"], "Carla Souza")
        self.assertEqual(beto["destinatario_telefone"], "+5563999990002")
        self.assertTrue(beto["wa_url"].startswith("https://wa.me/5563999990002?text="))

    def test_links_coleta_fechada_retorna_400_coleta_fechada(self):
        for status in ("RASCUNHO", "EM_MONTAGEM", "AGUARDANDO_APROVACAO", "PUBLICADA"):
            with self.subTest(status=status):
                self.mes.status_escala = status
                self.mes.save()
                r = self.cliente(self.padre).get(self.url)
                self.assertStatus(r, 400)
                self.assertEqual(r.data["code"], "coleta_fechada")

        self.mes.status_escala = "EM_COLETA"
        self.mes.fim_coleta = None
        self.mes.save()
        r = self.cliente(self.padre).get(self.url)
        self.assertStatus(r, 400)
        self.assertEqual(r.data["code"], "coleta_fechada")

        self.mes.status_escala = "EM_COLETA"
        self.mes.fim_coleta = timezone.now() - timedelta(minutes=1)
        self.mes.save()
        r = self.cliente(self.padre).get(self.url)
        self.assertStatus(r, 400)
        self.assertEqual(r.data["code"], "coleta_fechada")

    def test_links_coleta_isolamento_cross_pastoral(self):
        r = self.cliente(self.coord).get(self.url)
        self.assertStatus(r, 200)
        self.assertEqual([m["nome"] for m in r.data["membros"]], ["Ana Adulta", "Beto Menor"])
        r_filtro = self.cliente(self.coord).get(self.url, {"pastoral": self.cor.pk})
        self.assertStatus(r_filtro, 200)
        self.assertEqual([m["nome"] for m in r_filtro.data["membros"]], ["Ana Adulta", "Beto Menor"])
        self.assertProibido(self.cliente(self.coord).get(self.url, {"pastoral": self.aco.pk}))

    def test_links_coleta_sem_telefone(self):
        Pessoa.objects.filter(pk=self.adulto.pk).update(telefone="")
        Pessoa.objects.filter(pk=self.resp.pk).update(telefone="")
        r = self.cliente(self.padre).get(self.url)
        self.assertStatus(r, 200)
        por_nome = {m["nome"]: m for m in r.data["membros"]}
        for nome in ("Ana Adulta", "Beto Menor"):
            item = por_nome[nome]
            self.assertTrue(item["sem_telefone"])
            self.assertEqual(item["wa_url"], "")
            self.assertIn("/d/", item["link"])

    def test_links_coleta_sem_permissao_e_nao_autenticado(self):
        self.assertNaoAutenticado(self.cliente().get(self.url))
        sem_acesso = _sem_permissoes(f.usuario("sem@paroquia.org", f.COORDENADOR, pastoral=self.cor))
        self.assertProibido(self.cliente(sem_acesso).get(self.url))


@issue("whatsapp-manual")
class WhatsAppManualLinksLgpdTest(BaseAPITest):
    def setUp(self):
        super().setUp()
        self.resp = f.responsavel("Dona Rosa", "+5563999990020")
        self.sem_termo_cor = _sem_aceite(f.membro("Davi Pendente LGPD", self.cor, telefone="+5563999990021"))
        self.menor_sem_termo = _sem_aceite(f.menor("Eva Menor LGPD", self.cor, telefone="+5563999990022", resp=self.resp))
        self.sem_termo_aco = _sem_aceite(f.membro("Fábio Acolito LGPD", self.aco, telefone="+5563999990023"))

        # Excluídos:
        self.aceitou = f.membro("Já Aceitou", self.cor)
        self.inativo = _sem_aceite(f.membro("Inativo LGPD", self.cor, ativo=False))
        self.pendente = _sem_aceite(f.membro("Pendente Aprovação", self.cor, status=f.PENDENTE))
        self.recusado = _sem_aceite(f.membro("Recusado", self.cor, status=f.RECUSADO))
        self.anon = _sem_aceite(f.membro("Anonimizado", self.cor, anonimizado=True))

        self.url_lista = "/api/membros/links-lgpd/"

    def test_lista_links_lgpd_filtra_aptos_cache_e_token_valido(self):
        with self.assertNoLogs("administrativo.services.whatsapp_manual", level="DEBUG"):
            r = self.cliente(self.padre).get(self.url_lista)
        self.assertStatus(r, 200)
        cc = r["Cache-Control"]
        self.assertIn("no-store", cc)
        self.assertIn("private", cc)
        self.assertEqual([m["nome"] for m in r.data], ["Davi Pendente LGPD", "Eva Menor LGPD", "Fábio Acolito LGPD"])

        por_nome = {m["nome"]: m for m in r.data}
        davi = por_nome["Davi Pendente LGPD"]
        self.assertFalse(davi["menor"])
        self.assertFalse(davi["para_responsavel"])
        self.assertFalse(davi["sem_telefone"])
        self.assertTrue(davi["wa_url"].startswith("https://wa.me/5563999990021?text="))
        token = davi["link"].rsplit("/l/", 1)[1]
        r_pub = self.cliente().get(f"/api/publico/lgpd/{token}/")
        self.assertStatus(r_pub, 200)
        self.assertEqual(r_pub.data["membro_nome"], "Davi Pendente LGPD")

        eva = por_nome["Eva Menor LGPD"]
        self.assertTrue(eva["menor"])
        self.assertTrue(eva["para_responsavel"])
        self.assertEqual(eva["destinatario_nome"], "Dona Rosa")
        self.assertEqual(eva["destinatario_telefone"], "+5563999990020")

    def test_lista_links_lgpd_isolamento_e_filtro_invalido(self):
        r = self.cliente(self.coord).get(self.url_lista)
        self.assertStatus(r, 200)
        self.assertEqual([m["nome"] for m in r.data], ["Davi Pendente LGPD", "Eva Menor LGPD"])
        r_filtro = self.cliente(self.coord).get(self.url_lista, {"pastoral": self.cor.pk})
        self.assertStatus(r_filtro, 200)
        self.assertEqual([m["nome"] for m in r_filtro.data], ["Davi Pendente LGPD", "Eva Menor LGPD"])
        self.assertProibido(self.cliente(self.coord).get(self.url_lista, {"pastoral": self.aco.pk}))
        for invalido in ("abc", "0", "-1", "²", "١"):
            with self.subTest(pastoral=invalido):
                self.assertStatus(self.cliente(self.padre).get(self.url_lista, {"pastoral": invalido}), 400)

    def test_link_lgpd_membro_individual(self):
        r = self.cliente(self.coord).get(f"/api/membros/{self.sem_termo_cor.pk}/link-lgpd/")
        self.assertStatus(r, 200)
        cc = r["Cache-Control"]
        self.assertIn("no-store", cc)
        self.assertIn("private", cc)
        self.assertEqual(r.data["membro_id"], self.sem_termo_cor.pk)
        token = r.data["link"].rsplit("/l/", 1)[1]
        self.assertStatus(self.cliente().get(f"/api/publico/lgpd/{token}/"), 200)

        self.assertProibido(self.cliente(self.coord).get(f"/api/membros/{self.sem_termo_aco.pk}/link-lgpd/"))
        for invalido in (self.aceitou, self.inativo, self.pendente, self.recusado, self.anon):
            with self.subTest(membro=invalido.nome_completo):
                self.assertStatus(self.cliente(self.padre).get(f"/api/membros/{invalido.pk}/link-lgpd/"), 400)

    def test_links_lgpd_sem_telefone(self):
        Pessoa.objects.filter(pk=self.sem_termo_cor.pk).update(telefone="")
        r = self.cliente(self.coord).get(f"/api/membros/{self.sem_termo_cor.pk}/link-lgpd/")
        self.assertStatus(r, 200)
        self.assertTrue(r.data["sem_telefone"])
        self.assertEqual(r.data["wa_url"], "")
        self.assertIn("/l/", r.data["link"])

    def test_links_lgpd_sem_permissao_e_nao_autenticado(self):
        self.assertNaoAutenticado(self.cliente().get(self.url_lista))
        self.assertNaoAutenticado(self.cliente().get(f"/api/membros/{self.sem_termo_cor.pk}/link-lgpd/"))
        sem_acesso = _sem_permissoes(f.usuario("sem2@paroquia.org", f.COORDENADOR, pastoral=self.cor))
        self.assertProibido(self.cliente(sem_acesso).get(self.url_lista))
        self.assertProibido(self.cliente(sem_acesso).get(f"/api/membros/{self.sem_termo_cor.pk}/link-lgpd/"))


@issue("whatsapp-manual")
class WhatsAppManualEnviarAvisoTest(BaseAPITest):
    def setUp(self):
        super().setUp()
        self.resp = f.responsavel("Carla Mãe", "+5563999990032")
        self.adulto = f.membro("Gabriel Adulto", self.cor, telefone="(63) 99999-0031")
        self.menor = f.menor("Helena Menor", self.cor, telefone="+5563999990033", resp=self.resp)
        self.msg = {"mensagem": "Aviso de ensaio às 19h."}

    @override_settings(WHATSAPP_BACKEND="manual")
    def test_enviar_aviso_modo_manual_retorna_wa_url_sem_chamar_cliente(self):
        with mock.patch("administrativo.services.whatsapp.get_cliente") as get_cliente:
            r = self.cliente(self.coord).post(f"/api/membros/{self.adulto.pk}/enviar-aviso/", self.msg, format="json")
        self.assertStatus(r, 200)
        get_cliente.assert_not_called()
        cc = r["Cache-Control"]
        self.assertIn("no-store", cc)
        self.assertIn("private", cc)
        self.assertEqual(r.data["status"], "MANUAL")
        self.assertEqual(r.data["destinatario"], "(63) 99999-0031")
        self.assertFalse(r.data["enviado_para_responsavel"])
        self.assertTrue(r.data["wa_url"].startswith("https://wa.me/5563999990031?text="))
        parsed = urlparse(r.data["wa_url"])
        self.assertEqual(parse_qs(parsed.query)["text"][0], self.msg["mensagem"])

    @override_settings(WHATSAPP_BACKEND="manual")
    def test_enviar_aviso_modo_manual_menor_vai_para_responsavel(self):
        r = self.cliente(self.coord).post(f"/api/membros/{self.menor.pk}/enviar-aviso/", self.msg, format="json")
        self.assertStatus(r, 200)
        self.assertEqual(r.data["status"], "MANUAL")
        self.assertEqual(r.data["destinatario"], "+5563999990032")
        self.assertTrue(r.data["enviado_para_responsavel"])
        self.assertTrue(r.data["wa_url"].startswith("https://wa.me/5563999990032?text="))

    @override_settings(WHATSAPP_BACKEND="console")
    def test_enviar_aviso_modo_console_mantem_enviado_sem_wa_url(self):
        r = self.cliente(self.coord).post(f"/api/membros/{self.adulto.pk}/enviar-aviso/", self.msg, format="json")
        self.assertStatus(r, 200)
        self.assertEqual(r.data["status"], "ENVIADO")
        self.assertNotIn("wa_url", r.data)

    @override_settings(WHATSAPP_BACKEND="manual")
    def test_enviar_aviso_modo_manual_rejeita_telefone_sem_digitos(self):
        Pessoa.objects.filter(pk=self.adulto.pk).update(telefone="---")
        r = self.cliente(self.coord).post(f"/api/membros/{self.adulto.pk}/enviar-aviso/", self.msg, format="json")
        self.assertStatus(r, 400)
