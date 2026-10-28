"""PDF em memória; nomes são desenhados como texto, sem interpretar marcação."""
from io import BytesIO

from django.utils import timezone
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen.canvas import Canvas


def gerar_pdf(mes, pastoral_id=None, membro_id=None):
    saida = BytesIO()
    pdf = Canvas(saida, pagesize=A4)
    pdf.setTitle(f"Escala {mes.mes:02d}/{mes.ano}")
    y = 800

    def linha(texto):
        nonlocal y
        if y < 50:
            pdf.showPage()
            y = 800
        pdf.setFont("Helvetica", 11)
        pdf.drawString(40, y, texto[:110])
        y -= 18

    linha(f"Paróquia em Rede - Escala {mes.mes:02d}/{mes.ano}")
    for missa in mes.missas.all():
        if pastoral_id and not missa.vagas.filter(pastoral_id=pastoral_id).exists():
            continue
        escalados = missa.escalacoes.select_related("membro__pastoral")
        if pastoral_id:
            escalados = escalados.filter(membro__pastoral_id=pastoral_id)
        if membro_id:
            escalados = escalados.filter(membro_id=membro_id)
            if not escalados.exists():
                continue
        linha(f"{timezone.localtime(missa.data):%d/%m/%Y %H:%M} - {missa.nome}")
        for e in escalados:
            linha(f"  {e.membro.nome_completo} ({e.membro.pastoral.nome})")
    pdf.save()
    return saida.getvalue()
