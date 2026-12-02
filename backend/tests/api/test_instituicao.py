"""Testes da identidade institucional White-Label, logo seguro e textos dinâmicos."""

from io import BytesIO
from types import SimpleNamespace
from unittest import mock

from django.core import mail
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from PIL import Image

from administrativo.catalogo_acessos import DEPENDENCIAS
from administrativo.emails import (
    enviar_aviso_troca_email,
    enviar_boas_vindas_usuario,
    enviar_email_aviso_login,
    enviar_recuperacao_de_senha,
)
from administrativo.mfa import _enviar_codigo
from administrativo.models import ConfiguracaoInstituicao, ModeloMensagem, Permissao, PermissaoUsuario, Pessoa, Usuario
from administrativo.services.conexao_whatsapp import _avisar_admins
from administrativo.services.instituicao import obter_configuracao
from administrativo.services.mensagens import padrao_mensagem, renderizar
from tests import fabricas as f
from tests.base import BaseAPITest, issue


def _criar_imagem(formato="PNG", tamanho=(64, 64), cor=(22, 48, 90), exif_comment=False):
    buf = BytesIO()
    img = Image.new("RGB", tamanho, cor)
    if formato == "JPEG" and exif_comment:
        exif = Image.Exif()
        exif[0x010E] = "segredo-exif-remover"
        img.save(buf, format="JPEG", exif=exif)
    else:
        img.save(buf, format=formato)
    return buf.getvalue()


