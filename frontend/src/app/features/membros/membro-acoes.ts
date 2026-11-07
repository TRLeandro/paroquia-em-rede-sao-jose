import { pode } from '../../core/auth/permissions';
import { Directive, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { DesativacaoMembro, MembroItem, ModoDesativacao } from '../../core/models/membro.model';
import { AuthPerfilService } from '../../core/services/auth-perfil.service';
import { MembroService } from '../../core/services/membro.service';
import { ToastService } from '../../shared/services/toast.service';
export interface AvisoTemplate {
  label: string;
  texto: string;
}
@Directive()
export abstract class MembroAcoes {
  pode(codigo: string, pastoral?: number) {
    return pode(this.authService.usuario(), codigo, pastoral);
  }
  protected readonly membroService = inject(MembroService);
  readonly authService = inject(AuthPerfilService);
  protected readonly toastService = inject(ToastService);
  protected readonly router = inject(Router);
  protected readonly destroyRef = inject(DestroyRef);
  readonly avisoErro = signal('');
  readonly telefoneDestinoValido = computed(() => {
    const membro = this.avisoMembro();
    if (!membro) return false;
    let digits = this.obterTelefoneDestinoAviso(membro).replace(/\D/g, '');
    if ((digits.length === 12 || digits.length === 13) && digits.startsWith('55'))
      digits = digits.slice(2);
    return /^[1-9][0-9][2-9][0-9]{7,8}$/.test(digits);
  });
  // Modal de Aviso Individual (UC 1.6)
  readonly isAvisoOpen = signal<boolean>(false);
  readonly avisoMembro = signal<MembroItem | null>(null);
  readonly avisoTexto = signal<string>('');
  readonly avisoTentouEnviar = signal<boolean>(false);
  readonly isEnviandoAviso = signal<boolean>(false);
  readonly maxCaracteresAviso = 300;

  readonly caracteresRestantes = computed(() => this.maxCaracteresAviso - this.avisoTexto().length);

  // Modelos de mensagens rápidas de aviso
  readonly templatesAviso: AvisoTemplate[] = [
    {
      label: 'Lembrete de escala',
      texto:
        'Paz e bem! Lembrando que você está escalado para a próxima celebração. Favor chegar com 30 minutos de antecedência.',
    },
    {
      label: 'Reunião da pastoral',
      texto:
        'Convocação para reunião geral da nossa pastoral no salão paroquial neste sábado às 15:00. Sua presença é muito importante.',
    },
    {
      label: 'Disponibilidade pendente',
      texto:
        'O prazo para informar sua disponibilidade para a escala deste mês está terminando. Por favor, acesse seu link no WhatsApp.',
    },
    {
      label: 'Lembrete de ensaio',
      texto:
        'Haverá ensaio geral de postura e movimentos litúrgicos nesta quinta-feira às 18:30 no altar principal.',
    },
  ];

  // Modal de Desativação (UC 1.5)
  readonly isConfirmarDesativarOpen = signal<boolean>(false);
  readonly membroParaDesativar = signal<MembroItem | null>(null);
  readonly isDesativando = signal<boolean>(false);
  readonly modoDesativacao = signal<ModoDesativacao>('TEMPORARIO');
  readonly confirmacaoNome = signal('');
  readonly erroDesativacao = signal('');
  readonly isReativando = signal(false);

  // -------------------------------------------------------------
  // MODAL DE AVISO INDIVIDUAL (UC 1.6)
  // -------------------------------------------------------------
  abrirModalAviso(membro: MembroItem): void {
    if (!this.authService.podeAvisar(membro)) return;
    this.avisoErro.set('');
    this.avisoMembro.set(membro);
    this.avisoTexto.set('');
    this.avisoTentouEnviar.set(false);
    this.isEnviandoAviso.set(false);
    this.isAvisoOpen.set(true);
  }

  fecharModalAviso(): void {
    if (this.isEnviandoAviso()) return;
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

    if (this.isEnviandoAviso()) return;
    if (!texto) {
      this.avisoTentouEnviar.set(true);
      return;
    }

    if (!membro) return;
    if (!this.authService.podeAvisar(membro)) {
      this.avisoErro.set('Você não tem permissão para enviar avisos a este membro.');
      return;
    }
    if (!this.telefoneDestinoValido()) return;
    this.avisoErro.set('');

    this.isEnviandoAviso.set(true);

    this.membroService
      .enviarAviso(membro.id, { mensagem: texto })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isEnviandoAviso.set(false);
          this.fecharModalAviso();

          const destinatarioInfo = res.enviado_para_responsavel
            ? `enviado ao responsável de ${membro.nome}`
            : `enviado para ${membro.nome}`;

          this.toastService.success(`Aviso ${destinatarioInfo} com sucesso!`);
        },
        error: (error) => {
          this.isEnviandoAviso.set(false);
          const mensagens: Record<number, string> = {
            0: 'Sem conexão com o serviço. Confira sua conexão e tente novamente.',
            400: 'Não foi possível enviar. Confira a mensagem e o telefone do destinatário no cadastro.',
            401: 'Sua sessão expirou. Entre novamente para enviar o aviso.',
            403: 'Você não tem permissão para enviar avisos a este membro.',
            404: 'Membro não encontrado. Volte à lista e atualize os dados.',
            429: 'Muitas tentativas de envio. Aguarde um pouco e tente novamente.',
          };
          this.avisoErro.set(
            mensagens[error.status] ??
              'Serviço de avisos indisponível. Tente novamente mais tarde.',
          );
        },
      });
  }

  // -------------------------------------------------------------
  // DESATIVAÇÃO DE MEMBRO (UC 1.5 - apenas Pároco e Admin)
  // -------------------------------------------------------------
  abrirConfirmarDesativar(membro: MembroItem): void {
    if (
      (!this.pode('membros.desativar', membro.pastoral_id) &&
        !this.pode('lgpd.revogar', membro.pastoral_id)) ||
      membro.anonimizado ||
      membro.status_aprovacao !== 'APROVADO'
    ) {
      this.toastService.error('Você não possui permissão para alterar a situação deste membro.');
      return;
    }
    // Já desativado: a escolha é entre desligar (anonimização agendada) e revogar.
    this.modoDesativacao.set(membro.ativo ? 'TEMPORARIO' : 'DESLIGAR');
    this.confirmacaoNome.set('');
    this.erroDesativacao.set('');
    this.membroParaDesativar.set(membro);
    this.isConfirmarDesativarOpen.set(true);
  }

  fecharConfirmarDesativar(): void {
    if (this.isDesativando()) return;
    this.isConfirmarDesativarOpen.set(false);
    this.membroParaDesativar.set(null);
  }

  escolherModo(modo: ModoDesativacao): void {
    this.modoDesativacao.set(modo);
    this.erroDesativacao.set('');
  }

  readonly podeConfirmarDesativacao = computed(() => {
    const m = this.membroParaDesativar();
    if (!m || this.isDesativando()) return false;
    if (this.modoDesativacao() !== 'REVOGAR') return true;
    return this.confirmacaoNome().trim().toLowerCase() === m.nome.trim().toLowerCase();
  });

  confirmarDesativacao(): void {
    const membro = this.membroParaDesativar();
    if (
      !membro ||
      !this.pode(
        this.modoDesativacao() === 'REVOGAR' ? 'lgpd.revogar' : 'membros.desativar',
        membro.pastoral_id,
      ) ||
      !this.podeConfirmarDesativacao()
    )
      return;
    const modo = this.modoDesativacao();
    const req =
      modo === 'REVOGAR'
        ? this.membroService.revogar(membro.id, this.confirmacaoNome().trim())
        : this.membroService.desativar(membro.id, modo);
    this.isDesativando.set(true);
    req.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (r) => {
        this.isDesativando.set(false);
        this.fecharConfirmarDesativar();
        this.toastService.success(
          modo === 'REVOGAR'
            ? 'Consentimento revogado. Os dados do membro foram anonimizados.'
            : modo === 'DESLIGAR'
              ? `${membro.nome} foi desligado. Os dados serão anonimizados no prazo do termo.`
              : `${membro.nome} foi desativado.`,
        );
        this.aposAlterarSituacao(membro.id, r);
      },
      error: (e) => {
        this.isDesativando.set(false);
        this.erroDesativacao.set(e?.error?.detail ?? 'Não foi possível concluir a ação.');
      },
    });
  }

  reativar(membro: MembroItem): void {
    if (!this.pode('membros.reativar', membro.pastoral_id) || this.isReativando()) return;
    this.isReativando.set(true);
    this.membroService
      .reativar(membro.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (r) => {
          this.isReativando.set(false);
          this.toastService.success(`${membro.nome} foi reativado.`);
          this.aposAlterarSituacao(membro.id, r);
        },
        error: (e) => {
          this.isReativando.set(false);
          this.toastService.error(e?.error?.detail ?? 'Não foi possível reativar o membro.');
        },
      });
  }

  /** Telas que guardam o membro em estado próprio (ex.: perfil) recarregam aqui. */
  protected aposAlterarSituacao(_id: number, _r: DesativacaoMembro): void {}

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
    let digits = telefone.replace(/\D/g, '');
    if ((digits.length === 12 || digits.length === 13) && digits.startsWith('55'))
      digits = digits.slice(2);
    if (digits.length === 10 || digits.length === 11) {
      const ddd = digits.slice(0, 2);
      const ultimos4 = digits.slice(-4);
      return `(${ddd}) ${digits.length === 11 ? '9****' : '****'}-${ultimos4}`;
    }
    return 'Não informado';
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
    if (this.isMenor(membro.idade)) return membro.responsavel?.telefone || '';
    return membro.telefone || '';
  }
  abreviarNome(nome: string): string {
    const [primeiro = '', ...sobrenomes] = nome.trim().split(/\s+/);
    return [primeiro, ...sobrenomes.map((n) => n[0] + '.')].join(' ');
  }
  abrirEditarMembro(membro: MembroItem): void {
    if (this.authService.podeEditarMembro(membro))
      void this.router.navigate(['/membros', membro.id, 'editar']);
  }
}
