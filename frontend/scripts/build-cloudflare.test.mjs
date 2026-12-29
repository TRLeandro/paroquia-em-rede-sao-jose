import assert from 'node:assert/strict';
import test from 'node:test';

import { API_URL_PADRAO, normalizarApiUrl } from './build-cloudflare.mjs';

test('usa URL padrão quando API_URL está ausente ou vazia', () => {
  assert.equal(normalizarApiUrl(undefined), API_URL_PADRAO);
  assert.equal(normalizarApiUrl(''), API_URL_PADRAO);
  assert.equal(normalizarApiUrl('   '), API_URL_PADRAO);
});

test('mantém URL HTTPS válida e remove barras finais', () => {
  assert.equal(
    normalizarApiUrl('https://api-saojose.paroquiaemrede.com.br/api'),
    'https://api-saojose.paroquiaemrede.com.br/api',
  );
  assert.equal(
    normalizarApiUrl('  https://api-saojose.paroquiaemrede.com.br/api///  '),
    'https://api-saojose.paroquiaemrede.com.br/api',
  );
});

test('aceita caminho relativo same-origin e remove barras finais', () => {
  assert.equal(normalizarApiUrl('/api'), '/api');
  assert.equal(normalizarApiUrl('/api/'), '/api');
  assert.equal(normalizarApiUrl('/v1/api//'), '/v1/api');
});

test('rejeita HTTP inseguro e formatos inválidos', () => {
  const invalidas = [
    'http://api-saojose.paroquiaemrede.com.br/api',
    'javascript:alert(1)',
    '//api-saojose.paroquiaemrede.com.br/api',
    '/',
    '/api?foo=1',
    '/api#hash',
    '/api com espaco',
    'https://user:pass@api-saojose.paroquiaemrede.com.br/api',
    'https://api-saojose.paroquiaemrede.com.br/api?a=1',
    'https://api-saojose.paroquiaemrede.com.br/api#sec',
    'nao-e-url',
  ];

  for (const valor of invalidas) {
    assert.throws(() => normalizarApiUrl(valor), `Deveria rejeitar: ${valor}`);
  }
});
