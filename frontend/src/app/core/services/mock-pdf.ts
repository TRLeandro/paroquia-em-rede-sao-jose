import { CorLiturgica } from '../models/calendario.model';
import { PdfModelo } from '../instituicao/instituicao.model';

export interface MockPdfEscalado {
  nome: string;
  pastoralId: number;
  funcao?: string | null;
}

export interface MockPdfMissa {
  id: number;
  nome: string;
  data: string;
  corLiturgica: CorLiturgica;
  comunidadeSigla?: string | null;
  escalados: MockPdfEscalado[];
}

export interface MockPdfPastoral {
  id: number;
  nome: string;
}

export interface MockPdfOpcoes {
  modelo: PdfModelo;
  ano: number;
  mes: number;
  sistemaNome: string;
  nomeCurto: string;
  corPrimaria: string;
  comunidadeTitulo?: string | null;
  pastorais: MockPdfPastoral[];
  missas: MockPdfMissa[];
}

const MESES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
] as const;

const DIAS_CURTOS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'] as const;

const DIAS_COMPLETOS = [
  'Domingo',
  'Segunda-Feira',
  'Terça-Feira',
  'Quarta-Feira',
  'Quinta-Feira',
  'Sexta-Feira',
  'Sábado',
] as const;

const CORES_LITURGICAS_PADRAO: Record<CorLiturgica, string> = {
  VERDE: '#a9e07a',
  BRANCO: '#ffffff',
  VERMELHO: '#f2a0a0',
  ROXO: '#cdb6ea',
  ROSA: '#f7c3da',
};

const CORES_LITURGICAS_GRADE: Record<CorLiturgica, string> = {
  VERDE: '#e6f4dc',
  BRANCO: '#ffffff',
  VERMELHO: '#fce3e3',
  ROXO: '#efe7fa',
  ROSA: '#fde9f1',
};

type FontRef = 'F1' | 'F2';
type Align = 'left' | 'center';

const WINANSI_EXTRA: Record<number, number> = {
  0x20ac: 0x80,
  0x2018: 0x91,
  0x2019: 0x92,
  0x201c: 0x93,
  0x201d: 0x94,
  0x2022: 0x95,
  0x2013: 0x96,
  0x2014: 0x97,
};

function winAnsiByte(code: number): number {
  if (code >= 0x20 && code <= 0x7e) return code;
  if (code >= 0xa0 && code <= 0xff) return code;
  return WINANSI_EXTRA[code] ?? 0x3f;
}

function pdfStringBytes(texto: string): number[] {
  const out: number[] = [0x28]; // '('
  for (let i = 0; i < texto.length; i++) {
    const b = winAnsiByte(texto.charCodeAt(i));
    if (b === 0x28 || b === 0x29 || b === 0x5c) {
      out.push(0x5c); // '\\'
    }
    out.push(b);
  }
  out.push(0x29); // ')'
  return out;
}

function asciiBytes(texto: string): number[] {
  const out: number[] = [];
  for (let i = 0; i < texto.length; i++) {
    out.push(texto.charCodeAt(i) & 0x7f);
  }
  return out;
}

function hexToRgb(hex: string): [number, number, number] {
  const limpo = /^#[0-9A-Fa-f]{6}$/.test(hex.trim()) ? hex.trim().slice(1) : '16305A';
  return [
    Number.parseInt(limpo.slice(0, 2), 16) / 255,
    Number.parseInt(limpo.slice(2, 4), 16) / 255,
    Number.parseInt(limpo.slice(4, 6), 16) / 255,
  ];
}

function fmtNum(v: number): string {
  return Number(v.toFixed(2)).toString();
}

function charWidthRatio(ch: string, bold: boolean): number {
  let base: number;
  if ("iIl1.,:;'|! ".includes(ch)) base = 0.28;
  else if ('ftjr()[]{}-/'.includes(ch)) base = 0.35;
  else if ('mwMW@#%&'.includes(ch)) base = 0.78;
  else if (ch >= 'A' && ch <= 'Z') base = 0.67;
  else if ('ÁÀÂÃÉÊÍÓÔÕÚÇ'.includes(ch)) base = 0.67;
  else base = 0.53;
  return bold ? base * 1.06 : base;
}

