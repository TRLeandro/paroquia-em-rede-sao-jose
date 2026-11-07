import { expect, it } from 'vitest';
import { usuarios } from './mock-data';
import { pode, canAccessRoute, safeReturnUrl, primeiraRota } from './permissions';
const conta = {
  ...usuarios[0],
  raiz: false,
  permissoes: [
    { codigo: 'membros.consultar', permitido: true, todas_pastorais: false, pastorais: [1, 2] },
    { codigo: 'membros.editar', permitido: true, todas_pastorais: false, pastorais: [1] },
  ],
};
it('distingue consulta e edição por pastoral', () => {
  expect(pode(conta, 'membros.consultar', 2)).toBe(true);
  expect(pode(conta, 'membros.editar', 2)).toBe(false);
  expect(pode(conta, 'membros.editar', 1)).toBe(true);
});
it('nega acesso por padrão e não concede gestão pelo nome', () => {
  expect(pode(conta, 'acessos.gerenciar')).toBe(false);
  expect(canAccessRoute('/usuarios', conta)).toBe(false);
  expect(pode({ ...conta, permissoes: [] }, 'membros.consultar')).toBe(false);
});
it('raiz tem ações atuais e futuras', () => {
  expect(pode({ ...conta, raiz: true }, 'futura.acao', 999)).toBe(true);
});
it('todas inclui futuras; lista nominal não', () => {
  expect(pode(conta, 'membros.consultar', 99)).toBe(false);
  expect(
    pode(
      {
        ...conta,
        permissoes: [
          { codigo: 'membros.consultar', permitido: true, todas_pastorais: true, pastorais: [] },
        ],
      },
      'membros.consultar',
      99,
    ),
  ).toBe(true);
});
it('ações globais não são restringidas por filtro de pastoral', () => {
  expect(
    pode(
      {
        ...conta,
        permissoes: [
          { codigo: 'escalas.publicar', permitido: true, todas_pastorais: false, pastorais: [] },
        ],
      },
      'escalas.publicar',
      2,
    ),
  ).toBe(true);
});
it.each(['https://evil.org', '//evil.org', '/\\evil.org', '/%5cevil.org', '/inexistente', '/%ZZ'])(
  'rejeita retorno externo/inválido %s',
  (url) => expect(safeReturnUrl(url, conta)).toBe(primeiraRota(conta)),
);
it('preserva destino autorizado com parâmetros', () => {
  expect(safeReturnUrl('/membros?page=2', conta)).toBe('/membros?page=2');
});
it('conta sem capacidades vai para sem-acesso', () => {
  expect(primeiraRota({ ...conta, permissoes: [] })).toBe('/sem-acesso');
});
