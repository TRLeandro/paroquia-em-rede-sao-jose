import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Membro } from '../../core/models/membro.model';
import { AuthSimulatorService } from '../../core/services/auth-simulator.service';
import { MembroService } from '../../core/services/membro.service';
import { LgpdModalComponent } from '../../shared/components/lgpd-modal/lgpd-modal';

type EstadoDecisao = 'idle' | 'recusando' | 'aprovado' | 'recusado';

@Component({
  selector: 'app-homologacao',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, LgpdModalComponent],
  templateUrl: './homologacao.html',
  styleUrl: './homologacao.css',
})
export class HomologacaoComponent {
  private readonly membroService = inject(MembroService);
  private readonly authService = inject(AuthSimulatorService);
  private readonly router = inject(Router);

  readonly papelAtual = this.authService.papelAtual;
  readonly isParoco = computed(() => this.authService.isParoco());

  readonly filaPendentes = this.membroService.pendentes;
  readonly totalPendentes = computed(() => this.filaPendentes().length);

  readonly indiceAtual = signal(0);
  readonly estadoDecisao = signal<EstadoDecisao>('idle');
  readonly justificativaRecusa = signal('');
  readonly erroJustificativa = signal(false);

  // Modal para visualização do termo
  readonly modalTermoAberto = signal(false);

  readonly membroAtual = computed<Membro | null>(() => {
    const fila = this.filaPendentes();
    if (fila.length === 0) return null;
    const idx = Math.min(this.indiceAtual(), fila.length - 1);
    return fila[idx] || null;
  });

  readonly filaVazia = computed(() => this.filaPendentes().length === 0);

  simularParoco(): void {
    this.authService.alternarParaParoco();
  }

  obterIniciais(nome: string): string {
    return (nome || '')
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase();
  }

  abrirTermo(): void {
    this.modalTermoAberto.set(true);
  }

  fecharTermo(): void {
    this.modalTermoAberto.set(false);
  }

  // 1-Clique: Aprovação pastoral
  aprovarCadastro(): void {
    const membro = this.membroAtual();
    if (!membro) return;

    this.membroService.homologar(membro.id).subscribe(() => {
      this.estadoDecisao.set('aprovado');
    });
  }

  iniciarRecusa(): void {
    this.justificativaRecusa.set('');
    this.erroJustificativa.set(false);
    this.estadoDecisao.set('recusando');
  }

  cancelarRecusa(): void {
    this.estadoDecisao.set('idle');
    this.justificativaRecusa.set('');
    this.erroJustificativa.set(false);
  }

  confirmarRecusa(): void {
    const motivo = this.justificativaRecusa().trim();
    if (!motivo) {
      this.erroJustificativa.set(true);
      return;
    }

    const membro = this.membroAtual();
    if (!membro) return;

    this.membroService.recusar(membro.id, motivo).subscribe(() => {
      this.estadoDecisao.set('recusado');
    });
  }

  proximaPendencia(): void {
    this.estadoDecisao.set('idle');
    this.justificativaRecusa.set('');
    this.erroJustificativa.set(false);
    // O membro já foi removido de pendentes pelo service, o computed reajustará o próximo
    if (this.indiceAtual() >= this.filaPendentes().length) {
      this.indiceAtual.set(0);
    }
  }

  voltarParaMembros(): void {
    this.router.navigate(['/membros']);
  }
}
