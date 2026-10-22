import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import {
  MembroItem,
  PastoralItem,
  StatusAprovacao,
} from '../../core/models/membro.model';
import { AuthPerfilService } from '../../core/services/auth-perfil.service';
import { MembroService } from '../../core/services/membro.service';
import { ToastService } from '../../shared/services/toast.service';

export interface AvisoTemplate {
  label: string;
  texto: string;
}

@Component({
  selector: 'app-membros',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './membros.html',
  styleUrl: './membros.css',
})
export class MembrosComponent implements OnInit {
  private readonly membroService = inject(MembroService);
  readonly authService = inject(AuthPerfilService);
  private readonly toastService = inject(ToastService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  // Estados principais da listagem
  readonly pastorais = signal<PastoralItem[]>(this.membroService.getLocalPastorais());
  readonly todosMembros = signal<MembroItem[]>(this.membroService.getLocalMembros());
  readonly isLoading = signal<boolean>(false);

  // Filtros selecionados
  readonly selectedPastoralId = signal<number | null>(1); // 1 = Coroinhas por padrão
  readonly searchQuery = signal<string>('');
  readonly statusAprovacaoFilter = signal<StatusAprovacao | ''>('');
  readonly ativoFilter = signal<boolean | null>(null);

  // Modal de Aviso Individual (UC 1.6)
  readonly isAvisoOpen = signal<boolean>(false);
  readonly avisoMembro = signal<MembroItem | null>(null);
  readonly avisoTexto = signal<string>('');
  readonly avisoTentouEnviar = signal<boolean>(false);
  readonly isEnviandoAviso = signal<boolean>(false);
  readonly maxCaracteresAviso = 300;

  // Modelos de mensagens rápidas de aviso
  readonly templatesAviso: AvisoTemplate[] = [
    {
      label: 'Lembrete de escala',
      texto: 'Paz e bem! Lembrando que você está escalado para a próxima celebração. Favor chegar com 30 minutos de antecedência.',
    },
    {
      label: 'Reunião da pastoral',
      texto: 'Convocação para reunião geral da nossa pastoral no salão paroquial neste sábado às 15:00. Sua presença é muito importante.',
    },
    {
      label: 'Disponibilidade pendente',
      texto: 'O prazo para informar sua disponibilidade para a escala deste mês está terminando. Por favor, acesse seu link no WhatsApp.',
    },
    {
      label: 'Lembrete de ensaio',
      texto: 'Haverá ensaio geral de postura e movimentos litúrgicos nesta quinta-feira às 18:30 no altar principal.',
    },
  ];

  // Modal de Desativação (UC 1.5)
  readonly isConfirmarDesativarOpen = signal<boolean>(false);
  readonly membroParaDesativar = signal<MembroItem | null>(null);
  readonly isDesativando = signal<boolean>(false);

  // Modal de Visualização de Perfil (UC 1.4)
  readonly isPerfilOpen = signal<boolean>(false);
  readonly membroDetalhe = signal<MembroItem | null>(null);

  // Modal de Edição (UC 1.3)
  readonly isEditarOpen = signal<boolean>(false);
  readonly membroEditando = signal<MembroItem | null>(null);
  readonly editNome = signal<string>('');
  readonly editTelefone = signal<string>('');
  readonly editFuncao = signal<string>('');
  readonly editResponsavelNome = signal<string>('');
  readonly editResponsavelTelefone = signal<string>('');

  // Contadores e computados
  readonly pendentesHomologacaoCount = computed(() => {
    return this.todosMembros().filter((m) => m.status_aprovacao === 'PENDENTE').length;
  });

  readonly coroinhasCount = computed(() => {
    return this.todosMembros().filter((m) => m.pastoral_id === 1).length;
  });

  readonly acolitosCount = computed(() => {
    return this.todosMembros().filter((m) => m.pastoral_id === 2).length;
  });

  readonly totalFiltradoCount = computed(() => {
    return this.membrosFiltrados().length;
  });

  // Lista reativa filtrada
  readonly membrosFiltrados = computed(() => {
    let list = this.todosMembros();

    // Filtro por pastoral
    const pastoralId = this.selectedPastoralId();
    if (pastoralId !== null) {
      list = list.filter((m) => m.pastoral_id === pastoralId);
    }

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
      list = list.filter(
        (m) =>
          m.nome.toLowerCase().includes(q) ||
          (m.code && m.code.toLowerCase().includes(q)) ||
          (m.funcao && m.funcao.toLowerCase().includes(q))
      );
    }

    return list;
  });

