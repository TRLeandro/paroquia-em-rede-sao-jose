"""#S4-BE-03 — Rotinas Assíncronas (Lembretes 24h), Testes de Integração E2E e LGPD.

Checklist:
  - Celery Worker + Beat com Redis; tarefas enviar_lembretes_24h e encerrar_coletas_expiradas.
  - enviar_lembretes_24h: missas entre 23h e 25h à frente recebem lembrete com link de confirmação.
  - encerrar_coletas_expiradas: bloqueia coletas com mais de 5 dias corridos.
  - Comandos alternativos: manage.py enviar_lembretes e manage.py encerrar_coletas.
Critérios de aceite:
  - Comandos e tarefas executam sem erros.
  - Cobertura de testes valida o ciclo completo de um mês (do calendário à notificação).
"""

from datetime import time

from django.conf import settings
from django.core.management import call_command
from freezegun import freeze_time

from .. import fabricas as f
from ..base import BaseAPITest, ComWhatsAppFalso, issue, lacuna
from ..interfaces import carregar

# 31/10/2026 08:00 em Palmas/São Paulo (UTC-3) = 11:00 UTC
AGORA_UTC = "2026-10-31 11:00:00"


@issue("s4-be-03", "uc7.1", "api")
@freeze_time(AGORA_UTC)
class LembretesTest(ComWhatsAppFalso, BaseAPITest):
    def setUp(self):
        super().setUp()
        self.cal = f.calendario(2026, 11, status=f.CAL_PUBLICADO)
        self.escala = f.escala(self.cal, self.cor, status=f.ESC_PUBLICADA)
        self.em_24h = f.missa(self.cal, f.quando(2026, 11, 1, 8), "Dentro da janela")
        self.em_26h = f.missa(self.cal, f.quando(2026, 11, 1, 10), "Depois da janela")
        self.em_22h = f.missa(self.cal, f.quando(2026, 11, 1, 6), "Antes da janela")
        f.escalacao(self.em_22h, f.membro("Cedo Demais", self.cor, telefone="+5563999990098"))
        self.adulto = f.membro("João Victor", self.cor, telefone="+5563999990014")
        self.menor = f.menor("Pedro", self.cor, resp=f.responsavel("Ana Souza", "+5563999990002"))
        f.escalacao(self.em_24h, self.adulto)
        f.escalacao(self.em_24h, self.menor)
        f.escalacao(self.em_26h, f.membro("Fora", self.cor, telefone="+5563999990099"))

    def test_comando_envia_so_para_a_janela_de_24h(self):
        self.processar(call_command, "enviar_lembretes")
        tels = self.whats.telefones()
        self.assertIn("+5563999990014", tels)
        self.assertNotIn("+5563999990099", tels)  # 26h à frente
        self.assertNotIn("+5563999990098", tels)  # 22h à frente

    @issue("uc7.1-rn-15")
    def test_menor_recebe_pelo_responsavel(self):
        self.processar(call_command, "enviar_lembretes")
        self.assertIn("+5563999990002", self.whats.telefones())

    def test_lembrete_tem_link_de_confirmacao(self):
        self.processar(call_command, "enviar_lembretes")
        texto = next(m["texto"] for m in self.whats.enviadas if m["telefone"] == "+5563999990014")
        self.assertRegex(texto, r"https?://\S+")

    @issue("uc7.1-rn-13")
    def test_so_escala_publicada(self):
        self.escala.status = f.ESC_PENDENTE
        self.escala.save()
        self.processar(call_command, "enviar_lembretes")
        self.assertEqual(self.whats.enviadas, [])

    @issue("uc1.5-rn-09")
    def test_membro_inativo_nao_recebe(self):
        self.adulto.status = f.INATIVO
        self.adulto.save()
        self.processar(call_command, "enviar_lembretes")
        self.assertNotIn("+5563999990014", self.whats.telefones())

    def test_tarefa_celery_faz_o_mesmo(self):
        self.processar(carregar("task_enviar_lembretes_24h"))
        self.assertIn("+5563999990014", self.whats.telefones())


@issue("s4-be-03", "api")
class EncerrarColetasTest(BaseAPITest):
    def test_comando_executa_sem_erros(self):
        """Critério: comandos e tarefas executam sem erros."""
        call_command("encerrar_coletas")

    def test_tarefa_celery_executa_sem_erros(self):
        carregar("task_encerrar_coletas_expiradas")()

    @lacuna("A issue não define o que muda quando a coleta é encerrada (status da escala? campo de fim?). "
            "Sem isso não há efeito observável para testar além do 410 do Magic Link.")
    def test_coleta_com_mais_de_5_dias_fica_bloqueada(self):
        pass


