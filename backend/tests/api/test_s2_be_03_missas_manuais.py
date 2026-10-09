"""#S2-BE-03 — CRUD de Missas Manuais e Missas Esporádicas de Última Hora com Convocação Direta.

Contrato:
  POST   /api/missas/  (Pároco ou Admin) {calendario_id, data_hora, titulo, is_solene, esporadica, vagas_coroinhas, vagas_acolitos}
         -> 201 {id, titulo, esporadica}
  PUT    /api/missas/{id}/      DELETE /api/missas/{id}/
  POST   /api/missas/{id}/convocar-ultima-hora/  (Exclusivo Pároco) {membros_ids, mensagem_personalizada}
         -> 200 {mensagem, convocados[{membro_id, nome, status_envio}]}
Checklist:
  - Missa de escala homologada não tem data alterada sem aviso prévio.
  - Convocação cria escalações com convocacao_direta=True e aciona o WhatsApp.
  - Exclusão de missa com membros escalados é restringida.
  - Testes para convocação direta e regras de concorrência.
Critérios de aceite:
  - Missa esporádica criada com sucesso e identificada com a flag esporadica=true.
  - Convocação direta associa os membros e agenda disparo de WhatsApp.
"""

from freezegun import freeze_time

from .. import fabricas as f
from ..base import BaseAPITest, ComWhatsAppFalso, conflito, issue

# Relógio fixo antes das missas dos testes (15/11/2026): sem isso, a partir dessa data a
# validação de "data no futuro" (UC3.1-RN-20) passaria a recusar os cadastros e edições válidos.
# 20/10/2026 09:00 em Palmas/São Paulo (UTC-3) = 12:00 UTC
AGORA_UTC = "2026-10-20 12:00:00"

NOVA = {
    "data_hora": "2026-11-15T20:00:00-03:00", "titulo": "Missa de Sétimo Dia - Família Rocha",
    "is_solene": False, "esporadica": True, "vagas_coroinhas": 2, "vagas_acolitos": 2,
}


@issue("s2-be-03", "uc4.2", "api")
@freeze_time(AGORA_UTC)
class CadastrarMissaTest(BaseAPITest):
    def setUp(self):
        super().setUp()
        self.cal = f.calendario(status=f.CAL_PUBLICADO)
        self.dados = {**NOVA, "calendario_id": self.cal.pk}

    def test_padre_cria_missa_esporadica(self):
        """Critério: missa esporádica criada com sucesso e com esporadica=true."""
        r = self.cliente(self.padre).post("/api/missas/", self.dados, format="json")
        self.assertStatus(r, 201)
        self.assertCampos(r.data, "id", "titulo", "esporadica")
        self.assertTrue(r.data["esporadica"])

    @issue("uc4.2-rn-27")
    def test_admin_cria(self):
        self.assertStatus(self.cliente(self.admin).post("/api/missas/", self.dados, format="json"), 201)

    @issue("uc4.2-rn-27")
    @conflito("Contrato S2-BE-03 diz 'POST /api/missas/ (Pároco ou Admin)'; o contexto da mesma issue diz "
              "'O Pároco ou Coordenadores podem adicionar celebrações avulsas'.")
    def test_coordenador_nao_cria(self):
        self.assertProibido(self.cliente(self.coord).post("/api/missas/", self.dados, format="json"))

    def test_campos_obrigatorios(self):
        r = self.cliente(self.padre).post("/api/missas/", {"calendario_id": self.cal.pk}, format="json")
        self.assertStatus(r, 400)
        for campo in ("data_hora", "titulo"):
            self.assertIn(campo, r.data)

    def test_vagas_negativas(self):
        r = self.cliente(self.padre).post("/api/missas/", {**self.dados, "vagas_coroinhas": -1}, format="json")
        self.assertStatus(r, 400)

    @issue("uc3.1-rn-20")
    def test_data_no_passado(self):
        """UC3.1-RN-20 (e S2-FE-03 'valida data no futuro')."""
        r = self.cliente(self.padre).post("/api/missas/", {**self.dados, "data_hora": "2020-01-01T10:00:00-03:00"},
                                          format="json")
        self.assertStatus(r, 400)


