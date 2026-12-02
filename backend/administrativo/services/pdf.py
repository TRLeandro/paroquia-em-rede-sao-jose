"""PDF da escala em memória com estratégia por modelo institucional (padrão ou grade por pastorais).

Os nomes e textos dinâmicos entram escapados para evitar interpretação de marcação XML no ReportLab.
"""

from collections import defaultdict
from io import BytesIO
from xml.sax.saxutils import escape

from django.utils import timezone
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader
from reportlab.platypus import Image, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from ..models import Comunidade, Escalacao, ModeloPdf, Pastoral
from .instituicao import obter_configuracao

MESES = (
    "janeiro",
    "fevereiro",
    "março",
    "abril",
    "maio",
    "junho",
    "julho",
    "agosto",
    "setembro",
    "outubro",
    "novembro",
    "dezembro",
)
DIAS = ("Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo")

VERMELHO = colors.HexColor("#d40000")
# Fundo da linha = cor litúrgica da missa (tons claros para o texto continuar legível).
CORES_LITURGICAS = {
    "VERDE": colors.HexColor("#a9e07a"),
    "BRANCO": colors.white,
    "VERMELHO": colors.HexColor("#f2a0a0"),
    "ROXO": colors.HexColor("#cdb6ea"),
    "ROSA": colors.HexColor("#f7c3da"),
}
CORES_LITURGICAS_SUTIS = {
    "VERDE": colors.HexColor("#eaf6e2"),
    "BRANCO": colors.white,
    "VERMELHO": colors.HexColor("#fbe9e7"),
    "ROXO": colors.HexColor("#f1eaf9"),
    "ROSA": colors.HexColor("#fce8f1"),
}

SUB = ParagraphStyle(
    "sub", fontName="Helvetica", fontSize=10, leading=13, textColor=colors.HexColor("#444444"), alignment=TA_CENTER
)
CABECALHO = ParagraphStyle("cab", fontName="Helvetica-Bold", fontSize=10, leading=12, textColor=VERMELHO, alignment=TA_CENTER)
CELULA = ParagraphStyle("cel", fontName="Helvetica", fontSize=10, leading=12.5, alignment=TA_CENTER)
GRUPO = ParagraphStyle("grupo", fontName="Helvetica", fontSize=10, leading=12.5)
MISSA = ParagraphStyle("missa", fontName="Helvetica-Bold", fontSize=10, leading=12.5, textColor=colors.black)

GRADE_CELULA = ParagraphStyle("grade_cel", fontName="Helvetica", fontSize=8.5, leading=10.5, alignment=TA_CENTER)
GRADE_TEXTO = ParagraphStyle("grade_txt", fontName="Helvetica", fontSize=8.5, leading=10.5, alignment=TA_LEFT)
GRADE_MISSA = ParagraphStyle("grade_missa", fontName="Helvetica-Bold", fontSize=8.5, leading=10.5, alignment=TA_CENTER)


def _texto(valor, estilo):
    return Paragraph(escape(str(valor)), estilo)


def _normalizar_pastorais(pastoral_id):
    if pastoral_id is None:
        return None
    if isinstance(pastoral_id, int):
        return [pastoral_id]
    return list(pastoral_id)


def _horario_comunidade(quando, missa):
    base = f"{quando:%H:%M}"
    if missa.comunidade_id:
        return f"{base} {missa.comunidade.sigla}"
    return base


def _logo_flowable(logo_bytes, max_w=24 * mm, max_h=12 * mm):
    if not logo_bytes:
        return None
    try:
        leitor = ImageReader(BytesIO(logo_bytes))
        largura, altura = leitor.getSize()
        if not largura or not altura:
            return None
        escala = min(max_w / float(largura), max_h / float(altura))
        return Image(BytesIO(logo_bytes), width=largura * escala, height=altura * escala)
    except Exception:  # noqa: BLE001 - logo opcional nunca deve quebrar geração do PDF
        return None


