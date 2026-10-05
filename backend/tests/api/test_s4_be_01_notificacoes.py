"""#S4-BE-01 — Gateway WhatsApp, Disparos de Convocação, Lembretes 24h e Confirmação de Ciência.

Contrato:
  POST /api/escalas/{id}/disparar-convocacoes/  (Coordenador ou Pároco)
       -> 200 {mensagem, total_destinatarios, enviados_para_responsaveis}
  POST /api/public/confirmar-ciencia/{token_escalacao}/
       -> 200 {status: CONFIRMADO, mensagem, data_confirmacao}
  GET  /api/missas/{id}/status-convocacoes/
       -> [{membro_id, nome, destinatario, status_envio, confirmou_ciencia, data_ciencia}]
Checklist: WhatsAppService abstrato + ConsoleWhatsAppClient + EvolutionApiWhatsAppClient; templates com
  saudação, data/hora e link com token; menor -> telefone do responsável; ciência atualiza data_ciencia.
Critérios de aceite:
  - Em desenvolvimento, mensagens são impressas legivelmente no terminal/logs.   (tests/unit/test_whatsapp.py)
  - Menores têm lembretes e convocações enviados ao número do responsável legal.
  - O clique de confirmação de ciência reflete no banco em tempo real.
"""

from .. import fabricas as f
from ..base import BaseAPITest, ComWhatsAppFalso, issue, itens
from ..interfaces import carregar


class ComEscalaPublicada(ComWhatsAppFalso, BaseAPITest):
    def setUp(self):
        super().setUp()
        self.cal = f.calendario(2026, 11, status=f.CAL_PUBLICADO)
        self.missa = f.missa(self.cal, f.quando(2026, 11, 1, 7), "Missa Dominical")
        self.escala = f.escala(self.cal, self.cor, status=f.ESC_PUBLICADA)
        self.menor = f.menor("Pedro Henrique", self.cor, telefone="+5563999990001",
                             resp=f.responsavel("Ana Souza", "+5563999990002"))
        self.adulto = f.membro("João Victor", self.cor, telefone="+5563999990014")
        self.e_menor = f.escalacao(self.missa, self.menor)
        self.e_adulto = f.escalacao(self.missa, self.adulto)
        self.url = f"/api/escalas/{self.escala.pk}/disparar-convocacoes/"


@issue("s4-be-01", "uc7.1", "api")
class DispararConvocacoesTest(ComEscalaPublicada):
    def test_dispara_para_todos_os_escalados(self):
        r = self.cliente(self.coord).post(self.url)
        self.assertStatus(r, 200, 202)
        self.assertCampos(r.data, "mensagem", "total_destinatarios", "enviados_para_responsaveis")
        self.assertEqual(r.data["enviados_para_responsaveis"], 1)
        self.assertIn("+5563999990014", self.whats.telefones())

    @issue("uc7.1-rn-15", "uc1.6-rn-11")
    def test_menor_recebe_pelo_responsavel(self):
        """Critério: menores têm a convocação enviada ao número do responsável legal."""
        self.cliente(self.padre).post(self.url)
        self.assertIn("+5563999990002", self.whats.telefones())

    def test_mensagem_tem_data_hora_e_link(self):
        """Checklist: templates com saudação, data/hora e link com token."""
        self.cliente(self.padre).post(self.url)
        texto = next(m["texto"] for m in self.whats.enviadas if m["telefone"] == "+5563999990014")
        self.assertIn("João", texto)
        self.assertIn("01/11", texto)
        self.assertIn("07:00", texto)
        self.assertRegex(texto, r"https?://\S+")

    @issue("uc7.2-rn-17")
    def test_so_dispara_escala_publicada(self):
        self.escala.status = f.ESC_PENDENTE
        self.escala.save()
        self.assertStatus(self.cliente(self.padre).post(self.url), 400, 409)
        self.assertEqual(self.whats.enviadas, [])

    def test_coordenador_de_outra_pastoral(self):
        self.assertProibido(self.cliente(self.coord_aco).post(self.url))

    @issue("uc1.5-rn-09")
    def test_membro_inativo_nao_recebe(self):
        self.adulto.status = f.INATIVO
        self.adulto.save()
        self.cliente(self.padre).post(self.url)
        self.assertNotIn("+5563999990014", self.whats.telefones())


@issue("s4-be-01", "uc7.2", "api")
class ConfirmarCienciaTest(ComEscalaPublicada):
    def confirmar(self, escalacao):
        token = carregar("gerar_token_ciencia")(escalacao)
        return self.cliente().post(f"/api/public/confirmar-ciencia/{token}/")

    def test_confirma_e_grava_no_banco(self):
        """Critério: o clique de confirmação de ciência reflete no banco em tempo real."""
        r = self.confirmar(self.e_adulto)
        self.assertStatus(r, 200)
        self.assertCampos(r.data, "status", "mensagem", "data_confirmacao")
        self.assertEqual(r.data["status"], "CONFIRMADO")
        self.e_adulto.refresh_from_db()
        self.assertIsNotNone(self.e_adulto.data_ciencia)
        self.e_menor.refresh_from_db()
        self.assertIsNone(self.e_menor.data_ciencia)

    def test_confirmar_de_novo_nao_muda_a_data(self):
        primeira = self.confirmar(self.e_adulto).data["data_confirmacao"]
        segunda = self.confirmar(self.e_adulto)
        self.assertStatus(segunda, 200)
        self.assertEqual(segunda.data["data_confirmacao"], primeira)

    def test_token_invalido_404(self):
        self.assertStatus(self.cliente().post("/api/public/confirmar-ciencia/lixo/"), 404)

    @issue("uc7.2-rnf-1.4")
    def test_token_de_ciencia_nao_serve_no_formulario(self):
        token = carregar("gerar_token_ciencia")(self.e_adulto)
        self.assertStatus(self.cliente().get(f"/api/public/disponibilidade/{token}/"), 404)


@issue("s4-be-01", "uc7.2-rn-16", "api")
class StatusConvocacoesTest(ComEscalaPublicada):
    def test_painel_de_convocacoes(self):
        self.cliente(self.padre).post(self.url)
        self.e_adulto.data_ciencia = f.quando(2026, 10, 20, 8)
        self.e_adulto.save()
        r = self.cliente(self.coord).get(f"/api/missas/{self.missa.pk}/status-convocacoes/")
        self.assertStatus(r, 200)
        por_id = {i["membro_id"]: i for i in itens(r)}
        self.assertEqual(set(por_id), {self.menor.pk, self.adulto.pk})
        self.assertCampos(por_id[self.adulto.pk], "membro_id", "nome", "destinatario", "status_envio",
                          "confirmou_ciencia", "data_ciencia")
        self.assertTrue(por_id[self.adulto.pk]["confirmou_ciencia"])
        self.assertFalse(por_id[self.menor.pk]["confirmou_ciencia"])
        self.assertIn("Ana Souza", por_id[self.menor.pk]["destinatario"])

    def test_sem_login(self):
        self.assertNaoAutenticado(self.cliente().get(f"/api/missas/{self.missa.pk}/status-convocacoes/"))
