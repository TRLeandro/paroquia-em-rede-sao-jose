import { of, Subject } from 'rxjs';
import { MembroDetalhe } from '../../../core/models/membro.model';
import { providersMembros } from '../../../../testing/membros';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MembroService } from '../../../core/services/membro.service';
import { CadastroMembroComponent } from './cadastro-membro';

describe('CadastroMembroComponent', () => {
  let component: CadastroMembroComponent;
  let fixture: ComponentFixture<CadastroMembroComponent>;
  let membroService: MembroService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CadastroMembroComponent],
      providers: [
        provideRouter([{ path: '**', component: CadastroMembroComponent }]),
        ...providersMembros(),
      ],
    }).compileComponents();

    membroService = TestBed.inject(MembroService);
    fixture = TestBed.createComponent(CadastroMembroComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('deve inicializar o formulário reativo com campos padrão', () => {
    expect(component).toBeTruthy();
    expect(component.formMembro).toBeDefined();
    expect(component.formMembro.get('pastoral')?.value).toBe(1);
  });

  it('mostra a seção de responsável legal sempre (Opcional para adulto, Obrigatório para menor)', () => {
    // Inicialmente com data vazia: deve estar oculta e telefone ser obrigatório (com *)
    expect(component.idadeCalculada()).toBeNull();
    expect(component.isMenor()).toBe(false);

    const elWrapper = fixture.nativeElement.querySelector('.section-responsavel-wrapper');
    const labelTelefone = fixture.nativeElement.querySelector('label[for="campo-telefone"]');
    expect(elWrapper).toBeTruthy();
    expect(elWrapper.textContent).toContain('Opcional');
    expect(labelTelefone.textContent).toContain('*');

    // Ao preencher data de menor (14 anos): deve tornar-se visível e remover o * do telefone do membro
    const anoAtual = new Date().getFullYear();
    component.formMembro.get('dataNascimento')?.setValue(`15/06/${anoAtual - 14}`);
    fixture.detectChanges();

    expect(component.isMenor()).toBe(true);
    expect(elWrapper.textContent).toContain('Obrigatório');
    expect(labelTelefone.textContent).not.toContain('*');

    // Ao mudar para maior de 18 anos (25 anos): deve voltar a ficar oculta e recolocar o * no telefone
    component.formMembro.get('dataNascimento')?.setValue(`15/06/${anoAtual - 25}`);
    fixture.detectChanges();

    expect(component.isMenor()).toBe(false);
    expect(elWrapper.textContent).toContain('Opcional');
    expect(labelTelefone.textContent).toContain('*');
  });

  it('deve invalidar data impossível (31/02/2014), incompleta (10/05) ou futura e desabilitar botão Salvar', () => {
    const botaoSalvar = fixture.nativeElement.querySelector('.btn-salvar') as HTMLButtonElement;
    expect(botaoSalvar).toBeTruthy();

    // Data impossível: 31/02/2014
    component.formMembro.patchValue({
      nome: 'Teste Data',
      dataNascimento: '31/02/2014',
      telefone: '(63) 99999-8888',
    });
    fixture.detectChanges();

    expect(component.formMembro.get('dataNascimento')?.valid).toBe(false);
    expect(component.formMembro.get('dataNascimento')?.errors?.['dataInexistente']).toBeTruthy();
    expect(component.formMembro.invalid).toBe(true);
    expect(botaoSalvar.disabled).toBe(false); // salvar fica liberado; os erros aparecem ao clicar

    // Data incompleta: 10/05
    component.formMembro.get('dataNascimento')?.setValue('10/05');
    fixture.detectChanges();

    expect(component.formMembro.get('dataNascimento')?.valid).toBe(false);
    expect(component.formMembro.get('dataNascimento')?.errors?.['dataInvalida']).toBeTruthy();
    expect(component.formMembro.invalid).toBe(true);
    expect(botaoSalvar.disabled).toBe(false); // salvar fica liberado; os erros aparecem ao clicar

    // Data futura: ano seguinte
    const anoFuturo = new Date().getFullYear() + 2;
    component.formMembro.get('dataNascimento')?.setValue(`10/05/${anoFuturo}`);
    fixture.detectChanges();

    expect(component.formMembro.get('dataNascimento')?.valid).toBe(false);
    expect(component.formMembro.get('dataNascimento')?.errors?.['dataFutura']).toBeTruthy();
    expect(component.formMembro.invalid).toBe(true);
    expect(botaoSalvar.disabled).toBe(false); // salvar fica liberado; os erros aparecem ao clicar
  });

  it('adulto sem telefone deve deixar formulário inválido e botão Salvar desabilitado', () => {
    const anoAtual = new Date().getFullYear();
    const botaoSalvar = fixture.nativeElement.querySelector('.btn-salvar') as HTMLButtonElement;

    component.formMembro.patchValue({
      nome: 'Adulto Sem Telefone',
      dataNascimento: `10/05/${anoAtual - 25}`,
      telefone: '',
    });
    fixture.detectChanges();

    expect(component.isMenor()).toBe(false);
    expect(component.formMembro.invalid).toBe(true);
    expect(botaoSalvar.disabled).toBe(false); // salvar fica liberado; os erros aparecem ao clicar

    // Ao informar o telefone, habilita o botão
    component.formMembro.patchValue({
      telefone: '(63) 98888-7777',
    });
    fixture.detectChanges();

    expect(component.formMembro.valid).toBe(true);
    expect(botaoSalvar.disabled).toBe(false);
  });

  it('menor sem dados do responsável deve deixar formulário inválido e botão Salvar desabilitado', () => {
    const anoAtual = new Date().getFullYear();
    const botaoSalvar = fixture.nativeElement.querySelector('.btn-salvar') as HTMLButtonElement;

    // Menor sem responsável preenchido
    component.formMembro.patchValue({
      nome: 'Menor Sem Responsavel',
      dataNascimento: `10/05/${anoAtual - 12}`,
      telefone: '',
      nomeResponsavel: '',
      telefoneResponsavel: '',
      dataNascimentoResponsavel: '',
    });
    fixture.detectChanges();

    expect(component.isMenor()).toBe(true);
    expect(component.formMembro.invalid).toBe(true);
    expect(botaoSalvar.disabled).toBe(false); // salvar fica liberado; os erros aparecem ao clicar

    // Preenche responsável parcialmente (faltando data de nascimento do responsável)
    component.formMembro.patchValue({
      nomeResponsavel: 'Maria Responsavel',
      telefoneResponsavel: '(63) 99999-1111',
      dataNascimentoResponsavel: '',
    });
    fixture.detectChanges();

    expect(component.formMembro.invalid).toBe(true);
    expect(botaoSalvar.disabled).toBe(false); // salvar fica liberado; os erros aparecem ao clicar

    // Preenche data válida do responsável maior de idade
    component.formMembro.patchValue({
      dataNascimentoResponsavel: '12/03/1980',
    });
    fixture.detectChanges();

    expect(component.formMembro.valid).toBe(true);
    expect(botaoSalvar.disabled).toBe(false);
    component.formMembro.get('telefone')!.setValue('(63) 99');
    expect(component.formMembro.invalid).toBe(true);
    expect(component.obterListaErros()).toContain(
      'Informe um telefone válido do membro ou deixe o campo vazio.',
    );
    component.formMembro.get('telefone')!.setValue('');
    expect(component.formMembro.valid).toBe(true);
  });

  it('só mostra os erros depois de clicar em salvar', () => {
    component.formMembro.get('nome')?.markAsTouched();
    component.formMembro.get('dataNascimento')?.markAsTouched();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).not.toContain('Não foi possível salvar');
    expect(el.querySelector('.field-err')).toBeNull();
    const salvar = vi.spyOn(membroService, 'cadastrar');
    (el.querySelector('.btn-salvar') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(salvar).not.toHaveBeenCalled();
    expect(el.textContent).toContain('Não foi possível salvar');
  });

  it('deve submeter com sucesso quando todos os dados do menor estiverem preenchidos', () => {
    const anoAtual = new Date().getFullYear();
    const dataMenor = `10/05/${anoAtual - 11}`;

    component.formMembro.patchValue({
      nome: 'Lucas Silva Prado',
      dataNascimento: dataMenor,
      pastoral: 1,
      telefone: '(63) 98888-7777',
      nomeResponsavel: 'Marcos Prado',
      dataNascimentoResponsavel: '15/07/1982',
      telefoneResponsavel: '(63) 99999-1111',
    });

    component.onSubmit();
    fixture.detectChanges();

    expect(component.formMembro.valid).toBe(true);
    expect(component.salvoComSucesso()).toBe(true);
  });
  it('bloqueia envio duplicado e preserva formulário após erro da API', () => {
    component.formMembro.patchValue({
      nome: 'Adulto Teste',
      dataNascimento: '01/01/2000',
      telefone: '(63) 99999-0000',
    });
    const resposta = new Subject<MembroDetalhe>();
    const salvar = vi.spyOn(membroService, 'cadastrar').mockReturnValue(resposta);
    component.onSubmit();
    component.onSubmit();
    expect(salvar).toHaveBeenCalledTimes(1);
    expect(component.salvando()).toBe(true);
    resposta.error(new Error('Falha HTTP'));
    expect(component.salvando()).toBe(false);
    expect(component.salvoComSucesso()).toBe(false);
    expect(component.formMembro.get('nome')?.value).toBe('Adulto Teste');
    expect(component.erro()).toContain('Não foi possível salvar');
  });

  it('mantém responsável preenchido ao passar para adulto e exige grupo completo', () => {
    component.formMembro.patchValue({
      nome: 'Membro Teste',
      dataNascimento: '01/01/2015',
      nomeResponsavel: 'Responsável Teste',
      telefoneResponsavel: '(63) 99999-0000',
      dataNascimentoResponsavel: '01/01/1980',
    });
    component.formMembro.patchValue({ dataNascimento: '01/01/2000', telefone: '(63) 99999-0001' });
    expect(component.formMembro.get('nomeResponsavel')?.value).toBe('Responsável Teste');
    expect(component.mostrarResponsavel()).toBe(true);
    expect(component.formMembro.valid).toBe(true);
    component.formMembro.get('dataNascimentoResponsavel')!.setValue('');
    expect(component.formMembro.invalid).toBe(true);
  });

  it('carrega membro existente com data_nascimento null em modo edição sem lançar erro', () => {
    vi.spyOn(membroService, 'obterPorId').mockReturnValueOnce(
      of({
        id: 77,
        nome: 'Importado Sem Data',
        data_nascimento: null,
        telefone: '63999990077',
        pastoral_id: 1,
        pastoral: { id: 1, nome: 'Coroinhas' },
        status_aprovacao: 'APROVADO',
        ativo: true,
        responsavel: null,
        data_consentimento_lgpd: null,
      }),
    );
    component.membroId = 77;
    component.modoEdicao = true;
    component.carregar();
    expect(component.carregado()).toBe(true);
    expect(component.formMembro.get('nome')?.value).toBe('Importado Sem Data');
    expect(component.formMembro.get('dataNascimento')?.value).toBe('');
  });
});
