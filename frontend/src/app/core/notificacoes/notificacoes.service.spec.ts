import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '../auth/auth.service';
import { authStub } from '../../../testing/auth-stub';
import { CALENDARIO_API } from '../services/calendario-api';
import { MembroService } from '../services/membro.service';
import { NotificacoesService } from './notificacoes.service';
import { signal } from '@angular/core';

describe('NotificacoesService', () => {
  function setup(whatsappModo?: 'manual' | 'automatico', conectado = false) {
    const stub = authStub('ADMINISTRADOR');
    if (whatsappModo) {
      stub.currentUser.set({ ...stub.currentUser()!, whatsapp_modo: whatsappModo });
    }
    const api = {
      meses: vi.fn().mockReturnValue(of([])),
      dashboard: vi.fn().mockReturnValue(of(null)),
      whatsappStatus: vi.fn().mockReturnValue(
        of({
          estado: conectado ? 'open' : 'close',
          conectado,
          desde: '2026-10-01T00:00:00Z',
          verificado_em: '2026-10-01T00:00:00Z',
          modo: whatsappModo ?? 'automatico',
        }),
      ),
    };
    const membros = {
      membros: signal([]),
      pendentes: signal([]),
      listar: vi.fn().mockReturnValue(of([])),
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: stub },
        { provide: CALENDARIO_API, useValue: api },
        { provide: MembroService, useValue: membros },
      ],
    });
    return { service: TestBed.inject(NotificacoesService), api, stub };
  }

  it('não consulta whatsappStatus nem exibe alerta em modo manual', async () => {
    const { service, api } = setup('manual', false);
    await service.atualizar(true);
    expect(api.whatsappStatus).not.toHaveBeenCalled();
    expect(service.itens().some((i) => i.id === 'whatsapp')).toBe(false);
  });

  it('consulta whatsappStatus e exibe alerta quando desconectado em modo automático', async () => {
    const { service, api } = setup('automatico', false);
    await service.atualizar(true);
    expect(api.whatsappStatus).toHaveBeenCalledTimes(1);
    expect(service.itens().some((i) => i.id === 'whatsapp')).toBe(true);
  });

  it('mantém consulta e alerta quando whatsapp_modo não está definido', async () => {
    const { service, api } = setup(undefined, false);
    await service.atualizar(true);
    expect(api.whatsappStatus).toHaveBeenCalledTimes(1);
    expect(service.itens().some((i) => i.id === 'whatsapp')).toBe(true);
  });

  it('não exibe alerta se whatsappStatus retornar modo manual', async () => {
    const { service, api } = setup(undefined, false);
    api.whatsappStatus.mockReturnValue(
      of({
        estado: 'close',
        conectado: false,
        desde: '2026-10-01T00:00:00Z',
        verificado_em: '2026-10-01T00:00:00Z',
        modo: 'manual',
      }),
    );
    await service.atualizar(true);
    expect(service.itens().some((i) => i.id === 'whatsapp')).toBe(false);
  });
});
