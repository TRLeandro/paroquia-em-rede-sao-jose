"""#S3-BE-02 — Consolidação de Disponibilidades e Escalação à Força com Bloqueio de Duplicidade.

Contrato:
  GET    /api/missas/{id}/candidatos/  (Coordenador ou Pároco)
         -> {missa_id, titulo, vagas_totais, escalados[{id, nome, tipo_alocacao}],
             disponiveis_nao_escalados[{id, nome, historico_escalacoes, data_envio}],
             demais_membros_pastoral[{id, nome, motivo}]}
  POST   /api/missas/{id}/escalar-forca/  {membro_id, justificativa}
         -> 201 {status: ALOCADO, membro, tipo_alocacao: FORCADO} | 409 {detail}
  DELETE /api/missas/{id}/remover-escalacao/{membro_id}/ -> 200 {status: REMOVIDO}
Checklist: UniqueConstraint (missa, membro); escalação forçada atômica; teste de concorrência.
Critérios de aceite:
  - Tentativa de duplicar membro na mesma missa retorna 409 Conflict.
  - Coordenador consegue remover membro alocado e adicionar outro membro de imediato.
"""

import threading
import unittest
from datetime import timedelta

from django.db import IntegrityError, connection, transaction
from django.test import TransactionTestCase
from django.utils import timezone

from .. import fabricas as f
from ..base import BaseAPITest, issue


class ComMissa(BaseAPITest):
    def setUp(self):
        super().setUp()
        self.cal = f.calendario(status=f.CAL_PUBLICADO)
        self.missa = f.missa(self.cal, f.quando(2026, 11, 1, 7), "Missa Dominical", vagas_coroinhas=4)
        self.escala = f.escala(self.cal, self.cor)
        self.pedro = f.membro("Pedro Henrique", self.cor, telefone="+5563999990010")
        self.lucas = f.membro("Lucas Lima", self.cor, telefone="+5563999990012")
        self.gabriel = f.membro("Gabriel Alves", self.cor, telefone="+5563999990015")
        self.acolito = f.membro("Acólito", self.aco, telefone="+5563999990030")

    def escalar(self, usuario, membro, justificativa="Combinado verbalmente para suprir vaga"):
        return self.cliente(usuario).post(f"/api/missas/{self.missa.pk}/escalar-forca/",
                                          {"membro_id": membro.pk, "justificativa": justificativa}, format="json")

    def remover(self, usuario, membro):
        return self.cliente(usuario).delete(f"/api/missas/{self.missa.pk}/remover-escalacao/{membro.pk}/")


@issue("s3-be-02", "uc6.2", "api")
class CandidatosTest(ComMissa):
    def setUp(self):
        super().setUp()
        f.escalacao(self.missa, self.pedro)
        agora = timezone.now()
        f.disponibilidade(self.lucas, self.missa, agora - timedelta(hours=2))
        f.disponibilidade(self.gabriel, self.missa, agora - timedelta(hours=5))  # respondeu antes

    def test_painel_da_missa(self):
        r = self.cliente(self.coord).get(f"/api/missas/{self.missa.pk}/candidatos/")
        self.assertStatus(r, 200)
        self.assertCampos(r.data, "missa_id", "titulo", "vagas_totais", "escalados",
                          "disponiveis_nao_escalados", "demais_membros_pastoral")
        self.assertEqual(r.data["missa_id"], self.missa.pk)
        self.assertEqual([e["id"] for e in r.data["escalados"]], [self.pedro.pk])
        self.assertCampos(r.data["disponiveis_nao_escalados"][0], "id", "nome", "historico_escalacoes", "data_envio")

    @issue("uc6.2-rn-24")
    def test_disponiveis_em_ordem_de_resposta(self):
        """UC6.2-RN-24: disponíveis ordenados pelo momento do envio (FIFO)."""
        r = self.cliente(self.padre).get(f"/api/missas/{self.missa.pk}/candidatos/")
        self.assertEqual([d["id"] for d in r.data["disponiveis_nao_escalados"]], [self.gabriel.pk, self.lucas.pk])

    @issue("uc6.2-rn-07")
    def test_coordenador_so_ve_a_sua_pastoral(self):
        r = self.cliente(self.coord).get(f"/api/missas/{self.missa.pk}/candidatos/")
        ids = [m["id"] for lista in ("escalados", "disponiveis_nao_escalados", "demais_membros_pastoral")
               for m in r.data[lista]]
        self.assertNotIn(self.acolito.pk, ids)

    @issue("uc6.2-rnf-1.3")
    def test_sem_login(self):
        self.assertNaoAutenticado(self.cliente().get(f"/api/missas/{self.missa.pk}/candidatos/"))


