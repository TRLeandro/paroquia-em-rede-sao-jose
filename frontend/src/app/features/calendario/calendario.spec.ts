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
import { CalendarioComponent } from './calendario';

describe('CalendarioComponent', () => {
  let fixture: ComponentFixture<CalendarioComponent>;
  let component: CalendarioComponent;
  let backend: MockCalendarioBackend;

  async function montar(
    perfis: PerfilAdministrativo[],
    override: Partial<Record<keyof CalendarioBackend, unknown>> = {},
  ) {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-20T12:00:00Z'));
    const auth = authMembros(perfis);
    await TestBed.configureTestingModule({
      imports: [CalendarioComponent],
      providers: [
        { provide: AuthService, useValue: auth },
        {
          provide: CALENDARIO_BACKEND,
          useFactory: () => Object.assign(Object.create(inject(MockCalendarioBackend)), override),
        },
      ],
    }).compileComponents();
    backend = TestBed.inject(MockCalendarioBackend);
    fixture = TestBed.createComponent(CalendarioComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }
  const el = () => fixture.nativeElement as HTMLElement;
  const card = (mes: number) => el().querySelector(`[data-mes="${mes}"]`) as HTMLElement;
  afterEach(() => vi.useRealTimers());

  it('lista os 12 meses do ano corrente com badges de status', async () => {
    await montar(['PAROCO']);
    expect(el().querySelectorAll('.month-card').length).toBe(12);
    expect(card(9).textContent).toContain('Homologado');
    expect(card(10).textContent).toContain('Aguardando pároco');
    expect(card(11).textContent).toContain('Em elaboração');
    expect(card(1).textContent).toContain('Não aberto');
  });

  it('coordenador não visualiza o botão de homologação, só o de submissão', async () => {
    await montar(['COORDENADOR']);
    expect(el().querySelector('[data-acao="homologar"]')).toBeNull();
    expect(el().textContent).not.toContain('Homologar calendário oficial');
    expect(card(11).querySelector('[data-acao="submeter"]')).not.toBeNull();
    expect(el().querySelector('.note-navy')?.textContent).toContain('homologação é do pároco');
  });

  it('coordenador submete rascunho para o Pároco', async () => {
    await montar(['COORDENADOR']);
    (card(11).querySelector('[data-acao="submeter"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(card(11).textContent).toContain('Aguardando pároco');
    expect(card(11).querySelector('[data-acao="submeter"]')).toBeNull();
    expect(el().textContent).toContain('enviado para homologação do Pároco');
  });

  it.each([['PAROCO'], ['ADMINISTRADOR']] as const)(
    '%s homologa somente após confirmar no modal',
    async (perfil) => {
      await montar([perfil]);
      const spy = vi.spyOn(backend, 'homologar');
      expect(el().querySelector('[data-acao="submeter"]')).toBeNull();
      (card(10).querySelector('[data-acao="homologar"]') as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(spy).not.toHaveBeenCalled();
      const modal = el().querySelector('[role="dialog"]');
      expect(modal?.textContent).toContain('Homologar calendário de Outubro/2026?');

      (el().querySelector('[data-acao="confirmar-homologacao"]') as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(spy).toHaveBeenCalledWith(2);
      expect(el().querySelector('[role="dialog"]')).toBeNull();
      expect(card(10).textContent).toContain('Homologado');
      expect(card(10).querySelector('[data-acao="homologar"]')).toBeNull();
    },
  );

  it('cancelar o modal não homologa', async () => {
    await montar(['PAROCO']);
    const spy = vi.spyOn(backend, 'homologar');
    component.pedirHomologacao(component.cards()[10].calendario!);
    fixture.detectChanges();
    component.cancelarHomologacao();
    fixture.detectChanges();
    expect(spy).not.toHaveBeenCalled();
    expect(el().querySelector('[role="dialog"]')).toBeNull();
    expect(card(11).textContent).toContain('Em elaboração');
  });

  it('mantém o modal aberto e mostra o erro quando a homologação falha', async () => {
    await montar(['PAROCO']);
    vi.spyOn(backend, 'homologar').mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 500 })),
    );
    component.pedirHomologacao(component.cards()[9].calendario!);
    component.confirmarHomologacao();
    fixture.detectChanges();
    expect(el().querySelector('[role="dialog"]')?.textContent).toContain(
      'Não foi possível homologar',
    );
    expect(card(10).textContent).toContain('Aguardando pároco');
  });

  it('abre novo mês pelo formulário e exibe erro de duplicidade da API', async () => {
    await montar(['COORDENADOR']);
    (card(12).querySelector('.link-btn') as HTMLButtonElement).click();
    component.formDescricao.set('Advento e Natal');
    component.abrirMes();
    fixture.detectChanges();
    expect(card(12).textContent).toContain('Em elaboração');
    expect(card(12).textContent).toContain('Advento e Natal');

    component.formMes.set(12);
    component.abrirMes();
    fixture.detectChanges();
    expect(el().querySelector('aside [role="alert"]')?.textContent).toContain(
      'Já existe um calendário para este mês/ano.',
    );
  });

  it('exige o mês antes de enviar o formulário', async () => {
    await montar(['COORDENADOR']);
    const spy = vi.spyOn(backend, 'criar');
    component.abrirMes();
    fixture.detectChanges();
    expect(spy).not.toHaveBeenCalled();
    expect(el().textContent).toContain('Escolha o mês.');
  });

  it('navega entre anos recarregando a listagem', async () => {
    await montar(['PAROCO']);
    (el().querySelector('[aria-label="Próximo ano"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el().querySelector('#cal-ano-titulo')?.textContent).toContain('2027');
    expect(el().querySelectorAll('.month-empty').length).toBe(12);
  });

  it('mostra erro e permite tentar novamente sem dados antigos quando a listagem falha', async () => {
    await montar(['PAROCO'], {
      listar: () => throwError(() => new HttpErrorResponse({ status: 503 })),
    });
    expect(el().querySelector('[role="alert"]')?.textContent).toContain(
      'Não foi possível carregar os calendários',
    );
    expect(el().querySelectorAll('.month-card').length).toBe(0);
    expect(el().textContent).toContain('Tentar novamente');
  });

  it('desabilita a submissão quando a API não oferece a rota', async () => {
    await montar(['COORDENADOR'], { suportaSubmissao: false });
    const botao = card(11).querySelector('[data-acao="submeter"]') as HTMLButtonElement;
    expect(botao.disabled).toBe(true);
    expect(card(11).textContent).toContain('ainda não disponível na API');
  });
});
