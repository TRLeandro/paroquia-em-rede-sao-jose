"""Unitários do algoritmo da escala prévia (#S3-BE-03) — função pura, sem banco.

Regra do checklist: ordenar por (contagem_historico_escalacoes ASC, data_envio_disponibilidade ASC)
e preencher até o limite de vagas.
Critérios de aceite:
  - Membros com menos participações anteriores são priorizados.
  - Em caso de empate de histórico, quem respondeu primeiro ganha a vaga.
"""

from datetime import datetime, timedelta

from django.test import SimpleTestCase

from ..base import issue
from ..interfaces import carregar

T0 = datetime(2026, 10, 12, 8, 0)


def c(membro_id, historico, minutos):
    return {"membro_id": membro_id, "historico": historico, "data_envio": T0 + timedelta(minutes=minutos)}


@issue("s3-be-03", "uc5.2", "unit")
class AlocarVagasTest(SimpleTestCase):
    def alocar(self, candidatos, vagas):
        return [x["membro_id"] for x in carregar("alocar_vagas")(candidatos, vagas)]

    @issue("uc5.2-rn-10")
    def test_menor_historico_primeiro(self):
        candidatos = [c(1, 5, 0), c(2, 0, 30), c(3, 2, 10)]
        self.assertEqual(self.alocar(candidatos, 2), [2, 3])

    @issue("uc5.2-rn-11")
    def test_empate_desempata_por_quem_respondeu_primeiro(self):
        candidatos = [c(1, 1, 30), c(2, 1, 5), c(3, 1, 10)]
        self.assertEqual(self.alocar(candidatos, 2), [2, 3])

    @issue("uc6.1-rn-11")
    def test_desempate_ao_milissegundo(self):
        """UC6.1-RN-11: o timestamp tem precisão de milissegundos para o FIFO."""
        a = {"membro_id": 1, "historico": 0, "data_envio": T0 + timedelta(milliseconds=2)}
        b = {"membro_id": 2, "historico": 0, "data_envio": T0 + timedelta(milliseconds=1)}
        self.assertEqual(self.alocar([a, b], 1), [2])

    def test_historico_pesa_mais_que_a_ordem_de_resposta(self):
        candidatos = [c(1, 3, 0), c(2, 0, 999)]
        self.assertEqual(self.alocar(candidatos, 1), [2])

    def test_respeita_o_limite_de_vagas(self):
        candidatos = [c(i, 0, i) for i in range(10)]
        self.assertEqual(len(self.alocar(candidatos, 4)), 4)

    def test_menos_candidatos_que_vagas(self):
        self.assertEqual(self.alocar([c(1, 0, 0)], 4), [1])

    def test_sem_candidatos_ou_sem_vagas(self):
        self.assertEqual(self.alocar([], 3), [])
        self.assertEqual(self.alocar([c(1, 0, 0)], 0), [])

    @issue("uc5.2-rn-12")
    def test_mesmo_membro_nao_entra_duas_vezes(self):
        candidatos = [c(1, 0, 0), c(1, 0, 5), c(2, 0, 10)]
        self.assertEqual(self.alocar(candidatos, 3), [1, 2])

    def test_nao_altera_a_lista_recebida(self):
        candidatos = [c(1, 5, 0), c(2, 0, 30)]
        copia = [dict(x) for x in candidatos]
        self.alocar(candidatos, 1)
        self.assertEqual(candidatos, copia)

    def test_ordem_de_entrada_nao_importa(self):
        base = [c(1, 2, 0), c(2, 0, 20), c(3, 0, 10), c(4, 1, 5)]
        self.assertEqual(self.alocar(base, 3), self.alocar(list(reversed(base)), 3))
        self.assertEqual(self.alocar(base, 3), [3, 2, 4])


@issue("s3-be-03", "unit")
class AlocarVagasFifoTest(SimpleTestCase):
    def test_fifo_ignora_historico_e_segue_ordem_de_resposta(self):
        from administrativo.services.escala import alocar_vagas
        candidatos = [c(1, 0, 30), c(2, 9, 0), c(3, 5, 10)]
        self.assertEqual([x["membro_id"] for x in alocar_vagas(candidatos, 2, "FIFO")], [2, 3])
