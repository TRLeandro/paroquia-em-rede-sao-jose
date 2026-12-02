import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of } from 'rxjs';
import { afterEach, describe, expect, it } from 'vitest';
import { authStub, usuarioTeste } from '../../../testing/auth-stub';
import { AuthService } from '../auth/auth.service';
import { INSTITUICAO_PADRAO } from '../instituicao/instituicao.model';
import { INSTITUICAO_MOCK, InstituicaoService } from '../instituicao/instituicao.service';
import { MockCalendarioApi } from './mock-calendario-api';
import { gerarPdfMock } from './mock-pdf';

async function lerPdfTexto(blob: Blob): Promise<{ texto: string; bytes: Uint8Array }> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const texto = new TextDecoder('latin1').decode(bytes);
  return { texto, bytes };
}

function decodificarWinAnsi(texto: string): string {
  // Extrai literais (...) dos streams PDF para conferir texto gerado (desfazendo escapes).
  const partes: string[] = [];
  const re = /\(((?:\\.|[^\\()])*)\)\s*Tj/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(texto)) !== null) {
    partes.push(m[1].replace(/\\([()\\])/g, '$1'));
  }
  return partes.join('\n');
}

describe('mock-pdf', () => {
  it('gera PDF 1.4 válido no modelo padrao (A4 retrato) com acentos, comunidade e paginação', async () => {
    const missas = Array.from({ length: 42 }, (_, i) => ({
      id: i + 1,
      nome: i === 0 ? 'Missa de São José (Matriz)' : `Missa ${i + 1}`,
      data: `2026-11-${String((i % 28) + 1).padStart(2, '0')}T19:30:00-03:00`,
      corLiturgica: (i % 2 === 0 ? 'VERDE' : 'BRANCO') as 'VERDE' | 'BRANCO',
      comunidadeSigla: i === 0 ? 'PSJ' : null,
      escalados: i === 0 ? [{ nome: 'Ana Clara', pastoralId: 1, funcao: 'Turíbulo' }] : [],
    }));

    const blob = gerarPdfMock({
      modelo: 'padrao',
      ano: 2026,
      mes: 11,
      sistemaNome: 'Escala Matriz',
      nomeCurto: 'Paróquia São José',
      corPrimaria: '#1B4332',
      comunidadeTitulo: 'Paróquia São José (PSJ)',
      pastorais: [{ id: 1, nome: 'Coroinhas' }],
      missas,
    });

    expect(blob.type).toBe('application/pdf');
    const { texto } = await lerPdfTexto(blob);
    expect(texto.startsWith('%PDF-1.4\n')).toBe(true);
    expect(texto.trimEnd().endsWith('%%EOF')).toBe(true);
    expect(texto).toContain('/Encoding /WinAnsiEncoding');
    expect(texto).toContain('/MediaBox [0 0 595 842]');
    // 42 missas não cabem em 1 página -> múltiplas páginas
    const totalPaginas = (texto.match(/\/Type \/Page\b/g) ?? []).length;
    expect(totalPaginas).toBeGreaterThan(1);

    const conteudo = decodificarWinAnsi(texto);
    expect(conteudo).toContain('ESCALA DE NOVEMBRO/2026');
    expect(conteudo).toContain('Escala Matriz · Paróquia São José · Paróquia São José (PSJ)');
    expect(conteudo).toContain('19:30 PSJ');
    expect(conteudo).toContain('ANA CLARA: Turíbulo');
    expect(conteudo).toContain('Missa de São José (Matriz)');
    expect(conteudo).toContain('-');
  });

  it('exibe mensagem vazia no modelo padrao quando não há missas', async () => {
    const blob = gerarPdfMock({
      modelo: 'padrao',
      ano: 2026,
      mes: 11,
      sistemaNome: 'Paróquia em Rede',
      nomeCurto: 'Santuário N. Sra. de Fátima',
      corPrimaria: '#16305A',
      pastorais: [],
      missas: [],
    });
    const { texto } = await lerPdfTexto(blob);
    const conteudo = decodificarWinAnsi(texto);
    expect(conteudo).toContain('Nenhuma missa nesta escala.');
  });

  it('gera PDF no modelo grade_pastorais (A4 paisagem) com colunas por pastoral, "x" e agrupamento diário', async () => {
    const blob = gerarPdfMock({
      modelo: 'grade_pastorais',
      ano: 2026,
      mes: 11,
      sistemaNome: 'Escala Catedral',
      nomeCurto: 'Catedral Matriz',
      corPrimaria: '#581C3C',
      pastorais: [
        { id: 2, nome: 'Acólitos' },
        { id: 1, nome: 'Coroinhas' },
      ],
      missas: [
        {
          id: 1,
          nome: 'Domingo I',
          data: '2026-11-01T18:00:00-03:00',
          corLiturgica: 'VERDE',
          comunidadeSigla: 'NSR',
          escalados: [{ nome: 'Carlos Silva', pastoralId: 2 }],
        },
        {
          id: 2,
          nome: 'Domingo I',
          data: '2026-11-01T19:30:00-03:00',
          corLiturgica: 'VERDE',
          comunidadeSigla: 'PSJ',
          escalados: [
            { nome: 'Ana Clara', pastoralId: 1, funcao: 'Cerimoniário' },
            { nome: 'Bruno Lima', pastoralId: 1 },
          ],
        },
      ],
    });

    const { texto } = await lerPdfTexto(blob);
    expect(texto).toContain('/MediaBox [0 0 842 595]');
    const conteudo = decodificarWinAnsi(texto);
    const linear = conteudo.replace(/\n/g, ' ');
    expect(linear).toContain('ESCALA DE NOVEMBRO/2026');
    expect(linear).toContain('Escala Catedral · Catedral Matriz');
    expect(linear).toContain('DATA');
    expect(linear).toContain('DIA DA SEMANA');
    expect(linear).toContain('PROGRAMAÇÃO');
    expect(linear).toContain('HORÁRIO/LOCAL');
    expect(linear).toContain('ACÓLITOS');
    expect(linear).toContain('COROINHAS');
    expect(linear).toContain('LISTA DE PRESENÇA');
    expect(linear).toContain('18:00 NSR');
    expect(linear).toContain('19:30 PSJ');
    expect(linear).toContain('CARLOS SILVA');
    expect(linear).toContain('ANA CLARA (Cerimoniário), BRUNO LIMA');
    expect(conteudo).toContain('x');
    // DATA e PROGRAMAÇÃO agrupadas quando todas as missas do dia têm o mesmo nome
    expect(conteudo.match(/^01\/11$/gm)?.length).toBe(1);
    expect(conteudo.match(/^Domingo I$/gm)?.length).toBe(1);
  });
});