function measureText(texto: string, fontSize: number, font: FontRef): number {
  const bold = font === 'F2';
  let w = 0;
  for (const ch of texto) {
    w += charWidthRatio(ch, bold) * fontSize;
  }
  return w;
}

function wrapParagraph(texto: string, maxWidth: number, fontSize: number, font: FontRef): string[] {
  const limpo = texto.trim();
  if (!limpo) return [''];
  const linhas: string[] = [];
  const palavras = limpo.split(/\s+/);
  let atual = '';
  for (const palavra of palavras) {
    const tentativa = atual ? `${atual} ${palavra}` : palavra;
    if (measureText(tentativa, fontSize, font) <= maxWidth) {
      atual = tentativa;
      continue;
    }
    if (atual) {
      linhas.push(atual);
      atual = '';
    }
    if (measureText(palavra, fontSize, font) <= maxWidth) {
      atual = palavra;
      continue;
    }
    // Palavra longa sem espaços: quebra por caractere para não vazar da célula.
    let pedaco = '';
    for (const ch of palavra) {
      if (measureText(pedaco + ch, fontSize, font) > maxWidth && pedaco) {
        linhas.push(pedaco);
        pedaco = ch;
      } else {
        pedaco += ch;
      }
    }
    atual = pedaco;
  }
  if (atual) linhas.push(atual);
  return linhas.length ? linhas : [''];
}

function wrapLines(
  linhasRaw: string[],
  maxWidth: number,
  fontSize: number,
  font: FontRef,
): string[] {
  const out: string[] = [];
  for (const l of linhasRaw) {
    out.push(...wrapParagraph(l, maxWidth, fontSize, font));
  }
  return out.length ? out : [''];
}

class PdfBuilder {
  private readonly pages: number[][] = [];
  private current: number[] = [];

  constructor(
    readonly pageWidth: number,
    readonly pageHeight: number,
  ) {
    this.novaPagina();
  }

  novaPagina(): void {
    this.current = [];
    this.pages.push(this.current);
  }

  private pushAscii(cmd: string): void {
    this.current.push(...asciiBytes(`${cmd}\n`));
  }

  private yPdf(topY: number): number {
    return this.pageHeight - topY;
  }

  fillRect(x: number, topY: number, w: number, h: number, hex: string): void {
    const [r, g, b] = hexToRgb(hex);
    this.pushAscii(
      `${fmtNum(r)} ${fmtNum(g)} ${fmtNum(b)} rg ${fmtNum(x)} ${fmtNum(this.yPdf(topY + h))} ${fmtNum(w)} ${fmtNum(h)} re f`,
    );
  }

  strokeLine(
    x1: number,
    topY1: number,
    x2: number,
    topY2: number,
    width: number,
    hex: string,
  ): void {
    const [r, g, b] = hexToRgb(hex);
    this.pushAscii(
      `${fmtNum(width)} w ${fmtNum(r)} ${fmtNum(g)} ${fmtNum(b)} RG ${fmtNum(x1)} ${fmtNum(this.yPdf(topY1))} m ${fmtNum(x2)} ${fmtNum(this.yPdf(topY2))} l S`,
    );
  }

  drawText(
    x: number,
    topBaselineY: number,
    texto: string,
    font: FontRef,
    size: number,
    hex: string,
  ): void {
    if (!texto) return;
    const [r, g, b] = hexToRgb(hex);
    this.current.push(
      ...asciiBytes(
        `BT /${font} ${fmtNum(size)} Tf ${fmtNum(r)} ${fmtNum(g)} ${fmtNum(b)} rg ${fmtNum(x)} ${fmtNum(this.yPdf(topBaselineY))} Td `,
      ),
      ...pdfStringBytes(texto),
      ...asciiBytes(' Tj ET\n'),
    );
  }

  drawWrappedCellText(
    cellX: number,
    cellY: number,
    cellW: number,
    cellH: number,
    linhas: string[],
    font: FontRef,
    size: number,
    leading: number,
    hex: string,
    align: Align,
    padX = 5,
  ): void {
    const totalTextH = linhas.length * leading;
    const startTop = cellY + Math.max(4, (cellH - totalTextH) / 2);
    linhas.forEach((linha, idx) => {
      const w = measureText(linha, size, font);
      const tx = align === 'center' ? cellX + Math.max(padX, (cellW - w) / 2) : cellX + padX;
      const baseline = startTop + idx * leading + size * 0.82;
      this.drawText(tx, baseline, linha, font, size, hex);
    });
  }

