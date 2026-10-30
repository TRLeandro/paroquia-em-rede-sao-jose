import { expect, test } from '@playwright/test';

for (const width of [390, 1440]) {
  // Fluxo mudou no redesenho do protótipo; atualizar este teste (issue de atualização dos E2E). A barra do topo saiu; a conta fica no rodapé da lateral.
  test.fixme(`coordenador vê o nome da pastoral no topo em ${width}px após login e reload`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/login');
    await page.getByLabel('E-mail', { exact: true }).fill('coord@paroquia.org');
    await page.getByLabel('Senha', { exact: true }).fill('Senha-Forte-2026');
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    if (width < 761) await page.getByRole('button', { name: 'Abrir menu' }).click();
    await expect(page.getByLabel('Pastoral')).toHaveText('Coroinhas');
    if (width === 1440)
      await expect(page.locator('.user-role')).toHaveText('Coordenador · Coroinhas');
    await page.reload();
    if (width < 761) await page.getByRole('button', { name: 'Abrir menu' }).click();
    await expect(page.getByLabel('Pastoral')).toHaveText('Coroinhas');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
}

test('login por teclado e recuperação de senha', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('E-mail', { exact: true }).fill('padre@paroquia.org');
  await page.getByLabel('Senha', { exact: true }).fill('Senha-Forte-2026');
  await page.getByLabel('Senha', { exact: true }).press('Enter');
  await expect(page).toHaveURL(/\/dashboard$/);
  // Logado, as telas públicas de acesso levam ao painel.
  await page.goto('/recuperar-senha');
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.getByRole('button', { name: 'Menu do usuário' }).click();
  await page.getByRole('menuitem', { name: 'Sair' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto('/recuperar-senha');
  await page.getByLabel('E-mail', { exact: true }).fill('desconhecido@paroquia.org');
  await page.getByRole('button', { name: 'Enviar instruções' }).click();
  await expect(page.getByRole('status')).toContainText('Se o e-mail estiver cadastrado');
  await page.getByRole('link', { name: 'Voltar ao login' }).click();
  await expect(page).toHaveURL(/\/login$/);
});
for (const width of [360, 390, 480, 768, 1440]) {
  for (const route of ['/login', '/recuperar-senha', '/definir-senha?uid=MQ&token=exemplo']) {
    test(`${route} responsivo em ${width}px`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(route);
      await expect(page.locator('h1')).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);
      const field = page.getByLabel(route.startsWith('/definir-senha') ? 'Nova senha' : 'E-mail', {
        exact: true,
      });
      await field.focus();
      await expect(field).toBeFocused();
      await page.screenshot({ path: testInfo.outputPath('tela.png'), fullPage: true });
    });
  }
}
for (const [email, allowed] of [
  ['padre@paroquia.org', true],
  ['admin@paroquia.org', true],
  ['coord@paroquia.org', false],
] as const) {
  test(`rotas, reload e logout para ${email}`, async ({ page }) => {
    await page.goto('/homologacao');
    await expect(page).toHaveURL(/\/login\?returnUrl=/);
    await page.getByLabel('E-mail', { exact: true }).fill(email);
    await page.getByLabel('Senha', { exact: true }).fill('Senha-Forte-2026');
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page).toHaveURL(allowed ? /\/homologacao$/ : /\/dashboard$/);
    await page.reload();
    await expect(page.getByRole('button', { name: 'Menu do usuário' })).toBeVisible();
    if (!allowed) await expect(page.locator('a[href="/homologacao"]')).toHaveCount(0);
    await page.getByRole('button', { name: 'Menu do usuário' }).click();
    await page.getByRole('menuitem', { name: 'Sair' }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goto('/membros');
    await expect(page).toHaveURL(/\/login\?returnUrl=/);
  });
}
test('logout é sincronizado entre abas', async ({ page, context }) => {
  await page.goto('/login');
  await page.getByLabel('E-mail', { exact: true }).fill('padre@paroquia.org');
  await page.getByLabel('Senha', { exact: true }).fill('Senha-Forte-2026');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  const other = await context.newPage();
  await other.goto('/membros');
  await expect(other).toHaveURL(/\/membros$/);
  await page.getByRole('button', { name: 'Menu do usuário' }).click();
  await page.getByRole('menuitem', { name: 'Sair' }).click();
  await expect(other).toHaveURL(/\/login$/);
});

test('novo login em outra aba preserva a sessão após eventos de storage', async ({
  page,
  context,
}) => {
  await page.goto('/login');
  await page.getByLabel('E-mail', { exact: true }).fill('padre@paroquia.org');
  await page.getByLabel('Senha', { exact: true }).fill('Senha-Forte-2026');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  const other = await context.newPage();
  await other.goto('/login');
  await expect(other).toHaveURL(/\/dashboard$/);
  await other.getByRole('button', { name: 'Menu do usuário' }).click();
  await other.getByRole('menuitem', { name: 'Sair' }).click();
  await expect(other).toHaveURL(/\/login$/);
  await other.getByLabel('E-mail', { exact: true }).fill('admin@paroquia.org');
  await other.getByLabel('Senha', { exact: true }).fill('Senha-Forte-2026');
  await other.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(other).toHaveURL(/\/dashboard$/);
  await other.reload();
  await expect(other.getByRole('button', { name: 'Menu do usuário' })).toContainText(
    'Suporte UNITINS',
  );
});
