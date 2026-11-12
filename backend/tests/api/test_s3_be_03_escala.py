"""S3-BE-03: rodízio, FIFO, isolamento e aprovação.

O Coordenador monta e envia ao pároco; Pároco e Admin também montam e publicam direto
da montagem (sem precisar do envio). O Coordenador nunca publica.
"""
from datetime import timedelta

from django.utils import timezone

from administrativo.models import Escalacao
from administrativo.services.escala import gerar_previa
from tests import fabricas as f
from tests.base import BaseAPITest, ComWhatsAppFalso, issue


@issue("s3-be-03")
class PreviaTest(ComWhatsAppFalso, BaseAPITest):
    def setUp(self):
        super().setUp()
        self.cal = f.calendario(status=f.CAL_PUBLICADO)
        self.cal.status_escala = "EM_COLETA"
        self.cal.fim_coleta = timezone.now() - timedelta(seconds=1)
        self.cal.save()
        self.m1 = f.missa(self.cal, f.quando(2026, 11, 1), vagas_coroinhas=1)
        self.m2 = f.missa(self.cal, f.quando(2026, 11, 8), vagas_coroinhas=1)
        self.ana, self.bia = f.membro("Ana", self.cor), f.membro("Bia", self.cor)
        self.base = f"/api/escalas-mes/{self.cal.pk}/"
        self.c = self.cliente(self.coord)

    def responder(self, m, missa, minutos=0):
        f.disponibilidade(m, missa, timezone.now() + timedelta(minutes=minutos))

    def previa(self):
        return self.c.post(self.base + "gerar-escala-previa/")

    def test_fifo(self):
        self.responder(self.ana, self.m1, 10)
        self.responder(self.bia, self.m1, 0)
        self.assertStatus(self.previa(), 200)
        self.assertEqual(Escalacao.objects.get().membro_id, self.bia.pk)

    def test_previa_nao_carrega_pastorais_individualmente(self):
        self.responder(self.ana, self.m1)
        # Mês com duas missas: leitura das vagas, candidatos, histórico e existentes,
        # funções ocupadas e habilidades de quem entrou, mais uma inserção;
        # sem consultas extras para materializar cada Pastoral.
        with self.assertNumQueries(12):
            gerar_previa(self.cal, self.cor.pk)
        self.assertEqual(Escalacao.objects.get().membro_id, self.ana.pk)

    def test_previa_escolhe_quem_chegou_primeiro(self):
        antigo = f.missa(f.calendario(2026, 10), f.quando(2026, 10, 1))
        f.escalacao(antigo, self.ana)  # pelo rodízio, Bia entraria
        self.responder(self.ana, self.m1, 0)
        self.responder(self.bia, self.m1, 30)
        self.assertStatus(self.c.post(self.base + "gerar-escala-previa/", {"algoritmo": "FIFO"}, format="json"), 200)
        self.assertEqual(Escalacao.objects.get(missa=self.m1).membro_id, self.ana.pk)

    def test_previa_recusa_algoritmo_desconhecido(self):
        self.assertStatus(self.c.post(self.base + "gerar-escala-previa/", {"algoritmo": "X"}, format="json"), 400)

    def test_previa_sorteia_funcao_entre_as_habilidades_sem_repetir(self):
        from administrativo.models import FuncaoPastoral

        self.m1.vagas.update(vagas=2)
        cruz = FuncaoPastoral.objects.create(pastoral=self.cor, nome="Cruz")
        vela = FuncaoPastoral.objects.create(pastoral=self.cor, nome="Vela")
        self.ana.habilidades.set([cruz])
        self.bia.habilidades.set([cruz, vela])
        for m in (self.ana, self.bia):
            self.responder(m, self.m1)
        self.assertStatus(self.previa(), 200)
        funcoes = dict(Escalacao.objects.filter(missa=self.m1).values_list("membro_id", "funcao_id"))
        # Ana só sabe Cruz; Bia fica com a outra para não repetir.
        self.assertEqual(funcoes, {self.ana.pk: cruz.pk, self.bia.pk: vela.pk})

    def test_previa_nao_sorteia_funcao_de_outra_categoria(self):
        from administrativo.models import FuncaoPastoral

        naveta = FuncaoPastoral.objects.create(pastoral=self.cor, nome="Naveta", tipos_missa=["SOLENE"])
        self.ana.habilidades.set([naveta])
        self.responder(self.ana, self.m1)
        self.previa()
        self.assertIsNone(Escalacao.objects.get().funcao_id)

    def test_previa_ignora_missa_de_ultima_hora(self):
        # Convocação direta: a missa já está montada e o algoritmo não mexe nela.
        self.m1.vagas.update(vagas=2)
        Escalacao.objects.create(missa=self.m1, membro=self.ana, convocacao_direta=True)
        self.responder(self.bia, self.m1)
        self.previa()
        self.assertEqual(list(Escalacao.objects.filter(missa=self.m1).values_list("membro_id", flat=True)),
                         [self.ana.pk])

    def test_previa_sem_habilidade_fica_sem_funcao(self):
        self.responder(self.ana, self.m1)
        self.previa()
        self.assertIsNone(Escalacao.objects.get().funcao_id)

    def test_historico_prioritario(self):
        antigo = f.missa(f.calendario(2026, 10), f.quando(2026, 10, 1))
        f.escalacao(antigo, self.ana)
        self.responder(self.ana, self.m1, 0)
        self.responder(self.bia, self.m1, 30)
        self.previa()
        self.assertEqual(Escalacao.objects.get(missa=self.m1).membro_id, self.bia.pk)

    def test_rodizio_acumula_no_mes(self):
        for m in (self.ana, self.bia):
            self.responder(m, self.m1)
            self.responder(m, self.m2)
        self.previa()
        self.assertEqual(set(Escalacao.objects.values_list("membro_id", flat=True)), {self.ana.pk, self.bia.pk})

    def test_limite_e_idempotencia(self):
        for m in (self.ana, self.bia):
            self.responder(m, self.m1)
        self.previa()
        primeira = list(Escalacao.objects.values_list("membro_id", flat=True))
        self.previa()
        self.assertEqual(list(Escalacao.objects.values_list("membro_id", flat=True)), primeira)
        self.assertEqual(len(primeira), 1)

    def test_nao_aloca_pendentes_inativos(self):
        for m in (f.membro("Pendente", self.cor, status=f.PENDENTE), f.membro("Inativo", self.cor, ativo=False)):
            self.responder(m, self.m1)
        self.previa()
        self.assertFalse(Escalacao.objects.exists())

    def test_preserva_outra_pastoral(self):
        outro = f.membro("Acólito", self.aco)
        f.escalacao(self.m1, outro)
        self.responder(self.ana, self.m1)
        self.previa()
        self.assertTrue(Escalacao.objects.filter(membro=outro).exists())

    def test_sem_disponiveis_deixa_vagas_abertas(self):
        self.previa()
        self.assertFalse(Escalacao.objects.exists())
        self.cal.refresh_from_db()
        self.assertEqual(self.cal.status_escala, "EM_MONTAGEM")

    def test_padre_publica_direto_da_montagem(self):
        self.previa()
        self.assertStatus(self.c.post(self.base + "publicar/"), 403)
        self.assertStatus(self.cliente(self.padre).post(self.base + "publicar/"), 200)
        self.cal.refresh_from_db()
        self.assertEqual(self.cal.status_escala, "PUBLICADA")

    def test_nao_publica_antes_da_montagem(self):
        self.assertStatus(self.cliente(self.padre).post(self.base + "publicar/"), 400)

    def test_envio_e_publicacao(self):
        self.previa()
        self.assertStatus(self.c.post(self.base + "enviar-para-aprovacao/"), 200)
        self.assertStatus(self.c.post(self.base + "publicar/"), 403)
        self.assertStatus(self.cliente(self.padre).post(self.base + "publicar/"), 200)
        self.cal.refresh_from_db()
        self.assertEqual(self.cal.status_escala, "PUBLICADA")

    def test_admin_publica(self):
        self.previa()
        self.c.post(self.base + "enviar-para-aprovacao/")
        self.assertStatus(self.cliente(self.admin).post(self.base + "publicar/"), 200)

    def test_segundo_envio_rejeitado(self):
        self.previa()
        self.c.post(self.base + "enviar-para-aprovacao/")
        self.assertStatus(self.c.post(self.base + "enviar-para-aprovacao/"), 400)

    def test_publicacao_nao_duplica_disparo(self):
        self.responder(self.ana, self.m1)
        self.previa()
        self.c.post(self.base + "enviar-para-aprovacao/")
        self.cliente(self.padre).post(self.base + "publicar/")
        self.assertEqual(len(self.whats.enviadas), 1)
        self.assertTrue(self.whats.enviadas[0]["arquivo"].startswith(b"%PDF"))
        self.assertStatus(self.cliente(self.padre).post(self.base + "publicar/"), 400)
        self.assertEqual(len(self.whats.enviadas), 1)

    def test_previas_fora_fluxo(self):
        for estado in ("RASCUNHO", "AGUARDANDO_APROVACAO", "PUBLICADA"):
            self.cal.status_escala = estado
            self.cal.save()
            self.assertStatus(self.previa(), 400)

    def test_nao_encerra_coleta_antes_prazo(self):
        self.cal.fim_coleta = timezone.now() + timedelta(days=1)
        self.cal.save()
        self.assertStatus(self.previa(), 400)
        self.cal.refresh_from_db()
        self.assertEqual(self.cal.status_escala, "EM_COLETA")

    def test_preserva_convocacao_direta_na_previa(self):
        f.escalacao(self.m1, self.ana)
        self.responder(self.ana, self.m1)  # ciência da convocação
        self.responder(self.bia, self.m2)
        self.previa()
        self.assertTrue(Escalacao.objects.filter(missa=self.m1, membro=self.ana).exists())
        self.assertTrue(Escalacao.objects.filter(missa=self.m2, membro=self.bia).exists())
