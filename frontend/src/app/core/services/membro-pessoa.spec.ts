import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { providersMembros } from '../../../testing/membros';
import { MembroService } from './membro.service';
import { MockAuthApi } from '../auth/mock-auth.api';

it('mock reutiliza a Pessoa pelo mesmo ID e impede filiação repetida', async () => {
  TestBed.configureTestingModule({ providers: providersMembros() });
  const banco = TestBed.inject(MockAuthApi);
  const servico = TestBed.inject(MembroService);
  const pessoa = banco.pessoas.find((p) => p.id === 104)!;
  pessoa.data_nascimento = '1980-01-01';
  pessoa.telefone = '63999990000';
  const total = banco.pessoas.length;
  const detalhe = await firstValueFrom(servico.pessoaDisponivel(104));
  const dados = {
    pessoa_id: 104,
    pessoa_version: detalhe.version,
    nome: detalhe.nome_completo,
    data_nascimento: detalhe.data_nascimento!,
    telefone: detalhe.telefone,
    pastoral_id: 1,
  };
  const membro = await firstValueFrom(servico.cadastrar(dados));
  expect(membro.id).toBe(104);
  expect(banco.pessoas.length).toBe(total);
  expect(membro).not.toHaveProperty('pessoa_id');
  await expect(firstValueFrom(servico.cadastrar(dados))).rejects.toMatchObject({ status: 404 });
  await expect(firstValueFrom(servico.atualizar(104, dados))).rejects.toMatchObject({
    status: 400,
  });
});