@issue("s2-be-03", "uc4.3", "uc4.5", "api")
@freeze_time(AGORA_UTC)
class EditarExcluirMissaTest(BaseAPITest):
    def setUp(self):
        super().setUp()
        self.cal = f.calendario(status=f.CAL_PUBLICADO)
        self.missa = f.missa(self.cal, f.quando(2026, 11, 15, 20), titulo="Avulsa", esporadica=True)
        self.url = f"/api/missas/{self.missa.pk}/"
        self.dados = {**NOVA, "calendario_id": self.cal.pk}

    def test_put(self):
        r = self.cliente(self.padre).put(self.url, {**self.dados, "titulo": "Missa Solene"}, format="json")
        self.assertStatus(r, 200)
        self.missa.refresh_from_db()
        self.assertEqual(self.missa.titulo, "Missa Solene")

    def test_delete_sem_escalados(self):
        self.assertStatus(self.cliente(self.padre).delete(self.url), 204)

    def test_delete_com_membros_escalados_e_restrito(self):
        """Checklist: restringir exclusão de missas com membros já escalados."""
        f.escalacao(self.missa, f.membro("Pedro", self.cor))
        self.assertStatus(self.cliente(self.padre).delete(self.url), 400, 409)
        self.assertTrue(f.M("Missa").objects.filter(pk=self.missa.pk).exists())

    @issue("uc4.3-rn-29")
    def test_nao_muda_data_de_missa_de_escala_publicada_sem_aviso(self):
        """Checklist: missa de escala homologada não pode ter a data alterada sem aviso prévio."""
        f.escala(self.cal, self.cor, status=f.ESC_PUBLICADA)
        f.escalacao(self.missa, f.membro("Pedro", self.cor))
        r = self.cliente(self.padre).put(self.url, {**self.dados, "data_hora": "2026-11-16T20:00:00-03:00"},
                                         format="json")
        self.assertStatus(r, 400, 409)
        self.missa.refresh_from_db()
        self.assertEqual(self.missa.data_hora, f.quando(2026, 11, 15, 20))


@issue("s2-be-03", "uc4.6", "api")
@freeze_time(AGORA_UTC)
class ConvocarUltimaHoraTest(ComWhatsAppFalso, BaseAPITest):
    def setUp(self):
        super().setUp()
        cal = f.calendario(status=f.CAL_PUBLICADO)
        self.missa = f.missa(cal, f.quando(2026, 11, 15, 20), esporadica=True)
        self.p1 = f.membro("Pedro Henrique", self.cor, telefone="+5563999990010")
        self.p2 = f.membro("João Victor", self.cor, telefone="+5563999990014")
        self.url = f"/api/missas/{self.missa.pk}/convocar-ultima-hora/"
        self.dados = {"membros_ids": [self.p1.pk, self.p2.pk],
                      "mensagem_personalizada": "Urgente: convocação para missa de última hora amanhã às 20h."}

    def test_padre_convoca(self):
        r = self.cliente(self.padre).post(self.url, self.dados, format="json")
        self.assertStatus(r, 200)
        self.assertCampos(r.data, "mensagem", "convocados")
        self.assertEqual(sorted(c["membro_id"] for c in r.data["convocados"]), sorted([self.p1.pk, self.p2.pk]))
        self.assertCampos(r.data["convocados"][0], "membro_id", "nome", "status_envio")

    def test_cria_escalacoes_com_convocacao_direta(self):
        """Critério: a convocação direta associa os membros (checklist: convocacao_direta=True)."""
        self.cliente(self.padre).post(self.url, self.dados, format="json")
        escs = f.M("Escalacao").objects.filter(missa=self.missa)
        self.assertEqual(sorted(e.membro_id for e in escs), sorted([self.p1.pk, self.p2.pk]))
        self.assertTrue(all(e.convocacao_direta for e in escs))

    def test_aciona_o_whatsapp(self):
        """Critério: a convocação agenda o disparo de WhatsApp."""
        self.cliente(self.padre).post(self.url, self.dados, format="json")
        self.assertEqual(sorted(self.whats.telefones()), ["+5563999990010", "+5563999990014"])
        self.assertIn("Urgente", self.whats.enviadas[0]["texto"])

    @issue("uc4.6-rn-34")
    def test_exclusivo_do_padre(self):
        for u in (self.coord, self.admin):
            self.assertProibido(self.cliente(u).post(self.url, self.dados, format="json"))
        self.assertFalse(f.M("Escalacao").objects.filter(missa=self.missa).exists())

    def test_lista_vazia(self):
        self.assertStatus(self.cliente(self.padre).post(self.url, {"membros_ids": []}, format="json"), 400)

    def test_membro_inexistente(self):
        r = self.cliente(self.padre).post(self.url, {"membros_ids": [999999]}, format="json")
        self.assertStatus(r, 400, 404)

    def test_convocar_de_novo_nao_duplica(self):
        """Checklist: regras de concorrência — o mesmo membro não entra duas vezes."""
        c = self.cliente(self.padre)
        c.post(self.url, {"membros_ids": [self.p1.pk]}, format="json")
        c.post(self.url, {"membros_ids": [self.p1.pk]}, format="json")
        self.assertEqual(f.M("Escalacao").objects.filter(missa=self.missa, membro=self.p1).count(), 1)

    @issue("uc1.2-rn-03")
    def test_nao_convoca_membro_pendente(self):
        pendente = f.membro("Pendente", self.cor, status=f.PENDENTE)
        r = self.cliente(self.padre).post(self.url, {"membros_ids": [pendente.pk]}, format="json")
        self.assertStatus(r, 400)
