import { expect, test } from '@playwright/test';
for (const width of [360, 1440])
  test(`Última hora: convocar e acompanhar ciência em ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/missa-ultima-hora');
    await page.getByLabel('E-mail', { exact: true }).fill('admin@paroquia.org');
    await page.getByLabel('Senha', { exact: true }).fill('Senha-Forte-2026');
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await page.getByLabel('Título litúrgico').fill('Celebração extraordinária');
    await page.getByLabel('Acólitos', { exact: true }).fill('1');
    await page.getByRole('checkbox').first().check();
    await page.getByRole('button', { name: 'Criar missa', exact: true }).click();
    await page.getByRole('dialog').last().getByRole('button', { name: 'Sim, convocar' }).click();
    await expect(page.getByRole('heading', { name: 'Ciências da convocação' })).toBeVisible();
    await expect(page.getByText(/Aguardando ciência/)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
