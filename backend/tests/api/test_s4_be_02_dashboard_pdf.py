"""#S4-BE-02 — Endpoints do Dashboard Executivo, Relatórios de Equilíbrio e Geração de PDF.

Contrato:
  GET /api/relatorios/dashboard/?mes=11&ano=2026&pastoral_id=1
      -> {periodo, total_membros_ativos, total_missas_mes, taxa_preenchimento_vagas,
          membros_mais_serviram[{id, nome, total_servicos}], membros_menos_serviram[...],
          missas_com_deficit[{id, data_hora, titulo, vagas_necessarias, vagas_preenchidas, deficit}]}
  GET /api/escalas/{id}/exportar-pdf/  -> 200 application/pdf
Checklist: Coordenador vê só a sua pastoral; Pároco tem visão global ou filtrada.
Critérios de aceite:
  - Métricas calculadas com exatidão conforme os registros de escalação.
  - Download do PDF gera arquivo legível e pronto para impressão em A4.
"""

from io import BytesIO

from .. import fabricas as f
from ..base import BaseAPITest, issue

URL = "/api/relatorios/dashboard/"


class ComMesFechado(BaseAPITest):
    """Nov/2026, Coroinhas: 3 missas com 2 vagas cada.

    m1: Ana + Bia (2/2) · m2: Ana (1/2) · m3: Ana (1/2) · Caio não serviu · Davi inativo.
    => ativos 3, missas 3, vagas 6, preenchidas 4 (66,7%), déficit em m2 e m3.
    """

    def setUp(self):
        super().setUp()
        self.cal = f.calendario(2026, 11, status=f.CAL_PUBLICADO)
        self.escala = f.escala(self.cal, self.cor, status=f.ESC_PUBLICADA)
        self.m1 = f.missa(self.cal, f.quando(2026, 11, 1, 7), "Missa Dominical", vagas_coroinhas=2)
        self.m2 = f.missa(self.cal, f.quando(2026, 11, 8, 7), "Missa Dominical", vagas_coroinhas=2)
        self.m3 = f.missa(self.cal, f.quando(2026, 11, 15, 7), "Missa Dominical", vagas_coroinhas=2)
        self.ana = f.membro("Ana", self.cor, telefone="+5563999990001")
        self.bia = f.membro("Bia", self.cor, telefone="+5563999990002")
        self.caio = f.membro("Caio", self.cor, telefone="+5563999990003")
        f.membro("Davi", self.cor, status=f.INATIVO, telefone="+5563999990004")
        for missa, membros in ((self.m1, (self.ana, self.bia)), (self.m2, (self.ana,)), (self.m3, (self.ana,))):
            for m in membros:
                f.escalacao(missa, m)

    def dashboard(self, usuario, **params):
        return self.cliente(usuario).get(URL, {"mes": 11, "ano": 2026, **params})


