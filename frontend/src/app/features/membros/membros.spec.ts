import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MembrosComponent } from './membros';

describe('MembrosComponent', () => {
  let component: MembrosComponent;
  let fixture: ComponentFixture<MembrosComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MembrosComponent],
      providers: [provideRouter([])],
    }).compileComponents();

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

  it('deve filtrar membros ao alternar entre abas', () => {
    component.definirAba('pendentes');
    fixture.detectChanges();

    const membrosPendentes = component.membrosFiltrados();
    expect(membrosPendentes.every((m) => m.situacao === 'pendente')).toBe(true);
    expect(membrosPendentes.length).toBeGreaterThan(0);
  });

  it('deve filtrar membros pela busca de texto', () => {
    component.termoBusca.set('Gabriel');
    fixture.detectChanges();

    const filtrados = component.membrosFiltrados();
    expect(filtrados.length).toBeGreaterThan(0);
    expect(filtrados[0].nome).toContain('Gabriel');
  });

  it('deve permitir abrir o modal de desativação e confirmar motivo', () => {
    const membro = component.membrosTodos()[0];
    component.abrirModalDesativar(membro);
    expect(component.modalDesativarAberto()).toBe(true);
    expect(component.membroParaDesativar()?.id).toBe(membro.id);

    component.motivoDesativacao.set('Desistência voluntária');
    component.confirmarDesativacao();

    expect(component.modalDesativarAberto()).toBe(false);
    expect(component.feedbackMensagem()).toContain('inativado com sucesso');
  });
});
