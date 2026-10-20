import { expect, test } from '@playwright/test';
for (const width of [390, 1440]) {
  test(`promoção, substituição, rebaixamento e foco em ${width}px`, async ({ page }, testInfo) => {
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
    await modal.getByRole('button', { name: 'Cancelar' }).click();
    await expect(promote).toBeFocused();
    await promote.click();
    await modal.getByRole('button', { name: 'Confirmar promoção' }).focus();
    await page.keyboard.press('Tab');
    await expect(modal.getByLabel('Pastoral de destino')).toBeFocused();
    await modal.getByLabel('Pastoral de destino').selectOption({ label: 'Coroinhas' });
    await modal.getByRole('button', { name: 'Confirmar promoção' }).click();
    await expect(modal.getByRole('alert')).toContainText('Confirme');
    await modal.getByLabel('Confirmo a substituição do coordenador atual').check();
    await modal.getByRole('button', { name: 'Confirmar promoção' }).click();
    await expect(modal).toHaveCount(0);
    await expect(page.getByRole('status')).toContainText('promovido');
    await expect(
      page.getByRole('button', { name: 'Rebaixar Maria Silva', exact: true }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Rebaixar Maria Silva', exact: true }).click();
    await modal.getByLabel('Motivo (opcional)').fill('Solicitação pessoal');
    await modal.getByRole('button', { name: 'Confirmar rebaixamento' }).click();
    await expect(page.getByRole('status')).toContainText('rebaixado');
    await expect(
      page.getByRole('button', { name: 'Promover Maria Silva', exact: true }),
    ).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({ path: testInfo.outputPath('perfis.png'), fullPage: true });
  });
}
test('rebaixamento com pendências exige confirmação adicional', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('E-mail', { exact: true }).fill('admin@paroquia.org');
  await page.getByLabel('Senha', { exact: true }).fill('Senha-Forte-2026');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await page.goto('/perfis');
  await page.getByRole('button', { name: 'Rebaixar Mateus Viana', exact: true }).click();
  const modal = page.getByRole('dialog');
  await modal.getByRole('button', { name: 'Confirmar rebaixamento' }).click();
  await expect(modal.getByRole('alert')).toContainText('Confirme');
  await modal.getByLabel('Confirmo o rebaixamento mesmo com pendências').check();
  await modal.getByRole('button', { name: 'Confirmar rebaixamento' }).click();
  await expect(page.getByRole('status')).toContainText('rebaixado');
});
