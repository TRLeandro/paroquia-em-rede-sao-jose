import { MockMembroBackend } from '../../core/services/mock-membro.backend';
import { MockCoordenacoesStore } from '../../core/auth/mock-coordenacoes.store';
import { MockCalendarioApi } from '../../core/services/mock-calendario-api';
import { Injectable, inject } from '@angular/core';
import { defer } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { MockAuthApi, mockError } from '../../core/auth/mock-auth.api';
import { CATALOGO_ACESSOS } from '../../core/auth/catalogo-acessos';
import { Concessao } from '../../core/auth/auth.models';
import { pode } from '../../core/auth/permissions';
import { AcessosApi, Conta, Grupo, PreviaGrupo } from './acessos.api';
@Injectable({ providedIn: 'root' })
export class MockAcessosApi implements AcessosApi {
  private readonly auth = inject(AuthService);
  private readonly calendario = inject(MockCalendarioApi);
  private get pastorais() {
    return this.calendario.catalogoPastorais();
  }
  private readonly banco = inject(MockAuthApi);
  private readonly coordenacoes = inject(MockCoordenacoesStore);
  private get modelos() {
    return this.coordenacoes.modelos;
  }
  private set modelos(valor: Grupo[]) {
    this.coordenacoes.modelos = valor;
  }
  private readonly membros = inject(MockMembroBackend);
  private pessoais = new Map<
    number,
    { data_nascimento: string; telefone: string; pessoa_version: number }
  >();
  private proximo = 1000;
  private versoes = new Map<number, number>();
  private ultimos = new Map<number, string>();
  private ultimosIds = new Map<number, number>();
  private previas = new Map<
    string,
    { id: number; grupo: number; version: number; grupoVersion: number; depois: Concessao[] }
  >();
  private executar<T>(fn: () => T, codigo = 'acessos.gerenciar') {
    return defer(async () => {
      if (!pode(this.auth.currentUser(), codigo)) mockError(403, 'Sem permissão de gestão.');
      return structuredClone(fn());
    });
  }
  private conta(id: number) {
    const p = this.banco.pessoas.find((p) => p.usuario?.id === id && !p.usuario.raiz);
    if (!p?.usuario) return mockError(404, 'Conta não encontrada.');
    return p;
  }
  private dados(id: number): Conta {
    const p = this.conta(id),
      u = p.usuario!;
    return {
      id: u.id,
      pessoa_id: p.id,
      nome_completo: p.nome_completo,
      email: u.email,
      conta_ativa: u.conta_ativa,
      version: this.versoes.get(id) ?? 0,
      permissoes: this.coordenacoes.bases.get(id) ?? u.permissoes,
      coordenacoes: this.coordenacoes.nomeacoes
        .filter((n) => n.usuario_id === id)
        .map((n) => ({ id: n.id, pastoral_id: n.pastoral_id, modelo_nome: n.modelo_nome })),
      ultimo_modelo_id: this.ultimosIds.get(id) ?? null,
      ultimo_modelo_nome: this.ultimos.get(id),
    };
  }
  private conferir(id: number, version: unknown) {
    if (version !== (this.versoes.get(id) ?? 0)) mockError(409, 'Registro alterado; recarregue.');
  }
  private validar(raw: unknown): Concessao[] {
    if (!Array.isArray(raw)) return mockError(400, 'Permissões inválidas.');
    const result = structuredClone(raw) as Concessao[];
    const vistos = new Set<string>();
    for (const p of result) {
      const c = CATALOGO_ACESSOS.find((c) => c.codigo === p.codigo);
      if (
        !c ||
        vistos.has(p.codigo) ||
        typeof p.permitido !== 'boolean' ||
        typeof p.todas_pastorais !== 'boolean' ||
        !Array.isArray(p.pastorais)
      )
        mockError(400, 'Permissão inválida.');
      vistos.add(p.codigo);
      if (p.pastorais.some((id) => !this.pastorais.some((pa) => pa.id === id)))
        mockError(400, 'Pastoral inválida.');
      if (c.alcance === 'POR_PASTORAL' && p.permitido && !p.todas_pastorais && !p.pastorais.length)
        mockError(400, 'Selecione as pastorais obrigatórias.');
      if (c.alcance !== 'POR_PASTORAL' && (p.todas_pastorais || p.pastorais.length))
        mockError(400, 'Alcance incompatível.');
    }
    for (const p of result.filter((p) => p.permitido)) {
      const c = CATALOGO_ACESSOS.find((c) => c.codigo === p.codigo)!;
      for (const d of c.dependencias) {
        const dep = result.find((p) => p.codigo === d);
        if (!dep?.permitido) mockError(400, 'Consulta dependente não concedida.');
        const di = CATALOGO_ACESSOS.find((x) => x.codigo === d)!;
        if (
          di.alcance === 'POR_PASTORAL' &&
          !dep.todas_pastorais &&
          (c.alcance !== 'POR_PASTORAL' ||
            p.todas_pastorais ||
            p.pastorais.some((id) => !dep.pastorais.includes(id)))
        )
          mockError(400, 'Consulta dependente não cobre o alcance.');
      }
    }
    return result;
  }
  catalogo() {
    return this.executar(
      () => ({
        permissoes: structuredClone(CATALOGO_ACESSOS).map((p) => ({
          ...p,
          dependencias: [...p.dependencias],
        })),
        pastorais: structuredClone(this.pastorais),
        pessoas: this.banco.pessoas
          .filter((p) => !p.usuario)
          .map((p) => ({ id: p.id, nome_completo: p.nome_completo })),
      }),
      'acessos.consultar',
    );
  }
  usuarios() {
    return this.executar(
      () =>
        this.banco.pessoas
          .filter((p) => p.usuario && !p.usuario.raiz)
          .map((p) => this.dados(p.usuario!.id)),
      'acessos.consultar',
    );
  }
  grupos() {
    return this.executar(() => this.modelos, 'acessos.consultar');
  }
  usuario(id: number) {
    return this.executar(
      () => ({
        ...this.dados(id),
        ...(this.pessoais.get(id) ?? {
          data_nascimento:
            this.membros.dadosPessoaisParaAcesso(this.conta(id).id)?.data_nascimento ??
            '1980-01-01',
          telefone: this.membros.dadosPessoaisParaAcesso(this.conta(id).id)?.telefone ?? '',
          pessoa_version: 0,
        }),
      }),
      'acessos.consultar',
    );
  }
  salvarUsuario(body: Record<string, unknown>, id?: number) {
    return this.executar(() => {
      const email = String(body['email'] ?? (id ? this.dados(id).email : ''))
        .trim()
        .toLowerCase();
      if (
        !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ||
        this.banco.pessoas.some((p) => p.usuario?.email === email && p.usuario.id !== id)
      )
        mockError(400, 'E-mail inválido ou em uso.');
      const grupo = body['grupo_id']
        ? this.modelos.find((g) => g.id === Number(body['grupo_id']))
        : undefined;
      if (body['grupo_id'] && (!grupo || id || 'permissoes' in body))
        mockError(400, 'Modelo inválido para esta operação.');
      const permissoes = this.validar(
        grupo?.permissoes ?? body['permissoes'] ?? (id ? this.dados(id).permissoes : []),
      );
      if (id) {
        const p = this.conta(id);
        this.conferir(id, body['version']);
        if (
          id === this.auth.currentUser()?.id &&
          !permissoes.some((p) => p.codigo === 'acessos.gerenciar' && p.permitido) &&
          body['confirmar_perda_gestao'] !== true
        )
          mockError(400, 'Confirme a perda da gestão.');
        if (body['dados_pessoais']) {
          const d = body['dados_pessoais'] as {
            nome_completo: string;
            data_nascimento: string;
            telefone: string;
          };
          const atual = this.pessoais.get(id) ?? {
            data_nascimento: '1980-01-01',
            telefone: '',
            pessoa_version: 0,
          };
          if (body['pessoa_version'] !== atual.pessoa_version)
            mockError(409, 'Dados pessoais alterados; recarregue.');
          if (
            !d.nome_completo?.trim() ||
            !/^\d{4}-\d{2}-\d{2}$/.test(d.data_nascimento) ||
            d.data_nascimento > new Date().toISOString().slice(0, 10)
          )
            mockError(400, 'Confira nome e nascimento.');
          this.membros.alterarDadosPessoaisParaAcesso(p.id, d);
          p.nome_completo = d.nome_completo.trim();
          p.usuario!.nome_completo = p.nome_completo;
          this.pessoais.set(id, { ...d, pessoa_version: atual.pessoa_version + 1 });
          Object.assign(p, {
            data_nascimento: d.data_nascimento,
            telefone: d.telefone,
            version: atual.pessoa_version + 1,
          });
        }
        p.usuario!.email = email;
        if (this.coordenacoes.bases.has(id))
          this.coordenacoes.bases.set(id, structuredClone(permissoes));
        p.usuario!.permissoes = this.coordenacoes.efetivas(id, permissoes);
        this.versoes.set(id, (this.versoes.get(id) ?? 0) + 1);
        return { ...this.dados(id), ...this.pessoais.get(id) };
      }
      let p = this.banco.pessoas.find((p) => p.id === body['pessoa_id'] && !p.usuario);
      if (body['pessoa_id'] && !p) mockError(400, 'Pessoa indisponível.');
      if (!p) {
        const nova = body['pessoa'] as { nome_completo?: string; data_nascimento?: string };
        if (!nova?.nome_completo?.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(nova.data_nascimento ?? ''))
          mockError(400, 'Informe nome e nascimento da Pessoa.');
        p = {
          id: this.proximo++,
          nome_completo: nova.nome_completo!.trim(),
          ativo: true,
          usuario: null,
        };
        this.banco.pessoas.push(p);
      }
      const novo = this.proximo++;
      const dadosPessoa = body['pessoa'] as
        { data_nascimento?: string; telefone?: string } | undefined;
      this.pessoais.set(novo, {
        data_nascimento: dadosPessoa?.data_nascimento ?? p.data_nascimento ?? '1980-01-01',
        telefone: dadosPessoa?.telefone ?? p.telefone ?? '',
        pessoa_version: p.version ?? 0,
      });
      Object.assign(p, {
        data_nascimento: this.pessoais.get(novo)!.data_nascimento,
        telefone: this.pessoais.get(novo)!.telefone,
        version: this.pessoais.get(novo)!.pessoa_version,
      });
      p.usuario = {
        id: novo,
        pessoa_id: p.id,
        nome_completo: p.nome_completo,
        email,
        raiz: false,
        conta_ativa: true,
        permissoes,
      };
      if (grupo) {
        this.ultimos.set(novo, grupo.nome);
        this.ultimosIds.set(novo, grupo.id);
      }
      return this.dados(novo);
    });
  }
  salvarGrupo(body: Record<string, unknown>, id?: number) {
    return this.executar(() => {
      const nome = String(body['nome'] ?? '').trim();
      if (
        !nome ||
        nome.length > 100 ||
        this.modelos.some(
          (g) => g.id !== id && g.nome.toLocaleLowerCase() === nome.toLocaleLowerCase(),
        )
      )
        mockError(400, 'Nome inválido ou repetido.');
      const permissoes = this.validar(
        body['permissoes'] ?? this.modelos.find((g) => g.id === id)?.permissoes ?? [],
      );
      let g = this.modelos.find((g) => g.id === id);
      if (id && !g) mockError(404, 'Modelo não encontrado.');
      if (g) {
        if (g.version !== body['version']) mockError(409, 'Modelo alterado; recarregue.');
        g.nome = nome;
        g.permissoes = permissoes;
        g.version++;
      } else {
        g = { id: this.proximo++, nome, version: 0, permissoes };
        this.modelos.push(g);
      }
      return g;
    });
  }
  atividade(conta: Conta, ativo: boolean) {
    return this.executar(() => {
      const p = this.conta(conta.id);
      if (!ativo && conta.id === this.auth.currentUser()?.id)
        mockError(403, 'Não desative sua própria conta.');
      this.conferir(conta.id, conta.version);
      p.usuario!.conta_ativa = ativo;
      this.versoes.set(conta.id, conta.version + 1);
      return this.dados(conta.id);
    });
  }
  excluir(tipo: 'usuarios' | 'grupos', id: number, version: number) {
    return this.executar(() => {
      if (tipo === 'usuarios') {
        const p = this.conta(id);
        if (id === this.auth.currentUser()?.id) mockError(403, 'Não exclua sua própria conta.');
        this.conferir(id, version);
        p.usuario = null;
        this.coordenacoes.nomeacoes = this.coordenacoes.nomeacoes.filter(
          (n) => n.usuario_id !== id,
        );
        this.coordenacoes.bases.delete(id);
      } else {
        const g = this.modelos.find((g) => g.id === id);
        if (!g) mockError(404, 'Modelo não encontrado.');
        if (g.version !== version) mockError(409, 'Modelo alterado.');
        this.modelos = this.modelos.filter((g) => g.id !== id);
        for (const [conta, grupo] of this.ultimosIds)
          if (grupo === id) this.ultimosIds.delete(conta);
      }
      return null;
    });
  }
  aplicar(id: number, grupo: number, previa?: string, confirmar = false) {
    return this.executar<PreviaGrupo | Conta>(() => {
      const p = this.conta(id);
      const g = this.modelos.find((g) => g.id === grupo);
      if (!g) mockError(404, 'Modelo não encontrado.');
      const version = this.versoes.get(id) ?? 0;
      if (!previa) {
        const token = String(this.proximo++);
        this.previas.set(token, {
          id,
          grupo,
          version,
          grupoVersion: g.version,
          depois: structuredClone(g.permissoes),
        });
        return {
          antes: this.dados(id).permissoes,
          depois: g.permissoes,
          grupo_nome: g.nome,
          previa: token,
        };
      }
      const anterior = this.previas.get(previa);
      if (
        !anterior ||
        anterior.id !== id ||
        anterior.grupo !== grupo ||
        anterior.version !== version ||
        anterior.grupoVersion !== g.version
      )
        mockError(409, 'Prévia desatualizada; gere novamente.');
      if (
        id === this.auth.currentUser()?.id &&
        !g.permissoes.some((p) => p.codigo === 'acessos.gerenciar' && p.permitido) &&
        !confirmar
      )
        mockError(400, 'Confirme a perda da gestão.');
      const diretas = this.validar(g.permissoes);
      if (this.coordenacoes.bases.has(id))
        this.coordenacoes.bases.set(id, structuredClone(diretas));
      p.usuario!.permissoes = this.coordenacoes.efetivas(id, diretas);
      this.versoes.set(id, version + 1);
      this.ultimos.set(id, g.nome);
      this.ultimosIds.set(id, g.id);
      return this.dados(id);
    });
  }
}
