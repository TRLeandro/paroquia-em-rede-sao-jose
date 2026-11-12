import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { SegurancaApi, SegurancaConta, SessaoAberta } from '../../../core/auth/seguranca.api';
import { AuthService } from '../../../core/auth/auth.service';

@Component({
  selector: 'app-seguranca',
  imports: [DatePipe],
  styles: `
    :host {
      display: block;
    }
    .session-card {
      background: var(--surface);
      border: 1px solid var(--line);
      border-radius: 12px;
      overflow: hidden;
    }
    .session-heading {
      padding: 20px;
      border-bottom: 1px solid var(--line);
    }
    h2 {
      font-size: 18px;
      margin: 0;
    }
    .session-row {
      display: grid;
      /* Coluna do botão com largura fixa: as datas ficam alinhadas entre as linhas. */
      grid-template-columns: minmax(180px, 1fr) minmax(250px, 1fr) 150px;
      gap: 20px;
      align-items: center;
      padding: 20px;
      border-bottom: 1px solid var(--line);
    }
    .session-row:last-child {
      border-bottom: 0;
    }
    .session-name {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .session-dates {
      color: var(--muted);
      font-size: 13px;
      line-height: 1.6;
    }
    .session-dates p {
      margin: 0;
    }
    .session-row > .btn {
      justify-self: end;
    }
    /* Título e Atualizar na mesma linha, com o Atualizar ao lado do (i) da página. */
    .page-hd {
      display: flex;
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      flex-wrap: nowrap;
      gap: 12px;
      padding-right: 44px;
    }
    .page-hd > .hd-actions {
      flex: none;
      margin: 0;
    }
    /* Mesmo tamanho do (i), para os dois ficarem na mesma linha. */
    .page-hd .icon-btn {
      width: 36px;
      height: 36px;
    }
    .note {
      margin: 0 0 20px;
    }
    @media (max-width: 767px) {
      .session-row {
        grid-template-columns: 1fr;
        gap: 12px;
        padding: 16px;
      }
      .session-row .btn {
        justify-self: start;
      }
    }
  `,
  template: `<header class="page-hd">
      <h1 class="h1">Segurança da conta</h1>
      <div class="hd-actions">
        <button
          type="button"
          class="icon-btn"
          aria-label="Atualizar"
          title="Atualizar"
          [disabled]="ocupado()"
          (click)="carregar()"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M21 12a9 9 0 1 1-2.64-6.36" />
            <path d="M21 3v6h-6" />
          </svg>
        </button>
      </div>
    </header>
    @if (erro()) {
      <p class="note n-red" role="alert">{{ erro() }}</p>
    }
    @if (mensagem()) {
      <p class="note n-green" role="status">{{ mensagem() }}</p>
    }
    @if (dados(); as d) {
      <section class="session-card" aria-labelledby="sessoes-titulo">
        <div class="session-heading"><h2 id="sessoes-titulo">Sessões abertas</h2></div>
        @for (s of d.sessoes; track s.id) {
          <div class="session-row">
            <div class="session-name">
              <strong>{{ s.navegador }}</strong>
              @if (s.atual) {
                <span class="badge b-muted">Esta sessão</span>
              }
            </div>
            <div class="session-dates">
              <p>Entrada: {{ s.criada_em | date: 'dd/MM/yyyy HH:mm' : '-0300' }}</p>
              <p>Última interação: {{ s.atividade_em | date: 'dd/MM/yyyy HH:mm' : '-0300' }}</p>
            </div>
            <button
              type="button"
              class="btn btn-secondary"
              [disabled]="ocupado()"
              [attr.aria-label]="
                s.atual ? 'Sair desta sessão' : 'Encerrar sessão de ' + s.navegador
              "
              (click)="encerrar(s)"
            >
              {{ s.atual ? 'Sair' : 'Encerrar sessão' }}
            </button>
          </div>
        } @empty {
          <p class="session-heading">Nenhuma sessão aberta disponível.</p>
        }
      </section>
    } @else {
      <p role="status">
        {{ ocupado() ? 'Carregando…' : 'Não foi possível carregar suas sessões.' }}
      </p>
    }`,
})
export class SegurancaComponent {
  private readonly api = inject(SegurancaApi);
  private readonly auth = inject(AuthService);
  readonly dados = signal<SegurancaConta | null>(null);
  readonly erro = signal('');
  readonly mensagem = signal('');
  readonly ocupado = signal(false);
  constructor() {
    this.carregar();
  }
  carregar() {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.erro.set('');
    this.api.consultar().subscribe({
      next: (d) => {
        this.dados.set(d);
        this.ocupado.set(false);
      },
      error: () => {
        this.ocupado.set(false);
        this.erro.set('Não foi possível consultar suas sessões. Tente novamente.');
      },
    });
  }
  encerrar(sessao: SessaoAberta) {
    if (this.ocupado()) return;
    if (sessao.atual) {
      this.auth.logout();
      return;
    }
    this.ocupado.set(true);
    this.erro.set('');
    this.mensagem.set('');
    this.api.alterar('encerrar_sessao', sessao.id).subscribe({
      next: () => {
        this.mensagem.set('A sessão selecionada foi encerrada.');
        this.ocupado.set(false);
        this.carregar();
      },
      error: () => {
        this.ocupado.set(false);
        this.erro.set('Não foi possível encerrar a sessão. Tente novamente.');
      },
    });
  }
}
