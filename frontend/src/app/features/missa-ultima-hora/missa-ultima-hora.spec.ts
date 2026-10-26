import { RouterTestingHarness } from '@angular/router/testing';
import { missaUltimaHoraMatcher } from '../../app.routes';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { provideRouter, Router } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { vi } from 'vitest';
import { authMembros } from '../../../testing/membros';
import { AuthService } from '../../core/auth/auth.service';
import { CALENDARIO_BACKEND } from '../../core/services/calendario.service';
import { MockCalendarioBackend } from '../../core/services/mock-calendario.backend';
import { MISSA_BACKEND, MissaService } from '../../core/services/missa.service';
import { MockMissaBackend } from '../../core/services/mock-missa.backend';
import { MockMembroBackend } from '../../core/services/mock-membro.backend';
import { MissaUltimaHoraComponent } from './missa-ultima-hora';

describe('MissaUltimaHoraComponent', () => {
  let fixture: ComponentFixture<MissaUltimaHoraComponent>;
  let c: MissaUltimaHoraComponent;
  let service: MissaService;
  let auth: ReturnType<typeof authMembros>;
  const el = () => fixture.nativeElement as HTMLElement;
  const estabilizar = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const preencher = async () => {
    c.form.setValue({
      titulo: 'Missa fictícia',
      data: '2026-11-15',
      horario: '20:00',
      is_solene: false,
      vagas_coroinhas: 2,
      vagas_acolitos: 1,
    });
    await estabilizar();
  };
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-25T12:00:00Z'));
    auth = authMembros(['ADMINISTRADOR']);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'missa-ultima-hora/:id', children: [] }]),
        { provide: AuthService, useValue: auth },
        { provide: CALENDARIO_BACKEND, useExisting: MockCalendarioBackend },
        { provide: MISSA_BACKEND, useExisting: MockMissaBackend },
      ],
    });
    fixture = TestBed.createComponent(MissaUltimaHoraComponent);
    c = fixture.componentInstance;
    service = TestBed.inject(MissaService);
    await estabilizar();
  });
  afterEach(() => vi.useRealTimers());

  it('mostra erros nos campos e orienta abrir mês inexistente sem gravar', async () => {
    const criar = vi.spyOn(service, 'criar');
    await c.salvar();
    await estabilizar();
    expect(el().querySelector('#erro-titulo')?.textContent).toContain('Informe um título');
    expect(el().querySelector('#erro-data')?.textContent).toContain('futuro');
    await preencher();
    c.form.controls.data.setValue('2027-01-15');
    await estabilizar();
    await c.salvar();
    await estabilizar();
    expect(el().textContent).toContain('Abra o calendário deste mês');
    expect(criar).not.toHaveBeenCalled();
  });
  it('preserva o ID, a mensagem e a seleção após falha de convocação sem cadastrar de novo', async () => {
    await preencher();
    c.selecionados.set([1]);
    c.mensagem.set('Urgência fictícia');
    const criar = vi.spyOn(service, 'criar');
    const enviar = vi
      .spyOn(service, 'convocar')
      .mockReturnValueOnce(
        throwError(
          () => new HttpErrorResponse({ status: 400, error: { detail: 'Envio recusado' } }),
        ),
      );
    expect(c.podeConvocar()).toBe(true);
    await c.salvar(true);
    await estabilizar();
    expect(c.id()).toBeGreaterThan(0);
    expect(c.selecionados()).toEqual([1]);
    expect(c.mensagem()).toBe('Urgência fictícia');
    expect(el().textContent).toContain('Envio recusado');
    await c.convocar();
    await estabilizar();
    expect(criar).toHaveBeenCalledTimes(1);
    expect(enviar).toHaveBeenCalledTimes(2);
    expect(c.detalhe()?.escalados).toHaveLength(1);
    expect(el().textContent).toContain('Envio registrado');
  });
  it('limita seleção por pastoral e exige salvar alterações antes de convocar', async () => {
    await preencher();
    await c.salvar();
    await estabilizar();
    c.selecionados.set([1]);
    expect(c.podeConvocar()).toBe(true);
    c.form.controls.titulo.setValue('Alterada');
    await estabilizar();
    expect(c.podeConvocar()).toBe(false);
    expect(el().textContent).toContain('Salve as alterações');
    await c.salvar();
    await estabilizar();
    expect(c.podeConvocar()).toBe(true);
    c.form.controls.vagas_coroinhas.setValue(0);
    await estabilizar();
    expect(c.selecaoValida()).toBe(false);
    expect(c.podeConvocar()).toBe(false);
  });
  it('impede cliques duplicados enquanto aguarda criação', async () => {
    await preencher();
    const resposta = new Subject<{ id: number; titulo: string; esporadica: boolean }>();
    const criar = vi.spyOn(service, 'criar').mockReturnValue(resposta);
    const primeira = c.salvar();
    const segunda = c.salvar();
    expect(c.ocupado()).toBe(true);
    expect(criar).toHaveBeenCalledTimes(1);
    resposta.error(new HttpErrorResponse({ status: 400, error: { titulo: ['Título recusado'] } }));
    await Promise.all([primeira, segunda]);
    await estabilizar();
    expect(c.form.controls.titulo.value).toBe('Missa fictícia');
    expect(el().querySelector('#erro-titulo')?.textContent).toContain('Título recusado');
  });
  it('não repete envio com resultado incerto', async () => {
    await preencher();
    await c.salvar();
    await estabilizar();
    c.selecionados.set([1]);
    const enviar = vi
      .spyOn(service, 'convocar')
      .mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    await c.convocar();
    await estabilizar();
    expect(c.envioIncerto()).toBe(true);
    expect(c.podeConvocar()).toBe(false);
    await c.convocar();
    expect(enviar).toHaveBeenCalledTimes(1);
    expect(el().textContent).toContain('Não repita a convocação');
  });
  it('exibe envio, pendência e falha individual sem afirmar entrega ou reenviar', async () => {
    const membros = TestBed.inject(MockMembroBackend);
    await Promise.all(
      [2, 3].map(
        (id) =>
          new Promise<void>((resolve) => membros.decidir(id, 'APROVAR').subscribe(() => resolve())),
      ),
    );
    await preencher();
    c.form.controls.vagas_coroinhas.setValue(3);
    await estabilizar();
    await c.salvar();
    await estabilizar();
    c.selecionados.set([1, 2, 3]);
    vi.spyOn(service, 'convocar').mockReturnValue(
      of({
        mensagem: 'Resultado parcial',
        convocados: [
          { membro_id: 1, nome: 'Pessoa A', status_envio: 'ENVIADO' },
          { membro_id: 2, nome: 'Pessoa B', status_envio: 'PENDENTE' },
          { membro_id: 3, nome: 'Pessoa C', status_envio: 'FALHA' },
        ],
      }),
    );
    await c.convocar();
    await estabilizar();
    expect(el().textContent).toContain('Envio registrado');
    expect(el().textContent).toContain('Pendente de envio');
    expect(el().textContent).toContain('Falha no envio');
    expect(el().textContent).toContain('não comprova entrega');
    expect(c.selecionados()).toEqual([]);
  });
  it('bloqueia exclusão com escalados e horário/quantidade que exigem notificar escala publicada', async () => {
    await preencher();
    await c.salvar();
    await estabilizar();
    c.selecionados.set([1]);
    await c.convocar();
    await estabilizar();
    expect(c.motivoExclusao()).toContain('membros escalados');
    c.detalhe.update((d) => ({ ...d!, escala_publicada: true }));
    c.form.controls.horario.setValue('21:00');
    c.form.controls.vagas_coroinhas.setValue(3);
    await estabilizar();
    const atualizar = vi.spyOn(service, 'atualizar');
    await c.salvar();
    expect(c.erros()['data_hora']).toContain('escala publicada');
    expect(c.erros()['vagas_coroinhas']).toContain('notificar');
    expect(atualizar).not.toHaveBeenCalled();
  });
  it('cancelar confirmação não exclui e troca de perfil bloqueia operações', async () => {
    await preencher();
    await c.salvar();
    await estabilizar();
    const excluir = vi.spyOn(service, 'excluir');
    c.confirmarExclusao.set(true);
    await estabilizar();
    (el().querySelector('[cdkFocusInitial]') as HTMLButtonElement).click();
    await estabilizar();
    expect(el().querySelector('[role=dialog]')).toBeNull();
    expect(excluir).not.toHaveBeenCalled();
    auth.currentUser.update((u) => ({ ...u!, perfis: ['COORDENADOR'] }));
    await estabilizar();
    expect(c.podeGravar()).toBe(false);
    await c.salvar();
    await c.excluir();
    expect(excluir).not.toHaveBeenCalled();
  });
});

