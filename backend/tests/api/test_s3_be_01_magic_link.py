"""#S3-BE-01 — Token Criptográfico (Magic Link), Janela de 5 Dias e Endpoints Públicos.

Contrato (público, sem login):
  GET  /api/public/disponibilidade/{token}/
       -> 200 {membro{id, nome, pastoral}, escala_mes, prazo_expiracao, dias_restantes, is_expirado,
               missas[{id, data_hora, titulo, selecionado}]}
       -> 410 {detail} quando expirado ou formulário encerrado
  POST /api/public/disponibilidade/{token}/  {missas_ids}
       -> 200 {status: SUCESSO, mensagem, missas_salvas, data_resposta}
Checklist:
  - Expira se agora > criação + 5 dias OU escala do mês != RASCUNHO -> 410.
  - /api/public/* não lista dados administrativos nem de outros membros.
  - Testes: envio no prazo (200), após 5 dias (410), substituição das respostas (edição).
Critérios de aceite:
  - Token inválido retorna 404; expirado retorna 410 com mensagem amigável.
  - O membro consegue enviar, voltar horas depois e atualizar as missas marcadas.
"""

from django.utils import timezone
from freezegun import freeze_time

from .. import fabricas as f
from ..base import BaseAPITest, issue
from ..interfaces import carregar

AGORA = "2026-10-12 12:00:00"


