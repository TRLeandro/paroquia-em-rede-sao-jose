import { TestBed } from '@angular/core/testing';
import { afterEach, expect, it } from 'vitest';
import { EditorPermissoesComponent } from './editor-permissoes';
import { CATALOGO_ACESSOS } from '../../core/auth/catalogo-acessos';
import { assuntoPermissao, ORDEM_ASSUNTOS } from './acessos.api';
import { ToastService } from '../../shared/services/toast.service';

function editor() {
  const fixture = TestBed.createComponent(EditorPermissoesComponent);
  fixture.componentRef.setInput('catalogo', CATALOGO_ACESSOS);
  fixture.componentRef.setInput('pastorais', [
    { id: 1, nome: 'Coroinhas' },
    { id: 2, nome: 'Acólitos' },
  ]);
  fixture.detectChanges();
  return fixture;
}
afterEach(() => TestBed.resetTestingModule());
it('expande somente ações por pastoral e preserva seleções ao recolher', () => {
  const f = editor(),
    c = f.componentInstance;
  expect(f.nativeElement.querySelectorAll('.scope-editor')).toHaveLength(0);
  expect(f.nativeElement.querySelectorAll('button.permission-title')).toHaveLength(
    CATALOGO_ACESSOS.filter((p) => p.alcance === 'POR_PASTORAL').length,
  );
  c.pastoral('membros.editar', 1, true);
  c.expandir('membros.editar');
  f.detectChanges();
  expect(
    f.nativeElement.querySelector('[aria-label="Remover Coroinhas de Editar membros"]'),
  ).not.toBeNull();
  c.expandir('membros.editar');
  f.detectChanges();
  expect(f.nativeElement.querySelectorAll('.scope-editor')).toHaveLength(0);
  expect(c.valor('membros.editar').pastorais).toEqual([1]);
});
it('mantém próximas as permissões do mesmo assunto, sem separar por alcance', () => {
  const f = editor();
  const linhas = Array.from(
    f.nativeElement.querySelectorAll('.permission-row:not(.headings)'),
  ) as HTMLElement[];
  const assuntos = linhas.map((linha) =>
    assuntoPermissao(linha.querySelector('input')!.getAttribute('name')!),
  );
  expect(assuntos).toEqual([...assuntos].sort((a, b) => a - b));
  expect(assuntos.every((a) => a < ORDEM_ASSUNTOS.length)).toBe(true);
});
it('concede consultas dependentes no alcance da edição, sem ampliar edição', () => {
  const c = editor().componentInstance;
  c.pastoral('membros.consultar', 2, true);
  c.permitir('membros.consultar', true);
  c.pastoral('membros.editar', 1, true);
  c.permitir('membros.editar', true);
  expect(c.valor('membros.consultar').pastorais.sort()).toEqual([1, 2]);
  expect(c.valor('membros.editar').pastorais).toEqual([1]);
  expect(c.valor('pastorais.consultar').permitido).toBe(false);
});
it('agrupa as permissões pela tela em que valem', () => {
  const f = editor();
  f.detectChanges();
  const titulos = Array.from(f.nativeElement.querySelectorAll('.permission-screen')).map((e) =>
    (e as HTMLElement).textContent!.trim(),
  );
  expect(titulos).toContain('Membros');
  expect(titulos).toContain('Configurações, pastorais e funções');
  expect(new Set(titulos).size).toBe(titulos.length);
});
it('negar consulta retira ações dependentes e explica antes de salvar', () => {
  const c = editor().componentInstance;
  c.pastoral('membros.editar', 1, true);
  c.permitir('membros.editar', true);
  c.permitir('membros.consultar', false);
  expect(c.valor('membros.editar').permitido).toBe(false);
  expect(c.aviso()).toContain('dependem');
  expect(TestBed.inject(ToastService).toasts()[0]).toMatchObject({
    type: 'info',
    message: c.aviso(),
  });
});
it('permitir tudo concede todas as pastorais e negar tudo preserva os alcances', () => {
  const c = editor().componentInstance;
  c.pastoral('membros.editar', 1, true);
  c.massa(true);
  expect(c.valor('membros.editar').pastorais).toEqual([]);
  expect(c.valor('membros.editar').todas_pastorais).toBe(true);
  expect(
    c
      .catalogo()
      .filter((p) => p.alcance === 'POR_PASTORAL')
      .every((p) => c.valor(p.codigo).todas_pastorais),
  ).toBe(true);
  expect(
    c
      .catalogo()
      .filter((p) => p.alcance !== 'POR_PASTORAL')
      .every((p) => !c.valor(p.codigo).todas_pastorais),
  ).toBe(true);
  expect(c.valor('membros.cadastrar').pastorais).toEqual([]);
  c.massa(false);
  expect(c.value().every((p) => !p.permitido)).toBe(true);
});
it('seletor mostra etiqueta removível e Todas é diferente da lista nominal', () => {
  const f = editor(),
    c = f.componentInstance;
  c.pastoral('membros.editar', 1, true);
  c.expandir('membros.editar');
  f.detectChanges();
  const remover = f.nativeElement.querySelector(
    '[aria-label="Remover Coroinhas de Editar membros"]',
  ) as HTMLButtonElement;
  expect(remover).not.toBeNull();
  remover.click();
  expect(c.valor('membros.editar').pastorais).toEqual([]);
  c.todas('membros.editar', true);
  expect(c.valor('membros.editar').todas_pastorais).toBe(true);
  expect(c.valor('membros.editar').pastorais).toEqual([]);
});
