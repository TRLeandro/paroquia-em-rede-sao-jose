import { usuarioTeste } from '../../../testing/auth-stub';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { BehaviorSubject, throwError } from 'rxjs';
import { authMembros, providersMembros } from '../../../testing/membros';
import { MembroService } from '../../core/services/membro.service';
import { ToastService } from '../../shared/services/toast.service';
import { MembrosComponent } from './membros';

describe('MembrosComponent integrado', () => {
  let component: MembrosComponent;
  let fixture: ComponentFixture<MembrosComponent>;
  let auth: ReturnType<typeof authMembros>;
  let service: MembroService;
  let params: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  beforeEach(async () => {
    auth = authMembros();
    params = new BehaviorSubject(convertToParamMap({}));
    await TestBed.configureTestingModule({
      imports: [MembrosComponent],
      providers: [
        provideRouter([]),
        ...providersMembros(auth),
        { provide: ActivatedRoute, useValue: { queryParamMap: params } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(MembrosComponent);
    component = fixture.componentInstance;
    service = TestBed.inject(MembroService);
    fixture.detectChanges();
  });
  it('preserva a rota de novo membro e usa pastorais do catálogo', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('a[href="/membros/novo"]')).toBeTruthy();
    component.situacaoMenu.set(true);
    fixture.detectChanges();
    expect(el.querySelectorAll('[role="menuitemradio"]')).toHaveLength(4);
    expect(el.querySelector('.esc-past-btn')).toBeTruthy();
    expect(component.todosMembros()).toHaveLength(5);
  });
  it('filtra o resumo HTTP sem depender de pastoral_id ausente nem IDs fixos', () => {
    component.pastorais.set([{ id: 42, nome: 'Coroinhas' }]);
    component.selecionarPastoral(42);
    expect(component.membrosFiltrados()).toHaveLength(4);
    expect(component.membrosFiltrados().every((m) => m.pastoral === 'Coroinhas')).toBe(true);
    component.filtrarStatusAprovacao('PENDENTE');
    expect(component.membrosFiltrados()).toHaveLength(2);
    component.filtrarAtivo(false);
    expect(component.membrosFiltrados()).toHaveLength(0);
  });
  it('restaura e limpa os filtros ao navegar pelo histórico da URL', () => {
    params.next(
      convertToParamMap({
        status_aprovacao: 'PENDENTE',
        ativo: 'true',
        search: 'Pedro',
        pastoral_id: '1',
      }),
    );
    expect(component.membrosFiltrados()).toHaveLength(1);
    params.next(convertToParamMap({}));
    expect(component.statusAprovacaoFilter()).toBe('');
    expect(component.ativoFilter()).toBeNull();
    expect(component.selectedPastoralId()).toBeNull();
    expect(component.searchQuery()).toBe('');
    expect(component.membrosFiltrados()).toHaveLength(5);
  });
  it('lista não oferece desativação (fica no perfil) e permite edição ao Pároco', () => {
    auth.currentUser.set(usuarioTeste('COORDENADOR'));
    fixture.detectChanges();
    component.carregarMembros();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('[aria-label="Desativar membro"]')).toHaveLength(
      0,
    );
    auth.currentUser.set(usuarioTeste('PAROCO'));
    fixture.detectChanges();
    component.carregarMembros();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('a.link-membro').length).toBeGreaterThan(0);
    expect(fixture.nativeElement.querySelectorAll('[aria-label="Desativar membro"]')).toHaveLength(
      0,
    );
  });
  it('encaminha edição ao formulário existente', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    component.abrirEditarMembro(component.todosMembros()[0]);
    expect(navigate).toHaveBeenCalledWith(['/membros', 1, 'editar']);
  });
  it('lista todos os membros e mantém o contador de caracteres do aviso', () => {
    expect(fixture.nativeElement.querySelectorAll('.tr-membro')).toHaveLength(5);
    component.abrirModalAviso(component.todosMembros()[0]);
    component.aplicarTemplateAviso(component.templatesAviso[0]);
    expect(component.caracteresRestantes()).toBe(300 - component.avisoTexto().length);
    component.avisoTexto.set(' ');
    component.enviarAviso();
    expect(component.avisoTentouEnviar()).toBe(true);
  });
  it('usa o responsável no mock explícito e mostra sucesso após a resposta', () => {
    const toast = vi.spyOn(TestBed.inject(ToastService), 'success');
    component.abrirModalAviso(component.todosMembros().find((m) => m.id === 2)!);
    component.avisoTexto.set('Aviso de teste');
    component.enviarAviso();
    expect(component.isAvisoOpen()).toBe(false);
    expect(toast).toHaveBeenCalledWith(expect.stringContaining('responsável de Beatrice'));
  });
  it('preserva modal de aviso e não anuncia sucesso quando a API falha', () => {
    vi.spyOn(service, 'enviarAviso').mockReturnValue(throwError(() => ({ status: 403 })));
    const toast = vi.spyOn(TestBed.inject(ToastService), 'success');
    component.abrirModalAviso(component.todosMembros()[0]);
    component.avisoTexto.set('Aviso de teste');
    component.enviarAviso();
    expect(component.isAvisoOpen()).toBe(true);
    expect(toast).not.toHaveBeenCalled();
  });
  it('não desativa localmente quando a API rejeita a operação', () => {
    vi.spyOn(service, 'desativar').mockReturnValue(throwError(() => ({ status: 500 })));
    const membro = component.todosMembros()[0];
    component.abrirConfirmarDesativar(membro);
    component.confirmarDesativacao();
    expect(component.isConfirmarDesativarOpen()).toBe(true);
    expect(component.todosMembros()[0].ativo).toBe(true);
  });
  it('preserva desativação de aprovado e ativo da develop', () => {
    component.abrirConfirmarDesativar(component.todosMembros()[1]);
    expect(component.isConfirmarDesativarOpen()).toBe(false);
    component.abrirConfirmarDesativar(component.todosMembros()[0]);
    component.confirmarDesativacao();
    expect(component.isConfirmarDesativarOpen()).toBe(false);
    expect(component.todosMembros()[0].ativo).toBe(false);
  });
  it('Coordenador vê só sua pastoral e não pode selecionar outra nem pela URL', () => {
    auth.currentUser.set(usuarioTeste('COORDENADOR'));
    component.carregarMembros();
    params.next(convertToParamMap({ pastoral_id: '2' }));
    fixture.detectChanges();
    expect(component.pastoraisVisiveis().map((p) => p.id)).toEqual([1]);
    expect(component.selectedPastoralId()).toBe(1);
    expect(component.membrosFiltrados().every((m) => m.pastoral_id === 1)).toBe(true);
    expect(fixture.nativeElement.querySelector('.esc-past-btn')).toBeNull();
    component.selecionarPastoral(2);
    expect(component.selectedPastoralId()).toBe(1);
  });
  it('Pároco com perfil Coordenador mantém visão global e envia a todas as pastorais', () => {
    auth.currentUser.set(usuarioTeste('PAROCO'));
    component.carregarMembros();
    fixture.detectChanges();
    expect(component.pastoraisVisiveis()).toHaveLength(2);
    expect(component.authService.podeAvisar(component.todosMembros()[0])).toBe(true);
    expect(
      component.authService.podeAvisar(component.todosMembros().find((m) => m.id === 5)!),
    ).toBe(true);
  });
  it('Pároco sem perfil adicional pode enviar aviso', () => {
    auth.currentUser.set(usuarioTeste('PAROCO'));
    component.carregarMembros();
    fixture.detectChanges();
    // O aviso é enviado pelo perfil do membro; a linha da lista só abre o perfil.
    expect(fixture.nativeElement.querySelectorAll('.action-btn-aviso').length).toBe(0);
    const send = vi.spyOn(service, 'enviarAviso');
    component.abrirModalAviso(component.todosMembros()[0]);
    component.avisoTexto.set('Teste');
    component.enviarAviso();
    expect(component.isAvisoOpen()).toBe(false);
    expect(send).toHaveBeenCalled();
  });
  it('abre perfil dedicado e abrevia nomes sem alterar busca por nome completo', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    component.abrirVisualizarPerfil(component.todosMembros()[0]);
    expect(navigate).toHaveBeenCalledWith(['/membros', 1]);
    expect(component.abreviarNome('Lucas Oliveira Prado')).toBe('Lucas O. P.');
    expect(component.abreviarNome('Ana')).toBe('Ana');
    expect(fixture.nativeElement.textContent).not.toContain('Responsável Teste');
    expect(fixture.nativeElement.textContent).not.toContain('Não informado Não informado');
  });
  it.each([null, { nome: 'Responsável', telefone: '123' }])(
    'não usa telefone próprio do menor sem contato válido do responsável: %s',
    (responsavel) => {
      const membro = { ...component.todosMembros()[1], telefone: '63999990001', responsavel };
      component.abrirModalAviso(membro);
      component.avisoTexto.set('Mensagem preservada');
      fixture.detectChanges();
      expect(component.telefoneDestinoValido()).toBe(false);
      const send = vi.spyOn(service, 'enviarAviso');
      component.enviarAviso();
      expect(send).not.toHaveBeenCalled();
      expect(fixture.nativeElement.querySelector('a[href="/membros/2/editar"]')).toBeTruthy();
      expect(fixture.nativeElement.querySelector('.modal-footer .btn-primary').disabled).toBe(true);
    },
  );
  it.each([
    [400, 'telefone'],
    [403, 'permissão'],
    [0, 'conexão'],
    [500, 'indisponível'],
  ])('mostra a falha %s no aviso do canto sem perder a mensagem', (status, texto) => {
    vi.spyOn(service, 'enviarAviso').mockReturnValue(throwError(() => ({ status })));
    const toast = vi.spyOn(TestBed.inject(ToastService), 'error');
    component.abrirModalAviso(component.todosMembros()[0]);
    component.avisoTexto.set('Mensagem preservada');
    component.enviarAviso();
    fixture.detectChanges();
    expect(toast).toHaveBeenCalledWith(expect.stringContaining(texto));
    expect(component.avisoTexto()).toBe('Mensagem preservada');
    expect(fixture.nativeElement.querySelector('.modal-body [role="alert"]')).toBeNull();
  });
});