@issue("s3-be-02", "uc6.3", "api")
class EscalarForcaTest(ComMissa):
    def test_escala_sem_disponibilidade_informada(self):
        r = self.escalar(self.coord, self.gabriel)
        self.assertStatus(r, 201)
        self.assertEqual((r.data["status"], r.data["tipo_alocacao"]), ("ALOCADO", f.FORCADO))
        self.assertEqual(r.data["membro"], "Gabriel Alves")
        esc = f.M("Escalacao").objects.get(missa=self.missa, membro=self.gabriel)
        self.assertEqual(esc.tipo_alocacao, f.FORCADO)

    @issue("uc6.3-rnf-4.2")
    def test_duplicar_na_mesma_missa_409(self):
        """Critério: duplicar membro na mesma missa retorna 409 Conflict."""
        self.escalar(self.coord, self.gabriel)
        r = self.escalar(self.coord, self.gabriel)
        self.assertStatus(r, 409)
        self.assertTrue(r.data.get("detail"))
        self.assertEqual(f.M("Escalacao").objects.filter(missa=self.missa, membro=self.gabriel).count(), 1)

    def test_padre_escala(self):
        self.assertStatus(self.escalar(self.padre, self.gabriel), 201)

    @issue("uc6.3-rn-25")
    def test_coordenador_nao_escala_membro_de_outra_pastoral(self):
        self.assertProibido(self.escalar(self.coord, self.acolito))

    @issue("uc1.2-rn-03")
    def test_membro_pendente_ou_inativo(self):
        for status, ativo in ((f.PENDENTE, True), (f.APROVADO, False)):
            m = f.membro(f"M {status} {ativo}", self.cor, status=status, ativo=ativo)
            self.assertStatus(self.escalar(self.coord, m), 400)

    def test_sem_login(self):
        self.assertNaoAutenticado(self.escalar(None, self.gabriel))

    # ---------------------------------------------------------------- remover
    def test_remove_e_adiciona_outro_de_imediato(self):
        """Critério: coordenador remove membro alocado e adiciona outro de imediato."""
        self.escalar(self.coord, self.pedro)
        r = self.remover(self.coord, self.pedro)
        self.assertStatus(r, 200)
        self.assertEqual(r.data["status"], "REMOVIDO")
        self.assertStatus(self.escalar(self.coord, self.lucas), 201)
        ids = list(f.M("Escalacao").objects.filter(missa=self.missa).values_list("membro_id", flat=True))
        self.assertEqual(ids, [self.lucas.pk])

    def test_remover_quem_nao_esta_escalado(self):
        self.assertStatus(self.remover(self.coord, self.lucas), 404)

    def test_coordenador_nao_remove_de_outra_pastoral(self):
        f.escalacao(self.missa, self.acolito)
        self.assertStatus(self.remover(self.coord, self.acolito), 403, 404)


@issue("s3-be-02", "uc6.3-rnf-4.2", "unit")
class RestricaoNoBancoTest(BaseAPITest):
    def test_unique_constraint_missa_membro(self):
        """Checklist: UniqueConstraint(fields=['missa', 'membro']) no banco."""
        cal = f.calendario(status=f.CAL_PUBLICADO)
        missa = f.missa(cal, f.quando(2026, 11, 1, 7))
        m = f.membro("Pedro", self.cor)
        f.escalacao(missa, m)
        with self.assertRaises(IntegrityError), transaction.atomic():
            f.escalacao(missa, m)


@issue("s3-be-02", "uc6.3-rnf-4.2", "api", "postgres")
@unittest.skipUnless(connection.vendor == "postgresql", "concorrência real só no PostgreSQL")
class ConcorrenciaTest(TransactionTestCase):
    """Checklist: duas requisições simultâneas não duplicam o mesmo membro."""

    def test_duas_requisicoes_simultaneas(self):
        from rest_framework.test import APIClient

        cor = f.pastoral("Coroinhas")
        coord = f.usuario("coord@paroquia.org", f.COORDENADOR, pastoral=cor)
        cal = f.calendario(status=f.CAL_PUBLICADO)
        missa = f.missa(cal, f.quando(2026, 11, 1, 7))
        f.escala(cal, cor)
        m = f.membro("Pedro", cor)
        status, barreira = [], threading.Barrier(2)

        def chamar():
            c = APIClient()
            c.force_authenticate(coord)
            barreira.wait()
            status.append(c.post(f"/api/missas/{missa.pk}/escalar-forca/", {"membro_id": m.pk}, format="json").status_code)
            connection.close()

        threads = [threading.Thread(target=chamar) for _ in range(2)]
        for t in threads:
            t.start()
        for t in threads:
            t.join()
        self.assertEqual(sorted(status), [201, 409])
        self.assertEqual(f.M("Escalacao").objects.filter(missa=missa, membro=m).count(), 1)
