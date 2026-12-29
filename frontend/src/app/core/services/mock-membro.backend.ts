import { inject, Injectable } from '@angular/core';
import { defer, map, of } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { hasRole, MANAGER_ROLES, pode } from '../auth/permissions';
import { MockAuthApi, mockError } from '../auth/mock-auth.api';
import { pastorais } from '../auth/mock-data';
import {
  EnviarAvisoPayload,
  MembroDetalhe,
  MembroEscrita,
  MembroResumo,
} from '../models/membro.model';
import { MembroBackend } from './membro-backend';
import { idade, nascimentoISO } from './membro-data';

// Fixtures fictícias, importadas somente pelo provider explícito de mock/testes.
export function membrosMock(): MembroDetalhe[] {
  return [
    {
      id: 1,
      nome: 'Voluntário Aprovado',
      data_nascimento: '2000-01-01',
      telefone: '63999990001',
      status_aprovacao: 'APROVADO' as const,
      ativo: true,
    },
    {
      id: 2,
      nome: 'Beatrice Teste',
      data_nascimento: '2015-05-03',
      telefone: '',
      status_aprovacao: 'PENDENTE' as const,
      ativo: true,
    },
    {
      id: 3,
      nome: 'Pedro Teste',
      data_nascimento: '2016-08-22',
      telefone: '',
      status_aprovacao: 'PENDENTE' as const,
      ativo: true,
    },
    {
      id: 4,
      nome: 'Voluntário Inativo',
      data_nascimento: '2000-01-01',
      telefone: '63999990004',
      status_aprovacao: 'APROVADO' as const,
      ativo: false,
    },
    {
      id: 5,
      nome: 'Voluntário Outra Pastoral',
      data_nascimento: '2000-01-01',
      telefone: '63999990005',
      status_aprovacao: 'PENDENTE' as const,
      ativo: true,
    },
  ].map((m) => ({
    ...m,
    pastoral_id: m.id === 5 ? 2 : 1,
    pastoral: {
      id: m.id === 5 ? 2 : 1,
      nome: pastorais.find((p) => p.id === (m.id === 5 ? 2 : 1))!.nome,
    },
    responsavel:
      (idade(m.data_nascimento) ?? 18) < 18
        ? { nome: 'Responsável Teste', telefone: '63999990100', data_nascimento: '1980-01-01' }
        : null,
    data_consentimento_lgpd: null,
  }));
}
export function resumoMembro(m: MembroDetalhe): MembroResumo {
  return {
    id: m.id,
    nome: m.nome,
    idade: idade(m.data_nascimento),
    telefone: m.telefone ?? '',
    pastoral: m.pastoral.nome,
    status_aprovacao: m.status_aprovacao!,
    ativo: m.ativo!,
    responsavel: m.responsavel
      ? { nome: m.responsavel.nome, telefone: m.responsavel.telefone }
      : null,
  };
}
@Injectable({ providedIn: 'root' })
export class MockMembroBackend implements MembroBackend {
  private readonly auth = inject(AuthService);
  private readonly banco = inject(MockAuthApi);
  pessoasDisponiveis() {
    return defer(() => {
      this.authorize('membros.cadastrar');
      this.authorize('acessos.gerenciar');
      return of(
        this.banco.pessoas
          .filter((p) => p.ativo && !p.usuario?.raiz && !this.membros.some((m) => m.id === p.id))
          .map((p) => ({ id: p.id, nome_completo: p.nome_completo })),
      );
    });
  }
  pessoaDisponivel(id: number) {
    return this.pessoasDisponiveis().pipe(
      map((ps) => {
        if (!ps.some((p) => p.id === id)) return mockError(404, 'Pessoa indisponível.');
        const p = this.banco.pessoas.find((p) => p.id === id)!;
        return {
          id: p.id,
          nome_completo: p.nome_completo,
          data_nascimento: p.data_nascimento ?? '1980-01-01',
          telefone: p.telefone ?? '',
          version: p.version ?? 0,
        };
      }),
    );
  }
  private membros = membrosMock();
  dadosPessoaisParaAcesso(id: number) {
    this.authorize('acessos.gerenciar');
    const m = this.membros.find((m) => m.id === id);
    return m ? { data_nascimento: m.data_nascimento ?? '', telefone: m.telefone ?? '' } : null;
  }
  alterarDadosPessoaisParaAcesso(
    id: number,
    d: { nome_completo: string; data_nascimento: string; telefone: string },
  ) {
    this.authorize('acessos.gerenciar');
    const m = this.membros.find((m) => m.id === id);
    if (!m) return;
    const novos = {
      ...m,
      nome: d.nome_completo,
      data_nascimento: d.data_nascimento,
      telefone: d.telefone,
    };
    this.validate(novos);
    Object.assign(m, novos);
  }
  pessoasParaAcesso() {
    return this.membros.map((m) => ({
      id: m.id,
      nome: m.nome,
      pastoral_id: m.pastoral_id,
      ativo: m.ativo,
      anonimizado: m.anonimizado,
      status_aprovacao: m.status_aprovacao,
    }));
  }
  private authorize(codigo = 'membros.consultar') {
    const user = this.auth.currentUser();
    if (!pode(user, codigo)) mockError(403, 'Sem permissão.');
    return user!;
  }
  private canRead(m: MembroDetalhe) {
    const user = this.authorize();
    return pode(user, 'membros.consultar', m.pastoral_id);
  }
  private find(id: number) {
    const m = this.membros.find((m) => m.id === id);
    if (!m) return mockError(404, 'Membro não encontrado.');
    if (!this.canRead(m)) return mockError(403, 'Sem permissão para esta pastoral.');
    return m;
  }
  private canWrite(pastoral: number, codigo = 'membros.editar') {
    const user = this.authorize();
    if (!pode(user, codigo, pastoral))
      mockError(403, 'Sem permissão para cadastrar/editar nesta pastoral.');
  }
  private validate(d: MembroEscrita) {
    if (!d.nome.trim() || !nascimentoISO(d.data_nascimento)) mockError(400, 'Dados inválidos.');
    if (!pastorais.some((p) => p.id === d.pastoral_id)) mockError(400, 'Pastoral inválida.');
    if (idade(d.data_nascimento)! < 18) {
      if (!d.responsavel) mockError(400, 'Responsável obrigatório.');
    } else if (!d.telefone?.trim()) mockError(400, 'Telefone obrigatório.');
    if (
      d.responsavel &&
      (!d.responsavel.nome.trim() ||
        !d.responsavel.telefone.trim() ||
        !nascimentoISO(d.responsavel.data_nascimento))
    )
      mockError(400, 'Responsável incompleto.');
  }
  enviarAviso(id: number, payload: EnviarAvisoPayload) {
    return defer(() => {
      const m = this.find(id);
      this.canWrite(m.pastoral_id, 'membros.enviar_aviso');
      if (!payload.mensagem.trim()) mockError(400, 'Mensagem obrigatória.');
      const menor = (idade(m.data_nascimento) ?? 18) < 18;
      const telefone = menor ? m.responsavel?.telefone : m.telefone;
      if (!telefone) mockError(400, 'Sem telefone cadastrado.');
      if (this.auth.currentUser()?.whatsapp_modo === 'manual') {
        const digitos = telefone!.replace(/\D/g, '');
        const numero = digitos.length === 10 || digitos.length === 11 ? `55${digitos}` : digitos;
        return of({
          status: 'MANUAL',
          destinatario: telefone!,
          enviado_para_responsavel: menor,
          wa_url: `https://wa.me/${numero}?text=${encodeURIComponent(payload.mensagem.trim())}`,
        });
      }
      return of({ status: 'ENVIADO', destinatario: telefone!, enviado_para_responsavel: menor });
    });
  }
  listar() {
    return defer(() => {
      this.authorize();
      return of(structuredClone(this.membros.filter((m) => this.canRead(m)).map(resumoMembro)));
    });
  }
  obter(id: number) {
    return defer(() => of(structuredClone(this.find(id))));
  }
  cadastrar(d: MembroEscrita) {
    return defer(() => {
      this.canWrite(d.pastoral_id, 'membros.cadastrar');
      if (
        (!d.pessoa_id && d.pessoa_version !== undefined) ||
        (d.pessoa_id !== undefined && d.pessoa_id < 1)
      )
        return mockError(400, 'Selecione uma Pessoa válida.');
      if (d.pessoa_id) {
        this.authorize('acessos.gerenciar');
        const p = this.banco.pessoas.find(
          (p) => p.id === d.pessoa_id && p.ativo && !p.usuario?.raiz,
        );
        if (!p || this.membros.some((m) => m.id === p.id))
          return mockError(404, 'Pessoa indisponível.');
        if (d.pessoa_version !== (p.version ?? 0))
          return mockError(409, 'Pessoa alterada. Selecione novamente.');
        if (d.nome !== p.nome_completo || d.data_nascimento !== (p.data_nascimento ?? '1980-01-01'))
          return mockError(400, 'Preserve os dados da Pessoa selecionada.');
        if (p.telefone && (d.telefone ?? '').replace(/\D/g, '') !== p.telefone.replace(/\D/g, ''))
          return mockError(400, 'Preserve o telefone existente.');
      }
      this.validate(d);
      const campos = structuredClone(d);
      delete campos.pessoa_id;
      delete campos.pessoa_version;
      const m: MembroDetalhe = {
        ...campos,
        id: d.pessoa_id ?? Math.max(0, ...this.membros.map((m) => m.id)) + 1,
        pastoral: { ...pastorais.find((p) => p.id === d.pastoral_id)! },
        status_aprovacao: pode(this.auth.currentUser(), 'membros.homologar', d.pastoral_id)
          ? 'APROVADO'
          : 'PENDENTE',
        ativo: true,
        data_consentimento_lgpd: null,
      };
      this.membros.push(m);
      if (d.pessoa_id) {
        const pessoa = this.banco.pessoas.find((p) => p.id === d.pessoa_id)!;
        pessoa.telefone ||= d.telefone ?? '';
        pessoa.version = (pessoa.version ?? 0) + 1;
      }
      return of(structuredClone(m));
    });
  }
  salvarHabilidades(id: number, habilidades: number[]) {
    return defer(() => {
      const m = this.find(id);
      this.canWrite(m.pastoral_id);
      (m as { habilidades?: number[] }).habilidades = [...habilidades];
      return of({ habilidades: [...habilidades] });
    });
  }
  atualizar(id: number, d: MembroEscrita) {
    return defer(() => {
      if (d.pessoa_id !== undefined || d.pessoa_version !== undefined)
        return mockError(400, 'O vínculo de Pessoa não pode ser transferido.');
      const m = this.find(id);
      this.canWrite(m.pastoral_id);
      this.canWrite(d.pastoral_id);
      this.validate(d);
      Object.assign(m, structuredClone(d), {
        pastoral: { ...pastorais.find((p) => p.id === d.pastoral_id)! },
      });
      return of(structuredClone(m));
    });
  }
  decidir(id: number, acao: 'APROVAR' | 'RECUSAR') {
    return defer(() => {
      this.authorize('membros.homologar');
      const m = this.find(id);
      this.canWrite(m.pastoral_id, 'membros.homologar');
      if (m.status_aprovacao !== 'PENDENTE')
        mockError(400, 'Somente membros pendentes podem ser homologados.');
      m.status_aprovacao = acao === 'APROVAR' ? 'APROVADO' : 'RECUSADO';
      return of({ id, status_aprovacao: m.status_aprovacao });
    });
  }
  desativar(id: number) {
    return defer(() => {
      this.authorize('membros.desativar');
      const m = this.find(id);
      this.canWrite(m.pastoral_id, 'membros.desativar');
      if (m.status_aprovacao !== 'APROVADO' || !m.ativo)
        mockError(400, 'Membro deve estar aprovado e ativo.');
      m.ativo = false;
      return of({ id, ativo: false });
    });
  }
  reativar(id: number) {
    return defer(() => {
      this.authorize('membros.reativar');
      const m = this.find(id);
      this.canWrite(m.pastoral_id, 'membros.reativar');
      m.ativo = true;
      return of({ id, ativo: true, anonimizar_em: null });
    });
  }
  revogar(id: number, confirmacao: string) {
    return defer(() => {
      this.authorize('lgpd.revogar');
      const m = this.find(id);
      this.canWrite(m.pastoral_id, 'lgpd.revogar');
      if (confirmacao.trim().toLowerCase() !== m.nome.trim().toLowerCase())
        mockError(400, 'Digite o nome completo do membro para confirmar.');
      m.ativo = false;
      return of({ id, ativo: false, anonimizado: true });
    });
  }
}
