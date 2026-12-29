import { usuarioTeste } from '../../../../testing/auth-stub';
import { CALENDARIO_API } from '../../../core/services/calendario-api';
import { of } from 'rxjs';
import { ViewportScroller } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, Subject, throwError } from 'rxjs';
import { authMembros, providersMembros } from '../../../../testing/membros';
import { MembroService } from '../../../core/services/membro.service';
import { MembroDetalhe } from '../../../core/models/membro.model';
import { ToastService } from '../../../shared/services/toast.service';
import { PerfilMembroComponent } from './perfil-membro';
describe('Perfil dedicado do membro', () => {
  const params = new BehaviorSubject(convertToParamMap({ id: '2' }));
  let auth: ReturnType<typeof authMembros>;
  let linkLgpdMembro: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    params.next(convertToParamMap({ id: '2' }));
    auth = authMembros();
    linkLgpdMembro = vi.fn();
    TestBed.configureTestingModule({
      imports: [PerfilMembroComponent],
      providers: [
        provideRouter([]),
        ...providersMembros(auth),
        {
          provide: CALENDARIO_API,
          useValue: { funcoesMembro: () => of([]), linkLgpdMembro },
        },
        { provide: ViewportScroller, useValue: { scrollToPosition: vi.fn() } },
        { provide: ActivatedRoute, useValue: { paramMap: params } },
      ],
    });
  });
  function criar() {
    const f = TestBed.createComponent(PerfilMembroComponent);
    f.detectChanges();
    return f;
  }
  it('consulta detalhe por ID e mostra os dados reais completos, sem históricos simulados', () => {
    const service = TestBed.inject(MembroService);
    const obter = vi.spyOn(service, 'obterPorId');
    const f = criar();
    expect(obter).toHaveBeenCalledWith(2);
    expect(f.nativeElement.textContent).toContain('Beatrice Teste');
    expect(f.nativeElement.textContent).toContain('Responsável Teste');
    expect(f.nativeElement.textContent).not.toMatch(
      /auditoria|Histórico|Função Litúrgica|Não informado.*Não informado/,
    );
  });
  it('aviso iniciado no perfil preserva destinatário e envia ao responsável no mock explícito', () => {
    const f = criar();
    const c = f.componentInstance;
    c.abrirModalAviso(c.resumo()!);
    f.detectChanges();
    expect(c.avisoMembro()?.id).toBe(2);
    expect(f.nativeElement.querySelector('[role="dialog"]')).toBeTruthy();
    c.avisoTexto.set('Teste');
    c.enviarAviso();
    expect(c.isAvisoOpen()).toBe(false);
    expect(c.perfil()?.id).toBe(2);
  });
  it('não revela outro membro ao Coordenador quando a API recusa o acesso', () => {
    auth.currentUser.set(usuarioTeste('COORDENADOR'));
    params.next(convertToParamMap({ id: '5' }));
    const f = criar();
    expect(f.componentInstance.perfil()).toBeNull();
    expect(f.nativeElement.querySelector('[role="alert"]').textContent).toContain('permissão');
  });
  it('troca de ID cancela a resposta anterior para não exibir o membro errado', () => {
    const service = TestBed.inject(MembroService);
    const pending = new Subject<MembroDetalhe>();
    vi.spyOn(service, 'obterPorId').mockReturnValueOnce(pending);
    const f = criar();
    params.next(convertToParamMap({ id: '1' }));
    expect(f.componentInstance.perfil()?.id).toBe(1);
    expect(pending.observed).toBe(false);
  });
  it('desativação atualiza a situação no perfil após a resposta', () => {
    params.next(convertToParamMap({ id: '1' }));
    const f = criar();
    const c = f.componentInstance;
    c.abrirConfirmarDesativar(c.resumo()!);
    c.confirmarDesativacao();
    expect(c.perfil()?.ativo).toBe(false);
  });
  it('falha de detalhe mostra erro e permite repetir sem apresentar sucesso falso', () => {
    const service = TestBed.inject(MembroService);
    vi.spyOn(service, 'obterPorId').mockReturnValueOnce(throwError(() => ({ status: 500 })));
    const f = criar();
    expect(f.componentInstance.perfil()).toBeNull();
    f.componentInstance.tentarNovamente();
    expect(f.componentInstance.perfil()?.id).toBe(2);
  });
  it('enviarLinkLgpd abre wa.me seguro em modo manual e respeita anonimizado', () => {
    auth.currentUser.set({ ...auth.currentUser()!, whatsapp_modo: 'manual' });
    params.next(convertToParamMap({ id: '1' }));
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    linkLgpdMembro.mockReturnValueOnce(
      of({
        membro_id: 1,
        nome: 'Voluntário Aprovado',
        pastoral_id: 1,
        pastoral_nome: 'Coroinhas',
        menor: false,
        destinatario_nome: 'Voluntário Aprovado',
        destinatario_telefone: '63999990001',
        para_responsavel: false,
        sem_telefone: false,
        link: 'https://exemplo.test/l/tok-1',
        mensagem: 'Aceite LGPD',
        wa_url: 'https://wa.me/5563999990001?text=LGPD',
      }),
    );
    const f = criar();
    const toast = vi.spyOn(TestBed.inject(ToastService), 'success');
    const c = f.componentInstance;
    const membro = c.perfil()!;
    expect(c.podeEnviarLinkLgpd(membro)).toBe(true);
    expect(c.podeEnviarLinkLgpd({ ...membro, anonimizado: true })).toBe(false);

    c.enviarLinkLgpd(membro);
    expect(openSpy).toHaveBeenCalledWith(
      'https://wa.me/5563999990001?text=LGPD',
      '_blank',
      'noopener,noreferrer',
    );
    expect(toast).toHaveBeenCalledWith('Conversa aberta no WhatsApp para Voluntário Aprovado.');
    openSpy.mockRestore();
  });
  it('enviarLinkLgpd copia link quando sem_telefone é verdadeiro', async () => {
    auth.currentUser.set({ ...auth.currentUser()!, whatsapp_modo: 'manual' });
    params.next(convertToParamMap({ id: '1' }));
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    const originalExecCommand = document.execCommand;
    document.execCommand = vi.fn(() => true);
    linkLgpdMembro.mockReturnValueOnce(
      of({
        membro_id: 1,
        nome: 'Voluntário Aprovado',
        pastoral_id: 1,
        pastoral_nome: 'Coroinhas',
        menor: false,
        destinatario_nome: 'Voluntário Aprovado',
        destinatario_telefone: '',
        para_responsavel: false,
        sem_telefone: true,
        link: 'https://exemplo.test/l/tok-1',
        mensagem: 'Aceite LGPD',
        wa_url: '',
      }),
    );
    const f = criar();
    const infoSpy = vi.spyOn(TestBed.inject(ToastService), 'info');
    f.componentInstance.enviarLinkLgpd(f.componentInstance.perfil()!);
    await Promise.resolve();
    await Promise.resolve();
    expect(openSpy).not.toHaveBeenCalled();
    expect(infoSpy).toHaveBeenCalledWith(expect.stringContaining('Sem telefone cadastrado'));
    document.execCommand = originalExecCommand;
    openSpy.mockRestore();
  });
  it('enviarLinkLgpd exibe erro de segurança quando há telefone mas wa_url é insegura', () => {
    auth.currentUser.set({ ...auth.currentUser()!, whatsapp_modo: 'manual' });
    params.next(convertToParamMap({ id: '1' }));
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    linkLgpdMembro.mockReturnValueOnce(
      of({
        membro_id: 1,
        nome: 'Voluntário Aprovado',
        pastoral_id: 1,
        pastoral_nome: 'Coroinhas',
        menor: false,
        destinatario_nome: 'Voluntário Aprovado',
        destinatario_telefone: '63999990001',
        para_responsavel: false,
        sem_telefone: false,
        link: 'https://exemplo.test/l/tok-1',
        mensagem: 'Aceite LGPD',
        wa_url: 'javascript:alert(1)',
      }),
    );
    const f = criar();
    const errSpy = vi.spyOn(TestBed.inject(ToastService), 'error');
    const infoSpy = vi.spyOn(TestBed.inject(ToastService), 'info');
    f.componentInstance.enviarLinkLgpd(f.componentInstance.perfil()!);
    expect(openSpy).not.toHaveBeenCalled();
    expect(infoSpy).not.toHaveBeenCalled();
    expect(errSpy).toHaveBeenCalledWith('Não foi possível abrir o link do WhatsApp com segurança.');
    openSpy.mockRestore();
  });
  it('enviarLinkLgpd exibe toast de erro quando a API falha', () => {
    auth.currentUser.set({ ...auth.currentUser()!, whatsapp_modo: 'manual' });
    params.next(convertToParamMap({ id: '1' }));
    linkLgpdMembro.mockReturnValueOnce(
      throwError(() => ({ status: 503, error: { detail: 'Falha ao gerar link.' } })),
    );
    const f = criar();
    const errSpy = vi.spyOn(TestBed.inject(ToastService), 'error');
    f.componentInstance.enviarLinkLgpd(f.componentInstance.perfil()!);
    expect(errSpy).toHaveBeenCalledWith('Falha ao gerar link.');
  });
  it('exibe "Não informada" quando data_nascimento é null', () => {
    const service = TestBed.inject(MembroService);
    vi.spyOn(service, 'obterPorId').mockReturnValueOnce(
      of({
        id: 1,
        nome: 'Importado Sem Data',
        data_nascimento: null,
        telefone: '63999990001',
        pastoral_id: 1,
        pastoral: { id: 1, nome: 'Coroinhas' },
        status_aprovacao: 'APROVADO',
        ativo: true,
        responsavel: null,
        data_consentimento_lgpd: null,
      }),
    );
    const f = criar();
    expect(f.componentInstance.idade(f.componentInstance.perfil()!)).toBeNull();
    expect(f.nativeElement.textContent).toContain('Não informada');
  });
});
