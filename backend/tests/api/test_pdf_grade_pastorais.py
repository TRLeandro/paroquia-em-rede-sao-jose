"""Testes do PDF no modelo grade por pastorais, escopo estrito e PDF individual compacto."""

from io import BytesIO

from PIL import Image
from pypdf import PdfReader

from administrativo.models import Comunidade, ConfiguracaoInstituicao
from administrativo.services.pdf import gerar_pdf
from tests import fabricas as f
from tests.base import BaseAPITest, issue


def _png_valido():
    buf = BytesIO()
    Image.new("RGB", (64, 64), (27, 67, 50)).save(buf, format="PNG")
    return buf.getvalue()


@issue("instituicao", "comunidades")
class PdfGradePastoraisTest(BaseAPITest):
    def setUp(self):
        super().setUp()
        self.psj = Comunidade.objects.create(nome="Paróquia São José", sigla="PSJ", ativa=True)
        self.nsr = Comunidade.objects.create(nome="Nossa Senhora do Rosário", sigla="NSR", ativa=True)
        ConfiguracaoInstituicao.objects.create(
            singleton=True,
            sistema_nome="Escala Matriz",
            nome_curto="Paróquia São José",
            cor_primaria="#1B4332",
            pdf_modelo="grade_pastorais",
            logo_bytes=_png_valido(),
            logo_content_type="image/png",
            logo_etag="abc123",
        )
        self.cal = f.calendario(status=f.CAL_PUBLICADO)
        self.m_psj = f.missa(self.cal, f.quando(2026, 11, 1, 19, 30), "Domingo I", vagas_coroinhas=2, vagas_acolitos=1)
        self.m_psj.comunidade = self.psj
        self.m_psj.save()

        self.m_nsr = f.missa(self.cal, f.quando(2026, 11, 1, 18, 0), "Domingo I", vagas_coroinhas=2, vagas_acolitos=1)
        self.m_nsr.comunidade = self.nsr
        self.m_nsr.save()

        # Missa exclusiva de Acólitos (não deve aparecer para Coordenador de Coroinhas)
        self.m_so_aco = f.missa(self.cal, f.quando(2026, 11, 8, 10, 0), "Missa Exclusiva Acolitos", vagas_coroinhas=0, vagas_acolitos=2)
        self.m_so_aco.vagas.filter(pastoral=self.cor).delete()
        self.m_so_aco.comunidade = self.nsr
        self.m_so_aco.save()

        self.cor_ana = f.membro("Ana Clara", self.cor)
        self.cor_bruno = f.membro("Bruno Lima", self.cor)
        self.aco_carlos = f.membro("Carlos Silva", self.aco)

        f.escalacao(self.m_psj, self.cor_ana)
        f.escalacao(self.m_psj, self.cor_bruno)
        f.escalacao(self.m_nsr, self.aco_carlos)
        f.escalacao(self.m_so_aco, self.aco_carlos)

    def _ler_pdf(self, conteudo):
        paginas = PdfReader(BytesIO(conteudo)).pages
        texto = "\n".join(p.extract_text() for p in paginas)
        return paginas, texto

    def test_grade_paisagem_cabecalho_logo_colunas_x_e_lista_presenca(self):
        r = self.cliente(self.padre).get(f"/api/escalas-mes/{self.cal.pk}/pdf/")
        self.assertStatus(r, 200)
        self.assertEqual(r["Content-Type"], "application/pdf")
        paginas, texto = self._ler_pdf(r.content)
        self.assertGreater(len(paginas), 0)
        # A4 paisagem (~841.89 x 595.28 pt)
        for p in paginas:
            self.assertAlmostEqual(float(p.mediabox.width), 841.89, delta=1.5)
            self.assertAlmostEqual(float(p.mediabox.height), 595.28, delta=1.5)

        self.assertIn("Escala Matriz", texto)
        self.assertIn("Paróquia São José", texto)
        for cab in ("DATA", "DIA DA SEMANA", "PROGRAMAÇÃO", "HORÁRIO/LOCAL", "COROINHAS", "ACÓLITOS", "LISTA DE PRESENÇA"):
            self.assertIn(cab, texto)
        self.assertIn("19:30 PSJ", texto)
        self.assertIn("18:00 NSR", texto)
        self.assertIn("ANA CLARA", texto)
        self.assertIn("BRUNO LIMA", texto)
        self.assertIn("CARLOS SILVA", texto)
        # Células vazias recebem "x"
        self.assertIn("\nx", texto.replace(" x", "\nx"))

    def test_grade_respeita_escopo_por_pastoral_do_coordenador(self):
        r = self.cliente(self.coord).get(f"/api/escalas-mes/{self.cal.pk}/pdf/")
        self.assertStatus(r, 200)
        _, texto = self._ler_pdf(r.content)
        self.assertIn("COROINHAS", texto)
        self.assertIn("ANA CLARA", texto)
        self.assertNotIn("ACÓLITOS", texto.upper())
        self.assertNotIn("CARLOS SILVA", texto.upper())
        self.assertNotIn("Missa Exclusiva Acolitos", texto)
        # Tentativa de consultar outra pastoral diretamente -> 403
        self.assertProibido(self.cliente(self.coord).get(f"/api/escalas-mes/{self.cal.pk}/pdf/", {"pastoral": self.aco.pk}))

    def test_filtro_por_comunidade_no_pdf(self):
        r = self.cliente(self.padre).get(f"/api/escalas-mes/{self.cal.pk}/pdf/", {"comunidade": self.psj.pk})
        self.assertStatus(r, 200)
        _, texto = self._ler_pdf(r.content)
        self.assertIn("19:30 PSJ", texto)
        self.assertIn("ANA CLARA", texto)
        self.assertNotIn("18:00 NSR", texto)
        self.assertNotIn("CARLOS SILVA", texto.upper())

    def test_pdf_individual_membro_mantem_layout_compacto_retrato(self):
        conteudo = gerar_pdf(self.cal, membro_id=self.cor_ana.pk)
        paginas, texto = self._ler_pdf(conteudo)
        self.assertGreater(len(paginas), 0)
        # A4 retrato (~595.28 x 841.89 pt), não grade paisagem
        for p in paginas:
            self.assertAlmostEqual(float(p.mediabox.width), 595.28, delta=1.5)
            self.assertAlmostEqual(float(p.mediabox.height), 841.89, delta=1.5)
        self.assertIn("19:30 PSJ", texto)
        self.assertIn("ANA CLARA", texto)
        self.assertNotIn("LISTA DE PRESENÇA", texto)
        self.assertNotIn("CARLOS SILVA", texto.upper())
