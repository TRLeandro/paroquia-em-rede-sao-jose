import { expect, test } from '@playwright/test';
import { login } from './helpers';

test('cookies HttpOnly, CSRF, reload, renovação e logout revogam a sessão real', async ({
  page,
  context,
}) => {
  await login(page);
  const cookies = await context.cookies();
  const access = cookies.find((c) => c.name === 'paroquia_access')!;
  const refresh = cookies.find((c) => c.name === 'paroquia_refresh')!;
  expect(access.httpOnly).toBe(true);
  expect(refresh.httpOnly).toBe(true);
  expect(access.sameSite).toBe('Lax');
  expect(await page.evaluate(() => document.cookie)).not.toContain('paroquia_access');
  expect(await page.evaluate(() => document.cookie)).not.toContain('paroquia_refresh');
  expect(await page.evaluate(() => localStorage.getItem('paroquia.auth.v1.http'))).toBeNull();
  const blocked = await page.request.post('/api/auth/logout/', { data: {} });
  expect(blocked.status()).toBe(403);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Menu do usuário' })).toBeVisible();
  await context.addCookies([{ ...access, value: 'access-ficticio-invalido' }]);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Menu do usuário' })).toBeVisible();
  const renewed = (await context.cookies()).find((c) => c.name === 'paroquia_access')!;
  expect(renewed.value).not.toBe(access.value);
  const second = await context.newPage();
  await second.goto('/dashboard');
  await expect(second.getByRole('button', { name: 'Menu do usuário' })).toBeVisible();
  await page.getByRole('button', { name: 'Menu do usuário' }).click();
  await page.getByRole('menuitem', { name: 'Sair e remover acesso', exact: true }).click();
  await expect(page).toHaveURL(/login/);
  await expect(second).toHaveURL(/login/);
  const copied = await page.request.get('/api/auth/me/', {
    headers: { Authorization: `Bearer ${renewed.value}` },
  });
  expect(copied.status()).toBe(401);
  const csrf = (await (await page.request.get('/api/auth/csrf/')).json()).csrfToken;
  const stale = await page.request.post('/api/auth/refresh/', {
    data: {},
    headers: {
      'X-CSRFToken': csrf,
      Cookie: `paroquia_refresh=${refresh.value}; csrftoken=${(await context.cookies()).find((c) => c.name === 'csrftoken')!.value}`,
    },
  });
  expect(stale.status()).toBe(401);
  await second.close();
});

test('e-mail lembrado permanece no logout sem salvar senha ou restaurar sessão', async ({
  page,
}) => {
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Acesso administrativo' })).toBeVisible();
  await page.getByLabel('E-mail', { exact: true }).fill('admin@paroquia.local');
  await page.getByRole('checkbox', { name: 'Lembrar meu e-mail', exact: true }).check();
  await page.getByLabel('Senha', { exact: true }).fill('DevParoquia123!');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/dashboard$/);
  await page.getByRole('button', { name: 'Menu do usuário' }).click();
  await page.getByRole('menuitem', { name: 'Sair', exact: true }).click();
  await expect(page).toHaveURL(/login$/);
  await expect(page.getByRole('heading', { name: 'Acesso administrativo' })).toBeVisible();
  await expect(page.getByLabel('E-mail', { exact: true })).toHaveValue('admin@paroquia.local');
  await expect(page.getByLabel('Senha', { exact: true })).toHaveValue('');
  expect((await page.request.get('/api/auth/me/')).status()).toBe(401);
  await page.getByRole('checkbox', { name: 'Lembrar meu e-mail', exact: true }).uncheck();
  await page.reload();
  await expect(page.getByLabel('E-mail', { exact: true })).toHaveValue('');
});

test('segurança própria lista e encerra sessão individual no backend real', async ({
  page,
  browser,
}) => {
  await login(page);
  const outroContexto = await browser.newContext({ baseURL: new URL(page.url()).origin });
  try {
    const outraPagina = await outroContexto.newPage();
    await login(outraPagina);
    await page.goto('/seguranca');
    await expect(page.getByRole('heading', { name: 'Segurança da conta' })).toBeVisible();
    await expect(page.getByText('Esta sessão', { exact: true })).toBeVisible();
    await page
      .getByRole('button', { name: /^Encerrar sessão de / })
      .first()
      .click();
    await expect(page.getByText('A sessão selecionada foi encerrada.')).toBeVisible();
    expect((await outroContexto.request.get('/api/auth/me/')).status()).toBe(401);
    expect((await page.request.get('/api/auth/me/')).status()).toBe(200);
    const csrf = (await (await page.request.get('/api/auth/csrf/')).json()).csrfToken;
    const antes = await (await page.request.get('/api/auth/atividade/')).json();
    const refresh = await page.request.post('/api/auth/refresh/', {
      data: {},
      headers: { 'X-CSRFToken': csrf },
    });
    expect(refresh.status()).toBe(200);
    const depois = await (await page.request.get('/api/auth/atividade/')).json();
    expect(depois.inativa_em).toBe(antes.inativa_em);
    const confirmado = await page.request.post('/api/auth/confirmar/', {
      data: { password: 'DevParoquia123!' },
      headers: { 'X-CSRFToken': csrf },
    });
    expect(confirmado.status()).toBe(200);
    expect((await confirmado.json()).detail).toBe('Identidade confirmada.');
  } finally {
    await outroContexto.close();
  }
});
