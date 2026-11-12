import { computed, effect, inject, Injectable, InjectionToken, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { AuthService, SessionChangedError } from '../auth/auth.service';
import {
  DesativacaoMembro,
  EnviarAvisoPayload,
  MembroEscrita,
  MembroResumo,
} from '../models/membro.model';
import { createMembroBackend, MembroBackend } from './membro-backend';
import { idade } from './membro-data';

export const MEMBRO_BACKEND = new InjectionToken<MembroBackend>('MEMBRO_BACKEND', {
  factory: createMembroBackend,
});
@Injectable({ providedIn: 'root' })
export class MembroService {
  private readonly backend = inject(MEMBRO_BACKEND);
  private readonly auth = inject(AuthService);
  private readonly state = signal<MembroResumo[]>([]);
  private identity = JSON.stringify(this.auth.currentUser());
  readonly membros = this.state.asReadonly();
  readonly pendentes = computed(() =>
    this.state().filter((m) => m.status_aprovacao === 'PENDENTE'),
  );
  readonly ativos = computed(() =>
    this.state().filter((m) => m.ativo && m.status_aprovacao === 'APROVADO'),
  );
  readonly inativos = computed(() => this.state().filter((m) => !m.ativo));
  constructor() {
    effect(() => {
      const identity = JSON.stringify(this.auth.currentUser());
      if (identity !== this.identity) {
        this.identity = identity;
        this.state.set([]);
      }
    });
  }
  private check(version: number) {
    if (this.auth.sessionVersion !== version) throw new SessionChangedError();
  }
  listar() {
    const version = this.auth.sessionVersion;
    this.identity = JSON.stringify(this.auth.currentUser());
    this.state.set([]);
    return this.backend.listar().pipe(
      tap((ms) => {
        this.check(version);
        this.state.set(ms);
      }),
    );
  }
  obterPorId(id: number) {
    const version = this.auth.sessionVersion;
    return this.backend.obter(id).pipe(tap(() => this.check(version)));
  }
  pessoasDisponiveis() {
    const version = this.auth.sessionVersion;
    return this.backend.pessoasDisponiveis().pipe(tap(() => this.check(version)));
  }
  pessoaDisponivel(id: number) {
    const version = this.auth.sessionVersion;
    return this.backend.pessoaDisponivel(id).pipe(tap(() => this.check(version)));
  }
  cadastrar(dados: MembroEscrita) {
    const version = this.auth.sessionVersion;
    return this.backend.cadastrar(dados).pipe(tap(() => this.check(version)));
  }
  atualizar(id: number, dados: MembroEscrita) {
    const version = this.auth.sessionVersion;
    return this.backend.atualizar(id, dados).pipe(tap(() => this.check(version)));
  }
  salvarHabilidades(id: number, habilidades: number[]) {
    const version = this.auth.sessionVersion;
    return this.backend.salvarHabilidades(id, habilidades).pipe(tap(() => this.check(version)));
  }
  homologar(id: number) {
    return this.decidir(id, 'APROVAR');
  }
  recusar(id: number) {
    return this.decidir(id, 'RECUSAR');
  }
  private decidir(id: number, acao: 'APROVAR' | 'RECUSAR') {
    const version = this.auth.sessionVersion;
    return this.backend.decidir(id, acao).pipe(
      tap((r) => {
        this.check(version);
        this.state.update((ms) =>
          ms.map((m) => (m.id === id ? { ...m, status_aprovacao: r.status_aprovacao } : m)),
        );
      }),
    );
  }
  desativar(id: number, modo: 'TEMPORARIO' | 'DESLIGAR' = 'TEMPORARIO') {
    return this.atualizarSituacao(id, this.backend.desativar(id, modo));
  }
  reativar(id: number) {
    return this.atualizarSituacao(id, this.backend.reativar(id));
  }
  revogar(id: number, confirmacao: string) {
    return this.atualizarSituacao(id, this.backend.revogar(id, confirmacao));
  }
  private atualizarSituacao(id: number, req: Observable<DesativacaoMembro>) {
    const version = this.auth.sessionVersion;
    return req.pipe(
      tap((r) => {
        this.check(version);
        this.state.update((ms) =>
          r.anonimizado
            ? ms.filter((m) => m.id !== id)
            : ms.map((m) =>
                m.id === id ? { ...m, ativo: r.ativo, anonimizar_em: r.anonimizar_em ?? null } : m,
              ),
        );
      }),
    );
  }
  enviarAviso(id: number, payload: EnviarAvisoPayload) {
    const version = this.auth.sessionVersion;
    return this.backend.enviarAviso(id, payload).pipe(tap(() => this.check(version)));
  }
  calcularIdade(value: string | null | undefined) {
    return value ? idade(value) : null;
  }
}
