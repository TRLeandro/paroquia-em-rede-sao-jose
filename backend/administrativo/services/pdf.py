"""PDF da escala em memória, em tabela: Dia | dia da semana | Horário | Grupo | Missa.

Os nomes entram como texto puro (escapados), sem interpretar marcação.
"""
from io import BytesIO
from xml.sax.saxutils import escape

from django.utils import timezone
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

MESES = ("janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho",
         "agosto", "setembro", "outubro", "novembro", "dezembro")
DIAS = ("Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo")

AZUL = colors.HexColor("#1f4e9c")
VERMELHO = colors.HexColor("#d40000")
# Fundo da linha = cor litúrgica da missa (tons claros para o texto continuar legível).
CORES_LITURGICAS = {
    "VERDE": colors.HexColor("#a9e07a"),
    "BRANCO": colors.white,
    "VERMELHO": colors.HexColor("#f2a0a0"),
    "ROXO": colors.HexColor("#cdb6ea"),
    "ROSA": colors.HexColor("#f7c3da"),
}

TITULO = ParagraphStyle("titulo", fontName="Helvetica-Bold", fontSize=14, leading=18,
                        textColor=AZUL, alignment=TA_CENTER)
SUB = ParagraphStyle("sub", fontName="Helvetica", fontSize=10, leading=13,
                     textColor=colors.HexColor("#444444"), alignment=TA_CENTER)
CABECALHO = ParagraphStyle("cab", fontName="Helvetica-Bold", fontSize=10, leading=12,
                           textColor=VERMELHO, alignment=TA_CENTER)
CELULA = ParagraphStyle("cel", fontName="Helvetica", fontSize=10, leading=12.5, alignment=TA_CENTER)
GRUPO = ParagraphStyle("grupo", fontName="Helvetica", fontSize=10, leading=12.5)
MISSA = ParagraphStyle("missa", fontName="Helvetica-Bold", fontSize=10, leading=12.5,
                       textColor=colors.HexColor("#9b0000"))


def _texto(valor, estilo):
    return Paragraph(escape(valor), estilo)


def gerar_pdf(mes, pastoral_id=None, membro_id=None):
    saida = BytesIO()
    doc = SimpleDocTemplate(saida, pagesize=A4, title=f"Escala {mes.mes:02d}/{mes.ano}",
                            leftMargin=12 * mm, rightMargin=12 * mm, topMargin=14 * mm, bottomMargin=14 * mm)

    linhas = [[_texto(t, CABECALHO) for t in ("Dia", "", "Horário", "Grupo", "Missa")]]
    estilos = []
    for missa in mes.missas.all():
        if pastoral_id and not missa.vagas.filter(pastoral_id__in=[pastoral_id] if isinstance(pastoral_id, int) else pastoral_id).exists():
            continue
        escalados = missa.escalacoes.select_related("membro", "funcao").order_by("membro__nome_completo")
        if pastoral_id:
            escalados = escalados.filter(membro__pastoral_id__in=[pastoral_id] if isinstance(pastoral_id, int) else pastoral_id)
        if membro_id:
            escalados = escalados.filter(membro_id=membro_id)
            if not escalados.exists():
                continue
        quando = timezone.localtime(missa.data)
        # Nome: Função (a função só aparece se estiver definida).
        nomes = "<br/>".join(
            escape(e.membro.nome_completo.upper()) + (f": {escape(e.funcao.nome)}" if e.funcao_id else "")
            for e in escalados) or "-"
        linhas.append([
            _texto(f"{quando:%d/%m}", CELULA),
            _texto(DIAS[quando.weekday()], CELULA),
            _texto(f"{quando:%H:%M}", CELULA),
            Paragraph(nomes, GRUPO),
            _texto(missa.nome, MISSA),
        ])
        fundo = CORES_LITURGICAS.get(missa.cor_liturgica)
        if fundo:
            estilos.append(("BACKGROUND", (0, len(linhas) - 1), (-1, len(linhas) - 1), fundo))

    larguras = [18 * mm, 24 * mm, 20 * mm, 70 * mm, None]
    largura_util = A4[0] - 24 * mm
    larguras[-1] = largura_util - sum(larguras[:-1])
    tabela = Table(linhas, colWidths=larguras, repeatRows=1)
    tabela.setStyle(TableStyle([
        ("GRID", (0, 0), (-1, -1), 0.8, colors.black),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        *estilos,
    ]))

    titulo = f"ESCALA DE {MESES[mes.mes - 1].upper()}/{mes.ano}"
    conteudo = [Paragraph(titulo, TITULO), Paragraph("Paróquia em Rede · Santuário N. Sra. de Fátima", SUB),
                Spacer(1, 6 * mm), tabela]
    if len(linhas) == 1:
        conteudo.append(Spacer(1, 4 * mm))
        conteudo.append(Paragraph("Nenhuma missa nesta escala.", SUB))
    doc.build(conteudo)
    return saida.getvalue()
