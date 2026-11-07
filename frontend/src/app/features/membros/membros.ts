import { CoordenadoresComponent } from './coordenadores';
import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, forkJoin } from 'rxjs';
import { PERFIS_API } from '../perfis/perfis.api';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MembroItem, PastoralItem, StatusAprovacao } from '../../core/models/membro.model';
import { MembroAcoes } from './membro-acoes';
import { MembroDialogosComponent } from './membro-dialogos';
import { AuthService } from '../../core/auth/auth.service';
import { pode, pastoraisPermitidas } from '../../core/auth/permissions';
@Component({
  selector: 'app-membros',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, MembroDialogosComponent, CoordenadoresComponent],
  templateUrl: './membros.html',
  styleUrl: './membros.css',
})
export class MembrosComponent extends MembroAcoes implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly perfisApi = inject(PERFIS_API);
  readonly erro = signal('');
  private readonly auth = inject(AuthService);
  readonly coordenadoresAbertos = signal(false);
  readonly podeGerirCoordenadores = computed(
    () =>
      pode(this.auth.currentUser(), 'coordenacoes.gerenciar') ||
      pode(this.auth.currentUser(), 'acessos.gerenciar'),
  );
  readonly pastorais = signal<PastoralItem[]>([]);
  /** Atalho para a fila só aparece para quem pode homologar na pastoral do membro. */
  podeHomologar(pastoral: string): boolean {
    const id = this.pastorais().find((p) => p.nome === pastoral)?.id;
    return id !== undefined && pode(this.auth.currentUser(), 'membros.homologar', id);
  }
  readonly pastoraisVisiveis = computed(() =>
    this.pastorais().filter((p) => pode(this.auth.currentUser(), 'membros.consultar', p.id)),
  );
  readonly todosMembros = computed<MembroItem[]>(() =>
    this.membroService
      .membros()
      .map((m) => ({ ...m, pastoral_id: this.pastorais().find((p) => p.nome === m.pastoral)?.id })),
  );
  readonly isLoading = signal(false);
  readonly selectedPastoralId = signal<number | null>(null);
  readonly searchQuery = signal('');
  readonly statusAprovacaoFilter = signal<StatusAprovacao | ''>('');
  readonly ativoFilter = signal<boolean | null>(null);
  // Contadores e computados
  readonly pendentesHomologacaoCount = computed(() => {
    return this.todosMembros().filter((m) => m.status_aprovacao === 'PENDENTE').length;
  });

  readonly pastoralMenu = signal(false);
  readonly situacaoMenu = signal(false);
  readonly situacaoAtualNome = computed(
    () => this.abas().find((aba) => aba.id === this.abaAtual())?.label ?? 'Todos',
  );
  readonly pagina = signal(0);
  readonly porPagina = 10;
  readonly pastoralAtualNome = computed(
    () => this.pastorais().find((p) => p.id === this.selectedPastoralId())?.nome ?? 'Todas',
  );
  /** Membros da pastoral escolhida, antes dos filtros de situação e busca. */
  private readonly daPastoral = computed(() => {
    const pastoralId = this.authService.visaoGlobal()
      ? this.selectedPastoralId()
      : this.authService.pastoralId();
    if (pastoralId === null) return this.authService.visaoGlobal() ? this.todosMembros() : [];
    const nome = this.pastorais().find((p) => p.id === pastoralId)?.nome;
    return this.todosMembros().filter((m) => m.pastoral === nome);
  });
  readonly abaAtual = computed(() => {
    const st = this.statusAprovacaoFilter();
    const at = this.ativoFilter();
    if (st === 'PENDENTE') return 'PENDENTES';
    if (st === 'APROVADO' && at === true) return 'ATIVOS';
    if (!st && at === false) return 'INATIVOS';
    return 'TODOS';
  });
  readonly abas = computed(() => {
    const l = this.daPastoral();
    return [
      { id: 'TODOS', label: 'Todos', n: l.length },
      {
        id: 'ATIVOS',
        label: 'Ativos',
        n: l.filter((m) => m.ativo && m.status_aprovacao === 'APROVADO').length,
      },
      {
        id: 'PENDENTES',
        label: 'Pendentes',
        n: l.filter((m) => m.status_aprovacao === 'PENDENTE').length,
      },
      { id: 'INATIVOS', label: 'Inativos', n: l.filter((m) => !m.ativo).length },
    ];
  });
  readonly membrosPagina = computed(() => {
    const lista = this.membrosFiltrados();
    const max = Math.max(0, Math.ceil(lista.length / this.porPagina) - 1);
    const p = Math.min(this.pagina(), max);
    return lista.slice(p * this.porPagina, (p + 1) * this.porPagina);
  });
  filtrarAba(id: string): void {
    this.pagina.set(0);
    this.statusAprovacaoFilter.set(
      id === 'PENDENTES' ? 'PENDENTE' : id === 'ATIVOS' ? 'APROVADO' : '',
    );
    this.ativoFilter.set(id === 'ATIVOS' ? true : id === 'INATIVOS' ? false : null);
    this.atualizarQueryParams();
  }
  irHomologar(): void {
    void this.router.navigate(['/homologacao']);
  }

  readonly totalFiltradoCount = computed(() => {
    return this.membrosFiltrados().length;
  });

  // Lista reativa filtrada
  readonly membrosFiltrados = computed(() => {
    let list = this.todosMembros();

    // Filtro por pastoral
    const pastoralId = this.authService.visaoGlobal()
      ? this.selectedPastoralId()
      : this.authService.pastoralId();
    if (pastoralId !== null) {
      list = list.filter(
        (m) => m.pastoral === this.pastorais().find((p) => p.id === pastoralId)?.nome,
      );
    }

    if (!this.authService.visaoGlobal() && pastoralId === null) list = [];

    // Filtro por status de aprovação
    const status = this.statusAprovacaoFilter();
    if (status) {
      list = list.filter((m) => m.status_aprovacao === status);
    }

    // Filtro por situação ativa
    const ativo = this.ativoFilter();
    if (ativo !== null) {
      list = list.filter((m) => m.ativo === ativo);
    }

    // Filtro por busca rápida
    const q = this.searchQuery().trim().toLowerCase();
    if (q) {
      list = list.filter((m) => m.nome.toLowerCase().includes(q));
    }

    return list;
  });

  ngOnInit(): void {
    // 2. Lê parâmetros da URL caso presentes (?status_aprovacao=...&ativo=...&search=...)
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const statusParam = params.get('status_aprovacao') as StatusAprovacao | null;
      if (statusParam && ['PENDENTE', 'APROVADO', 'RECUSADO'].includes(statusParam)) {
        this.statusAprovacaoFilter.set(statusParam);
      } else {
        this.statusAprovacaoFilter.set('');
      }

      const ativoParam = params.get('ativo');
      if (ativoParam === 'true') {
        this.ativoFilter.set(true);
      } else if (ativoParam === 'false') {
        this.ativoFilter.set(false);
      } else {
        this.ativoFilter.set(null);
      }

      const searchParam = params.get('search');
      if (searchParam) {
        this.searchQuery.set(searchParam);
      } else {
        this.searchQuery.set('');
      }

      const pastoralParam = params.get('pastoral_id');
      const id = pastoralParam && /^[1-9]\d*$/.test(pastoralParam) ? Number(pastoralParam) : null;
      this.selectedPastoralId.set(this.ajustarPastoral(id));
      // Pastoral fora do alcance na URL: corrige o endereço para o que está sendo exibido.
      if (this.selectedPastoralId() !== id) this.atualizarQueryParams();
    });

    // 3. Carrega os dados de membros
    this.carregarMembros();
  }

  carregarMembros(): void {
    if (this.isLoading()) return;
    this.isLoading.set(true);
    this.erro.set('');
    forkJoin({ membros: this.membroService.listar(), pastorais: this.perfisApi.pastorais() })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLoading.set(false)),
      )
      .subscribe({
        next: ({ pastorais }) => this.pastorais.set(pastorais),
        error: () => this.erro.set('Não foi possível carregar os membros. Tente novamente.'),
      });
  }

  contarPastoral(nome: string): number {
    return this.todosMembros().filter((m) => m.pastoral === nome).length;
  }

  // Alternância limpa entre pastorais
  private ajustarPastoral(id: number | null): number | null {
    const ids = pastoraisPermitidas(this.auth.currentUser(), 'membros.consultar');
    if (ids?.length === 1) return ids[0];
    return id !== null && !pode(this.auth.currentUser(), 'membros.consultar', id) ? null : id;
  }
  selecionarPastoral(pastoralId: number | null): void {
    this.pagina.set(0);
    this.selectedPastoralId.set(this.ajustarPastoral(pastoralId));
    this.atualizarQueryParams();
  }

  // Filtro de Aprovação (?status_aprovacao=)
  filtrarStatusAprovacao(status: StatusAprovacao | ''): void {
    this.statusAprovacaoFilter.set(status);
    this.atualizarQueryParams();
  }

  // Filtro de Situação (?ativo=)
  filtrarAtivo(ativo: boolean | null): void {
    this.ativoFilter.set(ativo);
    this.atualizarQueryParams();
  }

  // Busca rápida reativa
  onSearchInput(term: string): void {
    this.pagina.set(0);
    this.searchQuery.set(term);
    this.atualizarQueryParams();
  }

  limparFiltros(): void {
    this.searchQuery.set('');
    this.statusAprovacaoFilter.set('');
    this.ativoFilter.set(null);
    this.atualizarQueryParams();
  }

  private atualizarQueryParams(): void {
    const qp: Record<string, string | null> = {};

    if (this.selectedPastoralId() !== null) {
      qp['pastoral_id'] =
        (this.authService.visaoGlobal()
          ? this.selectedPastoralId()
          : this.authService.pastoralId()
        )?.toString() || null;
    } else {
      qp['pastoral_id'] = null;
    }

    if (this.statusAprovacaoFilter()) {
      qp['status_aprovacao'] = this.statusAprovacaoFilter();
    } else {
      qp['status_aprovacao'] = null;
    }

    if (this.ativoFilter() !== null) {
      qp['ativo'] = this.ativoFilter() ? 'true' : 'false';
    } else {
      qp['ativo'] = null;
    }

    if (this.searchQuery().trim()) {
      qp['search'] = this.searchQuery().trim();
    } else {
      qp['search'] = null;
    }

    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: qp,
      queryParamsHandling: 'merge',
    });
  }

  abrirVisualizarPerfil(membro: MembroItem): void {
    void this.router.navigate(['/membros', membro.id]);
  }
}
