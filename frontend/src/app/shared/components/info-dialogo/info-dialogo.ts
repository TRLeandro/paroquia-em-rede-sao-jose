import { Component, computed, input, output } from '@angular/core';
import { DialogoComponent } from '../dialogo/dialogo';
import { ChaveInformativo, INFORMATIVOS, Informativo } from './informativos';

/** Pop-up de informação padronizado: título com divisória, resumo, tópicos com ícone e alerta opcional. */
@Component({
  selector: 'app-info-dialogo',
  imports: [DialogoComponent],
  styles: `
    .info-resumo {
      margin: 0 0 16px;
      font-size: 13.5px;
      line-height: 1.45;
      color: var(--color-muted);
    }
    .info-itens {
      display: grid;
      gap: 16px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .info-item {
      display: grid;
      grid-template-columns: 32px 1fr;
      gap: 12px;
      align-items: start;
    }
    .info-ic {
      width: 32px;
      height: 32px;
      display: grid;
      place-items: center;
      border: 1px solid var(--color-line);
      border-radius: 8px;
      background: var(--color-surface-2);
      color: var(--color-navy);
    }
    .info-item h3 {
      margin: 1px 0 2px;
      font-size: 14px;
      font-weight: 600;
      color: var(--color-ink);
    }
    .info-item p {
      margin: 0;
      font-size: 13px;
      line-height: 1.5;
      color: var(--color-ink-2);
    }
    .info-alerta {
      display: flex;
      gap: 10px;
      align-items: flex-start;
      margin-top: 20px;
      padding: 10px 12px;
      border: 1px solid;
      border-radius: 8px;
      font-size: 13px;
      line-height: 1.45;
    }
    .info-alerta .icon {
      margin-top: 1px;
    }
    .alerta-info {
      background: var(--color-navy-50);
      border-color: var(--color-navy-100);
      color: var(--color-navy);
    }
    .alerta-aviso {
      background: var(--color-gold-50);
      border-color: var(--color-gold-200);
      color: var(--color-gold-ink);
    }
    .alerta-perigo {
      background: var(--color-red-50);
      border-color: var(--color-red-200);
      color: var(--color-red);
    }
  `,
  template: `<app-dialogo [title]="info().titulo" [divisor]="true" (closed)="closed.emit()">
    <p class="info-resumo">{{ info().resumo }}</p>
    <ul class="info-itens">
      @for (item of info().itens; track item.titulo) {
        <li class="info-item">
          <span class="info-ic" aria-hidden="true"
            ><span
              class="icon"
              [class]="'icon ii-' + item.icone"
              style="width: 18px; height: 18px"
            ></span
          ></span>
          <div>
            <h3>{{ item.titulo }}</h3>
            <p>{{ item.texto }}</p>
          </div>
        </li>
      }
    </ul>
    @if (info().alerta; as alerta) {
      <div class="info-alerta" [class]="'info-alerta alerta-' + alerta.tipo">
        <span
          class="icon"
          aria-hidden="true"
          [class]="
            'icon ' +
            (alerta.tipo === 'perigo'
              ? 'ii-alert-octagon'
              : alerta.tipo === 'aviso'
                ? 'ii-alert-triangle'
                : 'ii-info-circle')
          "
          style="width: 18px; height: 18px"
        ></span>
        <span>{{ alerta.texto }}</span>
      </div>
    }
  </app-dialogo>`,
})
export class InfoDialogoComponent {
  readonly chave = input.required<ChaveInformativo>();
  readonly closed = output<void>();
  readonly info = computed<Informativo>(() => INFORMATIVOS[this.chave()]);
}
