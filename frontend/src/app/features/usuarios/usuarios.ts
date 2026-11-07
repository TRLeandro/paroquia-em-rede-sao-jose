import { DialogoComponent } from '../../shared/components/dialogo/dialogo';
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom, forkJoin } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { Concessao } from '../../core/auth/auth.models';
import { pode, primeiraRota } from '../../core/auth/permissions';
import {
  ACESSOS_API,
  CatalogoAcessos,
  Conta,
  Grupo,
  PreviaGrupo,
  ordenarPermissoes,
} from './acessos.api';
import { ToastService } from '../../shared/services/toast.service';
import { EditorPermissoesComponent } from './editor-permissoes';
@Component({
  selector: 'app-usuarios',
  imports: [FormsModule, EditorPermissoesComponent, DialogoComponent],
  templateUrl: './usuarios.html',
  styleUrl: './usuarios.css',
})
export class UsuariosComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(ACESSOS_API);
  private readonly router = inject(Router);
  readonly contas = signal<Conta[]>([]);
  readonly grupos = signal<Grupo[]>([]);
  readonly catalogo = signal<CatalogoAcessos | null>(null);
  readonly catalogoOrdenado = computed(() => ordenarPermissoes(this.catalogo()?.permissoes ?? []));
  readonly aba = signal<'usuarios' | 'grupos'>('usuarios');
  readonly busca = signal('');
  readonly buscaPermissoes = signal('');
  readonly contasFiltradas = computed(() =>
    this.contas().filter((c) => this.corresponde(c.nome_completo)),
  );
  usuariosDoModelo(id: number): number {
    return this.contas().filter((c) => c.ultimo_modelo_id === id).length;
  }
  readonly gruposFiltrados = computed(() => this.grupos().filter((g) => this.corresponde(g.nome)));
  private corresponde(nome: string): boolean {
    const normalizar = (valor: string) =>
      valor
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLocaleLowerCase('pt-BR');
    return normalizar(nome).includes(normalizar(this.busca().trim()));
  }
  iniciais(nome: string): string {
    const partes = nome.trim().split(/\s+/);
    return (
      (partes[0]?.[0] ?? '') + (partes.length > 1 ? (partes.at(-1)?.[0] ?? '') : '')
    ).toLocaleUpperCase('pt-BR');
  }
  readonly ocupado = signal(false);
  readonly erro = signal('');
  private readonly toast = inject(ToastService);
  readonly edicao = signal<{ tipo: 'usuarios' | 'grupos'; id?: number; version?: number } | null>(
    null,
  );
  readonly contaEmEdicao = computed(() =>
    this.edicao()?.tipo === 'usuarios'
      ? this.contas().find((c) => c.id === this.edicao()?.id)
      : undefined,
  );
  readonly grupoEmEdicao = computed(() =>
    this.edicao()?.tipo === 'grupos'
      ? this.grupos().find((g) => g.id === this.edicao()?.id)
      : undefined,
  );
  readonly nomeEmEdicao = computed(
    () => this.contaEmEdicao()?.nome_completo ?? this.grupoEmEdicao()?.nome ?? '',
  );
  readonly permissoes = signal<Concessao[]>([]);
  readonly confirmacao = signal<{
    titulo?: string;
    botao?: string;
    perigo?: boolean;
    texto: string;
    executar: () => Promise<void>;
  } | null>(null);
  readonly previa = signal<{ conta: Conta; grupo: number; dados: PreviaGrupo } | null>(null);
  nome = '';
  email = '';
  nascimento = '';
  telefone = '';
  pessoaId = 0;
  grupoId = 0;
  readonly podeGerir = computed(() => pode(this.auth.currentUser(), 'acessos.gerenciar'));
  /** Consulta sem gestão: vê contas, grupos e permissões, sem gravar nada. */
  readonly podeConsultar = computed(
    () => this.podeGerir() || pode(this.auth.currentUser(), 'acessos.consultar'),
  );
  nomePermissao(codigo: string) {
    return this.catalogo()?.permissoes.find((p) => p.codigo === codigo)?.nome ?? codigo;
  }
  alcanceNomeacao(item: { todas_pastorais: boolean; pastorais: number[] }) {
    if (item.todas_pastorais) return 'Todas as pastorais';
    if (!item.pastorais.length) return '';
    return item.pastorais
      .map((id) => this.catalogo()?.pastorais.find((p) => p.id === id)?.nome ?? String(id))
      .join(', ');
  }
  async ngOnInit() {
    await this.carregar();
  }
  async carregar() {
    await this.operar(async () => {
      const v = await firstValueFrom(
        forkJoin({
          contas: this.api.usuarios(),
          grupos: this.api.grupos(),
          catalogo: this.api.catalogo(),
        }),
      );
      this.contas.set(v.contas);
      this.grupos.set(v.grupos);
      this.catalogo.set(v.catalogo);
    });
  }
  private async operar(fn: () => Promise<void>) {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.erro.set('');
    try {
      await fn();
    } catch (e) {
      this.erro.set(
        e instanceof HttpErrorResponse
          ? (e.error?.detail ?? 'Não foi possível concluir. Tente novamente.')
          : 'Não foi possível concluir. Tente novamente.',
      );
      this.toast.error(String(this.erro()));
    } finally {
      this.ocupado.set(false);
    }
  }
  editar(tipo: 'usuarios' | 'grupos', item?: Conta | Grupo) {
    this.edicao.set({ tipo, id: item?.id, version: item?.version });
    this.buscaPermissoes.set('');
    this.nome = item && 'nome' in item ? item.nome : '';
    this.email = item && 'email' in item ? item.email : '';
    this.nascimento = '';
    this.telefone = '';
    this.pessoaId = 0;
    this.grupoId = 0;
    this.permissoes.set(structuredClone(item?.permissoes ?? []));
    this.erro.set('');
  }
  readonly novoUsuario = signal(false);
  readonly revisarNovo = signal(false);
  abrirNovo() {
    if (this.aba() === 'grupos') {
      this.editar('grupos');
      return;
    }
    this.nome = '';
    this.email = '';
    this.nascimento = '';
    this.telefone = '';
    this.pessoaId = 0;
    this.grupoId = 0;
    this.revisarNovo.set(false);
    this.novoUsuario.set(true);
  }
  async criarUsuario() {
    await this.operar(async () => {
      const conta = await firstValueFrom(
        this.api.salvarUsuario({
          email: this.email.trim(),
          ...(this.grupoId ? { grupo_id: Number(this.grupoId) } : {}),
          ...(this.pessoaId
            ? { pessoa_id: Number(this.pessoaId) }
            : {
                pessoa: {
                  nome_completo: this.nome.trim(),
                  data_nascimento: this.nascimento,
                  telefone: this.telefone.trim(),
                },
              }),
        }),
      );
      this.contas.update((v) => [...v, conta]);
      this.novoUsuario.set(false);
      this.revisarNovo.set(false);
      this.toast.success('Usuário criado.');
    });
  }
  readonly editarDados = signal(false);
  emailDados = '';
  nomeDados = '';
  nascimentoDados = '';
  telefoneDados = '';
  pessoaVersionDados = 0;
  async abrirDados() {
    const conta = this.contaEmEdicao();
    const grupo = this.grupoEmEdicao();
    if ((!conta && !grupo) || this.ocupado()) return;
    if (grupo) {
      this.nomeDados = grupo.nome;
      this.editarDados.set(true);
      return;
    }
    await this.operar(async () => {
      const atual = await firstValueFrom(this.api.usuario(conta!.id));
      this.contas.update((v) => v.map((c) => (c.id === atual.id ? atual : c)));
      this.edicao.update((e) => (e ? { ...e, version: atual.version } : e));
      this.emailDados = atual.email;
      this.nomeDados = atual.nome_completo;
      this.nascimentoDados = atual.data_nascimento ?? '';
      this.telefoneDados = atual.telefone ?? '';
      this.pessoaVersionDados = atual.pessoa_version ?? 0;
      this.editarDados.set(true);
    });
  }
  async salvarDados() {
    const conta = this.contaEmEdicao();
    const grupo = this.grupoEmEdicao();
    if (grupo) {
      await this.operar(async () => {
        const atual = await firstValueFrom(
          this.api.salvarGrupo({ version: grupo.version, nome: this.nomeDados.trim() }, grupo.id),
        );
        this.grupos.update((v) => v.map((g) => (g.id === atual.id ? atual : g)));
        this.nome = atual.nome;
        this.edicao.update((e) => (e ? { ...e, version: atual.version } : e));
        this.editarDados.set(false);
        this.toast.success('Nome do grupo atualizado.');
      });
      return;
    }
    if (!conta) return;
    await this.operar(async () => {
      const atual = await firstValueFrom(
        this.api.salvarUsuario(
          {
            version: conta.version,
            email: this.emailDados.trim(),
            pessoa_version: this.pessoaVersionDados,
            dados_pessoais: {
              nome_completo: this.nomeDados.trim(),
              data_nascimento: this.nascimentoDados,
              telefone: this.telefoneDados.trim(),
            },
          },
          conta.id,
        ),
      );
      this.contas.update((v) => v.map((c) => (c.id === atual.id ? atual : c)));
      this.email = atual.email;
      this.edicao.update((e) => (e ? { ...e, version: atual.version } : e));
      if (atual.id === this.auth.currentUser()?.id)
        await firstValueFrom(this.auth.atualizarIdentidade());
      this.editarDados.set(false);
      this.toast.success('Dados do usuário atualizados.');
    });
  }
  private perdeGestao() {
    return (
      this.edicao()?.tipo === 'usuarios' &&
      this.edicao()?.id === this.auth.currentUser()?.id &&
      !this.permissoes().some((p) => p.codigo === 'acessos.gerenciar' && p.permitido)
    );
  }
  async salvar(confirmado = false) {
    if (this.perdeGestao() && !confirmado) {
      this.confirmacao.set({
        texto:
          'Você perderá o acesso à gestão de usuários e grupos. Somente outro gestor ou a raiz poderá restaurá-lo.',
        executar: () => this.salvar(true),
      });
      return;
    }
    await this.operar(async () => {
      const e = this.edicao();
      if (!e) return;
      const body: Record<string, unknown> = { permissoes: this.permissoes(), version: e.version };
      if (e.tipo === 'grupos') {
        body['nome'] = this.nome;
        const g = await firstValueFrom(this.api.salvarGrupo(body, e.id));
        this.grupos.update((v) => [...v.filter((x) => x.id !== g.id), g]);
      } else {
        body['email'] = this.email;
        body['confirmar_perda_gestao'] = confirmado;
        if (!e.id) {
          if (this.pessoaId) body['pessoa_id'] = Number(this.pessoaId);
          else
            body['pessoa'] = {
              nome_completo: this.nome,
              data_nascimento: this.nascimento,
              telefone: this.telefone,
            };
        }
        const c = await firstValueFrom(this.api.salvarUsuario(body, e.id));
        this.contas.update((v) => [...v.filter((x) => x.id !== c.id), c]);
        if (c.id === this.auth.currentUser()?.id) {
          const u = await firstValueFrom(this.auth.atualizarIdentidade());
          if (!pode(u, 'acessos.consultar')) await this.router.navigateByUrl(primeiraRota(u));
        }
      }
      this.edicao.set(null);
      this.confirmacao.set(null);
      this.toast.success('Configuração salva.');
    });
  }
  atividade(c: Conta) {
    this.confirmacao.set({
      titulo: `${c.conta_ativa ? 'Desativar' : 'Reativar'} a conta de ${c.nome_completo}?`,
      botao: c.conta_ativa ? 'Desativar' : 'Reativar',
      perigo: c.conta_ativa,
      texto: 'O cadastro da pessoa será preservado.',
      executar: async () => {
        await this.operar(async () => {
          const atual = await firstValueFrom(this.api.atividade(c, !c.conta_ativa));
          this.contas.update((v) => v.map((x) => (x.id === c.id ? atual : x)));
          if (this.edicao()?.tipo === 'usuarios' && this.edicao()?.id === c.id) {
            this.edicao.update((e) => (e ? { ...e, version: atual.version } : e));
          }
          this.confirmacao.set(null);
        });
      },
    });
  }
  excluir(tipo: 'usuarios' | 'grupos', item: Conta | Grupo) {
    this.confirmacao.set({
      titulo:
        tipo === 'usuarios'
          ? `Excluir a conta de ${(item as Conta).nome_completo}?`
          : `Excluir o grupo ${(item as Grupo).nome}?`,
      botao: 'Excluir',
      perigo: true,
      texto:
        tipo === 'usuarios'
          ? 'O cadastro da pessoa e seu histórico serão preservados.'
          : 'As permissões já copiadas para usuários serão preservadas.',
      executar: async () => {
        await this.operar(async () => {
          await firstValueFrom(this.api.excluir(tipo, item.id, item.version));
          if (tipo === 'usuarios') this.contas.update((v) => v.filter((x) => x.id !== item.id));
          else this.grupos.update((v) => v.filter((x) => x.id !== item.id));
          if (this.edicao()?.tipo === tipo && this.edicao()?.id === item.id) this.edicao.set(null);
          this.confirmacao.set(null);
        });
      },
    });
  }
  async aplicar() {
    const e = this.edicao();
    const conta = this.contas().find((c) => c.id === e?.id);
    if (!conta || !this.grupoId) return;
    await this.operar(async () => {
      const dados = (await firstValueFrom(
        this.api.aplicar(conta.id, Number(this.grupoId)),
      )) as PreviaGrupo;
      this.previa.set({ conta, grupo: Number(this.grupoId), dados });
    });
  }
  async confirmarAplicacao(confirmado = false) {
    const p = this.previa();
    if (!p) return;
    const perde =
      p.conta.id === this.auth.currentUser()?.id &&
      !p.dados.depois.some((x) => x.codigo === 'acessos.gerenciar' && x.permitido);
    if (perde && !confirmado) {
      this.confirmacao.set({
        texto: 'Aplicar este modelo retirará seu acesso à gestão. Deseja continuar?',
        executar: () => this.confirmarAplicacao(true),
      });
      return;
    }
    await this.operar(async () => {
      const c = (await firstValueFrom(
        this.api.aplicar(p.conta.id, p.grupo, p.dados.previa, confirmado),
      )) as Conta;
      this.contas.update((v) => v.map((x) => (x.id === c.id ? c : x)));
      this.permissoes.set(structuredClone(c.permissoes));
      this.edicao.set({ tipo: 'usuarios', id: c.id, version: c.version });
      this.previa.set(null);
      this.confirmacao.set(null);
      this.toast.success('Modelo aplicado. Ajustes posteriores são independentes.');
      if (c.id === this.auth.currentUser()?.id) {
        const u = await firstValueFrom(this.auth.atualizarIdentidade());
        if (!pode(u, 'acessos.consultar')) await this.router.navigateByUrl(primeiraRota(u));
      }
    });
  }
  resumo(lista: Concessao[], codigo: string) {
    const c = lista.find((x) => x.codigo === codigo);
    if (!c?.permitido) return 'Negar';
    const p = this.catalogo()?.permissoes.find((x) => x.codigo === codigo);
    if (p?.alcance === 'GLOBAL') return 'Permitir: Todas as pastorais (ação global)';
    if (p?.alcance === 'SEM_PASTORAL') return 'Permitir: não se aplica';
    return (
      'Permitir: ' +
      (c.todas_pastorais
        ? 'Todas as pastorais'
        : c.pastorais
            .map((id) => this.catalogo()?.pastorais.find((x) => x.id === id)?.nome ?? id)
            .join(', '))
    );
  }
}
