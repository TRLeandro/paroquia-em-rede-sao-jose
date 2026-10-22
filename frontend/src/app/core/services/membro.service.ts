import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, catchError, map, of } from 'rxjs';
import {
  EnviarAvisoPayload,
  EnviarAvisoResponse,
  MembroItem,
  MembrosFilterParams,
  MembrosListResponse,
  PastoralItem,
  StatusAprovacao,
} from '../models/membro.model';

@Injectable({
  providedIn: 'root',
})
export class MembroService {
  private readonly http = inject(HttpClient);

  // Lista padrão de pastorais
  private readonly defaultPastorais: PastoralItem[] = [
    { id: 1, nome: 'Pastoral dos Coroinhas', descricao: 'Crianças e adolescentes de 8 a 14 anos' },
    { id: 2, nome: 'Acólitos & Cerimoniários', descricao: 'Jovens e adultos a partir de 15 anos' },
  ];

  // Membros iniciais sincronizados com o protótipo e casos de uso
  private localMembros: MembroItem[] = [
    {
      id: 1,
      nome: 'Lucas Oliveira Prado',
      idade: 9,
      telefone: '(63) 98411-2233',
      pastoral: 'Pastoral dos Coroinhas',
      pastoral_id: 1,
      status_aprovacao: 'APROVADO',
      ativo: true,
      code: '#CR-008',
      funcao: 'Coroinha',
      tempo: '2 anos',
      responsavel: { nome: 'Carlos Oliveira', telefone: '(63) 98455-0091' },
    },
    {
      id: 2,
      nome: 'Beatrice Fontana Neto',
      idade: 11,
      telefone: '(63) 99877-1234',
      pastoral: 'Pastoral dos Coroinhas',
      pastoral_id: 1,
      status_aprovacao: 'PENDENTE',
      ativo: true,
      code: '#CR-012',
      funcao: 'Coroinha',
      tempo: 'Formação concluída',
      responsavel: { nome: 'Roberto Fontana', telefone: '(63) 99877-1234' },
    },
    {
      id: 3,
      nome: 'Pedro Henrique Prado',
      idade: 10,
      telefone: '(63) 99123-4477',
      pastoral: 'Pastoral dos Coroinhas',
      pastoral_id: 1,
      status_aprovacao: 'PENDENTE',
      ativo: true,
      code: '#CR-015',
      funcao: 'Coroinha',
      tempo: 'Formação concluída',
      responsavel: { nome: 'Juliana Prado', telefone: '(63) 99123-4477' },
    },
    {
      id: 4,
      nome: 'Beatriz Santos Lima',
      idade: 13,
      telefone: '(63) 98112-3344',
      pastoral: 'Pastoral dos Coroinhas',
      pastoral_id: 1,
      status_aprovacao: 'APROVADO',
      ativo: true,
      code: '#CR-004',
      funcao: 'Coroinha',
      tempo: '3 anos',
      responsavel: { nome: 'Ana Santos', telefone: '(63) 98112-3344' },
    },
    {
      id: 5,
      nome: 'Davi Lucca Fontes',
      idade: 10,
      telefone: '(63) 98400-5566',
      pastoral: 'Pastoral dos Coroinhas',
      pastoral_id: 1,
      status_aprovacao: 'APROVADO',
      ativo: true,
      code: '#CR-019',
      funcao: 'Coroinha',
      tempo: '1 ano',
      responsavel: { nome: 'Marcos Fontes', telefone: '(63) 98400-5566' },
    },
    {
      id: 6,
      nome: 'Enzo Gabriel Silva',
      idade: 12,
      telefone: '(63) 98765-4321',
      pastoral: 'Pastoral dos Coroinhas',
      pastoral_id: 1,
      status_aprovacao: 'RECUSADO',
      ativo: true,
      code: '#CR-021',
      funcao: 'Coroinha',
      tempo: 'Cadastrado em 2026',
      responsavel: { nome: 'Maria Silva', telefone: '(63) 98765-4321' },
    },
    {
      id: 7,
      nome: 'Gabriel Medeiros',
      idade: 14,
      telefone: '(63) 98199-8877',
      pastoral: 'Pastoral dos Coroinhas',
      pastoral_id: 1,
      status_aprovacao: 'APROVADO',
      ativo: false,
      code: '#CR-002',
      funcao: 'Coroinha',
      tempo: '4 anos',
      responsavel: { nome: 'Sandra Medeiros', telefone: '(63) 98199-8877' },
    },
    {
      id: 8,
      nome: 'Tiago Rocha',
      idade: 19,
      telefone: '(63) 99234-5678',
      pastoral: 'Acólitos & Cerimoniários',
      pastoral_id: 2,
      status_aprovacao: 'APROVADO',
      ativo: true,
      code: '#AC-001',
      funcao: 'Cerimoniário',
      tempo: '3 anos',
      responsavel: null,
    },
    {
      id: 9,
      nome: 'Matheus Lima',
      idade: 17,
      telefone: '(63) 99345-6789',
      pastoral: 'Acólitos & Cerimoniários',
      pastoral_id: 2,
      status_aprovacao: 'APROVADO',
      ativo: true,
      code: '#AC-005',
      funcao: 'Acólito',
      tempo: '2 anos',
      responsavel: { nome: 'João Lima', telefone: '(63) 99345-6789' },
    },
    {
      id: 10,
      nome: 'Laura Ferreira Mendes',
      idade: 19,
      telefone: '(63) 99456-7890',
      pastoral: 'Acólitos & Cerimoniários',
      pastoral_id: 2,
      status_aprovacao: 'APROVADO',
      ativo: true,
      code: '#AC-007',
      funcao: 'Acólita',
      tempo: '4 anos',
      responsavel: null,
    },
    {
      id: 11,
      nome: 'Manuela Santana',
      idade: 22,
      telefone: '(63) 99567-8901',
      pastoral: 'Acólitos & Cerimoniários',
      pastoral_id: 2,
      status_aprovacao: 'APROVADO',
      ativo: true,
      code: '#AC-003',
      funcao: 'Acólita',
      tempo: '5 anos',
      responsavel: null,
    },
    {
      id: 12,
      nome: 'Mateus Vieira Campos',
      idade: 18,
      telefone: '(63) 99100-4455',
      pastoral: 'Acólitos & Cerimoniários',
      pastoral_id: 2,
      status_aprovacao: 'PENDENTE',
      ativo: true,
      code: '#AC-010',
      funcao: 'Acólito',
      tempo: 'Formação concluída',
      responsavel: null,
    },
    {
      id: 13,
      nome: 'Rodrigo Valente',
      idade: 26,
      telefone: '(63) 99678-9012',
      pastoral: 'Acólitos & Cerimoniários',
      pastoral_id: 2,
      status_aprovacao: 'APROVADO',
      ativo: false,
      code: '#AC-002',
      funcao: 'Cerimoniário',
      tempo: '8 anos',
      responsavel: null,
    },
  ];

