import { expect, test } from '@playwright/test';
import { login } from './helpers';

test('Pessoa permanece após excluir conta e pode virar membro com o mesmo ID', async ({ page }) => {
  await login(page);
  const csrf = (await (await page.request.get('/api/auth/csrf/')).json()).csrfToken;
  const headers = { 'X-CSRFToken': csrf };
  const criada = await page.request.post('/api/usuarios/', {
    headers,
    data: {
      email: 'pessoa-reuso-e2e@example.test',
      pessoa: { nome_completo: 'Pessoa Reutilizada E2E', data_nascimento: '1980-01-01' },
      permissoes: [],
    },
  });
  expect(criada.status()).toBe(201);
  const usuario = await criada.json();
  const removida = await page.request.delete(`/api/usuarios/${usuario.id}/`, {
    headers,
    data: { version: usuario.version },
  });
  expect(removida.status()).toBe(204);
  await page.goto('/membros/novo');
  await page.getByLabel('Pessoa', { exact: true }).selectOption(String(usuario.pessoa_id));
  await expect(page.locator('#campo-nome')).toHaveValue('Pessoa Reutilizada E2E');
  await expect(page.locator('#campo-data-nasc')).toHaveValue('01/01/1980');
  await page.locator('#campo-telefone').fill('63999990000');
  await page.locator('.btn-salvar').click();
  await expect(page).toHaveURL(/membros$/);
  const detalhe = await page.request.get(`/api/membros/${usuario.pessoa_id}/`);
  expect(detalhe.status()).toBe(200);
  expect((await detalhe.json()).id).toBe(usuario.pessoa_id);
  const pessoas = await (await page.request.get('/api/membros/pessoas-disponiveis/')).json();
  expect(pessoas.some((p: { id: number }) => p.id === usuario.pessoa_id)).toBe(false);
});
