import { Injectable } from '@angular/core';
import {
  AnoLiturgico,
  CelebracaoLiturgica,
  CorLiturgica,
  GrauLiturgico,
  PreviaCalendario,
  TipoMissa,
} from '../models/calendario.model';
import { CALENDARIO_2026 } from './calendario-2026.mock';

/**
 * Calendário litúrgico em memória para o modo mock. Repete as regras do backend
 * (administrativo/services/calendario_liturgico.py): leitura do .ics, rosa no Gaudete e
 * no Laetare, celebração padrão do dia e reimportação que mantém as usadas em missas.
 */
type Item = Omit<CelebracaoLiturgica, 'id' | 'padrao'>;

const COR_POR_SIMBOLO: Record<string, CorLiturgica> = {
  '\u{1F7E2}': 'VERDE',
  '\u26AA': 'BRANCO',
  '\u{1F534}': 'VERMELHO',
  '\u{1F7E3}': 'ROXO',
};
const ROSA = /^Domingo (III do Advento|IV da Quaresma)\b/i;

function peso(c: { grau: GrauLiturgico; nome: string }) {
  if (c.grau === 'S') return 5;
  if (c.grau === 'F') return 4;
  if (/^domingo/i.test(c.nome)) return 3.5;
  if (c.grau === 'M') return 3;
  if (c.grau === 'm') return 0;
  return 1;
}

function item(data: string, cor: CorLiturgica, grau: string, nome: string): Item {
  const g = (['S', 'F', 'M', 'm'].includes(grau) ? grau : '') as GrauLiturgico;
  const tipo: TipoMissa =
    g === 'S' ? 'SOLENE' : new Date(data + 'T12:00:00').getDay() === 0 ? 'DOMINICAL' : 'COMUM';
  return { data, nome, cor_liturgica: ROSA.test(nome) ? 'ROSA' : cor, grau: g, tipo_missa: tipo };
}

export function lerIcs(texto: string, relatorio = { eventos: 0, ignorados: 0 }): Item[] {
  const linhas = texto.replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '');
  if (!linhas.includes('BEGIN:VCALENDAR')) return [];
  const eventos = linhas.match(/BEGIN:VEVENT[\s\S]*?END:VEVENT/g) ?? [];
  const vistos = new Set<string>();
  const itens = eventos.flatMap((e) => {
    const d = /DTSTART;VALUE=DATE:(\d{4})(\d{2})(\d{2})/.exec(e);
    const s = /SUMMARY:(.*)/.exec(e)?.[1]?.replace(/\\,/g, ',').trim();
    const m = s ? /^(\S+)\s*(?:\[(\w)\*?\])?\s*(.*)$/u.exec(s) : null;
    const cor = m && COR_POR_SIMBOLO[m[1].replace(/[\uFE0E\uFE0F]/g, '')];
    if (!d || !m || !cor || !m[3]) return [];
    const data = `${d[1]}-${d[2]}-${d[3]}`;
    const nome = m[3].trim().slice(0, 200);
    const dia = new Date(data + 'T12:00:00');
    if (
      Number.isNaN(dia.getTime()) ||
      dia.getFullYear() !== Number(d[1]) ||
      dia.getMonth() + 1 !== Number(d[2]) ||
      dia.getDate() !== Number(d[3])
    )
      return [];
    const chave = JSON.stringify([data, nome]);
    if (vistos.has(chave)) return [];
    vistos.add(chave);
    return [item(data, cor, m[2] ?? '', nome)];
  });
  relatorio.eventos = eventos.length;
  relatorio.ignorados = eventos.length - itens.length;
  return itens;
}

@Injectable({ providedIn: 'root' })
export class MockCalendarioLiturgico {
  private seq = 1;
  private lista: CelebracaoLiturgica[] = [];
  private importados = new Map<number, string>();
  /** Celebrações usadas por missas do mock (atualizado pela MockCalendarioApi). */
  usadas: () => Set<number> = () => new Set();

  constructor() {
    this.gravar(
      CALENDARIO_2026.map(([d, c, g, n]) => item(d, c as CorLiturgica, g, n)),
      '2026-11-04T10:12:00-03:00',
    );
  }

  doPeriodo(ano: number, mes?: number) {
    const prefixo = mes ? `${ano}-${String(mes).padStart(2, '0')}-` : `${ano}-`;
    return this.lista.filter((c) => c.data.startsWith(prefixo)).map((c) => ({ ...c }));
  }

  padraoDoDia(data: string) {
    return this.lista.find((c) => c.data === data && c.padrao);
  }

  anos(): AnoLiturgico[] {
    return [...this.importados.keys()].sort().map((ano) => {
      const celebracoes = this.doPeriodo(ano);
      const porDia = this.porDia(celebracoes);
      return {
        ano,
        dias: porDia.size,
        celebracoes: celebracoes.length,
        dias_com_opcoes: [...porDia.values()].filter((l) => l.length > 1).length,
        importado_em: this.importados.get(ano) ?? null,
      };
    });
  }

  previa(itens: Item[], relatorio = { eventos: itens.length, ignorados: 0 }): PreviaCalendario {
    const ano = Number(itens[0].data.slice(0, 4));
    const porDia = this.porDia(itens);
    const cores = { VERDE: 0, BRANCO: 0, VERMELHO: 0, ROXO: 0, ROSA: 0 } as Record<
      CorLiturgica,
      number
    >;
    itens.forEach((i) => cores[i.cor_liturgica]++);
    const existentes = this.doPeriodo(ano);
    const usadas = this.usadas();
    return {
      ano,
      dias: porDia.size,
      celebracoes: itens.length,
      dias_com_opcoes: [...porDia.values()].filter((l) => l.length > 1).length,
      cores,
      ja_existe: existentes.length > 0,
      mantidas: existentes.filter((c) => usadas.has(c.id)).length,
      ...relatorio,
    };
  }

  gravar(itens: Item[], quando = new Date().toISOString()) {
    const ano = Number(itens[0].data.slice(0, 4));
    const prefixo = `${ano}-`;
    const usadas = this.usadas();
    const mantidas = this.lista.filter((c) => c.data.startsWith(prefixo) && usadas.has(c.id));
    for (const mantida of mantidas) {
      const atual = itens.find((i) => i.data === mantida.data && i.nome === mantida.nome);
      if (atual) Object.assign(mantida, atual);
    }
    const novas = itens
      .filter((i) => !mantidas.some((m) => m.data === i.data && m.nome === i.nome))
      .map((i) => ({ ...i, id: this.seq++, padrao: false }));
    const doAno = [...mantidas, ...novas];
    const atuais = doAno.filter((c) => itens.some((i) => i.data === c.data && i.nome === c.nome));
    doAno.forEach((c) => (c.padrao = false));
    for (const lista of this.porDia(atuais).values()) {
      lista.reduce((a, b) => (peso(b) > peso(a) ? b : a)).padrao = true;
    }
    this.lista = [...this.lista.filter((c) => !c.data.startsWith(prefixo)), ...doAno];
    this.importados.set(ano, quando);
    return this.anos().find((a) => a.ano === ano)!;
  }

  private porDia<T extends { data: string }>(itens: T[]) {
    const mapa = new Map<string, T[]>();
    for (const i of itens) {
      const grupo = mapa.get(i.data);
      if (grupo) grupo.push(i);
      else mapa.set(i.data, [i]);
    }
    return mapa;
  }
}