@issue("instituicao")
class InstituicaoTest(BaseAPITest):
    def setUp(self):
        super().setUp()
        self.comum = f.usuario("comum@paroquia.org", f.COORDENADOR, pastoral=self.cor)
        self.leitor = f.usuario("leitor@paroquia.org", f.COORDENADOR, pastoral=self.cor)
        self.editor = f.usuario("editor@paroquia.org", f.COORDENADOR, pastoral=self.cor)
        self._conceder(self.leitor, "instituicao.consultar")
        self._conceder(self.editor, "instituicao.editar")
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

    def test_publico_retorna_padrao_fatima_sem_pii_e_com_etag_304(self):
        r = self.cliente().get("/api/publico/instituicao/")
        self.assertStatus(r, 200)
        self.assertEqual(r.data["sistema_nome"], "Paróquia em Rede")
        self.assertEqual(r.data["nome_curto"], "Santuário N. Sra. de Fátima")
        self.assertEqual(r.data["nome_completo"], "Santuário Nossa Senhora de Fátima")
        self.assertEqual(r.data["cor_primaria"], "#16305A")
        self.assertEqual(r.data["pdf_modelo"], "padrao")
        self.assertFalse(r.data["tem_logo"])
        self.assertEqual(r.data["logo_url"], "")
        self.assertFalse(r.data["usa_comunidades"])
        self.assertIn("no-cache", r["Cache-Control"])
        self.assertTrue(r.has_header("ETag"))
        self.assertNotIn("usuarios", r.data)
        self.assertNotIn("membros", r.data)

        etag = r["ETag"]
        r304 = self.cliente().get("/api/publico/instituicao/", HTTP_IF_NONE_MATCH=etag)
        self.assertStatus(r304, 304)
        self.assertEqual(r304["ETag"], etag)

    @override_settings(
        PAROQUIA_SISTEMA_NOME="Escala Matriz",
        PAROQUIA_NOME_CURTO="Paróquia São José",
        PAROQUIA_NOME_COMPLETO="Paróquia São José Operário",
        PAROQUIA_SECRETARIA_LABEL="secretaria da Matriz",
        PAROQUIA_SECRETARIA_CONTATO="(63) 3333-4444",
        PAROQUIA_LGPD_ARMAZENAMENTO="Em servidor próprio da paróquia.",
        PAROQUIA_COR_PRIMARIA="#1B4332",
        PAROQUIA_PDF_MODELO="grade_pastorais",
    )
    def test_override_settings_serve_como_fallback(self):
        r = self.cliente().get("/api/publico/instituicao/")
        self.assertStatus(r, 200)
        self.assertEqual(r.data["sistema_nome"], "Escala Matriz")
        self.assertEqual(r.data["nome_curto"], "Paróquia São José")
        self.assertEqual(r.data["cor_primaria"], "#1B4332")
        self.assertEqual(r.data["pdf_modelo"], "grade_pastorais")

    @override_settings(PAROQUIA_COR_PRIMARIA="#FFFFFF", PAROQUIA_PDF_MODELO="invalido")
    def test_override_settings_invalido_cai_para_padrao_seguro(self):
        r = self.cliente().get("/api/publico/instituicao/")
        self.assertStatus(r, 200)
        self.assertEqual(r.data["cor_primaria"], "#16305A")
        self.assertEqual(r.data["pdf_modelo"], "padrao")

    def test_permissoes_e_acesso_da_raiz(self):
        url = "/api/configuracoes/instituicao/"
        self.assertNaoAutenticado(self.cliente().get(url))
        self.assertProibido(self.cliente(self.comum).get(url))
        self.assertProibido(self.cliente(self.comum).patch(url, {"sistema_nome": "X", "version": 0}, format="json"))

        self.assertStatus(self.cliente(self.leitor).get(url), 200)
        self.assertProibido(self.cliente(self.leitor).patch(url, {"sistema_nome": "X", "version": 0}, format="json"))
        self.assertProibido(self.cliente(self.leitor).post(f"{url}restaurar/", {"version": 0}, format="json"))
        self.assertProibido(self.cliente(self.leitor).delete(f"{url}logo/"))

        r_raiz = self.cliente(self.raiz).get(url)
        self.assertStatus(r_raiz, 200)
        r_patch = self.cliente(self.raiz).patch(
            url, {"sistema_nome": "Escala Raiz", "version": r_raiz.data["version"]}, format="json"
        )
        self.assertStatus(r_patch, 200)
        self.assertEqual(r_patch.data["sistema_nome"], "Escala Raiz")

    def test_patch_validacao_wcag_aa_bloqueio_otimista_e_restaurar(self):
        url = "/api/configuracoes/instituicao/"
        c = self.cliente(self.editor)

        # Sem version -> 400
        self.assertStatus(c.patch(url, {"sistema_nome": "Sem Versao"}, format="json"), 400)

        # Cor fora do padrão #RRGGBB ou contraste < 4.5:1 contra branco -> 400
        for cor_invalida in ("16305A", "#FFF", "#FFFFFF", "#888888", "#3B82F6"):
            r_cor = c.patch(url, {"cor_primaria": cor_invalida, "version": 0}, format="json")
            self.assertStatus(r_cor, 400)

        # Edição válida
        r_ok = c.patch(
            url,
            {
                "version": 0,
                "sistema_nome": "Escala São Pedro",
                "nome_curto": "Paróquia São Pedro",
                "nome_completo": "Paróquia Apóstolo São Pedro",
                "secretaria_label": "secretaria de São Pedro",
                "secretaria_contato": "(63) 9999-0000",
                "lgpd_armazenamento_texto": "Em servidor dedicado da diocese.",
                "cor_primaria": "#1B4332",
                "pdf_modelo": "grade_pastorais",
            },
            format="json",
        )
        self.assertStatus(r_ok, 200)
        self.assertEqual(r_ok.data["version"], 1)

        # Conflito de versão -> 409 conflito_versao
        r_conflito = c.patch(url, {"version": 0, "sistema_nome": "Desatualizada"}, format="json")
        self.assertStatus(r_conflito, 409)
        self.assertEqual(r_conflito.data["code"], "conflito_versao")

        # Restaurar padrão volta ao fallback e incrementa versão
        r_rest = c.post(f"{url}restaurar/", {"version": r_ok.data["version"]}, format="json")
        self.assertStatus(r_rest, 200)
        self.assertEqual(r_rest.data["sistema_nome"], "Paróquia em Rede")
        self.assertEqual(r_rest.data["cor_primaria"], "#16305A")
        self.assertEqual(r_rest.data["pdf_modelo"], "padrao")

    def test_upload_download_etag_validacao_e_remocao_de_logo(self):
        c = self.cliente(self.editor)
        logo_admin_url = "/api/configuracoes/instituicao/logo/"
        logo_pub_url = "/api/publico/instituicao/logo/"

        self.assertStatus(self.cliente().get(logo_pub_url), 404)

        # Rejeita SVG, texto arbitrário e payload > 256 KB
        svg = SimpleUploadedFile("logo.svg", b"<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>", "image/svg+xml")
        self.assertStatus(c.post(logo_admin_url, {"arquivo": svg}, format="multipart"), 400)

        texto = SimpleUploadedFile("fake.png", b"nao e imagem png", "image/png")
        self.assertStatus(c.post(logo_admin_url, {"arquivo": texto}, format="multipart"), 400)

        grande = SimpleUploadedFile("grande.png", b"\x89PNG\r\n\x1a\n" + b"0" * (256 * 1024 + 1), "image/png")
        self.assertStatus(c.post(logo_admin_url, {"arquivo": grande}, format="multipart"), 400)

        # PNG grande (800x600) é redimensionado com segurança para <= 512px
        png_bytes = _criar_imagem("PNG", tamanho=(800, 600))
        r_up = c.post(
            logo_admin_url,
            {"arquivo": SimpleUploadedFile("logo.png", png_bytes, "image/png")},
            format="multipart",
        )
        self.assertStatus(r_up, 200)
        self.assertTrue(r_up.data["tem_logo"])
        self.assertIn("/api/publico/instituicao/logo/?v=", r_up.data["logo_url"])

        r_pub = self.cliente().get(logo_pub_url)
        self.assertStatus(r_pub, 200)
        self.assertEqual(r_pub["Content-Type"], "image/png")
        self.assertEqual(r_pub["X-Content-Type-Options"], "nosniff")
        self.assertTrue(r_pub.has_header("ETag"))
        with Image.open(BytesIO(r_pub.content)) as img_servida:
            self.assertLessEqual(max(img_servida.size), 512)

        r_304 = self.cliente().get(logo_pub_url, HTTP_IF_NONE_MATCH=r_pub["ETag"])
        self.assertStatus(r_304, 304)
        self.assertEqual(r_304["X-Content-Type-Options"], "nosniff")

        # JPEG com EXIF: metadados são removidos na re-codificação
        jpg_bytes = _criar_imagem("JPEG", tamanho=(120, 120), exif_comment=True)
        r_jpg = c.post(
            logo_admin_url,
            {"arquivo": SimpleUploadedFile("logo.jpg", jpg_bytes, "image/jpeg")},
            format="multipart",
        )
        self.assertStatus(r_jpg, 200)
        r_pub_jpg = self.cliente().get(logo_pub_url)
        self.assertEqual(r_pub_jpg["Content-Type"], "image/jpeg")
        self.assertNotIn(b"segredo-exif-remover", r_pub_jpg.content)

        # Remoção
        r_del = c.delete(logo_admin_url)
        self.assertStatus(r_del, 200)
        self.assertFalse(r_del.data["tem_logo"])
        self.assertStatus(self.cliente().get(logo_pub_url), 404)

    def test_textos_dinamicos_email_mfa_whatsapp_e_mensagens(self):
        ConfiguracaoInstituicao.objects.create(
            singleton=True,
            sistema_nome="Escala Catedral",
            nome_curto="Catedral do Divino",
            nome_completo="Catedral do Divino Espírito Santo",
            secretaria_label="secretaria da Catedral",
        )
        mail.outbox.clear()
        usuario = SimpleNamespace(
            pk=1,
            email="servidor@example.test",
            pessoa=SimpleNamespace(nome_completo="Maria José"),
        )
        with mock.patch("administrativo.emails.default_token_generator.make_token", return_value="tok"):
            enviar_recuperacao_de_senha(usuario)
            enviar_boas_vindas_usuario(usuario)
        enviar_aviso_troca_email("Maria José", "antiga@example.test")
        enviar_email_aviso_login("servidor@example.test", "192.0.2.10", "Chrome", "01/11/2026 às 10:00:00")
        _enviar_codigo(usuario, "654321", cfg=obter_configuracao())

        assuntos = [m.subject for m in mail.outbox]
        self.assertTrue(all(a.startswith("Escala Catedral:") for a in assuntos))
        corpos_com_secretaria = [mail.outbox[2].body, mail.outbox[3].body, mail.outbox[4].body]
        for corpo in corpos_com_secretaria:
            self.assertIn("Escala Catedral", corpo)
            self.assertIn("secretaria da Catedral", corpo)

        mail.outbox.clear()
        _avisar_admins(False)
        self.assertEqual(mail.outbox[-1].subject, "Escala Catedral: WhatsApp desconectado")

        # Mensagens padrão adotam sistema_nome quando não há override no banco
        self.assertTrue(padrao_mensagem("coleta").startswith("Escala Catedral:"))
        renderizado = renderizar("coleta", nome="João", mes="novembro de 2026", prazo="25/10", link="https://x/d/1")
        self.assertTrue(renderizado.startswith("Escala Catedral:"))

        # Override salvo em ModeloMensagem prevalece sobre o prefixo dinâmico
        ModeloMensagem.objects.create(chave="coleta", texto="Texto fixo: {nome} - {link}")
        self.assertEqual(
            renderizar("coleta", nome="João", mes="novembro", prazo="25/10", link="https://x/d/1"),
            "Texto fixo: João - https://x/d/1",
        )