@issue("s4-be-02", "uc8.1", "uc8.2", "api")
class DashboardTest(ComMesFechado):
    def test_metricas_exatas(self):
        """Critério: métricas calculadas com exatidão conforme as escalações."""
        r = self.dashboard(self.padre, pastoral_id=self.cor.pk)
        self.assertStatus(r, 200)
        d = r.data
        self.assertCampos(d, "periodo", "total_membros_ativos", "total_missas_mes", "taxa_preenchimento_vagas",
                          "membros_mais_serviram", "membros_menos_serviram", "missas_com_deficit")
        self.assertEqual(d["periodo"], "11/2026")
        self.assertEqual((d["total_membros_ativos"], d["total_missas_mes"]), (3, 3))
        self.assertAlmostEqual(float(d["taxa_preenchimento_vagas"]), 66.7, places=1)

    def test_mais_e_menos_serviram(self):
        d = self.dashboard(self.padre, pastoral_id=self.cor.pk).data
        self.assertEqual(d["membros_mais_serviram"][0], {"id": self.ana.pk, "nome": "Ana", "total_servicos": 3})
        self.assertEqual(d["membros_menos_serviram"][0], {"id": self.caio.pk, "nome": "Caio", "total_servicos": 0})

    def test_missas_com_deficit(self):
        d = self.dashboard(self.padre, pastoral_id=self.cor.pk).data
        deficit = {m["id"]: m for m in d["missas_com_deficit"]}
        self.assertEqual(set(deficit), {self.m2.pk, self.m3.pk})
        self.assertEqual(
            {k: deficit[self.m2.pk][k] for k in ("vagas_necessarias", "vagas_preenchidas", "deficit")},
            {"vagas_necessarias": 2, "vagas_preenchidas": 1, "deficit": 1},
        )
        self.assertCampos(deficit[self.m2.pk], "id", "data_hora", "titulo")

    def test_coordenador_ve_a_sua_pastoral(self):
        d = self.dashboard(self.coord).data
        self.assertEqual(d["total_membros_ativos"], 3)

    @issue("uc8.2-rn-20")
    def test_coordenador_nao_ve_outra_pastoral(self):
        self.assertProibido(self.dashboard(self.coord_aco, pastoral_id=self.cor.pk))

    @issue("uc8.2-rn-20")
    def test_padre_visao_global(self):
        f.membro("Acólito", self.aco, telefone="+5563999990009")
        self.assertEqual(self.dashboard(self.padre).data["total_membros_ativos"], 4)

    @issue("uc8.1-rn-18")
    def test_so_conta_escala_publicada(self):
        self.escala.status = f.ESC_PENDENTE
        self.escala.save()
        d = self.dashboard(self.padre, pastoral_id=self.cor.pk).data
        self.assertTrue(all(m["total_servicos"] == 0 for m in d["membros_mais_serviram"]))

    @issue("uc8.2-rn-21")
    def test_nao_expoe_telefones(self):
        self.assertNotIn("+55639999900", str(self.dashboard(self.padre).data))

    def test_sem_login(self):
        self.assertNaoAutenticado(self.cliente().get(URL))


@issue("s4-be-02", "api")
class ExportarPdfTest(ComMesFechado):
    def test_pdf_da_escala(self):
        """Critério: download do PDF gera arquivo legível."""
        r = self.cliente(self.coord).get(f"/api/escalas/{self.escala.pk}/exportar-pdf/")
        self.assertStatus(r, 200)
        self.assertEqual(r["Content-Type"].split(";")[0], "application/pdf")
        conteudo = b"".join(r.streaming_content) if getattr(r, "streaming", False) else r.content
        self.assertTrue(conteudo.startswith(b"%PDF"), "arquivo não é um PDF")

    def test_pdf_a4(self):
        """Critério: pronto para impressão em A4 (595,28 x 841,89 pt), retrato ou paisagem.

        Lê as páginas com um parser de PDF: procurar "/MediaBox" nos bytes falha com PDFs
        comprimidos (padrão do WeasyPrint, permitido na issue).
        """
        from pypdf import PdfReader

        r = self.cliente(self.coord).get(f"/api/escalas/{self.escala.pk}/exportar-pdf/")
        conteudo = b"".join(r.streaming_content) if getattr(r, "streaming", False) else r.content
        paginas = PdfReader(BytesIO(conteudo)).pages
        self.assertGreater(len(paginas), 0, "PDF sem páginas")
        for n, pagina in enumerate(paginas, start=1):
            caixa = pagina.mediabox
            lados = sorted((abs(float(caixa.width)), abs(float(caixa.height))))
            self.assertAlmostEqual(lados[0], 595.28, delta=1.5, msg=f"página {n}: largura não é A4 ({lados})")
            self.assertAlmostEqual(lados[1], 841.89, delta=1.5, msg=f"página {n}: altura não é A4 ({lados})")

    def test_sem_login(self):
        self.assertNaoAutenticado(self.cliente().get(f"/api/escalas/{self.escala.pk}/exportar-pdf/"))
