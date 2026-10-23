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
      status_aprovacao: 'APROVADO',
      ativo: true,
      responsavel: {
        nome: 'Ana Silva Santos',
        dataNascimento: '10/04/1982',
        telefone: '(63) 99233-8877',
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
      status_aprovacao: 'APROVADO',
      ativo: true,
      responsavel: {
        nome: 'Carlos Oliveira',
        dataNascimento: '25/09/1980',
        telefone: '(63) 98455-0091',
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
      status_aprovacao: 'APROVADO',
      ativo: true,
      responsavel: {
        nome: 'Helena Nogueira',
        dataNascimento: '12/12/1983',
        telefone: '(63) 99100-4455',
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
      status_aprovacao: 'PENDENTE',
      ativo: false,
      responsavel: {
        nome: 'Roberto Fontana',
        dataNascimento: '17/03/1981',
        telefone: '(63) 99877-1234',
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
      status_aprovacao: 'PENDENTE',
      ativo: false,
      responsavel: {
        nome: 'Juliana Prado',
        dataNascimento: '22/07/1985',
        telefone: '(63) 99123-4477',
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
      status_aprovacao: 'PENDENTE',
      ativo: false,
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
      status_aprovacao: 'APROVADO',
      ativo: false,
      responsavel: {
        nome: 'Cláudia Rezende',
        dataNascimento: '01/02/1979',
        telefone: '(63) 98700-5512',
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
      status_aprovacao: 'PENDENTE',
      ativo: false,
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
            status_aprovacao: 'APROVADO',
            ativo: true,
            tempoServico: m.tempoServico || 'Recém-admitido',
          };
          return homologado;
        }
        return m;
      })
    );
    return of(homologado);
  }

  recusar(id: string, justificativa?: string): Observable<Membro | undefined> {
    let recusado: Membro | undefined;
    this.membrosSignal.update((lista) =>
      lista.map((m) => {
        if (m.id === id) {
          recusado = {
            ...m,
            situacao: 'recusado',
            status_aprovacao: 'RECUSADO',
            ativo: false,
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
            ativo: false,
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
            status_aprovacao: 'PENDENTE',
            ativo: false,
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
   * Retorna null se a data for inválida, inexistente no calendário ou futura.
   */
  calcularIdade(dataNascimento: string | null | undefined): number | null {
    if (!dataNascimento || typeof dataNascimento !== 'string') return null;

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
      return null;
    }

    if (ano < 1900 || ano > 2099) return null;

    const dataNasc = new Date(ano, mes, dia);
    // Verifica se dia, mês e ano existem no calendário (evita que 31/02 vire 03/03)
    if (
      dataNasc.getFullYear() !== ano ||
      dataNasc.getMonth() !== mes ||
      dataNasc.getDate() !== dia
    ) {
      return null;
    }

    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    const compNasc = new Date(ano, mes, dia);
    compNasc.setHours(0, 0, 0, 0);

    // Rejeita datas futuras
    if (compNasc > hoje) return null;

    let idade = hoje.getFullYear() - dataNasc.getFullYear();
    const m = hoje.getMonth() - dataNasc.getMonth();
    if (m < 0 || (m === 0 && hoje.getDate() < dataNasc.getDate())) {
      idade--;
    }

    return idade >= 0 ? idade : null;
  }
}
