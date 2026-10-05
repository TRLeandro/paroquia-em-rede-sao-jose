"""#S3-BE-03 — Algoritmo de Escala Prévia (Rodízio de Menor Histórico + FIFO) e Homologação.

Contrato:
  POST  /api/escalas/                     {calendario_id, pastoral_id} -> 201 {id, mes_ano, status: RASCUNHO}
  POST  /api/escalas/{id}/gerar-previa/   -> 200 {mensagem, total_missas, total_vagas, vagas_preenchidas, missas_incompletas}
  PATCH /api/escalas/{id}/submeter/       -> 200 {id, status: PENDENTE_HOMOLOGACAO}
  PATCH /api/escalas/{id}/homologar/      (Exclusivo Pároco) {acao: PUBLICAR} -> 200 {id, status: PUBLICADA, homologado_em}
  GET   /api/escalas/{id}/
Algoritmo (checklist): por missa, disponíveis da pastoral ordenados por
  (contagem_historico_escalacoes ASC, data_envio_disponibilidade ASC), até o limite de vagas.
Critérios de aceite:
  - Membros com menos participações anteriores são priorizados.
  - Em caso de empate de histórico, o membro que respondeu primeiro ganha a vaga.
  - Apenas o Pároco consegue homologar a escala para o status PUBLICADA.
A ordenação pura está em tests/unit/test_alocacao.py.
"""

from datetime import timedelta

from django.utils import timezone

from .. import fabricas as f
from ..base import BaseAPITest, conflito, issue
from ..interfaces import carregar


class ComCalendario(BaseAPITest):
    def setUp(self):
        super().setUp()
        self.cal = f.calendario(2026, 11, status=f.CAL_PUBLICADO)
        self.m1 = f.missa(self.cal, f.quando(2026, 11, 1, 7), "Missa Dominical", vagas_coroinhas=2)
        self.m2 = f.missa(self.cal, f.quando(2026, 11, 4, 19), "Missa Semanal", vagas_coroinhas=2)

    def criar_escala(self, usuario=None, pastoral=None, cal=None):
        return self.cliente(usuario or self.coord).post(
            "/api/escalas/", {"calendario_id": (cal or self.cal).pk, "pastoral_id": (pastoral or self.cor).pk},
            format="json")


@issue("s3-be-03", "uc5.1", "api")
class CadastrarEscalaTest(ComCalendario):
    def test_coordenador_cria_rascunho(self):
        r = self.criar_escala()
        self.assertStatus(r, 201)
        self.assertCampos(r.data, "id", "mes_ano", "status")
        self.assertEqual((r.data["mes_ano"], r.data["status"]), ("11/2026", f.ESC_RASCUNHO))

    @issue("uc5.1-rn-07")
    def test_coordenador_nao_cria_para_outra_pastoral(self):
        self.assertProibido(self.criar_escala(pastoral=self.aco))

    @issue("uc5.1-rn-07")
    def test_admin_cria_para_qualquer_pastoral(self):
        self.assertStatus(self.criar_escala(usuario=self.admin, pastoral=self.aco), 201)

    @issue("uc5.1-rn-08")
    def test_exige_calendario_aprovado(self):
        rascunho = f.calendario(2026, 12, status=f.CAL_RASCUNHO)
        self.assertStatus(self.criar_escala(cal=rascunho), 400)

    @issue("uc5.1-rn-09")
    def test_uma_escala_por_pastoral_no_mes(self):
        self.criar_escala()
        self.assertStatus(self.criar_escala(), 400, 409)
        self.assertStatus(self.criar_escala(usuario=self.coord_aco, pastoral=self.aco), 201)

    def test_detalhe(self):
        eid = self.criar_escala().data["id"]
        r = self.cliente(self.coord).get(f"/api/escalas/{eid}/")
        self.assertStatus(r, 200)
        self.assertEqual(r.data["status"], f.ESC_RASCUNHO)


