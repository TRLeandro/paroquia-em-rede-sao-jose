import { Injectable, computed, signal } from '@angular/core';
import { Observable, of } from 'rxjs';
import { Membro, PastoralTipo } from '../models/membro.model';

@Injectable({
  providedIn: 'root',
})
export class MembroService {
  private readonly membrosSignal = signal<Membro[]>([
    {
      id: '1',
      nome: 'Gabriel Santos',
      dataNascimento: '14/05/2015',
      idade: 11,
      funcao: 'Coroinha',
      pastoral: 'Pastoral dos Coroinhas',
      telefone: '(63) 99233-8877',
      tempoServico: '1 ano e 4 meses',
      codigo: '#CR-014',
      situacao: 'ativo',
      responsavel: {
        nome: 'Ana Silva Santos',
        vinculo: 'Mãe',
        telefone: '(63) 99233-8877',
      },
      termoConsentimento: {
        aceito: true,
        dataAceite: '14/05/2025',
        nomeDocumento: 'termo-consentimento-gabriel-santos.pdf',
      },
      dataCadastro: '14/05/2025',
    },
    {
      id: '2',
      nome: 'Lucas Oliveira',
      dataNascimento: '14/06/2017',
      idade: 9,
      funcao: 'Coroinha',
      pastoral: 'Pastoral dos Coroinhas',
      telefone: '(63) 98411-2233',
      tempoServico: '2 anos',
      codigo: '#CR-008',
      situacao: 'ativo',
      responsavel: {
        nome: 'Carlos Oliveira',
        vinculo: 'Pai',
        telefone: '(63) 98455-0091',
      },
      termoConsentimento: {
        aceito: true,
        dataAceite: '12/03/2024',
        nomeDocumento: 'termo-consentimento-lucas-oliveira.pdf',
      },
      dataCadastro: '12/03/2024',
    },
    {
      id: '3',
      nome: 'Maria Clara Nogueira',
      dataNascimento: '20/08/2013',
      idade: 13,
      funcao: 'Coroinha',
      pastoral: 'Pastoral dos Coroinhas',
      telefone: '(63) 99100-4455',
      tempoServico: '3 anos e 1 mês',
      codigo: '#CR-002',
      situacao: 'ativo',
      responsavel: {
        nome: 'Helena Nogueira',
        vinculo: 'Mãe',
        telefone: '(63) 99100-4455',
      },
      termoConsentimento: {
        aceito: true,
        dataAceite: '10/08/2023',
        nomeDocumento: 'termo-consentimento-maria-clara.pdf',
      },
      dataCadastro: '10/08/2023',
    },
    {
      id: '4',
      nome: 'Beatrice Fontana Neto',
      dataNascimento: '03/05/2015',
      idade: 11,
      funcao: 'Coroinha',
      pastoral: 'Pastoral dos Coroinhas',
      telefone: '(63) 99877-1234',
      tempoServico: 'Recém-admitida',
      codigo: '#CR-031',
      situacao: 'pendente',
      responsavel: {
        nome: 'Roberto Fontana',
        vinculo: 'Pai',
        telefone: '(63) 99877-1234',
      },
      termoConsentimento: {
        aceito: true,
        dataAceite: '17/09/2026',
        nomeDocumento: 'termo-consentimento-beatrice-fontana.pdf',
        infoDocumento: 'Assinado pelo responsável legal (Roberto Fontana) · 17/09/2026 · 240 KB',
        tamanhoDocumento: '240 KB',
      },
      dataCadastro: '18/09/2026',
      cadastradoPor: 'Mateus Viana (Coordenador)',
      formacaoConcluida: 'Sim — turma de agosto/2026',
    },
    {
      id: '5',
      nome: 'Pedro Henrique Prado',
      dataNascimento: '22/08/2016',
      idade: 10,
      funcao: 'Coroinha',
      pastoral: 'Pastoral dos Coroinhas',
      telefone: '(63) 99123-4477',
      tempoServico: 'Recém-admitido',
      codigo: '#CR-032',
      situacao: 'pendente',
      responsavel: {
        nome: 'Juliana Prado',
        vinculo: 'Mãe',
        telefone: '(63) 99123-4477',
      },
      termoConsentimento: {
        aceito: true,
        dataAceite: '14/09/2026',
        nomeDocumento: 'termo-consentimento-pedro-henrique.pdf',
        infoDocumento: 'Assinada pela responsável legal (Juliana Prado) · 14/09/2026 · 198 KB',
        tamanhoDocumento: '198 KB',
      },
      dataCadastro: '15/09/2026',
      cadastradoPor: 'Mateus Viana (Coordenador)',
      formacaoConcluida: 'Sim — turma de agosto/2026',
    },
    {
      id: '6',
      nome: 'Mateus Vieira Campos',
      dataNascimento: '03/02/2008',
      idade: 18,
      funcao: 'Acólito',
      pastoral: 'Acólitos & Cerimoniários',
      telefone: '(63) 99100-4455',
      tempoServico: 'Recém-admitido',
      codigo: '#AC-018',
      situacao: 'pendente',
      termoConsentimento: {
        aceito: true,
        dataAceite: '09/09/2026',
        nomeDocumento: 'termo-consentimento-mateus-vieira.pdf',
        infoDocumento: 'Assinado pelo próprio (maior de idade) · 09/09/2026 · 212 KB',
        tamanhoDocumento: '212 KB',
      },
      dataCadastro: '10/09/2026',
      cadastradoPor: 'Tiago Rocha (Coordenador)',
      formacaoConcluida: 'Sim — concluiu formação de acólito',
    },
    {
      id: '7',
      nome: 'Matheus Rezende',
      dataNascimento: '11/02/2014',
      idade: 12,
      funcao: 'Coroinha',
      pastoral: 'Pastoral dos Coroinhas',
      telefone: '(63) 98700-5512',
      tempoServico: '6 meses',
      codigo: '#CR-005',
      situacao: 'inativo',
      responsavel: {
        nome: 'Cláudia Rezende',
        vinculo: 'Mãe',
        telefone: '(63) 98700-5512',
      },
      termoConsentimento: {
        aceito: true,
        dataAceite: '01/02/2025',
        nomeDocumento: 'termo-consentimento-matheus-rezende.pdf',
      },
      dataCadastro: '01/02/2025',
      motivoInativacao: 'Mudança de paróquia',
    },
  ]);