def _cabecalho_pdf(mes, cfg, largura_util, comunidade_id=None):
    cor_primaria = colors.HexColor(cfg["cor_primaria"])
    estilo_titulo = ParagraphStyle(
        "titulo_inst",
        fontName="Helvetica-Bold",
        fontSize=14,
        leading=18,
        textColor=cor_primaria,
        alignment=TA_CENTER,
    )
    titulo = f"ESCALA DE {MESES[mes.mes - 1].upper()}/{mes.ano}"
    subtitulo = f"{cfg['sistema_nome']} · {cfg['nome_curto']}"
    if comunidade_id:
        com = Comunidade.objects.filter(pk=comunidade_id).first()
        if com:
            subtitulo = f"{subtitulo} · {com.nome} ({com.sigla})"

    bloco_texto = [_texto(titulo, estilo_titulo), _texto(subtitulo, SUB)]
    logo = _logo_flowable(cfg.get("logo_bytes"))
    if logo is None:
        return [*bloco_texto, Spacer(1, 6 * mm)]

    col_logo = max(logo.drawWidth + 4 * mm, 26 * mm)
    cab = Table([[logo, bloco_texto]], colWidths=[col_logo, largura_util - col_logo])
    cab.setStyle(
        TableStyle(
            [
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("ALIGN", (0, 0), (0, 0), "CENTER"),
                ("LEFTPADDING", (0, 0), (-1, -1), 0),
                ("RIGHTPADDING", (0, 0), (-1, -1), 0),
                ("TOPPADDING", (0, 0), (-1, -1), 0),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
            ]
        )
    )
    return [cab, Spacer(1, 5 * mm)]


def _gerar_pdf_padrao(mes, pastoral_id=None, membro_id=None, comunidade_id=None, cfg=None):
    cfg = cfg or obter_configuracao(incluir_logo_bytes=True)
    pastorais = _normalizar_pastorais(pastoral_id)
    saida = BytesIO()
    doc = SimpleDocTemplate(
        saida,
        pagesize=A4,
        title=f"Escala {mes.mes:02d}/{mes.ano}",
        leftMargin=12 * mm,
        rightMargin=12 * mm,
        topMargin=14 * mm,
        bottomMargin=14 * mm,
    )

    missas = mes.missas.select_related("comunidade").all()
    if comunidade_id:
        missas = missas.filter(comunidade_id=comunidade_id)

    linhas = [[_texto(t, CABECALHO) for t in ("Dia", "", "Horário", "Membros", "Missa")]]
    estilos = []
    for missa in missas:
        if pastorais is not None and not missa.vagas.filter(pastoral_id__in=pastorais).exists():
            continue
        escalados = missa.escalacoes.select_related("membro", "funcao").order_by("membro__nome_completo")
        if pastorais is not None:
            escalados = escalados.filter(membro__pastoral_id__in=pastorais)
        if membro_id:
            escalados = escalados.filter(membro_id=membro_id)
            if not escalados.exists():
                continue
        quando = timezone.localtime(missa.data)
        nomes = (
            "<br/>".join(
                escape(e.membro.nome_completo.upper()) + (f": {escape(e.funcao.nome)}" if e.funcao_id else "")
                for e in escalados
            )
            or "-"
        )
        linhas.append(
            [
                _texto(f"{quando:%d/%m}", CELULA),
                _texto(DIAS[quando.weekday()], CELULA),
                _texto(_horario_comunidade(quando, missa), CELULA),
                Paragraph(nomes, GRUPO),
                _texto(missa.nome, MISSA),
            ]
        )
        fundo = CORES_LITURGICAS.get(missa.cor_liturgica)
        if fundo:
            estilos.append(("BACKGROUND", (0, len(linhas) - 1), (-1, len(linhas) - 1), fundo))

    larguras = [18 * mm, 24 * mm, 24 * mm, 68 * mm, None]
    largura_util = A4[0] - 24 * mm
    larguras[-1] = largura_util - sum(larguras[:-1])
    tabela = Table(linhas, colWidths=larguras, repeatRows=1)
    tabela.setStyle(
        TableStyle(
            [
                ("GRID", (0, 0), (-1, -1), 0.8, colors.black),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                *estilos,
            ]
        )
    )

    conteudo = _cabecalho_pdf(mes, cfg, largura_util, comunidade_id=comunidade_id) + [tabela]
    if len(linhas) == 1:
        conteudo.append(Spacer(1, 4 * mm))
        conteudo.append(_texto("Nenhuma missa nesta escala.", SUB))
    doc.build(conteudo)
    return saida.getvalue()