@issue("s3-be-01", "uc6.1", "uc6.4", "api")
@freeze_time(AGORA)
class MagicLinkTest(BaseAPITest):
    def setUp(self):
        super().setUp()
        self.cal = f.calendario(2026, 11, status=f.CAL_PUBLICADO)
        self.m1 = f.missa(self.cal, f.quando(2026, 11, 1, 7), "Missa Dominical")
        self.m2 = f.missa(self.cal, f.quando(2026, 11, 1, 19), "Missa Dominical")
        self.m3 = f.missa(self.cal, f.quando(2026, 11, 4, 19, 30), "Missa Semanal")
        self.escala = f.escala(self.cal, self.cor)
        self.pedro = f.membro("Pedro Henrique", self.cor)
        self.token = carregar("gerar_token")(self.pedro, self.escala)
        self.url = f"/api/public/disponibilidade/{self.token}/"
        self.pub = self.cliente()

    def salvar(self, missas, url=None):
        return self.pub.post(url or self.url, {"missas_ids": [m.pk for m in missas]}, format="json")

    # ---------------------------------------------------------------- GET
    def test_formulario_do_membro(self):
        r = self.pub.get(self.url)
        self.assertStatus(r, 200)
        self.assertCampos(r.data, "membro", "escala_mes", "prazo_expiracao", "dias_restantes", "is_expirado", "missas")
        self.assertEqual(r.data["membro"]["id"], self.pedro.pk)
        self.assertEqual(r.data["membro"]["pastoral"], "Coroinhas")
        self.assertEqual(r.data["escala_mes"], "11/2026")
        self.assertFalse(r.data["is_expirado"])
        self.assertEqual([m["id"] for m in r.data["missas"]], [self.m1.pk, self.m2.pk, self.m3.pk])
        self.assertCampos(r.data["missas"][0], "id", "data_hora", "titulo", "selecionado")

    def test_marca_as_missas_ja_escolhidas(self):
        self.salvar([self.m2])
        sel = {m["id"]: m["selecionado"] for m in self.pub.get(self.url).data["missas"]}
        self.assertEqual(sel, {self.m1.pk: False, self.m2.pk: True, self.m3.pk: False})

    def test_dias_restantes(self):
        with freeze_time("2026-10-14 12:00:00"):
            r = self.pub.get(self.url)
        self.assertEqual(r.data["dias_restantes"], 3)

    @issue("uc6.1-rnf-1.4")
    def test_nao_expoe_dados_de_outros_membros(self):
        f.membro("Outro Membro", self.cor, telefone="+5563988887777")
        corpo = str(self.pub.get(self.url).data)
        self.assertNotIn("Outro Membro", corpo)
        self.assertNotIn("+5563988887777", corpo)

    # ---------------------------------------------------------------- token inválido / expirado
    def test_token_invalido_404(self):
        """Critério: token inválido retorna 404."""
        self.assertStatus(self.pub.get("/api/public/disponibilidade/token-falso/"), 404)
        self.assertStatus(self.pub.get(f"/api/public/disponibilidade/{self.token}x/"), 404)

    @issue("uc6.1-rnf-1.2")
    def test_depois_de_5_dias_410(self):
        """Critério: expirado retorna 410 com mensagem amigável."""
        with freeze_time("2026-10-17 12:01:00"):
            r = self.pub.get(self.url)
        self.assertStatus(r, 410)
        self.assertTrue(r.data.get("detail"))

    def test_ainda_vale_no_quinto_dia(self):
        with freeze_time("2026-10-17 11:59:00"):
            self.assertStatus(self.pub.get(self.url), 200)

    @issue("uc5.3-rn-14", "uc5.4-rn-17")
    def test_escala_fora_de_rascunho_410(self):
        """Checklist: escala do mês != RASCUNHO -> 410 (formulário encerrado)."""
        for status in (f.ESC_PENDENTE, f.ESC_PUBLICADA):
            self.escala.status = status
            self.escala.save()
            self.assertStatus(self.pub.get(self.url), 410)
            self.assertStatus(self.salvar([self.m1]), 410)

    # ---------------------------------------------------------------- POST
    def test_envia_dentro_do_prazo(self):
        r = self.salvar([self.m1, self.m3])
        self.assertStatus(r, 200)
        self.assertCampos(r.data, "status", "mensagem", "missas_salvas", "data_resposta")
        self.assertEqual((r.data["status"], r.data["missas_salvas"]), ("SUCESSO", 2))
        salvas = f.M("Disponibilidade").objects.filter(membro=self.pedro)
        self.assertEqual(sorted(d.missa_id for d in salvas), sorted([self.m1.pk, self.m3.pk]))
        self.assertTrue(all(d.origem == f.MAGIC_LINK for d in salvas))

    @issue("uc6.4-rn-27")
    def test_volta_horas_depois_e_atualiza(self):
        """Critério: o membro envia, volta horas depois e atualiza as missas marcadas."""
        self.salvar([self.m1, self.m2])
        with freeze_time("2026-10-12 18:00:00"):
            r = self.salvar([self.m3])
        self.assertStatus(r, 200)
        salvas = f.M("Disponibilidade").objects.filter(membro=self.pedro)
        self.assertEqual([d.missa_id for d in salvas], [self.m3.pk])

    @issue("uc6.4-rn-28")
    def test_fifo_usa_o_horario_da_ultima_alteracao(self):
        """UC6.4-RN-28: o carimbo do FIFO é o da última alteração confirmada."""
        self.salvar([self.m1])
        with freeze_time("2026-10-13 09:00:00"):
            self.salvar([self.m1, self.m2])
        d = f.M("Disponibilidade").objects.get(membro=self.pedro, missa=self.m1)
        self.assertEqual(timezone.localtime(d.data_resposta).date().isoformat(), "2026-10-13")

    def test_post_depois_de_5_dias_410(self):
        with freeze_time("2026-10-18 12:00:00"):
            self.assertStatus(self.salvar([self.m1]), 410)
        self.assertFalse(f.M("Disponibilidade").objects.exists())

    def test_missa_de_outro_mes_400(self):
        dez = f.calendario(2026, 12, status=f.CAL_PUBLICADO)
        outra = f.missa(dez, f.quando(2026, 12, 6, 7))
        self.assertStatus(self.salvar([self.m1, outra]), 400)
        self.assertFalse(f.M("Disponibilidade").objects.exists())

    def test_lista_invalida_400(self):
        self.assertStatus(self.pub.post(self.url, {"missas_ids": "abc"}, format="json"), 400)

    # ---------------------------------------------------------------- isolamento
    @issue("uc6.1-rnf-1.4", "uc7.2-rnf-1.4")
    def test_token_nao_da_acesso_administrativo(self):
        """Checklist: o link público não acessa rotas administrativas."""
        c = self.cliente()
        c.credentials(HTTP_AUTHORIZATION=f"Bearer {self.token}")
        self.assertNaoAutenticado(c.get("/api/membros/"))
        self.assertNaoAutenticado(c.get(f"/api/membros/{self.pedro.pk}/"))

    def test_token_de_outro_membro_nao_altera_o_seu(self):
        ana = f.membro("Ana", self.cor, telefone="+5563999990020")
        token_ana = carregar("gerar_token")(ana, self.escala)
        self.salvar([self.m1], url=f"/api/public/disponibilidade/{token_ana}/")
        self.assertFalse(f.M("Disponibilidade").objects.filter(membro=self.pedro).exists())
        self.assertTrue(f.M("Disponibilidade").objects.filter(membro=ana).exists())

    @issue("uc1.2-rn-03", "uc1.5-rn-09")
    def test_membro_inativo_ou_pendente_nao_responde(self):
        for status, ativo in ((f.APROVADO, False), (f.PENDENTE, True)):
            self.pedro.status_aprovacao, self.pedro.ativo = status, ativo
            self.pedro.save()
            self.assertStatus(self.salvar([self.m1]), 403, 404, 410)
