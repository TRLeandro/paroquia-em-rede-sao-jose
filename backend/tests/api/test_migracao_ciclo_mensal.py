"""Executa o histórico completo em um schema PostgreSQL isolado com dados de 0005."""
from django.db import connection
from django.db.migrations.executor import MigrationExecutor
from django.test import TransactionTestCase

from tests.base import issue


@issue("mvp-backend", "s2-be-01")
class MigracaoCicloMensalTest(TransactionTestCase):
    def test_converte_dados_antigos_preservando_identidades_e_auditoria(self):
        with connection.cursor() as cursor:
            cursor.execute("CREATE SCHEMA teste_migracao_ciclo_mensal")
            cursor.execute("SET search_path TO teste_migracao_ciclo_mensal")
        try:
            executor = MigrationExecutor(connection)
            antigo = [("administrativo", "0005_calendario_liturgico")]
            executor.migrate(antigo)
            apps = executor.loader.project_state(antigo).apps
            cal = apps.get_model("administrativo", "CalendarioLiturgico").objects.create(
                ano=2026, mes=11, status="PUBLICADO", descricao="Descrição histórica")
            pendente = apps.get_model("administrativo", "CalendarioLiturgico").objects.create(
                ano=2026, mes=12, status="PENDENTE_APROVACAO")
            cancelado = apps.get_model("administrativo", "CalendarioLiturgico").objects.create(
                ano=2027, mes=1, status="CANCELADO")
            from datetime import datetime
            from zoneinfo import ZoneInfo
            missa = apps.get_model("administrativo", "Missa").objects.create(
                calendario=cal, titulo="Solenidade antiga", data_hora=datetime(2026, 11, 1, 8, tzinfo=ZoneInfo("America/Sao_Paulo")),
                vagas_coroinhas=4, vagas_acolitos=2, is_solene=True, esporadica=True)
            executor = MigrationExecutor(connection)
            intermediario = [("administrativo", "0015_remove_status_e_tabelas_legadas")]
            executor.migrate(intermediario)
            apps_intermediarios = executor.loader.project_state(intermediario).apps
            Celebracao = apps_intermediarios.get_model("administrativo", "CelebracaoLiturgica")
            from datetime import date
            principal = Celebracao.objects.create(data=date(2026, 11, 1), nome="Duplicada", cor_liturgica="BRANCO")
            duplicada = Celebracao.objects.create(data=principal.data, nome=principal.nome, cor_liturgica="BRANCO", padrao=True)
            apps_intermediarios.get_model("administrativo", "Missa").objects.filter(pk=missa.pk).update(celebracao_id=duplicada.pk)
            executor = MigrationExecutor(connection)
            destino = executor.loader.graph.leaf_nodes()
            executor.migrate(destino)
            apps = executor.loader.project_state(destino).apps
            novo = apps.get_model("administrativo", "EscalaMes").objects.get(pk=cal.pk)
            self.assertEqual(novo.status_calendario, "HOMOLOGADO")
            self.assertEqual(apps.get_model("administrativo", "EscalaMes").objects.get(pk=pendente.pk).status_calendario,
                             "EM_ELABORACAO")
            nova = apps.get_model("administrativo", "Missa").objects.get(pk=missa.pk)
            self.assertFalse(apps.get_model("administrativo", "EscalaMes").objects.filter(pk=cancelado.pk).exists())
            self.assertEqual(nova.celebracao_id, principal.pk)
            self.assertEqual(apps.get_model("administrativo", "CelebracaoLiturgica").objects.filter(nome="Duplicada").count(), 1)
            self.assertTrue(apps.get_model("administrativo", "CelebracaoLiturgica").objects.get(pk=principal.pk).padrao)
            self.assertEqual((nova.nome, nova.tipo_missa, nova.escala_mes_id), ("Solenidade antiga", "SOLENE", cal.pk))
            vagas = apps.get_model("administrativo", "VagasPastoral").objects.filter(missa_id=missa.pk)
            self.assertEqual(dict(vagas.values_list("pastoral__nome", "vagas")), {"Coroinhas": 4, "Acólitos": 2})
            # As tabelas de arquivo criadas na 0008 são apagadas pela 0015 (sem uso no sistema).
            with connection.cursor() as cursor:
                cursor.execute("SELECT to_regclass('administrativo_calendario_legado'), "
                               "to_regclass('administrativo_missa_legado')")
                self.assertEqual(cursor.fetchone(), (None, None))
        finally:
            with connection.cursor() as cursor:
                cursor.execute("SET search_path TO public")
                cursor.execute("DROP SCHEMA teste_migracao_ciclo_mensal CASCADE")
