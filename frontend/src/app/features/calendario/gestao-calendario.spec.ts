import { inject } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { throwError } from 'rxjs';
import { vi } from 'vitest';
import { authMembros } from '../../../testing/membros';
import { AuthService } from '../../core/auth/auth.service';
import { PerfilAdministrativo } from '../../core/auth/auth.models';
import { CalendarioBackend } from '../../core/services/calendario-backend';
import { CALENDARIO_BACKEND } from '../../core/services/calendario.service';
import { MockCalendarioBackend } from '../../core/services/mock-calendario.backend';
import { GestaoCalendarioComponent } from './gestao-calendario';

describe('GestaoCalendarioComponent', () => {
  let fixture: ComponentFixture<GestaoCalendarioComponent>;
  let component: GestaoCalendarioComponent;
  let backend: MockCalendarioBackend;

  async function montar(
    perfis: PerfilAdministrativo[],
    override: Partial<Record<keyof CalendarioBackend, unknown>> = {},
  ) {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-20T12:00:00Z'));
    const auth = authMembros(perfis);
    await TestBed.configureTestingModule({
      imports: [GestaoCalendarioComponent],
      providers: [
        { provide: AuthService, useValue: auth },
        {
          provide: CALENDARIO_BACKEND,
          useFactory: () => Object.assign(Object.create(inject(MockCalendarioBackend)), override),
        },
      ],
    }).compileComponents();
    backend = TestBed.inject(MockCalendarioBackend);
    fixture = TestBed.createComponent(GestaoCalendarioComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }
  const el = () => fixture.nativeElement as HTMLElement;
  afterEach(() => vi.useRealTimers());

  it('exibe grade de outubro com sete colunas, celebrações e painel de edição', async () => {
    await montar(['PAROCO']);
    expect(el().querySelectorAll('.mcell').length).toBe(35);
    expect(el().querySelectorAll('.mslot').length).toBe(28);
    expect(el().querySelector('h1')?.textContent).toContain('Calendário de outubro');
    expect(component.totalPostos()).toBe(96);
    expect(component.form().titulo).toBe('N. Sra. Aparecida');
  });
  it('coordenador submete pelo cabeçalho sem visualizar homologação e bloqueia edição pendente', async () => {
    await montar(['COORDENADOR']);
    expect(el().querySelector('[data-acao="homologar"]')).toBeNull();
    (el().querySelector('[data-acao="submeter"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(component.calendario()?.status).toBe('PENDENTE_APROVACAO');
    expect(component.editavel()).toBe(false);
    expect(el().querySelector('[data-acao="submeter"]')).toBeNull();
  });
  it.each([['PAROCO'], ['ADMINISTRADOR']] as const)(
    '%s homologa somente após confirmação e permite cancelar',
    async (perfil) => {
      await montar([perfil]);
      const spy = vi.spyOn(backend, 'homologar');
      (el().querySelector('[data-acao="homologar"]') as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(spy).not.toHaveBeenCalled();
      expect(el().querySelector('[role="dialog"]')).not.toBeNull();
      component.cancelarHomologacao();
      fixture.detectChanges();
      expect(spy).not.toHaveBeenCalled();
      component.pedirHomologacao(component.calendario()!);
      fixture.detectChanges();
      (el().querySelector('[data-acao="confirmar-homologacao"]') as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(spy).toHaveBeenCalledWith(2);
      expect(component.calendario()?.status).toBe('PUBLICADO');
      expect(component.editavel()).toBe(false);
    },
  );
  it('preserva modal e rascunho quando a homologação falha', async () => {
    await montar(['PAROCO']);
    vi.spyOn(backend, 'homologar').mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 500 })),
    );
    component.pedirHomologacao(component.calendario()!);
    component.confirmarHomologacao();
    fixture.detectChanges();
    expect(el().querySelector('[role="dialog"]')?.textContent).toContain(
      'Não foi possível homologar',
    );
    expect(component.calendario()?.status).toBe('RASCUNHO');
  });
  it('navega entre meses, abre mês inexistente e cruza a virada do ano', async () => {
    await montar(['COORDENADOR']);
    component.mudarMes(2);
    fixture.detectChanges();
    expect(component.calendario()).toBeNull();
    expect(component.celebracoes()).toEqual([]);
    component.abrirMes();
    fixture.detectChanges();
    expect(component.calendario()?.mes).toBe(12);
    expect(component.editavel()).toBe(true);
    component.mudarMes(1);
    fixture.detectChanges();
    expect(component.ano()).toBe(2027);
    expect(component.mes()).toBe(1);
    component.mudarMes(-1);
    fixture.detectChanges();
    expect(component.calendario()?.mes).toBe(12);
  });
  it('cria, edita e exclui celebração preservando os campos e totais', async () => {
    await montar(['COORDENADOR']);
    component.novaCelebracao();
    component.form.set({
      data: '2026-10-30',
      horario: '18:30',
      titulo: 'Celebração fictícia',
      cor: 'Roxo',
      servidores: 3,
      categoria: 'Solenidade',
      coroinhas: false,
      acolitos: true,
    });
    component.salvarCelebracao();
    fixture.detectChanges();
    expect(component.celebracoes().length).toBe(29);
    expect(component.totalPostos()).toBe(99);
    const id = component.selecionada();
    component.alterar('titulo', 'Título alterado');
    component.salvarCelebracao();
    fixture.detectChanges();
    expect(component.celebracoes().find((c) => c.id === id)).toMatchObject({
      titulo: 'Título alterado',
      cor: 'Roxo',
      coroinhas: false,
      acolitos: true,
    });
    component.excluirCelebracao();
    fixture.detectChanges();
    expect(component.celebracoes().length).toBe(28);
    expect(component.totalPostos()).toBe(96);
  });
  it('não grava formulário inválido nem data de outro mês', async () => {
    await montar(['COORDENADOR']);
    const spy = vi.spyOn(backend, 'salvarCelebracao');
    component.novaCelebracao();
    component.salvarCelebracao();
    fixture.detectChanges();
    expect(spy).not.toHaveBeenCalled();
    expect(el().textContent).toContain('Informe título');
    component.form.set({
      data: '2026-11-01',
      horario: '18:30',
      titulo: 'Teste',
      cor: 'Verde',
      servidores: 2,
      categoria: 'Missa Semanal',
      coroinhas: true,
      acolitos: false,
    });
    component.salvarCelebracao();
    expect(spy).not.toHaveBeenCalled();
  });
  it('preserva formulário e grade quando salvar falha', async () => {
    await montar(['COORDENADOR']);
    vi.spyOn(backend, 'salvarCelebracao').mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 500 })),
    );
    component.alterar('titulo', 'Texto preservado');
    component.salvarCelebracao();
    fixture.detectChanges();
    expect(component.form().titulo).toBe('Texto preservado');
    expect(component.celebracoes().length).toBe(28);
    expect(component.formErro()).toContain('Não foi possível salvar');
  });
  it('não apresenta dados antigos após erro de carga', async () => {
    await montar(['PAROCO']);
    vi.spyOn(backend, 'listar').mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 503 })),
    );
    component.mudarMes(1);
    fixture.detectChanges();
    expect(component.celebracoes()).toEqual([]);
    expect(component.calendario()).toBeNull();
    expect(el().textContent).toContain('Tentar novamente');
  });
  it('não apresenta consulta indisponível como grade vazia nem permite edição HTTP', async () => {
    await montar(['COORDENADOR'], { suportaCelebracoes: false, suportaSubmissao: false });
    expect(el().querySelectorAll('.mcell').length).toBe(0);
    expect(component.editavel()).toBe(false);
    expect((el().querySelector('[data-acao="submeter"]') as HTMLButtonElement).disabled).toBe(true);
    expect(el().textContent).toContain('ainda não disponíveis na API');
  });
});
