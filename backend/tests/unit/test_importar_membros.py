"""Testes unitários e de comando para importar_membros (dados 100% fictícios)."""

import tempfile
from io import StringIO
from pathlib import Path
from unittest import mock

from django.core.management import CommandError, call_command
from django.test import SimpleTestCase, TestCase

from administrativo.management.commands.importar_membros import extrair_telefone
from administrativo.models import Membro, Pastoral, StatusAprovacao

from ..base import issue


@issue("importar-membros", "s1-be-03", "unit")
class ExtrairTelefoneTest(SimpleTestCase):
    def test_numero_limpo_com_ou_sem_mascara(self):
        self.assertEqual(extrair_telefone("63 99999-0001"), ("63999990001", None))
        self.assertEqual(extrair_telefone("(63) 9999-0002"), ("6399990002", None))
        self.assertEqual(extrair_telefone("63 999990003"), ("63999990003", None))

    def test_ignora_observacao_entre_parenteses(self):
        self.assertEqual(extrair_telefone("62 98888-1111 (pai)"), ("62988881111", None))
        self.assertEqual(extrair_telefone("63 98888-2222 (Pessoa Exemplo)"), ("63988882222", None))

    def test_multiplos_numeros_usa_primeiro_e_avisa(self):
        telefone, aviso = extrair_telefone("63 97777-1111 - pai ou 63 97777-2222 (Mãe)")
        self.assertEqual(telefone, "63977771111")
        self.assertEqual(aviso, "multiplos_numeros")

    def test_vazio_ou_invalido_retorna_aviso(self):
        self.assertEqual(extrair_telefone(""), ("", "sem_telefone"))
        self.assertEqual(extrair_telefone("sem numero aqui"), ("", "sem_telefone"))
        self.assertEqual(extrair_telefone("12345"), ("", "sem_telefone"))


@issue("importar-membros", "s1-be-03")
class ImportarMembrosCommandTest(TestCase):
    def setUp(self):
        self.pastoral = Pastoral.objects.create(nome="Coroinhas")

    def _csv_temp(self, conteudo):
        tmp = tempfile.NamedTemporaryFile("w", suffix=".csv", encoding="utf-8", delete=False)
        tmp.write(conteudo)
        tmp.close()
        self.addCleanup(lambda: Path(tmp.name).unlink(missing_ok=True))
        return tmp.name

    def test_simular_nao_grava_no_banco(self):
        arquivo = self._csv_temp("NOME,SITUAÇÃO,NÚMERO\nAna Fictícia,ok,63 99999-0001\nBruno Fictício,,63 99999-0002\n")
        saida = StringIO()
        call_command("importar_membros", arquivo, pastoral="Coroinhas", simular=True, stdout=saida)
        self.assertEqual(Membro.objects.count(), 0)
        self.assertIn("2 seriam criados", saida.getvalue())

    def test_importa_csv_virgula_e_ignora_situacao_sem_whatsapp(self):
        arquivo = self._csv_temp(
            "NOME,SITUAÇÃO,NÚMERO\n"
            "  Ana   Fictícia ,ok,63 99999-0001 (pai)\n"
            "Bruno Fictício,apresentou justificativa,63 99999-0002\n"
            "Carla Fictícia,,63 99999-0003 - pai ou 63 99999-0004 (Mãe)\n"
            "Diego Fictício,,\n"
        )
        saida = StringIO()
        with mock.patch("administrativo.services.whatsapp.get_cliente") as get_cliente, \
                mock.patch("administrativo.tasks.enviar_link_lgpd.delay") as enviar_lgpd:
            call_command("importar_membros", arquivo, pastoral="coroinhas", stdout=saida)
            get_cliente.assert_not_called()
            enviar_lgpd.assert_not_called()

        membros = {m.nome_completo: m for m in Membro.objects.all()}
        self.assertEqual(len(membros), 4)
        for membro in membros.values():
            self.assertEqual(membro.pastoral, self.pastoral)
            self.assertEqual(membro.status_aprovacao, StatusAprovacao.APROVADO)
            self.assertTrue(membro.ativo)
            self.assertIsNone(membro.data_nascimento)
            self.assertIsNone(membro.data_consentimento_lgpd)
        self.assertEqual(membros["Ana Fictícia"].telefone, "63999990001")
        self.assertEqual(membros["Bruno Fictício"].telefone, "63999990002")
        self.assertEqual(membros["Carla Fictícia"].telefone, "63999990003")
        self.assertEqual(membros["Diego Fictício"].telefone, "")
        self.assertIn("múltiplos números", saida.getvalue())
        self.assertIn("sem telefone válido", saida.getvalue())

    def test_importa_csv_ponto_e_virgula_e_modo_pendente(self):
        arquivo = self._csv_temp("\ufeffNome;Telefone\nEva Fictícia;63 99999-0010\n")
        saida = StringIO()
        call_command("importar_membros", arquivo, pastoral="Coroinhas", pendente=True, stdout=saida)
        membro = Membro.objects.get()
        self.assertEqual(membro.nome_completo, "Eva Fictícia")
        self.assertEqual(membro.status_aprovacao, StatusAprovacao.PENDENTE)
        self.assertIsNone(membro.data_nascimento)

    def test_idempotente_e_ignora_duplicado_no_arquivo(self):
        arquivo = self._csv_temp(
            "nome,telefone\n"
            "Lucas Fictício,63 99999-0020\n"
            "  lucas   fictício ,63 99999-0021\n"
        )
        saida1 = StringIO()
        call_command("importar_membros", arquivo, pastoral="Coroinhas", stdout=saida1)
        self.assertEqual(Membro.objects.count(), 1)
        self.assertIn("1 criado(s)", saida1.getvalue())
        self.assertIn("1 duplicados no arquivo", saida1.getvalue())

        saida2 = StringIO()
        call_command("importar_membros", arquivo, pastoral="Coroinhas", stdout=saida2)
        self.assertEqual(Membro.objects.count(), 1)
        self.assertIn("0 criado(s)", saida2.getvalue())
        self.assertIn("1 já existentes", saida2.getvalue())

    def test_pastoral_inexistente_falha(self):
        arquivo = self._csv_temp("nome,telefone\nAna Fictícia,63 99999-0001\n")
        with self.assertRaisesRegex(CommandError, "não encontrada"):
            call_command("importar_membros", arquivo, pastoral="Inexistente")

    def test_csv_sem_coluna_nome_falha(self):
        arquivo = self._csv_temp("situacao,numero\nok,63 99999-0001\n")
        with self.assertRaisesRegex(CommandError, "Cabeçalho inválido"):
            call_command("importar_membros", arquivo, pastoral="Coroinhas")