  readonly caracteresRestantes = computed(() => {
    return this.maxCaracteresAviso - this.avisoTexto().length;
  });

  ngOnInit(): void {
    // 1. Carrega as pastorais disponíveis
    this.membroService.getPastorais().subscribe((pastorais) => {
      this.pastorais.set(pastorais);
    });

    // 2. Lê parâmetros da URL caso presentes (?status_aprovacao=...&ativo=...&search=...)
    this.route.queryParamMap.subscribe((params) => {
      const statusParam = params.get('status_aprovacao') as StatusAprovacao | null;
      if (statusParam && ['PENDENTE', 'APROVADO', 'RECUSADO'].includes(statusParam)) {
        this.statusAprovacaoFilter.set(statusParam);
      }

      const ativoParam = params.get('ativo');
      if (ativoParam === 'true') {
        this.ativoFilter.set(true);
      } else if (ativoParam === 'false') {
        this.ativoFilter.set(false);
      }

      const searchParam = params.get('search');
      if (searchParam) {
        this.searchQuery.set(searchParam);
      }

      const pastoralParam = params.get('pastoral_id');
      if (pastoralParam) {
        const id = parseInt(pastoralParam, 10);
        if (!isNaN(id)) {
          this.selectedPastoralId.set(id);
        }
      }
    });

    // 3. Carrega os dados de membros
    this.carregarMembros();
  }

  carregarMembros(): void {
    this.isLoading.set(true);
    this.membroService.getMembros({}).subscribe({
      next: (res) => {
        this.todosMembros.set(res.results);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
      },
    });
  }

