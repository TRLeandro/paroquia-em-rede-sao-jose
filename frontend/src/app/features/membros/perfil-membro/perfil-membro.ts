import { CommonModule, ViewportScroller } from '@angular/common';
import { Component, OnInit, afterNextRender, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { BehaviorSubject, catchError, combineLatest, defer, finalize, of, switchMap } from 'rxjs';
import { MembroDetalhe, MembroItem } from '../../../core/models/membro.model';
import { MembroAcoes } from '../membro-acoes';
import { MembroDialogosComponent } from '../membro-dialogos';
import { codigoMembro, telefoneFormatado } from '../../../core/services/membro-data';
import { FuncaoExercida } from '../../../core/models/calendario.model';
import { CALENDARIO_API } from '../../../core/services/calendario-api';
@Component({
  selector: 'app-perfil-membro',
  standalone: true,
  imports: [CommonModule, RouterLink, MembroDialogosComponent],
  templateUrl: './perfil-membro.html',
  styleUrl: './perfil-membro.css',
})
export class PerfilMembroComponent extends MembroAcoes implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly viewport = inject(ViewportScroller);
  private readonly mvpApi = inject(CALENDARIO_API);
  /** Vezes que serviu em cada função; null enquanto carrega ou se falhar. */
  readonly funcoes = signal<FuncaoExercida[] | null>(null);
  readonly totalServidas = computed(() =>
    (this.funcoes() ?? []).reduce((n, f) => n + f.servidas, 0),
  );
  readonly totalAgendadas = computed(() =>
    (this.funcoes() ?? []).reduce((n, f) => n + f.agendadas, 0),
  );
  constructor() {
    super();
    afterNextRender(() => this.viewport.scrollToPosition([0, 0]));
  }
  private readonly recarregar = new BehaviorSubject<void>(undefined);
  readonly perfil = signal<MembroDetalhe | null>(null);
  readonly carregando = signal(false);
  readonly erro = signal('');
  readonly resumo = computed<MembroItem | null>(() => {
    const m = this.perfil();
    if (!m || !m.status_aprovacao || typeof m.ativo !== 'boolean') return null;
    return {
      id: m.id,
      nome: m.nome,
      idade: this.membroService.calcularIdade(m.data_nascimento),
      telefone: m.telefone ?? '',
      pastoral: m.pastoral.nome,
      pastoral_id: m.pastoral.id,
      responsavel: m.responsavel ?? null,
      status_aprovacao: m.status_aprovacao,
      ativo: m.ativo,
      anonimizar_em: m.anonimizar_em ?? null,
      anonimizado: m.anonimizado ?? false,
    };
  });
  ngOnInit(): void {
    combineLatest([this.route.paramMap, this.recarregar])
      .pipe(
        switchMap(([params]) =>
          defer(() => {
            this.perfil.set(null);
            this.erro.set('');
            this.carregando.set(true);
            const id = params.get('id');
            if (!id || !/^[1-9]\d*$/.test(id)) {
              this.erro.set('Membro não encontrado.');
              this.carregando.set(false);
              return of(null);
            }
            return this.membroService.obterPorId(Number(id)).pipe(
              catchError((error) => {
                this.erro.set(
                  error.status === 403
                    ? 'Você não tem permissão para visualizar este membro.'
                    : error.status === 404
                      ? 'Membro não encontrado.'
                      : 'Não foi possível carregar o perfil. Tente novamente.',
                );
                return of(null);
              }),
              finalize(() => this.carregando.set(false)),
            );
          }),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((m) => {
        this.perfil.set(m);
        this.funcoes.set(null);
        if (m)
          this.mvpApi
            .funcoesMembro(m.id)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({ next: (f) => this.funcoes.set(f), error: () => this.funcoes.set([]) });
      });
  }
  idade(m: MembroDetalhe): number | null {
    return this.membroService.calcularIdade(m.data_nascimento);
  }
  telefone(t: string | null | undefined): string {
    return telefoneFormatado(t);
  }
  funcao(pastoral: string): string {
    const mapa: Record<string, string> = {
      Coroinhas: 'Coroinha',
      Acólitos: 'Acólito',
    };
    return mapa[pastoral] ?? 'Membro';
  }
  codigo(m: MembroDetalhe): string {
    return codigoMembro(m.pastoral.nome, m.id);
  }
  situacao(m: MembroDetalhe): string {
    if (m.status_aprovacao === 'PENDENTE') return 'Aguardando homologação';
    if (m.status_aprovacao === 'RECUSADO') return 'Recusado';
    if (m.anonimizado) return 'Dados anonimizados';
    if (m.anonimizar_em) return 'Desligado · anonimização agendada';
    return m.ativo ? 'Ativo · escalável' : 'Inativo';
  }
  tentarNovamente(): void {
    this.recarregar.next();
  }
  protected override aposAlterarSituacao(): void {
    this.recarregar.next();
  }
}
