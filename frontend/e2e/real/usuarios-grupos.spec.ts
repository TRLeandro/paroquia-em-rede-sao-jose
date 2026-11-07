import { expect, test } from '@playwright/test';

test('gestão real cria modelo/conta, protege raiz e revoga a própria gestão com sessão aberta', async ({ page, browser }) => {
  await page.clock.install({time:new Date(process.env['E2E_NOW']??'2026-10-28T12:00:00-03:00')});
  await page.goto('/login');
  await page.getByLabel('E-mail', { exact: true }).fill('admin@admin');
  await page.getByLabel('Senha', { exact: true }).fill('Teste1234');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await page.getByRole('link', { name: 'Usuários e grupos', exact: true }).first().click();
  await expect(page.getByRole('heading', { name: 'Usuários e grupos', exact: true })).toBeVisible();
  const session = await page.evaluate(() => JSON.parse(localStorage.getItem('paroquia.auth.v1.http')!));
  const headers = { Authorization: `Bearer ${session.access}` };
  expect((await page.request.get(`/api/usuarios/${session.user.id}/`, { headers })).status()).toBe(404);
  await expect(page.locator('.record').filter({ hasText: 'Raiz fictícia E2E' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Grupos', exact: true }).click();
  await page.getByRole('button', { name: 'Novo grupo', exact: true }).click();
  await page.getByLabel('Nome do grupo').fill('Modelo real fictício');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.locator('.record').filter({ hasText: 'Modelo real fictício' })).toBeVisible();
  await page.getByRole('button', { name: 'Usuários', exact: true }).click();
  await page.getByRole('button', { name: 'Novo usuário', exact: true }).click();
  await page.getByLabel(/^Nome completo/).fill('Pessoa fictícia sem pastoral');
  await page.getByLabel('Data de nascimento').fill('1990-01-01');
  await page.getByLabel(/^E-mail para a nova conta/).fill('nova-conta-real@example.test');
  await page.getByLabel(/^Grupo/).selectOption({ label: 'Modelo real fictício' });
  await page.getByRole('button', { name: 'Continuar', exact: true }).click();
  await page.getByRole('button', { name: 'Criar usuário', exact: true }).click();
  const nova = page.locator('.record').filter({ hasText: 'nova-conta-real@example.test' });
  await expect(nova).toBeVisible();
  await nova.getByRole('button', { name: /^Editar usuário / }).click();
  await page.getByLabel('Modelo de grupo').selectOption({ label: 'Modelo real fictício' });
  await page.getByRole('button', { name: 'Aplicar grupo' }).click();
  await expect(page.getByRole('dialog', { name: 'Aplicar Modelo real fictício' })).toBeVisible();
  await page.getByRole('button', { name: 'Confirmar substituição' }).click();
  await expect(page.getByText('Modelo aplicado. Ajustes posteriores são independentes.')).toBeVisible();
  const ctx = await browser.newContext();
  try {
    const gestor = await ctx.newPage();
    await gestor.clock.install({time:new Date(process.env['E2E_NOW']??'2026-10-28T12:00:00-03:00')});
    await gestor.goto('/login');
    await gestor.getByLabel('E-mail', { exact: true }).fill('gestor-acessos@example.test');
    await gestor.getByLabel('Senha', { exact: true }).fill('DevParoquia123!');
    await gestor.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(gestor).toHaveURL(/\/usuarios$/);
    const credencial = await gestor.evaluate(() => JSON.parse(localStorage.getItem('paroquia.auth.v1.http')!).access);
    const linha = gestor.locator('.record').filter({ hasText: 'gestor-acessos@example.test' });
    await expect(linha.getByRole('button', { name: 'Excluir', exact: true })).toHaveCount(0);
    await linha.getByRole('button', { name: /^Editar usuário / }).click();
    await gestor.getByRole('button', { name: 'Negar tudo', exact: true }).click();
    await gestor.getByRole('button', { name: 'Salvar', exact: true }).click();
    await expect(gestor.getByRole('dialog', { name: 'Confirmar alteração' })).toContainText('Você perderá o acesso');
    await gestor.getByRole('button', { name: 'Confirmar', exact: true }).click();
    await expect(gestor).toHaveURL(/\/sem-acesso$/);
    expect((await gestor.request.get('/api/usuarios/', { headers: { Authorization: `Bearer ${credencial}` } })).status()).toBe(403);
  } finally {
    await ctx.close();
  }
});
