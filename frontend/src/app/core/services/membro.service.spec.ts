import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { MembroService } from './membro.service';

describe('MembroService', () => {
  let service: MembroService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(MembroService);
  });

  it('deve ser instanciado e conter membros pré-carregados', () => {
    expect(service).toBeTruthy();
    expect(service.membros().length).toBeGreaterThan(0);
    expect(service.pendentes().length).toBeGreaterThan(0);
    expect(service.ativos().length).toBeGreaterThan(0);
  });

  it('deve calcular corretamente a idade com base na data de nascimento', () => {
    const anoAtual = new Date().getFullYear();
    const anoNasc = anoAtual - 10;
    const dataNasc = `15/05/${anoNasc}`;

    const idade = service.calcularIdade(dataNasc);
    expect(idade).toBe(10);
  });

  it('deve cadastrar novo membro com status pendente', async () => {
    const novo = await firstValueFrom(
      service.cadastrar({
        nome: 'Novo Voluntário Teste',
        dataNascimento: '10/10/2012',
        pastoral: 'Pastoral dos Coroinhas',
        funcao: 'Coroinha',
        telefone: '(63) 99999-8888',
        termoConsentimento: { aceito: true },
        situacao: 'pendente',
        dataCadastro: '20/10/2026',
      })
    );

    expect(novo.id).toBeTruthy();
    expect(novo.codigo).toContain('#CR');
    expect(novo.situacao).toBe('pendente');
    expect(service.pendentes().some((p) => p.id === novo.id)).toBe(true);
  });

  it('deve homologar membro com 1 clique alterando situação para ativo', async () => {
    const pendente = service.pendentes()[0];
    expect(pendente).toBeTruthy();

    const homologado = await firstValueFrom(service.homologar(pendente.id));
    expect(homologado?.situacao).toBe('ativo');
    expect(service.pendentes().some((p) => p.id === pendente.id)).toBe(false);
    expect(service.ativos().some((p) => p.id === pendente.id)).toBe(true);
  });

  it('deve recusar membro registrando a justificativa', async () => {
    const pendente = service.pendentes()[0];
    const justificativa = 'Faltou comprovação de formação.';

    const recusado = await firstValueFrom(service.recusar(pendente.id, justificativa));
    expect(recusado?.situacao).toBe('recusado');
    expect(recusado?.status_aprovacao).toBe('RECUSADO');
    expect(recusado?.ativo).toBe(false);
    expect(recusado?.motivoRecusa).toBe(justificativa);
  });

  it('deve desativar e reativar membro conforme UC 1.5', async () => {
    const ativo = service.ativos()[0];
    const motivo = 'Mudança de endereço';

    const desativado = await firstValueFrom(service.desativar(ativo.id, motivo));
    expect(desativado?.situacao).toBe('inativo');
    expect(desativado?.motivoInativacao).toBe(motivo);

    const reativado = await firstValueFrom(service.reativar(ativo.id));
    expect(reativado?.situacao).toBe('pendente');
    expect(reativado?.motivoInativacao).toBeUndefined();
  });
});
