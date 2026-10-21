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

  it('deve exigir dados do responsável e termo LGPD quando for menor de idade', () => {
    // Data de nascimento de 12 anos atrás
    const anoAtual = new Date().getFullYear();
    const dataMenor = `10/05/${anoAtual - 12}`;

    component.formMembro.get('dataNascimento')?.setValue(dataMenor);
    fixture.detectChanges();

    expect(component.isMenor()).toBe(true);
    expect(component.idadeCalculada()).toBe(12);

    // Preenche apenas os dados do membro, sem o responsável
    component.formMembro.patchValue({
      nome: 'Menor Teste Silva',
      termoConsentimento: false,
    });

    component.onSubmit();
    fixture.detectChanges();

    expect(component.formMembro.invalid).toBe(true);
    const erros = component.obterListaErros();
    expect(erros.some((e) => e.includes('responsável legal'))).toBe(true);
    expect(erros.some((e) => e.includes('LGPD'))).toBe(true);
  });

  it('não deve exigir responsável legal quando for maior de 18 anos, mas deve exigir telefone próprio', () => {
    const anoAtual = new Date().getFullYear();
    const dataMaior = `10/05/${anoAtual - 20}`;

    component.formMembro.get('dataNascimento')?.setValue(dataMaior);
    fixture.detectChanges();

    expect(component.isMenor()).toBe(false);
    expect(component.idadeCalculada()).toBe(20);

    // Preenche dados do maior sem telefone e sem responsável
    component.formMembro.patchValue({
      nome: 'Maior Teste Silva',
      termoConsentimento: true,
      telefone: '',
    });

    // Deve ser inválido porque maior precisa de telefone próprio
    expect(component.formMembro.invalid).toBe(true);
    expect(component.obterListaErros().some((e) => e.includes('Telefone/WhatsApp é obrigatório'))).toBe(true);

    // Ao preencher o telefone do maior, torna-se válido sem precisar de responsável
    component.formMembro.patchValue({
      telefone: '(63) 98411-2233',
    });

    expect(component.formMembro.valid).toBe(true);
  });

  it('deve permitir cadastro de menor de idade sem telefone próprio, exigindo apenas o do responsável', () => {
    const anoAtual = new Date().getFullYear();
    const dataMenor = `15/08/${anoAtual - 10}`;

    component.formMembro.patchValue({
      nome: 'Menor Sem Celular',
      dataNascimento: dataMenor,
      pastoral: 'Pastoral dos Coroinhas',
      telefone: '', // Menor NÃO possui celular próprio
      nomeResponsavel: 'Ana Souza',
      vinculoResponsavel: 'Mãe',
      telefoneResponsavel: '(63) 98765-4321',
      termoConsentimento: true,
    });
    fixture.detectChanges();

    expect(component.isMenor()).toBe(true);
    // Válido mesmo com o telefone do membro em branco!
    expect(component.formMembro.valid).toBe(true);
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
      vinculoResponsavel: 'Pai',
      telefoneResponsavel: '(63) 99999-1111',
      termoConsentimento: true,
    });

    component.onSubmit();
    fixture.detectChanges();

    expect(component.formMembro.valid).toBe(true);
    expect(component.salvoComSucesso()).toBe(true);
  });

  it('deve interagir com o modal de consentimento LGPD', () => {
    component.abrirModalLgpd();
    expect(component.modalLgpdAberto()).toBe(true);

    component.confirmarLgpdPeloModal();
    expect(component.modalLgpdAberto()).toBe(false);
    expect(component.formMembro.get('termoConsentimento')?.value).toBe(true);
  });
});