@issue("s3-be-03", "uc5.2", "api")
class GerarPreviaTest(ComCalendario):
    def setUp(self):
        super().setUp()
        self.escala = f.escala(self.cal, self.cor)
        self.url = f"/api/escalas/{self.escala.pk}/gerar-previa/"
        self.t0 = timezone.now() - timedelta(days=3)

    def responder(self, membro, missas, minutos):
        for m in missas:
            f.disponibilidade(membro, m, self.t0 + timedelta(minutes=minutos))

    def historico(self, membro, n):
        """Cria n escalações em um mês anterior (histórico acumulado)."""
        antigo = f.calendario(2026, 9, status=f.CAL_PUBLICADO)
        for i in range(n):
            f.escalacao(f.missa(antigo, f.quando(2026, 9, 1 + i, 7)), membro)

    def escalados(self, missa):
        return set(f.M("Escalacao").objects.filter(missa=missa).values_list("membro__nome", flat=True))

    def test_resposta_do_contrato(self):
        a, b = f.membro("Ana", self.cor), f.membro("Bia", self.cor)
        self.responder(a, [self.m1], 1)
        self.responder(b, [self.m1], 2)
        r = self.cliente(self.coord).post(self.url)
        self.assertStatus(r, 200)
        self.assertCampos(r.data, "mensagem", "total_missas", "total_vagas", "vagas_preenchidas", "missas_incompletas")
        self.assertEqual((r.data["total_missas"], r.data["total_vagas"]), (2, 4))
        self.assertEqual((r.data["vagas_preenchidas"], r.data["missas_incompletas"]), (2, 1))

    @issue("uc5.2-rn-10")
    def test_menor_historico_tem_prioridade(self):
        """Critério: membros com menos participações anteriores são priorizados."""
        veterano, novo1, novo2 = f.membro("Veterano", self.cor), f.membro("Novo1", self.cor), f.membro("Novo2", self.cor)
        self.historico(veterano, 3)
        self.responder(veterano, [self.m1], 1)  # respondeu primeiro, mas serviu mais
        self.responder(novo1, [self.m1], 5)
        self.responder(novo2, [self.m1], 9)
        self.cliente(self.coord).post(self.url)
        self.assertEqual(self.escalados(self.m1), {"Novo1", "Novo2"})

    @issue("uc5.2-rn-11")
    def test_empate_no_historico_vence_quem_respondeu_primeiro(self):
        """Critério: em empate de histórico, quem respondeu primeiro ganha a vaga."""
        tarde, cedo, meio = f.membro("Tarde", self.cor), f.membro("Cedo", self.cor), f.membro("Meio", self.cor)
        self.responder(tarde, [self.m1], 30)
        self.responder(cedo, [self.m1], 1)
        self.responder(meio, [self.m1], 10)
        self.cliente(self.coord).post(self.url)
        self.assertEqual(self.escalados(self.m1), {"Cedo", "Meio"})

    def test_respeita_o_limite_de_vagas(self):
        for i in range(5):
            self.responder(f.membro(f"M{i}", self.cor), [self.m1], i)
        self.cliente(self.coord).post(self.url)
        self.assertEqual(len(self.escalados(self.m1)), 2)

    @issue("uc5.2-rn-12")
    def test_nunca_repete_membro_na_mesma_missa(self):
        a = f.membro("Ana", self.cor)
        self.responder(a, [self.m1, self.m2], 1)
        self.cliente(self.coord).post(self.url)
        self.cliente(self.coord).post(self.url)  # regerar (UC5.2 5a) não duplica
        self.assertEqual(f.M("Escalacao").objects.filter(membro=a, missa=self.m1).count(), 1)

    def test_escalacoes_automaticas(self):
        self.responder(f.membro("Ana", self.cor), [self.m1], 1)
        self.cliente(self.coord).post(self.url)
        self.assertEqual(f.M("Escalacao").objects.get(missa=self.m1).tipo_alocacao, f.AUTOMATICA)

    @issue("uc1.2-rn-03", "uc1.5-rn-09")
    def test_ignora_pendentes_e_inativos(self):
        self.responder(f.membro("Pend", self.cor, status=f.PENDENTE), [self.m1], 1)
        self.responder(f.membro("Inat", self.cor, status=f.INATIVO), [self.m1], 2)
        self.responder(f.membro("Ativo", self.cor), [self.m1], 3)
        self.cliente(self.coord).post(self.url)
        self.assertEqual(self.escalados(self.m1), {"Ativo"})

    @issue("uc5.1-rn-09")
    def test_so_aloca_membros_da_pastoral_da_escala(self):
        self.responder(f.membro("Acólito", self.aco), [self.m1], 1)
        self.cliente(self.coord).post(self.url)
        self.assertEqual(self.escalados(self.m1), set())

    def test_coordenador_de_outra_pastoral(self):
        self.assertProibido(self.cliente(self.coord_aco).post(self.url))


@issue("s3-be-03", "uc5.3", "uc5.4", "api")
class HomologarEscalaTest(ComCalendario):
    def setUp(self):
        super().setUp()
        self.escala = f.escala(self.cal, self.cor)
        self.base = f"/api/escalas/{self.escala.pk}/"

    def submeter(self, usuario=None):
        return self.cliente(usuario or self.coord).patch(self.base + "submeter/")

    def homologar(self, usuario):
        return self.cliente(usuario).patch(self.base + "homologar/", {"acao": "PUBLICAR"}, format="json")

    def test_coordenador_submete(self):
        r = self.submeter()
        self.assertStatus(r, 200)
        self.assertEqual((r.data["id"], r.data["status"]), (self.escala.pk, f.ESC_PENDENTE))

    def test_padre_publica(self):
        self.submeter()
        r = self.homologar(self.padre)
        self.assertStatus(r, 200)
        self.assertCampos(r.data, "id", "status", "homologado_em")
        self.assertEqual(r.data["status"], f.ESC_PUBLICADA)

    def test_coordenador_nao_publica(self):
        """Critério: apenas o Pároco homologa a escala para PUBLICADA."""
        self.submeter()
        self.assertProibido(self.homologar(self.coord))
        self.escala.refresh_from_db()
        self.assertEqual(self.escala.status, f.ESC_PENDENTE)

    @issue("uc5.4-rn-02")
    @conflito("Critério S3-BE-03: 'Apenas o Pároco homologa'; UC5.4-RN-02: 'Pároco e Administrador'.")
    def test_admin_publica(self):
        self.submeter()
        self.assertStatus(self.homologar(self.admin), 200)

    @issue("uc5.4-rn-16")
    def test_nao_publica_sem_passar_pelo_coordenador(self):
        """UC5.4-RN-16: homologação em duas etapas (Coordenador -> Pároco)."""
        self.assertStatus(self.homologar(self.padre), 400, 409)

    def test_nao_submete_duas_vezes(self):
        self.submeter()
        self.assertStatus(self.submeter(), 400, 409)

    @issue("uc5.4-rn-17")
    def test_publicar_bloqueia_o_formulario(self):
        """Checklist: ao PUBLICAR, bloqueia novos envios de disponibilidade do mês."""
        pedro = f.membro("Pedro", self.cor)
        token = carregar("gerar_token")(pedro, self.escala)
        self.submeter()
        self.homologar(self.padre)
        r = self.cliente().post(f"/api/public/disponibilidade/{token}/", {"missas_ids": [self.m1.pk]}, format="json")
        self.assertStatus(r, 410)