def _larguras_grade(largura_util, total_pastorais):
    if total_pastorais <= 0:
        fixas = [20 * mm, 32 * mm, 90 * mm, 35 * mm, largura_util - 177 * mm]
        return fixas
    base_fixas = [16 * mm, 26 * mm, 42 * mm, 32 * mm, 36 * mm]  # soma = 152mm
    if total_pastorais > 5:
        fator = min(1.0, (largura_util * 0.45) / sum(base_fixas))
        base_fixas = [w * fator for w in base_fixas]
    restante = max(largura_util - sum(base_fixas), total_pastorais * 22 * mm)
    col_pastoral = restante / total_pastorais
    return [*base_fixas[:4], *([col_pastoral] * total_pastorais), base_fixas[4]]


def _aplicar_spans_dia(registros_dia, estilos):
    """Agrupa linhas consecutivas do mesmo dia para DATA, DIA DA SEMANA e PROGRAMAÇÃO."""
    idx = 0
    while idx < len(registros_dia):
        data_ref, nome_ref, _ = registros_dia[idx]
        fim = idx
        while fim + 1 < len(registros_dia) and registros_dia[fim + 1][0] == data_ref:
            fim += 1
        if fim > idx:
            linha_ini = idx + 1
            linha_fim = fim + 1
            estilos.append(("SPAN", (0, linha_ini), (0, linha_fim)))
            estilos.append(("SPAN", (1, linha_ini), (1, linha_fim)))
            nomes_dia = {registros_dia[i][1] for i in range(idx, fim + 1)}
            if len(nomes_dia) == 1:
                estilos.append(("SPAN", (2, linha_ini), (2, linha_fim)))
        idx = fim + 1


