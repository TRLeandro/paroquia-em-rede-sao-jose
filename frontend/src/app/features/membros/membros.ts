import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Membro, SituacaoMembro } from '../../core/models/membro.model';
import { AuthSimulatorService } from '../../core/services/auth-simulator.service';
import { MembroService } from '../../core/services/membro.service';

type AbaFiltro = 'todos' | 'ativos' | 'pendentes' | 'inativos';

@Component({
  selector: 'app-membros',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './membros.html',
  styleUrl: './membros.css',
})
export class MembrosComponent {
  private readonly membroService = inject(MembroService);
  private readonly authService = inject(AuthSimulatorService);
  private readonly router = inject(Router);

  readonly abaAtiva = signal<AbaFiltro>('todos');
  readonly termoBusca = signal<string>('');

  // Modal de desativação (UC 1.5)
  readonly modalDesativarAberto = signal(false);
  readonly membroParaDesativar = signal<Membro | null>(null);
  readonly motivoDesativacao = signal<string>('');
  readonly erroMotivo = signal(false);

  // Mensagem toast de feedback
  readonly feedbackMensagem = signal<string | null>(null);

  readonly papelAtual = this.authService.papelAtual;

  // Listas computadas
  readonly membrosTodos = this.membroService.membros;
  readonly membrosPendentes = this.membroService.pendentes;
  readonly membrosAtivos = this.membroService.ativos;
  readonly membrosInativos = this.membroService.inativos;

  readonly totalTodos = computed(() => this.membrosTodos().length);
  readonly totalAtivos = computed(() => this.membrosAtivos().length);
  readonly totalPendentes = computed(() => this.membrosPendentes().length);
  readonly totalInativos = computed(() => this.membrosInativos().length);

  readonly membrosFiltrados = computed(() => {
    let lista: Membro[] = [];
    switch (this.abaAtiva()) {
      case 'ativos':
        lista = this.membrosAtivos();
        break;
      case 'pendentes':
        lista = this.membrosPendentes();
        break;
      case 'inativos':
        lista = this.membrosInativos();
        break;
      default:
        lista = this.membrosTodos();
    }

    const busca = this.termoBusca().trim().toLowerCase();
    if (!busca) return lista;

    return lista.filter(
      (m) =>
        m.nome.toLowerCase().includes(busca) ||
        (m.codigo && m.codigo.toLowerCase().includes(busca)) ||
        m.funcao.toLowerCase().includes(busca)
    );
  });

  definirAba(aba: AbaFiltro): void {
    this.abaAtiva.set(aba);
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

  irParaHomologacao(): void {
    // Garante que o perfil do pároco seja ativado para homologar com 1 clique
    this.authService.alternarParaParoco();
    this.router.navigate(['/homologacao']);
  }

  abrirModalDesativar(membro: Membro): void {
    this.membroParaDesativar.set(membro);
    this.motivoDesativacao.set('Desistência voluntária');
    this.erroMotivo.set(false);
    this.modalDesativarAberto.set(true);
  }

  fecharModalDesativar(): void {
    this.modalDesativarAberto.set(false);
    this.membroParaDesativar.set(null);
  }

  confirmarDesativacao(): void {
    const membro = this.membroParaDesativar();
    const motivo = this.motivoDesativacao().trim();

    if (!motivo) {
      this.erroMotivo.set(true);
      return;
    }

    if (membro) {
      this.membroService.desativar(membro.id, motivo).subscribe(() => {
        this.exibirFeedback(`Membro ${membro.nome} inativado com sucesso.`);
        this.fecharModalDesativar();
      });
    }
  }

  reativarMembro(membro: Membro): void {
    this.membroService.reativar(membro.id).subscribe(() => {
      this.exibirFeedback(`Membro ${membro.nome} enviado para homologação.`);
    });
  }

  private exibirFeedback(msg: string): void {
    this.feedbackMensagem.set(msg);
    setTimeout(() => {
      this.feedbackMensagem.set(null);
    }, 3500);
  }
}
