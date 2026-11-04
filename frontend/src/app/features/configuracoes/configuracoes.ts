import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { hasRole, PROFILE_MANAGER_ROLES } from '../../core/auth/permissions';
import { firstValueFrom } from 'rxjs';
import { PastoralItem } from '../../core/models/membro.model';
import { FuncaoPastoral, MensagemModelo } from '../../core/models/mvp.model';
import { MVP_API } from '../../core/services/mvp-api';
import { ToastService } from '../../shared/services/toast.service';

/** Configurações do sistema (só Administrador). Por enquanto: funções por pastoral. */
@Component({
  selector: 'app-configuracoes',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './configuracoes.html',
  styleUrl: './configuracoes.css',
})
export class ConfiguracoesComponent implements OnInit {
  private readonly api = inject(MVP_API);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);
  readonly gerenciaPerfis = computed(() => hasRole(this.auth.currentUser(), PROFILE_MANAGER_ROLES));

  readonly pastorais = signal<PastoralItem[]>([]);
  readonly funcoes = signal<FuncaoPastoral[]>([]);
  readonly carregando = signal(true);
  readonly busy = signal(false);
  /** Texto do campo "nova função" de cada pastoral. */
  novas: Record<number, string> = {};
  editandoId: number | null = null;
  editandoNome = '';
  excluindo = signal<FuncaoPastoral | null>(null);
  readonly mensagens = signal<MensagemModelo[]>([]);
  /** Rascunho de cada mensagem enquanto o Administrador edita. */
  rascunhos: Record<string, string> = {};
  aberta: string | null = null;
  private readonly exemplo: Record<string, string> = {
    nome: 'Ana Souza',
    mes: 'dezembro de 2026',
    prazo: '28/11 às 23:59',
    missa: 'Missa Dominical',
    data: '07/12',
    hora: '19:00',
    funcao: 'Turíbulo',
    link: 'https://paroquiaemrede.com.br/x/abc123',
  };

  readonly porPastoral = computed(() =>
    this.pastorais().map((p) => ({
      pastoral: p,
      funcoes: this.funcoes().filter((f) => f.pastoral_id === p.id),
    })),
  );

  async ngOnInit() {
    const [pastorais, funcoes, mensagens] = await Promise.allSettled([
      firstValueFrom(this.api.pastorais()),
      firstValueFrom(this.api.funcoes()),
      firstValueFrom(this.api.mensagens()),
    ]);
    if (pastorais.status === 'fulfilled') this.pastorais.set(pastorais.value);
    if (funcoes.status === 'fulfilled') this.funcoes.set(funcoes.value);
    if (mensagens.status === 'fulfilled') this.definirMensagens(mensagens.value);
    if ([pastorais, funcoes, mensagens].some((r) => r.status === 'rejected'))
      this.toast.error('Parte das configurações não carregou. Tente recarregar a página.');
    this.carregando.set(false);
  }

  private async executar(acao: () => Promise<void>) {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      await acao();
      this.funcoes.set(await firstValueFrom(this.api.funcoes()));
    } catch (e) {
      const err = e as { error?: { nome?: string[]; detail?: string } };
      this.toast.error(err.error?.nome?.[0] ?? err.error?.detail ?? 'Não foi possível salvar.');
    } finally {
      this.busy.set(false);
    }
  }

  adicionar(pastoral: PastoralItem) {
    const nome = (this.novas[pastoral.id] ?? '').trim();
    if (!nome) return;
    void this.executar(async () => {
      await firstValueFrom(this.api.salvarFuncao({ pastoral_id: pastoral.id, nome }));
      this.novas[pastoral.id] = '';
      this.toast.success('Função adicionada.');
    });
  }

  editar(f: FuncaoPastoral) {
    this.editandoId = f.id;
    this.editandoNome = f.nome;
  }

  salvarEdicao(f: FuncaoPastoral) {
    const nome = this.editandoNome.trim();
    if (!nome || nome === f.nome) {
      this.editandoId = null;
      return;
    }
    void this.executar(async () => {
      await firstValueFrom(this.api.salvarFuncao({ pastoral_id: f.pastoral_id, nome }, f.id));
      this.editandoId = null;
      this.toast.success('Função renomeada.');
    });
  }

  confirmarExclusao() {
    const f = this.excluindo();
    if (!f) return;
    void this.executar(async () => {
      await firstValueFrom(this.api.excluirFuncao(f.id));
      this.excluindo.set(null);
      this.toast.success('Função excluída.');
    });
  }

  private definirMensagens(lista: MensagemModelo[]) {
    this.mensagens.set(lista);
    for (const m of lista) this.rascunhos[m.chave] = m.texto;
    if (!this.aberta || !lista.some((m) => m.chave === this.aberta))
      this.aberta = lista[0]?.chave ?? null;
  }
  alternar(m: MensagemModelo) {
    this.aberta = this.aberta === m.chave ? null : m.chave;
  }
  mudou(m: MensagemModelo) {
    return (this.rascunhos[m.chave] ?? '').trim() !== m.texto;
  }
  previa(m: MensagemModelo) {
    const nomes = new Set(m.variaveis.map((v) => v.nome));
    return (this.rascunhos[m.chave] ?? '').replace(/\{(\w+)\}/g, (todo, v: string) =>
      nomes.has(v) ? (this.exemplo[v] ?? todo) : todo,
    );
  }
  inserir(m: MensagemModelo, variavel: string, campo: HTMLTextAreaElement) {
    const atual = this.rascunhos[m.chave] ?? '';
    const ini = campo.selectionStart ?? atual.length;
    const fim = campo.selectionEnd ?? atual.length;
    const trecho = `{${variavel}}`;
    this.rascunhos[m.chave] = atual.slice(0, ini) + trecho + atual.slice(fim);
    setTimeout(() => {
      campo.focus();
      campo.setSelectionRange(ini + trecho.length, ini + trecho.length);
    });
  }
  private async gravarMensagem(acao: () => Promise<MensagemModelo>, aviso: string) {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      const nova = await acao();
      this.mensagens.update((l) => l.map((x) => (x.chave === nova.chave ? nova : x)));
      this.rascunhos[nova.chave] = nova.texto;
      this.toast.success(aviso);
    } catch (e) {
      const err = e as { error?: { detail?: string } };
      this.toast.error(err.error?.detail ?? 'Não foi possível salvar a mensagem.');
    } finally {
      this.busy.set(false);
    }
  }
  salvarMensagem(m: MensagemModelo) {
    void this.gravarMensagem(
      () => firstValueFrom(this.api.salvarMensagem(m.chave, this.rascunhos[m.chave].trim())),
      'Mensagem salva.',
    );
  }
  restaurarMensagem(m: MensagemModelo) {
    void this.gravarMensagem(
      () => firstValueFrom(this.api.restaurarMensagem(m.chave)),
      'Texto padrão restaurado.',
    );
  }
}
