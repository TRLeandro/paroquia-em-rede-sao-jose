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
import { PerfilMembroComponent } from './perfil-membro';
describe('Perfil dedicado do membro', () => {
  const params = new BehaviorSubject(convertToParamMap({ id: '2' }));
  let auth: ReturnType<typeof authMembros>;
  beforeEach(() => {
    params.next(convertToParamMap({ id: '2' }));
    auth = authMembros();
    TestBed.configureTestingModule({
      imports: [PerfilMembroComponent],
      providers: [
        provideRouter([]),
        ...providersMembros(auth),
        { provide: CALENDARIO_API, useValue: { funcoesMembro: () => of([]) } },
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
});
