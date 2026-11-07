"""Aceite do termo LGPD (S4-BE-04): link do membro, primeiro acesso e bloqueio nas escalas."""
from administrativo.models import Membro, Pessoa
from administrativo.services.magic_link import gerar_token_lgpd
from tests import fabricas as f
from tests.base import BaseAPITest, ComWhatsAppFalso, issue


def sem_aceite(membro):
    Pessoa.objects.filter(pk=membro.pk).update(data_consentimento_lgpd=None)
    membro.refresh_from_db()
    return membro


@issue("s4-be-04", "api")
class LinkPublicoTest(ComWhatsAppFalso, BaseAPITest):
    def test_get_mostra_nome_e_termo(self):
        m = sem_aceite(f.membro("Lucas", self.cor))
        r = self.cliente().get(f"/api/publico/lgpd/{gerar_token_lgpd(m)}/")
        self.assertStatus(r, 200)
        self.assertEqual(r.data["membro_nome"], "Lucas")
        self.assertIsNone(r.data["aceito_em"])
        self.assertTrue(r.data["termo_url"].endswith(".pdf"))

    def test_aceite_exige_checkbox(self):
        m = sem_aceite(f.membro("Lucas", self.cor))
        r = self.cliente().post(f"/api/publico/lgpd/{gerar_token_lgpd(m)}/", {"aceito": False}, format="json")
        self.assertStatus(r, 400)
        m.refresh_from_db()
        self.assertIsNone(m.data_consentimento_lgpd)

    def test_aceite_grava_data(self):
        m = sem_aceite(f.membro("Lucas", self.cor))
        r = self.cliente().post(f"/api/publico/lgpd/{gerar_token_lgpd(m)}/", {"aceito": True}, format="json")
        self.assertStatus(r, 200)
        m.refresh_from_db()
        self.assertIsNotNone(m.data_consentimento_lgpd)

    def test_menor_aceite_vale_para_o_responsavel(self):
        m = sem_aceite(f.menor("Pedro", self.cor))
        r = self.cliente().get(f"/api/publico/lgpd/{gerar_token_lgpd(m)}/")
        self.assertTrue(r.data["menor"])
        self.assertIsNotNone(r.data["responsavel_nome"])
        self.cliente().post(f"/api/publico/lgpd/{gerar_token_lgpd(m)}/", {"aceito": True}, format="json")
        m.refresh_from_db()
        self.assertIsNotNone(m.data_consentimento_lgpd)

    def test_token_invalido_e_membro_inativo(self):
        self.assertStatus(self.cliente().get("/api/publico/lgpd/xyz/"), 404)
        m = sem_aceite(f.membro("Lucas", self.cor, ativo=False))
        self.assertStatus(self.cliente().get(f"/api/publico/lgpd/{gerar_token_lgpd(m)}/"), 404)


@issue("s4-be-04", "api")
class EnvioDoLinkTest(ComWhatsAppFalso, BaseAPITest):
    dados = {"nome": "Clara Lima", "data_nascimento": "2000-05-10", "telefone": "+5563999991234"}

    def cadastrar(self, usuario):
        return self.cliente(usuario).post("/api/membros/", {**self.dados, "pastoral_id": self.cor.pk}, format="json")

    def test_cadastro_pelo_paroco_envia_link(self):
        self.assertStatus(self.cadastrar(self.padre), 201)
        self.assertEqual(len(self.whats.enviadas), 1)
        self.assertIn("/l/", self.whats.enviadas[0]["texto"])

    def test_cadastro_do_coordenador_so_envia_apos_homologar(self):
        self.assertStatus(self.cadastrar(self.coord), 201)
        self.assertEqual(self.whats.enviadas, [])
        membro = Membro.objects.get(nome_completo="Clara Lima")
        r = self.cliente(self.padre).patch(f"/api/membros/{membro.pk}/homologar/", {"acao": "APROVAR"}, format="json")
        self.assertStatus(r, 200)
        self.assertEqual(len(self.whats.enviadas), 1)

    def test_reenviar_link(self):
        m = sem_aceite(f.membro("Lucas", self.cor))
        self.assertStatus(self.cliente(self.coord).post(f"/api/membros/{m.pk}/reenviar-lgpd/"), 200)
        self.assertEqual(len(self.whats.enviadas), 1)
        self.assertStatus(self.cliente(self.coord_aco).post(f"/api/membros/{m.pk}/reenviar-lgpd/"), 403)


@issue("s4-be-04", "api")
class PrimeiroAcessoTest(BaseAPITest):
    def test_apenas_raiz_isenta_demais_precisam(self):
        self.assertTrue(self.cliente(self.admin).get("/api/auth/me/").data["precisa_aceitar_lgpd"])
        self.admin.is_superuser = True
        self.admin.save()
        self.assertFalse(self.cliente(self.admin).get("/api/auth/me/").data["precisa_aceitar_lgpd"])
        self.assertTrue(self.cliente(self.padre).get("/api/auth/me/").data["precisa_aceitar_lgpd"])

    def test_aceite_do_paroco(self):
        c = self.cliente(self.padre)
        self.assertStatus(c.post("/api/auth/aceitar-lgpd/", {"aceito": True}, format="json"), 200)
        self.assertFalse(c.get("/api/auth/me/").data["precisa_aceitar_lgpd"])
