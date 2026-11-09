"""Bloqueios reais PostgreSQL com conexões concorrentes e dados fictícios."""
import re
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from unittest import mock

from django.core import mail
from django.core.cache import cache
from django.db import close_old_connections, connections
from django.test import TransactionTestCase, override_settings
from rest_framework.exceptions import AuthenticationFailed

from administrativo import mfa
from administrativo.models import LimiteAutenticacao, Membro, Pessoa
from administrativo.protecao_login import registrar_falha
from tests import fabricas as f
from tests.base import issue


@issue("s1-be-02")
@override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
class ConcorrenciaAutenticacaoTest(TransactionTestCase):
    def setUp(self):
        cache.clear()
        self.usuario = f.usuario("concorrencia@example.test", f.PADRE)

    def paralelo(self, operacoes):
        barreira = Barrier(len(operacoes))

        def executar(operacao):
            close_old_connections()
            try:
                barreira.wait(timeout=10)
                try:
                    operacao()
                    return True
                except AuthenticationFailed:
                    return False
            finally:
                connections.close_all()
        with ThreadPoolExecutor(max_workers=len(operacoes)) as pool:
            return list(pool.map(executar, operacoes))

    def desafio(self):
        d = mfa.iniciar(self.usuario)["desafio"]
        codigo = re.search(r"\b(\d{6})\b", mail.outbox[-1].body).group(1)
        return d, codigo

    def test_codigo_correto_e_consumido_uma_unica_vez(self):
        d, codigo = self.desafio()
        resultados = self.paralelo([lambda: mfa.verificar(d, codigo)] * 2)
        self.assertEqual(resultados.count(True), 1)

    def test_reenvio_e_consumo_nao_ressuscitam_desafio(self):
        with mock.patch("administrativo.mfa.secrets.randbelow", return_value=123456):
            d, codigo = self.desafio()
        dados = cache.get(mfa._chave(d))
        dados["enviado_em"] -= 61
        cache.set(mfa._chave(d), dados, 600)
        with mock.patch("administrativo.mfa.secrets.randbelow", return_value=654321):
            resultados = self.paralelo([lambda: mfa.verificar(d, codigo), lambda: mfa.reenviar(d)])
        self.assertEqual(resultados.count(True), 1)

    def test_contador_nao_perde_falhas_simultaneas(self):
        resultados = self.paralelo([lambda: registrar_falha(["chave-ficticia"])] * 6)
        self.assertTrue(all(resultados))
        self.assertEqual(LimiteAutenticacao.objects.get(chave="chave-ficticia").falhas, 6)

    def test_filiacao_concorrente_cria_um_unico_membro_sem_duplicar_pessoa(self):
        from datetime import date

        from django.utils import timezone
        from rest_framework.test import APIClient

        pastoral = f.pastoral("Pastoral fictícia de concorrência")
        pessoa = Pessoa.objects.create(nome_completo="Pessoa concorrente", data_nascimento=date(1980, 1, 1),
            telefone="63999990000", data_consentimento_lgpd=timezone.now())
        contador = Pessoa.objects.count()
        statuses = []

        def cadastrar():
            c = APIClient()
            c.force_authenticate(self.usuario)
            r = c.post("/api/membros/", {"pessoa_id": pessoa.pk, "pessoa_version": pessoa.version,
                "pastoral_id": pastoral.pk}, format="json")
            statuses.append(r.status_code)
        self.paralelo([cadastrar] * 2)
        self.assertEqual(statuses.count(201), 1)
        self.assertTrue(all(status in (201, 404, 409) for status in statuses))
        self.assertEqual(Membro.objects.filter(pk=pessoa.pk).count(), 1)
        self.assertEqual(Pessoa.objects.count(), contador)