  build(): Uint8Array {
    const chunks: number[] = [];
    const offsets: number[] = [0];
    const pushObj = (id: number, body: number[]) => {
      offsets.push(chunks.length);
      chunks.push(...asciiBytes(`${id} 0 obj\n`), ...body, ...asciiBytes('\nendobj\n'));
    };

    chunks.push(...asciiBytes('%PDF-1.4\n'));

    // 1: Catalog, 2: Pages, 3: F1 Helvetica, 4: F2 Helvetica-Bold
    const pageIds = this.pages.map((_, idx) => 5 + idx * 2);
    pushObj(1, asciiBytes('<< /Type /Catalog /Pages 2 0 R >>'));
    pushObj(
      2,
      asciiBytes(
        `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`,
      ),
    );
    pushObj(
      3,
      asciiBytes(
        '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
      ),
    );
    pushObj(
      4,
      asciiBytes(
        '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
      ),
    );

    this.pages.forEach((streamBytes, idx) => {
      const pageId = 5 + idx * 2;
      const contentId = pageId + 1;
      pushObj(
        pageId,
        asciiBytes(
          `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${fmtNum(this.pageWidth)} ${fmtNum(this.pageHeight)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>`,
        ),
      );
      pushObj(contentId, [
        ...asciiBytes(`<< /Length ${streamBytes.length} >>\nstream\n`),
        ...streamBytes,
        ...asciiBytes('endstream'),
      ]);
    });

    const totalObjs = offsets.length;
    const xrefPos = chunks.length;
    chunks.push(...asciiBytes(`xref\n0 ${totalObjs}\n0000000000 65535 f \n`));
    for (let i = 1; i < totalObjs; i++) {
      chunks.push(...asciiBytes(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`));
    }
    chunks.push(
      ...asciiBytes(`trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`),
    );
    return new Uint8Array(chunks);
  }
}

function extrairDataHora(iso: string): {
  chaveDia: string;
  diaMes: string;
  hora: string;
  diaSemana: number;
} {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2})/.exec(iso);
  if (m) {
    const ano = Number(m[1]);
    const mes = Number(m[2]);
    const dia = Number(m[3]);
    const diaSemana = new Date(ano, mes - 1, dia).getDay();
    return {
      chaveDia: `${m[1]}-${m[2]}-${m[3]}`,
      diaMes: `${m[3]}/${m[2]}`,
      hora: m[4],
      diaSemana,
    };
  }
  const dt = new Date(iso);
  const dia = String(dt.getDate()).padStart(2, '0');
  const mes = String(dt.getMonth() + 1).padStart(2, '0');
  const hora = `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
  return {
    chaveDia: `${dt.getFullYear()}-${mes}-${dia}`,
    diaMes: `${dia}/${mes}`,
    hora,
    diaSemana: dt.getDay(),
  };
}

function desenharCabecalhoPagina(
  doc: PdfBuilder,
  opts: MockPdfOpcoes,
  marginX: number,
  topY: number,
): number {
  const usableW = doc.pageWidth - marginX * 2;
  const corTitulo = /^#[0-9A-Fa-f]{6}$/.test(opts.corPrimaria.trim())
    ? opts.corPrimaria.trim()
    : '#1f4e9c';
  const nomeMes = (MESES[opts.mes - 1] ?? '').toUpperCase();
  const titulo = `ESCALA DE ${nomeMes}/${opts.ano}`;
  const subtituloBase = `${opts.sistemaNome} · ${opts.nomeCurto}`;
  const subtitulo = opts.comunidadeTitulo
    ? `${subtituloBase} · ${opts.comunidadeTitulo}`
    : subtituloBase;

  const tW = measureText(titulo, 14, 'F2');
  doc.drawText(marginX + Math.max(0, (usableW - tW) / 2), topY + 13, titulo, 'F2', 14, corTitulo);

  const subLinhas = wrapParagraph(subtitulo, usableW, 10, 'F1');
  let y = topY + 28;
  for (const l of subLinhas) {
    const sW = measureText(l, 10, 'F1');
    doc.drawText(marginX + Math.max(0, (usableW - sW) / 2), y, l, 'F1', 10, '#444444');
    y += 13;
  }
  return y + 8;
}

interface CelulaLayout {
  linhas: string[];
  font: FontRef;
  align: Align;
  color: string;
}

function renderTabelaSimples(
  doc: PdfBuilder,
  startY: number,
  marginX: number,
  bottomY: number,
  widths: number[],
  headers: string[],
  headerBg: string | null,
  headerColor: string,
  borderColor: string,
  borderWidth: number,
  fontSize: number,
  leading: number,
  rows: { cells: CelulaLayout[]; bg: string | null }[],
): void {
  const tableW = widths.reduce((a, b) => a + b, 0);
  const padX = 5;
  const padY = 4;

  const drawRow = (
    y: number,
    cells: CelulaLayout[],
    bg: string | null,
    height: number,
    isHeader = false,
  ) => {
    let x = marginX;
    for (let c = 0; c < cells.length; c++) {
      const w = widths[c];
      if (bg) doc.fillRect(x, y, w, height, bg);
      doc.drawWrappedCellText(
        x,
        y,
        w,
        height,
        cells[c].linhas,
        cells[c].font,
        fontSize,
        leading,
        cells[c].color,
        cells[c].align,
        padX,
      );
      x += w;
    }
    // Bordas da linha
    doc.strokeLine(marginX, y, marginX + tableW, y, borderWidth, borderColor);
    doc.strokeLine(marginX, y + height, marginX + tableW, y + height, borderWidth, borderColor);
    let vx = marginX;
    doc.strokeLine(vx, y, vx, y + height, borderWidth, borderColor);
    for (const w of widths) {
      vx += w;
      doc.strokeLine(vx, y, vx, y + height, borderWidth, borderColor);
    }
    if (isHeader) return;
  };

  const headerCells: CelulaLayout[] = headers.map((h, i) => ({
    linhas: wrapParagraph(h, widths[i] - padX * 2, fontSize, 'F2'),
    font: 'F2',
    align: 'center',
    color: headerColor,
  }));
  const headerH = Math.max(
    22,
    Math.max(...headerCells.map((c) => c.linhas.length)) * leading + padY * 2,
  );

  let y = startY;
  drawRow(y, headerCells, headerBg, headerH, true);
  y += headerH;

  if (!rows.length) {
    const aviso = 'Nenhuma missa nesta escala.';
    const w = measureText(aviso, 10, 'F1');
    doc.drawText(marginX + Math.max(0, (tableW - w) / 2), y + 22, aviso, 'F1', 10, '#444444');
    return;
  }

  for (const row of rows) {
    const maxLines = Math.max(...row.cells.map((c) => c.linhas.length));
    const rowH = Math.max(20, maxLines * leading + padY * 2);
    if (y + rowH > bottomY) {
      doc.novaPagina();
      y = 38;
      drawRow(y, headerCells, headerBg, headerH, true);
      y += headerH;
    }
    drawRow(y, row.cells, row.bg, rowH);
    y += rowH;
  }
}

function gerarPdfPadrao(opts: MockPdfOpcoes): Uint8Array {
  const doc = new PdfBuilder(595, 842); // A4 retrato
  const marginX = 34;
  const topY = 38;
  const bottomY = 804;
  const widths = [51, 68, 68, 193, 147]; // soma = 527 = 595 - 68
  const padX = 5;
  const fontSize = 9.5;
  const leading = 12;

  const yTabela = desenharCabecalhoPagina(doc, opts, marginX, topY);
  const rows = opts.missas.map((m) => {
    const dt = extrairDataHora(m.data);
    const horario = m.comunidadeSigla ? `${dt.hora} ${m.comunidadeSigla}` : dt.hora;
    const membrosLinhas = m.escalados.length
      ? m.escalados.map((e) => e.nome.toUpperCase() + (e.funcao ? `: ${e.funcao}` : ''))
      : ['-'];
    return {
      bg: CORES_LITURGICAS_PADRAO[m.corLiturgica] ?? '#ffffff',
      cells: [
        {
          linhas: wrapParagraph(dt.diaMes, widths[0] - padX * 2, fontSize, 'F1'),
          font: 'F1' as FontRef,
          align: 'center' as Align,
          color: '#000000',
        },
        {
          linhas: wrapParagraph(
            DIAS_CURTOS[dt.diaSemana] ?? '',
            widths[1] - padX * 2,
            fontSize,
            'F1',
          ),
          font: 'F1' as FontRef,
          align: 'center' as Align,
          color: '#000000',
        },
        {
          linhas: wrapParagraph(horario, widths[2] - padX * 2, fontSize, 'F1'),
          font: 'F1' as FontRef,
          align: 'center' as Align,
          color: '#000000',
        },
        {
          linhas: wrapLines(membrosLinhas, widths[3] - padX * 2, fontSize, 'F1'),
          font: 'F1' as FontRef,
          align: 'left' as Align,
          color: '#000000',
        },
        {
          linhas: wrapParagraph(m.nome, widths[4] - padX * 2, fontSize, 'F2'),
          font: 'F2' as FontRef,
          align: 'left' as Align,
          color: '#000000',
        },
      ],
    };
  });

  renderTabelaSimples(
    doc,
    yTabela,
    marginX,
    bottomY,
    widths,
    ['Dia', '', 'Horário', 'Membros', 'Missa'],
    null,
    '#d40000',
    '#000000',
    0.8,
    fontSize,
    leading,
    rows,
  );
  return doc.build();
}

function largurasGrade(usableW: number, totalPastorais: number): number[] {
  if (totalPastorais <= 0) {
    const fixas = [56, 90, 250, 96];
    return [...fixas, Math.max(90, usableW - fixas.reduce((a, b) => a + b, 0))];
  }
  let baseFixas = [46, 74, 120, 90, 102]; // DATA, DIA, PROGRAMAÇÃO, HORÁRIO/LOCAL, LISTA DE PRESENÇA
  if (totalPastorais > 5) {
    const fator = Math.min(1, (usableW * 0.45) / baseFixas.reduce((a, b) => a + b, 0));
    baseFixas = baseFixas.map((w) => w * fator);
  }
  const restante = Math.max(usableW - baseFixas.reduce((a, b) => a + b, 0), totalPastorais * 62);
  const colPastoral = restante / totalPastorais;
  return [
    baseFixas[0],
    baseFixas[1],
    baseFixas[2],
    baseFixas[3],
    ...Array.from({ length: totalPastorais }, () => colPastoral),
    baseFixas[4],
  ];
}

interface GradeRowData {
  chaveDia: string;
  nomeMissa: string;
  bg: string;
  cells: CelulaLayout[];
  height: number;
}

function gerarPdfGradePastorais(opts: MockPdfOpcoes): Uint8Array {
  const doc = new PdfBuilder(842, 595); // A4 paisagem
  const marginX = 28;
  const topY = 34;
  const bottomY = 561;
  const usableW = 842 - marginX * 2;
  const widths = largurasGrade(usableW, opts.pastorais.length);
  const tableW = widths.reduce((a, b) => a + b, 0);
  const padX = 4;
  const padY = 4;
  const fontSize = 8.5;
  const leading = 10.5;
  const borderColor = '#344054';
  const borderWidth = 0.7;

  const headers = [
    'DATA',
    'DIA DA SEMANA',
    'PROGRAMAÇÃO',
    'HORÁRIO/LOCAL',
    ...opts.pastorais.map((p) => p.nome.toUpperCase()),
    'LISTA DE PRESENÇA',
  ];

  const headerCells: CelulaLayout[] = headers.map((h, i) => ({
    linhas: wrapParagraph(h, widths[i] - padX * 2, fontSize, 'F2'),
    font: 'F2',
    align: 'center',
    color: '#ffffff',
  }));
  const headerH = Math.max(
    22,
    Math.max(...headerCells.map((c) => c.linhas.length)) * leading + padY * 2,
  );

  const drawHeader = (yPos: number) => {
    let x = marginX;
    headerCells.forEach((cell, i) => {
      const w = widths[i];
      doc.fillRect(x, yPos, w, headerH, opts.corPrimaria);
      doc.drawWrappedCellText(
        x,
        yPos,
        w,
        headerH,
        cell.linhas,
        'F2',
        fontSize,
        leading,
        '#ffffff',
        'center',
        padX,
      );
      x += w;
    });
    doc.strokeLine(marginX, yPos, marginX + tableW, yPos, borderWidth, borderColor);
    doc.strokeLine(
      marginX,
      yPos + headerH,
      marginX + tableW,
      yPos + headerH,
      borderWidth,
      borderColor,
    );
    let vx = marginX;
    doc.strokeLine(vx, yPos, vx, yPos + headerH, borderWidth, borderColor);
    for (const w of widths) {
      vx += w;
      doc.strokeLine(vx, yPos, vx, yPos + headerH, borderWidth, borderColor);
    }
    return yPos + headerH;
  };

  let y = desenharCabecalhoPagina(doc, opts, marginX, topY);
  y = drawHeader(y);

  if (!opts.missas.length) {
    const aviso = 'Nenhuma missa nesta escala.';
    const w = measureText(aviso, 10, 'F1');
    doc.drawText(marginX + Math.max(0, (tableW - w) / 2), y + 22, aviso, 'F1', 10, '#444444');
    return doc.build();
  }

  const rows: GradeRowData[] = opts.missas.map((m) => {
    const dt = extrairDataHora(m.data);
    const horarioLocal = m.comunidadeSigla ? `${dt.hora} ${m.comunidadeSigla}` : dt.hora;
    const pastoralCells: CelulaLayout[] = opts.pastorais.map((p, idx) => {
      const nomes = m.escalados
        .filter((e) => e.pastoralId === p.id)
        .map((e) => e.nome.toUpperCase() + (e.funcao ? ` (${e.funcao})` : ''));
      const texto = nomes.join(', ') || 'x';
      const colW = widths[4 + idx] - padX * 2;
      return {
        linhas: wrapParagraph(texto, colW, fontSize, 'F1'),
        font: 'F1',
        align: nomes.length ? 'left' : 'center',
        color: '#000000',
      };
    });
    const cells: CelulaLayout[] = [
      {
        linhas: wrapParagraph(dt.diaMes, widths[0] - padX * 2, fontSize, 'F1'),
        font: 'F1',
        align: 'center',
        color: '#000000',
      },
      {
        linhas: wrapParagraph(
          (DIAS_COMPLETOS[dt.diaSemana] ?? '').toUpperCase(),
          widths[1] - padX * 2,
          fontSize,
          'F1',
        ),
        font: 'F1',
        align: 'center',
        color: '#000000',
      },
      {
        linhas: wrapParagraph(m.nome, widths[2] - padX * 2, fontSize, 'F2'),
        font: 'F2',
        align: 'center',
        color: '#000000',
      },
      {
        linhas: wrapParagraph(horarioLocal, widths[3] - padX * 2, fontSize, 'F1'),
        font: 'F1',
        align: 'center',
        color: '#000000',
      },
      ...pastoralCells,
      { linhas: [''], font: 'F1', align: 'center', color: '#000000' },
    ];
    const maxLines = Math.max(...cells.map((c) => c.linhas.length));
    return {
      chaveDia: dt.chaveDia,
      nomeMissa: m.nome,
      bg: CORES_LITURGICAS_GRADE[m.corLiturgica] ?? '#ffffff',
      cells,
      height: Math.max(20, maxLines * leading + padY * 2),
    };
  });

  // Agrupa por página e aplica mesclagem vertical (SPAN) em DATA, DIA DA SEMANA e PROGRAMAÇÃO.
  const pageChunks: GradeRowData[][] = [];
  let pageRows: GradeRowData[] = [];
  let cursor = y;
  for (const row of rows) {
    if (cursor + row.height > bottomY && pageRows.length > 0) {
      pageChunks.push(pageRows);
      pageRows = [];
      cursor = 34 + headerH;
    }
    pageRows.push(row);
    cursor += row.height;
  }
  if (pageRows.length) pageChunks.push(pageRows);

  pageChunks.forEach((chunk, pIdx) => {
    if (pIdx > 0) {
      doc.novaPagina();
      y = drawHeader(34);
    }

    // Calcula spans dentro da página atual.
    const rowY: number[] = [];
    let cy = y;
    for (const r of chunk) {
      rowY.push(cy);
      cy += r.height;
    }

    // 1. Preenche fundos por linha (exceto a última coluna LISTA DE PRESENÇA, que fica branca).
    chunk.forEach((r, idx) => {
      let cx = marginX;
      for (let c = 0; c < widths.length - 1; c++) {
        doc.fillRect(cx, rowY[idx], widths[c], r.height, r.bg);
        cx += widths[c];
      }
    });

    // 2. Identifica grupos contíguos do mesmo dia nesta página.
    let idx = 0;
    const col0X = marginX;
    const col1X = marginX + widths[0];
    const col2X = marginX + widths[0] + widths[1];
    const col3X = col2X + widths[2];

    while (idx < chunk.length) {
      const diaRef = chunk[idx].chaveDia;
      let fim = idx;
      while (fim + 1 < chunk.length && chunk[fim + 1].chaveDia === diaRef) {
        fim++;
      }
      const spanTop = rowY[idx];
      const spanH = rowY[fim] + chunk[fim].height - spanTop;
      const mesmoNomeDia = new Set(chunk.slice(idx, fim + 1).map((r) => r.nomeMissa)).size === 1;

      // DATA e DIA DA SEMANA mesclados no bloco do dia.
      doc.drawWrappedCellText(
        col0X,
        spanTop,
        widths[0],
        spanH,
        chunk[idx].cells[0].linhas,
        chunk[idx].cells[0].font,
        fontSize,
        leading,
        '#000000',
        'center',
        padX,
      );
      doc.drawWrappedCellText(
        col1X,
        spanTop,
        widths[1],
        spanH,
        chunk[idx].cells[1].linhas,
        chunk[idx].cells[1].font,
        fontSize,
        leading,
        '#000000',
        'center',
        padX,
      );

      if (mesmoNomeDia) {
        doc.drawWrappedCellText(
          col2X,
          spanTop,
          widths[2],
          spanH,
          chunk[idx].cells[2].linhas,
          chunk[idx].cells[2].font,
          fontSize,
          leading,
          '#000000',
          'center',
          padX,
        );
      }

      // Renderiza colunas não mescladas linha a linha e bordas horizontais seletivas.
      for (let r = idx; r <= fim; r++) {
        const ry = rowY[r];
        const rh = chunk[r].height;
        if (!mesmoNomeDia) {
          doc.drawWrappedCellText(
            col2X,
            ry,
            widths[2],
            rh,
            chunk[r].cells[2].linhas,
            chunk[r].cells[2].font,
            fontSize,
            leading,
            '#000000',
            'center',
            padX,
          );
        }
        let cx = col3X;
        for (let c = 3; c < widths.length; c++) {
          const cell = chunk[r].cells[c];
          doc.drawWrappedCellText(
            cx,
            ry,
            widths[c],
            rh,
            cell.linhas,
            cell.font,
            fontSize,
            leading,
            cell.color,
            cell.align,
            padX,
          );
          cx += widths[c];
        }
        // Borda inferior de cada linha: nas mescladas só fecha no fim do grupo.
        const by = ry + rh;
        if (r === fim) {
          doc.strokeLine(marginX, by, marginX + tableW, by, borderWidth, borderColor);
        } else {
          const startX = mesmoNomeDia ? col3X : col2X;
          doc.strokeLine(startX, by, marginX + tableW, by, borderWidth, borderColor);
        }
      }

      idx = fim + 1;
    }

    // 3. Bordas verticais completas da página.
    const tableBottom = rowY[chunk.length - 1] + chunk[chunk.length - 1].height;
    let vx = marginX;
    doc.strokeLine(vx, y, vx, tableBottom, borderWidth, borderColor);
    for (const w of widths) {
      vx += w;
      doc.strokeLine(vx, y, vx, tableBottom, borderWidth, borderColor);
    }
  });

  return doc.build();
}

export function gerarPdfMock(opts: MockPdfOpcoes): Blob {
  const bytes =
    opts.modelo === 'grade_pastorais' ? gerarPdfGradePastorais(opts) : gerarPdfPadrao(opts);
  return new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
}