  // Alternância limpa entre pastorais
  selecionarPastoral(pastoralId: number | null): void {
    this.selectedPastoralId.set(pastoralId);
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
      qp['pastoral_id'] = this.selectedPastoralId()?.toString() || null;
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

    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: qp,
      queryParamsHandling: 'merge',
    });
  }

  // -------------------------------------------------------------
  // MODAL DE AVISO INDIVIDUAL (UC 1.6)
  // -------------------------------------------------------------
  abrirModalAviso(membro: MembroItem): void {
    this.avisoMembro.set(membro);
    this.avisoTexto.set('');
    this.avisoTentouEnviar.set(false);
    this.isEnviandoAviso.set(false);
    this.isAvisoOpen.set(true);
  }

  fecharModalAviso(): void {
    this.isAvisoOpen.set(false);
    this.avisoMembro.set(null);
    this.avisoTexto.set('');
    this.avisoTentouEnviar.set(false);
  }

  aplicarTemplateAviso(template: AvisoTemplate): void {
    this.avisoTexto.set(template.texto);
    this.avisoTentouEnviar.set(false);
  }

  enviarAviso(): void {
    const texto = this.avisoTexto().trim();
    const membro = this.avisoMembro();

    if (!texto) {
      this.avisoTentouEnviar.set(true);
      return;
    }

    if (!membro) return;

    this.isEnviandoAviso.set(true);

    this.membroService.enviarAviso(membro.id, { mensagem: texto }).subscribe({
      next: (res) => {
        this.isEnviandoAviso.set(false);
        this.fecharModalAviso();

        const destinatarioInfo = res.enviado_para_responsavel
          ? `enviado ao responsável de ${membro.nome}`
          : `enviado para ${membro.nome}`;

        this.toastService.success(`Aviso ${destinatarioInfo} com sucesso!`);
      },
      error: () => {
        this.isEnviandoAviso.set(false);
        this.toastService.error('Erro ao conectar com a API de mensageria.');
      },
    });
  }

  // -------------------------------------------------------------
  // DESATIVAÇÃO DE MEMBRO (UC 1.5 - apenas Pároco e Admin)
  // -------------------------------------------------------------
  abrirConfirmarDesativar(membro: MembroItem): void {
    if (!this.authService.canDesativar()) {
      this.toastService.error('Apenas Pároco e Administradores podem desativar membros.');
      return;
    }
    this.membroParaDesativar.set(membro);
    this.isConfirmarDesativarOpen.set(true);
  }

  fecharConfirmarDesativar(): void {
    this.isConfirmarDesativarOpen.set(false);
    this.membroParaDesativar.set(null);
  }

  confirmarDesativacao(): void {
    const membro = this.membroParaDesativar();
    if (!membro) return;

    this.isDesativando.set(true);
    this.membroService.desativarMembro(membro.id).subscribe({
      next: () => {
        this.isDesativando.set(false);
        this.fecharConfirmarDesativar();
        // Atualiza o estado local reativo
        this.todosMembros.update((lista) =>
          lista.map((m) => (m.id === membro.id ? { ...m, ativo: false } : m))
        );
        this.toastService.success(`Membro ${membro.nome} desativado com sucesso.`);
      },
      error: () => {
        this.isDesativando.set(false);
        this.toastService.error('Não foi possível desativar o membro.');
      },
    });
  }

  // -------------------------------------------------------------
  // VISUALIZAÇÃO DE PERFIL DETALHADO (UC 1.4)
  // -------------------------------------------------------------
  abrirVisualizarPerfil(membro: MembroItem): void {
    this.membroDetalhe.set(membro);
    this.isPerfilOpen.set(true);
  }

  fecharVisualizarPerfil(): void {
    this.isPerfilOpen.set(false);
    this.membroDetalhe.set(null);
  }

  // -------------------------------------------------------------
  // EDIÇÃO DE MEMBRO (UC 1.3)
  // -------------------------------------------------------------
  abrirEditarMembro(membro: MembroItem): void {
    this.membroEditando.set(membro);
    this.editNome.set(membro.nome);
    this.editTelefone.set(membro.telefone);
    this.editFuncao.set(membro.funcao || 'Voluntário');
    this.editResponsavelNome.set(membro.responsavel?.nome || '');
    this.editResponsavelTelefone.set(membro.responsavel?.telefone || '');
    this.isEditarOpen.set(true);
  }

  fecharEditarMembro(): void {
    this.isEditarOpen.set(false);
    this.membroEditando.set(null);
  }

  salvarEdicaoMembro(): void {
    const membro = this.membroEditando();
    if (!membro) return;

    const nome = this.editNome().trim();
    if (nome.length < 3) {
      this.toastService.error('O nome completo deve ter no mínimo 3 caracteres.');
      return;
    }

    const atualizado: MembroItem = {
      ...membro,
      nome,
      telefone: this.editTelefone().trim(),
      funcao: this.editFuncao().trim(),
      responsavel: membro.idade && membro.idade < 18
        ? { nome: this.editResponsavelNome().trim(), telefone: this.editResponsavelTelefone().trim() }
        : membro.responsavel,
    };

    this.todosMembros.update((lista) =>
      lista.map((m) => (m.id === membro.id ? atualizado : m))
    );

    this.fecharEditarMembro();
    this.toastService.success(`Dados de ${atualizado.nome} atualizados com sucesso.`);
  }

  // -------------------------------------------------------------
  // MÉTODOS AUXILIARES DE FORMATAÇÃO E LGPD
  // -------------------------------------------------------------
  obterIniciais(nome: string): string {
    if (!nome) return '';
    const partes = nome.trim().split(/\s+/);
    if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
    return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
  }

  /**
   * Mascaramento parcial de telefone para a listagem (LGPD / RNF-1.3)
   * Exemplo: (63) 98411-2233 -> (63) 9****-2233
   */
  mascararTelefone(telefone: string): string {
    if (!telefone) return 'Não informado';
    const digits = telefone.replace(/\D/g, '');
    if (digits.length >= 10) {
      const ddd = digits.slice(0, 2);
      const ultimos4 = digits.slice(-4);
      return `(${ddd}) 9****-${ultimos4}`;
    }
    return telefone;
  }

  isMenor(idade: number | null): boolean {
    return idade !== null && idade < 18;
  }

  obterDestinatarioAviso(membro: MembroItem): string {
    if (this.isMenor(membro.idade) && membro.responsavel) {
      return `${membro.responsavel.nome} (Responsável de ${membro.nome})`;
    }
    return membro.nome;
  }

  obterTelefoneDestinoAviso(membro: MembroItem): string {
    if (this.isMenor(membro.idade) && membro.responsavel?.telefone) {
      return membro.responsavel.telefone;
    }
    return membro.telefone || 'Sem telefone cadastrado';
  }
}