def _gerar_pdf_grade_pastorais(mes, pastoral_id=None, membro_id=None, comunidade_id=None, cfg=None):
    cfg = cfg or obter_configuracao(incluir_logo_bytes=True)
    pastorais_filtro = _normalizar_pastorais(pastoral_id)
    pagina = landscape(A4)
    margem = 10 * mm
    largura_util = pagina[0] - 2 * margem

    saida = BytesIO()
    doc = SimpleDocTemplate(
        saida,
        pagesize=pagina,
        title=f"Escala {mes.mes:02d}/{mes.ano}",
        leftMargin=margem,
        rightMargin=margem,
        topMargin=12 * mm,
        bottomMargin=12 * mm,
    )

    missas_qs = mes.missas.select_related("comunidade").order_by("data", "comunidade__sigla", "pk")
    if comunidade_id:
        missas_qs = missas_qs.filter(comunidade_id=comunidade_id)
    if pastorais_filtro is not None:
        missas_qs = missas_qs.filter(vagas__pastoral_id__in=pastorais_filtro).distinct()
    missas = list(missas_qs)

    if pastorais_filtro is not None:
        pastorais_colunas = list(Pastoral.objects.filter(pk__in=pastorais_filtro).order_by("nome"))
    else:
        pastorais_colunas = list(Pastoral.objects.filter(vagas__missa__in=missas).distinct().order_by("nome"))

    escalacoes_qs = Escalacao.objects.filter(missa__in=missas).select_related("membro", "funcao").order_by("membro__nome_completo")
    if pastorais_filtro is not None:
        escalacoes_qs = escalacoes_qs.filter(membro__pastoral_id__in=pastorais_filtro)

    por_celula = defaultdict(list)
    for esc in escalacoes_qs:
        rotulo = escape(esc.membro.nome_completo.upper())
        if esc.funcao_id:
            rotulo = f"{rotulo} ({escape(esc.funcao.nome)})"
        por_celula[(esc.missa_id, esc.membro.pastoral_id)].append(rotulo)

    cor_primaria = colors.HexColor(cfg["cor_primaria"])
    estilo_cab = ParagraphStyle(
        "grade_cab", fontName="Helvetica-Bold", fontSize=8.5, leading=10.5, textColor=colors.white, alignment=TA_CENTER
    )
    titulos_colunas = [
        "DATA",
        "DIA DA SEMANA",
        "PROGRAMAÇÃO",
        "HORÁRIO/LOCAL",
        *[p.nome.upper() for p in pastorais_colunas],
        "LISTA DE PRESENÇA",
    ]
    linhas = [[_texto(col, estilo_cab) for col in titulos_colunas]]
    estilos = [
        ("BACKGROUND", (0, 0), (-1, 0), cor_primaria),
    ]

    registros_dia = []
    for missa in missas:
        quando = timezone.localtime(missa.data)
        celulas_pastorais = [
            Paragraph(
                ", ".join(por_celula.get((missa.pk, p.pk), [])) or "x",
                GRADE_TEXTO if por_celula.get((missa.pk, p.pk)) else GRADE_CELULA,
            )
            for p in pastorais_colunas
        ]
        linhas.append(
            [
                _texto(f"{quando:%d/%m}", GRADE_CELULA),
                _texto(DIAS[quando.weekday()].upper(), GRADE_CELULA),
                _texto(missa.nome, GRADE_MISSA),
                _texto(_horario_comunidade(quando, missa), GRADE_CELULA),
                *celulas_pastorais,
                _texto("", GRADE_CELULA),
            ]
        )
        registros_dia.append((quando.date(), missa.nome, missa.cor_liturgica))
        fundo = CORES_LITURGICAS_SUTIS.get(missa.cor_liturgica)
        if fundo:
            estilos.append(("BACKGROUND", (0, len(linhas) - 1), (-2, len(linhas) - 1), fundo))

    _aplicar_spans_dia(registros_dia, estilos)

    larguras = _larguras_grade(largura_util, len(pastorais_colunas))
    tabela = Table(linhas, colWidths=larguras, repeatRows=1)
    tabela.setStyle(
        TableStyle(
            [
                ("GRID", (0, 0), (-1, -1), 0.7, colors.HexColor("#344054")),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                ("LEFTPADDING", (0, 0), (-1, -1), 4),
                ("RIGHTPADDING", (0, 0), (-1, -1), 4),
                *estilos,
            ]
        )
    )

    conteudo = _cabecalho_pdf(mes, cfg, largura_util, comunidade_id=comunidade_id) + [tabela]
    if len(linhas) == 1:
        conteudo.append(Spacer(1, 4 * mm))
        conteudo.append(_texto("Nenhuma missa nesta escala.", SUB))
    doc.build(conteudo)
    return saida.getvalue()


GERADORES_PDF = {
    ModeloPdf.PADRAO: _gerar_pdf_padrao,
    ModeloPdf.GRADE_PASTORAIS: _gerar_pdf_grade_pastorais,
}


def gerar_pdf(mes, pastoral_id=None, membro_id=None, comunidade_id=None):
    cfg = obter_configuracao(incluir_logo_bytes=True)
    if membro_id is not None:
        return _gerar_pdf_padrao(mes, pastoral_id=pastoral_id, membro_id=membro_id, comunidade_id=comunidade_id, cfg=cfg)
    gerador = GERADORES_PDF.get(cfg["pdf_modelo"], _gerar_pdf_padrao)
    return gerador(mes, pastoral_id=pastoral_id, membro_id=None, comunidade_id=comunidade_id, cfg=cfg)
