import { Component, input, output, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { of } from 'rxjs';
import { CoordenadoresComponent } from './coordenadores';
import { COORDENACOES_API, DadosCoordenacoes } from './coordenacoes.api';
import { ACESSOS_API } from '../usuarios/acessos.api';
import { AuthService } from '../../core/auth/auth.service';
import { ToastService } from '../../shared/services/toast.service';
import { DialogoComponent } from '../../shared/components/dialogo/dialogo';
@Component({ selector: 'app-dialogo', template: '<ng-content />' })
class DialogoStub {
  title = input('');
  width = input('');
  height = input<string | null>(null);
  closed = output<void>();
}
const dados: DadosCoordenacoes = {
  pode_configurar: false,
  pastorais: [
    { id: 1, nome: 'Pastoral A' },
    { id: 2, nome: 'Pastoral B' },
  ],
  configuracoes: [
    {
      pastoral_id: null,
      version: 1,
      modelos: [
        { id: 11, nome: 'Modelo A' },
        { id: 22, nome: 'Modelo B' },
      ],
    },
  ],
  pessoas: [
    { id: 9, nome: 'Pessoa fictícia', pastoral_id: null, tem_conta: true, conta_ativa: true },
    { id: 20, nome: 'Membro fictício', pastoral_id: 2, tem_conta: true, conta_ativa: true },
  ],
  nomeacoes: [
    {
      id: 1,
      version: 1,
      usuario_id: 99,
      pessoa_id: 9,
      nome: 'Pessoa fictícia',
      pastoral_id: 1,
      modelo_nome: 'Modelo A',
    },
    {
      id: 2,
      version: 1,
      usuario_id: 98,
      pessoa_id: 30,
      nome: 'Outra pessoa',
      pastoral_id: 2,
      modelo_nome: 'Modelo B',
    },
  ],
};
let c: CoordenadoresComponent;
const grupos = vi.fn(() => of([]));
beforeEach(() => {
  grupos.mockClear();
  TestBed.configureTestingModule({
    providers: [
      { provide: COORDENACOES_API, useValue: { carregar: () => of(structuredClone(dados)) } },
      { provide: ACESSOS_API, useValue: { grupos } },
      { provide: AuthService, useValue: { currentUser: signal(null) } },
      { provide: ToastService, useValue: { success: vi.fn(), error: vi.fn() } },
    ],
  });
  TestBed.overrideComponent(CoordenadoresComponent, {
    remove: { imports: [DialogoComponent] },
    add: { imports: [DialogoStub] },
  });
  c = TestBed.runInInjectionContext(() => new CoordenadoresComponent());
  c.dados.set(structuredClone(dados));
});
afterEach(() => TestBed.resetTestingModule());
it('lista concessões de todas as pastorais autorizadas e pesquisa sem acentos', () => {
  expect(c.nomeacoes()).toHaveLength(2);
  c.busca.set('FICTICIA');
  expect(c.nomeacoesFiltradas().map((n) => n.id)).toEqual([1]);
});
it('altera uma concessão pelo ID sem escolher nem recortar pastoral', () => {
  c.alterarNomeacao(9, 1);
  expect(c.nomeacaoId()).toBe(1);
  expect(c.modelos().map((m) => m.id)).toEqual([11, 22]);
});
it('não carrega a gestão de modelos para operador sem permissão', async () => {
  await c.abrirConfiguracao();
  expect(grupos).not.toHaveBeenCalled();
  expect(c.aba()).toBe('acesso');
});
it('oculta a aba de configuração e deixa a listagem sem filtro de pastoral', async () => {
  const fixture = TestBed.createComponent(CoordenadoresComponent);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  expect(el.querySelectorAll('[role="tab"]')).toHaveLength(2);
  expect(el.textContent).not.toContain('Configurar grupos');
  expect(el.querySelectorAll('select')).toHaveLength(0);
  expect(el.querySelectorAll('.access-person')).toHaveLength(2);
});