// Exercita a navegação real: a passagem de criação para edição não pode reiniciar
// o formulário nem deixar o Router preso à URL de criação.
describe('Missa de última hora — navegação', () => {
  afterEach(() => vi.useRealTimers());
  it('preserva criação/convocação na URL do ID e permite iniciar outra missa pelo menu', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-25T12:00:00Z'));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ matcher: missaUltimaHoraMatcher, component: MissaUltimaHoraComponent }]),
        { provide: AuthService, useValue: authMembros() },
        { provide: CALENDARIO_BACKEND, useExisting: MockCalendarioBackend },
        { provide: MISSA_BACKEND, useExisting: MockMissaBackend },
      ],
    });
    const harness = await RouterTestingHarness.create('/missa-ultima-hora');
    const c = harness.routeDebugElement!.componentInstance as MissaUltimaHoraComponent;
    c.form.setValue({
      titulo: 'Missa navegável',
      data: '2026-11-15',
      horario: '20:00',
      is_solene: false,
      vagas_coroinhas: 2,
      vagas_acolitos: 1,
    });
    harness.detectChanges();
    await harness.fixture.whenStable();
    c.selecionados.set([1]);
    await c.salvar(true);
    harness.detectChanges();
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe(`/missa-ultima-hora/${c.id()}`);
    expect(c.detalhe()?.escalados).toHaveLength(1);
    expect(c.resultado()?.convocados).toHaveLength(1);
    await harness.navigateByUrl('/missa-ultima-hora');
    expect(c.id()).toBeNull();
    expect(c.form.controls.titulo.value).toBe('');
    await harness.navigateByUrl('/missa-ultima-hora/invalida');
    expect(c.rotaInvalida()).toBe(true);
    expect(c.podeGravar()).toBe(false);
    await harness.navigateByUrl('/missa-ultima-hora/999999');
    await harness.fixture.whenStable();
    expect(c.detalhe()).toBeNull();
    expect(c.podeGravar()).toBe(false);
    expect(c.erro()).toContain('não encontrado');
  });
});
