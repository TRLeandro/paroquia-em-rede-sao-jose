import { inject, Injectable } from '@angular/core';
import { defer, firstValueFrom } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { MockAuthApi, mockError } from '../../core/auth/mock-auth.api';
import { pode } from '../../core/auth/permissions';
import { MockCalendarioApi } from '../../core/services/mock-calendario-api';
import { MockMembroBackend } from '../../core/services/mock-membro.backend';
import { MockCoordenacoesStore } from '../../core/auth/mock-coordenacoes.store';
import {
  CoordenacoesApi,
  DadosCoordenacoes,
  EscolhaCoordenacao,
  PreviaCoordenacao,
} from './coordenacoes.api';

@Injectable({ providedIn: 'root' })
export class MockCoordenacoesApi implements CoordenacoesApi {
  private readonly auth = inject(AuthService);
  private readonly banco = inject(MockAuthApi);
  private readonly store = inject(MockCoordenacoesStore);
  private readonly calendario = inject(MockCalendarioApi);
  private readonly membros = inject(MockMembroBackend);
  private proximo = 2000;
  private previas = new Map<
    string,
    {
      assinatura: string;
      escolha: EscolhaCoordenacao;
      permissoes: PreviaCoordenacao['permissoes'];
      nome: string;
      modelo_nome: string;
    }
  >();
  private admin() {
    return pode(this.auth.currentUser(), 'acessos.gerenciar');
  }
  private exigir(_pastoral?: number | null) {
    if (!this.admin() && !pode(this.auth.currentUser(), 'coordenacoes.gerenciar'))
      mockError(403, 'Sem permissão para gerenciar usuários nesta pastoral.');
  }
  private validarModelo(id: number, _pastoral?: number | null) {
    const grupo = this.store.modelos.find((g) => g.id === id);
    if (!grupo) return mockError(404, 'Modelo inexistente.');
    if (
      grupo.permissoes.some(
        (c) => c.permitido && ['acessos.gerenciar', 'coordenacoes.gerenciar'].includes(c.codigo),
      )
    )
      mockError(
        400,
        'O modelo não pode conceder gestão de acessos nem gestão de usuários em Membros.',
      );
    const permissoes = structuredClone(grupo.permissoes.filter((c) => c.permitido));
    return { grupo, permissoes };
  }
  carregar() {
    return defer(async () => {
      this.exigir();
      const pastorais = this.calendario.catalogoPastorais();
      const membros = this.membros.pessoasParaAcesso();
      const pessoas: DadosCoordenacoes['pessoas'] = membros
        .filter((m) => m.ativo && !m.anonimizado && m.status_aprovacao === 'APROVADO')
        .flatMap((m) => {
          const u = this.banco.pessoas.find((p) => p.id === m.id)?.usuario;
          return u?.raiz
            ? []
            : [
                {
                  id: m.id,
                  nome: m.nome,
                  pastoral_id: m.pastoral_id,
                  tem_conta: !!u,
                  conta_ativa: u?.conta_ativa ?? null,
                },
              ];
        });
      for (const p of this.banco.pessoas)
        if (p.ativo && !p.usuario?.raiz && !membros.some((m) => m.id === p.id)) {
          pessoas.push({
            id: p.id,
            nome: p.nome_completo,
            pastoral_id: null,
            tem_conta: !!p.usuario,
            conta_ativa: p.usuario?.conta_ativa ?? null,
          });
        }
      return structuredClone({
        pode_configurar: this.admin(),
        pastorais,
        configuracoes: this.store.politicas
          .filter((p) => p.pastoral_id === null)
          .map((p) => ({
            ...p,
            modelos: p.modelos.flatMap((m) => {
              const atual = this.store.modelos.find((g) => g.id === m.id);
              return atual ? [{ id: atual.id, nome: atual.nome }] : [];
            }),
          })),
        pessoas,
        nomeacoes: this.store.nomeacoes.map(({ permissoes: _, ...n }) => n),
      } satisfies DadosCoordenacoes);
    });
  }
  configurar(pastoral: number | null, grupos: number[], version: number) {
    return defer(async () => {
      if (!this.admin()) mockError(403, 'Somente o administrador configura os modelos.');
      if (pastoral !== null) mockError(400, 'A configuração agora é única. Recarregue a tela.');
      grupos.forEach((id) => this.validarModelo(id, pastoral));
      const atual = this.store.politicas.find((p) => p.pastoral_id === pastoral);
      if ((atual?.version ?? 0) !== version) mockError(409, 'Configuração alterada. Recarregue.');
      const nova = {
        pastoral_id: pastoral,
        version: atual ? atual.version + 1 : 1,
        modelos: grupos.map((id) => {
          const g = this.store.modelos.find((g) => g.id === id)!;
          return { id: g.id, nome: g.nome };
        }),
      };
      this.store.politicas = [
        ...this.store.politicas.filter((p) => p.pastoral_id !== pastoral),
        nova,
      ];
      return nova;
    });
  }
  private async preparar(e: EscolhaCoordenacao) {
    this.exigir();
    if (e.pastoral_id != null) mockError(400, 'Recarregue o fluxo de modelos.');
    const d = await firstValueFrom(this.carregar());
    const origens = [e.membro_id != null, e.pessoa_id != null, e.pessoa != null].filter(
      Boolean,
    ).length;
    if (origens !== 1) mockError(400, 'Selecione uma pessoa ou cadastre uma nova.');
    const id = e.pessoa_id ?? e.membro_id;
    const nova = e.pessoa;
    if (
      nova &&
      (!nova.nome_completo.trim() ||
        nova.nome_completo.trim().length > 150 ||
        !/^\d{4}-\d{2}-\d{2}$/.test(nova.data_nascimento) ||
        Number.isNaN(Date.parse(nova.data_nascimento)) ||
        new Date(nova.data_nascimento) > new Date())
    )
      mockError(400, 'Informe nome e nascimento válidos.');
    const m = nova
      ? {
          id: 0,
          nome: nova.nome_completo.trim(),
          pastoral_id: null,
          tem_conta: false,
          conta_ativa: null,
        }
      : d.pessoas.find((m) => m.id === id && (e.membro_id == null || m.pastoral_id !== null));
    if (!m) return mockError(404, 'Pessoa indisponível.');
    const politica = this.store.politicas.find((p) => p.pastoral_id === null);
    if (!politica?.modelos.some((g) => g.id === e.grupo_id))
      mockError(403, 'Modelo não autorizado.');
    const { grupo, permissoes } = this.validarModelo(e.grupo_id, e.pastoral_id);
    const u = this.banco.pessoas.find((p) => p.id === m.id)?.usuario;
    if (u && (u.raiz || !u.conta_ativa)) mockError(403, 'Conta indisponível.');
    if (u && u.id === this.auth.currentUser()?.id)
      mockError(403, 'Você não pode conceder acesso a si mesmo por esta tela.');
    const email = (e.email ?? '').trim().toLowerCase();
    if (u && email && email !== u.email) mockError(400, 'Esta tela não altera e-mail.');
    if (
      !u &&
      (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ||
        this.banco.pessoas.some((p) => p.usuario?.email === email))
    )
      mockError(400, 'Informe um e-mail válido e disponível.');
    if (
      e.nomeacao_id &&
      !this.store.nomeacoes.some((n) => n.id === e.nomeacao_id && n.pessoa_id === m.id)
    )
      mockError(404, 'Concessão indisponível.');
    const assinatura = JSON.stringify({
      operador: this.auth.currentUser()?.id,
      m,
      politica,
      grupo,
      u,
      n: this.store.nomeacoes.filter((n) => n.pessoa_id === m.id),
      nova: e.pessoa ?? null,
      email,
    });
    return { m, u, grupo, permissoes, assinatura };
  }
  previa(e: EscolhaCoordenacao) {
    return defer(async () => {
      const p = await this.preparar(e);
      const chave = String(this.proximo++);
      this.previas.set(chave, {
        assinatura: p.assinatura,
        escolha: structuredClone(e),
        permissoes: p.permissoes,
        nome: p.m.nome,
        modelo_nome: p.grupo.nome,
      });
      return {
        previa: chave,
        nome: p.m.nome,
        modelo_nome: p.grupo.nome,
        cria_conta: !p.u,
        permissoes: p.permissoes,
      };
    });
  }
  nomear(e: EscolhaCoordenacao) {
    return defer(async () => {
      const p = await this.preparar(e);
      const anterior = this.previas.get(e.previa ?? '');
      if (!anterior || anterior.assinatura !== p.assinatura)
        mockError(409, 'Gere uma nova prévia.');
      const pessoaId = p.m.id || this.proximo++;
      let pessoa = this.banco.pessoas.find((x) => x.id === pessoaId);
      if (!pessoa) {
        pessoa = { id: pessoaId, nome_completo: p.m.nome, ativo: true, usuario: null };
        this.banco.pessoas.push(pessoa);
      }
      if (!pessoa.usuario)
        pessoa.usuario = {
          id: this.proximo++,
          pessoa_id: pessoaId,
          nome_completo: p.m.nome,
          email: e.email!.trim().toLowerCase(),
          raiz: false,
          conta_ativa: true,
          permissoes: [],
          precisa_aceitar_lgpd: true,
        };
      const u = pessoa.usuario;
      if (!this.store.bases.has(u.id)) this.store.bases.set(u.id, structuredClone(u.permissoes));
      const n = this.store.nomeacoes.find(
        (n) =>
          n.usuario_id === u.id &&
          (e.nomeacao_id ? n.id === e.nomeacao_id : n.pastoral_id === null),
      );
      const nomeacao = {
        id: n?.id ?? this.proximo++,
        version: n ? n.version + 1 : 0,
        usuario_id: u.id,
        pessoa_id: pessoaId,
        membro_id: pessoaId,
        nome: p.m.nome,
        pastoral_id: n?.pastoral_id ?? null,
        modelo_nome: p.grupo.nome,
        permissoes: structuredClone(p.permissoes),
      };
      this.store.nomeacoes = [
        ...this.store.nomeacoes.filter((x) => x.id !== nomeacao.id),
        nomeacao,
      ];
      u.permissoes = this.store.efetivas(u.id, this.store.bases.get(u.id)!);
      this.previas.delete(e.previa!);
      return {};
    });
  }
  retirar(id: number, version: number) {
    return defer(async () => {
      const n = this.store.nomeacoes.find((n) => n.id === id);
      if (!n) return mockError(404, 'Nomeação inexistente.');
      this.exigir(n.pastoral_id);
      if (n.usuario_id === this.auth.currentUser()?.id)
        mockError(403, 'Você não pode retirar o próprio acesso por esta tela.');
      if (n.version !== version) mockError(409, 'Nomeação alterada. Recarregue.');
      this.store.nomeacoes = this.store.nomeacoes.filter((n) => n.id !== id);
      const u = this.banco.pessoas.find((p) => p.usuario?.id === n.usuario_id)?.usuario;
      if (u) u.permissoes = this.store.efetivas(u.id, this.store.bases.get(u.id) ?? []);
      return {};
    });
  }
}
