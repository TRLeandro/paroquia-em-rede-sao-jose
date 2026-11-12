import { Component, computed, inject, OnInit, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { DialogoComponent } from '../../shared/components/dialogo/dialogo';
import { InfoDialogoComponent } from '../../shared/components/info-dialogo/info-dialogo';
import { ToastService } from '../../shared/services/toast.service';
import { AuthService } from '../../core/auth/auth.service';
import { ACESSOS_API, Grupo } from '../usuarios/acessos.api';
import { CATALOGO_ACESSOS } from '../../core/auth/catalogo-acessos';
import {
  COORDENACOES_API,
  DadosCoordenacoes,
  EscolhaCoordenacao,
  PreviaCoordenacao,
} from './coordenacoes.api';

@Component({
  selector: 'app-coordenadores',
  imports: [FormsModule, DialogoComponent, InfoDialogoComponent],
  template: `
    <app-dialogo
      title="Usuários"
      width="1240px"
      height="min(720px, calc(100dvh - 48px))"
      (closed)="!ocupado() && closed.emit()"
    >
      <div dialog-actions class="header-actions">
        <button
          class="btn btn-primary"
          (click)="novaPessoa()"
          [disabled]="ocupado() || !temModelos()"
        >
          <span class="ic i-plus" aria-hidden="true"></span>Novo usuário
        </button>
        <button
          class="icon-btn"
          aria-label="Como funciona a gestão de usuários em Membros"
          (click)="ajuda.set(true)"
        >
          <span class="ic i-info" aria-hidden="true"></span>
        </button>
      </div>
      @if (erro()) {
        <p class="note n-red" role="alert">
          {{ erro()
          }}<button class="btn btn-secondary btn-sm" (click)="carregar()" [disabled]="ocupado()">
            Tentar novamente
          </button>
        </p>
      }
      @if (dados(); as d) {
        <section class="panel access-list" [attr.aria-busy]="ocupado()">
          <div class="list-toolbar">
            <div
              class="coord-tabs"
              (keydown)="navegarAbas($event)"
              role="tablist"
              aria-label="Gestão de usuários em Membros"
            >
              <button
                class="coord-tab"
                role="tab"
                id="usuarios-com-acesso"
                aria-controls="usuarios-conteudo"
                [attr.aria-selected]="aba() === 'acesso'"
                [attr.tabindex]="aba() === 'acesso' ? 0 : -1"
                [class.on]="aba() === 'acesso'"
                (click)="trocarAba('acesso')"
              >
                Com acesso <span class="badge b-navy">{{ nomeacoes().length }}</span>
              </button>
              <button
                class="coord-tab"
                role="tab"
                id="usuarios-permitir"
                aria-controls="usuarios-conteudo"
                [attr.aria-selected]="aba() === 'permitir'"
                [attr.tabindex]="aba() === 'permitir' ? 0 : -1"
                [class.on]="aba() === 'permitir'"
                (click)="trocarAba('permitir')"
              >
                Permitir acesso <span class="badge b-navy">{{ membros().length }}</span>
              </button>
              @if (d.pode_configurar) {
                <button
                  class="coord-tab"
                  role="tab"
                  id="usuarios-configurar"
                  aria-controls="usuarios-conteudo"
                  [attr.aria-selected]="aba() === 'configurar'"
                  [attr.tabindex]="aba() === 'configurar' ? 0 : -1"
                  [class.on]="aba() === 'configurar'"
                  (click)="abrirConfiguracao()"
                  [disabled]="ocupado()"
                >
                  Configurar grupos
                </button>
              }
            </div>
            @if (aba() !== 'configurar') {
              <input
                class="input list-search"
                type="search"
                aria-label="Buscar por nome"
                placeholder="Buscar por nome"
                [ngModel]="busca()"
                (ngModelChange)="busca.set($event)"
              />
            }
          </div>
          <div
            id="usuarios-conteudo"
            role="tabpanel"
            [attr.aria-labelledby]="
              aba() === 'acesso'
                ? 'usuarios-com-acesso'
                : aba() === 'permitir'
                  ? 'usuarios-permitir'
                  : 'usuarios-configurar'
            "
          >
            @if (aba() === 'acesso') {
              <div class="list-head">
                <span>Usuário</span><span>Grupo aplicado</span><span class="align-end">Ações</span>
              </div>
              <div class="rows-scroll" tabindex="0" role="region" aria-label="Usuários com acesso">
                @for (n of nomeacoesFiltradas(); track n.id) {
                  <div class="person access-person">
                    <div class="identity">
                      <span class="avatar" aria-hidden="true">{{ iniciais(n.nome) }}</span><span>{{
                        n.nome
                      }}</span>
                    </div>
                    <div class="model-name">
                      {{ n.modelo_nome }}
                    </div>
                    <div class="person-actions">
                      <button
                        class="btn btn-secondary btn-sm"
                        (click)="alterarNomeacao(n.pessoa_id, n.id)"
                        [disabled]="ocupado() || !membroDaNomeacao(n.pessoa_id)?.conta_ativa"
                      >
                        Alterar grupo</button
                      ><button
                        class="btn btn-danger-soft btn-sm"
                        (click)="retirada.set(n)"
                        [disabled]="ocupado()"
                      >
                        Retirar
                      </button>
                    </div>
                  </div>
                } @empty {
                  <p class="empty">Nenhum acesso encontrado.</p>
                }
              </div>
              <div class="panel-ft small">
                Mostrando {{ nomeacoesFiltradas().length }} de {{ nomeacoes().length }}
              </div>
            } @else if (aba() === 'permitir') {
              <div class="list-head">
                <span>Usuário</span><span>Conta de acesso</span><span class="align-end">Ações</span>
              </div>
              <div
                class="rows-scroll"
                tabindex="0"
                role="region"
                aria-label="Pessoas disponíveis para acesso"
              >
                @for (m of membrosFiltrados(); track m.id) {
                  <div class="person access-person">
                    <div class="identity">
                      <span class="avatar" aria-hidden="true">{{ iniciais(m.nome) }}</span><span>{{
                        m.nome
                      }}</span>
                    </div>
                    <div>
                      {{
                        m.tem_conta
                          ? m.conta_ativa
                            ? 'Com conta de acesso'
                            : 'Conta desativada'
                          : 'Sem conta de acesso'
                      }}
                    </div>
                    <div class="person-actions">
                      <button
                        class="btn btn-secondary btn-sm"
                        (click)="selecionarMembro(m)"
                        [disabled]="
                          ocupado() || !podeConceder(m) || (m.tem_conta && !m.conta_ativa)
                        "
                      >
                        Permitir acesso
                      </button>
                    </div>
                  </div>
                } @empty {
                  <p class="empty">Nenhuma pessoa disponível encontrada.</p>
                }
              </div>
              @if (!temModelos()) {
                <p class="models-notice">
                  O administrador precisa autorizar grupos para esta gestão.
                </p>
              }
              <div class="panel-ft small">
                Mostrando {{ membrosFiltrados().length }} de {{ membros().length }}
              </div>
            } @else if (d.pode_configurar) {
              <div class="config-content">
                <div
                  class="config-scroll"
                  tabindex="0"
                  role="region"
                  aria-label="Grupos disponíveis"
                >
                  <h3 class="h3 config-title">Grupos disponíveis para conceder acesso</h3>
                  @for (g of todosModelos(); track g.id) {
                    <label class="model-option"
                      ><input
                        type="checkbox"
                        [checked]="gruposSelecionados().includes(g.id)"
                        (change)="marcarModelo(g.id, $any($event.target).checked)"
                        [disabled]="
                          ocupado() || (!elegivel(g) && !gruposSelecionados().includes(g.id))
                        "
                        [attr.aria-describedby]="!elegivel(g) ? 'grupo-bloqueado-' + g.id : null"
                      /><span
                        >{{ g.nome }}
                        @if (!elegivel(g)) {
                          <span class="small model-reason" [id]="'grupo-bloqueado-' + g.id">
                            Indisponível: permite gerenciar acessos ou usuários.
                          </span>
                        }
                      </span></label
                    >
                  } @empty {
                    <p>Crie primeiro um grupo em Usuários e grupos.</p>
                  }
                </div>
                <footer>
                  <button
                    class="btn btn-secondary"
                    (click)="aba.set('acesso')"
                    [disabled]="ocupado()"
                  >
                    Cancelar</button
                  ><button
                    class="btn btn-primary"
                    (click)="salvarConfiguracao()"
                    [disabled]="ocupado()"
                  >
                    Salvar grupos
                  </button>
                </footer>
              </div>
            }
          </div>
        </section>
      } @else if (ocupado()) {
        <p role="status">Carregando usuários…</p>
      }
    </app-dialogo>
    @if (ajuda()) {
      <app-info-dialogo chave="membrosUsuarios" (closed)="ajuda.set(false)" />
    }
    @if (escolhido(); as m) {
      <app-dialogo
        [title]="m.id ? 'Permitir acesso a ' + m.nome : 'Novo usuário'"
        (closed)="!ocupado() && escolhido.set(null)"
      >
        <form class="access-form" #form="ngForm" (ngSubmit)="form.valid && verPrevia()">
          @if (!m.id) {
            <label
              >Nome completo <span class="required" aria-hidden="true">*</span
              ><input
                class="input"
                name="nomeNovo"
                [(ngModel)]="nomeNovo"
                required
                maxlength="150"
                [disabled]="ocupado()"
            /></label>
            <label
              >Data de nascimento <span class="required" aria-hidden="true">*</span
              ><input
                class="input"
                type="date"
                name="nascimentoNovo"
                [(ngModel)]="nascimentoNovo"
                required
                [disabled]="ocupado()"
            /></label>
            <label
              >Telefone <span class="optional">(opcional)</span
              ><input
                class="input"
                type="tel"
                name="telefoneNovo"
                [(ngModel)]="telefoneNovo"
                maxlength="20"
                [disabled]="ocupado()"
            /></label>
          }
          <div class="model-field">
            <label for="coordenacao-modelo"
              >Grupo <span class="required" aria-hidden="true">*</span></label
            >
            <select
              id="coordenacao-modelo"
              class="input"
              [(ngModel)]="grupoId"
              name="grupo"
              required
              [disabled]="ocupado()"
            >
              <option [ngValue]="0" disabled>Selecione um grupo</option>
              @for (g of modelos(); track g.id) {
                <option [ngValue]="g.id">{{ g.nome }}</option>
              }
            </select>
          </div>
          @if (!m.tem_conta) {
            <label
              >E-mail para a nova conta <span class="required" aria-hidden="true">*</span
              ><input
                class="input"
                name="email"
                type="email"
                [(ngModel)]="email"
                required
                email
                [disabled]="ocupado()"
            /></label>
          }
          <footer>
            <button
              type="button"
              class="btn btn-secondary"
              (click)="escolhido.set(null)"
              [disabled]="ocupado()"
            >
              Cancelar</button
            ><button
              class="btn btn-primary"
              type="submit"
              [disabled]="ocupado() || form.invalid || !grupoId"
            >
              Continuar
            </button>
          </footer>
        </form>
      </app-dialogo>
    }
    @if (previa(); as p) {
      <app-dialogo
        [title]="'Confirmar acesso de ' + p.nome"
        width="640px"
        (closed)="!ocupado() && previa.set(null)"
      >
        <p>
          Grupo: <b>{{ p.modelo_nome }}</b>. Os acessos diretos serão preservados. Uma concessão
          anterior por esta tela será substituída.
        </p>
        @if (p.cria_conta) {
          <p>Será criada uma conta e enviado o link para definir senha.</p>
        }
        <ul class="grants">
          @for (c of p.permissoes; track c.codigo) {
            <li>
              {{ nomePermissao(c.codigo) }} <span class="small">{{ alcancePermissao(c) }}</span>
            </li>
          }
        </ul>
        <footer>
          <button class="btn btn-secondary" (click)="previa.set(null)" [disabled]="ocupado()">
            Cancelar</button
          ><button class="btn btn-primary" (click)="confirmar()" [disabled]="ocupado()">
            Confirmar acesso
          </button>
        </footer>
      </app-dialogo>
    }
    @if (retirada(); as n) {
      <app-dialogo
        [title]="'Retirar os acessos de ' + n.nome + '?'"
        (closed)="!ocupado() && retirada.set(null)"
        ><p>
          A conta será preservada. Somente os acessos concedidos por esta concessão serão retirados;
          outros acessos não mudam.
        </p>
        <footer>
          <button class="btn btn-secondary" (click)="retirada.set(null)" [disabled]="ocupado()">
            Cancelar</button
          ><button class="btn btn-danger-soft" (click)="retirar()" [disabled]="ocupado()">
            Retirar acesso
          </button>
        </footer></app-dialogo
      >
    }
  `,
  styles: `
    .header-actions {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .access-list {
      display: flex;
      flex-direction: column;
      flex: 1;
      min-height: 0;
      overflow: hidden;
    }
    #usuarios-conteudo {
      display: flex;
      flex-direction: column;
      flex: 1;
      min-height: 0;
      overflow: hidden;
    }
    .list-toolbar,
    .list-head,
    .panel-ft {
      flex-shrink: 0;
    }
    .rows-scroll,
    .config-scroll {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      overscroll-behavior: contain;
      scrollbar-gutter: stable;
    }
    .rows-scroll:focus-visible,
    .config-scroll:focus-visible {
      outline: 2px solid var(--navy);
      outline-offset: -2px;
    }
    .access-list .empty {
      margin: 0;
      max-width: none;
      padding: 20px 24px;
      text-align: left;
    }
    .models-notice {
      flex-shrink: 0;
      margin: 0;
      padding: 12px 24px;
      color: var(--muted);
      border-top: 1px solid var(--line);
    }
    .list-toolbar {
      display: flex;
      align-items: center;
      gap: 24px;
      padding: 10px 24px;
      border-bottom: 1px solid var(--line);
    }
    .coord-tabs {
      display: flex;
      gap: 26px;
      align-items: stretch;
      min-width: 0;
    }
    .coord-tab {
      display: flex;
      align-items: center;
      gap: 8px;
      min-height: 44px;
      white-space: nowrap;
      position: relative;
      padding: 10px 0;
      border: 0;
      background: transparent;
      color: var(--muted);
      font: inherit;
      cursor: pointer;
    }
    .coord-tab.on {
      color: var(--navy);
      font-weight: 600;
    }
    .coord-tab.on::after {
      content: '';
      position: absolute;
      bottom: -11px;
      left: 0;
      right: 0;
      height: 2px;
      background: var(--navy);
    }
    .coord-tab:focus-visible {
      outline: 2px solid var(--navy);
      outline-offset: 3px;
      border-radius: 4px;
    }
    .list-search {
      width: 325px;
      max-width: 100%;
      margin-left: auto;
      flex-shrink: 1;
      min-width: 150px;
    }
    .list-head,
    .access-person {
      display: grid;
      grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr) 240px;
      gap: 16px;
      align-items: center;
    }
    .list-head {
      padding: 14px 24px;
      background: var(--surface-2, #f8f9fb);
      color: var(--muted);
      font-size: 14px;
      border-bottom: 1px solid var(--line);
    }
    .person {
      padding: 19px 24px;
      min-height: 80px;
      border-bottom: 1px solid var(--line);
    }
    .identity {
      display: flex;
      align-items: center;
      gap: 14px;
      min-width: 0;
      overflow-wrap: anywhere;
    }
    .identity .avatar {
      width: 40px;
      height: 40px;
      font-size: 14px;
      flex-shrink: 0;
    }
    .model-name {
      overflow-wrap: anywhere;
    }
    .pastoral-name {
      display: block;
      margin-top: 4px;
    }
    .align-end {
      text-align: right;
    }
    .panel-ft {
      padding: 16px 24px;
      min-height: 56px;
    }
    .config-content {
      display: flex;
      flex-direction: column;
      flex: 1;
      min-height: 0;
      overflow: hidden;
      padding: 24px;
    }
    .pastoral-field {
      display: block;
      max-width: 360px;
      margin-bottom: 24px;
    }
    .config-content footer {
      display: flex;
      justify-content: flex-end;
      gap: 10px;
      flex-shrink: 0;
      margin: 16px -24px -24px;
    }
    .empty {
      padding: 16px 20px;
      color: var(--muted);
    }
    .new-person {
      padding: 0 20px 12px;
    }
    .search-box {
      padding: 16px 20px;
    }
    .config-title {
      margin: 0 0 16px;
    }
    .model-reason {
      display: block;
      color: var(--muted);
      margin-top: 4px;
    }
    .model-option {
      display: flex !important;
      gap: 10px;
      padding: 10px 0;
      align-items: center;
    }
    .model-option input {
      width: 18px;
      height: 18px;
      accent-color: var(--navy);
    }
    .person-actions {
      display: flex;
      gap: 8px;
      flex-shrink: 0;
      margin-left: auto;
    }
    .access-form {
      display: flex;
      flex-direction: column;
      gap: 20px;
    }
    .access-form footer {
      margin-top: 4px;
    }
    .required {
      color: var(--danger, #dc2626);
    }
    .optional {
      color: var(--muted);
      font-size: 14px;
    }
    .grants {
      list-style: disc;
      padding-left: 20px;
    }
    .grants li {
      padding: 6px 0;
    }
    @media (max-width: 900px) {
      .list-toolbar {
        flex-wrap: wrap;
        gap: 14px;
        padding: 12px 20px;
      }
      .list-search {
        width: 100%;
        margin: 0;
        flex-basis: 100%;
      }
      .coord-tab.on::after {
        bottom: 0;
      }
      /* Abas dividem a largura: nenhuma fica escondida atrás de rolagem lateral. */
      .coord-tabs {
        display: grid;
        grid-auto-flow: column;
        grid-auto-columns: minmax(0, 1fr);
        gap: 8px;
        width: 100%;
      }
      .coord-tab {
        justify-content: center;
        flex-wrap: wrap;
        gap: 4px 6px;
        white-space: normal;
        text-align: center;
        line-height: 1.25;
        font-size: 13.5px;
      }
      .list-head {
        display: none;
      }
      .access-person {
        grid-template-columns: minmax(0, 1fr);
        gap: 12px;
        padding: 16px 20px;
      }
      .person-actions {
        margin-left: 0;
        justify-content: flex-start;
        flex-wrap: wrap;
      }
      .model-name {
        padding-left: 54px;
      }
      .config-content {
        padding: 20px;
      }
      .config-content footer {
        margin: 16px -20px -20px;
      }
    }
  `,
})
export class CoordenadoresComponent implements OnInit {
  readonly closed = output<void>();
  private readonly api = inject(COORDENACOES_API);
  private readonly acessos = inject(ACESSOS_API);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);
  readonly dados = signal<DadosCoordenacoes | null>(null);
  readonly busca = signal('');
  readonly ocupado = signal(false);
  readonly erro = signal('');
  readonly ajuda = signal(false);
  readonly aba = signal<'acesso' | 'permitir' | 'configurar'>('acesso');
  readonly temModelos = computed(
    () => this.dados()?.configuracoes.some((c) => c.modelos.length > 0) ?? false,
  );
  readonly todosModelos = signal<Grupo[]>([]);
  readonly gruposSelecionados = signal<number[]>([]);
  readonly escolhido = signal<DadosCoordenacoes['pessoas'][number] | null>(null);
  readonly retirada = signal<DadosCoordenacoes['nomeacoes'][number] | null>(null);
  readonly previa = signal<PreviaCoordenacao | null>(null);
  readonly modelos = computed(
    () => this.dados()?.configuracoes.find((c) => c.pastoral_id === null)?.modelos ?? [],
  );
  readonly nomeacaoId = signal<number | null>(null);
  readonly nomeacoes = computed(() => this.dados()?.nomeacoes ?? []);
  readonly nomeacoesFiltradas = computed(() =>
    this.nomeacoes().filter((n) => this.corresponde(n.nome)),
  );
  readonly membros = computed(
    () =>
      this.dados()?.pessoas.filter((m) => !this.nomeacoes().some((n) => n.pessoa_id === m.id)) ??
      [],
  );
  readonly membrosFiltrados = computed(() =>
    this.membros().filter((m) => this.corresponde(m.nome)),
  );
  private corresponde(nome: string) {
    const limpar = (v: string) =>
      v
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLocaleLowerCase('pt-BR');
    return limpar(nome).includes(limpar(this.busca().trim()));
  }
  trocarAba(aba: 'acesso' | 'permitir') {
    this.aba.set(aba);
    this.busca.set('');
  }
  navegarAbas(event: KeyboardEvent) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    const botoes = Array.from(
      (event.currentTarget as HTMLElement).querySelectorAll<HTMLButtonElement>('[role="tab"]'),
    ).filter((b) => !b.disabled);
    const atual = botoes.indexOf(event.target as HTMLButtonElement);
    if (atual < 0) return;
    const destino =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? botoes.length - 1
          : (atual + (event.key === 'ArrowRight' ? 1 : -1) + botoes.length) % botoes.length;
    event.preventDefault();
    botoes[destino]?.focus();
    botoes[destino]?.click();
  }
  iniciais(nome: string) {
    const partes = nome.trim().split(/\s+/);
    return (
      (partes[0]?.[0] ?? '') + (partes.length > 1 ? (partes.at(-1)?.[0] ?? '') : '')
    ).toLocaleUpperCase('pt-BR');
  }
  podeConceder(_m: DadosCoordenacoes['pessoas'][number]) {
    return this.temModelos();
  }
  grupoId = 0;
  email = '';
  nomeNovo = '';
  nascimentoNovo = '';
  telefoneNovo = '';
  private escolha?: EscolhaCoordenacao;
  ngOnInit() {
    void this.carregar();
  }
  private async operar(fn: () => Promise<void>) {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.erro.set('');
    try {
      await fn();
    } catch (e) {
      const mensagem =
        e instanceof HttpErrorResponse && typeof e.error?.detail === 'string'
          ? e.error.detail
          : 'Não foi possível concluir. Confira os dados e tente novamente.';
      this.erro.set(mensagem);
      this.toast.error(mensagem);
    } finally {
      this.ocupado.set(false);
    }
  }
  private async atualizar() {
    const d = await firstValueFrom(this.api.carregar());
    this.dados.set(d);
  }
  async carregar() {
    await this.operar(() => this.atualizar());
  }
  membroDaNomeacao(id: number) {
    return this.dados()?.pessoas.find((m) => m.id === id);
  }
  alterarNomeacao(id: number, nomeacao: number) {
    const m = this.membroDaNomeacao(id);
    if (m) {
      this.selecionarMembro(m);
      this.nomeacaoId.set(nomeacao);
    }
  }
  selecionarMembro(m: DadosCoordenacoes['pessoas'][number]) {
    this.nomeacaoId.set(null);
    this.escolhido.set(m);
    this.grupoId = 0;
    this.email = '';
  }
  novaPessoa() {
    this.selecionarMembro({
      id: 0,
      nome: 'Novo usuário',
      pastoral_id: null,
      tem_conta: false,
      conta_ativa: null,
    });
    this.nomeNovo = '';
    this.nascimentoNovo = '';
    this.telefoneNovo = '';
  }
  elegivel(g: Grupo) {
    return !g.permissoes.some(
      (p) => p.permitido && ['acessos.gerenciar', 'coordenacoes.gerenciar'].includes(p.codigo),
    );
  }
  async abrirConfiguracao() {
    if (!this.dados()?.pode_configurar) return;
    await this.operar(async () => {
      this.todosModelos.set(await firstValueFrom(this.acessos.grupos()));
      this.gruposSelecionados.set(this.modelos().map((g) => g.id));
      this.aba.set('configurar');
      this.busca.set('');
    });
  }
  marcarModelo(id: number, valor: boolean) {
    this.gruposSelecionados.update((v) =>
      valor ? [...new Set([...v, id])] : v.filter((x) => x !== id),
    );
  }
  async salvarConfiguracao() {
    await this.operar(async () => {
      const version = this.dados()?.configuracoes.find((c) => c.pastoral_id === null)?.version ?? 0;
      await firstValueFrom(this.api.configurar(null, this.gruposSelecionados(), version));
      this.aba.set('acesso');
      await this.atualizar();
      this.toast.success('Grupos autorizados atualizados.');
    });
  }
  async verPrevia() {
    const m = this.escolhido();
    if (!m) return;
    await this.operar(async () => {
      this.escolha = {
        ...(m.id
          ? { pessoa_id: m.id }
          : {
              pessoa: {
                nome_completo: this.nomeNovo.trim(),
                data_nascimento: this.nascimentoNovo,
                telefone: this.telefoneNovo.trim(),
              },
            }),
        ...(this.nomeacaoId() ? { nomeacao_id: this.nomeacaoId()! } : {}),
        grupo_id: Number(this.grupoId),
        ...(!m.tem_conta ? { email: this.email.trim() } : {}),
      };
      this.previa.set(await firstValueFrom(this.api.previa(this.escolha)));
    });
  }
  async confirmar() {
    const p = this.previa();
    if (!p || !this.escolha) return;
    await this.operar(async () => {
      await firstValueFrom(this.api.nomear({ ...this.escolha!, previa: p.previa }));
      this.previa.set(null);
      this.escolhido.set(null);
      await this.atualizar();
      await firstValueFrom(this.auth.atualizarIdentidade());
      this.toast.success('Acesso concedido. Os outros acessos foram preservados.');
    });
  }
  async retirar() {
    const n = this.retirada();
    if (!n) return;
    await this.operar(async () => {
      await firstValueFrom(this.api.retirar(n.id, n.version));
      this.retirada.set(null);
      await this.atualizar();
      await firstValueFrom(this.auth.atualizarIdentidade());
      this.toast.success('Acesso retirado. A conta e os outros acessos foram preservados.');
    });
  }
  nomePermissao(codigo: string) {
    return CATALOGO_ACESSOS.find((p) => p.codigo === codigo)?.nome ?? codigo;
  }
  alcancePermissao(c: import('../../core/auth/auth.models').Concessao) {
    const p = CATALOGO_ACESSOS.find((p) => p.codigo === c.codigo);
    return p?.alcance !== 'POR_PASTORAL'
      ? p?.alcance === 'GLOBAL'
        ? '(Todas as pastorais, ação global)'
        : '(sem pastoral)'
      : c.todas_pastorais
        ? '(Todas as pastorais)'
        : '(' +
          c.pastorais
            .map((id) => this.dados()?.pastorais.find((p) => p.id === id)?.nome ?? id)
            .join(', ') +
          ')';
  }
}
