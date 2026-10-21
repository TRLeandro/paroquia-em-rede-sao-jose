import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthSimulatorService } from '../../core/services/auth-simulator.service';
import { MembroService } from '../../core/services/membro.service';
import { HomologacaoComponent } from './homologacao';

describe('HomologacaoComponent', () => {
  let component: HomologacaoComponent;
  let fixture: ComponentFixture<HomologacaoComponent>;
  let authService: AuthSimulatorService;
  let membroService: MembroService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HomologacaoComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    authService = TestBed.inject(AuthSimulatorService);
    membroService = TestBed.inject(MembroService);
    // Garante perfil inicial de Pároco
    authService.definirPapel('Pároco');

    fixture = TestBed.createComponent(HomologacaoComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('deve criar o componente e exibir tela de homologação quando perfil for Pároco', () => {
    expect(component).toBeTruthy();
    expect(component.isParoco()).toBe(true);

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.page-title')?.textContent).toContain('Homologar cadastro');
  });

  it('deve exibir mensagem de acesso restrito quando perfil for Coordenador', () => {
    authService.definirPapel('Coordenador');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.empty-state-title')?.textContent).toContain(
      'Só o pároco homologa cadastros'
    );
  });

  it('deve aprovar cadastro com 1 clique e atualizar para estado aprovado', () => {
    const pendentesAntes = membroService.pendentes().length;
    expect(pendentesAntes).toBeGreaterThan(0);

    const membroAtual = component.membroAtual();
    expect(membroAtual).toBeTruthy();

    component.aprovarCadastro();
    fixture.detectChanges();

    expect(component.estadoDecisao()).toBe('aprovado');
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.note-green')?.textContent).toContain('Cadastro homologado');
  });

  it('deve exigir justificativa ao recusar cadastro', () => {
    component.iniciarRecusa();
    expect(component.estadoDecisao()).toBe('recusando');

    // Tentar confirmar sem justificativa
    component.justificativaRecusa.set('');
    component.confirmarRecusa();
    expect(component.erroJustificativa()).toBe(true);

    // Confirmar com justificativa
    component.justificativaRecusa.set('Formação incompleta.');
    component.confirmarRecusa();
    expect(component.estadoDecisao()).toBe('recusado');
  });

  it('deve avançar para a próxima pendência', () => {
    component.proximaPendencia();
    expect(component.estadoDecisao()).toBe('idle');
    expect(component.justificativaRecusa()).toBe('');
  });
});