  readonly membros = this.membrosSignal.asReadonly();

  readonly pendentes = computed(() =>
    this.membrosSignal().filter((m) => m.situacao === 'pendente')
  );

  readonly ativos = computed(() =>
    this.membrosSignal().filter((m) => m.situacao === 'ativo')
  );

  readonly inativos = computed(() =>
    this.membrosSignal().filter((m) => m.situacao === 'inativo')
  );

  listar(): Observable<Membro[]> {
    return of(this.membrosSignal());
  }

  obterPorId(id: string): Observable<Membro | undefined> {
    return of(this.membrosSignal().find((m) => m.id === id));
  }

  obterPendentes(): Observable<Membro[]> {
    return of(this.pendentes());
  }

  cadastrar(dados: Omit<Membro, 'id'>): Observable<Membro> {
    const idade = this.calcularIdade(dados.dataNascimento) ?? dados.idade ?? 0;
    const prefixo = dados.pastoral === 'Pastoral dos Coroinhas' ? '#CR' : '#AC';
    const numAleatorio = Math.floor(100 + Math.random() * 900);
    const codigo = dados.codigo || `${prefixo}-${numAleatorio}`;

    const novoMembro: Membro = {
      ...dados,
      id: String(Date.now()),
      idade,
      codigo,
      situacao: 'pendente', // Novos cadastros vão para homologação do pároco
      dataCadastro: dados.dataCadastro || new Date().toLocaleDateString('pt-BR'),
      cadastradoPor: dados.cadastradoPor || 'Coordenador',
    };

    this.membrosSignal.update((lista) => [novoMembro, ...lista]);
    return of(novoMembro);
  }

