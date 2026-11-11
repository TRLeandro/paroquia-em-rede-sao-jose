import { Component, computed, inject, input, model, signal } from '@angular/core';
import { ToastService } from '../../shared/services/toast.service';
import { FormsModule } from '@angular/forms';
import { Concessao } from '../../core/auth/auth.models';
import { ordenarPermissoes, PermissaoCatalogo, telaPermissao } from './acessos.api';
@Component({
  selector: 'app-editor-permissoes',
  imports: [FormsModule],
  template: `
    @if (mostrarBusca()) {
      <div class="permission-tools">
        <label
          >Buscar permissão<input
            type="search"
            [ngModel]="busca()"
            (ngModelChange)="busca.set($event)"
        /></label>
      </div>
    }
    <div class="permission-table" role="group" aria-label="Permissões e alcance">
      @for (l of linhas(); track l.p.codigo) {
        @let p = l.p;
        @if (l.titulo) {
          <h3 class="permission-screen">{{ l.titulo }}</h3>
        }
        <div class="permission-row" [class.allowed]="valor(p.codigo).permitido">
          @if (p.alcance === 'POR_PASTORAL') {
            <button
              type="button"
              class="permission-title"
              [attr.aria-expanded]="abertas().has(p.codigo)"
              [attr.aria-controls]="'alcance-' + p.codigo"
              (click)="expandir(p.codigo)"
            >
              <span
                class="ic sm"
                [class.i-chevron-down]="abertas().has(p.codigo)"
                [class.i-chevron-right]="!abertas().has(p.codigo)"
                aria-hidden="true"
              ></span>
              <span>{{ p.nome }}</span>
              <span class="scope-summary">{{
                valor(p.codigo).todas_pastorais
                  ? 'Todas as pastorais'
                  : valor(p.codigo).pastorais.length
                    ? valor(p.codigo).pastorais.length +
                      (valor(p.codigo).pastorais.length === 1 ? ' selecionada' : ' selecionadas')
                    : ''
              }}</span>
            </button>
          } @else {
            <span class="permission-title">{{ p.nome }}</span>
          }
          <div class="permission-toggle" role="radiogroup" [attr.aria-label]="p.nome">
            <label class="choice" [class.selected]="valor(p.codigo).permitido">
              <input
                type="radio"
                [name]="p.codigo"
                [checked]="valor(p.codigo).permitido"
                (change)="permitir(p.codigo, true)"
                [attr.aria-label]="'Permitir ' + p.nome"
              />Permitir
            </label>
            <label class="choice" [class.selected]="!valor(p.codigo).permitido">
              <input
                type="radio"
                [name]="p.codigo"
                [checked]="!valor(p.codigo).permitido"
                (change)="permitir(p.codigo, false)"
                [attr.aria-label]="'Negar ' + p.nome"
              />Negar
            </label>
          </div>
          @if (p.alcance === 'POR_PASTORAL' && abertas().has(p.codigo)) {
            <div class="scope-editor" [id]="'alcance-' + p.codigo">
              <details>
                <summary [attr.aria-label]="'Selecionar pastorais para ' + p.nome">
                  Selecionar pastorais
                </summary>
                <label class="option"
                  ><input
                    type="checkbox"
                    [checked]="valor(p.codigo).todas_pastorais"
                    (change)="todas(p.codigo, $any($event.target).checked)"
                  />Todas as pastorais</label
                >
                @for (pa of pastorais(); track pa.id) {
                  <label class="option"
                    ><input
                      type="checkbox"
                      [checked]="valor(p.codigo).pastorais.includes(pa.id)"
                      [disabled]="valor(p.codigo).todas_pastorais"
                      (change)="pastoral(p.codigo, pa.id, $any($event.target).checked)"
                    />{{ pa.nome }}</label
                  >
                }
              </details>
              <div class="tags">
                @if (valor(p.codigo).todas_pastorais) {
                  <span class="tag"
                    >Todas as pastorais<button
                      type="button"
                      (click)="todas(p.codigo, false)"
                      [attr.aria-label]="'Remover todas as pastorais de ' + p.nome"
                    >
                      ×
                    </button></span
                  >
                }
                @for (id of valor(p.codigo).pastorais; track id) {
                  <span class="tag"
                    >{{ nomePastoral(id)
                    }}<button
                      type="button"
                      (click)="pastoral(p.codigo, id, false)"
                      [attr.aria-label]="'Remover ' + nomePastoral(id) + ' de ' + p.nome"
                    >
                      ×
                    </button></span
                  >
                }
              </div>
            </div>
          }
        </div>
      }
    </div>
    <div class="permission-tools permission-footer">
      <button type="button" class="btn btn-secondary" (click)="massa(true)">Permitir tudo</button>
      <button type="button" class="btn btn-secondary" (click)="massa(false)">Negar tudo</button>
      <div class="save-actions"><ng-content /></div>
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
    .permission-screen {
      margin: 10px 0 0;
      font-size: 13px;
      font-weight: 700;
      letter-spacing: 0.02em;
      color: var(--navy, inherit);
    }
    .permission-screen:first-child {
      margin-top: 0;
    }
    .permission-row {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 240px;
      gap: 12px;
      align-items: center;
      padding: 14px 16px;
      border: 1px solid var(--line);
      border-radius: 8px;
    }
    .permission-table {
      display: grid;
      gap: 10px;
    }
    .permission-title {
      display: flex;
      gap: 10px;
      align-items: center;
      text-align: left;
      font: inherit;
      color: var(--ink);
      min-width: 0;
      flex-wrap: wrap;
    }
    button.permission-title {
      cursor: pointer;
    }
    .permission-title > .ic {
      flex-shrink: 0;
    }
    .scope-summary {
      color: var(--muted);
      font-size: 12px;
    }
    .permission-toggle {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 4px;
      padding: 3px;
      border: 1px solid var(--navy-100);
      border-radius: 11px;
      background: var(--surface);
    }
    .choice {
      display: flex;
      justify-content: center;
      align-items: center;
      gap: 8px;
      border: 1px solid transparent;
      border-radius: 8px;
      padding: 7px 10px;
      font-size: 13px;
      background: transparent;
      color: var(--navy);
      cursor: pointer;
    }
    .choice.selected {
      background: var(--navy);
      border-color: var(--navy);
      color: white;
    }
    .choice:has(input:focus-visible) {
      outline: 2px solid var(--navy);
      outline-offset: 2px;
    }
    .choice input[type='radio'] {
      appearance: none;
      border: 1px solid var(--muted);
      border-radius: 50%;
      display: grid;
      place-content: center;
      flex-shrink: 0;
      margin: 0;
    }
    .choice.selected input[type='radio'] {
      border: 2px solid currentColor;
    }
    .scope-editor {
      grid-column: 1/-1;
      border-left: 2px solid var(--line);
      margin: 0 0 2px 22px;
      padding: 4px 0 4px 16px;
      min-width: 0;
    }
    .permission-title:focus-visible,
    summary:focus-visible,
    .tag button:focus-visible {
      outline: 2px solid var(--navy);
      outline-offset: 3px;
    }
    .permission-tools {
      display: flex;
      gap: 12px;
      flex-wrap: wrap;
      margin: 0 0 16px;
    }
    .permission-tools > label {
      display: grid;
      gap: 8px;
      width: min(100%, 320px);
    }
    .option {
      display: flex;
      gap: 8px;
      padding: 8px;
    }
    .permission-footer {
      align-items: center;
      margin: 24px 0 0;
    }
    .save-actions {
      display: flex;
      gap: 10px;
      margin-left: auto;
    }
    .tags {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      margin-top: 6px;
    }
    .tag {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 2px 8px;
      background: #eef2f8;
      border-radius: 6px;
      font-size: 12px;
    }
    .tag button {
      border: 0;
      background: transparent;
      cursor: pointer;
      font-size: 18px;
      color: #16305a;
    }
    .muted {
      color: #5b6576;
      font-size: 12px;
    }
    .dependency-note {
      background: #eef2f8;
      padding: 12px;
      border-radius: 8px;
    }
    .mobile-label {
      display: none;
    }
    summary {
      cursor: pointer;
      color: #16305a;
    }
    input[type='radio'],
    input[type='checkbox'] {
      accent-color: #16305a;
      width: 18px;
      height: 18px;
    }
    input[type='search'] {
      width: 100%;
      max-width: 100%;
      padding: 8px;
      border: 1px solid #d0d5dd;
      border-radius: 6px;
    }
    @media (max-width: 760px) {
      .permission-row {
        grid-template-columns: 1fr 1fr;
        padding: 14px;
        gap: 12px;
      }
      .permission-title,
      .permission-toggle {
        grid-column: 1/-1;
      }
      /* Sempre abaixo do nome: ao lado, a posição variava com o tamanho do nome. */
      .scope-summary {
        flex-basis: 100%;
        padding-left: 26px;
      }
      .scope-summary:empty {
        display: none;
      }
      .scope-editor {
        margin-left: 6px;
        padding-left: 12px;
      }
      .permission-footer {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
      }
      .permission-footer > .btn {
        justify-content: center;
      }
      .save-actions {
        grid-column: 1 / -1;
        display: grid;
        grid-auto-flow: column;
        grid-auto-columns: minmax(0, 1fr);
        gap: 8px;
        margin: 8px 0 0;
        padding-top: 16px;
        border-top: 1px solid var(--line);
      }
    }
  `,
})
export class EditorPermissoesComponent {
  readonly catalogo = input.required<readonly PermissaoCatalogo[]>();
  readonly catalogoOrdenado = computed(() => ordenarPermissoes(this.catalogo()));
  readonly linhas = computed(() => {
    const termo = this.busca().toLocaleLowerCase('pt-BR');
    let anterior = '';
    const saida: { p: PermissaoCatalogo; titulo: string | null }[] = [];
    for (const p of this.catalogoOrdenado()) {
      if (termo && !p.nome.toLocaleLowerCase('pt-BR').includes(termo)) continue;
      const tela = telaPermissao(p.codigo);
      saida.push({ p, titulo: tela !== anterior ? tela : null });
      anterior = tela;
    }
    return saida;
  });
  readonly pastorais = input.required<readonly { id: number; nome: string }[]>();
  readonly value = model<Concessao[]>([]);
  readonly busca = model('');
  readonly mostrarBusca = input(true);
  readonly abertas = signal(new Set<string>());
  expandir(codigo: string) {
    this.abertas.update((atual) => {
      const proximo = new Set(atual);
      if (proximo.has(codigo)) proximo.delete(codigo);
      else proximo.add(codigo);
      return proximo;
    });
  }
  readonly aviso = signal('');
  private readonly toast = inject(ToastService);
  private notificar(mensagem: string) {
    this.aviso.set(mensagem);
    this.toast.info(mensagem);
  }
  valor(codigo: string): Concessao {
    return (
      this.value().find((p) => p.codigo === codigo) ?? {
        codigo,
        permitido: false,
        todas_pastorais: false,
        pastorais: [],
      }
    );
  }
  nomePastoral(id: number) {
    return this.pastorais().find((p) => p.id === id)?.nome ?? String(id);
  }
  private gravar(item: Concessao) {
    this.value.update((v) => [...v.filter((p) => p.codigo !== item.codigo), item]);
  }
  permitir(codigo: string, permitido: boolean) {
    this.gravar({ ...this.valor(codigo), permitido });
    if (permitido) this.dependencias(codigo);
    else {
      for (const p of this.catalogo()) {
        if (p.dependencias.includes(codigo) && this.valor(p.codigo).permitido) {
          this.permitir(p.codigo, false);
          this.notificar(
            'Ações que dependem desta consulta também foram negadas. Revise antes de salvar.',
          );
        }
      }
    }
  }
  todas(codigo: string, todas: boolean) {
    this.gravar({ ...this.valor(codigo), todas_pastorais: todas, pastorais: [] });
    if (this.valor(codigo).permitido) this.dependencias(codigo);
  }
  pastoral(codigo: string, id: number, selecionada: boolean) {
    const p = this.valor(codigo);
    this.gravar({
      ...p,
      todas_pastorais: false,
      pastorais: selecionada
        ? [...new Set([...p.pastorais, id])]
        : p.pastorais.filter((x) => x !== id),
    });
    if (p.permitido) this.dependencias(codigo);
  }
  private dependencias(codigo: string) {
    const origem = this.valor(codigo);
    const info = this.catalogo().find((p) => p.codigo === codigo);
    for (const dep of info?.dependencias ?? []) {
      const atual = this.valor(dep);
      const alvo = this.catalogo().find((p) => p.codigo === dep);
      const global = info?.alcance !== 'POR_PASTORAL' || origem.todas_pastorais;
      this.gravar({
        ...atual,
        permitido: true,
        todas_pastorais: alvo?.alcance === 'POR_PASTORAL' && (atual.todas_pastorais || global),
        pastorais:
          alvo?.alcance === 'POR_PASTORAL' && !atual.todas_pastorais && !global
            ? [...new Set([...atual.pastorais, ...origem.pastorais])]
            : [],
      });
      this.dependencias(dep);
      this.notificar(
        'Consultas necessárias foram permitidas no alcance correspondente. Revise antes de salvar.',
      );
    }
  }
  massa(permitido: boolean) {
    this.value.set(
      this.catalogo().map((p) => ({
        ...this.valor(p.codigo),
        permitido,
        ...(permitido && p.alcance === 'POR_PASTORAL'
          ? { todas_pastorais: true, pastorais: [] }
          : {}),
      })),
    );
    this.notificar(
      permitido
        ? 'Todas as ações foram permitidas no formulário, em todas as pastorais. Clique em Salvar para aplicar.'
        : 'Todas as ações foram negadas no formulário. Clique em Salvar para aplicar.',
    );
  }
}
