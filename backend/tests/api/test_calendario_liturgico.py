"""Calendário litúrgico: importação do .ics (Administrador), celebrações do dia e uso nas missas."""
from datetime import date, time

from django.core.files.uploadedfile import SimpleUploadedFile

from administrativo.models import CelebracaoLiturgica, Missa
from administrativo.services.calendario_liturgico import ArquivoInvalido, ler_ics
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


@issue("unit", "calendario-liturgico")
class LerIcsTest(BaseAPITest):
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