  getLocalMembros(): MembroItem[] {
    return [...this.localMembros];
  }

  getLocalPastorais(): PastoralItem[] {
    return [...this.defaultPastorais];
  }

  /**
   * Consulta a lista de pastorais disponíveis.
   */
  getPastorais(): Observable<PastoralItem[]> {
    return this.http.get<PastoralItem[]>('/api/pastorais/').pipe(
      map((res) => (res && res.length > 0 ? res : this.defaultPastorais)),
      catchError(() => of(this.defaultPastorais))
    );
  }

  /**
   * Consulta a listagem de membros aplicando os filtros de pastoral, aprovação, situação e busca.
   */
  getMembros(params: MembrosFilterParams = {}): Observable<MembrosListResponse> {
    let httpParams = new HttpParams();

    if (params.pastoral_id !== undefined && params.pastoral_id !== null) {
      httpParams = httpParams.set('pastoral_id', params.pastoral_id.toString());
    }
    if (params.status_aprovacao) {
      httpParams = httpParams.set('status_aprovacao', params.status_aprovacao);
    }
    if (params.ativo !== undefined && params.ativo !== null) {
      httpParams = httpParams.set('ativo', params.ativo.toString());
    }
    if (params.search && params.search.trim()) {
      httpParams = httpParams.set('search', params.search.trim());
    }

    return this.http.get<MembrosListResponse>('/api/membros/', { params: httpParams }).pipe(
      map((response) => {
        if (response && response.results && response.results.length > 0) {
          return response;
        }
        // Fallback local se o banco estiver vazio
        return this.filtrarLocalmente(params);
      }),
      catchError(() => of(this.filtrarLocalmente(params)))
    );
  }

  /**
   * Desativação lógica de membro (apenas Pároco e Admin).
   * Chama PATCH /api/membros/{id}/desativar/
   */
  desativarMembro(id: number): Observable<{ id: number; ativo: boolean }> {
    return this.http.patch<{ id: number; ativo: boolean }>(`/api/membros/${id}/desativar/`, {}).pipe(
      map((res) => {
        this.atualizarStatusLocal(id, false);
        return res;
      }),
      catchError(() => {
        this.atualizarStatusLocal(id, false);
        return of({ id, ativo: false });
      })
    );
  }

  /**
   * Disparo de aviso individual via WhatsApp (UC 1.6).
   * Chama POST /api/membros/{id}/enviar-aviso/
   */
  enviarAviso(id: number, payload: EnviarAvisoPayload): Observable<EnviarAvisoResponse> {
    return this.http
      .post<EnviarAvisoResponse>(`/api/membros/${id}/enviar-aviso/`, payload)
      .pipe(
        catchError(() => {
          const membro = this.localMembros.find((m) => m.id === id);
          const isMenor = membro && membro.idade !== null && membro.idade < 18;
          const destinatario = isMenor && membro.responsavel?.telefone
            ? membro.responsavel.telefone
            : (membro?.telefone || '');

          return of({
            status: 'ENVIADO',
            destinatario,
            enviado_para_responsavel: Boolean(isMenor),
          });
        })
      );
  }

  private atualizarStatusLocal(id: number, ativo: boolean): void {
    const idx = this.localMembros.findIndex((m) => m.id === id);
    if (idx !== -1) {
      this.localMembros[idx] = { ...this.localMembros[idx], ativo };
    }
  }

  private filtrarLocalmente(params: MembrosFilterParams): MembrosListResponse {
    let filtrados = [...this.localMembros];

    if (params.pastoral_id !== undefined && params.pastoral_id !== null) {
      filtrados = filtrados.filter((m) => m.pastoral_id === params.pastoral_id);
    }

    if (params.status_aprovacao) {
      filtrados = filtrados.filter((m) => m.status_aprovacao === params.status_aprovacao);
    }

    if (params.ativo !== undefined && params.ativo !== null) {
      filtrados = filtrados.filter((m) => m.ativo === params.ativo);
    }

    if (params.search && params.search.trim()) {
      const q = params.search.trim().toLowerCase();
      filtrados = filtrados.filter(
        (m) =>
          m.nome.toLowerCase().includes(q) ||
          (m.code && m.code.toLowerCase().includes(q)) ||
          (m.funcao && m.funcao.toLowerCase().includes(q))
      );
    }

    return {
      count: filtrados.length,
      results: filtrados,
    };
  }
}
