import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Membro } from '../../core/models/membro.model';
import { AuthSimulatorService } from '../../core/services/auth-simulator.service';
import { MembroService } from '../../core/services/membro.service';

type EstadoDecisao = 'idle' | 'recusando' | 'aprovado' | 'recusado';

@Component({
  selector: 'app-homologacao',
  standalone: true,
  imports: [CommonModule, FormsModule],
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

  readonly totalDecididosNaSessao = signal(0);
  readonly membroDecidido = signal<Membro | null>(null);
  readonly estadoDecisao = signal<EstadoDecisao>('idle');

  readonly membroAtual = computed<Membro | null>(() => {
    const fila = this.filaPendentes();
    return fila.length > 0 ? fila[0] : null;
  });

  // Durante a exibição do feedback de decisão ('aprovado' | 'recusado'), mantemos o voluntário decidido no painel
  readonly membroExibido = computed<Membro | null>(() => {
    const estado = this.estadoDecisao();
    if ((estado === 'aprovado' || estado === 'recusado') && this.membroDecidido()) {
      return this.membroDecidido();
    }
    return this.membroAtual();
  });

  readonly filaVazia = computed(() => this.filaPendentes().length === 0);

  // Contador da sessão (decididos + pendentes)
  readonly totalFilaSessao = computed(() => this.totalDecididosNaSessao() + this.filaPendentes().length);

  readonly numeroPendenciaAtual = computed(() => {
    const total = this.totalFilaSessao();
    if (total === 0) return 0;
    return Math.min(this.totalDecididosNaSessao() + 1, total);
  });

  readonly indicesBolinhas = computed(() =>
    Array.from({ length: this.totalFilaSessao() }, (_, i) => i)
  );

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

  // 1-Clique: Aprovação pastoral
  aprovarCadastro(): void {
    const membro = this.membroAtual();
    if (!membro) return;

    this.membroDecidido.set(membro);
    this.membroService.homologar(membro.id).subscribe(() => {
      this.estadoDecisao.set('aprovado');
    });
  }

  iniciarRecusa(): void {
    this.estadoDecisao.set('recusando');
  }

  cancelarRecusa(): void {
    this.estadoDecisao.set('idle');
  }

  // Recusa pastoral direta com 1 clique de confirmação (sem justificativa textual)
  confirmarRecusa(): void {
    const membro = this.membroAtual();
    if (!membro) return;

    this.membroDecidido.set(membro);
    this.membroService.recusar(membro.id).subscribe(() => {
      this.estadoDecisao.set('recusado');
    });
  }

  proximaPendencia(): void {
    this.totalDecididosNaSessao.update((n) => n + 1);
    this.membroDecidido.set(null);
    this.estadoDecisao.set('idle');
  }

  voltarParaMembros(): void {
    this.router.navigate(['/membros']);
  }
}
