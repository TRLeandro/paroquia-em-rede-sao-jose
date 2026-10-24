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
@Component({
  selector: 'app-membros',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, MembroDialogosComponent],
  templateUrl: './membros.html',
  styleUrl: './membros.css',
})
export class MembrosComponent extends MembroAcoes implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly perfisApi = inject(PERFIS_API);
  readonly erro = signal('');
  readonly pastorais = signal<PastoralItem[]>([]);
  readonly pastoraisVisiveis = computed(() =>
    this.authService.visaoGlobal()
      ? this.pastorais()
      : this.pastorais().filter((p) => p.id === this.authService.pastoralId()),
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
      this.selectedPastoralId.set(
        this.authService.visaoGlobal() ? id : this.authService.pastoralId(),
      );
      if (
        !this.authService.visaoGlobal() &&
        pastoralParam !== this.authService.pastoralId()?.toString()
      ) {
        this.atualizarQueryParams();
      }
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
  selecionarPastoral(pastoralId: number | null): void {
    this.selectedPastoralId.set(
      this.authService.visaoGlobal() ? pastoralId : this.authService.pastoralId(),
    );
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
