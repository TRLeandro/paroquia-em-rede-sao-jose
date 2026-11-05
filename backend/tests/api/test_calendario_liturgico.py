"""Calendário litúrgico: importação do .ics (Administrador), celebrações do dia e uso nas missas."""
from concurrent.futures import ThreadPoolExecutor
from datetime import date, time
from threading import Barrier

from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import close_old_connections
from django.test import TransactionTestCase

from administrativo.models import CelebracaoLiturgica, Missa
from administrativo.services.calendario_liturgico import ArquivoInvalido, importar, ler_ics
from tests import fabricas as f
from tests.base import BaseAPITest, issue

VERDE, BRANCO, VERMELHO, ROXO = "\U0001F7E2", "\u26AA", "\U0001F534", "\U0001F7E3"


def evento(dia, resumo):
    return (
        "BEGIN:VEVENT\r\n"
        f"DTSTART;VALUE=DATE:{dia}\r\n"
        f"UID:{dia}@teste\r\n"
        f"SUMMARY:{resumo}\r\n"
        "END:VEVENT\r\n"
    )


def ics(*eventos):
    corpo = "BEGIN:VCALENDAR\r\nVERSION:2.0\r\n" + "".join(eventos) + "END:VCALENDAR\r\n"
    return corpo.encode("utf-8")


CALENDARIO_2026 = ics(
    evento("20261101", f"{BRANCO} [S] Todos os Santos"),
    evento("20261116", f"{VERDE} Segunda-Feira da Semana XXXIII do Tempo Comum"),
    evento("20261116", f"{BRANCO} [m] Santa Gertrudes\\, virgem"),
    evento("20261116", f"{BRANCO} [m] Santa Margarida da Escócia"),
    evento("20261117", f"{BRANCO} [M] Santa Isabel da Hungria\\, religiosa"),
    evento("20261117", f"{VERDE} Terça-Feira da Semana XXXIII do Tempo Comum"),
    # Linha dobrada do iCalendar (continua com espaço).
    evento("20261122", f"{BRANCO} [S] Nosso Senhor Jesus Cristo\\, Rei do Univer\r\n so"),
    evento("20261213", f"{ROXO} Domingo III do Advento"),
    evento("20261130", f"{VERMELHO} [F] Santo André\\, apóstolo"),
)


@issue("calendario-liturgico", "postgres")
class ImportacaoConcorrenteTest(TransactionTestCase):
    def test_primeiras_importacoes_do_ano_nao_duplicam(self):
        barreira = Barrier(2)

        def executar():
            close_old_connections()
            try:
                barreira.wait(timeout=10)
                return importar(ler_ics(ics(evento("20270103", f"{VERDE} Domingo de teste"))))
            finally:
                close_old_connections()

        with ThreadPoolExecutor(max_workers=2) as executor:
            resultados = list(executor.map(lambda _: executar(), range(2)))
        self.assertEqual([r["celebracoes"] for r in resultados], [1, 1])
        self.assertEqual(CelebracaoLiturgica.objects.filter(data__year=2027).count(), 1)
        self.assertEqual(CelebracaoLiturgica.objects.filter(padrao=True).count(), 1)


@issue("unit", "calendario-liturgico")
class LerIcsTest(BaseAPITest):
    def test_simbolo_com_variacao_e_festa_de_domingo(self):
        itens = ler_ics(ics(evento("20260111", f"{BRANCO}\ufe0f [F] Batismo do Senhor")))
        self.assertEqual((itens[0]["cor_liturgica"], itens[0]["tipo_missa"]), ("BRANCO", "DOMINICAL"))
    def test_le_cor_grau_nome_e_tipo(self):
        itens = {(i["data"], i["nome"]): i for i in ler_ics(CALENDARIO_2026)}
        self.assertEqual(len(itens), 9)
        todos = itens[(date(2026, 11, 1), "Todos os Santos")]
        self.assertEqual((todos["cor_liturgica"], todos["grau"], todos["tipo_missa"]), ("BRANCO", "S", "SOLENE"))
        gertrudes = itens[(date(2026, 11, 16), "Santa Gertrudes, virgem")]
        self.assertEqual((gertrudes["grau"], gertrudes["tipo_missa"]), ("m", "COMUM"))
        self.assertIn((date(2026, 11, 22), "Nosso Senhor Jesus Cristo, Rei do Universo"), itens)

    def test_gaudete_e_laetare_ficam_rosa(self):
        itens = {i["nome"]: i for i in ler_ics(CALENDARIO_2026)}
        self.assertEqual(itens["Domingo III do Advento"]["cor_liturgica"], "ROSA")
        self.assertEqual(itens["Domingo III do Advento"]["tipo_missa"], "DOMINICAL")

    def test_arquivo_invalido(self):
        for conteudo in (b"nao e calendario", ics(), "\xff".encode("latin-1"),
                         ics(evento("20261101", f"{BRANCO} A"), evento("20270101", f"{BRANCO} B"))):
            with self.assertRaises(ArquivoInvalido):
                ler_ics(conteudo)


