"""Comportamento da API para membros importados sem data de nascimento (dados fictícios)."""

from django.test import override_settings

from administrativo.models import Membro, StatusAprovacao
from administrativo.services.magic_link import gerar_token_lgpd
from tests.base import BaseAPITest, issue, whatsapp_falso


@issue("importar-membros", "s1-be-03")
class MembroSemNascimentoApiTest(BaseAPITest):
    def setUp(self):
        super().setUp()
        self.membro = Membro.objects.create(
            nome_completo="Membro Importado Teste",
            telefone="63999990099",
            data_nascimento=None,
            pastoral=self.cor,
            status_aprovacao=StatusAprovacao.APROVADO,
            ativo=True,
            data_consentimento_lgpd=None,
        )

    def test_listagem_e_detalhe_retornam_null_sem_erro(self):
        c = self.cliente(self.admin)
        lista = c.get("/api/membros/")
        self.assertStatus(lista, 200)
        item = next(x for x in lista.data["results"] if x["id"] == self.membro.pk)
        self.assertIsNone(item["idade"])
        self.assertFalse(item["lgpd_aceito"])

        detalhe = c.get(f"/api/membros/{self.membro.pk}/")
        self.assertStatus(detalhe, 200)
        self.assertIsNone(detalhe.data["data_nascimento"])

    def test_cadastro_manual_continua_exigindo_data_nascimento(self):
        c = self.cliente(self.admin)
        sem_campo = c.post(
            "/api/membros/",
            {"nome": "Novo Teste", "telefone": "63999990088", "pastoral_id": self.cor.pk},
            format="json",
        )
        self.assertStatus(sem_campo, 400)
        self.assertIn("data_nascimento", sem_campo.data["campos"])

        com_null = c.post(
            "/api/membros/",
            {
                "nome": "Novo Teste",
                "data_nascimento": None,
                "telefone": "63999990088",
                "pastoral_id": self.cor.pk,
            },
            format="json",
        )
        self.assertStatus(com_null, 400)
        self.assertIn("data_nascimento", com_null.data["campos"])

    def test_enviar_aviso_modo_automatico_usa_telefone_do_membro(self):
        with whatsapp_falso() as wa:
            r = self.cliente(self.admin).post(
                f"/api/membros/{self.membro.pk}/enviar-aviso/",
                {"mensagem": "Aviso de teste"},
                format="json",
            )
        self.assertStatus(r, 200)
        self.assertEqual(r.data["status"], "ENVIADO")
        self.assertEqual(r.data["destinatario"], "63999990099")
        self.assertFalse(r.data["enviado_para_responsavel"])
        self.assertEqual(len(wa.enviadas), 1)

    @override_settings(WHATSAPP_BACKEND="manual")
    def test_enviar_aviso_modo_manual_e_links_lgpd(self):
        c = self.cliente(self.admin)
        aviso = c.post(
            f"/api/membros/{self.membro.pk}/enviar-aviso/",
            {"mensagem": "Aviso manual"},
            format="json",
        )
        self.assertStatus(aviso, 200)
        self.assertEqual(aviso.data["status"], "MANUAL")
        self.assertFalse(aviso.data["enviado_para_responsavel"])
        self.assertIn("wa.me/5563999990099", aviso.data["wa_url"])

        lista = c.get("/api/membros/links-lgpd/")
        self.assertStatus(lista, 200)
        self.assertTrue(any(item["membro_id"] == self.membro.pk and not item["menor"] for item in lista.data))

        ind = c.get(f"/api/membros/{self.membro.pk}/link-lgpd/")
        self.assertStatus(ind, 200)
        self.assertFalse(ind.data["menor"])
        self.assertIn("wa.me/5563999990099", ind.data["wa_url"])

    def test_aceite_publico_lgpd_funciona_sem_data_nascimento(self):
        token = gerar_token_lgpd(self.membro)
        c = self.cliente()
        ctx = c.get(f"/api/publico/lgpd/{token}/")
        self.assertStatus(ctx, 200)
        self.assertFalse(ctx.data["menor"])

        aceite = c.post(f"/api/publico/lgpd/{token}/", {"aceito": True}, format="json")
        self.assertStatus(aceite, 200)
        self.assertIsNotNone(aceite.data["aceito_em"])
        self.membro.refresh_from_db()
        self.assertIsNotNone(self.membro.data_consentimento_lgpd)
