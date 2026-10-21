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

  it('não deve exigir responsável legal quando for maior de 18 anos', () => {
    const anoAtual = new Date().getFullYear();
    const dataMaior = `10/05/${anoAtual - 20}`;

    component.formMembro.get('dataNascimento')?.setValue(dataMaior);
    fixture.detectChanges();

    expect(component.isMenor()).toBe(false);
    expect(component.idadeCalculada()).toBe(20);

    // Preenche dados do maior sem preencher responsável
    component.formMembro.patchValue({
      nome: 'Maior Teste Silva',
      termoConsentimento: true,
    });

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