@issue("api", "calendario-liturgico")
class ImportarCalendarioTest(BaseAPITest):
    URL = "/api/calendario-liturgico/importar/"
    def test_previa_informa_eventos_ignorados_e_duplicados(self):
        arquivo = ics(evento("20260111", f"{BRANCO}\ufe0f [F] Batismo do Senhor"),
                      evento("20260111", f"{BRANCO} [F] Batismo do Senhor"),
                      evento("20260112", "\u26ab Sem cor conhecida"), evento("20260113", "Sem símbolo"))
        r = self.enviar(self.admin, arquivo)
        self.assertStatus(r, 200)
        self.assertEqual((r.data["eventos"], r.data["celebracoes"], r.data["ignorados"]), (4, 1, 3))

    def test_reimportacao_preserva_historico_sem_usar_celebracao_ausente_como_padrao(self):
        antigo = ics(evento("20261108", f"{BRANCO} [S] Nome Antigo"),
                     evento("20261109", f"{BRANCO} [S] Dia removido"))
        self.assertStatus(self.enviar(self.admin, antigo, confirmar=True), 200)
        cal = f.calendario(2026, 11)
        historicas = []
        for dia in (8, 9):
            c = CelebracaoLiturgica.objects.get(data=date(2026, 11, dia))
            missa = f.missa(cal, f.quando(2026, 11, dia), titulo=c.nome)
            missa.celebracao = c
            missa.save()
            historicas.append(missa)
        novo = ics(evento("20261108", f"{VERDE} Domingo XXXII do Tempo Comum"))
        self.assertStatus(self.enviar(self.admin, novo, confirmar=True), 200)
        for missa in historicas:
            missa.refresh_from_db()
            self.assertEqual(missa.nome, missa.celebracao.nome)
            self.assertFalse(missa.celebracao.padrao)
        padrao = CelebracaoLiturgica.objects.get(padrao=True)
        self.assertEqual(padrao.nome, "Domingo XXXII do Tempo Comum")
        f.config_grade(0, time(8))
        self.assertStatus(self.cliente(self.padre).post(f"/api/escalas-mes/{cal.pk}/gerar-missas/"), 200)
        self.assertEqual(Missa.objects.get(data=f.quando(2026, 11, 8, 8)).celebracao_id, padrao.pk)

    def enviar(self, usuario, conteudo=CALENDARIO_2026, confirmar=False):
        arquivo = SimpleUploadedFile("2026-pt-BR.ics", conteudo, content_type="text/calendar")
        return self.cliente(usuario).post(self.URL, {"arquivo": arquivo, "confirmar": confirmar}, format="multipart")

    def test_so_admin_importa(self):
        for usuario in (self.padre, self.coord):
            self.assertStatus(self.enviar(usuario, confirmar=True), 403)
            self.assertStatus(self.cliente(usuario).get("/api/calendario-liturgico/anos/"), 403)
        self.assertFalse(CelebracaoLiturgica.objects.exists())

    def test_previa_nao_grava(self):
        r = self.enviar(self.admin)
        self.assertStatus(r, 200)
        self.assertEqual((r.data["ano"], r.data["dias"], r.data["celebracoes"], r.data["dias_com_opcoes"]),
                         (2026, 6, 9, 2))
        self.assertEqual(r.data["cores"]["ROSA"], 1)
        self.assertFalse(r.data["ja_existe"])
        self.assertFalse(CelebracaoLiturgica.objects.exists())

    def test_importa_e_marca_padrao_do_dia(self):
        r = self.enviar(self.admin, confirmar=True)
        self.assertStatus(r, 200)
        self.assertEqual((r.data["ano"], r.data["celebracoes"]), (2026, 9))
        padroes = dict(CelebracaoLiturgica.objects.filter(padrao=True).values_list("data", "nome"))
        self.assertEqual(len(padroes), 6)
        # Memória facultativa não vira padrão; memória obrigatória vence o dia comum.
        self.assertEqual(padroes[date(2026, 11, 16)], "Segunda-Feira da Semana XXXIII do Tempo Comum")
        self.assertEqual(padroes[date(2026, 11, 17)], "Santa Isabel da Hungria, religiosa")
        anos = self.cliente(self.admin).get("/api/calendario-liturgico/anos/").data
        self.assertEqual([(a["ano"], a["dias_com_opcoes"]) for a in anos], [(2026, 2)])

    def test_arquivo_invalido_400(self):
        r = self.enviar(self.admin, conteudo=b"qualquer coisa", confirmar=True)
        self.assertStatus(r, 400)

    def test_reimportar_mantem_celebracoes_usadas_e_nao_mexe_nas_missas(self):
        self.enviar(self.admin, confirmar=True)
        usada = CelebracaoLiturgica.objects.get(nome="Santa Gertrudes, virgem")
        cal = f.calendario(2026, 11)
        missa = f.missa(cal, f.quando(2026, 11, 16), titulo="Missa de Santa Gertrudes")
        missa.celebracao = usada
        missa.save()
        r = self.enviar(self.admin)
        self.assertTrue(r.data["ja_existe"])
        self.assertEqual(r.data["mantidas"], 1)
        novo = ics(evento("20261116", f"{VERDE} Segunda-Feira da Semana XXXIII do Tempo Comum"),
                   evento("20261116", f"{BRANCO} [m] Santa Gertrudes\\, virgem"))
        self.assertStatus(self.enviar(self.admin, conteudo=novo, confirmar=True), 200)
        missa.refresh_from_db()
        self.assertEqual((missa.celebracao_id, missa.nome), (usada.pk, "Missa de Santa Gertrudes"))
        self.assertEqual(CelebracaoLiturgica.objects.filter(data__year=2026).count(), 2)


