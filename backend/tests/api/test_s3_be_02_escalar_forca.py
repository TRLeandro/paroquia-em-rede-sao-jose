"""S3-BE-02: montagem manual e unicidade inclusive em concorrência real."""

import threading

from django.db import IntegrityError, connection, transaction
from django.test import TransactionTestCase

from administrativo.models import Escalacao
from tests import fabricas as f
from tests.base import BaseAPITest, issue


@issue("s3-be-02")
class EscalarTest(BaseAPITest):
    def setUp(self):
        super().setUp()
        self.cal = f.calendario(status=f.CAL_PUBLICADO)
        f.escala(self.cal)
        self.missa = f.missa(self.cal, f.quando(2026, 11, 1))
        self.m = f.membro("Ana", self.cor)
        self.outro = f.membro("Outra", self.aco)
        self.url = f"/api/missas/{self.missa.pk}/escalacoes/"
        self.c = self.cliente(self.coord)

    def test_escala_sem_disponibilidade(self):
        self.assertStatus(self.c.post(self.url, {"membro_id": self.m.pk}), 201)
        self.assertEqual(Escalacao.objects.get().membro_id, self.m.pk)

    def test_duplicidade_idempotente(self):
        for _ in range(2):
            self.assertStatus(self.c.post(self.url, {"membro_id": self.m.pk}), 201)
        self.assertEqual(Escalacao.objects.count(), 1)

    def test_restricao_banco(self):
        f.escalacao(self.missa, self.m)
        with self.assertRaises(IntegrityError), transaction.atomic():
            f.escalacao(self.missa, self.m)

    def test_remove_e_adiciona(self):
        self.c.post(self.url, {"membro_id": self.m.pk})
        self.assertStatus(self.c.delete(self.url + f"{self.m.pk}/"), 204)
        self.assertStatus(self.c.post(self.url, {"membro_id": f.membro("Bia", self.cor).pk}), 201)
        self.assertEqual(Escalacao.objects.get().membro.nome_completo, "Bia")

    def test_remover_inexistente(self):
        self.assertStatus(self.c.delete(self.url + f"{self.m.pk}/"), 404)

    def test_outra_pastoral_403(self):
        self.assertStatus(self.c.post(self.url, {"membro_id": self.outro.pk}), 403)
        f.escalacao(self.missa, self.outro)
        self.assertStatus(self.c.delete(self.url + f"{self.outro.pk}/"), 403)
        self.assertEqual(Escalacao.objects.count(), 1)

    def test_padre_admin_globais(self):
        for u in (self.padre, self.admin):
            self.assertStatus(self.cliente(u).post(self.url, {"membro_id": self.outro.pk}), 201)

    def test_pendentes_inativos(self):
        for m in (f.membro("Pendente", self.cor, status=f.PENDENTE), f.membro("Inativo", self.cor, ativo=False)):
            self.assertStatus(self.c.post(self.url, {"membro_id": m.pk}), 404)

    def test_pastoral_sem_vagas(self):
        self.missa.vagas.filter(pastoral=self.cor).delete()
        self.assertStatus(self.c.post(self.url, {"membro_id": self.m.pk}), 403)

    def test_publicada_nao_altera(self):
        self.cal.status_escala = "PUBLICADA"
        self.cal.save()
        self.assertStatus(self.c.post(self.url, {"membro_id": self.m.pk}), 400)

    def test_sem_login(self):
        self.assertStatus(self.cliente().post(self.url, {"membro_id": self.m.pk}), 401)

    def test_painel_isola_pastoral(self):
        f.escalacao(self.missa, self.m)
        f.escalacao(self.missa, self.outro)
        r = self.c.get(f"/api/escalas-mes/{self.cal.pk}/escala/")
        escalados = [{k: e[k] for k in ("membro_id", "nome")} for e in r.data["missas"][0]["escalados"]]
        self.assertEqual(escalados, [{"membro_id": self.m.pk, "nome": "Ana", "pastoral_id": self.m.pastoral_id}])
        self.assertEqual([v["pastoral_id"] for v in r.data["missas"][0]["vagas"]], [self.cor.pk])

    def test_filtro_outra_pastoral_403(self):
        self.assertStatus(self.c.get(f"/api/escalas-mes/{self.cal.pk}/escala/", {"pastoral": self.aco.pk}), 403)

    def test_painel_grupos(self):
        f.disponibilidade(self.m, self.missa)
        r = self.c.get(f"/api/escalas-mes/{self.cal.pk}/escala/")
        self.assertEqual(r.data["missas"][0]["disponiveis"], [{"membro_id": self.m.pk, "nome": "Ana", "pastoral_id": self.m.pastoral_id}])
        f.escalacao(self.missa, self.m)
        r = self.c.get(f"/api/escalas-mes/{self.cal.pk}/escala/")
        self.assertEqual(r.data["missas"][0]["disponiveis"], [])


@issue("s3-be-02", "postgres")
class ConcorrenciaTest(TransactionTestCase):
    def test_duas_requisicoes_mesmo_membro(self):
        from rest_framework.test import APIClient

        cor = f.pastoral("Coroinhas")
        coord = f.usuario("coord@example.test", f.COORDENADOR, pastoral=cor)
        cal = f.calendario(status=f.CAL_PUBLICADO)
        f.escala(cal)
        missa = f.missa(cal, f.quando(2026, 11, 1))
        m = f.membro("Ana", cor)
        barreira, resultados = threading.Barrier(2), []

        def executar():
            try:
                c = APIClient()
                c.force_authenticate(coord)
                barreira.wait(timeout=10)
                resultados.append(c.post(f"/api/missas/{missa.pk}/escalacoes/", {"membro_id": m.pk}).status_code)
            finally:
                connection.close()

        threads = [threading.Thread(target=executar) for _ in range(2)]
        for t in threads:
            t.start()
        for t in threads:
            t.join(timeout=15)
        self.assertEqual(sorted(resultados), [201, 201])
        self.assertEqual(Escalacao.objects.filter(missa=missa, membro=m).count(), 1)


@issue("s3-be-02")
class EscopoMissaTest(BaseAPITest):
    def test_coordenador_nao_monta_missa_sem_sua_pastoral(self):
        cal = f.calendario(status=f.CAL_PUBLICADO)
        f.escala(cal)
        missa = f.missa(cal, f.quando(2026, 11, 1))
        missa.vagas.filter(pastoral=self.cor).delete()
        m = f.membro("Ana", self.cor)
        c = self.cliente(self.coord)
        self.assertStatus(c.post(f"/api/missas/{missa.pk}/escalacoes/", {"membro_id": m.pk}), 403)
        self.assertStatus(c.delete(f"/api/missas/{missa.pk}/escalacoes/{m.pk}/"), 403)
        for rota in ("escala/", "pdf/", "gerar-escala-previa/"):
            url = f"/api/escalas-mes/{cal.pk}/{rota}"
            resposta = c.get(url) if rota in ("escala/", "pdf/") else c.post(url)
            self.assertStatus(resposta, 403)

    def test_envio_global_nao_depende_da_pastoral_do_montador(self):
        cal = f.calendario(status=f.CAL_PUBLICADO)
        f.escala(cal)
        r = self.cliente(self.coord).post(f"/api/escalas-mes/{cal.pk}/enviar-para-aprovacao/")
        self.assertStatus(r, 200)
        self.assertEqual(r.data["status_escala"], "AGUARDANDO_APROVACAO")