describe('MockCalendarioApi.pdf', () => {
  afterEach(() => TestBed.resetTestingModule());

  async function setup(
    perfil: 'ADMINISTRADOR' | 'COORDENADOR' | 'SEM_PERMISSAO',
    modelo: 'padrao' | 'grade_pastorais',
  ) {
    const auth = authStub(perfil === 'SEM_PERMISSAO' ? 'COORDENADOR' : perfil);
    if (perfil === 'SEM_PERMISSAO') {
      const u = usuarioTeste('COORDENADOR');
      u.permissoes = [];
      auth.currentUser.set(u);
    }
    const instMock = {
      obterPublico: () =>
        of({
          ...INSTITUICAO_PADRAO,
          sistema_nome: 'Escala Matriz',
          nome_curto: 'Paróquia São José',
          cor_primaria: '#1B4332',
          pdf_modelo: modelo,
        }),
      obterAdmin: () => of(INSTITUICAO_PADRAO),
      salvarAdmin: () => of(INSTITUICAO_PADRAO),
      restaurarPadrao: () => of(INSTITUICAO_PADRAO),
      enviarLogo: () => of(INSTITUICAO_PADRAO),
      removerLogo: () => of(INSTITUICAO_PADRAO),
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: auth },
        { provide: INSTITUICAO_MOCK, useValue: instMock },
      ],
    });
    await TestBed.inject(InstituicaoService).carregar();
    return { api: TestBed.inject(MockCalendarioApi), auth };
  }

  it('usa pdf_modelo e identidade do InstituicaoService e filtra por comunidade', async () => {
    const { api } = await setup('ADMINISTRADOR', 'grade_pastorais');
    const c1 = await firstValueFrom(
      api.salvarComunidade({ nome: 'Paróquia São José', sigla: 'PSJ', ativa: true }),
    );
    const c2 = await firstValueFrom(
      api.salvarComunidade({ nome: 'Capela Rosário', sigla: 'NSR', ativa: true }),
    );
    const mes = await firstValueFrom(api.criarMes(2026, 11));
    await firstValueFrom(
      api.salvarMissa({
        escala_mes: mes.id,
        nome: 'Missa PSJ',
        data: '2026-11-01T19:30:00-03:00',
        cor_liturgica: 'VERDE',
        tipo_missa: 'DOMINICAL',
        comunidade_id: c1.id,
        vagas: [{ pastoral_id: 1, vagas: 2 }],
      }),
    );
    await firstValueFrom(
      api.salvarMissa({
        escala_mes: mes.id,
        nome: 'Missa NSR',
        data: '2026-11-01T18:00:00-03:00',
        cor_liturgica: 'VERDE',
        tipo_missa: 'DOMINICAL',
        comunidade_id: c2.id,
        vagas: [{ pastoral_id: 2, vagas: 1 }],
      }),
    );

    const blob = await firstValueFrom(api.pdf(mes.id, undefined, c1.id));
    const { texto } = await lerPdfTexto(blob);
    expect(texto).toContain('/MediaBox [0 0 842 595]');
    const conteudo = decodificarWinAnsi(texto);
    expect(conteudo).toContain('Escala Matriz · Paróquia São José · Paróquia São José (PSJ)');
    expect(conteudo).toContain('19:30 PSJ');
    expect(conteudo).not.toContain('18:00 NSR');
    expect(conteudo).not.toContain('Missa NSR');
  });

  it('isola escopo por pastoral do coordenador e bloqueia 403 sem permissão ou fora do alcance', async () => {
    const { api: apiSem } = await setup('SEM_PERMISSAO', 'grade_pastorais');
    await expect(firstValueFrom(apiSem.pdf(1))).rejects.toMatchObject({ status: 403 });

    TestBed.resetTestingModule();
    const { api, auth } = await setup('ADMINISTRADOR', 'grade_pastorais');
    const mes = await firstValueFrom(api.criarMes(2026, 11));
    await firstValueFrom(
      api.salvarMissa({
        escala_mes: mes.id,
        nome: 'Missa Coroinhas',
        data: '2026-11-01T08:00:00-03:00',
        cor_liturgica: 'VERDE',
        tipo_missa: 'DOMINICAL',
        vagas: [{ pastoral_id: 1, vagas: 2 }],
      }),
    );
    await firstValueFrom(
      api.salvarMissa({
        escala_mes: mes.id,
        nome: 'Missa Exclusiva Acolitos',
        data: '2026-11-08T10:00:00-03:00',
        cor_liturgica: 'VERDE',
        tipo_missa: 'DOMINICAL',
        vagas: [{ pastoral_id: 2, vagas: 2 }],
      }),
    );

    // Troca para coordenador (restrito à pastoral 1 - Coroinhas)
    auth.currentUser.set(usuarioTeste('COORDENADOR'));
    await expect(firstValueFrom(api.pdf(mes.id, 2))).rejects.toMatchObject({ status: 403 });

    const blob = await firstValueFrom(api.pdf(mes.id));
    const { texto } = await lerPdfTexto(blob);
    const conteudo = decodificarWinAnsi(texto);
    expect(conteudo).toContain('COROINHAS');
    expect(conteudo).toContain('Missa Coroinhas');
    expect(conteudo).not.toContain('ACÓLITOS');
    expect(conteudo).not.toContain('Missa Exclusiva Acolitos');
  });
});