@issue("api", "calendario-liturgico")
class CelebracoesNasMissasTest(BaseAPITest):
    def test_nome_longo_importado_pode_gerar_e_editar_missa(self):
        nome = "A" * 180
        cel = CelebracaoLiturgica.objects.create(data=date(2026, 11, 18), nome=nome,
                                                cor_liturgica="VERDE", padrao=True)
        f.config_grade(3, time(8))
        self.assertStatus(self.cliente(self.padre).post(f"/api/escalas-mes/{self.cal.pk}/gerar-missas/"), 200)
        missa = Missa.objects.get(data=f.quando(2026, 11, 18, 8))
        self.assertEqual(missa.nome, nome)
        r = self.cliente(self.padre).patch(f"/api/missas/{missa.pk}/", {"celebracao_id": cel.pk}, format="json")
        self.assertStatus(r, 200)
        self.assertEqual(r.data["nome"], nome)
    def test_sabado_sugere_tipo_por_horario_sem_impedir_escolha_manual(self):
        cal = f.calendario(2026, 12)
        cliente = self.cliente(self.padre)
        for hora, esperado in ((16, "COMUM"), (17, "DOMINICAL")):
            r = cliente.post("/api/missas/", {"escala_mes": cal.pk, "nome": "Teste",
                                             "data": f.quando(2026, 12, 12, hora, 59 if hora == 16 else 0).isoformat()},
                             format="json")
            self.assertStatus(r, 201)
            self.assertEqual(r.data["tipo_missa"], esperado)
            r = cliente.post("/api/horarios-semanais/", {"dia_semana": 6, "hora": f"{hora}:00"}, format="json")
            self.assertStatus(r, 201)
            self.assertEqual(r.data["tipo_missa"], esperado)
        r = cliente.post("/api/missas/", {"escala_mes": cal.pk, "nome": "Semanal escolhida",
                                         "data": f.quando(2026, 12, 12, 18).isoformat(), "tipo_missa": "COMUM"}, format="json")
        self.assertStatus(r, 201)
        self.assertEqual(r.data["tipo_missa"], "COMUM")
        r = cliente.patch(f"/api/missas/{r.data['id']}/", {"nome": "Mantida"}, format="json")
        self.assertEqual(r.data["tipo_missa"], "COMUM")

    def test_patch_parcial_preserva_nome_e_cor_da_celebracao(self):
        missa = f.missa(self.cal, f.quando(2026, 11, 16))
        missa.celebracao = CelebracaoLiturgica.objects.get(nome="Santa Gertrudes, virgem")
        missa.save()
        r = self.cliente(self.padre).patch(f"/api/missas/{missa.pk}/",
                                           {"nome": "Outro", "cor_liturgica": "ROXO"}, format="json")
        self.assertStatus(r, 200)
        self.assertEqual((r.data["nome"], r.data["cor_liturgica"]), ("Santa Gertrudes, virgem", "BRANCO"))
        r = self.cliente(self.padre).patch(f"/api/missas/{missa.pk}/",
                                           {"celebracao_id": None, "nome": "Livre", "cor_liturgica": "ROXO"}, format="json")
        self.assertStatus(r, 200)
        self.assertEqual((r.data["nome"], r.data["cor_liturgica"]), ("Livre", "ROXO"))

    def test_vigilia_usa_domingo_seguinte_e_semanal_usa_sabado(self):
        from administrativo.models import HorarioSemanal

        cal = f.calendario(2026, 12)
        sabado = CelebracaoLiturgica.objects.create(data=date(2026, 12, 12), nome="Guadalupe",
                                                    cor_liturgica="BRANCO", grau="F", padrao=True)
        domingo = CelebracaoLiturgica.objects.get(data=date(2026, 12, 13))
        HorarioSemanal.objects.create(dia_semana=6, hora=time(18), tipo_missa="DOMINICAL")
        HorarioSemanal.objects.create(dia_semana=6, hora=time(9), tipo_missa="COMUM")
        r = self.cliente(self.padre).post(f"/api/escalas-mes/{cal.pk}/gerar-missas/")
        self.assertStatus(r, 200)
        vigilia = Missa.objects.get(data=f.quando(2026, 12, 12, 18))
        self.assertEqual((vigilia.celebracao_id, vigilia.nome, vigilia.cor_liturgica),
                         (domingo.pk, "Domingo III do Advento", "ROSA"))
        self.assertEqual(Missa.objects.get(data=f.quando(2026, 12, 12, 9)).celebracao_id, sabado.pk)
        r = self.cliente(self.padre).patch(f"/api/missas/{vigilia.pk}/",
                                           {"celebracao_id": domingo.pk}, format="json")
        self.assertStatus(r, 200)
        r = self.cliente(self.padre).patch(f"/api/missas/{vigilia.pk}/",
                                           {"celebracao_id": sabado.pk}, format="json")
        self.assertStatus(r, 400)

    def test_vigilia_na_virada_do_ano_com_solenidade(self):
        from administrativo.models import HorarioSemanal

        cal = f.calendario(2022, 12)  # 31/12 foi sábado
        domingo = CelebracaoLiturgica.objects.create(data=date(2023, 1, 1), nome="Santa Maria, Mãe de Deus",
                                                     cor_liturgica="BRANCO", grau="S", tipo_missa="SOLENE", padrao=True)
        HorarioSemanal.objects.create(dia_semana=6, hora=time(18), tipo_missa="DOMINICAL")
        self.assertStatus(self.cliente(self.padre).post(f"/api/escalas-mes/{cal.pk}/gerar-missas/"), 200)
        missa = Missa.objects.get(data=f.quando(2022, 12, 31, 18))
        self.assertEqual((missa.celebracao_id, missa.tipo_missa), (domingo.pk, "SOLENE"))
        self.assertStatus(self.cliente(self.padre).patch(f"/api/missas/{missa.pk}/",
                                                        {"nome": "Outro"}, format="json"), 200)

    def setUp(self):
        super().setUp()
        arquivo = SimpleUploadedFile("c.ics", CALENDARIO_2026, content_type="text/calendar")
        self.cliente(self.admin).post("/api/calendario-liturgico/importar/",
                                      {"arquivo": arquivo, "confirmar": True}, format="multipart")
        self.cal = f.calendario(2026, 11)

    def test_paroco_e_admin_consultam_coordenador_nao(self):
        url = "/api/calendario-liturgico/?ano=2026&mes=11"
        self.assertStatus(self.cliente(self.coord).get(url), 403)
        for usuario in (self.padre, self.admin):
            r = self.cliente(usuario).get(url)
            self.assertStatus(r, 200)
            self.assertEqual(len(r.data), 8)
        self.assertStatus(self.cliente(self.padre).get("/api/calendario-liturgico/"), 400)

    def test_gerar_missas_usa_celebracao_padrao(self):
        f.config_grade(1, time(19, 0), titulo="Missa Semanal")  # segunda-feira
        f.config_grade(0, time(8, 0), titulo="Missa Dominical")  # domingo
        r = self.cliente(self.padre).post(f"/api/escalas-mes/{self.cal.pk}/gerar-missas/")
        self.assertStatus(r, 200)
        seg = Missa.objects.get(data=f.quando(2026, 11, 16))
        self.assertEqual((seg.nome, seg.cor_liturgica), ("Segunda-Feira da Semana XXXIII do Tempo Comum", "VERDE"))
        self.assertEqual(seg.celebracao.nome, seg.nome)
        cristo_rei = Missa.objects.get(data=f.quando(2026, 11, 22, 8))
        self.assertEqual((cristo_rei.cor_liturgica, cristo_rei.tipo_missa), ("BRANCO", "SOLENE"))
        # Dia sem celebração importada: vale o horário semanal.
        sem = Missa.objects.get(data=f.quando(2026, 11, 9))
        self.assertEqual((sem.nome, sem.celebracao_id), ("Missa Semanal", None))

    def test_paroco_troca_a_celebracao_da_missa(self):
        missa = f.missa(self.cal, f.quando(2026, 11, 16))
        gertrudes = CelebracaoLiturgica.objects.get(nome="Santa Gertrudes, virgem")
        url = f"/api/missas/{missa.pk}/"
        # Título e cor enviados são ignorados: valem os da celebração escolhida.
        dados = {"celebracao_id": gertrudes.pk, "nome": "Outro título", "cor_liturgica": "VERDE"}
        r = self.cliente(self.padre).patch(url, dados, format="json")
        self.assertStatus(r, 200)
        self.assertEqual((r.data["celebracao_id"], r.data["nome"], r.data["cor_liturgica"]),
                         (gertrudes.pk, gertrudes.nome, "BRANCO"))
        # Personalizada: sem celebração, título e cor livres.
        r = self.cliente(self.padre).patch(url, {"celebracao_id": None, "nome": "Missa em ação de graças",
                                                 "cor_liturgica": "VERDE"}, format="json")
        self.assertEqual((r.data["celebracao_id"], r.data["nome"], r.data["cor_liturgica"]),
                         (None, "Missa em ação de graças", "VERDE"))

    def test_celebracao_de_outro_dia_recusada(self):
        missa = f.missa(self.cal, f.quando(2026, 11, 16))
        outra = CelebracaoLiturgica.objects.get(nome="Todos os Santos")
        r = self.cliente(self.padre).patch(f"/api/missas/{missa.pk}/", {"celebracao_id": outra.pk}, format="json")
        self.assertStatus(r, 400)

    def test_mudar_o_dia_da_missa_desfaz_a_celebracao(self):
        missa = f.missa(self.cal, f.quando(2026, 11, 16))
        missa.celebracao = CelebracaoLiturgica.objects.get(nome="Santa Gertrudes, virgem")
        missa.save()
        r = self.cliente(self.padre).patch(f"/api/missas/{missa.pk}/",
                                           {"data": f.quando(2026, 11, 18).isoformat()}, format="json")
        self.assertStatus(r, 200)
        self.assertIsNone(r.data["celebracao_id"])
