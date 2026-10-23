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
      providers: [provideRouter([])],
    }).compileComponents();

    membroService = TestBed.inject(MembroService);
    fixture = TestBed.createComponent(CadastroMembroComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('deve inicializar o formulário reativo com campos padrão', () => {
    expect(component).toBeTruthy();
    expect(component.formMembro).toBeDefined();
    expect(component.formMembro.get('pastoral')?.value).toBe('Pastoral dos Coroinhas');
  });

  it('deve manter a aba de responsável legal oculta inicialmente e exibi-la apenas quando for menor de idade', () => {
    // Inicialmente com data vazia: deve estar oculta e telefone ser obrigatório (com *)
    expect(component.idadeCalculada()).toBeNull();
    expect(component.isMenor()).toBe(false);

    const elWrapper = fixture.nativeElement.querySelector('.section-responsavel-wrapper');
    const labelTelefone = fixture.nativeElement.querySelector('label[for="campo-telefone"]');
    expect(elWrapper).toBeTruthy();
    expect(elWrapper.classList.contains('visivel')).toBe(false);
    expect(labelTelefone.textContent).toContain('*');

    // Ao preencher data de menor (14 anos): deve tornar-se visível e remover o * do telefone do membro
    const anoAtual = new Date().getFullYear();
    component.formMembro.get('dataNascimento')?.setValue(`15/06/${anoAtual - 14}`);
    fixture.detectChanges();

    expect(component.isMenor()).toBe(true);
    expect(elWrapper.classList.contains('visivel')).toBe(true);
    expect(labelTelefone.textContent).not.toContain('*');

    // Ao mudar para maior de 18 anos (25 anos): deve voltar a ficar oculta e recolocar o * no telefone
    component.formMembro.get('dataNascimento')?.setValue(`15/06/${anoAtual - 25}`);
    fixture.detectChanges();

    expect(component.isMenor()).toBe(false);
    expect(elWrapper.classList.contains('visivel')).toBe(false);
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
    expect(botaoSalvar.disabled).toBe(true);

    // Data incompleta: 10/05
    component.formMembro.get('dataNascimento')?.setValue('10/05');
    fixture.detectChanges();

    expect(component.formMembro.get('dataNascimento')?.valid).toBe(false);
    expect(component.formMembro.get('dataNascimento')?.errors?.['dataInvalida']).toBeTruthy();
    expect(component.formMembro.invalid).toBe(true);
    expect(botaoSalvar.disabled).toBe(true);

    // Data futura: ano seguinte
    const anoFuturo = new Date().getFullYear() + 2;
    component.formMembro.get('dataNascimento')?.setValue(`10/05/${anoFuturo}`);
    fixture.detectChanges();

    expect(component.formMembro.get('dataNascimento')?.valid).toBe(false);
    expect(component.formMembro.get('dataNascimento')?.errors?.['dataFutura']).toBeTruthy();
    expect(component.formMembro.invalid).toBe(true);
    expect(botaoSalvar.disabled).toBe(true);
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
    expect(botaoSalvar.disabled).toBe(true);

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
    expect(botaoSalvar.disabled).toBe(true);

    // Preenche responsável parcialmente (faltando data de nascimento do responsável)
    component.formMembro.patchValue({
      nomeResponsavel: 'Maria Responsavel',
      telefoneResponsavel: '(63) 99999-1111',
      dataNascimentoResponsavel: '',
    });
    fixture.detectChanges();

    expect(component.formMembro.invalid).toBe(true);
    expect(botaoSalvar.disabled).toBe(true);

    // Preenche data válida do responsável maior de idade
    component.formMembro.patchValue({
      dataNascimentoResponsavel: '12/03/1980',
    });
    fixture.detectChanges();

    expect(component.formMembro.valid).toBe(true);
    expect(botaoSalvar.disabled).toBe(false);
  });

  it('deve submeter com sucesso quando todos os dados do menor estiverem preenchidos', () => {
    const anoAtual = new Date().getFullYear();
    const dataMenor = `10/05/${anoAtual - 11}`;

    component.formMembro.patchValue({
      nome: 'Lucas Silva Prado',
      dataNascimento: dataMenor,
      pastoral: 'Pastoral dos Coroinhas',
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
});
