import { expect, test } from '@playwright/test';
for (const width of [360, 390, 480, 1440]) {
  // Fluxo mudou no redesenho do protótipo; atualizar este teste (issue de atualização dos E2E). Perfis de acesso virou pop-up em Membros.
  test.fixme(`promoção, múltiplos coordenadores, rebaixamento e foco em ${width}px`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/perfis');
    await page.getByLabel('E-mail', { exact: true }).fill('padre@paroquia.org');
    await page.getByLabel('Senha', { exact: true }).fill('Senha-Forte-2026');
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page).toHaveURL(/\/perfis$/);
    const promote = page.getByRole('button', { name: 'Promover Maria Silva', exact: true });
    await promote.click();
    const modal = page.getByRole('dialog');
    await expect(modal.getByLabel('Pastoral de destino')).toBeFocused();
    await modal.getByRole('button', { name: 'Não' }).click();
    await expect(promote).toBeFocused();
    await promote.click();
    // O Material aplica o foco inicial após a animação de abertura.
    await expect(modal.getByLabel('Pastoral de destino')).toBeFocused();
    const confirm = modal.getByRole('button', { name: 'Sim' });
    await confirm.focus();
    await expect(confirm).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(modal.getByLabel('Pastoral de destino')).toBeFocused();
    await modal.getByLabel('Pastoral de destino').selectOption({ label: 'Coroinhas' });
    await modal.getByLabel('E-mail do novo acesso').fill('maria@paroquia.org');
    await modal.getByRole('button', { name: 'Sim' }).click();
    await expect(modal).toHaveCount(0);
    await expect(page.getByRole('status').filter({ hasText: 'promovida' })).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Rebaixar Mateus Viana', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Rebaixar Maria Silva', exact: true }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Rebaixar Maria Silva', exact: true }).click();
    await modal.getByRole('button', { name: 'Sim' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'retirado' })).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Promover Maria Silva', exact: true }),
    ).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({ path: testInfo.outputPath('perfis.png'), fullPage: true });
  });
}
// Fluxo mudou no redesenho do protótipo; atualizar este teste (issue de atualização dos E2E).
test.fixme('rebaixamento preserva o cadastro e remove acesso sem outros perfis', async ({
  page,
}) => {
  await page.goto('/login');
  await page.getByLabel('E-mail', { exact: true }).fill('padre@paroquia.org');
  await page.getByLabel('Senha', { exact: true }).fill('Senha-Forte-2026');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await page.goto('/perfis');
  await page.getByRole('button', { name: 'Rebaixar Mateus Viana', exact: true }).click();
  const modal = page.getByRole('dialog');
  await expect(modal).toContainText('cadastro da pessoa será preservado');
  await expect(modal.getByRole('alert')).toContainText('sem Coordenador ativo');
  await modal.getByRole('button', { name: 'Sim' }).click();
  await expect(modal).toBeVisible();
  await modal.getByRole('checkbox').check();
  await modal.getByRole('button', { name: 'Sim' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'retirado' })).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Promover Mateus Viana', exact: true }),
  ).toBeVisible();
});
for (const email of ['coord@paroquia.org']) {
  // Fluxo mudou no redesenho do protótipo; atualizar este teste (issue de atualização dos E2E).
  test.fixme(`${email} não acessa gestão de perfis nem vê ações de promoção`, async ({ page }) => {
    await page.goto('/perfis');
    await page.getByLabel('E-mail', { exact: true }).fill(email);
    await page.getByLabel('Senha', { exact: true }).fill('Senha-Forte-2026');
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await page.goto('/perfis');
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.locator('a[href="/perfis"]')).toHaveCount(0);
    await page.goto('/configuracoes');
    await expect(page.locator('a[href="/perfis"]')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Promover/ })).toHaveCount(0);
  });
}