  atualizar(id: string, dadosAtualizados: Partial<Membro>): Observable<Membro | undefined> {
    let membroAtualizado: Membro | undefined;

    this.membrosSignal.update((lista) =>
      lista.map((m) => {
        if (m.id === id) {
          const dataNasc = dadosAtualizados.dataNascimento || m.dataNascimento;
          const idade = this.calcularIdade(dataNasc) ?? m.idade;
          membroAtualizado = {
            ...m,
            ...dadosAtualizados,
            idade,
          };
          return membroAtualizado;
        }
        return m;
      })
    );

    return of(membroAtualizado);
  }

  homologar(id: string): Observable<Membro | undefined> {
    let homologado: Membro | undefined;
    this.membrosSignal.update((lista) =>
      lista.map((m) => {
        if (m.id === id) {
          homologado = {
            ...m,
            situacao: 'ativo',
            tempoServico: m.tempoServico || 'Recém-admitido',
          };
          return homologado;
        }
        return m;
      })
    );
    return of(homologado);
  }

  recusar(id: string, justificativa: string): Observable<Membro | undefined> {
    let recusado: Membro | undefined;
    this.membrosSignal.update((lista) =>
      lista.map((m) => {
        if (m.id === id) {
          recusado = {
            ...m,
            situacao: 'inativo',
            motivoRecusa: justificativa,
          };
          return recusado;
        }
        return m;
      })
    );
    return of(recusado);
  }

  desativar(id: string, motivo: string): Observable<Membro | undefined> {
    let desativado: Membro | undefined;
    this.membrosSignal.update((lista) =>
      lista.map((m) => {
        if (m.id === id) {
          desativado = {
            ...m,
            situacao: 'inativo',
            motivoInativacao: motivo,
          };
          return desativado;
        }
        return m;
      })
    );
    return of(desativado);
  }

  reativar(id: string): Observable<Membro | undefined> {
    let reativado: Membro | undefined;
    this.membrosSignal.update((lista) =>
      lista.map((m) => {
        if (m.id === id) {
          reativado = {
            ...m,
            situacao: 'pendente', // Volta para homologação do pároco
            motivoInativacao: undefined,
          };
          return reativado;
        }
        return m;
      })
    );
    return of(reativado);
  }

  /**
   * Calcula a idade com base na data de nascimento (suporta dd/mm/aaaa e yyyy-mm-dd).
   */
  calcularIdade(dataNascimento: string | null | undefined): number | null {
    if (!dataNascimento) return null;

    let ano = 0;
    let mes = 0;
    let dia = 0;

    const regexBr = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;
    const regexIso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/;

    if (regexBr.test(dataNascimento.trim())) {
      const match = dataNascimento.trim().match(regexBr);
      if (match) {
        dia = parseInt(match[1], 10);
        mes = parseInt(match[2], 10) - 1;
        ano = parseInt(match[3], 10);
      }
    } else if (regexIso.test(dataNascimento.trim())) {
      const match = dataNascimento.trim().match(regexIso);
      if (match) {
        ano = parseInt(match[1], 10);
        mes = parseInt(match[2], 10) - 1;
        dia = parseInt(match[3], 10);
      }
    } else {
      const anoMatch = dataNascimento.match(/(\d{4})/);
      if (anoMatch) {
        ano = parseInt(anoMatch[1], 10);
        const agora = new Date();
        return agora.getFullYear() - ano;
      }
      return null;
    }

    if (ano < 1900 || ano > 2099) return null;

    const dataNasc = new Date(ano, mes, dia);
    const hoje = new Date(); // ano base do sistema

    let idade = hoje.getFullYear() - dataNasc.getFullYear();
    const m = hoje.getMonth() - dataNasc.getMonth();
    if (m < 0 || (m === 0 && hoje.getDate() < dataNasc.getDate())) {
      idade--;
    }

    return idade >= 0 ? idade : null;
  }
}