@issue("s4-be-03", "infra")
class CeleryBeatTest(BaseAPITest):
    def test_beat_agenda_as_duas_tarefas(self):
        agenda = getattr(settings, "CELERY_BEAT_SCHEDULE", {})
        tarefas = " ".join(str(v.get("task", "")) for v in agenda.values())
        self.assertIn("enviar_lembretes_24h", tarefas)
        self.assertIn("encerrar_coletas_expiradas", tarefas)

    def test_broker_redis(self):
        self.assertTrue(str(getattr(settings, "CELERY_BROKER_URL", "")).startswith("redis://"))


@issue("s4-be-03", "e2e", "api")
class CicloCompletoDoMesTest(ComWhatsAppFalso, BaseAPITest):
    """Critério: ciclo completo de um mês, do calendário à notificação e à ciência."""

    def test_ciclo_completo(self):
        coord, padre, pub = self.cliente(self.coord), self.cliente(self.padre), self.cliente()
        f.config_grade(0, time(7, 0), "Missa Dominical", vagas_coroinhas=2, vagas_acolitos=0)
        ana, bia, caio = (f.membro(n, self.cor, telefone=t) for n, t in
                          (("Ana", "+5563999990001"), ("Bia", "+5563999990002"), ("Caio", "+5563999990003")))

        with freeze_time("2026-10-05 12:00:00"):
            # 1. calendário: coordenador cria, pároco homologa, missas geradas pela grade
            cal = coord.post("/api/calendarios/", {"ano": 2026, "mes": 11}, format="json")
            self.assertStatus(cal, 201)
            cal_id = cal.data["id"]
            self.assertStatus(padre.patch(f"/api/calendarios/{cal_id}/homologar/", {"acao": "APROVAR"},
                                          format="json"), 200)
            self.assertStatus(padre.post(f"/api/calendarios/{cal_id}/gerar-missas/"), 200, 201)
            missas = list(f.M("Missa").objects.filter(calendario_id=cal_id).order_by("data_hora"))
            self.assertEqual(len(missas), 5)  # 5 domingos em nov/2026

            # 2. escala do mês da pastoral
            esc = coord.post("/api/escalas/", {"calendario_id": cal_id, "pastoral_id": self.cor.pk}, format="json")
            self.assertStatus(esc, 201)
            escala = f.M("EscalaMes").objects.get(pk=esc.data["id"])

        # 3. disponibilidade por Magic Link (Ana responde antes de Bia; Caio só no 1º domingo)
        gerar = carregar("gerar_token")
        for quando, membro, escolhidas in (("2026-10-06 10:00:00", ana, missas[:2]),
                                           ("2026-10-06 11:00:00", bia, missas[:2]),
                                           ("2026-10-07 09:00:00", caio, missas[:1])):
            with freeze_time(quando):
                url = f"/api/public/disponibilidade/{gerar(membro, escala)}/"
                self.assertStatus(pub.post(url, {"missas_ids": [m.pk for m in escolhidas]}, format="json"), 200)

        with freeze_time("2026-10-11 12:00:00"):
            # 4. prévia: domingo 1 -> Ana e Bia (FIFO, 2 vagas); domingo 2 -> Ana e Bia
            previa = coord.post(f"/api/escalas/{escala.pk}/gerar-previa/")
            self.assertStatus(previa, 200)
            self.assertEqual(previa.data["vagas_preenchidas"], 4)

            # 5. homologação em duas etapas
            self.assertStatus(coord.patch(f"/api/escalas/{escala.pk}/submeter/"), 200)
            self.assertStatus(padre.patch(f"/api/escalas/{escala.pk}/homologar/", {"acao": "PUBLICAR"},
                                          format="json"), 200)

            # 6. formulário fechado após a publicação
            url_caio = f"/api/public/disponibilidade/{gerar(caio, escala)}/"
            self.assertStatus(pub.get(url_caio), 410)

            # 7. convocações no WhatsApp
            self.assertStatus(coord.post(f"/api/escalas/{escala.pk}/disparar-convocacoes/"), 200, 202)
            self.assertIn("+5563999990001", self.whats.telefones())

            # 8. Ana confirma ciência
            esc_ana = f.M("Escalacao").objects.filter(membro=ana).order_by("missa__data_hora").first()
            token = carregar("gerar_token_ciencia")(esc_ana)
            self.assertStatus(pub.post(f"/api/public/confirmar-ciencia/{token}/"), 200)
            esc_ana.refresh_from_db()
            self.assertIsNotNone(esc_ana.data_ciencia)

            # 9. dashboard reflete o mês
            d = coord.get("/api/relatorios/dashboard/", {"mes": 11, "ano": 2026}).data
            self.assertEqual(d["total_missas_mes"], 5)
            self.assertEqual(len(d["missas_com_deficit"]), 3)  # domingos 3, 4 e 5 sem ninguém
