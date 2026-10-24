import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { authMembros, providersMembros } from '../../../testing/membros';
import { MembrosComponent } from './membros';

describe('MembrosComponent', () => {
  let component: MembrosComponent;
  let fixture: ComponentFixture<MembrosComponent>;
  let auth: ReturnType<typeof authMembros>;
  let router: Router;

  beforeEach(async () => {
    auth = authMembros();
    await TestBed.configureTestingModule({
      imports: [MembrosComponent],
      providers: [provideRouter([]), ...providersMembros(auth)],
    }).compileComponents();

    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(MembrosComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('deve criar o componente e exibir o título Membros', () => {
    expect(component).toBeTruthy();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.page-title')?.textContent).toContain('Membros');
    expect(compiled.querySelector('a[href="/membros/novo"]')?.textContent).toContain('Novo membro');
  });

  it('deve renderizar as 4 abas com contadores', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const abas = compiled.querySelectorAll('.tab');
    expect(abas.length).toBe(4);
    expect(abas[0].textContent).toContain('Todos');
    expect(abas[1].textContent).toContain('Ativos');
    expect(abas[2].textContent).toContain('Pendentes');
    expect(abas[3].textContent).toContain('Inativos');
  });

  it('com perfil Coordenador não deve exibir botão Desativar nem Homologar nas linhas e não deve trocar perfil', () => {
    auth.currentUser.set({ ...auth.currentUser()!, perfis: ['COORDENADOR'] });
    fixture.detectChanges();
    component.carregar();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    // Não deve conter botão de desativação (icon-btn-danger)
    const botoesDesativar = compiled.querySelectorAll('.icon-btn-danger');
    expect(botoesDesativar.length).toBe(0);

    // Na linha de pendente, deve exibir badge "Pendente" e NÃO o botão "Homologar"
    component.definirAba('pendentes');
    fixture.detectChanges();

    const botoesHomologar = compiled.querySelectorAll('.btn-gold');
    expect(botoesHomologar.length).toBe(0);
    expect(compiled.querySelector('.badge-gold')?.textContent).toContain('Pendente');

    // Chamar irParaHomologacao() NÃO deve trocar o papel para Pároco
    const spyNavigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    component.irParaHomologacao();
    expect(auth.currentUser()?.perfis).toEqual(['COORDENADOR']);
    expect(spyNavigate).not.toHaveBeenCalled();
  });

  it('com perfil Pároco deve exibir botão Desativar para membros ativos', () => {
    auth.currentUser.set({ ...auth.currentUser()!, perfis: ['PAROCO'] });
    fixture.detectChanges();
    component.carregar();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const botoesDesativar = compiled.querySelectorAll('.icon-btn-danger');
    expect(botoesDesativar.length).toBeGreaterThan(0);
  });

  it('deve permitir abrir o modal de desativação e confirmar a desativação quando for Pároco', () => {
    auth.currentUser.set({ ...auth.currentUser()!, perfis: ['PAROCO'] });
    fixture.detectChanges();
    component.carregar();
    fixture.detectChanges();

    const membro = component.membrosAtivos()[0];
    component.abrirModalDesativar(membro);
    expect(component.modalDesativarAberto()).toBe(true);
    expect(component.membroParaDesativar()?.id).toBe(membro.id);

    component.confirmarDesativacao();

    expect(component.modalDesativarAberto()).toBe(false);
    expect(component.feedbackMensagem()).toContain('desativado com sucesso');
  });
});
